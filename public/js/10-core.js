// ══════════════════════════════════════════════
// SAG ECA v2.0 - JavaScript
// ══════════════════════════════════════════════

// ── CONSTANTS ──
const SHEET_DETALLE     = 'Detalle';
const SHEET_MATERIAL    = 'Material';
const SHEET_IMPORTADORES = 'Importadores';
const SHEET_PROVEEDORES  = 'Proveedores';
const SHEET_PORTAINJERTOS= 'Portainjertos';
const SHEET_REQUISITOS   = 'RequisitosFitosanitarios';
const SHEET_PAISES_UE    = 'PaisesUE';
const SHEET_PLAGAS       = 'Plagas';

// Marca "(S)" (muestreo sintomático) en PLAGAS_LOOKUP según la pestaña Plagas
// del Sheet. PLAGAS_LOOKUP está embebido en el HTML y no trae las marcas (S);
// la pestaña Plagas sí. Solo se agrega la marca: no se agregan ni quitan plagas.
let _plagasSAplicadas = 0;
function _enriquecerPlagasConS(filas) {
  if (typeof PLAGAS_LOOKUP === 'undefined' || !Array.isArray(filas)) return;
  const n = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  const sinS = s => String(s || '').replace(/\s*\(S\)\s*/g, ' ').trim();
  const marcadas = new Set();
  filas.forEach(r => {
    const pl = String(r['Patógeno/Plaga'] || r['Patogeno/Plaga'] || '');
    if (pl.indexOf('(S)') === -1) return;
    marcadas.add(n(r['Especie']) + '|' + n(r['Pais/Zona'] || r['País/Zona']) + '|' + n(sinS(pl)));
  });
  let cnt = 0;
  Object.entries(PLAGAS_LOOKUP).forEach(([esp, zonas]) => {
    Object.entries(zonas || {}).forEach(([zona, lista]) => {
      (lista || []).forEach(p => {
        if (!p || !p.plaga || p.plaga.indexOf('(S)') !== -1) return;
        if (marcadas.has(n(esp) + '|' + n(zona) + '|' + n(p.plaga))) { p.plaga = p.plaga + ' (S)'; cnt++; }
      });
    });
  });
  _plagasSAplicadas += cnt;
}

// Reference data loaded from Sheets
let refImportadores  = [];
let refProveedores   = [];
let refPortainjertos = [];
let refRequisitos    = [];  // pestaña RequisitosFitosanitarios: Especie|País|N° Resolución|Año|Resolución Completa|Clave
let refPaisesUE      = [];  // pestaña PaisesUE: país individual -> 'CE'
let _refLoading      = false;  // prevent concurrent loads
let _refLoaded       = false;  // prevent reloading if already done
const BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets';

// ── STATE ──
const GS = { sheetId:'', apiKey:'', oauthClientId:'' };

// ── Claude vía proxy del Worker: la clave de Anthropic NO está en el navegador ──
function claudeDisponible(){
  const u = CFG_ENTORNO.claudeProxy;
  return !!u && !/^PEGAR_/.test(u);
}
async function claudeFetch(body){
  if(!claudeDisponible()) throw new Error('El proxy de Claude no está configurado.');
  await ensureToken();
  if(!accessToken) throw new Error('Inicie sesión con Google para usar esta función.');
  return fetch(CFG_ENTORNO.claudeProxy, {
    method:'POST',
    headers:{ 'Content-Type':'application/json', 'Authorization':'Bearer '+accessToken },
    body: JSON.stringify(body)
  });
}
let gsData = [];          // all rows from Sheets
let _matData = [];        // all rows from Material sheet (cache)
let anRows = {};          // analysis rows by type {V:[], H:[], B:[], F:[], E:[], N:[]}
let _anRowsModified = false; // true when user has added/removed rows this session
let verifRows = [];       // verification rows (Etapa III)
let currentStage = 'panel';
let _activeRes = null;    // active resolution key "res|year"
let _isEditMode = true;
let _histKeys = [];
let _histIdx = -1;
let _solUnlocked = false;
let _jsonPasteStage = 1;
let _histSortCol = 'Solicitud';
let _histSortDir = -1;
let _histHiddenCols = new Set();
let tokenClient, accessToken;

// Analysis types
const AN_TYPES = {
  0: {key:'V', label:'Virologico',    tecnica:'PCR'},
  1: {key:'H', label:'Micologico',    tecnica:'Blotter/Medios'},
  2: {key:'B', label:'Bacteriologico',tecnica:'PCR'},
  3: {key:'F', label:'Fitoplasma',    tecnica:'PCR'},
  4: {key:'E', label:'Entomologico',  tecnica:'Taxonomia'},
  5: {key:'N', label:'Nematologico',  tecnica:'Taxonomia'},
};

// ── HELPERS ──
const $ = id => document.getElementById(id);
const v = id => { const e=$(id); return e?e.value.trim():''; };
const sv = (id,val) => { const e=$(id); if(e) e.value=val||''; };
const setS = (msg,cls) => {
  const bar = $('status-bar');
  if(!bar) return;
  bar.textContent = msg;
  bar.className = 'status-bar' + (cls?' '+cls:'');
  bar.style.display = msg ? 'flex' : 'none';
};
// toSafeDate: parse ANY date format from Sheets into a Date object
// Handles: ISO, dd-mm-yyyy, dd/mm/yyyy, serial, full Date.toString() strings
function toSafeDate(dateStr) {
  if (!dateStr) return null;
  const s = String(dateStr).trim();
  if (!s) return null;
  // Already a full JS date string (e.g. "Thu Sep 07 2017 00:00:45 GMT-0300")
  if (/^[A-Za-z]{3}\s[A-Za-z]{3}\s\d{1,2}\s\d{4}/.test(s)) {
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }
  // Try fmtD (handles ISO, serial, dd-mm-yyyy, dd/mm/yyyy)
  if (typeof fmtD === 'function') {
    const iso = fmtD(s);
    if (iso && iso.length >= 10) {
      const d = new Date(iso + 'T00:00:00');
      if (!isNaN(d.getTime())) return d;
    }
  }
  // Fallback: native parse
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

// safeAddDays: add n days to any date string format, return YYYY-MM-DD
function safeAddDays(dateStr, n) {
  const d = toSafeDate(dateStr);
  if (!d) return '';
  d.setDate(d.getDate() + n);
  // Use UTC-safe formatting to avoid timezone shifts
  const yr  = d.getFullYear();
  const mo  = String(d.getMonth()+1).padStart(2,'0');
  const dy  = String(d.getDate()).padStart(2,'0');
  return `${yr}-${mo}-${dy}`;
}

// safeAddMonths: add n calendar months to any date string format, return YYYY-MM-DD
function safeAddMonths(dateStr, n) {
  const d = toSafeDate(dateStr);
  if (!d) return '';
  d.setMonth(d.getMonth() + n);
  const yr  = d.getFullYear();
  const mo  = String(d.getMonth()+1).padStart(2,'0');
  const dy  = String(d.getDate()).padStart(2,'0');
  return `${yr}-${mo}-${dy}`;
}

// monthsElapsed: whole calendar months between dateStr and today (null if invalid)
function monthsElapsed(dateStr) {
  const d = toSafeDate(dateStr);
  if (!d) return null;
  const today = new Date(); today.setHours(0,0,0,0);
  let months = (today.getFullYear() - d.getFullYear()) * 12 + (today.getMonth() - d.getMonth());
  if (today.getDate() < d.getDate()) months--;
  return Math.max(0, months);
}

// daysDiff: days from today to dateStr (negative=past, positive=future)
function daysDiff(dateStr) {
  const d = toSafeDate(dateStr);
  if (!d) return null;
  const today = new Date(); today.setHours(0,0,0,0);
  // Normalize d to midnight local
  d.setHours(0,0,0,0);
  return Math.round((d - today) / 86400000);
}

// parseDate: wrapper around toSafeDate
function parseDate(s) {
  return toSafeDate(s);
}

// addDays already declared as const in original code — use safeAddDays instead

const addDays = (d,n) => {
  if(!d) return '';
  // Fecha ISO sola (YYYY-MM-DD): se opera en hora local para no perder/ganar un día al cruzar el cambio de hora.
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d).trim());
  if(m){ const dt=new Date(+m[1],+m[2]-1,+m[3]); dt.setDate(dt.getDate()+n); return dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0'); }
  const dt=new Date(d); dt.setDate(dt.getDate()+n); return dt.toISOString().split('T')[0];
};
// Format to YYYY-MM-DD for input[type=date] (HTML requirement)
// Display as dd-mm-yyyy for user
const fmtD = v => {
  if(!v) return '';
  if(typeof v === 'object' && v.toISOString) return v.toISOString().split('T')[0];
  const s = String(v).trim();
  if(/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0,10);
  // dd-mm-yyyy or dd/mm/yyyy
  const m = s.match(/(\d{1,2})[-\/\.](\d{1,2})[-\/\.](\d{2,4})/);
  if(m) { const y=m[3].length===2?'20'+m[3]:m[3]; return `${y}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`; }
  // Serial date (Google Sheets)
  if(/^\d{5}$/.test(s)) { const ms=(parseInt(s)-25569)*86400*1000; return new Date(ms).toISOString().split('T')[0]; }
  // JS Date.toString() format, e.g. "Sat Aug 15 2026 00:00:00 GMT-0400 (...)" — parse via Date constructor
  if(/^[A-Za-z]{3}\s[A-Za-z]{3}\s\d{1,2}\s\d{4}/.test(s)) {
    const d = new Date(s);
    if(!isNaN(d.getTime())) return d.toISOString().split('T')[0];
  }
  // Last resort: try generic Date parsing before giving up
  const generic = new Date(s);
  if(!isNaN(generic.getTime()) && s.length > 10) return generic.toISOString().split('T')[0];
  return s.substring(0,10);
};

// ── FECHA + HORA de la solicitud (columna nueva junto a "Año Sol.") ───────────
// "Fecha Solicitud" es DD-MM-YYYY. IMPORTANTE: no usar new Date(s) directo como
// primer intento — el constructor nativo de JS interpreta "11-06-2026" como
// MM-DD-YYYY (6 de noviembre) en vez de DD-MM-YYYY (11 de junio), y como el
// parseo "funciona" (no da NaN), nunca caía al fallback correcto. fmtD() sí
// interpreta DD-MM-YYYY explícitamente, así que se prueba primero. Solo si
// fmtD() no logra extraer una fecha válida se intenta new Date(s) nativo como
// último recurso (cubre formatos que fmtD no anticipa, p.ej. Date.toString()
// de JS: "Thu Sep 29 2016 00:00:45 GMT-0300 (...)" en registros antiguos).
function _parseFechaHoraSol(v) {
  if(!v) return null;
  const s = String(v).trim();
  if(!s) return null;
  const iso = fmtD(s);
  if(iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const d = new Date(iso + 'T00:00:00');
    if(!isNaN(d.getTime())) return d;
  }
  const d2 = new Date(s);
  return isNaN(d2.getTime()) ? null : d2;
}
// Parsea el formato 'DD-MM-YYYY HH:MM[:SS]' usado por las columnas de traza del
// portal (Fecha Hora Envío / Fecha Reserva) — a diferencia de _parseFechaHoraSol,
// preserva la hora real en vez de perderla al caer a fmtD() (que solo extrae fecha).
function _parseFechaHoraEvento(v) {
  if(!v) return null;
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if(m) {
    const d = new Date(parseInt(m[3],10), parseInt(m[2],10)-1, parseInt(m[1],10), parseInt(m[4],10), parseInt(m[5],10), m[6]?parseInt(m[6],10):0);
    return isNaN(d.getTime()) ? null : d;
  }
  return _parseFechaHoraSol(s);
}
// Overrides manuales confirmados por Eduardo (ej. leídos del timbre/PDF de
// recepción) para registros donde la hora real no quedó digitalizada en
// ninguna columna del Sheet. Clave = N° de Solicitud (string), valor =
// 'DD-MM-YYYY HH:MM'.
const _fechaHoraSolOverrides = {
  '269': '23-07-2026 10:34',
};
// Fecha+hora "real" de una solicitud, con indicador de confiabilidad de la hora.
// Prioridad: override manual confirmado > Fecha Hora Envío (portal) > Fecha Reserva
// (portal). Si ninguna existe, se usa solo la FECHA de "Fecha Solicitud" — su hora
// es un valor de relleno sin significado real (ej. "00:00:45" fijo en registros
// antiguos) y por eso NO se muestra (real=false).
function _fechaHoraSolInfo(r) {
  const sol = String(r['Solicitud']||'').trim();
  const override = sol && _fechaHoraSolOverrides[sol];
  if(override) { const d = _parseFechaHoraEvento(override); if(d) return {date:d, real:true}; }
  const envio = String(r['Fecha Hora Envío']||'').trim();
  if(envio) { const d = _parseFechaHoraEvento(envio); if(d) return {date:d, real:true}; }
  const reserva = String(r['Fecha Reserva']||'').trim();
  if(reserva) { const d = _parseFechaHoraEvento(reserva); if(d) return {date:d, real:true}; }
  return {date: _parseFechaHoraSol(r['Fecha Solicitud']), real:false};
}
function _fmtFechaHoraSol(r) {
  const info = _fechaHoraSolInfo(r);
  const d = info.date;
  if(!d) return '';
  const p = n => String(n).padStart(2,'0');
  const fecha = `${p(d.getDate())}-${p(d.getMonth()+1)}-${d.getFullYear()}`;
  return info.real ? `${fecha} ${p(d.getHours())}:${p(d.getMinutes())}` : fecha;
}
// ── FECHA de ingreso (Búsqueda Rápida) ───────────────────────────────────────
// 'Fecha de Ingreso' se guarda como dd-mm-yyyy; aquí se muestra solo la fecha.
function _fechaIngISO(r) {
  const raw = String((r && r['Fecha de Ingreso']) || '').trim();
  if(!raw) return '';
  const iso = fmtD(raw);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : '';
}
function _fmtFechaIng(r) {
  const iso = _fechaIngISO(r);
  if(!iso) return '';
  const p = iso.split('-');
  return p[2] + '-' + p[1] + '-' + p[0];
}
// Format date for display and saving: dd-mm-yyyy
const fmtDisplay = v => {
  const d=fmtD(v); if(!d||d.length<10) return d||'';
  const [yr,mo,dy]=d.split('-'); return `${dy}-${mo}-${yr}`;
};
// ── CORE/Factura: "sin core" es un placeholder válido (análisis que no requiere CORE),
// no debe confundirse con un número de CORE real. Usado en Etapa V (Cobro) y en Alertas.
const coreEsSinCore = v => { const n=String(v||'').trim().toLowerCase(); return n==='sin core'||n==='no'; };
const coreEsValido  = v => { const n=String(v||'').trim().toLowerCase(); return !!n && !coreEsSinCore(n); };
// SPS marcada como no cobrable (análisis interno, ya analizada en otra oficina, etc.).
// Se guarda en «SPS análisis» como «N/A — <motivo>»; no cuenta como pendiente SPS/CORE.
const spsEsNoCobro = v => /^\s*n\/a\b/i.test(String(v||''));

const selEl = (id, val) => {
  const e=$(id); if(!e||!val) return;
  e.value = val;
  if(e.value===val) return;
  // Normalizar: lowercase, trim, colapsar espacios múltiples, quitar espacios alrededor de & y -
  const norm = s => String(s||'').toLowerCase().trim()
    .replace(/\s*&\s*/g,'&').replace(/\s*-\s*/g,'-')
    .replace(/\s+/g,' ');
  const v2 = norm(val);
  const opt=Array.from(e.options).find(o=>norm(o.value)===v2||norm(o.text)===v2);
  if(opt) e.value=opt.value;
};
// FASE 1 (seguridad cliente): esc() ahora escapa & < > " ' (texto y atributos entre comillas).
// Misma semántica que antes para null/undefined/0/false/'' → ''.
const esc = v => { const s=String(v||''); return /[&<>"']/.test(s) ? s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;') : s; };
// escA: igual que esc pero conserva 0 y false (null/undefined → ''). Úsese para valores de datos en HTML/atributos.
const escA = v => v==null ? '' : String(v).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// jsq: literal de cadena JS seguro para usar DENTRO de un atributo on*="..." (no se puede romper ni con ' " ` & < > \ ni saltos de línea).
const jsq = v => "'" + String(v).replace(/[\\'"`&<>\r\n\u2028\u2029]/g, c=>{ const n=c.charCodeAt(0); return n<256 ? '\\x'+n.toString(16).padStart(2,'0') : '\\u'+n.toString(16).padStart(4,'0'); }) + "'";
// jsonAttr: JSON.stringify seguro dentro de un atributo on*='...' (comillas simples).
const jsonAttr = v => String(JSON.stringify(v)).replace(/[<>&']/g, c=>'\\u00'+c.charCodeAt(0).toString(16).padStart(2,'0'));
// hoyLocalISO: fecha de hoy en hora local (YYYY-MM-DD). toISOString() usa UTC y desfasa un día después de las 21:00 en Chile.
const hoyLocalISO = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };

// ── INIT ──
// ── Alto ajustable de tabla Panel de Consulta (persistido) ──────────────────
function _restoreHistTableHeight() {
  try {
    const h = localStorage.getItem('histTableHeight');
    const el = document.getElementById('hist-table-wrap');
    if (h && el) el.style.height = h + 'px';
    if (el && window.ResizeObserver) {
      let t;
      new ResizeObserver(() => {
        clearTimeout(t);
        t = setTimeout(() => {
          try { localStorage.setItem('histTableHeight', Math.round(el.getBoundingClientRect().height)); } catch(e){}
        }, 300);
      }).observe(el);
    }
  } catch(e) { console.warn('_restoreHistTableHeight:', e); }
}

// ── Alto ajustable de "Registros recientes" en Búsqueda rápida (persistido) ─

// ── Alto ajustable de resultados en Panel de Consulta > Busqueda Rapida (persistido) ─
function _restorePanelResultsHeight() {
  try {
    const h = localStorage.getItem('panelResultsHeight');
    const el = document.getElementById('panel-results');
    if (h && el) el.style.height = h + 'px';
    if (el && window.ResizeObserver) {
      let t;
      new ResizeObserver(() => {
        clearTimeout(t);
        t = setTimeout(() => {
          try { localStorage.setItem('panelResultsHeight', Math.round(el.getBoundingClientRect().height)); } catch(e){}
        }, 300);
      }).observe(el);
    }
  } catch(e) { console.warn('_restorePanelResultsHeight:', e); }
}

async function init() {
  loadSavedConfig();
  _restoreHistTableHeight();
  _restorePanelResultsHeight();
  _syncPanelExtraCols();
  _buildPanelColToggle();
  // Try existing session first — if found, proceed straight to app (showApp resumes init)
  await checkExistingSession();
  // If no session was found, login screen stays visible and showApp() is triggered by doLogin()
}

// ── NAVIGATION ──
function showPanelTab(idx) {
  // «Pendientes de registro» se movió a Seguimiento (Entrega 3b)
  if(idx===5){ goStage('seguimiento'); setTimeout(()=>_segTab('pend'), 120); return; }
  const top = (idx>=2 && idx<=4) ? 2 : idx;
  if(top===2) window._infSub = idx;
  [0,1,2,6].forEach(i => { const t=document.getElementById('panel-tab-'+i); if(t) t.classList.toggle('active', i===top); });
  [0,1,2,3,4,6].forEach(i => { const p=document.getElementById('panel-content-'+i); if(p) p.classList.toggle('active', i===idx); });
  const sn=document.getElementById('inf-subnav');
  if(sn){ sn.style.display = top===2 ? '' : 'none'; sn.querySelectorAll('.chip-f').forEach(b=>b.classList.toggle('on', +b.dataset.i===idx)); }
  if(idx===0) { filterHist(); }
  if(idx===1) {
    _pbDesdeOpciones();
    buscarPanelDefault();
    _fitPanelResults();
    requestAnimationFrame(_fitPanelResults);
    setTimeout(_fitPanelResults, 150);
  }
  if(idx===2) { initReportePMG(); }
  if(idx===3) { initInformeMensual(); }
  if(idx===4) { initInformeLevantadas(); }
  if(idx===6) { try { _cqRender(); } catch(e){ console.warn('Calidad de datos', e); } }
}

// Búsqueda Rápida: la tabla de resultados se despliega hasta el borde inferior de la pantalla
function _fitPanelResults() {
  const pnl = document.getElementById('panel-content-1');
  const el = document.getElementById('panel-results');
  if(!pnl || !el || !pnl.classList.contains('active')) return;
  const top = el.getBoundingClientRect().top;
  const h = Math.max(200, Math.floor(window.innerHeight - top - 12));
  el.style.height = h + 'px';
}
window.addEventListener('resize', _fitPanelResults);

let _panelYearFilter = null; // null = usa la ventana por defecto (últimos 4 años); si el usuario fija un año, se usa desde ahí sin límite superior

function buscarPanelDefault() {
  if(!gsData.length) return;
  const thisYear = new Date().getFullYear();
  const YEARS_BACK = 3; // ventana por defecto: thisYear y 3 años atrás (4 años en total)
  const _conTexto = !!_pbQ;
  const minYear = _conTexto ? 0 : (_panelYearFilter != null ? _panelYearFilter : (typeof _anioDesde==='function' ? _anioDesde() : (thisYear - YEARS_BACK)));
  const maxYear = thisYear; // sin tope superior configurable — siempre hasta hoy
  const inRangeYr = y => y && (parseInt(y,10)>=minYear && parseInt(y,10)<=maxYear);

  // Pre-index all rows by key so we can check ANY row of a record for year match
  const allByKey = {};
  gsData.forEach(r=>{
    const rRes=String(r['Res.']||'').trim();
    const rSol=String(r['Solicitud']||'').trim();
    const key=rRes?rRes:('__sinres__'+rSol);
    if(!allByKey[key]) allByKey[key]=[];
    allByKey[key].push(r);
  });

  // Check if ANY row of a record falls in range
  function recordInRange(rows) {
    return rows.some(r=>{
      const anioIng=String(r['Año de Ingreso']||r['Ano de Ingreso']||'').trim();
      const anioRes=fmtD(r['Fecha Res.']||'').substring(0,4);
      const anioSol=fmtD(r['Fecha Solicitud']||'').substring(0,4);
      const anioAn=String(r['Año']||'').trim();
      const anioIng2=fmtD(r['Fecha de Ingreso']||'').substring(0,4);
      return [anioIng,anioRes,anioSol,anioAn,anioIng2].some(inRangeYr);
    });
  }

  // Take representative row (first with most data) per key
  const seen=new Set(); const found=[];
  gsData.forEach(r=>{
    const rRes=String(r['Res.']||'').trim();
    const rSol=String(r['Solicitud']||'').trim();
    const key=rRes?rRes:('__sinres__'+rSol);
    if(seen.has(key)) return;
    const allRows=allByKey[key]||[r];
    if(minYear && !recordInRange(allRows)) return;
    // Use the row with most non-empty fields as representative
    const best=allRows.reduce((a,b)=>Object.values(b).filter(x=>x).length>Object.values(a).filter(x=>x).length?b:a, allRows[0]);
    seen.add(key); found.push(best);
  });
  if(!found.length){ const pt=$('panel-tbody'); if(pt) pt.innerHTML=''; _pbInfo(0,0,minYear); return; }
  found.forEach(r => {
    if(r['Año de Ingreso'] && r['Año de Ingreso'].trim()) return;
    const rRes=String(r['Res.']||'').trim(), rSol=String(r['Solicitud']||'').trim();
    const allR=gsData.filter(x=>rRes?String(x['Res.']||'').trim()===rRes:String(x['Solicitud']||'').trim()===rSol);
    const best=allR.map(x=>x['Año de Ingreso']||fmtD(x['Fecha de Ingreso']||'').substring(0,4)||fmtD(x['Fecha Res.']||'').substring(0,4)||fmtD(x['Fecha Ing. Solicitada']||'').substring(0,4)||'').find(y=>y&&y.trim())||'';
    if(best) r['Año de Ingreso']=best;
  });
  window._lastPanelFoundRaw = found;
  const filtered = _applyColFilters(found);
  window._lastPanelFound = filtered;
  _sortPanelFound(filtered);
  const pThead=$('panel-thead'), pTbody=$('panel-tbody');
  if(!pThead||!pTbody) return;
  pThead.innerHTML = _panelThead();
  _panelRowsBuild(filtered, pTbody);
  _pbInfo(filtered.length, filtered.reduce((n,r)=>{ const k=String(r['Res.']||'').trim()||('__sinres__'+String(r['Solicitud']||'').trim()); return n+((allByKey[k]||[]).length); },0), minYear);
}

// Cubículo(s) de un registro: un registro agrupado por Res./Solicitud puede
// tener varias filas de Detalle (una por especie/análisis), y cada una puede
// estar en un cubículo distinto (ej. Res. 299: Especie A en 6.1, Especie B en
// 6.3). Se agregan TODOS los cubículos distintos usados por cualquier fila del
// registro — no solo los de la fila "representativa" que se eligió para
// mostrar el resto de las columnas.
function _cubiculosDeFilas(filas) {
  const set = new Set();
  (filas||[]).forEach(x => {
    const c1 = String(x['Cubículo']||x['Cubiculo']||'').trim();
    const c2 = String(x['Cubículo2']||x['Cubiculo2']||'').trim();
    if(c1) set.add(c1);
    if(c2) set.add(c2);
  });
  return [...set].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));
}
function _cubiculosDeRegistro(r) {
  const rRes = String(r['Res.']||'').trim();
  const rSol = String(r['Solicitud']||'').trim();
  const filas = gsData.filter(x => rRes ? String(x['Res.']||'').trim()===rRes
                                        : (String(x['Solicitud']||'').trim()===rSol && !String(x['Res.']||'').trim()));
  return _cubiculosDeFilas(filas.length?filas:[r]);
}

// ── FILTROS POR COLUMNA (Búsqueda Rápida) ──
function _colRawValue(key, r) {
  switch(key) {
    case 'res': return String(r['Res.']||'').trim() || '(sin res.)';
    case 'anio': return (fmtD(r['Fecha Res.']||'')).substring(0,4) || '(sin año)';
    case 'sol': return String(r['Solicitud']||'').trim() || '(sin sol.)';
    case 'anioSol': return (fmtD(r['Fecha Solicitud']||'')).substring(0,4) || '(sin año)';
    case 'fechaSol': return _fmtFechaHoraSol(r) || '(sin fecha)';
    case 'ing': return _fmtFechaIng(r) || '(sin fecha)';
    case 'cub': return _cubiculosDeRegistro(r).join(', ') || '(sin cubículo)';
    case 'imp': return (r['Importador']||'').trim() || '(sin importador)';
    case 'esp': return _especiesConsolidadas(r) || '(sin especie)';
    case 'stat': return (calcBadgePriority(_filasDelRegistro(r))||{}).label || calcStatusAuto(_filasDelRegistro(r));
    case 'ultEvento': return (_ultimoEvento(r).tipo) || '(sin evento)';
    default: return '';
  }
}

function _getColFilters() {
  if(!window._panelColFilters) window._panelColFilters = {};
  return window._panelColFilters;
}

function _applyColFilters(arr) {
  arr = _pbFiltrarTexto(arr);
  const filters = _getColFilters();
  const activeKeys = Object.keys(filters).filter(k => filters[k] && filters[k].length);
  if(!activeKeys.length) return arr;
  return arr.filter(r => activeKeys.every(key => {
    const val = _colRawValue(key, r);
    return filters[key].includes(val);
  }));
}

function _toggleColFilterMenu(e, colKey) {
  e.stopPropagation();
  const existing = document.querySelector('.panel-col-filter-menu');
  if(existing) {
    const wasForThisCol = existing.dataset.colkey === colKey;
    existing.remove();
    if(wasForThisCol) return; // toggle off if clicking the same column again
  }
  const th = e.target.closest('th');
  if(!th) return;

  const rawList = window._lastPanelFoundRaw || [];
  const uniqueVals = [...new Set(rawList.map(r => _colRawValue(colKey, r)))].sort();
  const current = _getColFilters()[colKey] || [];

  const menu = document.createElement('div');
  menu.className = 'panel-col-filter-menu';
  menu.dataset.colkey = colKey;
  menu.onclick = ev => ev.stopPropagation();

  const optsHtml = uniqueVals.map(val => {
    const checked = current.length === 0 || current.includes(val);
    const safeVal = val.replace(/"/g,'&quot;');
    return `<label><input type="checkbox" value="${escA(safeVal)}" ${checked?'checked':''}> ${esc(val)}</label>`;
  }).join('');

  menu.innerHTML = optsHtml + `
    <div class="pcf-actions">
      <button class="btn btn-nv btn-sm" style="flex:1;font-size:12px" onclick="_applyColFilterMenu(${jsq(colKey)}, this.closest('.panel-col-filter-menu'))">Aplicar</button>
      <button class="btn btn-gh btn-sm" style="flex:1;font-size:12px" onclick="_clearColFilterMenu(${jsq(colKey)})">Limpiar</button>
    </div>`;

  th.appendChild(menu);
}

function _applyColFilterMenu(colKey, menuEl) {
  const checked = [...menuEl.querySelectorAll('input[type=checkbox]:checked')].map(c => c.value);
  const allOpts = [...menuEl.querySelectorAll('input[type=checkbox]')].map(c => c.value);
  const filters = _getColFilters();
  // If everything is checked, treat as "no filter" for this column
  filters[colKey] = (checked.length === allOpts.length) ? [] : checked;
  menuEl.remove();
  _rerenderPanelWithFilters();
}

function _clearColFilterMenu(colKey) {
  const filters = _getColFilters();
  delete filters[colKey];
  document.querySelector('.panel-col-filter-menu')?.remove();
  _rerenderPanelWithFilters();
}

function _rerenderPanelWithFilters() {
  const raw = window._lastPanelFoundRaw || [];
  const filtered = _applyColFilters(raw);
  window._lastPanelFound = filtered;
  _sortPanelFound(filtered);
  const pThead=$('panel-thead'), pTbody=$('panel-tbody');
  if(!pThead||!pTbody) return;
  pThead.innerHTML = _panelThead();
  _panelRowsBuild(filtered, pTbody);
  _pbInfo(filtered.length, null, null);
}

// Cierra cualquier menú de filtro abierto al hacer clic fuera de él
document.addEventListener('click', function(e) {
  if(!e.target.closest('.panel-col-filter-menu') && !e.target.closest('.panel-col-filter-btn')) {
    document.querySelector('.panel-col-filter-menu')?.remove();
  }
});

// ── PANEL TABLE SORT ──
var _PANEL_COLS = [
  {key:"res",  label:"Res.",      fn:function(r){return parseInt(r["Res."]||0)||0}},
  {key:"anio", label:"Año Res.",  fn:function(r){return parseInt((fmtD(r["Fecha Res."]||"")).substring(0,4))||0}},
  {key:"sol",  label:"Sol.",      fn:function(r){return parseInt(r["Solicitud"]||0)||0}},
  {key:"anioSol", label:"Año Sol.", fn:function(r){return parseInt((fmtD(r["Fecha Solicitud"]||"")).substring(0,4))||0}},
  {key:"fechaSol", label:"Fecha y Hora Sol.", fn:function(r){const d=_fechaHoraSolInfo(r).date; return d?d.getTime():0;}},
  {key:"ing",  label:"Fecha Ing.",  fn:function(r){const iso=_fechaIngISO(r); return iso ? Number(iso.replace(/-/g,'')) : 0;}},
  {key:"cub",  label:"Cubículo",  fn:function(r){return _cubiculosDeRegistro(r).join(', ').toLowerCase()}},
  {key:"imp",  label:"Importador",fn:function(r){return (r["Importador"]||"").toLowerCase()}},
  {key:"esp",  label:"Especie",   fn:function(r){return (r["Especie"]||"").toLowerCase()}},
  {key:"stat", label:"Status",    fn:function(r){return (r["Status"]||"").toLowerCase()}},
  {key:"ultEvento", label:"Últ. Evento", fn:function(r){
    // Ordena por el timestamp del último evento. Convierte 'DD-MM-YYYY HH:MM'
    // a numérico YYYYMMDDHHMM para comparación cronológica correcta.
    const ev = _ultimoEvento(r);
    const m = String(ev.texto||'').match(/(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
    if(!m) return 0;
    return Number(m[3]+m[2]+m[1]+(m[4]||'00')+(m[5]||'00'));
  }},
];

// ── COLUMNAS EXTRA (Búsqueda Rápida) — agregar cualquier columna de la Sheet ──
// además de las columnas fijas de _PANEL_COLS, vía el botón "Columnas".
const PANEL_CORE_KEYS = new Set([
  'Res.','Fecha Res.','Solicitud','Fecha Solicitud','Año de Ingreso','Ano de Ingreso',
  'Cubículo','Cubiculo','Importador','Especie','Status'
]);
// BUGFIX: CANONICAL_HEADERS se declara mucho más abajo en este mismo script (const,
// con Temporal Dead Zone). Evaluarlo aquí arriba —incluso solo con "typeof"— revienta
// TODO el script con "Cannot access before initialization" y deja la app sin inicializar
// (GS.apiKey nunca se setea). Por eso esto se calcula de forma perezosa dentro de una
// función, invocada recién cuando el usuario abre el desplegable "Agregar columnas".
function _panelOptionalCols() {
  return (typeof CANONICAL_HEADERS!=='undefined' ? CANONICAL_HEADERS : [])
    .filter(h=>!PANEL_CORE_KEYS.has(h));
}
let _panelExtraCols = new Set();
try { _panelExtraCols = new Set(JSON.parse(localStorage.getItem('eca_panel_extra_cols')||'[]')); } catch(e) {}
let _panelHiddenCols = new Set();
try { _panelHiddenCols = new Set(JSON.parse(localStorage.getItem('eca_panel_hidden_cols')||'[]')); } catch(e) {}
try {
  if(!localStorage.getItem('eca_panel_ing_fecha_v1')) {
    _panelHiddenCols.delete('ing');
    localStorage.setItem('eca_panel_hidden_cols', JSON.stringify([..._panelHiddenCols]));
    localStorage.setItem('eca_panel_ing_fecha_v1', '1');
  }
} catch(e) {}
function _togglePanelColVisibility(key) {
  if(_panelHiddenCols.has(key)) _panelHiddenCols.delete(key); else _panelHiddenCols.add(key);
  try { localStorage.setItem('eca_panel_hidden_cols', JSON.stringify([..._panelHiddenCols])); } catch(e) {}
  const pThead=$('panel-thead'); if(pThead) pThead.innerHTML=_panelThead();
  const pTbody=$('panel-tbody'); if(pTbody && window._lastPanelFound) _panelRowsBuild(window._lastPanelFound, pTbody);
  _buildPanelColToggle();
}

// Sincroniza _PANEL_COLS con el set de columnas extra activas (agrega/quita entradas
// dinámicas al final del arreglo estático de columnas fijas).
function _syncPanelExtraCols() {
  for (let i=_PANEL_COLS.length-1; i>=0; i--) {
    const c=_PANEL_COLS[i];
    if (c.extra && !_panelExtraCols.has(c.key)) _PANEL_COLS.splice(i,1);
  }
  _panelExtraCols.forEach(key=>{
    if (!_PANEL_COLS.find(c=>c.key===key)) {
      _PANEL_COLS.push({key, label:key, extra:true, fn:function(r){return String(r[key]||'').toLowerCase();}});
    }
  });
}

function _buildPanelColToggle() {
  const wrap=$('panel-col-toggle-wrap'); if(!wrap) return;
  wrap.innerHTML='';

  const visTitle=document.createElement('div');
  visTitle.textContent='Mostrar / ocultar columnas:';
  visTitle.style.cssText='width:100%;font-size:12px;font-weight:700;color:var(--g400);margin-bottom:2px';
  wrap.appendChild(visTitle);
  _PANEL_COLS.forEach(col=>{
    const visible=!_panelHiddenCols.has(col.key);
    const b=document.createElement('button');
    b.type='button';
    b.textContent=col.label;
    b.style.cssText='font-size:12px;padding:3px 7px;border-radius:6px;cursor:pointer;border:1px solid var(--g200);'
      +(visible?'background:var(--nv);color:#fff':'background:var(--wh);color:var(--g400);text-decoration:line-through');
    b.onclick=()=>_togglePanelColVisibility(col.key);
    wrap.appendChild(b);
  });

  const addTitle=document.createElement('div');
  addTitle.textContent='Agregar columna de la Sheet:';
  addTitle.style.cssText='width:100%;font-size:12px;font-weight:700;color:var(--g400);margin:8px 0 2px';
  wrap.appendChild(addTitle);
  _panelOptionalCols().forEach(key=>{
    const active=_panelExtraCols.has(key);
    const b=document.createElement('button');
    b.type='button';
    b.textContent=key;
    b.style.cssText='font-size:12px;padding:3px 7px;border-radius:6px;cursor:pointer;border:1px solid var(--g200);'
      +(active?'background:var(--nv);color:#fff':'background:var(--wh);color:var(--g400)');
    b.onclick=()=>{
      if(_panelExtraCols.has(key)) _panelExtraCols.delete(key); else _panelExtraCols.add(key);
      try { localStorage.setItem('eca_panel_extra_cols', JSON.stringify([..._panelExtraCols])); } catch(e) {}
      _syncPanelExtraCols();
      window._panelColOrder = null; // fuerza recalcular el orden con la nueva columna
      const pThead=$('panel-thead'); if(pThead) pThead.innerHTML=_panelThead();
      const pTbody=$('panel-tbody'); if(pTbody && window._lastPanelFound) _panelRowsBuild(window._lastPanelFound, pTbody);
      _buildPanelColToggle();
    };
    wrap.appendChild(b);
  });
}
// NOTA: _syncPanelExtraCols()/_buildPanelColToggle() ya NO se ejecutan aquí a nivel
// top-level (ver bugfix arriba) — se invocan desde dentro de init(), al final del
// script, cuando CANONICAL_HEADERS ya está inicializado.


// ── ORDEN MANUAL DE COLUMNAS (Búsqueda Rápida) ──
function _getPanelColOrder() {
  if(window._panelColOrder) return window._panelColOrder;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('eca_panel_col_order')||'null'); } catch(e) {}
  const allKeys = _PANEL_COLS.map(c=>c.key);
  let order = (saved && Array.isArray(saved)) ? saved.filter(k=>allKeys.includes(k)) : [];
  // Claves nuevas (p.ej. columna fija recién agregada al código, o columna extra
  // recién activada) que no estén en el orden guardado: se insertan justo después
  // de su vecina natural anterior (según el orden de _PANEL_COLS), en vez de
  // siempre al final — así una columna fija nueva aparece donde corresponde
  // incluso para usuarios que ya tenían un orden guardado.
  allKeys.forEach((k, i) => {
    if (order.includes(k)) return;
    let insertAt = order.length;
    for (let j = i - 1; j >= 0; j--) {
      const prevIdx = order.indexOf(allKeys[j]);
      if (prevIdx !== -1) { insertAt = prevIdx + 1; break; }
    }
    order.splice(insertAt, 0, k);
  });
  window._panelColOrder = order;
  return window._panelColOrder;
}

function _setPanelColOrder(order) {
  window._panelColOrder = order;
  try { localStorage.setItem('eca_panel_col_order', JSON.stringify(order)); } catch(e) {}
}

function _orderedPanelCols() {
  const order = _getPanelColOrder();
  return order.map(k => _PANEL_COLS.find(c=>c.key===k)).filter(Boolean).filter(c=>!_panelHiddenCols.has(c.key));
}

let _panelDragSrcKey = null;

function _onColDragStart(e, key) {
  _panelDragSrcKey = key;
  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', key); } catch(err) {}
}

function _onColDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
}

function _onColDrop(e, targetKey) {
  e.preventDefault();
  e.stopPropagation();
  const srcKey = _panelDragSrcKey;
  if(!srcKey || srcKey === targetKey) return;
  const order = [..._getPanelColOrder()];
  const srcIdx = order.indexOf(srcKey);
  const tgtIdx = order.indexOf(targetKey);
  if(srcIdx < 0 || tgtIdx < 0) return;
  order.splice(srcIdx, 1);
  order.splice(tgtIdx, 0, srcKey);
  _setPanelColOrder(order);
  // Re-render thead and re-run last search/refresh to rebuild rows in new order
  const pThead = document.getElementById('panel-thead');
  if(pThead) pThead.innerHTML = _panelThead();
  const pTbody = document.getElementById('panel-tbody');
  if(pTbody && window._lastPanelFound) _panelRowsBuild(window._lastPanelFound, pTbody);
}
function _panelThead() {
  var h='<tr><th style="width:28px;cursor:default;position:sticky;top:0;z-index:7" onclick="event.stopPropagation()"><input type="checkbox" id="panel-chk-all" onclick="toggleAllPanelChk(this)" title="Seleccionar todos"></th>';
  _orderedPanelCols().forEach(function(col){
    var act=window._panelSortCol===col.key;
    var dir=window._panelSortDir;
    var arrow=act?(dir===1?" ↑":" ↓"):" ⇅"; // dir=-1=DESC(↓), dir=1=ASC(↑)
    var savedWidth = (window._panelColWidths && window._panelColWidths[col.key]) || '';
    var widthStyle = savedWidth ? ("width:"+savedWidth+"px;") : "";
    var hasFilter = window._panelColFilters && window._panelColFilters[col.key] && window._panelColFilters[col.key].length;
    h+="<th data-colkey=\""+col.key+"\""
       +" ondragover=\"_onColDragOver(event)\""
       +" ondrop=\"_onColDrop(event,'"+col.key+"')\""
       +" onclick=\"_panelSort('"+col.key+"')\" "
       +"style=\"cursor:pointer;user-select:none;white-space:nowrap;position:sticky;top:0;z-index:6;"+widthStyle
       +(act?"border-bottom:2px solid var(--gd);":"")+"\""
       +" title=\"Clic para ordenar\">"
       +"<span class=\"panel-col-grip\" draggable=\"true\" ondragstart=\"_onColDragStart(event,'"+col.key+"')\" onclick=\"event.stopPropagation()\" title=\"Arrastrar para reordenar\">⠿</span> "
       +col.label+"<span style=\"font-size:11px;margin-left:2px;opacity:"
       +(act?"0.9":"0.4")+";color:"+(act?"var(--gd)":"inherit")+"\">"
       +arrow+"</span>"
       +"<span class=\"panel-col-filter-btn"+(hasFilter?" active":"")+"\" onclick=\"event.stopPropagation();_toggleColFilterMenu(event,'"+col.key+"')\" title=\"Filtrar\">▾</span>"
       +"<span class=\"panel-col-resize\" draggable=\"false\" data-colkey=\""+col.key+"\" onclick=\"event.stopPropagation()\" onmousedown=\"event.stopPropagation();_startColResize(event,'"+col.key+"')\"></span>"
       +"</th>";
  });
  return h+"</tr>";
}

// ── REDIMENSIONAR COLUMNAS MANUALMENTE (Búsqueda Rápida) ──
function _startColResize(e, colKey) {
  e.preventDefault();
  e.stopPropagation();
  var th = e.target.closest('th');
  if(!th) return;
  var startX = e.clientX;
  var startWidth = th.offsetWidth;

  function onMove(ev) {
    var newWidth = Math.max(40, startWidth + (ev.clientX - startX));
    th.style.width = newWidth + 'px';
  }
  function onUp() {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    if(!window._panelColWidths) window._panelColWidths = {};
    window._panelColWidths[colKey] = th.offsetWidth;
    try { localStorage.setItem('eca_panel_col_widths', JSON.stringify(window._panelColWidths)); } catch(err) {}
  }
  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onUp);
}

// Restaura anchos guardados al cargar la página
(function _restorePanelColWidths() {
  try {
    var saved = localStorage.getItem('eca_panel_col_widths');
    if(saved) window._panelColWidths = JSON.parse(saved);
  } catch(e) { window._panelColWidths = {}; }
})();
function _sortPanelFound(arr) {
  if(!window._panelSortCol) { window._panelSortCol="sol"; window._panelSortDir=-1; }
  var col=_PANEL_COLS.filter(function(c){return c.key===window._panelSortCol})[0]||_PANEL_COLS[2];
  var dir=(window._panelSortDir!==undefined)?window._panelSortDir:-1;
  // dir=-1 → DESC (mayor a menor), dir=1 → ASC (menor a mayor)
  arr.sort(function(a,b){
    // Cuarentenas "de filtro" (sin Solicitud asociada) siempre van al final,
    // sin importar la columna u orden activo.
    var aSinSol = !String(a["Solicitud"]||"").trim();
    var bSinSol = !String(b["Solicitud"]||"").trim();
    if(aSinSol !== bSinSol) return aSinSol ? 1 : -1;
    // When sorting by Sol.: registros sin resolución (filtro) go after those with same Año Ing.
    if(col.key==="sol") {
      // 1. N° Solicitud DESC
      var va=col.fn(a), vb=col.fn(b);
      if(va!==vb) return va>vb?dir:va<vb?-dir:0;
      // 2. Año ingreso DESC
      var ya=parseInt(a["Año de Ingreso"]||a["Ano de Ingreso"]||0)||0;
      var yb=parseInt(b["Año de Ingreso"]||b["Ano de Ingreso"]||0)||0;
      if(ya!==yb) return ya>yb?-1:1;
      // 3. Año resolución DESC
      var ra=parseInt((fmtD(a["Fecha Res."]||"")).substring(0,4))||0;
      var rb=parseInt((fmtD(b["Fecha Res."]||"")).substring(0,4))||0;
      return ra>rb?-1:ra<rb?1:0;
    }
    var va=col.fn(a), vb=col.fn(b);
    return va>vb?dir:va<vb?-dir:0;
  });
}
function _panelSort(key) {
  if(window._panelSortCol===key){window._panelSortDir=window._panelSortDir*-1;}
  else{window._panelSortCol=key;window._panelSortDir=-1;}
  var found=window._lastPanelFound;
  if(!found||!found.length) return;
  _sortPanelFound(found);
  var pThead=$("panel-thead"),pTbody=$("panel-tbody");
  if(!pThead||!pTbody) return;
  pThead.innerHTML=_panelThead();
  _panelRowsBuild(found, pTbody);
}
// Construye la celda <td> correspondiente a una columna (por key) para una fila de datos.
// Centralizado aquí para que el orden de columnas (drag & drop) se respete dinámicamente.
function _buildPanelCell(key, r, ctx) {
  const td = document.createElement('td');
  td.style.cursor = 'pointer';
  td.addEventListener('click', ctx.loadRow);
  switch(key) {
    case 'res':
      td.style.fontFamily = 'var(--mono)'; td.style.fontWeight = '700';
      td.textContent = ctx.res || 'sin res.';
      if(!ctx.res) td.style.color = 'var(--g400)';
      break;
    case 'anio':
      td.style.fontFamily = 'var(--mono)';
      td.textContent = ctx.yr || '\u2014';
      break;
    case 'sol': {
      td.style.fontFamily = 'var(--mono)';
      td.style.fontWeight = '700';
      td.textContent = ctx.sol || '\u2014';
      const linkSol = r['Link Solicitud PDF'] || '';
      if (linkSol && ctx.sol) {
        td.style.color = 'var(--gd)';
        td.style.textDecoration = 'none';
        td.title = 'Ver solicitud PDF enviada por el importador (clic para abrir)';
        td.addEventListener('mouseenter', function(){ td.style.textDecoration = 'underline'; });
        td.addEventListener('mouseleave', function(){ td.style.textDecoration = 'none'; });
        td.addEventListener('click', function(e){
          e.stopImmediatePropagation();
          window.open(linkSol, '_blank');
        });
      }
      break;
    }
    case 'anioSol':
      td.style.fontFamily = 'var(--mono)'; td.style.color = 'var(--g400)'; td.style.fontSize = '11px';
      td.textContent = (fmtD(r["Fecha Solicitud"]||"")).substring(0,4) || '\u2014';
      break;
    case 'fechaSol': {
      const sol = String(r['Solicitud']||'').trim();
      td.style.fontFamily = 'var(--mono)'; td.style.fontSize = '11px'; td.style.whiteSpace = 'nowrap';
      td.textContent = _fmtFechaHoraSol(r) || '\u2014';
      td.title = (sol && _fechaHoraSolOverrides[sol]) ? 'Hora confirmada manualmente (timbre/PDF de recepción)'
               : String(r['Fecha Hora Envío']||'').trim() ? 'Hora real de envío (portal)'
               : String(r['Fecha Reserva']||'').trim() ? 'Hora real de reserva de borrador (portal)'
               : 'Sin hora confirmada — se muestra solo la fecha';
      break;
    }
    case 'ing':
      td.style.fontFamily = 'var(--mono)'; td.style.fontSize = '11px'; td.style.whiteSpace = 'nowrap';
      td.textContent = _fmtFechaIng(r) || '\u2014';
      td.title = 'Fecha de ingreso a la ECA';
      break;
    case 'cub': {
      td.style.fontFamily = 'var(--mono)'; td.style.fontSize = '11px';
      const cubs = _cubiculosDeRegistro(r);
      td.textContent = cubs.length ? cubs.join(', ') : '\u2014';
      if(cubs.length>1) td.title = cubs.length+' cubículos: '+cubs.join(', ');
      break;
    }
    case 'imp':
      td.classList.add('pcol-left');
      td.textContent = (r["Importador"]||'').trim() || '\u2014';
      break;
    case 'esp': {
      td.classList.add('pcol-left');
      td.style.fontStyle = 'italic'; td.style.fontSize = '11px';
      const _espTxt = _especiesConsolidadas(r); // texto plano para el tooltip
      td.title = _espTxt;
      // innerHTML (no textContent) para colorear el conteo de recibidas; el
      // nombre de la especie va escapado dentro de _formatearEspeciesPorGenero_.
      td.innerHTML = _especiesConsolidadas(r, true) || '\u2014';
      break;
    }
    case 'stat': {
      const badge = document.createElement('span');
      badge.className = 'badge ' + ctx.sc;
      badge.textContent = ctx.st;
      badge.style.cursor = 'pointer';
      badge.title = 'Ver ficha resumen';
      badge.addEventListener('click', function(e){
        e.stopPropagation(); // no disparar la carga del registro completo
        mostrarFichaResumen(r);
      });
      td.appendChild(badge);
      if(_esAnulada(r)) {
        const mot = _motivoAnulacion(r);
        const mini = document.createElement('span');
        mini.className = 'anul-motivo-mini';
        mini.textContent = mot || 'Sin motivo';
        if(!mot) mini.style.color = 'var(--err)';
        badge.title = 'Motivo de anulación: ' + (mot || 'sin motivo registrado') + ' — clic: ficha resumen';
        mini.title = badge.title;
        td.appendChild(mini);
      }
      break;
    }
    case 'ultEvento': {
      const ev = _ultimoEvento(r);
      td.style.fontFamily = 'var(--mono)'; td.style.fontSize = '11px';
      td.style.whiteSpace = 'nowrap';
      td.textContent = ev.texto || '\u2014';
      if(ev.tipo) { td.title = ev.tipo + (ev.valor ? (': ' + ev.valor) : ''); }
      if(ev.color) td.style.color = ev.color;
      break;
    }
    default: {
      // Columnas extra agregadas por el usuario vía el botón "Columnas" —
      // muestran el valor crudo de la Sheet para esa clave.
      const raw = String(r[key]||'').trim();
      td.style.fontSize = '11px';
      td.textContent = raw || '\u2014';
      if(!raw) td.style.color = 'var(--g400)';
      break;
    }
  }
  return td;
}

// Últ. Evento (Búsqueda Rápida): devuelve el evento más reciente del registro,
// combinando dos orígenes — la traza del portal de importadores (Fecha Hora
// Envío / Cancelación / Reserva, escritas por Code.gs) y la traza interna SAG
// (Fecha/Tipo Último Evento SAG, escrita por index_v2 cada vez que cambia el
// badge de estado: aprobar/rechazar, avance de etapas, cambios de Estado Res.,
// etc.). Se elige el candidato con el timestamp real más reciente, no un
// origen fijo — así conviven ambas trazas sin perder eventos posteriores.
// Formato de esas columnas: 'DD-MM-YYYY HH:MM'.
function _ultimoEvento(r) {
  const envio   = String(r['Fecha Hora Envío']||'').trim();
  const cancel  = String(r['Fecha Hora Cancelación']||'').trim();
  const reserva = String(r['Fecha Reserva']||'').trim();
  const sagFecha= String(r['Fecha Último Evento SAG']||'').trim();
  const sagTipo = String(r['Tipo Último Evento SAG']||'').trim();

  const candidatos = [];
  if(envio)   candidatos.push({ texto:envio,   tipo:'Envío firmado',        valor:envio });
  if(reserva) candidatos.push({ texto:reserva, tipo:'Reserva (borrador)',   valor:reserva, color:'var(--g400)' });
  if(cancel)  candidatos.push({ texto:cancel,  tipo:'Cancelada',            valor:cancel,  color:'var(--g400)' });
  if(sagFecha)candidatos.push({ texto:sagFecha,tipo:sagTipo||'Actualización SAG', valor:sagFecha });

  if(!candidatos.length) return { texto:'', tipo:'', valor:'' };

  let mejor = candidatos[0], mejorFecha = _parseFechaHoraEvento(mejor.texto);
  for(let i=1;i<candidatos.length;i++){
    const f = _parseFechaHoraEvento(candidatos[i].texto);
    if(f && (!mejorFecha || f > mejorFecha)){ mejor = candidatos[i]; mejorFecha = f; }
  }
  return mejor;
}

function _panelRowsBuild(found, tbodyEl) {
  tbodyEl.innerHTML = '';
  const orderedCols = _orderedPanelCols();
  found.forEach(function(r){
    var res=r["Res."]||"";
    var yr=(fmtD(r["Fecha Res."]||"")).substring(0,4);
    var sol=r["Solicitud"]||"";
    var rows = _filasDelRegistro(r);
    var _beEntrada = badgeEstadoEntrada(r["Status"], res);
    var bp = _beEntrada ? {label:_beEntrada.label, cls:_beEntrada.cls, pendientes:[]} : (res ? (rows.length ? calcBadgePriority(rows) : _badgeResolucionSinMaterial(r)) : {label: r["Estado Res."]||"Sin Firma", cls: r["Estado Res."]==='Enviada a Firma Res. Ingreso' ? 'badge-gd' : 'badge-nv', pendientes:[]});
    var st = bp.label;
    var sc = bp.cls;
    var loadRow = function(){ if(typeof _rzAbrirRS === 'function') _rzAbrirRS(String(res).trim(), yr, String(res).trim() ? '' : String(sol).trim()); else cargarFichaPanel(res, yr, sol); };
    var ctx = {res, yr, sol, st, sc, loadRow, badgePriority: bp};

    var tr = document.createElement('tr');
    tr.style.cursor = 'default';
    tr.dataset.res = String(res).trim();
    tr.dataset.sol = String(sol).trim();

    var tdChk = document.createElement('td');
    tdChk.style.textAlign = 'center';
    var chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.className = 'panel-chk';
    chk.dataset.res = res;
    chk.dataset.sol = sol;
    chk.dataset.yr = yr;
    chk.addEventListener('click', function(e){
      e.stopPropagation();
      togglePanelChkVisual(chk);
    });
    tdChk.appendChild(chk);
    tr.appendChild(tdChk);

    orderedCols.forEach(function(col){
      tr.appendChild(_buildPanelCell(col.key, r, ctx));
    });

    tbodyEl.appendChild(tr);
  });
}
// ── ELIMINAR REGISTROS SELECCIONADOS (Panel de Consulta) ──
function togglePanelChkVisual(chk) {
  chk.classList.toggle('panel-chk-ticked', chk.checked);
}

function toggleAllPanelChk(master) {
  document.querySelectorAll('.panel-chk').forEach(c => {
    c.checked = master.checked;
    c.classList.toggle('panel-chk-ticked', c.checked);
  });
}

function confirmarEliminarSeleccionadosPanel() {
  const checked = [...document.querySelectorAll('.panel-chk:checked')];
  if(!checked.length) { setS('Seleccione al menos un registro para eliminar.','warn'); return; }
  const items = checked.map(c => ({res: c.dataset.res||'', sol: c.dataset.sol||''}));
  const labels = items.map(it => it.res ? `Res. ${it.res}` : `Sol. ${it.sol} (sin res.)`);
  showModal(
    '¿Eliminar ' + items.length + ' registro(s)?',
    'Se eliminarán PERMANENTEMENTE todos los datos asociados (Detalle y Material) de: ' +
      labels.join(', ') + '. Esta acción no se puede deshacer.',
    () => { closeModal(); eliminarRegistrosCompletos(items); },
    'Eliminar definitivamente',
    'btn-danger'
  );
}



async function eliminarRegistrosCompletos(items) {
  if(!GS.sheetId){ setS('Configure la conexión a Google Sheets.','warn'); return; }
  if(window._saving){ setS('Hay un guardado en curso, espere.','warn'); return; }
  window._saving = true;
  setS('Eliminando registros...','');
  try {
    await ensureToken();
    // Get tab IDs for Detalle and Material
    const sheetMeta = await sheetsFetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
    if(!sheetMeta.ok) throw new Error(`No se pudo leer la estructura del libro (${sheetMeta.status}). No se eliminó nada.`);
    const sheetMetaJson = await sheetMeta.json();
    const detailSheet = (sheetMetaJson.sheets||[]).find(s=>s.properties?.title===SHEET_DETALLE);
    const matSheet     = (sheetMetaJson.sheets||[]).find(s=>s.properties?.title===SHEET_MATERIAL);
    // La pestaña Detalle es obligatoria: antes, si no se encontraba, se usaba la pestaña 0 (la primera) y se borraban filas de otra hoja.
    if(!detailSheet) throw new Error(`No se encontró la pestaña "${SHEET_DETALLE}". No se eliminó nada.`);
    const detailTabId  = detailSheet.properties.sheetId;
    const matTabId     = matSheet?.properties?.sheetId;

    // Fetch fresh rows from both sheets (lecturas estrictas: un error de red/cuota aborta sin borrar)
    const detailRows = await fetchAllRowsStrict();
    const matRows = matTabId!==undefined ? await fetchSheetRowsStrict(SHEET_MATERIAL) : [];

    const detHdr = detailRows[0]||[];
    const iRes = detHdr.indexOf('Res.'), iSol = detHdr.indexOf('Solicitud');
    const matHdr = matRows[0]||[];
    const iMRes = matHdr.indexOf('Res.'), iMSol = matHdr.indexOf('Solicitud');

    const detailToDelete = [];
    const matToDelete = [];

    items.forEach(({res, sol}) => {
      detailRows.slice(1).forEach((row,i) => {
        const rRes = iRes>=0 ? String(row[iRes]||'').trim() : '';
        const rSol = iSol>=0 ? String(row[iSol]||'').trim() : '';
        const matches = res ? rRes===res.trim() : (rSol===sol.trim() && !rRes);
        if(matches) detailToDelete.push(i+1);
      });
      if(matTabId!==undefined) {
        matRows.slice(1).forEach((row,i) => {
          const rRes = iMRes>=0 ? String(row[iMRes]||'').trim() : '';
          const rSol = iMSol>=0 ? String(row[iMSol]||'').trim() : '';
          const matches = res ? rRes===res.trim() : (rSol===sol.trim() && !rRes);
          if(matches) matToDelete.push(i+1);
        });
      }
    });

    const requests = [];
    [...new Set(detailToDelete)].sort((a,b)=>b-a).forEach(idx => {
      requests.push({deleteDimension:{range:{sheetId:detailTabId,dimension:'ROWS',startIndex:idx,endIndex:idx+1}}});
    });
    if(matTabId!==undefined) {
      [...new Set(matToDelete)].sort((a,b)=>b-a).forEach(idx => {
        requests.push({deleteDimension:{range:{sheetId:matTabId,dimension:'ROWS',startIndex:idx,endIndex:idx+1}}});
      });
    }

    if(!requests.length) { setS('No se encontraron filas para eliminar.','warn'); return; }

    const delResp = await sheetsFetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({requests})});
    if(!delResp.ok) {
      const dt = await delResp.text().catch(()=> '');
      throw new Error(`Google respondió ${delResp.status}: no se eliminó nada. ${dt.substring(0,120)}`);
    }

    setS(`${items.length} registro(s) eliminado(s) correctamente.`,'ok');
    // Clear cache for deleted records if currently loaded
    items.forEach(({res, sol}) => {
      const activeRes = (v('f2-nres')||'').trim();
      const activeSol = (v('f1-nsol')||'').trim();
      if((res && res===activeRes) || (sol && sol===activeSol && !activeRes)) {
        limpiarFormSilent();
      }
    });
    await recargar();
  } catch(e) {
    if(/401/.test(e.message)) {
      accessToken = null;
      setS('Token expirado. Intente eliminar nuevamente.','err');
    } else {
      setS('Error eliminando: '+e.message,'err');
    }
  } finally {
    window._saving = false;
  }
}

function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  const icon = document.getElementById('sb-toggle-icon');
  const isCollapsed = sb.classList.toggle('sb-collapsed');
  icon.textContent = isCollapsed ? '⇥' : '⇤';
  icon.title = isCollapsed ? 'Expandir menú' : 'Colapsar menú';
}

function goStage(n) {
  // Permission gate — block navigation if the current role lacks access to this stage
  const p = window._currentPerms;
  if(p) {
    const stagePermMap = {
      'hist':(p.ver_panel||p.ver_busqueda), 'alerts':p.ver_alertas, 'capacidad':p.ver_alertas, 'tramites':(p.ver_panel||p.ver_busqueda),
      'requisitos':(p.ver_panel||p.ver_busqueda), 'pesticidas':(p.ver_panel||p.ver_busqueda),
      'seggeneral':(p.ver_panel||p.ver_busqueda),
      1:p.editar_e1, 2:p.editar_e2, 3:p.editar_e3, 4:p.editar_e4,
      5:p.editar_e5, 6:p.editar_e6, 7:p.editar_e7,
      'config':p.ver_config, 'usuarios':p.gestionar_usuarios,'importadores':(p.ver_panel||p.ver_busqueda||p.gestionar_usuarios),
      'voz':!p.solo_consulta
    };
    if(stagePermMap.hasOwnProperty(n) && !stagePermMap[n]) {
      setS('No tiene permiso para acceder a esta sección.', 'warn');
      return;
    }
  }
  document.querySelectorAll('.stage').forEach(e=>e.classList.remove('active'));
  document.querySelectorAll('.sb-item').forEach(e=>e.classList.remove('active'));
  if(n===3) setTimeout(renderEstablecimientoTable, 80);
  if(n==='panel') { n='hist'; setTimeout(()=>{ showPanelTab(1); }, 50); }
  if(n==='hist') { setTimeout(()=>{ if(document.getElementById('panel-content-1')?.classList.contains('active') && !document.querySelector('#panel-tbody tr')) showPanelTab(1); }, 60); }
  if(n==='alerts') { setTimeout(()=>{ buildAlerts(); renderAlertsStage(); }, 80); }
  if(n==='seguimiento') { setTimeout(renderSeguimientoTabla, 80); }
  if(n==='capacidad') { setTimeout(()=>{ capRender(); capCargarRecepcion(); const pc=document.getElementById('cap-p-cond'); if(pc && !pc.hidden) condRender(); }, 60); }
  if(n==='importadores') { setTimeout(()=>{ try{ impAbrir(); }catch(e){} }, 60); }
  if(n==='tramites') { setTimeout(()=>{ tramCargar(); }, 60); }
  if(n==='requisitos') { setTimeout(()=>{ renderRequisitos(); }, 60); }
  if(n==='pesticidas') { setTimeout(()=>{ renderPesticidas(); }, 60); }
  if(n==='seggeneral') { setTimeout(()=>{ sggCargar(false); }, 60); }
  if(n==='usuarios') { setTimeout(recargarUsuarios, 80); }
  if(n==='bitacora') { setTimeout(()=>{ renderBitacoraStage(); }, 60); }
  if(n==='voz') { setTimeout(()=>{ cargarPropuestasVoz(false); }, 60); }
  if(n===6) setTimeout(()=>{ renderCierreTabs(); }, 50);
  const stEl=$('stage-'+n); if(stEl) stEl.classList.add('active');
  const navEl=$('nav-'+n); if(navEl) navEl.classList.add('active');
  currentStage=n;
  if(n==='config') cargarEstadoRecepcion();
  if(n===2) { window._resEspRows=null; updateReadonlyRefs(); }
  if(n===3) {
    updateResBars();
    // Re-render verif table with latest data from Material — keeps Etapa III in sync
    // with anything changed in Etapa I/II since last load, PERO preservando
    // ediciones sin guardar (N° Plantas Establ./Brotadas/Cant.Real/Obs./check)
    // que el usuario ya haya tipeado en la tabla antes de cambiar de etapa.
    if(window._loadedEspData && window._loadedEspData.length) {
      setTimeout(()=>{
        const tbExists = document.getElementById('verif-body');
        let liveMap = null;
        if(tbExists && tbExists.children.length) {
          syncVerifFromDOM();
          liveMap = {};
          verifRows.forEach(r=>{
            const key=(r.especie||'')+'|'+(r.variedad||'');
            liveMap[key]=r;
          });
        }
        const merged = liveMap ? window._loadedEspData.map(e=>{
          const key=(e.especie||'')+'|'+(e.variedad||'');
          const live=liveMap[key];
          if(!live) return e;
          return Object.assign({}, e, {
            nplanEstab: live.nplan,
            nplan:      live.nplan,
            nplanBrot:  live.nplanBrot,
            brotR1:     live.brotR1,
            brotR2:     live.brotR2,
            cantReal:   live.cantReal,
            obs:        live.obs,
            ok:         live.ok
          });
        }) : window._loadedEspData;
        renderVerifTable(merged);
      }, 60);
    }
  }
  if(n===4) { updateResBars(); renderAnalisisTabs(); }
  if(n===5) renderCobroTabs();

  if(n===7) { showTab(7,0); setTimeout(updateReadonlyRefs, 50); }
  window.scrollTo({top:0,behavior:'smooth'});
  updateSidebarDots();
}

function showTab(stage, idx) {
  const tabs = document.querySelectorAll(`#stage-${stage} .tab, #tabs-${stage} .tab`);
  const panels = document.querySelectorAll(`#stage-${stage} .tab-panel`);
  tabs.forEach((t,i)=>t.classList.toggle('active',i===idx));
  panels.forEach((p,i)=>p.classList.toggle('active',i===idx));
  // Estadía table now lives in stage 6 tab 1
  // Cobro Estadía tab removed — no secondary tab for stage 6
  // Re-fit folio/corr inputs now that the tab is visible
  if(stage===4) {
    setTimeout(()=>{
      document.querySelectorAll('[id^="ae-folio-"],[id^="ae-cd-"],[id^="ae-ch-"]')
        .forEach(el=>autoFitInput(el));
    }, 50);
  }
}

// ── GS CONFIG ──
// v2 default Sheet ID (SAG ECA v2)
const V2_SHEET_ID = CFG_ENTORNO.sheetId;   // ver ENTORNO en js/00-config-seguridad.js

// Fixed application credentials — not editable by end users.
// These authorize the APP to talk to Sheets/Drive; individual login is handled separately.
const FIXED_API_KEY  = 'AIzaSyCq3BMsIKRiKDm_7O5_Hmg53GVXgKM-2p8';
const FIXED_OAUTH_ID = '328217173040-b0jhb0o6e1jpdfqf7jmm8grh5fdh5cst.apps.googleusercontent.com';

function loadSavedConfig() {
  GS.sheetId       = localStorage.getItem('gs_v2_sheet_id')  || V2_SHEET_ID;
  GS.apiKey        = FIXED_API_KEY;
  GS.oauthClientId = FIXED_OAUTH_ID;
  try { localStorage.removeItem('anthropic_key'); } catch(e) {}  // clave antigua: ya no se guarda en el navegador
  if(GS.sheetId)       sv('cfg-sheet-id', GS.sheetId);
  if(!localStorage.getItem('gs_v2_sheet_id')) sv('cfg-sheet-id', V2_SHEET_ID);
  if(GS.sheetId && GS.apiKey) setTimeout(async ()=>{ await recargar(); }, 600);
}

function guardarConfig() {
  GS.sheetId       = v('cfg-sheet-id');
  GS.apiKey        = FIXED_API_KEY;
  GS.oauthClientId = FIXED_OAUTH_ID;
  if(GS.sheetId)       localStorage.setItem('gs_v2_sheet_id', GS.sheetId);
  $('cfg-result').innerHTML='<span style="color:var(--ok)">Configuracion guardada.</span>';
}

function setGSDot(state, msg) {
  const dot=$('gs-dot'), txt=$('gs-txt');
  if(dot) { dot.className='dot '+(state==='ok'?'ok':state==='warn'?'warn':'err'); }
  if(txt) txt.textContent = msg||'';
}

async function testConexion() {
  if(!GS.sheetId||!GS.apiKey) { $('cfg-result').innerHTML='<span style="color:var(--err)">Ingrese Sheet ID y API Key.</span>'; return; }
  $('cfg-result').innerHTML='Probando...';
  try {
    const r=await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_DETALLE}!A1:A1?key=${GS.apiKey}`);
    if(r.ok) { $('cfg-result').innerHTML='<span style="color:var(--ok)">Conexion exitosa.</span>'; setGSDot('ok','Conectado'); await recargar(); }
    else { $('cfg-result').innerHTML=`<span style="color:var(--err)">Error ${r.status}</span>`; setGSDot('err','Error'); }
  } catch(e) { $('cfg-result').innerHTML=`<span style="color:var(--err)">Sin conexion</span>`; setGSDot('err','Sin conexión'); }
}

// ── GS LOAD ──
// ── LOAD REFERENCE DATA FROM SHEETS ──
async function loadRefData() {
  if(!GS.sheetId || !GS.apiKey) return;
  if(_refLoading) return;
  if(_refLoaded)  return;
  _refLoading = true;
  try {
    // Single batchGet request for all 3 reference sheets (1 API call instead of 3)
    const ranges = [SHEET_IMPORTADORES, SHEET_PROVEEDORES, SHEET_PORTAINJERTOS]
      .map(s => `ranges=${encodeURIComponent(s)}`).join('&');
    const url = `${BASE_URL}/${GS.sheetId}/values:batchGet?${ranges}&key=${GS.apiKey}`;
    const resp = await fetch(url);
    if(!resp.ok) {
      const errText = await resp.text();
      console.warn('loadRefData batchGet error:', resp.status, errText.substring(0,200));
      _refLoading=false;
      setS('Error cargando listas: '+resp.status,'err');
      return;
    }
    const data = await resp.json();
    const vrs  = data.valueRanges || [];
    if(vrs[0]) { refImportadores  = rowsToObj(vrs[0].values||[]); populateImportadores(); }
    if(vrs[1]) { refProveedores   = rowsToObj(vrs[1].values||[]); populateProveedores(); }
    if(vrs[2]) { refPortainjertos = rowsToObj(vrs[2].values||[]); populatePortainjertos(); }
    _refLoaded  = true;
    _refLoading = false;
    setS(`Datos cargados: ${refImportadores.length} importadores, ${refProveedores.length} proveedores, ${refPortainjertos.length} portainjertos.`,'ok');
  } catch(e) {
    _refLoading = false;
    console.warn('loadRefData error:', e);
    setS('Error cargando datos de referencia: '+e.message,'err');
  }
  // Carga independiente de RequisitosFitosanitarios / PaisesUE: si estas pestañas
  // aun no existen en el Sheet, esto no debe romper la carga de las 3 pestañas de arriba.
  try {
    const ranges2 = [SHEET_REQUISITOS, SHEET_PAISES_UE, SHEET_PLAGAS]
      .map(s => `ranges=${encodeURIComponent(s)}`).join('&');
    const url2 = `${BASE_URL}/${GS.sheetId}/values:batchGet?${ranges2}&key=${GS.apiKey}`;
    const resp2 = await fetch(url2);
    if(resp2.ok) {
      const data2 = await resp2.json();
      const vrs2 = data2.valueRanges || [];
      if(vrs2[0]) refRequisitos = rowsToObj(vrs2[0].values||[]);
      if(vrs2[1]) refPaisesUE   = rowsToObj(vrs2[1].values||[]);
      if(vrs2[2] && !_plagasSAplicadas) _enriquecerPlagasConS(rowsToObj(vrs2[2].values||[]));
      // Si Etapa I ya estaba abierta cuando terminó de cargar (badge mostraba
      // "Verificando..."), recalcula ahora con los datos ya disponibles.
      if (typeof actualizarBadgeFitosanitario === 'function') actualizarBadgeFitosanitario();
    } else {
      console.warn('RequisitosFitosanitarios/PaisesUE no disponibles aun (status '+resp2.status+'). El resuelvo usara los valores por defecto de la plantilla.');
    }
  } catch(e) {
    console.warn('No se pudieron cargar RequisitosFitosanitarios/PaisesUE:', e.message);
  }
}

function populateImportadores() {
  const sel = $('f1-imp'); if(!sel) return;
  const current = sel.value;
  sel.innerHTML = '<option value="">— Seleccionar —</option>';
  [...refImportadores].sort((a,b)=>(a['Nombre']||'').localeCompare(b['Nombre']||'','es')).forEach(r => {
    const o = document.createElement('option');
    var _n=(r['Nombre']||'').trim(); o.value=_n; o.textContent=_n;
    sel.appendChild(o);
  });
  if(current) sel.value = current;
}

function populateProveedores() {
  const dl = $('prov-dl'); if(!dl) return;
  dl.innerHTML = [...refProveedores].sort((a,b)=>(a['Nombre']||'').localeCompare(b['Nombre']||'','es')).map(r =>
    `<option value="${escA((r['Nombre']||'').replace(/"/g,'&quot;'))}">`
  ).join('');
}

function populatePortainjertos() {
  let dl = document.getElementById('pi-dl');
  if(!dl) { dl = document.createElement('datalist'); dl.id='pi-dl'; document.body.appendChild(dl); }
  dl.innerHTML = [...refPortainjertos].sort((a,b)=>(a['Nombre']||'').localeCompare(b['Nombre']||'','es')).map(r =>
    `<option value="${escA((r['Nombre']||'').replace(/"/g,'&quot;'))}">`
  ).join('');
}

// ── Cubículo: Google Sheets convierte "6.10" en fecha (6-oct) al escribir con
// USER_ENTERED. Se normaliza al leer y se escribe con apóstrofo (texto).
const _CUB_COLS = new Set(['Cubículo','Cubículo2','Cubiculo','Cubiculo2']);
function _cubNorm(v) {
  const t = String(v == null ? '' : v).trim(); if (!t) return '';
  let m = t.match(/^(\d{1,2})[-\/](\d{1,2})[-\/]\d{2,4}$/);          // 06-10-2026
  if (m) return (+m[1]) + '.' + (+m[2]);
  m = t.match(/^\d{4}-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/);              // 2026-10-06
  if (m) return (+m[2]) + '.' + (+m[1]);
  return t.replace(/^'/, '');
}
// ── Especie: nomenclatura científica (Género con mayúscula inicial, epíteto,
// var./subsp./spp. y «x» de híbridos en minúscula). Corrige al leer los
// nombres escritos en mayúsculas (p. ej. «PRUNUS AVIUM» → «Prunus avium»);
// al guardar el registro queda corregido también en la planilla.
const _ESP_COLS = new Set(['Especie','Especie Análisis']);
function _espNorm(v) {
  const s = String(v == null ? '' : v); if (!s.trim()) return s;
  const n = s.trim().split(/(\s*[,;]\s*)/).map(part => {
    if (/^\s*[,;]\s*$/.test(part)) return part;
    return part.split(/(\s+[xX×]\s+)/).map(nm => {
      if (/^\s+[xX×]\s+$/.test(nm)) return ' x ';
      const w = nm.trim().split(/\s+/); if (!w[0]) return nm;
      return [w[0].charAt(0).toUpperCase() + w[0].slice(1).toLowerCase(), ...w.slice(1).map(x => x.toLowerCase())].join(' ');
    }).join('');
  }).join('');
  return n === s.trim() ? s : n;
}
function _cubOut(col, v) {
  if (!_CUB_COLS.has(col)) return v;
  const c = _cubNorm(v); return c ? "'" + c : '';
}

async function recargar() {
  if(!GS.sheetId||!GS.apiKey) return;
  _refLoaded = false; // allow ref data to reload with fresh data
  setGSDot('warn','Cargando...');
  try {
    const r=await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_DETALLE}?key=${GS.apiKey}`);
    if(!r.ok) throw new Error(r.status);
    const d=await r.json();
    const vals=d.values||[];
    if(!vals.length) { setS('Sin datos en la hoja.','warn'); return; }
    const headers=vals[0];
    gsData=vals.slice(1).map(row=>{ const o={}; headers.forEach((h,i)=>o[h]=_CUB_COLS.has(h)?_cubNorm(row[i]):_ESP_COLS.has(h)?_espNorm(row[i]||''):(row[i]||'')); return o; });
    buildRecordIndex();
    setTimeout(()=>{ try{ const ih=document.getElementById('inicio-home'); if(ih&&ih.classList.contains('on')&&typeof _ihHoyRender==='function') _ihHoyRender(); }catch(e){} }, 1500);
    loadProveedores();
    // Load Material sheet into cache for alerts species/variety display
    fetchSheetRows(SHEET_MATERIAL).then(rows => {
      if (!rows.length) return;
      const hdr = rows[0];
      _matData = rows.slice(1).map(row => { const o={}; hdr.forEach((h,i)=>o[h]=_ESP_COLS.has(h)?_espNorm(row[i]||''):(row[i]||'')); return o; });
    }).catch(()=>{});
    setTimeout(()=>loadRefData(), 500); // delay to avoid 429
    filterHist();
    if(document.getElementById('panel-content-1')?.classList.contains('active') && currentStage==='hist') { try{ _pbDesdeOpciones(); buscarPanelDefault(); }catch(e){} }
    if(document.getElementById('panel-content-2')?.classList.contains('active') && typeof generarReportePMG==='function') generarReportePMG();
    initTimeline();
    // Re-populate timeline if a record is already loaded
    if(_activeRes && _lastLoadedRow && Object.keys(_lastLoadedRow).length) {
      const _r0=_lastLoadedRow;
      const _res=String(_r0['Res.']||'').trim();
      const _yr=fmtD(_r0['Fecha Res.']||'').substring(0,4);
      const _rows=gsData.filter(x=>{
        const xr=String(x['Res.']||'').trim();
        if(_res) return xr===_res && (!_yr||fmtD(x['Fecha Res.']||'').substring(0,4)===_yr);
        return String(x['Solicitud']||'').trim()===String(_r0['Solicitud']||'').trim();
      });
      updateTimeline(_res,_yr,_rows.length?_rows:[_r0]);
    }
    await _cargarAlertasDescartadasSheet();
    buildAlerts();
    // Reload anRows from fresh gsData for the active record — keeps analysis in sync after save
    if(_activeRes && _lastLoadedRow && Object.keys(_lastLoadedRow).length) {
      const _r0=_lastLoadedRow, _res=String(_r0['Res.']||'').trim();
      const _yr=fmtD(_r0['Fecha Res.']||'').substring(0,4);
      const _sol=String(_r0['Solicitud']||'').trim();
      const _fresh=gsData.filter(x=>{
        const xr=String(x['Res.']||'').trim();
        if(_res) return xr===_res && (!_yr||fmtD(x['Fecha Res.']||'').substring(0,4)===_yr);
        return String(x['Solicitud']||'').trim()===_sol && !xr;
      });
      if(_fresh.length) {
        const _abt={V:[],H:[],B:[],F:[],E:[],N:[]};
        _fresh.forEach(x=>{
          const tipo=String(x['Analisis']||x['Álisis']||x['Análisis']||'').toUpperCase();
          const pat=x['Patógenos']||x['Patogenos']||'';
          if(!tipo&&!pat) return;
          const k=tipo.includes('VIROL')?'V':tipo.includes('MICOL')?'H':tipo.includes('BACTERIOL')?'B':
                  tipo.includes('FITOPLASMA')?'F':tipo.includes('ENTOMOL')?'E':tipo.includes('NEMATOL')?'N':'V';
          const _f=x['Folio']||'',_cd=x['Corr. Desde']||'',_ch=x['Corr. Hasta']||'';
          const _hasFin=!!(x['Fecha Informe Fitosanitario']||'').trim();
          const _r2=x['Resultado']||'';
          const _rfix=(!_f&&!_cd&&!_ch&&!_hasFin)?_naSinSint(x,_r2):(['-','—','--'].includes((_r2||'').trim())?'':(_r2||''));
          _abt[k].push({tipo_an:x['Análisis']||x['Analisis']||'',especie:cleanEspecie(x['Especie']||''),patogeno:pat,
            estado:x['Estado Análisis']||x['Estado Analisis']||'',resultado:_rfix,
            tecnica:x['Técnica']||x['Tecnica']||'',folio:_f,corr_desde:_cd,corr_hasta:_ch,
            n_muestras:x['N° Muestras']||'',obs:x['Obs.']||'',
            sps:x['SPS análisis']||'',core:x['CORE/Factura']||'',
            ccaa_est:x['Fecha estimada de CCAA']||'',ccaa_real:x['Fecha Real de CCAA']||'',
            tdm:x['Fecha muestreo/Indexaje']||'',tdm_est:x['Fecha Estimada Muestreo']||'',
            envio:x['Fecha de envío']||'',
            fecha_inf:x['Fecha Informe Fitosanitario']||''});
        });
        // Only replace anRows if user has NOT made unsaved edits to analysis
        if(!_anRowsModified) {
          anRows=_abt; _anRowsModified=false;
        }
      }
    }
    setGSDot('ok',`${gsData.length} registros`);
    setS(`${gsData.length} registros cargados desde Google Sheets.`,'ok');
  } catch(e) { setGSDot('err','Error'); setS('Error cargando datos: '+e.message,'err'); }
}

function rowsToObj(values) {
  if(!values||!values.length) return [];
  const h=values[0];
  return values.slice(1).map(row=>{ const o={}; h.forEach((k,i)=>o[k]=row[i]||''); return o; });
}

// ── RECORD INDEX ──
// Key: "RES|YEAR" for records with resolution, "SOL|sol:NSOL" for records without
function buildRecordIndex() {
  _histKeys=[];
  const seen=new Set();
  gsData.forEach(r=>{
    const res=String(r['Res.']||'').trim();
    const yr=fmtD(r['Fecha Res.']||'').substring(0,4);
    let k;
    if(res) {
      k=res+'|'+yr;
    } else {
      const sol=String(r['Solicitud']||'').trim();
      if(!sol) return;
      k='|sol:'+sol;
    }
    if(!seen.has(k)){ seen.add(k); _histKeys.push(k); }
  });
}

// Parse a record key back to {res, yr, sol}
function parseRecordKey(k) {
  if(!k) return {res:'',yr:'',sol:''};
  if(k.startsWith('|sol:')) return {res:'',yr:'',sol:k.slice(5)};
  const [res,yr]=k.split('|');
  return {res:res||'',yr:yr||'',sol:''};
}

// Get all rows for a record key
function getRowsForKey(k) {
  const {res,yr,sol}=parseRecordKey(k);
  if(res) {
    return gsData.filter(r=>{
      if(String(r['Res.']||'').trim()!==res) return false;
      return !yr||fmtD(r['Fecha Res.']||'').substring(0,4)===yr;
    });
  } else if(sol) {
    // Sin resolución: match by Solicitud AND empty Res.
    return gsData.filter(r=>String(r['Solicitud']||'').trim()===sol && !String(r['Res.']||'').trim());
  }
  return [];
}

// ── ACTIVE RECORD ──
function setActiveRecord(res, year, rows) {
  // Build the correct key depending on whether there's a resolution
  const sol=rows?.[0]?.['Solicitud']||'';
  _activeRes = res ? (res+'|'+(year||'')) : ('|sol:'+sol);
  try { _ihRecordarReciente(_activeRes); } catch(e) {}
  _histIdx=_histKeys.indexOf(_activeRes);
  const badge=$('active-badge'), text=$('active-text'), mode=$('mode-badge');
  const navBtns=$('nav-btns'), editBtn=$('btn-edit');
  const imp=v('f1-imp')||rows?.[0]?.['Importador']||'';
  const impShort=imp.length>20?imp.substring(0,18)+'...':imp;
  if(badge){ badge.style.display='flex'; }
  if(res) {
    if(text) text.textContent=`Res. ${res}${year?' / '+year:''}${impShort?' — '+impShort:''}`;
  } else {
    if(text) text.textContent=`Sol. ${sol}${impShort?' — '+impShort:''} (sin Res.)`;
  }
  if(mode) mode.textContent=_isEditMode?'Edición':'Solo lectura';
  if(navBtns){ navBtns.style.display='flex'; }
  const prev=$('btn-prev'), next=$('btn-next');
  if(prev) prev.style.opacity=_histIdx>0?'1':'0.3';
  if(next) next.style.opacity=_histIdx<_histKeys.length-1?'1':'0.3';
  if(editBtn) editBtn.textContent=_isEditMode?'Consulta':'Editar';
  applyEditMode();
  updateTimeline(res, year, rows);
  try { _ctxEtapaRender(); } catch(e) { console.error('ctx etapa:', e); }
}

// ── Ficha del registro activo bajo el encabezado de la etapa ───────────────
// Un solo nodo que se reubica en la etapa visible (mismo patrón que la barra de
// búsqueda): Res., fecha de emisión e importador, que arriba quedan ilegibles.
const _CTX_STAGES = [1,2,3,4,5,6,7];

function _ctxEtapaEl() {
  let el = document.getElementById('ctx-etapa');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ctx-etapa';
    document.body.appendChild(el);
  }
  return el;
}

function _ctxEtapaDatos() {
  if (typeof _activeRes === 'undefined' || !_activeRes) return null;
  const {res, yr, sol} = parseRecordKey(_activeRes);
  const rows = getRowsForKey(_activeRes);
  const r0 = rows[0] || {};
  const fRes = fmtD(r0['Fecha Res.'] || '');
  const fechaTxt = /^\d{4}-\d{2}-\d{2}$/.test(fRes)
    ? (fRes.substring(8,10) + '-' + fRes.substring(5,7) + '-' + fRes.substring(0,4)) : '';
  return {
    res: res || '',
    anio: yr || (fRes ? fRes.substring(0,4) : ''),
    sol: String(r0['Solicitud'] || sol || '').trim(),
    fecha: fechaTxt,
    importador: String(r0['Importador'] || '').trim(),
    rut: _ctxRutImportador(r0),
    origen: String(r0['Origen'] || '').trim()
  };
}

// RUT del importador para la franja de etapa: Detalle (Rut) → Etapa I → planilla Importadores.
function _ctxRutImportador(r0) {
  r0 = r0 || {};
  let rut = String(r0['Rut'] || '').trim();
  if (!rut) { const el = document.getElementById('f1-rut'); rut = el ? String(el.value || '').trim() : ''; }
  const nom = String(r0['Importador'] || '').trim();
  if (!rut && nom && typeof refImportadores !== 'undefined' && Array.isArray(refImportadores)) {
    const n = nom.toLowerCase();
    const f = refImportadores.find(x => String(x['Nombre'] || '').trim().toLowerCase() === n);
    if (f) rut = String(f['RUT'] || '').trim();
  }
  if (!rut && nom && typeof IMP_DATA !== 'undefined' && IMP_DATA[nom] && IMP_DATA[nom].rut) rut = String(IMP_DATA[nom].rut).trim();
  return /^[0-9kK.\-\s]+$/.test(rut) ? formatearRutInput(rut) : rut;
}

function _ctxEtapaRender() {
  const el = _ctxEtapaEl();
  const st = (typeof currentStage !== 'undefined') ? currentStage : null;
  const d = _ctxEtapaDatos();
  if (!d || _CTX_STAGES.indexOf(st) === -1) { el.style.display = 'none'; return; }
  const esc = v => String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const item = (lbl, val, cls) => `<div class="ce-i"><span class="ce-l">${lbl}</span>` +
    `<span class="ce-v ${val ? (cls||'') : 'vacio'}">${val ? esc(val) : '—'}</span></div>`;
  const rutOk = /^[0-9kK.\-]+$/.test(d.rut || '');
  const impItem = `<div class="ce-i"><span class="ce-l">Importador</span>` +
    `<span class="ce-v imp ${d.importador ? '' : 'vacio'}">${d.importador ? esc(d.importador) : '—'}</span>` +
    (d.rut ? (rutOk ? `<button type="button" class="ce-rut" onclick="_rsCopiar(${jsq((d.rut))})" title="Copiar RUT">RUT ${esc(d.rut)}</button>`
                    : `<span class="ce-rut">RUT ${esc(d.rut)}</span>`)
           : '<span class="ce-rut vacio">RUT —</span>') + `</div>`;
  el.innerHTML = d.res
    ? item('Resolución', 'N° ' + d.res + (d.anio ? ' / ' + d.anio : '')) +
      item('Emitida', d.fecha) +
      impItem +
      (d.sol ? item('Solicitud', 'N° ' + d.sol) : '') +
      item('Origen', d.origen)
    : item('Solicitud', 'N° ' + d.sol + ' (sin resolución)') +
      impItem +
      item('Origen', d.origen);
  // Condición ambiental del cubículo: está en / debería estar en.
  try {
    const ct = (_activeRes && typeof _condTextoRegistro === 'function') ? _condTextoRegistro(_activeRes) : null;
    if (ct) {
      const mal = ct.deberia && ct.deberia !== ct.actual;
      el.innerHTML += `<div class="ce-i"><span class="ce-l">Condición ambiental</span><span class="ce-v">${ct.cub ? 'Cub. ' + esc(ct.cub) + ' · ' : ''}${esc(ct.actual)}${mal ? ' · <span style="color:#C81E24">debe ' + esc(ct.deberia) + '</span>' : ''}${(!mal && ct.estado === 'ok') ? ' <span class="ce-cond-ok" title="Condición correcta">✔</span>' : ''}</span></div>`;
    }
  } catch(e) {}
  const stage = document.getElementById('stage-' + st);
  const sh = stage ? stage.querySelector('.sec-h') : null;
  if (sh && el.previousElementSibling !== sh) sh.insertAdjacentElement('afterend', el);
  el.style.display = 'flex';
}

function toggleEdit() {
  _isEditMode=!_isEditMode;
  const mode=$('mode-badge'), btn=$('btn-edit');
  if(mode) mode.textContent=_isEditMode?'Edición':'Solo lectura';
  if(btn)  btn.textContent =_isEditMode?'Consulta':'Editar';
  applyEditMode();
  setS(_isEditMode?'Modo edición activado.':'Modo consulta activado.',_isEditMode?'ok':'warn');
}

function applyEditMode() {
  const mb=$('mode-badge');
  if(mb) mb.classList.toggle('ro',!_isEditMode);
}

function clearActiveRecord() {
  _activeRes=null; _isEditMode=true;
  try { _ctxEtapaRender(); } catch(e) {}
  const badge=$('active-badge'), navBtns=$('nav-btns');
  if(badge){ badge.style.display='none'; }
  if(navBtns) navBtns.style.display='none';
}

function navegarReg(dir) {
  const ni=_histIdx+dir;
  if(ni<0||ni>=_histKeys.length) return;
  const k=_histKeys[ni];
  const rows=getRowsForKey(k);
  if(rows.length) cargarFilaMulti(rows);
}

// ── LOAD RECORD ──

