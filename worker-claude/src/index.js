// Proxy de Claude para SAG-ECA.
// La clave de Anthropic vive solo aquí (secreto ANTHROPIC_API_KEY); el navegador nunca la ve.
// Quien llama debe enviar un access token de Google (el mismo de la app) que:
//   1) fue emitido para el OAuth client de la app (aud = OAUTH_CLIENT_ID), y
//   2) tiene acceso a alguna de las planillas permitidas (SHEET_IDS).
// Es decir: solo puede usar la IA quien ya tiene acceso a la base de datos.

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const MAX_BODY_BYTES = 20 * 1024 * 1024;
const MAX_TOKENS_TOPE = 8000;
const CAMPOS_PERMITIDOS = ['model', 'max_tokens', 'messages', 'system', 'temperature'];
const VENTANA_MS = 10 * 60 * 1000;
const MAX_POR_VENTANA = 40;
const CACHE_TOKEN_MS = 5 * 60 * 1000;

const _cacheTokens = new Map();   // hash(token) -> { email, exp }
const _uso = new Map();           // email -> [timestamps]

const lista = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);

function cors(request, env) {
  const origin = request.headers.get('Origin') || '';
  const ok = lista(env.ALLOWED_ORIGINS).includes(origin);
  const h = {
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '600'
  };
  if (ok) h['Access-Control-Allow-Origin'] = origin;
  return { ok, headers: h };
}

function json(obj, status, headers) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers)
  });
}

async function sha256Hex(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Devuelve { email } si el token es válido y con acceso a la base; si no, null.
async function validarToken(token, env) {
  const clave = await sha256Hex(token);
  const hit = _cacheTokens.get(clave);
  if (hit && hit.exp > Date.now()) return { email: hit.email };

  const ti = await fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(token));
  if (!ti.ok) return null;
  const info = await ti.json();
  if (!info || info.aud !== env.OAUTH_CLIENT_ID) return null;
  if (info.expires_in !== undefined && Number(info.expires_in) <= 0) return null;

  let acceso = false;
  for (const id of lista(env.SHEET_IDS)) {
    const r = await fetch('https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(id) + '?fields=spreadsheetId',
      { headers: { Authorization: 'Bearer ' + token } });
    if (r.ok) { acceso = true; break; }
  }
  if (!acceso) return null;

  const email = String(info.email || info.sub || 'desconocido').toLowerCase();
  _cacheTokens.set(clave, { email, exp: Date.now() + CACHE_TOKEN_MS });
  if (_cacheTokens.size > 500) _cacheTokens.clear();
  return { email };
}

function limiteUso(email) {
  const ahora = Date.now();
  const arr = (_uso.get(email) || []).filter((t) => ahora - t < VENTANA_MS);
  if (arr.length >= MAX_POR_VENTANA) { _uso.set(email, arr); return false; }
  arr.push(ahora);
  _uso.set(email, arr);
  if (_uso.size > 500) _uso.clear();
  return true;
}

export default {
  async fetch(request, env) {
    const c = cors(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: c.ok ? 204 : 403, headers: c.headers });
    }
    if (!c.ok) return json({ error: 'Origen no permitido.' }, 403, c.headers);
    if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405, c.headers);
    if (!env.ANTHROPIC_API_KEY || !env.OAUTH_CLIENT_ID || !env.SHEET_IDS) {
      return json({ error: 'Proxy sin configurar.' }, 500, c.headers);
    }

    const auth = request.headers.get('Authorization') || '';
    const m = /^Bearer\s+(\S+)$/.exec(auth);
    if (!m) return json({ error: 'Falta el token de Google.' }, 401, c.headers);

    let usuario;
    try { usuario = await validarToken(m[1], env); }
    catch (e) { return json({ error: 'No se pudo verificar la sesión.' }, 502, c.headers); }
    if (!usuario) return json({ error: 'Sesión no válida o sin acceso a la base de datos.' }, 401, c.headers);

    if (!limiteUso(usuario.email)) {
      return json({ error: 'Demasiadas solicitudes. Espere unos minutos.' }, 429, c.headers);
    }

    const largo = Number(request.headers.get('Content-Length') || 0);
    if (largo > MAX_BODY_BYTES) return json({ error: 'Archivo demasiado grande.' }, 413, c.headers);
    const texto = await request.text();
    if (texto.length > MAX_BODY_BYTES) return json({ error: 'Archivo demasiado grande.' }, 413, c.headers);

    let body;
    try { body = JSON.parse(texto); } catch (e) { return json({ error: 'JSON inválido.' }, 400, c.headers); }
    if (!body || typeof body !== 'object' || !Array.isArray(body.messages)) {
      return json({ error: 'Solicitud inválida.' }, 400, c.headers);
    }
    const permitidos = lista(env.MODELOS_PERMITIDOS);
    if (!permitidos.includes(body.model)) return json({ error: 'Modelo no permitido.' }, 400, c.headers);

    const limpio = {};
    CAMPOS_PERMITIDOS.forEach((k) => { if (body[k] !== undefined) limpio[k] = body[k]; });
    limpio.max_tokens = Math.min(Number(limpio.max_tokens) || 1024, MAX_TOKENS_TOPE);

    let r;
    try {
      r = await fetch(ANTHROPIC_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify(limpio)
      });
    } catch (e) {
      return json({ error: 'No se pudo contactar a Anthropic.' }, 502, c.headers);
    }
    const salida = await r.text();
    return new Response(salida, {
      status: r.status,
      headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, c.headers)
    });
  }
};
