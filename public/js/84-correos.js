// ══════════════════════════════════════════════════════════════════════
//  CORREOS — destinatarios editables desde el sistema (sin tocar código)
//   · Pestaña «CorreosSAG» del Sheet: correos internos del SAG (cambio de
//     condiciones, pendientes de registro, copias y «Responder a»).
//   · Columna «Correo Pago SPS» de la pestaña Importadores: correo de aviso
//     y pago de SPS por importador (se edita en Importadores › Directorio).
//  Si la pestaña no existe, una fila queda vacía o el Sheet no responde, se
//  usan las direcciones originales definidas en CMAIL_DEF.
// ══════════════════════════════════════════════════════════════════════
const CMAIL_TAB = 'CorreosSAG';
const CMAIL_HDR = ['Clave', 'Descripción', 'Para', 'CC', 'Modificado por', 'Fecha modificación'];
const CMAIL_COL_PAGO = 'Correo Pago SPS';        // Para del aviso de SPS (por importador)
const CMAIL_COL_PAGO_CC = 'CC Pago SPS';         // Con copia del aviso de SPS (por importador)
const CMAIL_DEF = [
  { k: 'cond_ambiental', d: 'Cambio de condiciones ambientales', para: 'eduardo.ferrada@sag.gob.cl', cc: 'eduardo.chavez@sag.gob.cl', ccEdit: true,
    nota: 'El CC se aplica cuando se actualice el Apps Script «Plan de muestreo».' },
  { k: 'pendientes', d: 'Pendientes de registro', para: 'eduardo.ferrada@sag.gob.cl', cc: '', ccEdit: true,
    nota: 'Correo a E. Ferrada y correo con Excel por resolución.' },
  // Solo CC: el destinatario principal es el propio importador. La lista se guarda en la columna CC de la hoja.
  { k: 'copia_avisos', d: 'Copia SAG en avisos a importadores', para: '', cc: 'eduardo.chavez@sag.gob.cl, eduardo.ferrada@sag.gob.cl', paraEdit: false, ccEdit: true },
  // Solo CC: copia SAG de los avisos de SPS (el Para es el correo de pago del importador). Por defecto sin copia.
  { k: 'sps_aviso', d: 'Aviso de SPS al importador', para: '', cc: '', paraEdit: false, ccEdit: true },
  // Solo dirección de respuesta (Reply-To): se guarda en la columna Para de la hoja.
  { k: 'responder_a', d: 'Responder a', para: 'eduardo.chavez@sag.gob.cl', cc: '', paraEdit: true, ccEdit: false }
];
// Filas de la tarjeta: destinatario principal (Para), con copia (CC) y dirección de respuesta.
const CMAIL_FILAS = [
  { t: 'Cambio de condiciones ambientales', nota: 'Solicitud de cambio a E. Ferrada. El CC se aplica cuando se actualice el Apps Script «Plan de muestreo».', para: 'cond_ambiental', cc: 'cond_ambiental' },
  { t: 'Pendientes de registro', nota: 'Correo a E. Ferrada y correo con Excel por resolución.', para: 'pendientes', cc: 'pendientes' },
  { t: 'Aviso de SPS al importador', nota: 'Cupón de análisis y de estadía. El Para y un CC propio de cada importador se editan en Importadores › Directorio; aquí va la copia SAG.', paraFijo: 'El importador', cc: 'sps_aviso' },
  { t: 'Avisos del portal a importadores', nota: 'Aprobación, rechazo y anulación. Se aplica con la actualización de Code.gs.', paraFijo: 'El importador', cc: 'copia_avisos', resp: 'responder_a' }
];

let _cmailCfg = null;        // { clave: {para, cc} } leído de la hoja; null = aún no leído
let _cmailEstado = '';       // 'ok' | 'sin_hoja' | 'error'
let _cmailCargando = null;
let _cmailPagoIdx = null;    // { rut: {}, nom: {} } con «Correo Pago SPS»
let _cmailPagoIntentado = false;
let _cmailPagoCargando = null;
let _cmailIntentos = 0;

function _cmailEsc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function _cmailNorm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, ''); }
function _cmailRut(s) { return String(s || '').replace(/[^0-9kK]/g, '').toUpperCase().replace(/^0+/, ''); }
function _cmailCol(n) { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }

// Separa por coma, punto y coma o espacios; devuelve la lista de direcciones y las inválidas.
function cmailValidar(txt) {
  const partes = String(txt || '').split(/[,;\s]+/).map(function (x) { return x.trim(); }).filter(Boolean);
  const re = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
  const lista = [], malos = [];
  partes.forEach(function (p) { if (re.test(p)) { if (lista.indexOf(p) < 0) lista.push(p); } else malos.push(p); });
  return { lista: lista, malos: malos, ok: malos.length === 0 };
}
function cmailUnir(txt) { return cmailValidar(txt).lista.join(','); }

function cmailPendiente() { return _cmailCfg === null; }

async function cmailCargar(forzar) {
  if (_cmailCfg !== null && !forzar) return;
  if (_cmailCargando) return _cmailCargando;
  _cmailCargando = (async function () {
    try {
      if (!(typeof GS !== 'undefined' && GS && GS.sheetId)) throw new Error('Planilla sin configurar');
      const r = await fetch(BASE_URL + '/' + GS.sheetId + '/values/' + encodeURIComponent(CMAIL_TAB) + '!A1:F60?key=' + GS.apiKey);
      if (r.status === 400 || r.status === 404) { _cmailCfg = {}; _cmailEstado = 'sin_hoja'; return; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const vals = (await r.json()).values || [];
      const hdr = (vals[0] || []).map(function (x) { return String(x || '').trim(); });
      const iK = hdr.indexOf('Clave'), iP = hdr.indexOf('Para'), iC = hdr.indexOf('CC');
      const cfg = {};
      if (iK >= 0 && iP >= 0) vals.slice(1).forEach(function (row) {
        const k = String(row[iK] || '').trim(); if (!k) return;
        cfg[k] = { para: String(row[iP] || '').trim(), cc: iC >= 0 ? String(row[iC] || '').trim() : '' };
      });
      _cmailCfg = cfg; _cmailEstado = 'ok';
    } catch (e) {
      console.warn('Correos: no se pudo leer la pestaña ' + CMAIL_TAB + ', se usan las direcciones originales.', e);
      _cmailCfg = {}; _cmailEstado = 'error';
    } finally { _cmailCargando = null; }
  })();
  return _cmailCargando;
}

// Destinatarios vigentes de una clave: de la hoja si son válidos; si no, los originales.
function cmailGet(k) {
  const d = CMAIL_DEF.find(function (x) { return x.k === k; }) || { para: '', cc: '' };
  if (_cmailCfg === null) { try { cmailCargar(); } catch (e) {} }
  const c = (_cmailCfg || {})[k];
  if (d.paraEdit === false) {   // solo CC
    const fuente = c ? (cmailUnir(c.cc) || cmailUnir(c.para)) : '';
    return fuente ? { para: '', cc: fuente, origen: 'hoja' } : { para: '', cc: cmailUnir(d.cc), origen: 'original' };
  }
  const vp = c ? cmailValidar(c.para) : null;
  if (!c || !vp || !vp.lista.length || !vp.ok) return { para: cmailUnir(d.para), cc: cmailUnir(d.cc), origen: 'original' };
  const vc = cmailValidar(c.cc);
  return { para: vp.lista.join(','), cc: vc.ok ? vc.lista.join(',') : '', origen: 'hoja' };
}

// ── Correo de aviso y pago de SPS por importador (columna «Correo Pago SPS») ──
function cmailPagoPendiente() { return !_cmailPagoIntentado; }

async function cmailCargarPago(forzar) {
  if (_cmailPagoIntentado && !forzar) return;
  if (_cmailPagoCargando) return _cmailPagoCargando;
  _cmailPagoCargando = (async function () {
    try {
      if (!(typeof GS !== 'undefined' && GS && GS.sheetId)) throw new Error('Planilla sin configurar');
      const r = await fetch(BASE_URL + '/' + GS.sheetId + '/values/' + encodeURIComponent(SHEET_IMPORTADORES) + '!A1:AZ?key=' + GS.apiKey);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const vals = (await r.json()).values || [];
      const hdr = (vals[0] || []).map(function (x) { return String(x || '').trim(); });
      const iN = hdr.indexOf('Nombre'), iR = hdr.indexOf('RUT'), iP = hdr.indexOf(CMAIL_COL_PAGO), iCc = hdr.indexOf(CMAIL_COL_PAGO_CC);
      const idx = { rut: {}, nom: {} };
      if (iN >= 0 && (iP >= 0 || iCc >= 0)) vals.slice(1).forEach(function (row) {
        const e = { p: iP >= 0 ? cmailUnir(row[iP]) : '', c: iCc >= 0 ? cmailUnir(row[iCc]) : '' };
        if (!e.p && !e.c) return;
        const rk = iR >= 0 ? _cmailRut(row[iR]) : ''; if (rk) idx.rut[rk] = e;
        const nk = _cmailNorm(row[iN]); if (nk) idx.nom[nk] = e;
      });
      _cmailPagoIdx = idx;
    } catch (e) {
      console.warn('Correos: no se pudo leer «' + CMAIL_COL_PAGO + '» de Importadores.', e);
    } finally { _cmailPagoIntentado = true; _cmailPagoCargando = null; }
  })();
  return _cmailPagoCargando;
}

// Correo(s) de pago SPS del importador, o '' si no tiene (se usa entonces el del registro).
function _cmailPagoEntrada(nombre, rut) {
  if (!_cmailPagoIdx) return null;
  const rk = _cmailRut(rut);
  if (rk && _cmailPagoIdx.rut[rk]) return _cmailPagoIdx.rut[rk];
  const nk = _cmailNorm(nombre);
  return (nk && _cmailPagoIdx.nom[nk]) || null;
}
function cmailPagoDe(nombre, rut) { const e = _cmailPagoEntrada(nombre, rut); return e ? e.p : ''; }
function cmailPagoCcDe(nombre, rut) { const e = _cmailPagoEntrada(nombre, rut); return e ? e.c : ''; }
// CC del aviso de SPS: el propio del importador + la copia SAG (Configuración), sin repetir a quien ya va en «Para».
function cmailSpsCc(nombre, rut, para) {
  const enPara = {}; cmailValidar(para).lista.forEach(function (x) { enPara[x.toLowerCase()] = 1; });
  const out = [], vistos = {};
  cmailValidar(cmailPagoCcDe(nombre, rut) + ',' + cmailGet('sps_aviso').cc).lista.forEach(function (x) {
    const k = x.toLowerCase(); if (enPara[k] || vistos[k]) return; vistos[k] = 1; out.push(x);
  });
  return out.join(',');
}
// Parámetro «&cc=» para un enlace mailto (vacío si no hay copia).
function cmailParamCc(cc) { return cc ? '&cc=' + encodeURIComponent(cc).replace(/%40/g, '@').replace(/%2C/g, ',') : ''; }

// Crea al final de la hoja Importadores las columnas «Correo Pago SPS» y «CC Pago SPS» si aún no existen (agrega, no inserta).
async function cmailAsegurarColumnaPago() {
  await ensureToken();
  const H = { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' };
  const m = await fetch(BASE_URL + '/' + GS.sheetId + '?fields=sheets.properties', { headers: H });
  if (!m.ok) throw new Error('No se pudo leer la planilla (' + m.status + ').');
  const sh = ((await m.json()).sheets || []).map(function (s) { return s.properties; }).find(function (p) { return p.title === SHEET_IMPORTADORES; });
  if (!sh) throw new Error('No existe la hoja Importadores.');
  const r = await fetch(BASE_URL + '/' + GS.sheetId + '/values/' + encodeURIComponent(SHEET_IMPORTADORES + '!1:1'), { headers: H });
  if (!r.ok) throw new Error('No se pudo leer los encabezados de Importadores (' + r.status + ').');
  const hdr = (((await r.json()).values || [])[0] || []).map(function (x) { return String(x || '').trim(); });
  const faltan = [CMAIL_COL_PAGO, CMAIL_COL_PAGO_CC].filter(function (c) { return hdr.indexOf(c) < 0; });
  if (!faltan.length) return false;
  let ult = hdr.length - 1; while (ult >= 0 && !hdr[ult]) ult--;
  const pos = ult + 1, cols = (sh.gridProperties && sh.gridProperties.columnCount) || 26, fin = pos + faltan.length;
  if (fin > cols) {
    const a = await fetch(BASE_URL + '/' + GS.sheetId + ':batchUpdate', { method: 'POST', headers: H,
      body: JSON.stringify({ requests: [{ appendDimension: { sheetId: sh.sheetId, dimension: 'COLUMNS', length: fin - cols } }] }) });
    if (!a.ok) throw new Error('No se pudo ampliar la hoja Importadores (' + a.status + ').');
  }
  const rg = SHEET_IMPORTADORES + '!' + _cmailCol(pos) + '1:' + _cmailCol(fin - 1) + '1';
  const p = await fetch(BASE_URL + '/' + GS.sheetId + '/values/' + encodeURIComponent(rg) + '?valueInputOption=RAW',
    { method: 'PUT', headers: H, body: JSON.stringify({ values: [faltan] }) });
  if (!p.ok) throw new Error('No se pudieron crear las columnas de correo de SPS (' + p.status + ').');
  return true;
}

// ── Tarjeta «Correos internos SAG» (Configuración) ──
function cmailRender() {
  const box = document.getElementById('cmail-filas'); if (!box) return;
  const edita = !(window._currentPerms && window._currentPerms.solo_consulta);
  const c = _cmailCfg || {};
  const lbl = 'font-size:12px;font-weight:600;color:var(--g600)';
  const sub = 'font-size:12px;color:var(--g400)';
  const def = function (k) { return CMAIL_DEF.find(function (x) { return x.k === k; }); };
  // Valor mostrado: lo guardado en la hoja o, si no hay, el original. «Avisos del portal» guardaba la copia en «Para» en la versión anterior.
  const valPara = function (k) { const f = c[k]; return f ? f.para : def(k).para; };
  const valCc = function (k) { const f = c[k]; if (!f) return def(k).cc; return f.cc || (def(k).paraEdit === false ? f.para : ''); };
  const input = function (id, v, ph) { return '<input id="' + id + '" value="' + _cmailEsc(v) + '" autocomplete="off" placeholder="' + ph + '"' + (edita ? '' : ' readonly') + '>'; };
  const fijo = function (t) { return '<div style="font-size:12px;color:var(--g400);padding-top:8px">' + _cmailEsc(t) + '</div>'; };
  let h = '<div style="display:grid;grid-template-columns:minmax(200px,1fr) minmax(220px,1.2fr) minmax(220px,1.2fr) minmax(200px,1fr);gap:10px 14px;align-items:start">' +
    '<div style="' + lbl + '">Aviso</div><div style="' + lbl + '">Para (destinatario principal)</div><div style="' + lbl + '">CC (con copia)</div><div style="' + lbl + '">Responder a</div>';
  CMAIL_FILAS.forEach(function (f) {
    h += '<div><div style="font-size:13px;font-weight:600;color:var(--ink,#0F172A)">' + _cmailEsc(f.t) + '</div>' +
      (f.nota ? '<div style="' + sub + '">' + _cmailEsc(f.nota) + '</div>' : '') + '</div>' +
      (f.para ? input('cmail-' + f.para + '-para', valPara(f.para), 'correo@sag.gob.cl, otro@sag.gob.cl') : fijo(f.paraFijo || 'No aplica')) +
      input('cmail-' + f.cc + '-cc', valCc(f.cc), 'Sin copia') +
      (f.resp ? input('cmail-' + f.resp + '-para', valPara(f.resp), 'correo@sag.gob.cl') : fijo('No aplica'));
  });
  box.innerHTML = h + '</div>';
  const st = document.getElementById('cmail-estado');
  if (st) st.textContent = _cmailEstado === 'sin_hoja' ? 'Se muestran las direcciones originales; la pestaña ' + CMAIL_TAB + ' se crea al guardar.'
    : _cmailEstado === 'error' ? 'No se pudo leer la hoja; se usan las direcciones originales.' : '';
  const btn = document.getElementById('cmail-guardar'); if (btn) btn.disabled = !edita;
}

function cmailRestablecer() {
  CMAIL_DEF.forEach(function (d) {
    const p = document.getElementById('cmail-' + d.k + '-para'), c = document.getElementById('cmail-' + d.k + '-cc');
    if (p) p.value = d.para;
    if (c) c.value = d.cc;
  });
  const m = document.getElementById('cmail-msg');
  if (m) { m.style.color = 'var(--g600)'; m.textContent = 'Direcciones originales cargadas. Presione «Guardar correos» para aplicarlas.'; }
}

async function cmailGuardar() {
  const m = document.getElementById('cmail-msg'), btn = document.getElementById('cmail-guardar');
  const msg = function (t, ok) { if (m) { m.style.color = ok ? 'var(--ok)' : 'var(--err,#c0392b)'; m.textContent = t; } };
  const filas = [];
  for (let i = 0; i < CMAIL_DEF.length; i++) {
    const d = CMAIL_DEF[i];
    const elP = document.getElementById('cmail-' + d.k + '-para'), elC = document.getElementById('cmail-' + d.k + '-cc');
    const p = elP ? (elP.value || '').trim() : '', c = elC ? (elC.value || '').trim() : '';
    const vp = cmailValidar(p), vc = cmailValidar(c);
    if (!vp.ok) return msg('«' + d.d + '» (Para): dirección no válida (' + vp.malos.join(', ') + ').');
    if (!vc.ok) return msg('«' + d.d + '» (CC): dirección no válida (' + vc.malos.join(', ') + ').');
    filas.push({ d: d, para: vp.lista.join(', '), cc: vc.lista.join(', ') });
  }
  try {
    if (btn) { btn.disabled = true; btn.textContent = 'Guardando…'; }
    await ensureToken();
    const H = { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' };
    const meta = await fetch(BASE_URL + '/' + GS.sheetId + '?fields=sheets.properties', { headers: H });
    if (!meta.ok) throw new Error('No se pudo leer la planilla (' + meta.status + ').');
    const existe = ((await meta.json()).sheets || []).some(function (s) { return s.properties && s.properties.title === CMAIL_TAB; });
    if (!existe) {
      const a = await fetch(BASE_URL + '/' + GS.sheetId + ':batchUpdate', { method: 'POST', headers: H,
        body: JSON.stringify({ requests: [{ addSheet: { properties: { title: CMAIL_TAB } } }] }) });
      if (!a.ok) throw new Error('No se pudo crear la pestaña ' + CMAIL_TAB + ' (' + a.status + ').');
    }
    const usuario = (typeof _obtenerUsuarioActual === 'function') ? (await _obtenerUsuarioActual()) || '' : '';
    const ahora = (typeof _nowStrSAG === 'function') ? _nowStrSAG() : new Date().toISOString();
    const aoa = [CMAIL_HDR].concat(filas.map(function (f) { return [f.d.k, f.d.d, f.para, f.cc, usuario, ahora]; }));
    const rg = CMAIL_TAB + '!A1:F' + aoa.length;
    const r = await fetch(BASE_URL + '/' + GS.sheetId + '/values/' + encodeURIComponent(rg) + '?valueInputOption=RAW',
      { method: 'PUT', headers: H, body: JSON.stringify({ values: aoa }) });
    if (!r.ok) throw new Error('Error ' + r.status + ' al guardar en la hoja.');
    _cmailCfg = {}; filas.forEach(function (f) { _cmailCfg[f.d.k] = { para: f.para, cc: f.cc }; });
    _cmailEstado = 'ok';
    cmailRender();
    msg('Correos guardados.', true);
    try { setS('Correos internos guardados.', 'ok'); } catch (e) {}
  } catch (ex) {
    msg(ex.message || String(ex));
  } finally { if (btn) { btn.textContent = 'Guardar correos'; btn.disabled = !!(window._currentPerms && window._currentPerms.solo_consulta); } }
}

(function () {
  const _goPrev = window.goStage;
  if (typeof _goPrev === 'function') window.goStage = function (n) {
    const r = _goPrev.apply(this, arguments);
    if (n === 'config') { try { cmailRender(); cmailCargar(true).then(cmailRender); } catch (e) {} }
    return r;
  };
  function precarga() {
    if (_cmailCfg !== null && _cmailPagoIntentado) return;
    if (!(typeof GS !== 'undefined' && GS && GS.sheetId && GS.apiKey)) { if (_cmailIntentos++ < 10) setTimeout(precarga, 3000); return; }
    try { cmailCargar().then(cmailRender); cmailCargarPago(); } catch (e) {}
  }
  setTimeout(precarga, 1500);
})();

// ══════════════════════════════════════════════════════════════════════
//  Habilitación puntual de envío → borrador del aviso en Outlook
//  Al habilitar a un importador (1 día o más), se ofrece abrir el correo ya
//  redactado para revisarlo y enviarlo desde Outlook (sale con tu cuenta SAG).
//  Se engancha a la respuesta de la acción «habilitarEnvio», sin depender del
//  código del panel que la dispara.
// ══════════════════════════════════════════════════════════════════════
function _cmailDatosImportadorPorRut(rut) {
  const rk = _cmailRut(rut);
  const out = { nombre: '', contacto: '', correos: [] };
  const sumar = function (txt) {
    cmailValidar(txt).lista.forEach(function (c) { if (!out.correos.some(function (x) { return x.toLowerCase() === c.toLowerCase(); })) out.correos.push(c); });
  };
  const ref = (typeof refImportadores !== 'undefined' && Array.isArray(refImportadores)) ? refImportadores : [];
  const imp = rk ? ref.find(function (r) { return _cmailRut(r['RUT']) === rk; }) : null;
  if (imp) {
    out.nombre = String(imp['Nombre'] || '').trim();
    out.contacto = String(imp['Contraparte Importacion'] || '').trim();
    sumar(imp['Email']); sumar(imp['Email Contraparte Importacion']);
  }
  // Último registro de ese RUT en Detalle con correo de contraparte de importación.
  const det = (typeof gsData !== 'undefined' && Array.isArray(gsData)) ? gsData : [];
  for (let i = det.length - 1; i >= 0 && rk; i--) {
    const r = det[i];
    if (_cmailRut(r['Rut']) !== rk || !String(r['Email Importacion'] || '').trim()) continue;
    sumar(r['Email Importacion']);
    if (!out.contacto) out.contacto = String(r['Contraparte Importacion'] || '').trim();
    if (!out.nombre) out.nombre = String(r['Importador'] || '').trim();
    break;
  }
  return out;
}

function cmailArmarBorradorHabilitacion(rut, hasta, motivo) {
  const d = _cmailDatosImportadorPorRut(rut);
  const cuerpo =
    'Estimado/a Importador/a,\n\n' +
    'Junto con saludar, le informo que SAG-ECA habilitó el portal de importadores para que presente una nueva solicitud de cuarentena posentrada, ' +
    'aun cuando la recepción de solicitudes se encuentre cerrada.\n\n' +
    (motivo ? 'Motivo: ' + motivo + '\n\n' : '') +
    '- La habilitación es puntual: permite enviar una sola solicitud y se utiliza al momento del envío.\n' +
    '- Está vigente hasta el ' + hasta + ' (inclusive). Si no se utiliza dentro de ese plazo, vence.\n' +
    '- Ingrese al portal con su RUT y clave habituales: https://sag-cuarentena.eduardo-chavez.workers.dev/solicitud_cuarentena_2.html\n' +
    '- Al enviar la solicitud recibirá el acuse de recibo por correo.\n\n' +
    'Ante cualquier duda con el acceso al portal, favor responder este correo.\n\n' +
    'Saludos cordiales,\n\n' +
    'Eduardo Chávez Weisser\n' +
    'Ingeniero Agrónomo | Fitopatólogo | MSc\n' +
    'Estación de Cuarentena Agrícola (ECA)\n' +
    '+56223451861\n\n' +
    'Departamento RED SAG de Laboratorios\n' +
    'Servicio Agrícola y Ganadero | Ministerio de Agricultura\n' +
    'Gobierno de Chile';
  const to = d.correos.join(',');
  const cc = cmailGet('copia_avisos').cc;
  const ccFinal = cmailValidar(cc).lista.filter(function (c) { return !d.correos.some(function (x) { return x.toLowerCase() === c.toLowerCase(); }); }).join(',');
  const enc = function (t) { return encodeURIComponent(t).replace(/%40/g, '@').replace(/%2C/g, ','); };
  const url = 'mailto:' + enc(to) + '?subject=' + encodeURIComponent('Habilitación para enviar una nueva solicitud de cuarentena posentrada') +
    (ccFinal ? '&cc=' + enc(ccFinal) : '') + '&body=' + encodeURIComponent(cuerpo);
  return { url: url, to: to, nombre: d.nombre };
}

// Ofrece abrir el borrador (el clic en el botón da el permiso del navegador para abrir Outlook).
function cmailOfrecerBorradorHabilitacion(rut, hasta, motivo) {
  const b = cmailArmarBorradorHabilitacion(rut, hasta, motivo);
  const donde = b.to ? 'Destinatarios: ' + b.to + '.' : 'El importador no tiene correo registrado: el borrador se abrirá sin destinatario.';
  const abrir = function () { try { closeModal(); } catch (e) {} window.location.href = b.url; };
  if (typeof showModal === 'function') showModal('Habilitación guardada', 'Habilitado hasta el ' + hasta + '. ¿Abrir en Outlook el borrador del aviso al importador? ' + donde + ' Lo revisas y lo envías tú.', abrir, 'Abrir borrador', 'btn-nv');
  else window.location.href = b.url;
}

(function () {
  const _fetchPrev = window.fetch;
  if (typeof _fetchPrev !== 'function') return;
  window.fetch = function (input, init) {
    const p = _fetchPrev.apply(this, arguments);
    try {
      const b = init && typeof init.body === 'string' ? init.body : '';
      if (b.indexOf('habilitarEnvio') >= 0) {
        const req = JSON.parse(b);
        if (req && req.action === 'habilitarEnvio' && parseInt(req.dias, 10) > 0) {
          p.then(function (r) { return r.clone().json(); })
            .then(function (d) { if (d && d.ok) cmailOfrecerBorradorHabilitacion(req.rut, d.hasta, String(req.motivo || '').trim()); })
            .catch(function () {});
        }
      }
    } catch (e) {}
    return p;
  };
})();
