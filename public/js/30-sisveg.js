// ════════════════════════════════════════════════════════════════════════════
// CORRELATIVOS SISVEG — asignación correlativo → variedad, resultados por
// variedad y etiquetas de muestra.
// SISVEG entrega, por tipo de análisis, un Folio y un correlativo por variedad.
// Detalle guarda solo el rango (Corr. Desde/Hasta) por especie+patógeno.
//  · CorrelativosSISVEG: una fila por correlativo (a qué variedad corresponde).
//  · ResultadosSISVEG:   una fila por correlativo × patógeno con resultado.
// El resultado por especie+patógeno de Etapa IV se CALCULA desde las variedades
// solo en las filas de análisis que tienen al menos un resultado por variedad;
// si no hay ninguno, se respeta el valor existente (registros históricos).
// Celda vacía = sin resultado (nunca se asume Negativo).
// ════════════════════════════════════════════════════════════════════════════
const SHEET_SISVEG = 'CorrelativosSISVEG';
const SISVEG_HEADERS = ['Res.','Año','Solicitud','Importador','Tipo Análisis','Especie','Folio','Correlativo','Variedad','Fecha Registro','Usuario'];
const SHEET_SISVEG_RES = 'ResultadosSISVEG';
const SISVEG_RES_HEADERS = ['Res.','Año','Solicitud','Importador','Tipo Análisis','Especie','Folio','Correlativo','Variedad','Patógeno','Resultado','Fecha Registro','Usuario'];
const SISVEG_RESULTADOS = ['Negativo','Positivo','Reservado','No Apta','N/A'];
const _sisvegTabsAseguradas = {};
let _sisvegCtx = null; // estado del modal abierto

const _sxEsc = s => String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
// Acepta '146852', '146.852' / '146,852' (separador de miles) y '146852.0'.
const _sxNum = s => {
  let t = String(s==null?'':s).trim().replace(/\s/g,'');
  if(/^\d+[.,]0+$/.test(t)) t = t.replace(/[.,]0+$/,'');
  t = t.replace(/[.,]/g,'');
  if(!/^\d+$/.test(t)) return null;
  return parseInt(t, 10);
};
const _sxNormEsp = s => String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
const _sxNormPat = s => String(s||'').trim().toLowerCase();

async function _sisvegAsegurarTab(nombre, headers) {
  if(_sisvegTabsAseguradas[nombre]) return;
  const meta = await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
  const metaJson = await meta.json();
  if(!meta.ok) throw new Error('No se pudo leer la estructura del Sheet: '+(metaJson.error?.message||meta.status));
  const tab = (metaJson.sheets||[]).find(s=>s.properties?.title===nombre);
  if(!tab) {
    const rAdd = await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
      {method:'POST', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({requests:[{addSheet:{properties:{title:nombre}}}]})});
    if(!rAdd.ok) { const j=await rAdd.json().catch(()=>({})); throw new Error('No se pudo crear la pestaña '+nombre+': '+(j.error?.message||rAdd.status)); }
    const rHdr = await fetch(`${BASE_URL}/${GS.sheetId}/values/${nombre}!A1?valueInputOption=RAW`,
      {method:'PUT', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[headers]})});
    if(!rHdr.ok) { const j=await rHdr.json().catch(()=>({})); throw new Error('No se pudo escribir el encabezado de '+nombre+': '+(j.error?.message||rHdr.status)); }
  }
  _sisvegTabsAseguradas[nombre] = true;
}

async function _sisvegLeer(nombre, headers) {
  await _sisvegAsegurarTab(nombre, headers);
  const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${nombre}`,
    {headers:{Authorization:`Bearer ${accessToken}`}});
  const d = await r.json();
  if(!r.ok) throw new Error(d.error?.message || ('HTTP '+r.status));
  const vals = d.values || [];
  let hdr = vals[0] || headers;
  // Columnas nuevas al final: si el encabezado del Sheet es el inicio del esperado, se completa.
  if(vals[0] && vals[0].length < headers.length && vals[0].every((h,j)=>String(h).trim()===headers[j])) {
    const rH = await fetch(`${BASE_URL}/${GS.sheetId}/values/${nombre}!A1?valueInputOption=RAW`,
      {method:'PUT', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'}, body:JSON.stringify({values:[headers]})});
    if(rH.ok) hdr = headers;
  }
  return vals.slice(1).map((row, k) => { const o = {_idx: k+1}; hdr.forEach((h,j)=>o[h]=row[j]||''); return o; });
}

// Reemplaza las filas de un registro+tipo: primero agrega las nuevas y recién
// después borra las anteriores (append-first, delete-after).
async function _sisvegReemplazar(nombre, headers, previas, nuevas) {
  if(nuevas.length) {
    const rApp = await fetch(`${BASE_URL}/${GS.sheetId}/values/${nombre}!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {method:'POST', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:nuevas})});
    if(!rApp.ok) { const j=await rApp.json().catch(()=>({})); throw new Error(nombre+': '+(j.error?.message || rApp.status)); }
  }
  if(previas.length) {
    const meta = await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
    const metaJson = await meta.json();
    const gridId = (metaJson.sheets||[]).find(s=>s.properties?.title===nombre)?.properties?.sheetId;
    if(gridId===undefined) throw new Error('No se encontró la pestaña '+nombre+' para limpiar filas anteriores.');
    const requests = previas.map(o=>o._idx).sort((a,b)=>b-a)
      .map(idx => ({deleteDimension:{range:{sheetId:gridId, dimension:'ROWS', startIndex:idx, endIndex:idx+1}}}));
    const rDel = await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
      {method:'POST', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({requests})});
    if(!rDel.ok) { const j=await rDel.json().catch(()=>({})); throw new Error(nombre+': filas nuevas guardadas, pero no se pudieron borrar las anteriores: '+(j.error?.message||rDel.status)); }
  }
}

// Identidad del registro abierto (mismo criterio que buildRows: Res.+año, o
// Solicitud si aún no tiene resolución).
function _sisvegIdRegistro() {
  const res  = v('f2-nres').trim() || String(_lastLoadedRow['Res.']||'').trim();
  const anio = fmtD(v('f2-fres')||_lastLoadedRow['Fecha Res.']||'').substring(0,4);
  const sol  = v('f1-nsol').trim() || String(_lastLoadedRow['Solicitud']||'').trim();
  const imp  = v('f1-imp') || _lastLoadedRow['Importador'] || '';
  return {res, anio, sol, imp};
}

function _sisvegFilaEsDelRegistro(o, id) {
  const r = String(o['Res.']||'').trim(), a = String(o['Año']||'').trim(), s = String(o['Solicitud']||'').trim();
  if(id.res) return r===id.res && (!id.anio || !a || a===id.anio);
  return !r && s===String(id.sol);
}

// ── DETECCIONES (variedad con resultado Positivo) ──────────────────────
// Una variedad con cualquier resultado Positivo en ResultadosSISVEG (cualquier
// patógeno o tipo de análisis) es una detección: no debe volver a muestrearse.
// Se cachea por registro y se consulta de forma sincrónica desde los módulos.
let _DET_CACHE = { key:'', map:null };
function _detKeyId(id){ return (id.res||'') + '|' + (id.anio||'') + '|' + (id.sol||''); }
function _detAbbr(pat){
  const p = String(pat||'').trim();
  if(!p) return 'Pos.';
  const ini = p.replace(/\bpv\.?\b/gi,' ').split(/[\s.]+/).filter(w=>/[A-Za-zÁÉÍÓÚÑ]/.test(w)).map(w=>w[0].toUpperCase());
  return ini.length>=2 ? ini.slice(0,4).join('') : p.slice(0,4);
}
async function _cargarDetecciones(id){
  id = id || _sisvegIdRegistro();
  if(!id || (!id.res && !id.sol)) return;
  try {
    await ensureToken();
    const filas = (await _sisvegLeer(SHEET_SISVEG_RES, SISVEG_RES_HEADERS))
      .filter(o => _sisvegFilaEsDelRegistro(o, id) && String(o['Resultado']||'').trim().toLowerCase()==='positivo');
    const map = {};
    filas.forEach(o => {
      const variedad = String(o['Variedad']||'').trim(), especie = String(o['Especie']||'').trim();
      if(!variedad) return;
      const k = _sxNormEsp(especie) + '|' + variedad.toLowerCase();
      if(!map[k]) map[k] = { pats:new Set(), variedad, especie };
      map[k].pats.add(String(o['Patógeno']||'').trim());
    });
    _DET_CACHE = { key:_detKeyId(id), map };
    // Refresca lo que esté abierto para que aparezca la marca.
    try { if(typeof _sisvegCtx!=='undefined' && _sisvegCtx) _sisvegRenderModal(); } catch(e){}
    try { if(typeof _complCtx!=='undefined' && _complCtx) _complRender(); } catch(e){}
    try { if(typeof _folioCtx!=='undefined' && _folioCtx) _folioRender(); } catch(e){}
    try { if(typeof currentStage!=='undefined' && currentStage===4 && typeof renderAnalisisTabs==='function') renderAnalisisTabs(); } catch(e){}
  } catch(e){ console.warn('No se pudieron cargar detecciones:', e && e.message); }
}
// Patógenos positivos de una variedad (array) o null. La caché debe ser del registro actual.
function _detVar(especie, variedad){
  if(!_DET_CACHE.map || _DET_CACHE.key !== _detKeyId(_sisvegIdRegistro())) return null;
  const k = _sxNormEsp(especie) + '|' + String(variedad||'').trim().toLowerCase();
  const o = _DET_CACHE.map[k];
  return o && o.pats.size ? [...o.pats] : null;
}
// Variedades de la especie con detección: [{variedad, pats}] o null.
function _detEspecie(especie){
  if(!_DET_CACHE.map || _DET_CACHE.key !== _detKeyId(_sisvegIdRegistro())) return null;
  const ke = _sxNormEsp(especie), out = [];
  Object.keys(_DET_CACHE.map).forEach(k => {
    if(k.split('|')[0] === ke) { const o = _DET_CACHE.map[k]; out.push({ variedad:o.variedad, pats:[...o.pats] }); }
  });
  return out.length ? out : null;
}

// Variedades de la especie (Etapa I). Si la fila de análisis está a nivel de
// género ("Prunus spp."), incluye todas las variedades de ese género.
function _sisvegVariedadesDe(especie) {
  const k = _sxNormEsp(especie), gen = k.split(' ')[0];
  const esGenero = /\bspp?\.?$/.test(k);
  let lista = (typeof getEspecies==='function' ? getEspecies() : []);
  if(!lista.length) lista = (window._loadedEspData||[]).map(e=>({especie:e.especie, variedad:e.variedad}));
  return lista.filter(e => {
    const ek = _sxNormEsp(e.especie);
    return !k || ek===k || (esGenero && ek.split(' ')[0]===gen);
  }).filter(e => !_variedadSinBrote(e.especie, e.variedad))
    .map(e => String(e.variedad||'').trim()).filter(Boolean)
    .filter((x,i,arr)=>arr.indexOf(x)===i);
}

// Rango de correlativos de una fila de análisis (null si no tiene folio/rango válido).
function _sisvegRangoFila(a) {
  const folio = String(a.folio||'').trim();
  const cd = _sxNum(a.corr_desde), ch0 = _sxNum(a.corr_hasta);
  if(!folio || cd===null) return null;
  const ch = (ch0===null || ch0 < cd) ? cd : ch0;
  if(ch - cd > 500) return null; // rango anómalo (error de digitación): se omite
  return {folio, cd, ch};
}

// Agrupa las filas de análisis del tipo por especie+folio: correlativos
// (rangos expandidos) y patógenos analizados con ese folio.
// Un análisis complementario (variedades postergadas) es otro muestreo: va en su
// propio grupo, aunque comparta folio con el muestreo principal.
function _sxVarAnKey(txt) { return String(txt||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean).sort().join(','); }
function _sxFilaCompl(a) { return !!String(a.compl||'').trim(); }
function _sisvegGrupos(key) {
  const grupos = new Map();
  (anRows[key]||[]).forEach(a => {
    const rg = _sisvegRangoFila(a); if(!rg) return;
    const esp = String(a.especie||'').trim();
    const compl = _sxFilaCompl(a), vk = compl ? _sxVarAnKey(a.var_an) : '';
    const gk = _sxNormEsp(esp)+'||'+rg.folio+'||'+(compl ? 'c:'+vk : '');
    if(!grupos.has(gk)) grupos.set(gk, {especie:esp, folio:rg.folio, corrs:new Set(), patogenos:[], compl, varAnK:vk,
      varAn: compl ? String(a.var_an||'').split(',').map(x=>x.trim()).filter(Boolean) : []});
    const g = grupos.get(gk);
    for(let c=rg.cd; c<=rg.ch; c++) g.corrs.add(c);
    const pat = String(a.patogeno||'').trim();
    if(pat && !g.patogenos.some(p=>_sxNormPat(p)===_sxNormPat(pat))) g.patogenos.push(pat);
  });
  return [...grupos.values()].map(g => ({...g, corrs:[...g.corrs].sort((x,y)=>x-y)}));
}

// Resultado por especie+patógeno ya registrado en Etapa IV (para "heredar").
function _sisvegResultadoEspecie(key, especie, folio, pat) {
  const vals = (anRows[key]||[]).filter(a =>
    _sxNormEsp(a.especie)===_sxNormEsp(especie) && _sxNormPat(a.patogeno)===_sxNormPat(pat) &&
    String(a.folio||'').trim()===folio).map(a => String(a.resultado||'').trim()).filter(Boolean);
  if(!vals.length) return '';
  return vals.every(x=>x===vals[0]) ? vals[0] : '';
}

// ════════════════════════════════════════════════════════════════════════════
// MUESTRAS (N° M) — identificador físico de la muestra por variedad
// Cada variedad del registro (Material) recibe un N° M estable (M01, M02…)
// compartido por todos los análisis. Va impreso en la etiqueta de muestreo.
// Al volver de terreno se marcan las M tomadas; Folio SISVEG asigna
// correlativos solo a las tomadas y Correlativos SISVEG propone la variedad
// de cada correlativo en orden M. Entomológico (muestra por género) no usa M.
// ════════════════════════════════════════════════════════════════════════════
const SHEET_MUESTRAS = 'MuestrasSISVEG';
const MUESTRAS_HEADERS = ['Res.','Año','Solicitud','Importador','Especie','Variedad','M','Tomada','Fecha Toma','Fecha Registro','Usuario',
  'No Muestreable','Motivo NM','Análisis NM','Observación NM','Fecha NM'];
let _mCtx = null;

function _mFmt(n) { n = parseInt(n, 10); return isNaN(n) || n <= 0 ? '' : 'M' + String(n).padStart(2, '0'); }
function _mKey(esp, va) { return _sxNormEsp(esp) + '|' + String(va || '').trim().toLowerCase(); }
function _mIdKey(id) { return id.res ? ('res:' + id.res + '|' + (id.anio || '')) : ('sol:' + id.sol); }
function _mEsTomada(x) { return ['sí','si','x','true','1','s'].includes(String(x || '').trim().toLowerCase()); }
function _mEsDelRegistro(o, id) {
  const r = String(o['Res.'] || '').trim(), a = String(o['Año'] || '').trim(), s = String(o['Solicitud'] || '').trim();
  if (id.res) {
    if (r) return r === id.res && (!id.anio || !a || a === id.anio);
    return !!id.sol && s === String(id.sol);   // M asignados antes de tener Res.
  }
  return !r && s === String(id.sol);
}
function _mObj(o) {
  return { especie: String(o['Especie'] || '').trim(), variedad: String(o['Variedad'] || '').trim(),
    m: parseInt(o['M'], 10) || 0, tomada: _mEsTomada(o['Tomada']), fechaToma: String(o['Fecha Toma'] || '').trim(),
    fechaReg: o['Fecha Registro'] || '', usuario: o['Usuario'] || '',
    nm: _mEsTomada(o['No Muestreable']) ? { motivo: String(o['Motivo NM'] || '').trim(), tipos: String(o['Análisis NM'] || '').split(/[,;\s]+/).filter(Boolean),
      obs: String(o['Observación NM'] || '').trim(), fecha: _msFecha(o['Fecha NM']) || String(o['Fecha NM'] || '').trim() } : null };
}
function _mFila(id, x) {
  return [id.res || '', id.res ? (id.anio || '') : '', id.sol || '', id.imp || '', x.especie, x.variedad,
    String(x.m), x.tomada ? 'Sí' : '', x.fechaToma || '', x.fechaReg || '', x.usuario || '',
    x.nm ? 'Sí' : '', x.nm ? (x.nm.motivo || '') : '', x.nm ? (x.nm.tipos || []).join(',') : '', x.nm ? (x.nm.obs || '') : '', x.nm ? (x.nm.fecha || '') : ''];
}
// Id de un registro a partir de Detalle (para etiquetas desde Seguimiento).
function _mIdDe(res, sol) {
  res = String(res || '').trim(); sol = String(sol || '').trim();
  const filas = _etqFilasDetalle(res, sol);
  let anio = '', imp = '', s2 = sol;
  filas.forEach(r => {
    if (!anio) { const f = fmtD(r['Fecha Res.'] || ''); if (f) anio = f.substring(0, 4); }
    if (!imp) imp = String(r['Importador'] || '').trim();
    if (!s2) s2 = String(r['Solicitud'] || '').trim();
  });
  const cur = _sisvegIdRegistro();
  if (res && cur.res === res && (!anio || !cur.anio || cur.anio === anio)) return { ...cur, sol: cur.sol || s2 };
  return { res, anio: res ? anio : '', sol: s2, imp };
}
function _mDedup(lista) {
  const vistos = new Set();
  return lista.filter(x => { const k = _mKey(x.especie, x.variedad); if (vistos.has(k)) return false; vistos.add(k); return true; })
    .sort((a, b) => a.m - b.m);
}

// Solo lectura: M del registro (ordenados). [] si no hay.
async function _mLeer(id) {
  await ensureToken();
  const todas = await _sisvegLeer(SHEET_MUESTRAS, MUESTRAS_HEADERS);
  return _mDedup(todas.filter(o => _mEsDelRegistro(o, id)).map(_mObj));
}

// Asegura un M para cada variedad de Material de los registros indicados.
// Los M existentes no cambian; variedades nuevas reciben max+1.
// Devuelve Map(idKey → lista ordenada por M).
async function _mAsegurarVarios(ids) {
  await ensureToken();
  const todas = await _sisvegLeer(SHEET_MUESTRAS, MUESTRAS_HEADERS);
  const usuario = (typeof _obtenerUsuarioActual === 'function') ? await _obtenerUsuarioActual().catch(() => '') : '';
  const ahora = (typeof _nowStrSAG === 'function') ? _nowStrSAG() : new Date().toLocaleString('es-CL');
  const borrar = [], nuevas = [], out = new Map(), hechos = new Set();
  ids.forEach(id => {
    const k = _mIdKey(id); if (hechos.has(k)) return; hechos.add(k);
    let prev = todas.filter(o => _mEsDelRegistro(o, id));
    // M huérfanos: variedades que ya no están en Material y que no fueron marcadas
    // como tomadas (p. ej. una fila errónea "9" corregida después). Se eliminan
    // antes de numerar, para que no ocupen números (M01…). Los M vigentes o ya
    // tomados nunca se renumeran.
    const varsMat = _mVariedadesOrdenadas(id.res, id.sol);
    if (varsMat.length) {
      const enMat = new Set(varsMat.map(va => _mKey(va.especie, va.variedad)));
      const huerf = prev.filter(o => !enMat.has(_mKey(o['Especie'], o['Variedad'])) && !_mEsTomada(o['Tomada']));
      if (huerf.length) { borrar.push(...huerf); prev = prev.filter(o => huerf.indexOf(o) < 0); }
    }
    const lista = _mDedup(prev.map(_mObj));
    const ya = new Set(lista.map(x => _mKey(x.especie, x.variedad)));
    let max = lista.reduce((mx, x) => Math.max(mx, x.m), 0);
    const agregadas = [];
    varsMat.forEach(va => {
      if (!va.variedad) return;
      const kk = _mKey(va.especie, va.variedad); if (ya.has(kk)) return; ya.add(kk);
      const x = { especie: va.especie, variedad: va.variedad, m: ++max, tomada: false, fechaToma: '', fechaReg: ahora, usuario };
      lista.push(x); agregadas.push(x);
    });
    const migrar = !!id.res && prev.some(o => !String(o['Res.'] || '').trim());
    if (migrar) { borrar.push(...prev.filter(o => borrar.indexOf(o) < 0)); lista.forEach(x => nuevas.push(_mFila(id, x))); }
    else agregadas.forEach(x => nuevas.push(_mFila(id, x)));
    out.set(k, lista.sort((a, b) => a.m - b.m));
  });
  if (borrar.length || nuevas.length) await _sisvegReemplazar(SHEET_MUESTRAS, MUESTRAS_HEADERS, borrar, nuevas);
  return out;
}

// Variedades de Material con las RECIBIDAS primero (Cant. Real > 0) y las no
// recibidas al final: así las etiquetas "solo recibidas" quedan correlativas
// desde M01 y las que lleguen después toman los números siguientes.
function _mVariedadesOrdenadas(res, sol) {
  const todas = _etqVariedades(res, sol, null, false).filter(va => va.variedad);
  const rec = new Set(_etqVariedades(res, sol, null, true).map(va => _mKey(va.especie, va.variedad)));
  return todas.filter(va => rec.has(_mKey(va.especie, va.variedad)))
    .concat(todas.filter(va => !rec.has(_mKey(va.especie, va.variedad))));
}

// Renumera los M del registro abierto desde M01, en tres grupos:
// 1) recibidas que se muestrean, 2) recibidas que no brotaron (Brotación R1/R2
// = 0) o marcadas «No muestreable», 3) no recibidas. Así los M a muestrear
// quedan seguidos. Conserva las marcas «No muestreable».
// El cambio queda solo en pantalla: se escribe en MuestrasSISVEG al presionar
// Guardar; si se cierra sin guardar, los M siguen como estaban.
// Solo si ninguna muestra fue marcada como tomada.
function _mRenumerar() {
  const c = _mCtx; if (!c) return;
  if (c.lista.some(x => x.tomada)) { setS('No se puede renumerar: hay muestras marcadas como tomadas.', 'warn'); return; }
  const orden = new Map();
  _mVariedadesOrdenadas(c.id.res, c.id.sol).forEach((va, i) => { const k = _mKey(va.especie, va.variedad); if (!orden.has(k)) orden.set(k, i); });
  const grupo = x => x._det ? 3 : (!x.recibida ? 2 : ((x._nb || x.nm) ? 1 : 0));
  if (!c.mAntes) { c.mAntes = new Map(); c.lista.forEach(x => c.mAntes.set(_mKey(x.especie, x.variedad), x.m)); }
  const pos = x => { const k = _mKey(x.especie, x.variedad); return orden.has(k) ? orden.get(k) : 1e6 + x.m; };
  c.lista.sort((a, b) => grupo(a) - grupo(b) || pos(a) - pos(b));
  c.lista.forEach((x, i) => { x.m = i + 1; });
  c.renum = c.lista.some(x => c.mAntes.get(_mKey(x.especie, x.variedad)) !== x.m);
  _mRender();
  setS(c.renum ? 'Renumeración lista en pantalla: presione Guardar para aplicarla o Cerrar para descartarla.' : 'Los N° M ya estaban en ese orden; no hay cambios.', c.renum ? 'warn' : 'ok');
}
function _mCerrarPregunta() {
  const c = _mCtx;
  if (c && c.renum && !confirm('La renumeración de los N° M no se ha guardado.\n\n¿Cerrar y descartarla? Los M quedarán como estaban.')) return;
  _mCerrar();
  if (c && c.renum) setS('Renumeración descartada: los N° M no cambiaron.', '');
}

// ── Modal "Muestras tomadas" (Etapa IV) ──
async function abrirMuestrasTomadas() {
  const id = _sisvegIdRegistro();
  if (!id.res && !id.sol) { setS('Cargue un registro primero.', 'warn'); return; }
  try {
    setS('Cargando muestras (M)...', '');
    const lista = (await _mAsegurarVarios([id])).get(_mIdKey(id)) || [];
    if (!lista.length) { setS('El registro no tiene variedades en Material.', 'warn'); return; }
    const recib = new Set(_etqVariedades(id.res, id.sol, null, true).map(x => _mKey(x.especie, x.variedad)));
    lista.forEach(x => { x.recibida = recib.has(_mKey(x.especie, x.variedad)); x._nm0 = JSON.stringify(x.nm || null); });
    const hoy = new Date(); const iso = hoy.getFullYear() + '-' + String(hoy.getMonth() + 1).padStart(2, '0') + '-' + String(hoy.getDate()).padStart(2, '0');
    try { await _cargarDetecciones(id); } catch (e) {}
    lista.forEach(x => {
      const det = (typeof _detVar === 'function') ? _detVar(x.especie, x.variedad) : null;
      x._det = det || null;
      if (det) {
        x.tomada = false; x.fechaToma = '';
        if (!x.nm) x.nm = { motivo: 'Resultado positivo en otro análisis', tipos: _nmTiposDef('Resultado positivo en otro análisis', _mNmDisp()), obs: 'Positivo a ' + det.join(', '), fecha: iso };
      }
    });
    _mCtx = { id, lista, fecha: iso };
    _mRender();
    setS('', '');
  } catch (e) {
    console.error('abrirMuestrasTomadas:', e);
    setS('Error al cargar muestras (M): ' + e.message, 'err');
  }
}

function _mRender() {
  const c = _mCtx; if (!c) return;
  let ov = document.getElementById('mtom-overlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'mtom-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
    document.body.appendChild(ov);
  }
  const idTxt = c.id.res ? `Res. N° ${_sxEsc(c.id.res)}${c.id.anio ? ' / ' + _sxEsc(c.id.anio) : ''}` : `Solicitud N° ${_sxEsc(c.id.sol)}`;
  const nTom = c.lista.filter(x => x.tomada).length;
  const _bm = _brotMapaRegistro(c.id.res, c.id.sol);
  c.lista.forEach(x => { x._brot = _bm.get(_mKey(x.especie, x.variedad)) || null; x._nb = !!(x._brot && x._brot.estado === 'nobroto'); });
  const filas = c.lista.map((x, i) => `<tr style="${x.recibida && !x._nb ? '' : 'opacity:.55;'}${x._det ? 'background:#FEF2F2' : ''}">
      <td style="text-align:center;font-family:var(--mono);font-weight:700">${_mFmt(x.m)}</td>
      <td style="text-align:center"><em>${_sxEsc(x.especie)}</em></td>
      <td style="text-align:center">${x._nb ? '<s>' + _sxEsc(x.variedad) + '</s>' : _sxEsc(x.variedad)}${x.recibida ? '' : ' <span style="font-size:12px;color:var(--err)">(no recibida)</span>'}${x.recibida && x._brot ? ' ' + _brotChip(x._brot, true) : ''}${x._det ? ` <span style="color:#b91c1c;font-weight:600;font-size:11px;white-space:nowrap">● ${_sxEsc(_detAbbr(x._det[0]))}+ detección</span>` : ''}</td>
      <td style="text-align:center"><input type="checkbox" ${x.tomada ? 'checked' : ''} ${(x._nb || x._det) && !x.tomada ? `disabled title="${x._det ? 'Detección (resultado positivo): no se muestrea' : 'No brotó: no se muestrea'}"` : ''} onchange="_mMarcar(${i},this.checked)" style="transform:scale(1.25);cursor:pointer"></td>
      <td style="text-align:center"><input type="date" value="${_sxEsc(x.fechaToma)}" ${x.tomada ? '' : 'disabled'} onchange="_mCtx.lista[${i}].fechaToma=this.value" style="font-size:12px"></td>
      <td style="text-align:center">${x.recibida && !x._nb ? `<button type="button" class="btn btn-sm ${x.nm ? '' : 'btn-gh'}" style="${x.nm ? 'background:#b45309;color:#fff;border-color:#b45309' : ''}" onclick="_mNmToggle(${i})" title="${x.nm ? 'Quitar la marca' : 'No se pudo tomar la muestra (p. ej. sin follaje)'}">${x.nm ? 'No muestreable ✕' : 'No muestreable'}</button>` : ''}</td>
    </tr>${x.nm ? `<tr style="background:#FFFBEB"><td></td><td colspan="5" style="padding:6px 8px">
      <div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:12px">
        <select onchange="_mNmSet(${i},'motivo',this.value)" style="font-size:12px;height:28px;border:1.5px solid var(--bd);border-radius:6px;padding:0 6px;background:#fff">${_NM_MOTIVOS.map(mo => `<option${mo === x.nm.motivo ? ' selected' : ''}>${mo}</option>`).join('')}</select>
        <span style="display:flex;gap:10px;flex-wrap:wrap">${_mNmDisp().map(k => `<label style="display:flex;gap:4px;align-items:center"><input type="checkbox" ${x.nm.tipos.indexOf(k) >= 0 ? 'checked' : ''} onchange="_mNmTipo(${i},${jsq(k)},this.checked)"> ${_COMPL_NOMBRES[k]}</label>`).join('')}</span>
        <input type="text" value="${_sxEsc(x.nm.obs || '')}" maxlength="200" placeholder="Observación" oninput="_mNmSet(${i},'obs',this.value)" style="flex:1;min-width:160px;font-size:12px;height:28px;border:1.5px solid var(--bd);border-radius:6px;padding:0 8px;background:#fff">
      </div></td></tr>` : ''}`).join('');
  ov.innerHTML = `<div class="win" role="dialog" aria-modal="true" style="max-width:760px">
    <div class="win-h">
      <div><div class="win-t">Muestras tomadas (N° M)</div>
        <div class="win-s">${idTxt} · ${_sxEsc(c.id.imp)}</div></div>
      <button type="button" class="win-x" onclick="_mCerrarPregunta()" aria-label="Cerrar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button>
    </div>
    <div class="win-b">
      ${c.renum ? '<div style="font-size:12px;color:#92400E;background:#FFFBEB;border:1px solid #FDE68A;border-radius:6px;padding:6px 9px;margin-bottom:10px"><b>Renumeración sin guardar.</b> Los N° M de la tabla son los nuevos. Presione <b>Guardar</b> para aplicarlos (después vuelva a imprimir las etiquetas) o <b>Cerrar</b> para dejarlos como estaban.</div>' : ''}
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:10px">
        <label style="font-size:12px">Fecha de toma<br><input type="date" id="mtom-fecha" value="${_sxEsc(c.fecha)}" onchange="_mCtx.fecha=this.value" style="font-size:12px"></label>
        <label style="font-size:12px">Marcar por N° M (ej. 1-5, 8)<br><input id="mtom-nums" style="font-family:var(--mono);width:150px" onkeydown="if(event.key==='Enter')_mMarcarNums()"></label>
        <button class="btn btn-gh btn-sm" onclick="_mMarcarNums()">Marcar</button>
        <button class="btn btn-gh btn-sm" onclick="_mMarcarRecibidas()">Todas las recibidas</button>
        <button class="btn btn-gh btn-sm" onclick="_mDesmarcar()">Desmarcar todas</button>
        ${c.lista.some(x => x.tomada) ? '' : '<button class="btn btn-gh btn-sm" onclick="_mRenumerar()" title="Vuelve a numerar desde M01: primero las variedades a muestrear, luego las que no brotaron o son no muestreables y al final las no recibidas (solo si no hay muestras tomadas)">↺ Renumerar desde M01</button>'}
      </div>
      <div style="font-size:12px;color:var(--g600);margin-bottom:8px">Marque las muestras que efectivamente se tomaron (el N° M está impreso en la etiqueta). Folio SISVEG asignará correlativos solo a las tomadas, en orden M. Entomológico (muestra por género) no usa M.</div>
      <div style="font-size:12px;color:#92400E;background:#FFFBEB;border:1px solid #FDE68A;border-radius:6px;padding:6px 9px;margin-bottom:8px">«No muestreable»: la muestra no se pudo tomar en este muestreo (p. ej. sin follaje). Solo afecta a los análisis marcados; para los demás, marque «Tomada» si se tomó. Al guardar se ofrece postergar la toma con un análisis complementario.</div>
      <table class="tbl" style="width:100%"><thead><tr>
        <th style="width:70px;text-align:center">M</th><th style="text-align:center">Especie</th><th style="text-align:center">Variedad</th>
        <th style="width:80px;text-align:center">Tomada</th><th style="width:150px;text-align:center">Fecha toma</th><th style="width:150px;text-align:center">Sin muestra</th>
      </tr></thead><tbody>${filas}</tbody></table>
    </div>
    <div class="win-f" style="align-items:center">
      <span style="margin-right:auto;font-size:12px;color:var(--g600)"><b>${nTom}</b> de ${c.lista.length} tomada(s)</span>
      <button class="btn btn-gh btn-sm" onclick="_mCerrarPregunta()">Cerrar</button>
      <button class="btn btn-nv btn-sm" onclick="guardarMuestrasTomadas()">Guardar</button>
    </div>
  </div>`;
}
function _mMarcar(i, val) {
  const x = _mCtx?.lista[i]; if (!x) return;
  x.tomada = val; x.fechaToma = val ? (x.fechaToma || _mCtx.fecha || '') : '';
  _mRender();
}
function _mMarcarNums() {
  const c = _mCtx; if (!c) return;
  const txt = document.getElementById('mtom-nums')?.value || '';
  const set = new Set();
  txt.split(/[,;\s]+/).filter(Boolean).forEach(p => {
    const r = p.replace(/m/ig, '').split('-').map(n => parseInt(n, 10));
    if (r.length === 2 && !isNaN(r[0]) && !isNaN(r[1])) { for (let n = Math.min(r[0], r[1]); n <= Math.max(r[0], r[1]); n++) set.add(n); }
    else if (!isNaN(r[0])) set.add(r[0]);
  });
  if (!set.size) { setS('Ingrese números M, p.ej. 1-5, 8.', 'warn'); return; }
  const noExisten = [...set].filter(n => !c.lista.some(x => x.m === n));
  c.lista.forEach(x => { if (set.has(x.m)) { x.tomada = true; x.fechaToma = x.fechaToma || c.fecha || ''; } });
  _mRender();
  if (noExisten.length) setS('No existen en este registro: ' + noExisten.map(_mFmt).join(', '), 'warn');
}
function _mMarcarRecibidas() { const c = _mCtx; if (!c) return; c.lista.forEach(x => { if (x.recibida && !x._nb) { x.tomada = true; x.fechaToma = x.fechaToma || c.fecha || ''; } }); _mRender(); }
function _mDesmarcar() { const c = _mCtx; if (!c) return; c.lista.forEach(x => { x.tomada = false; x.fechaToma = ''; }); _mRender(); }
function _mCerrar() { const ov = document.getElementById('mtom-overlay'); if (ov) ov.remove(); _mCtx = null; }

async function guardarMuestrasTomadas() {
  const c = _mCtx; if (!c) return;
  try {
    await ensureToken();
    setS('Guardando muestras tomadas...', '');
    const usuario = (typeof _obtenerUsuarioActual === 'function') ? await _obtenerUsuarioActual().catch(() => '') : '';
    const ahora = (typeof _nowStrSAG === 'function') ? _nowStrSAG() : new Date().toLocaleString('es-CL');
    const previas = (await _sisvegLeer(SHEET_MUESTRAS, MUESTRAS_HEADERS)).filter(o => _mEsDelRegistro(o, c.id));
    if (c.lista.some(x => x.nm && !(x.nm.tipos || []).length)) { setS('Marque al menos un análisis en cada muestra «No muestreable».', 'warn'); return; }
    c.lista.forEach(x => { if (x.nm) { x.nm.fecha = x.nm.fecha || c.fecha || ''; x.nm.obs = String(x.nm.obs || '').trim(); x.nm.tipos = _COMPL_ORDEN.filter(k => x.nm.tipos.indexOf(k) >= 0); } });
    const nuevas = c.lista.map(x => _mFila(c.id, { ...x, fechaReg: ahora, usuario }));
    await _sisvegReemplazar(SHEET_MUESTRAS, MUESTRAS_HEADERS, previas, nuevas);
    const n = c.lista.filter(x => x.tomada).length;
    const camb = c.lista.filter(x => JSON.stringify(x.nm || null) !== x._nm0);
    if (camb.length && typeof _registrarCambios === 'function')
      _registrarCambios(c.id.sol, c.id.res, c.id.imp, camb.map(x => ({ fila: _mFmt(x.m) + ' ' + x.variedad, campo: 'No muestreable', antes: _nmTexto(x._nm0 ? JSON.parse(x._nm0) : null), despues: _nmTexto(x.nm) })), 'Muestras (N° M)');
    if (c.renum && typeof _registrarCambios === 'function') {
      const cm = c.lista.filter(x => c.mAntes.get(_mKey(x.especie, x.variedad)) !== x.m);
      if (cm.length) _registrarCambios(c.id.sol, c.id.res, c.id.imp, cm.map(x => ({ fila: x.especie + ' ' + x.variedad, campo: 'N° M', antes: _mFmt(c.mAntes.get(_mKey(x.especie, x.variedad))), despues: _mFmt(x.m) })), 'Muestras (N° M)');
    }
    const post = camb.filter(x => x.nm && !x._det);
    _mCerrar();
    _nmCacheCargar(true);
    setS((c.renum ? 'N° M renumerados (M01 a ' + _mFmt(c.lista.length) + '): vuelva a imprimir las etiquetas de muestreo. ' : '') + `Muestras tomadas guardadas: ${n} de ${nuevas.length}.` + (c.lista.some(x => x.nm) ? ` No muestreables: ${c.lista.filter(x => x.nm).length}.` : ''), 'ok');
    if (post.length) {
      const tipos = _COMPL_ORDEN.filter(k => post.some(x => x.nm.tipos.indexOf(k) >= 0));
      const motivos = [...new Set(post.map(x => x.nm.motivo || 'No muestreable'))].join(' / ');
      const pre = _nmPrepararPostergacion(c.id.res, c.id.sol, tipos, post.map(x => ({ especie: x.especie, variedad: x.variedad })), motivos + ' al momento del muestreo (' + _nmFechaTxt(post[0].nm.fecha) + ')');
      showModalHtml('¿Postergar la toma?', `<p style="margin:0 0 8px">${post.map(x => '<b>' + _sxEsc(_mFmt(x.m) + ' ' + x.variedad) + '</b>').join(', ')} quedaron como no muestreables para ${_sxEsc(tipos.map(k => _COMPL_NOMBRES[k]).join(', '))}.</p>
        <p style="margin:0;color:#475569">Se abrirá «Registrar variedades sin muestrear» con las variedades, los análisis y el motivo ya cargados; solo indique la nueva fecha de muestreo.</p>`,
        () => { closeModal(); abrirComplementario(pre); }, 'Postergar toma', 'btn-nv');
    }
  } catch (e) {
    console.error('guardarMuestrasTomadas:', e);
    setS('Error al guardar muestras tomadas: ' + e.message, 'err');
  }
}

// Info M de una especie para Folio/Correlativos: null si la especie no tiene M.
function _mInfoEspecie(lista, especie, tipoKey) {
  const k = _sxNormEsp(especie);
  if (!lista.length || /\bspp?\.?$/.test(k)) return null;
  const deEsp = lista.filter(x => _sxNormEsp(x.especie) === k);
  if (!deEsp.length) return null;
  const hayTomadas = lista.some(x => x.tomada);
  const tomadas = deEsp.filter(x => x.tomada && !(tipoKey && x.nm && (x.nm.tipos || []).indexOf(tipoKey) >= 0));
  return { deEsp, hayTomadas, tomadas, minM: Math.min(...(hayTomadas && tomadas.length ? tomadas : deEsp).map(x => x.m)) };
}

// ════════════════════════════════════════════════════════════════════════════
// NO MUESTREABLE (por N° M) — p. ej. sin follaje al momento del muestreo.
// Se guarda en MuestrasSISVEG (columnas al final): motivo, análisis afectados
// (claves V/H/B/F/N), observación y fecha del muestreo. Vale solo para ese
// muestreo: excluye la variedad de los análisis afectados cuya fecha sea igual o
// anterior a la marca; la toma se posterga con un análisis complementario.
// ════════════════════════════════════════════════════════════════════════════
const _NM_MOTIVOS = ['Sin follaje','Sin brotes nuevos','Planta muerta','Resultado positivo en otro análisis','Otro'];
const _NM_COD2K = {VIR:'V', MIC:'H', BAC:'B', FIT:'F', ENT:'E', NEM:'N'};
const _NM_K2COD = {V:'VIR', H:'MIC', B:'BAC', F:'FIT', E:'ENT', N:'NEM'};
let _nmCache = null, _nmCargando = null;

function _nmRegKey(res, sol){ res = String(res||'').trim(); sol = String(sol||'').trim(); return res ? 'R' + res : (sol ? 'S' + sol : ''); }
function _nmTiposDef(motivo, disp){
  if(motivo === 'Sin follaje'){ const vf = disp.filter(k=>k==='V' || k==='F'); return vf.length ? vf : disp.slice(); }
  return disp.slice();
}
function _nmFechaTxt(iso){ const f = _msFecha(iso); return f ? f.substring(8,10)+'-'+f.substring(5,7)+'-'+f.substring(0,4) : ''; }
function _nmTexto(nm){
  if(!nm) return '';
  return (nm.motivo||'No muestreable') + (nm.tipos && nm.tipos.length ? ' (' + nm.tipos.map(k=>_COMPL_NOMBRES[k]||k).join(', ') + ')' : '') +
    (nm.fecha ? ' · ' + _nmFechaTxt(nm.fecha) : '') + (nm.obs ? ' · ' + nm.obs : '');
}
// Lee MuestrasSISVEG (N° M y marcas) para Programación, hoja de terreno y ficha TDM.
// Se lee con la API key, igual que Detalle: no depende del token de Google, que
// puede no estar activo o haber vencido. Si falla, no se guarda vacío: se reintenta.
let _nmUltIntento = 0;
function _nmCacheCargar(force){
  if(_nmCache && !force) return Promise.resolve(_nmCache);
  if(_nmCargando) return _nmCargando;
  _nmUltIntento = Date.now();
  _nmCargando = fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_MUESTRAS}?key=${GS.apiKey}`)
    .then(r=>r.json().then(d=>{ if(!r.ok) throw new Error(d.error?.message || ('HTTP ' + r.status)); return d; }))
    .then(d=>{
      const vals = d.values || [], hdr = vals[0] || MUESTRAS_HEADERS;
      const m = new Map();
      vals.slice(1).forEach(row=>{
        const o = {}; hdr.forEach((h,j)=>o[String(h).trim()] = row[j] || '');
        const k = _nmRegKey(o['Res.'], String(o['Res.']||'').trim() ? '' : o['Solicitud']); if(!k) return;
        const x = _mObj(o); x.anio = String(o['Año']||'').trim();
        if(!m.has(k)) m.set(k, []); m.get(k).push(x);
      });
      _nmCache = m; return m;
    })
    .catch(e=>{ console.warn('N° M: no se pudo leer MuestrasSISVEG', e); return _nmCache; })
    .finally(()=>{ _nmCargando = null; });
  return _nmCargando;
}
function _nmDe(res, sol, especie, variedad){
  if(!_nmCache) return null;
  const l = _nmCache.get(_nmRegKey(res, res ? '' : sol)) || [];
  const k = _mKey(especie, variedad);
  return l.find(x=>_mKey(x.especie, x.variedad) === k) || null;
}
// Marca vigente para ese análisis (clave V/H/B/F/N) en un muestreo de fecha fIso.
function _nmAplica(res, sol, especie, variedad, k, fIso){
  const x = _nmDe(res, sol, especie, variedad);
  if(!x || !x.nm || !k || (x.nm.tipos||[]).indexOf(k) < 0) return null;
  if(x.nm.fecha && fIso && fIso > x.nm.fecha) return null;
  return x.nm;
}
// Fecha del complementario pendiente que posterga esa variedad para ese análisis.
function _nmPostergado(res, sol, k, variedad){
  res = String(res||'').trim(); sol = String(sol||'').trim();
  const nom = _COMPL_NOMBRES[k], vv = String(variedad||'').trim().toLowerCase();
  let min = '';
  (gsData||[]).forEach(r=>{
    if(res ? String(r['Res.']||'').trim() !== res : (String(r['Solicitud']||'').trim() !== sol || String(r['Res.']||'').trim())) return;
    if(!String(r['Muestreo Complementario']||'').trim() || _msAnalisis(r['Análisis']) !== nom) return;
    if(String(r['Variedades Análisis']||'').split(',').map(x=>x.trim().toLowerCase()).indexOf(vv) < 0) return;
    const f = _msFecha(r['Fecha Estimada Muestreo']); if(f && (!min || f < min)) min = f;
  });
  return min;
}
// Guarda (o quita, con nm = null) la marca de una variedad en MuestrasSISVEG.
async function _nmGuardar(res, sol, especie, variedad, nm){
  await ensureToken();
  const id = _mIdDe(res, sol);
  const buscar = todas => todas.find(o=>_mEsDelRegistro(o, id) && _mKey(o['Especie'], o['Variedad']) === _mKey(especie, variedad));
  let todas = await _sisvegLeer(SHEET_MUESTRAS, MUESTRAS_HEADERS);
  let fila = buscar(todas);
  if(!fila){ await _mAsegurarVarios([id]); todas = await _sisvegLeer(SHEET_MUESTRAS, MUESTRAS_HEADERS); fila = buscar(todas); }
  if(!fila) throw new Error('La variedad no tiene N° M asignado (revise Material).');
  const usuario = (typeof _obtenerUsuarioActual === 'function') ? await _obtenerUsuarioActual().catch(() => '') : '';
  const ahora = (typeof _nowStrSAG === 'function') ? _nowStrSAG() : new Date().toLocaleString('es-CL');
  const x = _mObj(fila), antes = _nmTexto(x.nm);
  x.nm = nm; x.fechaReg = ahora; x.usuario = usuario;
  await _sisvegReemplazar(SHEET_MUESTRAS, MUESTRAS_HEADERS, [fila], [_mFila(id, x)]);
  if(typeof _registrarCambios === 'function')
    _registrarCambios(id.sol, id.res, id.imp, [{fila: _mFmt(x.m) + ' ' + variedad, campo: 'No muestreable', antes, despues: _nmTexto(nm)}], 'Muestras (N° M)');
  await _nmCacheCargar(true);
  return x;
}
// Deja preparado el complementario (se aplica al abrir «Registrar variedades sin muestrear» de ese registro).
function _nmPrepararPostergacion(res, sol, tipos, vars, motivo){
  const p = window._complPre;
  const mismo = p && String(p.res||'') === String(res||'') && (res || String(p.sol||'') === String(sol||''));
  const q = mismo ? p : { res: String(res||''), sol: String(sol||''), tipos: [], vars: [], motivo: '' };
  tipos.forEach(k=>{ if(q.tipos.indexOf(k) < 0) q.tipos.push(k); });
  vars.forEach(v=>{ if(!q.vars.some(w=>_mKey(w.especie, w.variedad) === _mKey(v.especie, v.variedad))) q.vars.push(v); });
  q.motivo = motivo || q.motivo;
  window._complPre = q;
  return q;
}
function _nmIrPostergar(res, sol){
  res = String(res||'').trim(); sol = String(sol||'').trim();
  const rows = (gsData||[]).filter(r=> res ? String(r['Res.']||'').trim() === res
    : (String(r['Solicitud']||'').trim() === sol && !String(r['Res.']||'').trim()));
  if(!rows.length){ setS('No se encontró el registro en Detalle.', 'warn'); return; }
  cargarFilaMulti(rows).then(()=>{ goStage(4); setTimeout(()=>abrirComplementario(), 400); })
    .catch(e=>setS('No se pudo abrir el registro: ' + e.message, 'err'));
}

// ── Desde Programación › ver variedades ──
let _nmProgCtx = null;
function _nmAbrirProg(ix, vi){
  const x = _progUlt[ix]; if(!x || !x.mue) return;
  const v = x.mue.vars[vi]; if(!v) return;
  const reg = _nmDe(x.res, x.sol, v.especie, v.variedad);
  const disp = (v.an||[]).map(c=>_NM_COD2K[c]).filter(k=>k && k !== 'E');
  if(!disp.length){ setS('Esta variedad no tiene análisis con N° M en este muestreo.', 'warn'); return; }
  const prev = reg && reg.nm;
  _nmProgCtx = { x, v, disp, m: reg ? reg.m : 0, tenia: !!prev,
    nm: prev ? { motivo: prev.motivo || 'Sin follaje', tipos: (prev.tipos||[]).slice(), obs: prev.obs || '', fecha: prev.fecha || _progIso(x.f) }
              : { motivo: 'Sin follaje', tipos: _nmTiposDef('Sin follaje', disp), obs: '', fecha: _progIso(x.f) } };
  _nmProgRender();
}
function _nmProgRender(){
  const c = _nmProgCtx; if(!c) return;
  const esc = _capEsc, x = c.x, v = c.v;
  const id = x.res ? 'Res. ' + x.res : 'Sol. ' + x.sol;
  const html = `<div style="display:grid;gap:12px;font-size:13px">
    <div style="color:#475569">${esc(id)} · ${esc(x.imp||'')} · muestreo ${esc(_PROG_DIAS[x.f.getDay()] + ' ' + _progDM(x.f))}</div>
    <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:6px;padding:8px 10px"><b class="m" style="font-family:var(--mono)">${esc(c.m ? _mFmt(c.m) : 'M —')}</b> · <i>${esc(v.especie)}</i> ${esc(v.variedad)} ${_brotChip(v.brot, true)}</div>
    <label style="display:grid;gap:4px"><span class="lbl">Motivo</span><select id="nm-mot" onchange="_nmProgCtx.nm.motivo=this.value;_nmProgCtx.nm.tipos=_nmTiposDef(this.value,_nmProgCtx.disp);_nmProgRender()" style="height:32px">${_NM_MOTIVOS.map(mo=>`<option${mo===c.nm.motivo?' selected':''}>${mo}</option>`).join('')}</select></label>
    <div style="display:grid;gap:4px"><span class="lbl">Análisis en que no se toma muestra</span><div style="display:flex;gap:14px;flex-wrap:wrap">${c.disp.map(k=>`<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" ${c.nm.tipos.indexOf(k)>=0?'checked':''} onchange="_nmProgTipo(${jsq(k)},this.checked)"> <i class="prog-an prog-${_NM_K2COD[k]}">${_COMPL_NOMBRES[k]}</i></label>`).join('')}</div>
      <span style="font-size:12px;color:#475569">Para los análisis no marcados la muestra se toma igual.</span></div>
    <label style="display:grid;gap:4px"><span class="lbl">Observación</span><input type="text" id="nm-obs" value="${esc(c.nm.obs)}" maxlength="200" oninput="_nmProgCtx.nm.obs=this.value" placeholder="Ej.: brotes sin hojas desarrolladas"></label>
    <label style="display:grid;gap:4px;max-width:200px"><span class="lbl">Fecha del muestreo</span><input type="date" value="${esc(c.nm.fecha)}" onchange="_nmProgCtx.nm.fecha=this.value"></label>
    <div style="font-size:12px;color:#475569">Vale solo para este muestreo. Después de guardar puede postergar la toma con un análisis complementario.</div>
    ${c.tenia ? `<div><button type="button" class="btn btn-gh btn-sm" onclick="_nmProgGuardar(true)">Quitar marca (volver a pendiente)</button></div>` : ''}
  </div>`;
  showModalHtml('No muestreable', html, ()=>_nmProgGuardar(false), 'Guardar', 'btn-nv');
}
function _nmProgTipo(k, on){ const c = _nmProgCtx; if(!c) return; const i = c.nm.tipos.indexOf(k); if(on && i<0) c.nm.tipos.push(k); if(!on && i>=0) c.nm.tipos.splice(i,1); }
async function _nmProgGuardar(quitar){
  const c = _nmProgCtx; if(!c) return;
  if(!quitar && !c.nm.tipos.length){ setS('Marque al menos un análisis.', 'warn'); return; }
  const x = c.x, v = c.v;
  const nm = quitar ? null : { motivo: c.nm.motivo, tipos: _COMPL_ORDEN.filter(k=>c.nm.tipos.indexOf(k)>=0), obs: String(c.nm.obs||'').trim(), fecha: c.nm.fecha || _progIso(x.f) };
  try{
    setS('Guardando…', '');
    const r = await _nmGuardar(x.res, x.sol, v.especie, v.variedad, nm);
    closeModal(); _nmProgCtx = null; progRender();
    if(!nm){ setS(_mFmt(r.m) + ' ' + v.variedad + ': marca quitada, vuelve a pendiente.', 'ok'); return; }
    setS(_mFmt(r.m) + ' ' + v.variedad + ': no muestreable registrado.', 'ok');
    const motivo = nm.motivo + ' al momento del muestreo (' + _nmFechaTxt(nm.fecha) + ')';
    _nmPrepararPostergacion(x.res, x.sol, nm.tipos, [{especie: v.especie, variedad: v.variedad}], motivo);
    showModalHtml('¿Postergar la toma?', `<p style="margin:0 0 8px"><b>${_capEsc(_mFmt(r.m) + ' ' + v.variedad)}</b> quedó como no muestreable para ${_capEsc(nm.tipos.map(k=>_COMPL_NOMBRES[k]).join(', '))}.</p>
      <p style="margin:0;color:#475569">Para no perder esa toma, cree un análisis complementario con la nueva fecha. Se abre el registro en Etapa IV con las variedades, los análisis y el motivo ya cargados. Si marca otras variedades de este registro, se agregan a la misma postergación.</p>`,
      ()=>{ closeModal(); _nmIrPostergar(x.res, x.sol); }, 'Abrir registro y postergar', 'btn-nv');
  }catch(e){ console.error('_nmProgGuardar:', e); setS('No se pudo guardar: ' + e.message, 'err'); }
}

// ── Desde Etapa IV › Marcar muestras tomadas ──
function _mNmDisp(){
  const d = ['V','H','B','F','N'].filter(k=>(typeof anRows !== 'undefined' && anRows[k]||[]).some(r=>!r.compl && (r.patogeno || r.especie)));
  return d.length ? d : ['V','F'];
}
function _mNmToggle(i){
  const c = _mCtx; if(!c) return; const x = c.lista[i]; if(!x) return;
  x.nm = x.nm ? null : { motivo: 'Sin follaje', tipos: _nmTiposDef('Sin follaje', _mNmDisp()), obs: '', fecha: c.fecha || '' };
  _mRender();
}
function _mNmSet(i, campo, val){
  const x = _mCtx && _mCtx.lista[i]; if(!x || !x.nm) return;
  x.nm[campo] = val;
  if(campo === 'motivo'){ x.nm.tipos = _nmTiposDef(val, _mNmDisp()); _mRender(); }
}
function _mNmTipo(i, k, on){
  const x = _mCtx && _mCtx.lista[i]; if(!x || !x.nm) return;
  const j = x.nm.tipos.indexOf(k); if(on && j<0) x.nm.tipos.push(k); if(!on && j>=0) x.nm.tipos.splice(j,1);
}
function _nmProgAbrirSafe(ix, vi){ _nmCacheCargar().then(()=>_nmAbrirProg(ix, vi)); }

// ════════════════════════════════════════════════════════════════════════════
// RESUMEN SISVEG / SPS (Etapa IV) — por tipo de análisis y especie.
// Análisis = plagas × muestras (variedades), que es lo que se ingresa en SISVEG
// y se cobra en la SPS. Los totales se separan para no inducir a error:
//  · Muestreado (a ingresar en SISVEG): solo lo ya muestreado, sin las que no
//    brotaron ni las «No muestreables».
//  · Descontadas: no brotó / no muestreable (postergadas), como constancia.
//  · Pendiente de muestreo: estimado o programado; no se suma a lo de SISVEG.
// N° muestras: correlativos SISVEG si ya están; si no, N°M. de la fila; si no,
// estimado con las variedades a muestrear. Si el N° registrado incluye M
// marcadas «No muestreable», se avisa y se usa el N° corregido.
// ════════════════════════════════════════════════════════════════════════════
const _RS_ORDEN = ['V','H','B','F','E','N'];
const _rsAbiertos = new Set();
const _RS_CSS = ".rs-box{border:1px solid #BFD3E6;border-radius:10px;background:#F7FAFD;margin-top:10px}.rs-h{display:flex;align-items:center;gap:6px;padding:6px 10px}.rs-tg{border:0;background:none;font:inherit;font-weight:600;color:#005691;cursor:pointer;padding:4px 2px;font-size:13px}.rs-sp{flex:1}.rs-t{border-collapse:collapse;width:100%;font-size:12.5px;background:#fff}.rs-t th,.rs-t td{border-bottom:1px solid #E2E8F0;padding:6px 10px;text-align:center;vertical-align:middle}.rs-t thead th{background:#EEF5FB;font-size:11.5px;color:#334155;font-weight:600}.rs-t .l{text-align:left}.rs-t .m{font-family:'IBM Plex Mono',Consolas,monospace}.rs-t tfoot td{font-weight:700;background:#F1F5F9;border-top:1.5px solid #94A3B8}.rs-t tr.rs-g td{background:#F8FAFC;text-align:left;font-weight:600;color:#005691}.rs-t tr.rs-sub-t td{background:#FBFCFE;font-size:12px}.rs-t td.rs-pend{color:#b45309;font-weight:600}.rs-t .rs-pl{font-style:italic;color:#475569;font-size:11.5px}.rs-big{font:700 14px 'IBM Plex Mono',Consolas,monospace;color:#005691}.rs-est{font-size:10.5px;color:#64748B;font-family:'IBM Plex Mono',Consolas,monospace}.rs-w{font-size:11px;color:#b45309;font-weight:600}.rs-sub{font-weight:400;font-size:10.5px;color:#64748B}.rs-cp{border:1px solid #CBD5E1;background:#fff;border-radius:4px;font-size:10.5px;padding:0 5px;color:#475569;margin-left:5px;cursor:pointer}.rs-nota{font-size:11.5px;color:#475569;padding:8px 10px}.rs-kp{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:10px}.rs-k{border:1px solid #E2E8F0;border-radius:10px;padding:8px 12px}.rs-k .l{font-size:11px;color:#475569;text-transform:uppercase;letter-spacing:.05em;font-weight:600}.rs-k .v{font:700 24px 'IBM Plex Mono',Consolas,monospace;color:#005691}.rs-t th.rs-sis{background:#005691;color:#fff}.rs-t td.rs-sisc{background:#F0F6FC}.rs-t tr.rs-pendr td{color:#64748B}.rs-t tr.rs-pendr td.rs-sisc{background:#FAFBFC}.rs-tag{display:inline-block;font-size:10.5px;font-weight:700;border-radius:4px;padding:0 6px;white-space:nowrap}.rs-tag.ok{background:#E7F5EC;color:#166534}.rs-tag.pe{background:#FEF3C7;color:#92400E}.rs-g{color:#94A3B8}.rs-t tr.rs-t1 td{background:#E8F1FA;font-weight:700;border-top:2px solid #005691}.rs-t tr.rs-t2 td{background:#FFFBEB;font-weight:600;color:#92400E}.rs-t tr.rs-t3 td{background:#F8FAFC;color:#475569;font-weight:400}.rs-t tr.rs-t4 td{background:#F6F2FB;color:#5B2E8C;font-weight:600}.rs-t tr.rs-t5 td{background:#FFFBEB;color:#92400E;font-weight:700;border-top:1.5px solid #FDE68A}.rs-t tr.rs-mu td{background:#E8F1FA;color:#005691;font-weight:700;border-top:2px solid #BFD3E6;text-align:left}.rs-t tr.rs-mu-w td{background:#FFFBEB;color:#92400E;border-top:2px solid #FDE68A}.rs-rev{margin:8px 0;background:#FDECEC;border:1px solid #F5C2C4;color:#8A1015;border-radius:6px;padding:6px 10px;font-size:12px}.rs-k .s{font-size:11px;color:#475569}";

function _rsTipo(key, id, filasExt){
  const rows = (filasExt || anRows[key]||[]).filter(r=>String(r.especie||'').trim() || String(r.patogeno||'').trim());
  const nombre = _COMPL_NOMBRES[key] || key;
  const grupos = new Map();
  rows.forEach(r=>{
    const esp = String(r.especie||'').trim();
    const compl = String(r.compl||'').trim();
    // El muestreo entra en la clave: una misma especie puede tener dos tomas de
    // muestra en años distintos, cada una con su folio, su SPS y su CORE.
    // Agrupando solo por especie se sumaban las dos y no había forma de aislar
    // los análisis del muestreo nuevo para emitir su SPS (caso Res. 587/2025).
    const mu = String(r.tdm||'').trim() || String(r.envio||'').trim() || String(r.tdm_est||'').trim();
    const gk = _sxNormEsp(esp) + '|' + (compl ? 'c:' + String(r.var_an||'').trim().toLowerCase() : '') + '|' + mu;
    if(!grupos.has(gk)) grupos.set(gk, { especie: esp, compl: !!compl, varAn: String(r.var_an||'').trim(), mu, filas: [] });
    grupos.get(gk).filas.push(r);
  });
  const out = [];
  grupos.forEach(g=>{
    const plagas = [];
    g.filas.forEach(r=>{ const p = String(r.patogeno||'').trim(); if(p && !plagas.some(q=>_sxNormPat(q)===_sxNormPat(p))) plagas.push(p); });
    const porFolio = {};
    g.filas.forEach(r=>{ const rg = _sisvegRangoFila(r); if(!rg) return; const f = porFolio[rg.folio];
      if(!f || (rg.ch - rg.cd) > (f.ch - f.cd)) porFolio[rg.folio] = rg; });
    const folios = Object.keys(porFolio);
    const nCorr = folios.reduce((s,f)=>s + porFolio[f].ch - porFolio[f].cd + 1, 0);
    const corrTxt = folios.map(f=>porFolio[f].cd === porFolio[f].ch ? String(porFolio[f].cd) : porFolio[f].cd + '–' + porFolio[f].ch).join(', ');
    const nmFila = g.filas.reduce((mx,r)=>{ const n = parseInt(r.n_muestras,10); return isNaN(n) ? mx : Math.max(mx, n); }, 0);
    const esGenero = /\bspp?\.?$/i.test(g.especie.trim());
    const fRef = g.filas.map(r=>r.tdm || r.tdm_est || '').filter(Boolean).sort()[0] || '';
    let lista = [];
    try { lista = _etqVariedades(id.res, id.sol, [g.especie], true).filter(v=>!(v.brot && v.brot.estado==='norecibida')); } catch(e){ lista = []; }
    if(g.compl && g.varAn){ const set = new Set(g.varAn.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean)); const sub = lista.filter(v=>set.has(String(v.variedad).toLowerCase())); if(sub.length) lista = sub; }
    const nb = esGenero ? [] : lista.filter(v=>v.brot && v.brot.estado==='nobroto');
    const nm = (g.compl || esGenero) ? [] : lista.filter(v=>!(v.brot && v.brot.estado==='nobroto') && _nmAplica(id.res, id.sol, v.especie, v.variedad, key, fRef));
    const aMuestrear = esGenero ? (lista.length ? 1 : 0) : lista.length - nb.length - nm.length;
    let muestras, fuente, revisar = '';
    if(nCorr){ muestras = nCorr; fuente = 'corr'; }
    else if(nmFila){ muestras = nmFila; fuente = 'nm'; }
    else { muestras = aMuestrear; fuente = 'est'; }
    // El N° registrado incluye M «No muestreable»: se avisa y se usa el corregido.
    if(fuente !== 'est' && nm.length && lista.length && muestras > aMuestrear){
      revisar = `${g.especie}: ${fuente==='corr' ? 'los correlativos suman' : 'el N°M. dice'} ${muestras}, pero hay ${nm.length} no muestreable${nm.length===1?'':'s'}; a SISVEG van ${aMuestrear}.`;
      muestras = aMuestrear;
    }
    const tomadas = g.filas.filter(r=>r.tdm || r.envio);
    const pendiente = tomadas.length < g.filas.length || !g.filas.length;
    const fT = g.filas.map(r=>r.tdm || r.envio || '').filter(Boolean).sort()[0] || '';
    // Fecha con año: el muestreo de una cuarentena cruza años y un «29-10» suelto
    // no permite distinguir el principal de un complementario del año siguiente.
    const estado = !pendiente ? 'Muestreado ' + _nmFechaTxt(fT) : (fRef ? 'Pendiente · prog. ' + _nmFechaTxt(fRef) : 'Pendiente');
    const sps = [...new Set(g.filas.map(r=>String(r.sps||'').trim()).filter(Boolean))].join(', ');
    const core = [...new Set(g.filas.map(r=>String(r.core||'').trim()).filter(Boolean))].join(', ');
    const mDe = v=>{ const x = _nmDe(id.res, id.sol, v.especie, v.variedad); return x && x.m ? _mFmt(x.m) : v.variedad; };
    out.push({ especie: g.especie, compl: g.compl, varAn: g.varAn, esGenero, nVar: esGenero ? '' : lista.length, plagas,
      muestras, fuente, nAn: muestras * plagas.length, folios: folios.join(', '), corr: corrTxt, estado, pendiente, sps, core, mu: g.mu, revisar,
      nb: nb.map(v=>v.variedad), nm: nm.map(mDe), fecha: pendiente ? fRef : fT });
  });
  out.sort((a,b)=>(a.compl - b.compl) || String(a.mu||'9999').localeCompare(String(b.mu||'9999')) || a.especie.localeCompare(b.especie));
  const sum = (l, f)=>l.reduce((s,g)=>s + f(g), 0);
  const hechos = out.filter(g=>!g.pendiente), pend = out.filter(g=>g.pendiente);
  // Complementarios aparte: son un muestreo adicional con su propia SPS, así que
  // su cálculo de análisis no debe quedar sumado dentro del muestreo principal.
  const cmp = out.filter(g=>g.compl);
  return { key, nombre, grupos: out,
    sisM: sum(hechos, g=>g.muestras), sisA: sum(hechos, g=>g.nAn),
    penM: sum(pend, g=>g.muestras), penA: sum(pend, g=>g.nAn),
    cmpSisM: sum(hechos.filter(g=>g.compl), g=>g.muestras), cmpSisA: sum(hechos.filter(g=>g.compl), g=>g.nAn),
    cmpPenM: sum(pend.filter(g=>g.compl), g=>g.muestras), cmpPenA: sum(pend.filter(g=>g.compl), g=>g.nAn),
    cmpSinSps: sum(cmp.filter(g=>!String(g.sps||'').trim()), g=>g.nAn), nCmp: cmp.length,
    nNm: sum(out, g=>g.nm.length), nNb: sum(out, g=>g.nb.length),
    folios: [...new Set(hechos.map(g=>g.folios).filter(Boolean).join(', ').split(', ').filter(Boolean))].join(', '),
    revisar: out.map(g=>g.revisar).filter(Boolean) };
}
function _rsEspHtml(g){
  const e = _sxEsc;
  return `<i>${e(g.especie)}</i>${g.compl ? ` <span style="font-size:11px;color:#5B2E8C;font-weight:600">complementario${g.varAn ? ' · ' + e(g.varAn) : ''}</span>` : ''}`;
}
function _rsDescHtml(g){
  const e = _sxEsc, p = [];
  if(g.nm.length) p.push(g.nm.length + ' no muestreable' + (g.nm.length===1?'':'s') + ' (' + g.nm.join(', ') + ') → postergada' + (g.nm.length===1?'':'s'));
  if(g.nb.length) p.push(g.nb.length + ' no brot' + (g.nb.length===1?'ó':'aron'));
  return p.length ? `<span class="rs-w">${e(p.join(' · '))}</span>` : '<span class="rs-g">—</span>';
}
function _rsNum(g, n){
  return g.pendiente ? `<span class="m">${n}</span>${g.fuente==='est' ? ' <span class="rs-est">est.</span>' : ''}` : `<b class="rs-big">${n}</b>`;
}
function _rsDescTxt(t){
  const p = [];
  if(t.nNm) p.push(t.nNm + ' no muestreable' + (t.nNm===1?'':'s') + ' (postergada' + (t.nNm===1?'':'s') + ')');
  if(t.nNb) p.push(t.nNb + ' no brot' + (t.nNb===1?'ó':'aron'));
  return p.join(' · ');
}
// Filas de totales separados (pie de tabla). cols = N° columnas de la tabla; iM/iA = posición de muestras/análisis.
function _rsPie(lbl, t, cols, iM, iA, conCopiar){
  const fila = (cls, txt, m, a)=>{ const c = []; for(let i=0;i<cols;i++) c.push('<td></td>');
    c[0] = `<td class="l" colspan="${iM}">${txt}</td>`; for(let i=1;i<iM;i++) c[i] = '';
    c[iM] = `<td>${m}</td>`; c[iA] = `<td>${a}</td>`; return `<tr class="${cls}">${c.join('')}</tr>`; };
  const cp = v => conCopiar ? `<button type="button" class="rs-cp" onclick="_rsCopiar(${jsq(v)})">copiar</button>` : '';
  let h = fila('rs-t1', `Muestreado — a ingresar en SISVEG${lbl ? ' · ' + _sxEsc(lbl) : ''}${t.folios ? ' (folio ' + _sxEsc(t.folios) + ')' : ''}`,
    t.sisM ? `<b class="rs-big">${t.sisM}</b>${cp(t.sisM)}` : '<span class="rs-g">—</span>', t.sisA ? `<b class="rs-big">${t.sisA}</b>${cp(t.sisA)}` : '<span class="rs-g">—</span>');
  const d = _rsDescTxt(t);
  if(d) h += fila('rs-t2', 'Descontadas: ' + _sxEsc(d), `<span class="m">${t.nNm + t.nNb}</span>`, '<span class="rs-g">—</span>');
  if(t.penM || t.penA) h += fila('rs-t3', 'Pendiente de muestreo (estimado o programado; no se suma a SISVEG)', `<span class="m">${t.penM}</span>`, `<span class="m">${t.penA}</span>`);
  // Complementarios: se muestran separados del muestreo principal porque llevan
  // su propia SPS. La línea de aviso dice cuántos análisis quedan por cobrar.
  const cM = (t.cmpSisM||0) + (t.cmpPenM||0), cA = (t.cmpSisA||0) + (t.cmpPenA||0);
  if(cM || cA) h += fila('rs-t4', 'De lo anterior, muestreo complementario (cobro aparte)', `<span class="m">${cM}</span>`, `<span class="m">${cA}</span>`);
  if(t.cmpSinSps) h += fila('rs-t5', `Atención: ${t.cmpSinSps} análisis complementario${t.cmpSinSps===1?'':'s'} sin N° SPS — cobro pendiente`,
    '<span class="rs-g">—</span>', `<b class="m">${t.cmpSinSps}</b>`);
  return h;
}
// Franja de encabezado por muestreo: fecha, folio, SPS, CORE y subtotal de ese
// muestreo. Solo aparece cuando el tipo tiene más de un muestreo; con uno solo
// la tabla queda como siempre. filaHtml(g) arma la fila de cada especie.
function _rsBloquesMuestreo(t, filaHtml, cols, iM, iA){
  const e = _sxEsc, orden = [], mapa = new Map();
  (t.grupos||[]).forEach(g=>{
    const k = (g.compl ? 'c|' : '') + String(g.mu||'');
    if(!mapa.has(k)){ mapa.set(k, []); orden.push(k); }
    mapa.get(k).push(g);
  });
  const varios = orden.length > 1;
  let h = '';
  orden.forEach(k=>{
    const gs = mapa.get(k);
    if(varios){
      const uno = v => [...new Set(gs.map(g=>String(g[v]||'').trim()).filter(Boolean))].join(', ');
      const sps = uno('sps'), core = uno('core'), fol = uno('folios');
      const hechos = gs.filter(g=>!g.pendiente);
      const sm = hechos.reduce((a,g)=>a+g.muestras,0), sa = hechos.reduce((a,g)=>a+g.nAn,0);
      const falta = '<b>por asignar</b>';
      const txt = (gs[0].compl ? 'Muestreo complementario' : 'Muestreo') + ' ' + (gs[0].mu ? e(_nmFechaTxt(gs[0].mu)) : 'sin fecha')
        + (fol ? ' · folio ' + e(fol) : '') + ' · SPS ' + (sps ? e(sps) : falta) + ' · CORE ' + (core ? e(core) : falta);
      const c = new Array(cols).fill('<td></td>');
      c[0] = `<td class="l" colspan="${iM}">${txt}</td>`;
      for(let i=1;i<iM;i++) c[i] = '';
      c[iM] = `<td><b class="m">${sm || '—'}</b></td>`;
      c[iA] = `<td><b class="m">${sa || '—'}</b></td>`;
      h += `<tr class="rs-mu${(!sps || !core) ? ' rs-mu-w' : ''}">${c.join('')}</tr>`;
    }
    gs.forEach(g=>{ h += filaHtml(g); });
  });
  return h;
}
function _rsRevisarHtml(lista){
  return lista.length ? `<div class="rs-rev"><b>Revisar:</b> ${lista.map(_sxEsc).join(' ')} Corrija el N°M. o los correlativos en la Etapa IV.</div>` : '';
}
// Cuadro de un tipo (Etapa IV, bajo la tabla).
function _rsInline(key){
  const box = document.getElementById('an-rs-' + key); if(!box) return;
  const abierto = _rsAbiertos.has(key);
  let cuerpo = '';
  if(abierto){
    try { syncAnFromDOM(key); } catch(e){}
    const id = _sisvegIdRegistro(), t = _rsTipo(key, id), e = _sxEsc;
    if(!t.grupos.length) cuerpo = '<div class="rs-nota">Sin análisis cargados.</div>';
    else cuerpo = `<div style="overflow-x:auto"><table class="rs-t"><thead><tr><th class="l">Especie</th><th>Estado</th><th>Variedades</th><th>Descontadas</th><th class="rs-sis">Muestras<br>SISVEG</th><th>N° plagas</th><th class="rs-sis">Análisis<br>SISVEG / SPS</th><th>Folio · correlativos</th><th class="l">Plagas</th></tr></thead><tbody>` +
      _rsBloquesMuestreo(t, g=>`<tr${g.pendiente?' class="rs-pendr"':''}><td class="l">${_rsEspHtml(g)}</td><td><span class="rs-tag ${g.pendiente?'pe':'ok'}">${e(g.estado)}</span></td><td class="m">${g.nVar===''?'—':g.nVar}</td><td>${_rsDescHtml(g)}</td><td class="rs-sisc">${_rsNum(g, g.muestras)}</td><td class="m">${g.plagas.length}</td><td class="rs-sisc">${_rsNum(g, g.nAn)}</td><td class="m">${e([g.folios, g.corr].filter(Boolean).join(' · ') || '—')}</td><td class="l rs-pl">${e(g.plagas.join(', '))}</td></tr>`, 9, 4, 6) +
      `</tbody><tfoot>${_rsPie('', t, 9, 4, 6, true)}</tfoot></table></div>${_rsRevisarHtml(t.revisar)}${_rsObsSpsHtml([t])}
      <div class="rs-nota">Solo la línea «Muestreado» va a SISVEG y a la SPS: nunca incluye las no muestreables ni las que no brotaron. Análisis = N° plagas × N° muestras (variedades). <b>est.</b> = estimado con las variedades a muestrear según brotación.</div>`;
  }
  box.innerHTML = `<div class="rs-box"><div class="rs-h"><button type="button" class="rs-tg" onclick="_rsToggle(${jsq(key)})" aria-expanded="${abierto}">${abierto?'▾':'▸'} Resumen para SISVEG y SPS</button>
    <span class="rs-sp"></span>${abierto ? `<button type="button" class="btn btn-gh btn-sm" onclick="_rsInline(${jsq(key)})" title="Recalcular con los datos actuales de la tabla">↻ Actualizar</button><button type="button" class="btn btn-gh btn-sm" onclick="_rsCopiarTabla([${jsq(key)}])">Copiar tabla</button><button type="button" class="btn btn-gh btn-sm" onclick="_rsExcel([${jsq(key)}])">Excel</button>` : ''}</div>${cuerpo}</div>`;
}
function _rsToggle(key){
  if(_rsAbiertos.has(key)) _rsAbiertos.delete(key); else _rsAbiertos.add(key);
  _rsInline(key);
  if(_rsAbiertos.has(key) && !_nmCache) _nmCacheCargar().then(()=>{ if(_nmCache && _rsAbiertos.has(key)) _rsInline(key); });
}
function _rsCopiar(txt){
  try { navigator.clipboard.writeText(String(txt)).then(()=>setS('Copiado: ' + txt, 'ok')); }
  catch(e){ setS('No se pudo copiar.', 'warn'); }
}
function _rsTipos(keys){
  const id = _sisvegIdRegistro();
  return keys.map(k=>{ try { syncAnFromDOM(k); } catch(e){} return _rsTipo(k, id); }).filter(t=>t.grupos.length);
}
const _RS_XLS_HDR = ['Análisis','Especie','Complementario','Estado','Variedades','No brotaron','No muestreables (postergadas)','Muestras SISVEG','Análisis SISVEG / SPS','Muestras pendientes','Análisis pendientes','Estimado','N° plagas','Folio','Correlativos','SPS','Revisar','Plagas','Fecha muestreo','CORE'];
function _rsFilaXls(t, g){
  return [t.nombre, g.especie, g.compl ? (g.varAn || 'Sí') : '', g.estado, g.nVar, g.nb.join(', '), g.nm.join(', '),
    g.pendiente ? '' : g.muestras, g.pendiente ? '' : g.nAn, g.pendiente ? g.muestras : '', g.pendiente ? g.nAn : '',
    g.fuente==='est' ? 'Sí' : '', g.plagas.length, g.folios, g.corr, g.sps, g.revisar, g.plagas.join(', '),
    g.mu ? _nmFechaTxt(g.mu) : '', g.core || ''];
}
function _rsTotXls(lbl, a){ const r = new Array(_RS_XLS_HDR.length).fill(''); r[0] = lbl; r[7] = a.sisM; r[8] = a.sisA; r[9] = a.penM; r[10] = a.penA; r[6] = a.nNm || ''; r[5] = a.nNb || ''; return r; }
function _rsSumar(ts){ return ts.reduce((s,t)=>({sisM:s.sisM+t.sisM, sisA:s.sisA+t.sisA, penM:s.penM+t.penM, penA:s.penA+t.penA, nNm:s.nNm+t.nNm, nNb:s.nNb+t.nNb,
  cmpSisM:s.cmpSisM+(t.cmpSisM||0), cmpSisA:s.cmpSisA+(t.cmpSisA||0), cmpPenM:s.cmpPenM+(t.cmpPenM||0), cmpPenA:s.cmpPenA+(t.cmpPenA||0),
  cmpSinSps:s.cmpSinSps+(t.cmpSinSps||0), nCmp:s.nCmp+(t.nCmp||0)}),
  {sisM:0,sisA:0,penM:0,penA:0,nNm:0,nNb:0,cmpSisM:0,cmpSisA:0,cmpPenM:0,cmpPenA:0,cmpSinSps:0,nCmp:0}); }
function _rsFilasPlanas(tipos){
  const aoa = [_RS_XLS_HDR.slice()];
  tipos.forEach(t=>{ t.grupos.forEach(g=>aoa.push(_rsFilaXls(t, g))); aoa.push(_rsTotXls('Subtotal ' + t.nombre, t)); });
  if(tipos.length > 1) aoa.push(_rsTotXls('Total registro', _rsSumar(tipos)));
  return aoa;
}
function _rsCopiarTabla(keys){
  const tipos = _rsTipos(keys); if(!tipos.length){ setS('Sin análisis para copiar.', 'warn'); return; }
  const tsv = _rsFilasPlanas(tipos).map(r=>r.map(c=>String(c==null?'':c).replace(/\t|\n/g,' ')).join('\t')).join('\n');
  try { navigator.clipboard.writeText(tsv).then(()=>setS('Tabla copiada: péguela en Excel o en un correo.', 'ok')); } catch(e){ setS('No se pudo copiar.', 'warn'); }
}
function _rsHojaXls(aoa, filaHdr){
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const nC = aoa[filaHdr].length;
  ws['!cols'] = aoa[filaHdr].map(h=>({wch: Math.min(Math.max(String(h).length + 2, 10), 28)}));
  const hs = {font:{bold:true,color:{rgb:'FFFFFF'}}, fill:{fgColor:{rgb:'005691'}}, alignment:{horizontal:'center', vertical:'center', wrapText:true}};
  for(let c=0;c<nC;c++){ const ref = XLSX.utils.encode_cell({r:filaHdr,c}); if(ws[ref]) ws[ref].s = hs; }
  const iSis = aoa[filaHdr].indexOf('Muestras SISVEG');
  for(let r=filaHdr+1;r<aoa.length;r++){
    const tot = /^(Subtotal|Total)/.test(String(aoa[r][0]));
    for(let c=0;c<nC;c++){ const ref = XLSX.utils.encode_cell({r,c}); if(!ws[ref]) continue;
      if(tot) ws[ref].s = {font:{bold:true}, fill:{fgColor:{rgb:'EEF5FB'}}};
      else if(c === iSis || c === iSis + 1) ws[ref].s = {font:{bold:true, color:{rgb:'005691'}}, fill:{fgColor:{rgb:'F0F6FC'}}}; }
  }
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({s:{r:filaHdr,c:0}, e:{r:aoa.length-1, c:nC-1}}) };
  return ws;
}
function _rsExcel(keys){
  if(typeof XLSX === 'undefined'){ setS('La librería de Excel aún no carga. Intente en unos segundos.', 'warn'); return; }
  const tipos = _rsTipos(keys); if(!tipos.length){ setS('Sin análisis para exportar.', 'warn'); return; }
  const id = _sisvegIdRegistro();
  const rot = id.res ? 'Res. ' + id.res + (id.anio ? '/' + id.anio : '') : 'Sol. ' + id.sol;
  const aoa = [['Resumen SISVEG / SPS · ' + rot + (id.imp ? ' · ' + id.imp : '') + ' · «Muestras SISVEG» y «Análisis SISVEG / SPS» = solo lo muestreado, sin no muestreables ni no brotadas'], []].concat(_rsFilasPlanas(tipos));
  const ws = _rsHojaXls(aoa, 2);
  if(ws['A1']) ws['A1'].s = {font:{bold:true, sz:12}};
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Resumen SISVEG SPS');
  XLSX.writeFile(wb, 'Resumen_SISVEG_SPS_' + rot.replace(/[^\w]+/g,'_') + '.xlsx');
  setS('Excel descargado.', 'ok');
}

// Resumen de todo el registro (Etapa IV › Muestreo) y por expediente en Búsqueda.
// Texto para las observaciones de la SPS: «Especie N var. x M plagas» por tipo de análisis
// (una SPS por tipo). Solo lo muestreado; el entomológico no va (1 ácaros + 1 entomológico por cuarentena).
const _RS_UNI = {V:['virus','virus'], H:['hongo','hongos'], B:['bacteria','bacterias'], F:['fitoplasma','fitoplasmas'], N:['nematodo','nematodos']};
let _rsObsTxt = [];
function _rsObsSpsTxt(t){
  const u = _RS_UNI[t.key]; if(!u) return '';
  const gen = new Set();
  return t.grupos.filter(g=>!g.pendiente && g.muestras > 0 && g.plagas.length).map(g=>{
    let esp = String(g.especie||'').trim().replace(/\s+/g,' ');
    const p = esp.split(' ');
    if(p.length > 1 && !g.esGenero){
      const k = p[0].toLowerCase();
      if(gen.has(k)) esp = p[0].charAt(0).toUpperCase() + '. ' + p.slice(1).join(' '); else gen.add(k);
    }
    const n = g.plagas.length;
    return esp + ' ' + g.muestras + ' var. x ' + n + ' ' + (n === 1 ? u[0] : u[1]) + (g.compl ? ' (complementario)' : '');
  }).join('; ');
}
function _rsObsSpsHtml(tipos){
  const e = _sxEsc;
  const lineas = (tipos||[]).filter(t=>_RS_UNI[t.key] && t.grupos.length).map(t=>({ nombre: t.nombre, txt: _rsObsSpsTxt(t) }));
  if(!lineas.length) return '';
  _rsObsTxt = lineas.map(x=>x.txt);
  const conTxt = lineas.filter(x=>x.txt);
  window._rsObsTodo = conTxt.length > 1 ? conTxt.map(x=>x.nombre + ': ' + x.txt).join('\n') : (conTxt[0] ? conTxt[0].txt : '');
  return `<div class="rs-obs"><div class="rs-obs-h"><b>Texto para observaciones de la SPS</b><span>Una línea por SPS (tipo de análisis) · solo lo muestreado</span></div>` +
    lineas.map((x,i)=>`<div class="rs-obs-r"><span class="rs-obs-t">${e(x.nombre)}</span>` +
      (x.txt ? `<span class="rs-obs-x">${e(x.txt)}</span><button type="button" class="btn btn-gh btn-sm" onclick="_rsCopiar(_rsObsTxt[${i}])">Copiar</button>`
             : `<span class="rs-obs-x vacio">Aún no hay muestras tomadas.</span>`) + `</div>`).join('') +
    `<div class="rs-obs-f"><span>El género se abrevia desde la segunda especie del mismo género. El entomológico no se incluye.</span>` +
    (conTxt.length > 1 ? `<button type="button" class="btn btn-nv btn-sm" onclick="_rsCopiar(window._rsObsTodo)">Copiar todo</button>` : '') + `</div></div>`;
}
function _rsTablaRegistro(tipos){
  const e = _sxEsc;
  let h = `<table class="rs-t"><thead><tr><th class="l">Análisis / especie</th><th>Estado</th><th>Descontadas</th><th class="rs-sis">Muestras<br>SISVEG</th><th>N° plagas</th><th class="rs-sis">Análisis<br>SISVEG / SPS</th><th>Folio · correlativos</th><th>SPS</th></tr></thead><tbody>`;
  tipos.forEach(t=>{
    h += `<tr class="rs-g"><td colspan="8"><i class="prog-an prog-${_NM_K2COD[t.key]}">${_NM_K2COD[t.key]}</i> ${e(t.nombre)}</td></tr>`;
    h += _rsBloquesMuestreo(t, g=>`<tr${g.pendiente?' class="rs-pendr"':''}><td class="l">${_rsEspHtml(g)}</td><td><span class="rs-tag ${g.pendiente?'pe':'ok'}">${e(g.estado)}</span></td><td>${_rsDescHtml(g)}</td><td class="rs-sisc">${_rsNum(g, g.muestras)}</td><td class="m">${g.plagas.length}</td><td class="rs-sisc">${_rsNum(g, g.nAn)}</td><td class="m">${e([g.folios, g.corr].filter(Boolean).join(' · ') || '—')}</td><td class="m">${e(g.sps||'—')}</td></tr>`, 8, 3, 5);
    h += `<tr class="rs-sub-t"><td class="l" colspan="3">Subtotal ${e(t.nombre)} — muestreado (SISVEG)${t.penM ? ` · pendiente: ${t.penM} muestras / ${t.penA} análisis` : ''}</td><td><b>${t.sisM || '—'}</b></td><td></td><td><b>${t.sisA || '—'}</b></td><td colspan="2"></td></tr>`;
  });
  const s = _rsSumar(tipos);
  s.folios = '';
  return h + `</tbody><tfoot>${_rsPie('total registro', s, 8, 3, 5, false)}</tfoot></table>`;
}
function _rsKpis(s, extra){
  const K = (l,v,sub,c)=>`<div class="rs-k"${c?` style="border-top:3px solid ${c}"`:''}><div class="l">${l}</div><div class="v"${c?` style="color:${c}"`:''}>${v}</div>${sub?`<div class="s">${sub}</div>`:''}</div>`;
  return `<div class="rs-kp">${extra||''}${K('Muestras SISVEG', s.sisM, 'ya muestreadas', '#005691')}${K('Análisis SISVEG / SPS', s.sisA, 'plagas × muestras', '#005691')}${K('Descontadas', s.nNm + s.nNb, (s.nNm ? s.nNm + ' no muestreables' : '') + (s.nNm && s.nNb ? ' · ' : '') + (s.nNb ? s.nNb + ' no brotaron' : '') + ((s.nNm || s.nNb) ? ' · suma por análisis' : 'ninguna'), '#b45309')}${K('Pendiente (est.)', s.penM + ' / ' + s.penA, 'muestras / análisis', '#64748B')}</div>`;
}
// ── Filas del protocolo SISVEG (folio único por resolución y muestreo) ──
// SISVEG: cada fila del protocolo tiene su Cantidad de Muestras y hasta 4 líneas
// de análisis; «Cantidad Análisis» es POR MUESTRA (1 dígito) y SISVEG multiplica.
// Se agrupan las especies con las mismas plagas (y la misma cantidad de muestras
// por tipo) en una fila; así muestras × análisis cuadra exacto con la SPS.
const _RS_SISVEG_AN = {V:'7 - VIROLÓGICO', H:'MICOLÓGICO', B:'BACTERIOLÓGICO', F:'FITOPLASMA', E:'ENTOMOLÓGICO', N:'NEMATOLÓGICO'};
function _rsFechas(tipos){
  const m = {};
  tipos.forEach(t=>t.grupos.forEach(g=>{ if(!g.fecha) return; const k = g.fecha; m[k] = m[k] || {fecha:k, hecho:false, pend:false}; if(g.pendiente) m[k].pend = true; else m[k].hecho = true; }));
  return Object.values(m).sort((a,b)=>a.fecha.localeCompare(b.fecha));
}
function _rsFechaDefecto(fechas){
  const h = fechas.filter(f=>f.hecho); if(h.length) return h[h.length-1].fecha;
  return fechas.length ? fechas[0].fecha : '';
}
// Opciones de armado (por defecto: una fila por especie y una línea por tipo de análisis, como se ingresa en SISVEG).
let _rsLineaModo = 'tipo', _rsAgrupar = false;
function _rsSetLinea(v){ _rsLineaModo = v; _rsRefrescar(); }
function _rsSetAgrupar(v){ _rsAgrupar = !!v; _rsRefrescar(); }
function _rsProtoOpc(){
  return `<div class="rs-seg"><button type="button" class="${_rsLineaModo==='tipo'?'on':''}" onclick="_rsSetLinea('tipo')" title="Una línea por tipo de análisis con la cantidad de plagas por muestra">Una línea por tipo</button><button type="button" class="${_rsLineaModo==='plaga'?'on':''}" onclick="_rsSetLinea('plaga')" title="Una línea por plaga con cantidad 1 (máx. 4)">Una línea por plaga</button></div><label class="rs-fsel"><input type="checkbox"${_rsAgrupar?' checked':''} onchange="_rsSetAgrupar(this.checked)"> Agrupar especies con las mismas plagas</label>`;
}
function _rsProtocolo(tipos, fecha){
  // Unidades por especie y tipo, solo del muestreo elegido.
  const porEsp = new Map();
  tipos.forEach(t=>t.grupos.forEach(g=>{
    if(fecha && g.fecha !== fecha) return;
    if(!g.muestras || !g.plagas.length) return;
    const k = _sxNormEsp(g.especie) + (g.compl ? '|c:' + g.varAn.toLowerCase() : '');
    if(!porEsp.has(k)) porEsp.set(k, { especie: g.especie + (g.compl ? ' (compl. ' + g.varAn + ')' : ''), u: [] });
    porEsp.get(k).u.push({ key: t.key, m: g.muestras, plagas: g.plagas.slice(), est: g.fuente === 'est', pend: g.pendiente });
  }));
  const unidades = [];
  porEsp.forEach(e=>{
    const ms = [...new Set(e.u.map(u=>u.m))];
    if(ms.length === 1) unidades.push({ especies: [e.especie], m: ms[0], tipos: e.u, est: e.u.some(u=>u.est), pend: e.u.some(u=>u.pend) });
    else e.u.forEach(u=>unidades.push({ especies: [e.especie], m: u.m, tipos: [u], est: u.est, pend: u.pend }));
  });
  const firma = u => u.tipos.map(x=>x.key + ':' + x.plagas.map(p=>_sxNormPat(p)).sort().join(',')).sort().join('|');
  const filas = new Map();
  unidades.forEach(u=>{
    const f = _rsAgrupar ? firma(u) : firma(u) + '#' + u.especies.join('|');
    if(!filas.has(f)) filas.set(f, { especies: [], m: 0, tipos: u.tipos.slice().sort((a,b)=>_RS_ORDEN.indexOf(a.key)-_RS_ORDEN.indexOf(b.key)), est: false, pend: false });
    const r = filas.get(f); r.especies.push(...u.especies); r.m += u.m; r.est = r.est || u.est; r.pend = r.pend || u.pend;
  });
  const out = [...filas.values()].sort((a,b)=>b.m - a.m);
  out.forEach(r=>{
    const nPl = r.tipos.reduce((s,x)=>s + x.plagas.length, 0);
    // Hasta 4 líneas: una por plaga (cantidad 1). Si no caben, una por tipo con la cantidad de plagas.
    r.porPlaga = _rsLineaModo === 'plaga' && nPl <= 4;
    r.lineas = r.porPlaga
      ? [].concat(...r.tipos.map(x=>x.plagas.map(p=>({ key: x.key, subtipo: p, cant: 1, detalle: '' }))))
      : r.tipos.map(x=>x.plagas.length === 1 ? ({ key: x.key, subtipo: x.plagas[0], cant: 1, detalle: '' })
          : ({ key: x.key, subtipo: 'Subtipo genérico (p. ej. 61 - PCR)', cant: x.plagas.length, detalle: x.plagas.join(', ') }));
    r.porMuestra = r.lineas.reduce((s,l)=>s + l.cant, 0);
    r.total = r.m * r.porMuestra;
    r.avisos = [];
    if(r.lineas.length > 4) r.avisos.push('necesita ' + r.lineas.length + ' líneas (SISVEG admite 4): divida la fila por tipo de análisis');
    r.lineas.forEach(l=>{ if(l.cant > 9) r.avisos.push((_COMPL_NOMBRES[l.key]||l.key) + ': ' + l.cant + ' análisis por muestra (SISVEG admite 1 dígito): divida en dos líneas con subtipos distintos'); });
  });
  return { filas: out, totM: out.reduce((s,r)=>s+r.m,0), totA: out.reduce((s,r)=>s+r.total,0), est: out.some(r=>r.est), pend: out.some(r=>r.pend) };
}
function _rsProtoHtml(p, fechaTxt){
  const e = _sxEsc;
  if(!p.filas.length) return '<div class="rs-nota">No hay análisis con muestras para ese muestreo.</div>';
  const cp = v => `<button type="button" class="rs-cp" onclick="_rsCopiar(${jsq(v)})">copiar</button>`;
  let h = `<div class="rs-kp" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="rs-k" style="border-top:3px solid #005691"><div class="l">Cantidad de muestras (folio)</div><div class="v">${p.totM}</div><div class="s">${p.filas.length} fila${p.filas.length===1?'':'s'} del protocolo</div></div>
    <div class="rs-k" style="border-top:3px solid #005691"><div class="l">Total análisis (SPS)</div><div class="v">${p.totA}</div><div class="s">Σ muestras × análisis por muestra</div></div>
    <div class="rs-k"><div class="l">Muestreo</div><div class="v" style="font-size:18px">${e(fechaTxt||'—')}</div><div class="s">${p.pend ? 'incluye pendientes' + (p.est ? ' (estimado)' : '') : 'muestreado'}</div></div></div>`;
  h += `<table class="rs-t"><thead><tr><th>Fila</th><th class="l">Especie(s)</th><th class="rs-sis">Cantidad de<br>Muestras</th><th>Línea</th><th class="l">Análisis</th><th class="l">Subtipo</th><th class="rs-sis">Cant. análisis<br><span class="rs-sub" style="color:#DCE7F2">por muestra</span></th><th>Total</th></tr></thead><tbody>`;
  p.filas.forEach((r,i)=>{
    r.lineas.forEach((l,j)=>{
      h += `<tr${r.pend?' class="rs-pendr"':''}>` +
        (j===0 ? `<td class="m" rowspan="${r.lineas.length}"><b>${i+1}</b></td><td class="l" rowspan="${r.lineas.length}"><i>${e(r.especies.join(' · '))}</i>${r.est?' <span class="rs-est">est.</span>':''}</td><td class="rs-sisc" rowspan="${r.lineas.length}"><b class="rs-big">${r.m}</b>${cp(r.m)}</td>` : '') +
        `<td class="m">${j+1}</td><td class="l"><i class="prog-an prog-${_NM_K2COD[l.key]}">${e(_RS_SISVEG_AN[l.key]||l.key)}</i></td><td class="l">${l.detalle ? e(l.subtipo) + `<div class="rs-sub">${e(l.detalle)}</div>` : '<i>' + e(l.subtipo) + '</i>'}</td>` +
        `<td class="rs-sisc"><b class="rs-big">${l.cant}</b>${cp(l.cant)}</td>` +
        (j===0 ? `<td class="m" rowspan="${r.lineas.length}">${r.m} × ${r.porMuestra} = <b>${r.total}</b></td>` : '') + `</tr>`;
    });
    if(r.avisos.length) h += `<tr><td></td><td colspan="7" class="l"><span class="rs-w"><svg class="ic" aria-hidden="true"><use href="#i-alert"/></svg>${e(r.avisos.join(' · '))}</span></td></tr>`;
  });
  h += `</tbody><tfoot><tr class="rs-t1"><td></td><td class="l">Total folio</td><td><b class="rs-big">${p.totM}</b>${cp(p.totM)}</td><td colspan="4"></td><td><b class="rs-big">${p.totA}</b>${cp(p.totA)}</td></tr></tfoot></table>`;
  h += `<div class="rs-nota">En SISVEG, dentro del mismo Folio Protocolo, ingrese una fila por cada fila de esta tabla: <b>Cantidad de Muestras</b> y sus líneas <b>Análisis N → Subtipo → Cantidad Análisis N</b> (por muestra; SISVEG multiplica). «Una línea por tipo»: una línea por tipo de análisis con subtipo genérico y Cantidad = N° de plagas por muestra. «Una línea por plaga»: subtipo de cada plaga con cantidad 1 (máx. 4 líneas). Con «Agrupar especies…», las especies con plagas idénticas van en una sola fila. Sin no muestreables ni no brotadas.</div>`;
  return h;
}
function _rsProtoAoa(p, rot){
  const aoa = [['Expediente','Fila','Especie(s)','Cantidad de Muestras','Línea','Análisis','Subtipo','Cant. análisis por muestra','Total fila','Plagas (línea genérica)','Estimado','Aviso']];
  p.filas.forEach((r,i)=>r.lineas.forEach((l,j)=>aoa.push([rot, i+1, r.especies.join(' · '), j===0 ? r.m : '', j+1, _RS_SISVEG_AN[l.key]||l.key, l.subtipo, l.cant, j===0 ? r.total : '', l.detalle, r.est ? 'Sí' : '', j===0 ? r.avisos.join(' · ') : ''])));
  aoa.push(['Total ' + rot, '', '', p.totM, '', '', '', '', p.totA, '', '', '']);
  return aoa;
}
let _rsVista = 'tipo', _rsFechaSel = '', _rsFiltro = null, _rsDisp = [], _rsModo = 'reg';
function _rsSetVista(v){ _rsVista = v; _rsRefrescar(); }
function _rsSetFecha(f){ _rsFechaSel = f; _rsRefrescar(); }
function _rsRefrescar(){ if(_rsModo === 'multi') resumenSisvegMarcados(_rsMultiKeys); else abrirResumenSisveg(true); }
function _rsSel(k){ return !_rsFiltro || _rsFiltro.has(k); }
function _rsKeysActivas(){ return _RS_ORDEN.filter(_rsSel); }
function _rsFiltrar(k, on){
  if(k === '*'){ _rsFiltro = null; _rsRefrescar(); return; }
  if(!_rsFiltro) _rsFiltro = new Set(_rsDisp);
  if(on) _rsFiltro.add(k); else _rsFiltro.delete(k);
  if(_rsDisp.every(x=>_rsFiltro.has(x))) _rsFiltro = null;
  _rsRefrescar();
}
function _rsSolo(k){ _rsFiltro = new Set([k]); _rsRefrescar(); }
function _rsSegVista(fn){ return `<div class="rs-seg"><button type="button" class="${_rsVista==='tipo'?'on':''}" onclick="_rsSetVista('tipo')">Por análisis y especie</button><button type="button" class="${_rsVista==='proto'?'on':''}" onclick="_rsSetVista('proto')">Filas del protocolo SISVEG</button></div>`; }
function _rsChips(disp){
  _rsDisp = disp.slice();
  if(disp.length < 2) return '';
  return `<div class="rs-chips"><span class="rs-lb">Análisis</span><button type="button" class="rs-chip${!_rsFiltro?' on':''}" onclick="_rsFiltrar('*')">Todos</button>` +
    disp.map(k=>`<span class="rs-chip${_rsFiltro && _rsFiltro.has(k)?' on':''}${!_rsFiltro?' all':''}"><label><input type="checkbox"${_rsSel(k)?' checked':''} onchange="_rsFiltrar(${jsq(k)},this.checked)"> ${_COMPL_NOMBRES[k]||k}</label><button type="button" class="rs-solo" onclick="_rsSolo(${jsq(k)})" title="Ver solo ${_COMPL_NOMBRES[k]||k}">solo</button></span>`).join('') + '</div>';
}
function _rsProtoSel(tipos){
  const fechas = _rsFechas(tipos);
  if(!_rsFechaSel || !fechas.some(f=>f.fecha===_rsFechaSel)) _rsFechaSel = _rsFechaDefecto(fechas);
  const sel = fechas.length > 1 ? `<label class="rs-fsel">Muestreo <select onchange="_rsSetFecha(this.value)">${fechas.map(f=>`<option value="${escA(f.fecha)}"${f.fecha===_rsFechaSel?' selected':''}>${_nmFechaTxt(f.fecha)}${f.hecho?' · muestreado':' · programado'}</option>`).join('')}</select></label>` : '';
  return { p: _rsProtocolo(tipos, _rsFechaSel), sel, fechaTxt: _nmFechaTxt(_rsFechaSel) };
}
// Ventana propia: encabezado, barra y pie fijos; solo el contenido se desplaza.
function _rsPanel(titulo, sub, barra, cuerpo, pie){
  let ov = document.getElementById('rs-overlay');
  const scroll = ov ? (ov.querySelector('.rs-pbody')||{}).scrollTop || 0 : 0;
  if(!ov){
    ov = document.createElement('div'); ov.id = 'rs-overlay';
    ov.addEventListener('click', e=>{ if(e.target === ov) _rsCerrar(); });
    document.body.appendChild(ov);
    if(!window._rsEscOk){ window._rsEscOk = true; document.addEventListener('keydown', e=>{ if(e.key === 'Escape' && document.getElementById('rs-overlay')) _rsCerrar(); }); }
  }
  ov.innerHTML = `<div class="rs-panel" role="dialog" aria-modal="true" aria-label="${_sxEsc(titulo)}">
    <div class="rs-phead"><div><div class="rs-ptit">${_sxEsc(titulo)}</div><div class="rs-psub">${sub}</div></div><button type="button" class="win-x" onclick="_rsCerrar()" aria-label="Cerrar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button></div>
    <div class="rs-pbar">${barra}</div>
    <div class="rs-pbody">${cuerpo}</div>
    <div class="rs-pfoot">${pie}<button type="button" class="btn btn-nv btn-sm" onclick="_rsCerrar()">Cerrar</button></div></div>`;
  const b = ov.querySelector('.rs-pbody'); if(b) b.scrollTop = scroll;
}
function _rsCerrar(){ const ov = document.getElementById('rs-overlay'); if(ov) ov.remove(); }
function _rsBtn(fn, txt){ return `<button type="button" class="btn btn-gh btn-sm" onclick="${fn}">${txt}</button>`; }
function abrirResumenSisveg(rerender){
  const id = _sisvegIdRegistro();
  if(!id.res && !id.sol){ setS('Cargue un registro primero.', 'warn'); return; }
  if(!rerender){ _rsVista = 'tipo'; _rsFechaSel = ''; _rsFiltro = null; }
  _rsModo = 'reg';
  const render = ()=>{
    const todos = _rsTipos(_RS_ORDEN), e = _sxEsc;
    if(!todos.length){ setS('No hay análisis cargados en Etapa IV.', 'warn'); return false; }
    const tipos = todos.filter(t=>_rsSel(t.key));
    const rot = id.res ? 'Res. N° ' + id.res + (id.anio ? ' / ' + id.anio : '') : 'Solicitud N° ' + id.sol;
    const sub = e(rot) + ' · ' + e(id.imp||'');
    let barra = _rsSegVista() + _rsChips(todos.map(t=>t.key)), cuerpo, pie;
    if(!tipos.length) cuerpo = '<div class="rs-nota">Marque al menos un análisis.</div>';
    if(_rsVista === 'proto'){
      const x = _rsProtoSel(tipos);
      barra += _rsProtoOpc() + x.sel;
      if(tipos.length) cuerpo = _rsProtoHtml(x.p, x.fechaTxt);
      pie = _rsBtn('_rsProtoExcel()', 'Exportar Excel') + _rsBtn('_rsProtoImprimir()', 'Imprimir');
    } else {
      if(tipos.length){
        const s = _rsSumar(tipos), rev = [].concat(...tipos.map(t=>t.revisar));
        cuerpo = `${_rsKpis(s)}${_rsRevisarHtml(rev)}${_rsTablaRegistro(tipos)}${_rsObsSpsHtml(tipos)}
          <div class="rs-nota">Solo «Muestras SISVEG» y «Análisis SISVEG / SPS» (lo ya muestreado) van a SISVEG y a la SPS: nunca incluyen las no muestreables ni las que no brotaron. Lo pendiente se muestra aparte y no se suma. <b>est.</b> = estimado según brotación.</div>`;
      }
      pie = _rsBtn('_rsCopiarTabla(_rsKeysActivas())', 'Copiar') + _rsBtn('_rsExcel(_rsKeysActivas())', 'Exportar Excel') + _rsBtn('_rsImprimir()', 'Imprimir');
    }
    _rsPanel('Resumen SISVEG / SPS', sub, barra, cuerpo, pie);
    return true;
  };
  if(render() && !_nmCache) _nmCacheCargar().then(()=>{ if(_nmCache && document.getElementById('rs-overlay')) render(); });
}
function _rsProtoExcel(){
  if(typeof XLSX === 'undefined'){ setS('La librería de Excel aún no carga. Intente en unos segundos.', 'warn'); return; }
  const id = _sisvegIdRegistro(), tipos = _rsTipos(_rsKeysActivas()), x = _rsProtoSel(tipos);
  const rot = id.res ? 'Res. ' + id.res + (id.anio ? '/' + id.anio : '') : 'Sol. ' + id.sol;
  const ws = _rsHojaXls(_rsProtoAoa(x.p, rot), 0);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Protocolo SISVEG');
  XLSX.writeFile(wb, 'Protocolo_SISVEG_' + rot.replace(/[^\w]+/g,'_') + '_' + (_rsFechaSel||'') + '.xlsx');
  setS('Excel descargado.', 'ok');
}
function _rsProtoImprimir(){
  const id = _sisvegIdRegistro(), tipos = _rsTipos(_rsKeysActivas()), x = _rsProtoSel(tipos), e = _sxEsc;
  const rot = id.res ? 'Res. N° ' + id.res + (id.anio ? ' / ' + id.anio : '') : 'Solicitud N° ' + id.sol;
  _rsAbrirImpresion(_rsImprimirHtml('Protocolo SISVEG ' + rot, `<h1>Filas del protocolo SISVEG</h1><div class="sub">${e(rot)} · ${e(id.imp||'')} · muestreo ${e(x.fechaTxt)}</div>${_rsProtoHtml(x.p, x.fechaTxt)}`));
}
function _rsImprimirHtml(titulo, cuerpo){
  const e = _sxEsc;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${e(titulo)}</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600;700&family=IBM+Plex+Mono:wght@400;700&display=swap" rel="stylesheet">
<style>@page{size:letter;margin:12mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box}body{font-family:'IBM Plex Sans',Arial,sans-serif;color:#0F172A;font-size:10pt;margin:0}
h1{font-size:14pt;color:#005691;margin:0 0 2px}.sub{color:#334155;margin-bottom:10px}.ex{break-inside:avoid;page-break-inside:avoid;margin-bottom:14px}.exh{display:flex;gap:10px;align-items:baseline;border-bottom:2px solid #005691;padding-bottom:3px;margin-bottom:4px}.exh b{font-family:'IBM Plex Mono',monospace;color:#005691}.exh span:last-child{margin-left:auto;color:#475569}
${_RS_CSS}.prog-an{padding:1px 6px;border-radius:4px;font-weight:700;font-size:8pt;font-style:normal}.prog-VIR{background:#E3EDF8;color:#0B4A85}.prog-MIC{background:#FBEBD4;color:#7A4A06}.prog-BAC{background:#DDF2EE;color:#0E5E52}.prog-FIT{background:#EEE6F7;color:#5B2E8C}.prog-ENT{background:#E7F2DD;color:#3B5E16}.prog-NEM{background:#F1F5F9;color:#334155}
.pie{font-size:8pt;color:#475569;margin-top:10px;border-top:1px solid #CBD5E1;padding-top:4px}</style></head><body>${cuerpo}
<div class="rs-nota">Solo «Muestreado» (Muestras SISVEG y Análisis SISVEG / SPS) va a SISVEG y a la SPS; no incluye no muestreables ni no brotadas. Análisis = N° plagas × N° muestras. «est.» = estimado según brotación.</div>
<div class="pie">Base de Datos ECA · ${e(_tdmAhora())}</div>
<script>window.onload=()=>setTimeout(()=>window.print(),400)<\/script></body></html>`;
}
function _rsAbrirImpresion(html){
  const w = window.open('', '_blank');
  if(!w){ setS('El navegador bloqueó la ventana. Permita ventanas emergentes para este sitio.', 'warn'); return; }
  w.document.open(); w.document.write(html); w.document.close();
}
function _rsImprimir(){
  const tipos = _rsTipos(_rsKeysActivas()); if(!tipos.length) return;
  const id = _sisvegIdRegistro(), e = _sxEsc;
  const rot = id.res ? 'Res. N° ' + id.res + (id.anio ? ' / ' + id.anio : '') : 'Solicitud N° ' + id.sol;
  _rsAbrirImpresion(_rsImprimirHtml('Resumen SISVEG SPS ' + rot, `<h1>Resumen SISVEG / SPS</h1><div class="sub">${e(rot)} · ${e(id.imp||'')}</div>${_rsRevisarHtml([].concat(...tipos.map(t=>t.revisar)))}${_rsTablaRegistro(tipos)}`));
}

// ── Resumen SISVEG / SPS de varios expedientes (Búsqueda › Más) ──
// Mismo cálculo que en Etapa IV, pero desde Detalle (lo guardado en el Sheet).
function _rsFilasDetalle(key){
  const out = {V:[], H:[], B:[], F:[], E:[], N:[]};
  getRowsForKey(key).forEach(x=>{
    const tipo = String(x['Análisis']||'').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    const pat = String(x['Patógenos']||'').trim();
    if(!tipo && !pat) return;
    const k = tipo.includes('VIROL')?'V':tipo.includes('MICOL')?'H':tipo.includes('BACTERIOL')?'B':tipo.includes('FITOPLASMA')?'F':tipo.includes('ENTOMOL')?'E':tipo.includes('NEMATOL')?'N':'V';
    out[k].push({ especie: cleanEspecie(x['Especie']||''), patogeno: pat,
      tdm_est: fmtD(x['Fecha Estimada Muestreo']||''), tdm: fmtD(x['Fecha muestreo/Indexaje']||''), envio: fmtD(x['Fecha de envío']||''),
      folio: x['Folio']||'', corr_desde: x['Corr. Desde']||'', corr_hasta: x['Corr. Hasta']||'', n_muestras: x['N° Muestras']||'',
      sps: x['SPS análisis']||x['SPS analisis']||'', compl: x['Muestreo Complementario']||'', var_an: x['Variedades Análisis']||'' });
  });
  return out;
}
function _rsExpedientes(keys, sinFiltro){
  return keys.map(key=>{
    const rows = getRowsForKey(key); if(!rows.length) return null;
    const {res, yr, sol} = parseRecordKey(key);
    const sol2 = _tdmPrimero(rows,'Solicitud') || sol;
    const anio = yr || _msFecha(_tdmPrimero(rows,'Fecha Res.')).substring(0,4);
    const id = { res, anio, sol: sol2, imp: _tdmPrimero(rows,'Importador') };
    const filas = _rsFilasDetalle(key);
    const tipos = _RS_ORDEN.filter(k=>sinFiltro || _rsSel(k)).map(k=>_rsTipo(k, id, filas[k])).filter(t=>t.grupos.length);
    return { key, id, tipos, rot: res ? 'Res. ' + res + (anio ? '/' + anio : '') : 'Sol. ' + sol2,
      cub: [_tdmPrimero(rows,'Cubículo'), _tdmPrimero(rows,'Cubículo2')].filter(Boolean).join(' / '),
      s: _rsSumar(tipos), revisar: [].concat(...tipos.map(t=>t.revisar)) };
  }).filter(x=>x && x.tipos.length);
}
let _rsMultiKeys = [];
function _rsSetVistaM(v){ _rsSetVista(v); }
function _rsMultiProtoExcel(){
  if(typeof XLSX === 'undefined'){ setS('La librería de Excel aún no carga. Intente en unos segundos.', 'warn'); return; }
  const ex = _rsExpedientes(_rsMultiKeys); if(!ex.length) return;
  let aoa = null;
  ex.forEach(x=>{ const a = _rsProtoAoa(_rsProtocolo(x.tipos, _rsFechaDefecto(_rsFechas(x.tipos))), x.rot); aoa = aoa ? aoa.concat(a.slice(1)) : a; });
  const ws = _rsHojaXls(aoa, 0);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Protocolo SISVEG');
  XLSX.writeFile(wb, 'Protocolo_SISVEG_' + _progIso(new Date()) + '.xlsx');
  setS('Excel descargado.', 'ok');
}
function resumenSisvegMarcados(keysPrev){
  let keys = Array.isArray(keysPrev) ? keysPrev : null;
  if(!keys){
    const checked = [...document.querySelectorAll('.panel-chk:checked')];
    if(!checked.length){ setS('Marque uno o más expedientes en la lista.', 'warn'); return; }
    keys = [];
    checked.forEach(c=>{ const k = _tdmKey(c.dataset.res, c.dataset.yr, c.dataset.sol); if(k && keys.indexOf(k) < 0) keys.push(k); });
    _rsVista = 'tipo'; _rsFiltro = null;
  }
  _rsMultiKeys = keys; _rsModo = 'multi';
  const render = ()=>{
    const todosEx = _rsExpedientes(keys, true), e = _sxEsc;
    if(!todosEx.length){ setS('Los expedientes marcados no tienen análisis en Detalle.', 'warn'); return false; }
    const disp = _RS_ORDEN.filter(k=>todosEx.some(x=>x.tipos.some(t=>t.key===k)));
    const ex = _rsExpedientes(keys);
    const titulo = 'Resumen SISVEG / SPS · ' + todosEx.length + ' expediente' + (todosEx.length===1?'':'s');
    const sub = keys.length > todosEx.length ? (keys.length - todosEx.length) + ' marcado(s) sin análisis en Detalle' : 'Calculado desde lo guardado en Detalle';
    const barra = _rsSegVista() + _rsChips(disp) + (_rsVista === 'proto' ? _rsProtoOpc() : '');
    const cab = (x, der)=>`<div class="rs-exh"><b>${e(x.rot)}</b><span>${e(x.id.imp||'')}</span>${x.cub?`<span class="m">Cub. ${e(x.cub)}</span>`:''}<span class="r">${der}</span></div>`;
    let cuerpo, pie;
    if(!ex.length) cuerpo = '<div class="rs-nota">Ningún expediente marcado tiene los análisis elegidos.</div>';
    else if(_rsVista === 'proto'){
      cuerpo = `<div class="rs-nota" style="padding-left:0">Un folio por expediente, con el último muestreo registrado (o el próximo programado si aún no hay).</div>` +
        ex.map(x=>{ const f = _rsFechaDefecto(_rsFechas(x.tipos)), pr = _rsProtocolo(x.tipos, f); return cab(x, `${pr.totM} muestras · ${pr.totA} análisis`) + _rsProtoHtml(pr, _nmFechaTxt(f)); }).join('');
      pie = _rsBtn('_rsMultiProtoExcel()', 'Exportar Excel');
    } else {
      const s = _rsSumar(ex.map(x=>x.s));
      const K0 = `<div class="rs-k"><div class="l">Expedientes</div><div class="v">${ex.length}</div></div>`;
      cuerpo = _rsKpis(s, K0).replace('grid-template-columns:repeat(4','grid-template-columns:repeat(5') +
        ex.map(x=>cab(x, `SISVEG: <b>${x.s.sisM}</b> muestras · <b>${x.s.sisA}</b> análisis${x.s.penM ? ` · pendiente ${x.s.penM} / ${x.s.penA}` : ''}`) + _rsRevisarHtml(x.revisar) + _rsTablaRegistro(x.tipos)).join('') +
        `<div class="rs-nota">Solo «Muestras SISVEG» y «Análisis SISVEG / SPS» (lo ya muestreado) van a SISVEG y a la SPS; no incluyen no muestreables ni no brotadas. Lo pendiente va aparte.</div>`;
      pie = _rsBtn('_rsMultiCopiar()', 'Copiar') + _rsBtn('_rsMultiExcel()', 'Exportar Excel') + _rsBtn('_rsMultiImprimir()', 'Imprimir');
    }
    _rsPanel(titulo, e(sub), barra, cuerpo, pie);
    return true;
  };
  if(render() && !_nmCache) _nmCacheCargar().then(()=>{ if(_nmCache && document.getElementById('rs-overlay')) render(); });
}
function _rsMultiAoa(){
  const ex = _rsExpedientes(_rsMultiKeys);
  const aoa = [['Expediente','Solicitud','Importador','Cubículo'].concat(_RS_XLS_HDR)];
  ex.forEach(x=>{
    x.tipos.forEach(t=>t.grupos.forEach(g=>aoa.push([x.rot, x.id.sol, x.id.imp, x.cub].concat(_rsFilaXls(t, g)))));
    aoa.push(['Total ' + x.rot, '', '', ''].concat(_rsTotXls('', x.s)));
  });
  if(ex.length > 1) aoa.push(['Total general', '', '', ''].concat(_rsTotXls('', _rsSumar(ex.map(x=>x.s)))));
  return aoa;
}
function _rsMultiCopiar(){
  const tsv = _rsMultiAoa().map(r=>r.map(c=>String(c==null?'':c).replace(/\t|\n/g,' ')).join('\t')).join('\n');
  try { navigator.clipboard.writeText(tsv).then(()=>setS('Tabla copiada: péguela en Excel.', 'ok')); } catch(e){ setS('No se pudo copiar.', 'warn'); }
}
function _rsMultiExcel(){
  if(typeof XLSX === 'undefined'){ setS('La librería de Excel aún no carga. Intente en unos segundos.', 'warn'); return; }
  const aoa = _rsMultiAoa(); if(aoa.length < 2){ setS('Sin datos para exportar.', 'warn'); return; }
  const ws = _rsHojaXls(aoa, 0);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Resumen SISVEG SPS');
  XLSX.writeFile(wb, 'Resumen_SISVEG_SPS_' + _progIso(new Date()) + '.xlsx');
  setS('Excel descargado.', 'ok');
}
function _rsMultiImprimir(){
  const ex = _rsExpedientes(_rsMultiKeys); if(!ex.length) return;
  const e = _sxEsc, s = _rsSumar(ex.map(x=>x.s));
  _rsAbrirImpresion(_rsImprimirHtml('Resumen SISVEG SPS (' + ex.length + ')',
    `<h1>Resumen SISVEG / SPS · ${ex.length} expediente${ex.length===1?'':'s'}</h1><div class="sub">A ingresar en SISVEG: <b>${s.sisM}</b> muestras · <b>${s.sisA}</b> análisis${s.penM ? ` · pendiente (est.): ${s.penM} / ${s.penA}` : ''}</div>` +
    ex.map(x=>`<div class="ex"><div class="exh"><b>${e(x.rot)}</b><span>${e(x.id.imp||'')}</span><span>SISVEG: ${x.s.sisM} muestras · ${x.s.sisA} análisis</span></div>${_rsRevisarHtml(x.revisar)}${_rsTablaRegistro(x.tipos)}</div>`).join('')));
}

// ── Correspondencia Correlativo ↔ M ↔ Variedad (desde Correlativos SISVEG) ──
function imprimirCorrespondenciaM() {
  const c = _sisvegCtx; if (!c) return;
  const idTxt = c.id.res ? `Res. N° ${_sxEsc(c.id.res)}${c.id.anio ? ' / ' + _sxEsc(c.id.anio) : ''}` : `Solicitud N° ${_sxEsc(c.id.sol)}`;
  const cubTxt = _sxCubTxt(c);
  const gv = _sisvegGruposVista(c);
  const tablas = (lab) => gv.map(g => {
    const filas = g.corrs.map((corr, ci) => {
      const va = g.asig[ci] || '';
      const m = va && g.mDe ? (g.mDe[va.toLowerCase()] || '') : '';
      return `<tr><td class="c mono b">${_sxEsc(m ? _mFmt(m) : '—')}</td><td class="c mono">${_sxEsc(g.folio)}</td><td class="c mono">${corr}</td><td class="c"><i>${_sxEsc(g.especie)}</i></td><td class="c">${_sxEsc(va || '(sin asignar)')}</td><td class="chk"></td></tr>`;
    }).join('');
    return `<h3><i>${_sxEsc(g.especie)}</i>${g.compl ? ' (' + _sxEsc(_sxComplEtq(g)) + ')' : ''} — Folio ${_sxEsc(g.folio)}</h3>
      <table><thead><tr><th>N° M</th><th>Folio</th><th>Correlativo</th><th>Especie</th><th>Variedad</th><th>✓</th></tr></thead><tbody>${filas}</tbody></table>`;
  }).join('');
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Correspondencia M — ${_sxEsc(c.tipo)}</title><style>
    body{font-family:Arial,Helvetica,sans-serif;color:#0F172A;margin:14mm;font-size:11pt}
    h1{font-size:15pt;margin:0 0 2mm} .sub{font-size:10pt;color:#555;margin-bottom:6mm}
    h3{font-size:11.5pt;margin:6mm 0 2mm} table{border-collapse:collapse;width:100%}
    th,td{border:0.3mm solid #999;padding:1.5mm 2.5mm} th{background:#005691;color:#fff;font-size:9.5pt}
    .c{text-align:center} .mono{font-family:Consolas,monospace} .b{font-weight:bold;font-size:12pt} .chk{width:14mm}
    .barra{margin-bottom:6mm} .barra button{background:#005691;color:#fff;border:0;border-radius:4px;padding:6px 14px;font-weight:bold;cursor:pointer}
    @page{size:letter;margin:10mm}
    @media print{.barra{display:none} body{margin:0}}
    ${gv.reduce((n,g)=>n+g.corrs.length,0) > 25 ? '.parte th,.parte td{padding:0.5mm 2mm;font-size:9pt} .parte .b{font-size:10pt} .parte h3{margin:3mm 0 1mm;font-size:10.5pt} .parte .sub{margin-bottom:3mm}' : ''}
    ${_SX_CSS_COPIA}
  </style></head><body>
    <div class="barra"><button onclick="window.print()">Imprimir</button></div>
    <div class="parte">${_SX_BANDA_ECA}<h1>Correspondencia N° M ↔ Correlativo SISVEG · copia ECA</h1>
    <div class="sub">${idTxt} · ${_sxEsc(c.id.imp||'')}${cubTxt ? ' · Cub. ' + _sxEsc(cubTxt) : ''} · ${_sxEsc(c.tipo)}${gv.length && gv.every(g=>g.compl) ? ' · Muestreo complementario' : ''}</div>
    ${tablas(false)}</div>
    ${_sxFitScript(195, 258, 0.65)}</body></html>`;
  const w = window.open('', '_blank');
  if (!w) { setS('El navegador bloqueó la ventana emergente. Permita ventanas emergentes para este sitio.', 'warn'); return; }
  w.document.open(); w.document.write(html); w.document.close();
}

async function abrirCorrelativosSISVEG(key) {
  try {
    syncAnFromDOM(key);
    const tipoIdx = Object.keys(AN_TYPES).find(k=>AN_TYPES[k].key===key);
    const tipo = AN_TYPES[tipoIdx]?.label || key;
    const id = _sisvegIdRegistro();
    if(!id.res && !id.sol) { setS('Cargue un registro (Resolución o Solicitud) antes de asignar correlativos.','warn'); return; }
    const grupos = _sisvegGrupos(key);
    if(!grupos.length) { setS(`No hay filas de análisis ${tipo} con Folio y Correlativo Desde ingresados.`,'warn'); return; }
    setS('Cargando correlativos SISVEG...','');
    await ensureToken();
    await _cargarDetecciones(id);
    let asigGuard = [], resGuard = [];
    try {
      asigGuard = (await _sisvegLeer(SHEET_SISVEG, SISVEG_HEADERS)).filter(o => _sisvegFilaEsDelRegistro(o, id) && String(o['Tipo Análisis']||'')===tipo);
      resGuard  = (await _sisvegLeer(SHEET_SISVEG_RES, SISVEG_RES_HEADERS)).filter(o => _sisvegFilaEsDelRegistro(o, id) && String(o['Tipo Análisis']||'')===tipo);
    } catch(e) { console.warn('SISVEG: no se pudo leer lo guardado', e); setS('Aviso: no se pudo leer lo guardado ('+e.message+'). Se propone asignación en orden.','warn'); }
    let mLista = [];
    try { mLista = await _mLeer(id); } catch(e) { console.warn('SISVEG: no se pudieron leer las muestras M', e); }
    const mapAsig = {};
    asigGuard.forEach(o => { mapAsig[String(o['Folio']).trim()+'|'+_sxNum(o['Correlativo'])] = o['Variedad']||''; });
    const mapRes = {};
    resGuard.forEach(o => { mapRes[String(o['Folio']).trim()+'|'+_sxNum(o['Correlativo'])+'|'+_sxNormPat(o['Patógeno'])] = o['Resultado']||''; });

    grupos.forEach(g => {
      g.variedades = _sisvegVariedadesDe(g.especie);
      const mi = _mInfoEspecie(mLista, g.especie, key);
      g.mDe = {}; g.usaM = !!mi;
      if(g.compl && g.varAn.length) {
        // Complementario: solo las variedades postergadas, en orden M.
        const set = new Set(g.varAn.map(x=>x.toLowerCase()));
        const sub = g.variedades.filter(x=>set.has(x.toLowerCase()));
        g.varAn.forEach(x => { if(!sub.some(y=>y.toLowerCase()===x.toLowerCase())) sub.push(x); });
        g.variedades = sub;
      }
      if(mi) {
        mi.deEsp.forEach(x => { g.mDe[x.variedad.toLowerCase()] = x.m; });
        if(g.compl && g.varAn.length) g.variedades = g.variedades.slice().sort((a,b) => (g.mDe[a.toLowerCase()]||9999) - (g.mDe[b.toLowerCase()]||9999));
        else if(mi.hayTomadas) g.variedades = mi.tomadas.map(x => x.variedad);
        else g.variedades = g.variedades.slice().sort((a,b) => (g.mDe[a.toLowerCase()]||9999) - (g.mDe[b.toLowerCase()]||9999));
        g.mTomadas = mi.hayTomadas;
      }
      const tieneGuardado = g.corrs.some(c => mapAsig[g.folio+'|'+c] !== undefined);
      const esGen = /\bspp?\.?$/.test(_sxNormEsp(g.especie));
      if(esGen && g.variedades.length > 1 && g.corrs.length < g.variedades.length) g.variedades = ['Todas las variedades', ...g.variedades];
      g.asig = g.corrs.map((c, i) => tieneGuardado ? (mapAsig[g.folio+'|'+c] || '') : (g.variedades[i] || ''));
      g.guardado = tieneGuardado;
      g.res = {};
      g.patogenos.forEach(p => { g.res[p] = g.corrs.map(c => mapRes[g.folio+'|'+c+'|'+_sxNormPat(p)] || ''); });
    });
    // Complementarios pendientes sin folio: se avisa en la ventana.
    const sinFolio = [];
    (anRows[key]||[]).forEach(a => {
      if(!_sxFilaCompl(a) || _sisvegRangoFila(a)) return;
      if(typeof _complEsAnalizada==='function' && _complEsAnalizada(a.estado)) return;
      const t = `${String(a.especie||'').trim()} · ${String(a.var_an||'').trim()}`;
      if(!sinFolio.includes(t)) sinFolio.push(t);
    });
    const hayC = grupos.some(g=>g.compl), hayP = grupos.some(g=>!g.compl);
    // Si hay complementario y muestreo principal, por defecto se muestra el complementario
    // que aún no tiene resultados (es el que se está enviando).
    const cPend = grupos.some(g => g.compl && g.patogenos.every(p => (g.res[p]||[]).every(x=>!x)));
    _sisvegCtx = {key, tipoIdx, tipo, id, grupos, sinFolio, vista: (hayC && hayP) ? (cPend ? 'c' : 'p') : 'todo'};
    _sisvegRenderModal();
    setS('','');
  } catch(e) {
    console.error('abrirCorrelativosSISVEG:', e);
    setS('Error al abrir correlativos SISVEG: '+e.message,'err');
  }
}

const _sisvegResColor = v => ({
  'Positivo':'background:var(--err-bg);color:var(--err);font-weight:600',
  'Negativo':'background:var(--ok-bg);color:var(--ok);font-weight:600',
  'Reservado':'background:var(--warn-bg);color:var(--warn);font-weight:600',
  'No Apta':'background:var(--warn-bg);color:var(--warn);font-weight:600',
  'N/A':'background:#eff6ff;color:#1e40af;font-weight:600'
}[v] || 'color:var(--g400)');

// Grupos que se muestran e imprimen según la vista elegida (todo / principal / complementario).
function _sisvegGruposVista(c) {
  c = c || _sisvegCtx; if(!c) return [];
  if(c.vista === 'p') return c.grupos.filter(g=>!g.compl);
  if(c.vista === 'c') return c.grupos.filter(g=>g.compl);
  return c.grupos;
}
function _sisvegSetVista(v) { if(!_sisvegCtx) return; _sisvegCtx.vista = v; _sisvegRenderModal(); }
function _sxComplEtq(g) { return g.compl ? 'complementario' + (g.varAn.length ? ' · ' + g.varAn.join(', ') : '') : ''; }
function _sisvegRenderModal() {
  const c = _sisvegCtx; if(!c) return;
  let ov = document.getElementById('sisveg-overlay');
  if(!ov) {
    ov = document.createElement('div');
    ov.id = 'sisveg-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
    document.body.appendChild(ov);
  }
  const idTxt = c.id.res ? `Res. N° ${_sxEsc(c.id.res)}${c.id.anio?' / '+_sxEsc(c.id.anio):''}` : `Solicitud N° ${_sxEsc(c.id.sol)}`;
  const hayC = c.grupos.some(g=>g.compl), hayP = c.grupos.some(g=>!g.compl);
  const nVar = gs => gs.reduce((n,g)=>n+g.corrs.length,0);
  const seg = (hayC && hayP) ? `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
      <span style="font-size:12px;color:var(--g600)">Mostrar e imprimir:</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="btn btn-sm ${c.vista==='p'?'btn-nv':'btn-gh'}" onclick="_sisvegSetVista('p')">Muestreo principal (${nVar(c.grupos.filter(g=>!g.compl))})</button>
        <button type="button" class="btn btn-sm ${c.vista==='c'?'btn-nv':'btn-gh'}" onclick="_sisvegSetVista('c')">Complementario (${nVar(c.grupos.filter(g=>g.compl))})</button>
        <button type="button" class="btn btn-sm ${c.vista==='todo'?'btn-nv':'btn-gh'}" onclick="_sisvegSetVista('todo')">Todo</button>
      </div></div>` : '';
  const avisoSF = (c.sinFolio||[]).length ? `<div style="font-size:12px;color:#92400E;background:#FFFBEB;border:1px solid #FDE68A;border-radius:6px;padding:6px 9px;margin-bottom:12px">Complementario sin folio SISVEG: ${c.sinFolio.map(_sxEsc).join(' · ')}. Asígnele folio con «Folio SISVEG» para que aparezca aquí y se pueda imprimir su anexo.</div>` : '';
  const vis = new Set(_sisvegGruposVista(c));
  const bloques = c.grupos.map((g, gi) => {
    if(!vis.has(g)) return '';
    const nC = g.corrs.length, nV = g.variedades.length;
    const usados = {}; g.asig.forEach(x => { if(x) usados[x] = (usados[x]||0)+1; });
    const avisos = [];
    if(nC !== nV) avisos.push(`${nC} correlativo(s) para ${nV} variedad(es) de la especie — revise la asignación.`);
    if(Object.values(usados).some(n=>n>1)) avisos.push('Hay variedades asignadas a más de un correlativo.');
    const sinResultados = g.patogenos.every(p => (g.res[p]||[]).every(x=>!x));
    const heredables = g.patogenos.filter(p => _sisvegResultadoEspecie(c.key, g.especie, g.folio, p)==='Negativo');
    const thPats = g.patogenos.map((p, pi) => `<th style="text-align:center;min-width:120px">
        <div style="font-size:12px">${_sxEsc(p)}</div>
        <button class="btn btn-gh btn-sm" style="font-size:12px;padding:1px 6px;margin-top:3px" onclick="_sisvegTodoNeg(${gi},${pi})" title="Completa con Negativo las celdas vacías de este patógeno (no cambia las que ya tienen resultado)">Todo Neg.</button>
      </th>`).join('');
    const filas = g.corrs.map((corr, ci) => {
      const actual = g.asig[ci] || '';
      const opciones = [...g.variedades];
      if(actual && !opciones.includes(actual)) opciones.push(actual);
      const opts = ['<option value="">(sin asignar)</option>']
        .concat(opciones.map(o => { const mm = g.mDe && g.mDe[o.toLowerCase()]; const od = _detVar(g.especie, o); return `<option value="${_sxEsc(o)}"${o===actual?' selected':''}>${mm?_mFmt(mm)+' · ':''}${_sxEsc(o)}${od?' · '+_detAbbr(od[0])+'+':''}</option>`; })).join('');
      const mAct = actual && g.mDe ? g.mDe[actual.toLowerCase()] : 0;
      const tdPats = g.patogenos.map((p, pi) => {
        const val = (g.res[p]||[])[ci] || '';
        const ro = ['<option value="">—</option>'].concat(SISVEG_RESULTADOS.map(r => `<option${r===val?' selected':''}>${r}</option>`)).join('');
        return `<td style="padding:3px 4px;text-align:center"><select style="width:100%;text-align:center;text-align-last:center;${_sisvegResColor(val)}" onchange="_sisvegCambiarRes(${gi},${pi},${ci},this.value)">${ro}</select></td>`;
      }).join('');
      const detRow = _detVar(g.especie, actual);
      return `<tr${detRow?' style="background:#FEF2F2"':''}>
        <td style="font-family:var(--mono);text-align:center;padding:4px 8px">${corr}</td>
        <td style="font-family:var(--mono);text-align:center;font-weight:700;padding:4px 6px">${mAct?_mFmt(mAct):'—'}</td>
        <td style="padding:3px 6px;min-width:150px;text-align:center"><select style="width:100%;text-align:center;text-align-last:center${detRow?';border-color:#ef3f44;color:#b91c1c':''}" onchange="_sisvegCambiar(${gi},${ci},this.value)">${opts}</select>${detRow?`<div style="font-size:11px;color:#b91c1c;font-weight:600;margin-top:3px" title="Resultado Positivo: ${_sxEsc(detRow.join(', '))} — detección, no muestrear">● ${_sxEsc(_detAbbr(detRow[0]))}+ · detección</div>`:''}</td>
        ${tdPats}
      </tr>`;
    }).join('');
    return `<div style="margin-bottom:18px">
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;gap:10px;flex-wrap:wrap">
        <div><em>${_sxEsc(g.especie||'(sin especie)')}</em>${g.compl ? ` <span style="font-size:11.5px;color:#5B2E8C;font-weight:600">${_sxEsc(_sxComplEtq(g))}</span>` : ''} — Folio <strong style="font-family:var(--mono)">${_sxEsc(g.folio)}</strong>
          <span style="font-size:12px;color:var(--g500)">${g.guardado?'· asignación guardada':g.compl?'· propuesta: variedades del complementario en orden M (sin guardar)':(g.usaM?(g.mTomadas?'· propuesta: muestras tomadas en orden M (sin guardar)':'· propuesta en orden M (sin guardar)'):'· asignación propuesta en orden (sin guardar)')}</span></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${sinResultados && heredables.length ? `<button class="btn btn-gh btn-sm" onclick="_sisvegHeredarNeg(${gi})" title="La especie ya tiene resultado Negativo en Etapa IV para: ${_sxEsc(heredables.join(', '))}. Lo traspasa a todas las variedades.">Heredar Negativo de la especie</button>` : ''}
          <button class="btn btn-gh btn-sm" onclick="_sisvegAsignarOrden(${gi})" title="Asigna las variedades en orden (orden M si hay etiquetas con N° M)">Asignar en orden</button>
        </div>
      </div>
      ${avisos.length?`<div style="font-size:12px;color:var(--warn);background:var(--warn-bg);border:1px solid var(--warn-bd);border-radius:6px;padding:5px 8px;margin-bottom:6px">${avisos.map(_sxEsc).join('<br>')}</div>`:''}
      <div style="overflow-x:auto"><table class="tbl" style="width:100%"><thead><tr>
        <th style="width:110px;text-align:center">Correlativo</th><th style="width:60px;text-align:center">M</th><th style="text-align:center">Variedad</th>${thPats}
      </tr></thead><tbody>${filas}</tbody></table></div>
    </div>`;
  }).join('');
  ov.innerHTML = `<div class="win" role="dialog" aria-modal="true" style="max-width:1000px">
    <div class="win-h">
      <div><div class="win-t">Correlativos SISVEG — ${_sxEsc(c.tipo)}</div>
        <div class="win-s">${idTxt} · ${_sxEsc(c.id.imp)}</div></div>
      <button type="button" class="win-x" onclick="_sisvegCerrar()" aria-label="Cerrar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button>
    </div>
    <div class="win-b">
      <div style="font-size:12px;color:var(--g600);margin-bottom:12px">Resultado por variedad: la celda vacía (—) significa <strong>sin resultado</strong>. Al guardar, el resultado de cada fila de Etapa IV se calcula desde sus variedades (Positivo si alguna es positiva · Negativo solo si todas son negativas · sin resultado y "En análisis" si falta alguna). Filas sin ningún resultado por variedad no se modifican.</div>
      ${seg}${avisoSF}${bloques}
    </div>
    <div class="win-f" style="flex-wrap:wrap">
      <button class="btn btn-gh btn-sm" onclick="_sisvegCerrar()">Cerrar</button>
      <button class="btn btn-gh btn-sm" onclick="imprimirAnexoOA()"><svg class="ic" aria-hidden="true"><use href="#i-file"/></svg>Anexo OA</button>
      <button class="btn btn-gh btn-sm" onclick="imprimirCorrespondenciaM()" title="Hoja Correlativo ↔ N° M ↔ Variedad para verificar contra las etiquetas"><svg class="ic" aria-hidden="true"><use href="#i-file"/></svg>Correspondencia M</button>
      <button class="btn btn-gh btn-sm" onclick="imprimirEtiquetasSISVEG()"><svg class="ic" aria-hidden="true"><use href="#i-printer"/></svg>Imprimir etiquetas</button>
      <button class="btn btn-nv btn-sm" onclick="guardarCorrelativosSISVEG()">Guardar</button>
    </div>
  </div>`;
}

function _sisvegCambiar(gi, ci, val) { if(!_sisvegCtx) return; _sisvegCtx.grupos[gi].asig[ci] = val; _sisvegRenderModal(); }
function _sisvegCambiarRes(gi, pi, ci, val) {
  const g = _sisvegCtx?.grupos[gi]; if(!g) return;
  const p = g.patogenos[pi]; g.res[p][ci] = val; _sisvegRenderModal();
}
function _sisvegTodoNeg(gi, pi) {
  const g = _sisvegCtx?.grupos[gi]; if(!g) return;
  const p = g.patogenos[pi]; g.res[p] = g.res[p].map(x => x || 'Negativo'); _sisvegRenderModal();
}
function _sisvegHeredarNeg(gi) {
  const c = _sisvegCtx; const g = c?.grupos[gi]; if(!g) return;
  g.patogenos.forEach(p => {
    if(_sisvegResultadoEspecie(c.key, g.especie, g.folio, p)==='Negativo') g.res[p] = g.res[p].map(x => x || 'Negativo');
  });
  _sisvegRenderModal();
}
function _sisvegAsignarOrden(gi) {
  const g = _sisvegCtx?.grupos[gi]; if(!g) return;
  g.asig = g.corrs.map((_, i) => g.variedades[i] || '');
  _sisvegRenderModal();
}
function _sisvegCerrar() { const ov = document.getElementById('sisveg-overlay'); if(ov) ov.remove(); _sisvegCtx = null; }

// Consolida resultados de variedades en uno por fila de análisis.
function _sisvegConsolidar(vals) {
  const llenos = vals.filter(Boolean);
  if(!llenos.length) return null;                    // sin datos por variedad → no tocar
  if(llenos.includes('Positivo'))  return {resultado:'Positivo',  estado:'Analizada'};
  if(llenos.includes('Reservado')) return {resultado:'Reservado', estado: llenos.length<vals.length?'En analisis':'Analizada'};
  if(llenos.length < vals.length)  return {resultado:'',          estado:'En analisis'};
  if(llenos.includes('No Apta'))   return {resultado:'No Apta',   estado:'Analizada'};
  if(llenos.every(x=>x==='N/A'))   return {resultado:'N/A',       estado:'Sin sintomas'};
  return {resultado:'Negativo', estado:'Analizada'};
}

// Aplica los resultados por variedad a las filas de Etapa IV del tipo y
// devuelve cuántas filas cambiaron. Cada fila usa SOLO los correlativos de su
// propio rango (p.ej. filas PPV partidas por correlativo, como Res. 61).
function _sisvegAplicarEtapaIV() {
  const c = _sisvegCtx; if(!c) return 0;
  let cambios = 0;
  (anRows[c.key]||[]).forEach(a => {
    const rg = _sisvegRangoFila(a); if(!rg) return;
    const cand = c.grupos.filter(x => _sxNormEsp(x.especie)===_sxNormEsp(a.especie) && x.folio===rg.folio);
    const ac = _sxFilaCompl(a), vk = ac ? _sxVarAnKey(a.var_an) : '';
    const g = cand.find(x => x.compl===ac && x.varAnK===vk) || cand.find(x => x.compl===ac) || cand[0]; if(!g) return;
    const p = g.patogenos.find(x => _sxNormPat(x)===_sxNormPat(a.patogeno)); if(!p) return;
    const vals = [];
    for(let corr=rg.cd; corr<=rg.ch; corr++) { const ci = g.corrs.indexOf(corr); vals.push(ci>=0 ? (g.res[p][ci]||'') : ''); }
    const r = _sisvegConsolidar(vals); if(!r) return;
    if((a.resultado||'')!==r.resultado || (a.estado||'')!==r.estado) { a.resultado = r.resultado; a.estado = r.estado; cambios++; }
  });
  if(cambios) {
    renderAnTable(c.key, c.tipoIdx, AN_TYPES[c.tipoIdx]?.label||c.key, AN_TYPES[c.tipoIdx]?.tecnica||'');
    markDirty(4);
  }
  return cambios;
}

async function guardarCorrelativosSISVEG() {
  const c = _sisvegCtx; if(!c) return;
  try {
    await ensureToken();
    setS('Guardando correlativos SISVEG...','');
    const usuario = (typeof _obtenerUsuarioActual==='function') ? await _obtenerUsuarioActual() : '';
    const ahora = (typeof _nowStrSAG==='function') ? _nowStrSAG() : new Date().toLocaleString('es-CL');
    const base = [c.id.res||'', c.id.res?(c.id.anio||''):'', c.id.sol||'', c.id.imp||'', c.tipo];
    const nuevasAsig = [], nuevasRes = [];
    c.grupos.forEach(g => g.corrs.forEach((corr, ci) => {
      nuevasAsig.push([...base, g.especie||'', g.folio, String(corr), g.asig[ci]||'', ahora, usuario||'']);
      g.patogenos.forEach(p => {
        const r = (g.res[p]||[])[ci] || '';
        if(r) nuevasRes.push([...base, g.especie||'', g.folio, String(corr), g.asig[ci]||'', p, r, ahora, usuario||'']);
      });
    }));
    const previasAsig = (await _sisvegLeer(SHEET_SISVEG, SISVEG_HEADERS)).filter(o => _sisvegFilaEsDelRegistro(o, c.id) && String(o['Tipo Análisis']||'')===c.tipo);
    await _sisvegReemplazar(SHEET_SISVEG, SISVEG_HEADERS, previasAsig, nuevasAsig);
    const previasRes = (await _sisvegLeer(SHEET_SISVEG_RES, SISVEG_RES_HEADERS)).filter(o => _sisvegFilaEsDelRegistro(o, c.id) && String(o['Tipo Análisis']||'')===c.tipo);
    await _sisvegReemplazar(SHEET_SISVEG_RES, SISVEG_RES_HEADERS, previasRes, nuevasRes);
    c.grupos.forEach(g => g.guardado = true);
    const cambios = _sisvegAplicarEtapaIV();
    _sisvegRenderModal();
    setS(`SISVEG (${c.tipo}) guardado: ${nuevasAsig.length} correlativo(s), ${nuevasRes.length} resultado(s).` +
      (cambios ? ` Se actualizaron ${cambios} fila(s) de Etapa IV — presione Guardar del registro para registrarlas en Detalle.` : ''),
      cambios ? 'warn' : 'ok');
  } catch(e) {
    console.error('guardarCorrelativosSISVEG:', e);
    setS('Error al guardar correlativos SISVEG: '+e.message,'err');
  }
}

// ════════════════════════════════════════════════════════════════════════════
// FOLIO SISVEG — reparto de correlativos por especie
// El usuario ingresa el Folio y el primer correlativo que entregó SISVEG; el
// sistema asigna correlativos consecutivos por especie (tantos como variedades
// tenga) y los escribe en Folio / C.Desde / C.Hasta / N°M. de TODAS las filas
// de esa especie del tipo de análisis. Así N°M. (y por lo tanto el cobro)
// queda = N° de variedades de la especie. Vista previa con orden editable
// antes de aplicar, porque SISVEG puede haber numerado en otro orden.
// ════════════════════════════════════════════════════════════════════════════
let _folioCtx = null;

async function abrirFolioSISVEG(key) {
  syncAnFromDOM(key);
  const tipoIdx = Object.keys(AN_TYPES).find(k=>AN_TYPES[k].key===key);
  const tipo = AN_TYPES[tipoIdx]?.label || key;
  if(!(anRows[key]||[]).some(a => String(a.especie||'').trim())) { setS(`No hay filas de análisis ${tipo} con especie.`,'warn'); return; }
  // Orden de especies: el de Etapa I; las que no estén allí, al final.
  const ordenE1 = (typeof getEspecies==='function' ? getEspecies() : []).map(e => _sxNormEsp(e.especie));
  const vistos = new Map();
  (anRows[key]||[]).forEach(a => {
    const esp = String(a.especie||'').trim(); if(!esp) return;
    const k = _sxNormEsp(esp);
    // Filas a nivel de género ("Prunus spp.", típico de Entomológico) son UNA
    // muestra compuesta → 1 correlativo, no uno por variedad.
    const esGenero = /\bspp?\.?$/.test(k);
    if(!vistos.has(k)) vistos.set(k, {especie:esp, nVar: esGenero ? 1 : Math.max(1, _sisvegVariedadesDe(esp).length)});
  });
  // N° M: si hay muestras tomadas, cada especie recibe un correlativo por
  // variedad TOMADA; orden de especies = orden M (el de las etiquetas).
  let mLista = [];
  const id = _sisvegIdRegistro();
  _cargarDetecciones(id);
  if(id.res || id.sol) {
    try { setS('Leyendo muestras (M)...',''); mLista = await _mLeer(id); setS('',''); }
    catch(e) { console.warn('Folio SISVEG: no se pudieron leer las muestras M', e); setS('Aviso: no se pudieron leer las muestras M ('+e.message+'). Se usa N° de variedades.','warn'); }
  }
  let usaM = false, hayTomadas = false;
  vistos.forEach(v => {
    const mi = _mInfoEspecie(mLista, v.especie, key);
    if(!mi) return;
    usaM = true; v.minM = mi.minM;
    if(mi.hayTomadas) { hayTomadas = true; v.nVar = mi.tomadas.length; v.mTxt = mi.tomadas.map(x=>_mFmt(x.m)).join(', '); }
  });
  const pos = k => { const i = ordenE1.indexOf(k); return i<0 ? 9999 : i; };
  const especies = [...vistos.entries()].sort((a,b)=> usaM ? ((a[1].minM||9999)-(b[1].minM||9999) || pos(a[0])-pos(b[0])) : pos(a[0])-pos(b[0])).map(([,v])=>v);
  _folioCtx = {key, tipoIdx, tipo, especies, folio:'', primer:'', sobrescribir:false, usaM, hayTomadas, lista:null, listaTxt:''};
  _folioRender();
}

// Filas de la especie a las que se aplicará el folio. Las filas de un análisis
// complementario (variedades postergadas) son otro muestreo: solo reciben folio
// cuando las filas principales de la especie ya lo tienen (se está registrando
// el envío del complementario), nunca junto con el muestreo principal.
function _folioFilasDe(esp) {
  const c = _folioCtx;
  const deEsp = (anRows[c.key]||[]).filter(a => _sxNormEsp(a.especie)===_sxNormEsp(esp));
  const libre = a => c.sobrescribir || !String(a.folio||'').trim();
  const princ = deEsp.filter(a => !String(a.compl||'').trim() && libre(a));
  if (princ.length) return princ;
  return deEsp.filter(a => String(a.compl||'').trim() && libre(a));
}
// Limpia el folio que un complementario pendiente (sin TDM ni envío) recibió por
// error junto con el muestreo principal de la especie.
function _folioLimpiarCompl(esp, folio) {
  const c = _folioCtx; let n = 0;
  (anRows[c.key]||[]).forEach(a => {
    if (_sxNormEsp(a.especie)!==_sxNormEsp(esp) || !String(a.compl||'').trim()) return;
    if (String(a.tdm||'').trim() || String(a.envio||'').trim()) return;
    if (String(a.folio||'').trim() !== folio) return;
    a.folio = ''; a.corr_desde = ''; a.corr_hasta = ''; a.n_muestras = '';
    if (a.estado === 'En analisis') a.estado = 'No Analizada';
    n++;
  });
  return n;
}

// Reparto: solo especies con filas a aplicar consumen correlativos.
// SISVEG puede saltarse números entre filas del protocolo (p. ej. 99970–99995 y
// luego 99999–100003, porque otro usuario tomó 99996–99998). Para eso:
//  · «Desde» por especie: si se ingresa, la especie parte ahí y las siguientes siguen.
//  · Lista pegada de las etiquetas SISVEG: cada especie toma, en orden, tantos
//    correlativos como muestras; si dentro de una especie no son seguidos, se avisa.
function _folioReparto() {
  const c = _folioCtx;
  let cur = _sxNum(c.primer), idx = 0;
  const L = c.lista && c.lista.length ? c.lista : null;
  return c.especies.map(e => {
    const n = _folioFilasDe(e.especie).length;
    if(!n || !e.nVar) return {...e, nFilas:n, cd:null, ch:null};
    if(L){
      const tramo = L.slice(idx, idx + e.nVar); idx += e.nVar;
      if(tramo.length < e.nVar) return {...e, nFilas:n, cd:null, ch:null, aviso:'faltan ' + (e.nVar - tramo.length) + ' correlativo(s) en la lista'};
      const cd = tramo[0], ch = tramo[tramo.length-1];
      return {...e, nFilas:n, cd, ch, aviso: (ch - cd !== e.nVar - 1) ? 'correlativos no seguidos dentro de la especie (' + tramo.join(', ') + '): en SISVEG esta especie quedó en dos filas' : ''};
    }
    const man = _sxNum(e.desdeMan); if(man !== null) cur = man;
    if(cur===null) return {...e, nFilas:n, cd:null, ch:null};
    const r = {...e, nFilas:n, cd:cur, ch:cur + e.nVar - 1, manual: man !== null};
    cur += e.nVar;
    return r;
  });
}
// Lee los correlativos pegados. Si el texto trae «Corr. NNNNN» (PDF de etiquetas
// SISVEG) se usan solo esos números: así no se confunden el año ni los trozos del
// código de barras (2026 50101 99970). Si no, se aceptan tramos «99970-99995» y
// números sueltos de 5 a 7 dígitos.
function _folioParseLista(txt){
  txt = String(txt||'');
  const corr = [...txt.matchAll(/Corr\.?\s*:?\s*(\d{4,7})\b/gi)].map(m=>+m[1]);
  if(corr.length) return [...new Set(corr)].sort((a,b)=>a-b);
  const out = new Set();
  txt.replace(/(\d{4,7})\s*[-–]\s*(\d{4,7})|\d+/g, (m, a, b)=>{
    if(a && b){ let x = +a, y = +b; if(y < x) [x, y] = [y, x]; if(y - x <= 2000) for(let i=x;i<=y;i++) out.add(i); }
    else if(m.length >= 5 && m.length <= 7) out.add(+m);
    return m;
  });
  return [...out].sort((a,b)=>a-b);
}
// Ordena las especies para que cada una quede dentro de un solo tramo de
// correlativos (cada fila del protocolo SISVEG recibe un tramo seguido).
// Dentro de cada tramo se respeta el orden actual (orden M). Devuelve true si cuadró.
function _folioAutoOrden(){
  const c = _folioCtx, L = c && c.lista; if(!L || !L.length) return false;
  const tr = []; L.forEach(n=>{ const u = tr[tr.length-1]; if(u && n === u.h + 1) u.h = n; else tr.push({d:n, h:n}); });
  const tam = tr.map(t=>t.h - t.d + 1);
  const act = c.especies.filter(e=>_folioFilasDe(e.especie).length && e.nVar);
  const otros = c.especies.filter(e=>act.indexOf(e) < 0);
  if(act.reduce((s,e)=>s + e.nVar, 0) !== L.length) return false;
  const usado = new Set(), orden = [];
  const llenar = ti => ti === tam.length ? usado.size === act.length : elegir(ti, 0, tam[ti], []);
  const elegir = (ti, desde, resto, pick)=>{
    if(resto === 0){
      pick.forEach(i=>usado.add(i)); orden.push(...pick);
      if(llenar(ti + 1)) return true;
      pick.forEach(i=>usado.delete(i)); orden.splice(orden.length - pick.length); return false;
    }
    for(let i = desde; i < act.length; i++){
      if(usado.has(i) || act[i].nVar > resto) continue;
      pick.push(i); if(elegir(ti, i + 1, resto - act[i].nVar, pick)) return true; pick.pop();
    }
    return false;
  };
  if(!llenar(0)) return false;
  const nuevo = orden.map(i=>act[i]).concat(otros);
  const cambio = nuevo.some((e,i)=>e !== c.especies[i]);
  c.especies = nuevo; c.ordenAuto = cambio;
  return true;
}
function _folioSetLista(txt){
  const c = _folioCtx; if(!c) return;
  c.listaTxt = txt; c.lista = _folioParseLista(txt); c.ordenAuto = false;
  if(c.lista.length){ c.primer = String(c.lista[0]); _folioAutoOrden(); }
  _folioRender();
}
function _folioTramos(L){
  const t = []; L.forEach(n=>{ const u = t[t.length-1]; if(u && n === u[1] + 1) u[1] = n; else t.push([n, n]); });
  return t.map(x=>x[0]===x[1] ? String(x[0]) : x[0] + '–' + x[1]);
}

function _folioRender() {
  const c = _folioCtx; if(!c) return;
  let ov = document.getElementById('folio-overlay');
  if(!ov) {
    ov = document.createElement('div');
    ov.id = 'folio-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
    document.body.appendChild(ov);
  }
  const rep = _folioReparto();
  const _detFolio = [];
  rep.forEach(r => { const d = _detEspecie(r.especie); if(d) d.forEach(x => { if(!_detFolio.some(y=>y.variedad.toLowerCase()===x.variedad.toLowerCase())) _detFolio.push(x); }); });
  const detAviso = _detFolio.length ? `<div style="font-size:12px;color:#991b1b;background:#FEF2F2;border:1px solid #FCA5A5;border-radius:6px;padding:6px 9px;margin-bottom:12px"><b>Variedad(es) con detección (no muestrear):</b> ${_detFolio.map(x=>_sxEsc(x.variedad)+' ('+_sxEsc(_detAbbr(x.pats[0]))+'+)').join(' · ')}. Si están incluidas en el conteo, quítelas antes de asignar el folio.</div>` : '';
  const filas = rep.map((r, i) => `<tr${r.nFilas?'':' style="opacity:.45"'}>
      <td style="text-align:center;white-space:nowrap">
        <button class="btn btn-gh btn-sm" style="padding:0 6px" onclick="_folioMover(${i},-1)" ${i===0?'disabled':''}>↑</button>
        <button class="btn btn-gh btn-sm" style="padding:0 6px" onclick="_folioMover(${i},1)" ${i===rep.length-1?'disabled':''}>↓</button>
      </td>
      <td style="text-align:center"><em>${_sxEsc(r.especie)}</em></td>
      <td style="text-align:center">${r.nVar}${r.mTxt!==undefined?`<div style="font-size:12px;color:var(--g500);font-family:var(--mono)">${_sxEsc(r.mTxt||'ninguna tomada')}</div>`:''}</td>
      <td style="text-align:center">${r.nFilas || '— (ya tiene folio)'}</td>
      <td style="text-align:center">${(c.lista && c.lista.length) || !r.nFilas ? '<span style="color:var(--g400)">—</span>' : `<input id="folio-sv-desde-${i}" inputmode="numeric" value="${_sxEsc(c.especies[i].desdeMan||'')}" placeholder="${r.cd===null?'':r.cd}" title="Primer correlativo de esta especie si SISVEG se saltó números; vacío = sigue a la anterior" style="font-family:var(--mono);width:90px;text-align:center${r.manual?';border-color:#b45309':''}" oninput="_folioCtx.especies[${i}].desdeMan=this.value;_folioRefrescar()">`}</td>
      <td style="text-align:center;font-family:var(--mono)">${r.cd===null?'—':(r.cd===r.ch?r.cd:(r.cd+' – '+r.ch))}${r.aviso?`<div style="font-family:var(--font);font-size:11.5px;color:var(--err);font-weight:600">${_sxEsc(r.aviso)}</div>`:''}</td>
    </tr>`).join('');
  const L = c.lista && c.lista.length ? c.lista : null;
  const nNec = rep.reduce((s,r)=>s + (r.nFilas ? (r.nVar||0) : 0), 0);
  const avisoLista = L ? (L.length !== nNec ? `<div style="font-size:12px;color:var(--err);margin-top:4px">La lista trae ${L.length} correlativo(s) y las especies a aplicar suman ${nNec} muestra(s).</div>` : '') : '';
  const listo = String(c.folio).trim() && (_sxNum(c.primer)!==null || L) && rep.some(r=>r.nFilas) && !rep.some(r=>r.aviso) && !(L && L.length !== nNec);
  ov.innerHTML = `<div class="win" role="dialog" aria-modal="true" style="max-width:680px">
    <div class="win-h">
      <div><div class="win-t">Folio SISVEG — ${_sxEsc(c.tipo)}</div></div>
      <button type="button" class="win-x" onclick="_folioCerrar()" aria-label="Cerrar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button>
    </div>
    <div class="win-b">
      ${detAviso}
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px">
        <label style="font-size:12px">Folio<br><input id="folio-sv-folio" inputmode="numeric" value="${_sxEsc(c.folio)}" style="font-family:var(--mono);width:130px" oninput="_folioCtx.folio=this.value;_folioRefrescar()"></label>
        <label style="font-size:12px">Primer correlativo<br><input id="folio-sv-primer" inputmode="numeric" value="${_sxEsc(c.primer)}" style="font-family:var(--mono);width:130px" oninput="_folioCtx.primer=this.value;_folioRefrescar()"></label>
        <label style="font-size:12px;align-self:flex-end;display:flex;gap:6px;align-items:center;cursor:pointer">
          <input type="checkbox" ${c.sobrescribir?'checked':''} onchange="_folioCtx.sobrescribir=this.checked;_folioRender()"> Sobrescribir filas que ya tienen folio</label>
      </div>
      <details style="margin-bottom:10px"${c.listaTxt?' open':''}><summary style="cursor:pointer;font-size:12.5px;font-weight:600;color:var(--nv)">Pegar correlativos de las etiquetas SISVEG (si no salieron seguidos)</summary>
        <div style="font-size:12px;color:var(--g600);margin:6px 0">Copie el texto del PDF de etiquetas de SISVEG (o escriba tramos como «99970-99995, 99999-100003») y péguelo aquí. Cada especie toma, en el orden de la tabla, tantos correlativos como muestras.</div>
        <textarea id="folio-sv-lista" rows="3" style="width:100%;font-family:var(--mono);font-size:12px" placeholder="99970-99995, 99999-100003" onchange="_folioSetLista(this.value)">${_sxEsc(c.listaTxt||'')}</textarea>
        ${L ? `<div style="font-size:12px;margin-top:4px">Leídos <b>${L.length}</b> correlativos en ${_folioTramos(L).length} tramo(s): <span style="font-family:var(--mono)">${_sxEsc(_folioTramos(L).join(', '))}</span> <button type="button" class="btn btn-gh btn-sm" style="padding:0 6px" onclick="_folioSetLista('')">Quitar lista</button></div>` : ''}${avisoLista}${c.ordenAuto ? '<div style="font-size:12px;color:#92400E;background:#FFFBEB;border:1px solid #FDE68A;border-radius:6px;padding:5px 8px;margin-top:6px">Se reordenaron las especies para que cada una quede dentro de un solo tramo de SISVEG. Verifique con las etiquetas que el orden sea el mismo en que ingresó las filas; si no, ajústelo con ↑ ↓.</div>' : ''}
      </details>
      ${c.hayTomadas?'<div style="font-size:12px;color:#1e40af;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;padding:5px 8px;margin-bottom:8px">Según <b>Muestras tomadas</b>: cada especie recibe un correlativo por variedad tomada, en orden M (el de las etiquetas). Especies sin muestras tomadas no reciben correlativos.</div>':(c.usaM?'<div style="font-size:12px;color:var(--warn);background:var(--warn-bg);border:1px solid var(--warn-bd);border-radius:6px;padding:5px 8px;margin-bottom:8px">No hay muestras marcadas como tomadas (botón ✓ Muestras tomadas de Etapa IV): se usa el N° de variedades de cada especie, en orden M.</div>':'')}
      <div style="font-size:12px;color:var(--g600);margin-bottom:8px">Ordene las especies igual que en SISVEG. Cada especie recibe un correlativo por variedad y se escribe en todas sus filas (Folio, C.Desde, C.Hasta, N°M.).</div>
      <table class="tbl" style="width:100%"><thead><tr>
        <th style="width:80px;text-align:center">Orden</th><th style="text-align:center">Especie</th>
        <th style="width:80px;text-align:center">${c.hayTomadas?'Muestras':'Variedades'}</th><th style="width:110px;text-align:center">Filas a aplicar</th>
        <th style="width:100px;text-align:center" title="Solo si SISVEG se saltó números antes de esta especie">Desde</th><th style="width:150px;text-align:center">Correlativos</th>
      </tr></thead><tbody id="folio-sv-body">${filas}</tbody></table>
    </div>
    <div class="win-f">
      <button class="btn btn-gh btn-sm" style="margin-right:auto;color:var(--err)" onclick="quitarFolioSISVEG()" title="Borra Folio, C.Desde, C.Hasta y N°M. de todas las filas de este tipo que tengan el folio ingresado">Quitar este folio</button>
      <button class="btn btn-gh btn-sm" onclick="_folioCerrar()">Cancelar</button>
      <button id="folio-sv-aplicar" class="btn btn-nv btn-sm" onclick="aplicarFolioSISVEG()" ${listo?'':'disabled'}>Aplicar</button>
    </div>
  </div>`;
}

// Refresca solo la tabla (sin redibujar los inputs, para no perder el foco).
function _folioRefrescar() {
  const c = _folioCtx; if(!c) return;
  const body = document.getElementById('folio-sv-body');
  const foco = document.activeElement?.id;
  _folioRender();
  const el = foco && document.getElementById(foco);
  if(el) { el.focus(); const n = el.value.length; try{ el.setSelectionRange(n,n); }catch(e){} }
}

function _folioMover(i, d) {
  const e = _folioCtx?.especies; if(!e) return;
  const j = i + d; if(j<0 || j>=e.length) return;
  [e[i], e[j]] = [e[j], e[i]];
  _folioRender();
}
function _folioCerrar() { const ov = document.getElementById('folio-overlay'); if(ov) ov.remove(); _folioCtx = null; }

function aplicarFolioSISVEG() {
  const c = _folioCtx; if(!c) return;
  const folio = String(c.folio).trim();
  if(!folio || (_sxNum(c.primer)===null && !(c.lista && c.lista.length))) { setS('Ingrese Folio y primer correlativo.','warn'); return; }
  const rep = _folioReparto();
  if(rep.some(r=>r.aviso)) { setS('Revise los avisos de correlativos antes de aplicar.','warn'); return; }
  let n = 0;
  let nLimpias = 0;
  rep.forEach(r => {
    if(r.cd===null) return;
    const filasEsp = _folioFilasDe(r.especie);
    if(filasEsp.length && !String(filasEsp[0].compl||'').trim()) nLimpias += _folioLimpiarCompl(r.especie, folio);
    filasEsp.forEach(a => {
      a.folio = folio; a.corr_desde = String(r.cd); a.corr_hasta = String(r.ch);
      a.n_muestras = String(r.ch - r.cd + 1);
      if(a.estado!=='Analizada' && a.estado!=='Sin sintomas') a.estado = 'En analisis';
      n++;
    });
  });
  _anRowsModified = true;
  renderAnTable(c.key, c.tipoIdx, AN_TYPES[c.tipoIdx]?.label||c.key, AN_TYPES[c.tipoIdx]?.tecnica||'');
  markDirty(4);
  _folioCerrar();
  setS(`Folio ${folio} aplicado a ${n} fila(s)` + (nLimpias ? ` · se quitó de ${nLimpias} fila(s) complementaria(s) pendiente(s)` : '') + `. Revise Etapa IV y presione Guardar del registro.`,'warn');
}

// Deshace un folio (p.ej. una prueba o un folio mal ingresado): en las filas
// del tipo con exactamente ese folio limpia Folio, C.Desde, C.Hasta, N°M.,
// Resultado y F. Informe, y deja el Estado en "No Analizada". Además borra de
// CorrelativosSISVEG y ResultadosSISVEG las filas de ese registro+tipo+folio.
async function quitarFolioSISVEG() {
  const c = _folioCtx; if(!c) return;
  const folio = String(c.folio||'').trim();
  if(!folio) { setS('Ingrese en "Folio" el número que desea quitar.','warn'); return; }
  const filas = (anRows[c.key]||[]).filter(a => String(a.folio||'').trim()===folio);
  if(!filas.length) { setS(`No hay filas ${c.tipo} con folio ${folio}.`,'warn'); return; }
  const conRes = filas.filter(a => String(a.resultado||'').trim()).length;
  if(!confirm(`¿Quitar el folio ${folio} de ${filas.length} fila(s) de ${c.tipo}?\n\n` +
    `Se borran Folio, C.Desde, C.Hasta, N°M., Resultado y F. Informe, y el Estado vuelve a "No Analizada".` +
    (conRes ? `\n\nATENCIÓN: ${conRes} fila(s) tienen resultado registrado.` : '') +
    `\n\nTambién se borran la asignación de correlativos y los resultados por variedad de ese folio.`)) return;
  filas.forEach(a => {
    a.folio = ''; a.corr_desde = ''; a.corr_hasta = ''; a.n_muestras = '';
    a.resultado = ''; a.fecha_inf = ''; a.estado = 'No Analizada';
  });
  _anRowsModified = true;
  const tipoIdx = c.tipoIdx, key = c.key, tipo = c.tipo;
  renderAnTable(key, tipoIdx, AN_TYPES[tipoIdx]?.label||key, AN_TYPES[tipoIdx]?.tecnica||'');
  markDirty(4);
  _folioCerrar();
  // Limpieza de las pestañas SISVEG (no bloquea: Etapa IV ya quedó limpia).
  let msgSisveg = '';
  try {
    await ensureToken();
    const id = _sisvegIdRegistro();
    const filtro = o => _sisvegFilaEsDelRegistro(o, id) && String(o['Tipo Análisis']||'')===tipo && String(o['Folio']||'').trim()===folio;
    const pa = (await _sisvegLeer(SHEET_SISVEG, SISVEG_HEADERS)).filter(filtro);
    await _sisvegReemplazar(SHEET_SISVEG, SISVEG_HEADERS, pa, []);
    const pr = (await _sisvegLeer(SHEET_SISVEG_RES, SISVEG_RES_HEADERS)).filter(filtro);
    await _sisvegReemplazar(SHEET_SISVEG_RES, SISVEG_RES_HEADERS, pr, []);
    if(pa.length || pr.length) msgSisveg = ` Se borraron ${pa.length} correlativo(s) y ${pr.length} resultado(s) SISVEG.`;
  } catch(e) {
    console.error('quitarFolioSISVEG (pestañas SISVEG):', e);
    msgSisveg = ' No se pudieron borrar las filas de CorrelativosSISVEG/ResultadosSISVEG: '+e.message;
  }
  setS(`Folio ${folio} quitado de ${filas.length} fila(s).${msgSisveg} Presione Guardar del registro.`,'warn');
}

// ════════════════════════════════════════════════════════════════════════════
// ANEXO A LA ORDEN DE ANÁLISIS (OA) — una fila por correlativo, una columna por
// patógeno del folio, ✓ en los que corresponden a la especie de esa muestra.
// Total de ✓ = N° de análisis del folio (debe cuadrar con Cobro Etapa V).
// ════════════════════════════════════════════════════════════════════════════
function imprimirAnexoOA() {
  const c = _sisvegCtx; if(!c) return;
  const idTxt = c.id.res ? `Res. N° ${_sxEsc(c.id.res)}${c.id.anio?' / '+_sxEsc(c.id.anio):''}` : `Solicitud N° ${_sxEsc(c.id.sol)}`;
  const hoy = new Date(); const fecha = ('0'+hoy.getDate()).slice(-2)+'-'+('0'+(hoy.getMonth()+1)).slice(-2)+'-'+hoy.getFullYear();
  const gv = _sisvegGruposVista(c);
  if(!gv.length) { setS('No hay correlativos para imprimir en la vista elegida.','warn'); return; }
  const folios = [...new Set(gv.map(g=>g.folio))];
  const FIRMA = `<div class="firma"><div>Firma Responsable</div></div>`;
  const cubTxt = _sxCubTxt(c);
  // Para que quepa en una hoja: vertical si hay pocas plagas (caben más filas), y filas compactas
  // cuando son muchas. El script _sxFitScript termina de ajustar la escala.
  const nPats = Math.max(1, ...folios.map(f=>{ const v = []; gv.filter(g=>g.folio===f).forEach(g=>g.patogenos.forEach(p=>{ if(!v.some(x=>_sxNormPat(x)===_sxNormPat(p))) v.push(p); })); return v.length; }));
  const nFilas = gv.reduce((a,g)=>a+g.corrs.length, 0) + folios.length * 4;
  const vertical = nPats <= 8;
  const denso = nFilas > (vertical ? 26 : 18);
  // lab = true: ejemplar para el laboratorio (sin Res., importador ni especie).
  const _secciones = (lab) => folios.map((folio, fi) => {
    const esUltima = fi === folios.length - 1;
    const gs = gv.filter(g=>g.folio===folio);
    const pats = [];
    gs.forEach(g => g.patogenos.forEach(p => { if(!pats.some(x=>_sxNormPat(x)===_sxNormPat(p))) pats.push(p); }));
    const filas = [];
    gs.forEach(g => g.corrs.forEach((corr, ci) => { const va = g.asig[ci]||''; const m = va && g.mDe ? (g.mDe[va.toLowerCase()]||0) : 0;
      filas.push({corr, m, esp:g.especie, vari:va||'(sin asignar)', pats:g.patogenos}); }));
    filas.sort((a,b)=>a.corr-b.corr);
    let total = 0;
    const totCol = pats.map(()=>0);
    const trs = filas.map(f => {
      const tds = pats.map((p, pi) => {
        const si = f.pats.some(x=>_sxNormPat(x)===_sxNormPat(p));
        if(si) { total++; totCol[pi]++; }
        return `<td class="ck">${si?'✓':''}</td>`;
      }).join('');
      // Laboratorio: N° M, folio, correlativo y plagas (sin especie ni variedad). Copia ECA: completa.
      return lab
        ? `<tr><td class="num"><b>${f.m?_mFmt(f.m):'—'}</b></td><td class="num">${_sxEsc(folio)}</td><td class="num">${f.corr}</td>${tds}</tr>`
        : `<tr><td class="num"><b>${f.m?_mFmt(f.m):'—'}</b></td><td class="num">${_sxEsc(folio)}</td><td class="num">${f.corr}</td><td><em>${_sxEsc(f.esp)}</em></td><td>${_sxEsc(f.vari)}</td>${tds}</tr>`;
    });
    // Conteo por patógeno: fila final normal (no <tfoot>, que se repite en cada hoja).
    const trTot = `<tr class="trtot"><td colspan="${lab ? 3 : 5}"><b>Análisis por patógeno</b></td>${totCol.map(t=>`<td class="ck"><b>${t}</b></td>`).join('')}</tr>`;
    const cols = lab
      ? `<colgroup><col style="width:18mm"><col style="width:24mm"><col style="width:24mm">${pats.map(()=>'<col>').join('')}</colgroup>`
      : `<colgroup><col style="width:16mm"><col style="width:20mm"><col style="width:22mm"><col style="width:16%"><col style="width:16%">${pats.map(()=>'<col>').join('')}</colgroup>`;
    const thead = lab
      ? `<thead><tr><th>N° M</th><th>Folio</th><th>Correlativo</th>${pats.map(p=>`<th class="pat">${_sxEsc(p)}</th>`).join('')}</tr></thead>`
      : `<thead><tr><th>N° M</th><th>Folio</th><th>Correlativo</th><th>Especie</th><th>Variedad</th>${pats.map(p=>`<th class="pat">${_sxEsc(p)}</th>`).join('')}</tr></thead>`;
    const meta = `<div class="meta"><span><b>Folio SISVEG:</b> <span class="num">${_sxEsc(folio)}</span></span><span><b>Muestras:</b> ${filas.length}</span>${gs.every(g=>g.compl) ? '<span><b>Muestreo complementario</b></span>' : ''}</div>`;
    const totTxt = `<div class="tot">Total análisis (folio ${_sxEsc(folio)}): <b>${total}</b></div>`;
    if(!esUltima) return `<div class="sec">${meta}<table>${cols}${thead}<tbody>${trs.join('')}${trTot}</tbody></table>${totTxt}</div>`;
    // Última sección: las 3 últimas filas + conteo + total + firma van juntas,
    // para que la firma nunca quede sola en una hoja.
    const corte = Math.max(0, trs.length - 3);
    const cabeza = corte ? `<table>${cols}${thead}<tbody>${trs.slice(0, corte).join('')}</tbody></table>` : '';
    const cola = `<table class="${corte?'cont':''}">${cols}${corte?'':thead}<tbody>${trs.slice(corte).join('')}${trTot}</tbody></table>`;
    return `<div class="sec">${meta}${cabeza}<div class="cierre">${cola}${totTxt}${FIRMA}</div></div>`;
  }).join('');
  const _cab = (lab) => lab
    ? `<div class="hd"><div><h1>Anexo a Orden de Análisis — ${_sxEsc(c.tipo)}</h1>
        <div class="s">Servicio Agrícola y Ganadero · Estación de Cuarentena Agrícola (ECA)</div></div>
        <div class="s" style="text-align:right">Fecha: ${fecha}</div></div>
      <div class="s" style="margin-bottom:6px">Patógenos a analizar por muestra (✓). Cada muestra se identifica por folio, correlativo y N° M.</div>`
    : `${_SX_BANDA_ECA}<div class="hd"><div><h1>Anexo a Orden de Análisis — ${_sxEsc(c.tipo)} · copia ECA</h1>
        <div class="s">Estación de Cuarentena Agrícola (ECA)</div></div>
        <div class="s" style="text-align:right">${idTxt}<br>${_sxEsc(c.id.imp||'')}${cubTxt ? '<br>Cub. ' + _sxEsc(cubTxt) : ''}<br>Fecha: ${fecha}</div></div>
      <div class="s" style="margin-bottom:6px">Correspondencia completa del envío. Esta hoja queda en el expediente.</div>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Anexo OA ${_sxEsc(c.tipo)} ${idTxt}</title><style>
    @page{size:letter ${vertical ? 'portrait' : 'landscape'};margin:12mm}
    body{font-family:Arial,Helvetica,sans-serif;color:#0F172A;margin:0;font-size:10pt}
    .hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #006cb8;padding-bottom:6px;margin-bottom:10px}
    .hd h1{font-size:14pt;margin:0;color:#006cb8} .hd .s{font-size:9pt;color:#334;line-height:1.4}
    .meta{display:flex;gap:28px;margin:8px 0 4px} .num{font-family:'Courier New',monospace}
    table{border-collapse:collapse;width:100%;table-layout:fixed} th,td{border:1px solid #777;padding:4px 6px;text-align:center;vertical-align:middle;overflow-wrap:anywhere}
    th{background:#e8eef5;font-size:8.5pt;white-space:nowrap} th.pat{font-size:8pt;white-space:normal;overflow-wrap:normal;word-break:normal}
    td.ck{text-align:center;font-weight:bold;font-size:11pt} td.num{text-align:center;white-space:nowrap}
    tr{break-inside:avoid;page-break-inside:avoid} thead{display:table-header-group}
    tr.trtot td{background:#f3f5f8}
    table.cont{margin-top:-1px}
    .tot{text-align:right;margin-top:6px;font-size:10.5pt}
    .sec{margin-bottom:18px}
    .cierre{break-inside:avoid;page-break-inside:avoid}
    .firma{margin-top:40px;display:flex;justify-content:flex-end}
    .firma div{border-top:1px solid #000;width:260px;text-align:center;padding-top:4px;font-size:9pt}
    .pie{margin-top:14px;font-size:8pt;color:#667}
    ${_SX_CSS_COPIA}
    ${denso ? '.parte th,.parte td{padding:1.5px 4px;font-size:9pt} .parte td.ck{font-size:9.5pt} .parte .sec{margin-bottom:6px} .parte .firma{margin-top:18px} .parte .meta{margin:4px 0 2px} .parte .tot{margin-top:2px}' : ''}
  </style></head><body>
    <div class="parte">${_cab(true)}${_secciones(true)}</div>
    <div class="copia-eca parte">${_cab(false)}${_secciones(false)}</div>
    ${_sxFitScript(vertical ? 190 : 255, vertical ? 255 : 190, 0.7)}
  </body></html>`;
  const w = window.open('', '_blank');
  if(!w) { setS('El navegador bloqueó la ventana emergente. Habilite pop-ups para este sitio.','warn'); return; }
  w.document.write(html); w.document.close();
  setTimeout(()=>{ try{ w.print(); }catch(e){} }, 400);
}

// Documentos que van al laboratorio (09-11-2026): sin importador, sin N° de resolución y
// sin especie. La copia que queda en la ECA sí los lleva y va marcada aparte.
function _sxCubTxt(c) {
  const filas = (gsData||[]).filter(r => c.id.res ? String(r['Res.']||'').trim() === String(c.id.res) : (!String(r['Res.']||'').trim() && String(r['Solicitud']||'').trim() === String(c.id.sol)));
  return typeof _cubiculosDeFilas === 'function' ? _cubiculosDeFilas(filas).join(' / ') : '';
}
// Ajusta cada bloque .parte a una sola hoja reduciendo la escala, sin bajar de minZ (legible).
// wmm × hmm = área útil de la hoja. Si aun así no cabe, se imprime en más de una hoja.
function _sxFitScript(wmm, hmm, minZ) {
  return '<scr' + 'ipt>(function(){function fit(){var p=document.createElement("div");p.style.cssText="position:absolute;visibility:hidden;width:' + wmm + 'mm;height:' + hmm + 'mm";document.body.appendChild(p);var W=p.offsetWidth,H=p.offsetHeight*0.98;p.remove();' +
    'document.querySelectorAll(".parte").forEach(function(el){el.style.zoom="";el.style.width=W+"px";var h=el.scrollHeight;if(h>H){var z=Math.max(' + minZ + ',H/h);el.style.zoom=z;el.style.width=(W/z)+"px";}});}' +
    'fit();window.addEventListener("beforeprint",fit);})();</scr' + 'ipt>';
}
const _SX_BANDA_ECA = '<div class="banda-eca">COPIA ECA · CONTROL INTERNO · NO ENVIAR AL LABORATORIO</div>';
const _SX_CSS_COPIA = '.copia-eca{page-break-before:always;break-before:page}' +
  '.banda-eca{background:#0F172A;color:#fff;font-weight:bold;font-size:10pt;letter-spacing:.06em;text-align:center;padding:4px 0;margin-bottom:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
  '.lab-tag{display:inline-block;border:1px solid #006cb8;color:#006cb8;font-size:8.5pt;font-weight:bold;padding:1px 6px;border-radius:3px}';

// Hoja carta con etiquetas para recortar (2 columnas), una por correlativo.
// Solo la primera lleva la Res. y el cubículo (para ordenar las bolsas); ninguna lleva la especie.
function imprimirEtiquetasSISVEG() {
  const c = _sisvegCtx; if(!c) return;
  const idTxt = c.id.res ? `Res. N° ${_sxEsc(c.id.res)}${c.id.anio?' / '+_sxEsc(c.id.anio):''}` : `Solicitud N° ${_sxEsc(c.id.sol)}`;
  const etiquetas = [], cubTxt = _sxCubTxt(c);
  const gv = _sisvegGruposVista(c);
  if(!gv.length) { setS('No hay correlativos para imprimir en la vista elegida.','warn'); return; }
  gv.forEach(g => g.corrs.forEach((corr, ci) => {
    const primera = !etiquetas.length;
    etiquetas.push(`<div class="et${primera ? ' et1' : ''}">
      <div class="top"><span>SAG · ECA · ${_sxEsc(c.tipo)}${g.compl ? ' · compl.' : ''}</span>${primera ? `<span>${idTxt}${cubTxt ? ' · Cub. ' + _sxEsc(cubTxt) : ''}</span>` : ''}</div>
      <div class="var">${_sxEsc(g.asig[ci] || '(sin asignar)')}</div>
      <div class="nums"><div><small>Folio</small><b>${_sxEsc(g.folio)}</b></div><div><small>Correlativo</small><b>${corr}</b></div></div>
      ${g.patogenos && g.patogenos.length ? `<div class="pats"><b>Analizar:</b> ${g.patogenos.map(_sxEsc).join(' · ')}</div>` : ''}
    </div>`);
  }));
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Etiquetas SISVEG ${_sxEsc(c.tipo)}</title><style>
    @page{size:letter;margin:10mm}
    *{box-sizing:border-box} body{font-family:Arial,Helvetica,sans-serif;margin:0;color:#0F172A}
    .grid{display:grid;grid-template-columns:1fr 1fr}
    .et{border:1.5px dashed #555;padding:8px 10px;min-height:46mm;gap:3px;display:flex;flex-direction:column;justify-content:space-between;page-break-inside:avoid;break-inside:avoid}
    .top{display:flex;justify-content:space-between;font-size:9.5pt;font-weight:bold;border-bottom:1px solid #999;padding-bottom:2px}
    .imp{font-size:8.5pt;color:#333;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .var{font-size:15pt;font-weight:bold;text-align:center;line-height:1.1}
    .nums{display:flex;justify-content:space-around;text-align:center;align-items:flex-end}
    .nums small{display:block;font-size:8pt;color:#555;text-transform:uppercase;letter-spacing:.04em}
    .nums b{font-family:'Courier New',monospace;font-size:24pt;line-height:1}
    .et1 .top{border-bottom:2px solid #0F172A}
    .pats{font-size:7.5pt;line-height:1.25;border-top:1px dotted #999;padding-top:3px}
    .hint{font-size:9pt;color:#666;margin:0 0 6px} @media print{.hint{display:none}}
  </style></head><body>
    <p class="hint">Etiquetas SISVEG — ${_sxEsc(c.tipo)} · ${idTxt} · ${etiquetas.length} muestra(s). Recortar por la línea punteada.</p>
    <div class="grid">${etiquetas.join('')}</div>
  </body></html>`;
  const w = window.open('', '_blank');
  if(!w) { setS('El navegador bloqueó la ventana emergente. Habilite pop-ups para este sitio.','warn'); return; }
  w.document.write(html); w.document.close();
  setTimeout(()=>{ try{ w.print(); }catch(e){} }, 400);
}

function makeAnRow(key,i,r,tecnica) {
  const tr=document.createElement('tr');
  const est=r.estado||'Pendiente';
  const estColorMap = {'Pendiente':['var(--err-bg)','var(--err)'],'No Analizada':['var(--err-bg)','var(--err)'],'En analisis':['var(--warn-bg)','var(--warn)'],'Analizada':['var(--ok-bg)','#14532d'],'Sin sintomas':['#eff6ff','#1e40af']};
  const [estBg, estColor] = estColorMap[est]||['var(--g50)','var(--g600)'];
  const esps=getEspecies().map(e=>e.especie).filter(Boolean);
  // Also include r.especie if not already in list
  const espNombreDisplay = r.especie||'';
  const estOpts=['Analizada','En analisis','No Analizada','Sin sintomas'].map(e=>`<option${e===(est==='Pendiente'?'No Analizada':est)?' selected':''}>${e}</option>`).join('');
  // resultado: — when no folio/corr; keep if explicitly set by user
  const hasCorr   = !!(r.corr_desde||r.corr_hasta||r.folio);
  const badVals   = ['','undefined','null','-'];
  // '—' is valid display value, not a bad value
  const _res = (r.resultado||'').toString().trim();
  // Only strip if no folio/corr (unanalyzed row); if folio present, preserve any explicit result
  const resDefVal = (badVals.includes(_res) || _res==='—') ? '' : _res;

  const resOpts=[
    {v:'',    t:'—'},
    {v:'N/A',      t:'N/A'},
    {v:'Negativo', t:'Negativo'},
    {v:'No Apta',  t:'No Apta'},
    {v:'Positivo', t:'Positivo'},
    {v:'Reservado',t:'Reservado'},
  ].map(o=>`<option value="${escA(o.v)}"${(resDefVal===o.v||(resDefVal==='—'&&o.v==='')||(resDefVal===''&&o.v===''))?'selected':''}>${o.t}</option>`).join('');
  // Root-only warning style
  // Compute esRaiz from stored flag OR from via field
  const normVia = s => (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  let viaStr = r.via||'';
  // If no via stored, look it up in PLAGAS_LOOKUP scoped to this row's especie
  // (and its genus as fallback) — NEVER scan other host species, since the same
  // patógeno name can have a different vía (con/sin raíz) depending on el huésped.
  if(!viaStr && r.patogeno && typeof PLAGAS_LOOKUP!=='undefined' && r.especie) {
    const espKeyLookup = typeof resolveEspecieCanonica==='function' ? resolveEspecieCanonica(r.especie) : r.especie;
    const genusKeyLookup = r.especie.split(' ')[0] + ' spp.';
    const candidatos = [
      ...(Object.values(PLAGAS_LOOKUP[espKeyLookup] || {})).flat(),
      ...(Object.values(PLAGAS_LOOKUP[genusKeyLookup] || {})).flat()
    ];
    const match = candidatos.find(p=>p.plaga===r.patogeno);
    if(match){ viaStr=match.via||''; }
  }
  // R indicator: plaga is for root material only AND current material has no roots
  // If already flagged in row data, use that directly (set by autoCargarAnalisis)
  let esRaizComputed = r.esRaiz || false;
  if(!esRaizComputed && viaStr) {
    const normV = normVia(viaStr);
    const isRootOnlyVia = normV && (
      (normV === 'plantas') ||
      (normV.includes('plantas') && !normV.includes('ramilla') && !normV.includes('estaca') && !normV.includes('sin raiz'))
    );
    // Get tipo from current especie table
    const tipoMaterial = (function(){
      const esps = typeof getEspecies==='function' ? getEspecies() : [];
      const match = esps.find(e=>e.especie===(r.especie||''));
      return (match?.tipo||v('f1-tipo-mat')||'').toLowerCase();
    })();
    const matSinRaiz = !tipoMaterial.includes('raiz') && !tipoMaterial.includes('raíz');
    esRaizComputed = isRootOnlyVia && matSinRaiz;
  }
  const isRootObs = esRaizComputed;
  const rowStyle  = r.compl ? 'background:rgba(240,165,0,.08)' : (isRootObs ? 'background:rgba(251,191,36,.06)' : '');
  // Build plaga options for this especie and analysis type
  // For Entomologico, always default patogeno to Insectos/Ácaros
  const defaultPat = (key==='E' && !(r.patogeno||'').trim()) ? 'Insectos/Ácaros' : (r.patogeno||'');
  const plagaOpts = buildPlagaOpts(espNombreDisplay, key, defaultPat);
  const _sinPat = (typeof sinonimiaPlaga==='function') ? sinonimiaPlaga(defaultPat) : '';
  const _detEsp = (typeof _detEspecie==='function') ? _detEspecie(espNombreDisplay) : null;
  const esExtra = r.esExtra || false;
  // Badge horizontal offset: if both R and extra, stack them; otherwise single
  const leftPad = (esRaizComputed && esExtra) ? '54px' : (esRaizComputed || esExtra) ? '30px' : '6px';
  tr.setAttribute('style', rowStyle);
  tr.innerHTML=`
    <td style="text-align:center">
      <input id="ae-esp-${key}-${i}" value="${esc(espNombreDisplay)}" list="esp-dl"
        placeholder="Especie..." style="font-style:italic;text-align:center;width:100%"
        oninput="onAnEspChange(${jsq(key)},${i},this.value)">
      ${(r.compl || r.var_an) ? `<div style="margin-top:3px">${_vchipHtml(r.var_an, !!r.compl)}</div>` : ''}
      ${_detEsp ? `<div style="font-size:10px;color:#b91c1c;font-weight:600;margin-top:2px;cursor:help" title="Variedad(es) con detección (no muestrear): ${esc(_detEsp.map(d=>d.variedad+' ('+d.pats.join(', ')+')').join(' · '))}">● detección</div>` : ''}
    </td>
    <td style="text-align:center;position:relative">
      ${esRaizComputed?`<span id="ae-rbadge-${key}-${i}" title="Plaga para material con raices" style="position:absolute;left:3px;top:50%;transform:translateY(-50%);font-size:11px;font-weight:700;color:var(--warn);background:var(--warn-bg);border:1px solid var(--warn-bd);border-radius:6px;padding:1px 3px;line-height:1;z-index:1;cursor:help">R</span>`:`<span id="ae-rbadge-${key}-${i}" style="display:none"></span>`}
      ${esExtra?`<span id="ae-xbadge-${key}-${i}" title="Plaga obligatoria extra (no listada para esta zona)" style="position:absolute;left:${esRaizComputed?'24px':'3px'};top:50%;transform:translateY(-50%);font-size:11px;font-weight:700;color:#fff;background:var(--err);border:1px solid var(--err);border-radius:6px;padding:1px 4px;line-height:1;z-index:1;cursor:help">extra</span>`:`<span id="ae-xbadge-${key}-${i}" style="display:none"></span>`}
      <select id="ae-pat-${key}-${i}"
        style="text-align:center;width:100%;padding-left:${leftPad};font-size:12px"
        onchange="onAnPatChange(${jsq(key)},${i},this.value)"
        title="Seleccionar patógeno/plaga para la especie indicada">${plagaOpts}</select>
      <div id="ae-sin-${key}-${i}" style="font-size:10.5px;color:var(--g500,#64748B);font-style:italic;line-height:1.2;margin-top:2px;text-align:center">${_sinPat?esc(_sinPat):''}</div>
    </td>
    <td style="text-align:center"><input type="date" id="ae-ccaa-est-${key}-${i}" value="${escA(r.ccaa_est||'')}" style="text-align:center" >  </td>
    <td style="text-align:center"><input type="date" id="ae-ccaa-real-${key}-${i}" value="${escA(r.ccaa_real||'')}" style="text-align:center" >  </td>
    <td style="text-align:center;position:relative">${r.fem_orig&&!r.tdm?`<span title="Muestreo postergado${r.post_n>1?' '+r.post_n+' veces':''} · FEM original: ${_sxEsc(String(r.fem_orig).split('-').reverse().join('-'))}${r.post_motivo?' · '+_sxEsc(r.post_motivo):''}" style="position:absolute;left:3px;top:50%;transform:translateY(-50%);font-size:11px;font-weight:700;color:var(--warn);background:var(--warn-bg);border:1px solid var(--warn-bd);border-radius:6px;padding:1px 3px;line-height:1;z-index:1;cursor:help">P</span>`:''}<input type="date" id="ae-tdm-est-${key}-${i}" value="${escA(r.tdm_est||'')}" style="text-align:center" onchange="_femHabilInput(this,${jsq(key)},${i})" >  </td>
    <td style="text-align:center"><input type="date" id="ae-tdm-${key}-${i}" value="${escA(r.tdm||'')}" style="text-align:center" ${i===0?`onblur="autoAjustarFemSiguientes(${jsq(key)},this.value)"`:''}>  </td>
    <td style="text-align:center"><input type="text" inputmode="numeric" id="ae-folio-${key}-${i}" value="${escA(r.folio||'')}" style="font-family:var(--mono);text-align:center;min-width:36px;width:auto" oninput="autoEstadoFolio(${jsq(key)},${i});autoFitInput(this);"  ></td>
    <td style="text-align:center"><input type="text" inputmode="numeric" id="ae-cd-${key}-${i}" value="${escA(r.corr_desde||'')}" style="font-family:var(--mono);text-align:center;min-width:36px;width:auto" oninput="autoFillCorrHasta(${jsq(key)},${i});calcNM(${jsq(key)},${i});autoFitInput(this);"  ></td>
    <td style="text-align:center"><input type="text" inputmode="numeric" id="ae-ch-${key}-${i}" value="${escA(r.corr_hasta||'')}" style="font-family:var(--mono);text-align:center;min-width:36px;width:auto" oninput="calcNM(${jsq(key)},${i});autoFitInput(this);"  ></td>
    <td style="text-align:center"><input type="number" id="ae-nm-${key}-${i}" value="${escA(r.n_muestras||'')}" style="font-family:var(--mono);background:var(--gold-bg);font-weight:700;text-align:center" readonly></td>
    <td style="text-align:center"><input type="date" id="ae-env-${key}-${i}" value="${escA(r.envio||'')}" style="text-align:center" title="Fecha de envío de la muestra al laboratorio" >  </td>
    <td style="text-align:center"><select id="ae-est-${key}-${i}" style="font-weight:600;padding:4px;border-radius:6px;background:${estBg};color:${estColor}"
  onchange="updateEstadoColor(this)">${estOpts}</select></td>
    <td style="text-align:center;min-width:80px">
      <select id="ae-res-${key}-${i}"
        onchange="onAnResChange(${jsq(key)},${i},this)"
        style="min-width:75px;font-weight:600;padding:3px 4px;border-radius:6px;
          ${resDefVal==='Positivo'?'background:var(--err-bg);color:var(--err)':
            resDefVal==='Negativo'?'background:var(--ok-bg);color:var(--ok)':
            resDefVal==='Reservado'?'background:var(--warn-bg);color:var(--warn)':
            resDefVal==='N/A'?'background:#eff6ff;color:#1e40af':
            'color:var(--g400)'}"
      >${resOpts}</select>
    </td>
    <td style="text-align:center"><input type="date" id="ae-finf-${key}-${i}" value="${escA(r.fecha_inf||'')}" style="text-align:center"></td>
    <td style="min-width:60px"><input id="ae-obs-${key}-${i}" value="${esc(r.obs||'')}" placeholder="Obs..."
      style="width:100%;${isRootObs?'color:var(--warn);font-size:12px':''}"></td>
    <td style="text-align:center;padding:5px 6px">
      <label style="cursor:pointer;display:flex;align-items:center;justify-content:center"
        onclick="toggleAnChk(this.querySelector('.an-chk-icon'))">
        <input type="checkbox" class="an-row-chk" data-key="${key}" data-idx="${i}" style="display:none">
        <span class="an-chk-icon" style="
          display:inline-flex;align-items:center;justify-content:center;
          width:15px;height:15px;border:1.5px solid var(--g300,#b0b8c4);
          border-radius:6px;background:#fff;transition:all .15s;
          font-size:12px;font-family:var(--serif);font-weight:600;color:transparent">✓</span>
      </label>
    </td>`;
  return tr;
}

function toggleAllAnChks(key) {
  const inputs = [...document.querySelectorAll('.an-row-chk[data-key="' + key + '"]')];
  const allChecked = inputs.every(inp => inp.checked);
  const newState = !allChecked;
  inputs.forEach(inp => {
    inp.checked = newState;
    const span = inp.closest('label')?.querySelector('.an-chk-icon');
    if (span) {
      span.style.color = newState ? 'var(--inkv)' : 'transparent';
      span.style.background = newState ? 'var(--gold-bg)' : '#fff';
    }
  });
  const hdrIcon = document.getElementById('an-all-icon-' + key);
  if (hdrIcon) {
    hdrIcon.style.color = newState ? '#fff' : 'transparent';
    hdrIcon.style.background = newState ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.15)';
  }
}

function toggleAnChk(span) {
  if(!span) return;
  const input = span.closest('label')?.querySelector('input[type=checkbox]');
  if(!input) return;
  input.checked = !input.checked;
  if(input.checked) {
    span.style.color      = 'var(--ok)';
    span.style.borderColor= 'var(--ok)';
    span.style.background = 'var(--ok-bg)';
  } else {
    span.style.color      = 'transparent';
    span.style.borderColor= 'var(--g300,#b0b8c4)';
    span.style.background = '#fff';
  }
  const tr = span.closest('tr');
  if(tr) tr.style.background = input.checked ? 'rgba(22,163,74,.06)' : '';
}

function toggleAllAnChecks(key) {
  const chks = document.querySelectorAll(`.an-row-chk[data-key="${key}"]`);
  const allChecked = [...chks].every(c=>c.checked);
  chks.forEach(c => {
    c.checked = !allChecked;
    const span = c.closest('label')?.querySelector('.an-chk-icon');
    if(span) {
      span.style.color       = !allChecked ? 'var(--ok)'              : 'transparent';
      span.style.borderColor = !allChecked ? 'var(--ok)'              : 'var(--g300,#b0b8c4)';
      span.style.background  = !allChecked ? 'var(--ok-bg)'           : '#fff';
    }
    const tr = c.closest('tr');
    if(tr) tr.style.background = !allChecked ? 'rgba(22,163,74,.06)' : '';
  });
}

// ── COPIAR/PEGAR FILAS DE ANÁLISIS ENTRE REGISTROS ──
// Permite copiar filas con datos ya ingresados (folio, correlativos, fechas) y
// pegarlas en otro registro distinto, evitando reingresar todo manualmente.
function copiarAnSeleccionadas(key) {
  syncAnFromDOM(key);
  const chks = [...document.querySelectorAll(`.an-row-chk[data-key="${key}"]`)];
  const selectedIdx = chks.filter(c=>c.checked).map(c=>parseInt(c.dataset.idx));
  if(!selectedIdx.length){ setS('Seleccione al menos una fila para copiar.','warn'); return; }
  const filas = selectedIdx.map(i => ({...anRows[key][i], _tipoAn: key}));
  localStorage.setItem('eca_an_clipboard', JSON.stringify(filas));
  setS(`${filas.length} fila(s) copiada(s). Vaya al registro destino y presione "Pegar".`, 'ok');
}

function pegarAnGuardadas(key) {
  const raw = localStorage.getItem('eca_an_clipboard');
  if(!raw) { setS('No hay filas copiadas. Use "Copiar selec." primero en el registro de origen.','warn'); return; }
  let filas;
  try { filas = JSON.parse(raw); } catch(e) { setS('Error leyendo filas copiadas.','err'); return; }
  if(!filas.length) { setS('No hay filas copiadas.','warn'); return; }
  // Only paste rows whose original tipo_an matches the current tab (key) — avoids mixing types
  const filasDelTipo = filas.filter(f => f._tipoAn === key);
  if(!filasDelTipo.length) {
    setS(`Las filas copiadas son de otro tipo de análisis (no ${key}). Cambie al tab correcto y reintente.`,'warn');
    return;
  }
  syncAnFromDOM(key);
  _anRowsModified = true;
  if(!anRows[key]) anRows[key] = [];
  filasDelTipo.forEach(f => {
    const { _tipoAn, ...rowData } = f;
    anRows[key].push({...rowData});
  });
  const idx = Object.entries(AN_TYPES).find(([,v])=>v.key===key)?.[0]||0;
  renderAnTable(key, idx, AN_TYPES[idx]?.label||key, AN_TYPES[idx]?.tecnica||'');
  setS(`${filasDelTipo.length} fila(s) pegada(s). Revise especie/variedad antes de guardar.`, 'ok');
}

function delAnSelected(key) {
  syncAnFromDOM(key);
  const chks = [...document.querySelectorAll(`.an-row-chk[data-key="${key}"]`)];
  const toDelete = new Set(chks.filter(c=>c.checked).map(c=>parseInt(c.dataset.idx)));
  if(!toDelete.size){ setS('Seleccione al menos una fila para eliminar.','warn'); return; }
  _anRowsModified = true;
  anRows[key] = anRows[key].filter((_,i)=>!toDelete.has(i));
  const idx = Object.entries(AN_TYPES).find(([,v])=>v.key===key)?.[0]||0;
  renderAnTable(key, idx, AN_TYPES[idx]?.label||key, AN_TYPES[idx]?.tecnica||'');
  setS(`${toDelete.size} fila(s) eliminada(s).`,'ok');
}

function makeAnResizable(tableId) {
  const table = document.getElementById(tableId); if(!table) return;
  table.querySelectorAll('thead th').forEach(th => {
    if(th._ri) return; th._ri=true;
    const h=document.createElement('div');
    h.style.cssText='position:absolute;right:0;top:0;height:100%;width:4px;cursor:col-resize;background:rgba(0,108,184,.2);z-index:5';
    th.style.position='relative'; th.appendChild(h);
    let sx,sw;
    h.addEventListener('mousedown',e=>{
      sx=e.pageX; sw=th.offsetWidth;
      document.body.style.cursor='col-resize'; document.body.style.userSelect='none';
      const mv=e2=>th.style.width=Math.max(40,sw+e2.pageX-sx)+'px';
      const up=()=>{document.body.style.cursor='';document.body.style.userSelect='';document.removeEventListener('mousemove',mv);document.removeEventListener('mouseup',up);};
      document.addEventListener('mousemove',mv); document.addEventListener('mouseup',up);
      e.preventDefault(); e.stopPropagation();
    });
  });
}

function addAnRow(key) {
  syncAnFromDOM(key);
  _anRowsModified = true;
  // Default patogeno for Entomologico rows
  const defaults = key==='E' ? {patogeno:'Insectos/Ácaros', tecnica:'Taxonomía'} : {};
  anRows[key].push(defaults);
  const idx=Object.entries(AN_TYPES).find(([,v])=>v.key===key)?.[0]||0;
  renderAnTable(key,idx,AN_TYPES[idx]?.label||key,AN_TYPES[idx]?.tecnica||'');
}


// ── HELPER: get ordered plaga list for a given especie from PLAGAS_LOOKUP ──
// Returns [{plaga, tipo, via}, ...] deduped by plaga name, filtered to the analysis type key
// ── HELPER: get ordered plaga list for a given especie from PLAGAS_LOOKUP ──
// Returns [{plaga, tipo, via}, ...] deduped across ALL zones, filtered to the analysis type key
function getPlagasForEspecie(espNombre, anKey) {
  if(typeof PLAGAS_LOOKUP==='undefined' || !espNombre) return [];

  // Detectar híbrido "Género especie x Género especie" — expandir en progenitores
  const mHib = espNombre.trim().match(/^(.+?)\s+[xX]\s+(.+)$/);
  if(mHib) {
    const p1 = mHib[1].trim();
    let   p2 = mHib[2].trim();
    if(!p2.includes(' ')) p2 = p1.split(' ')[0] + ' ' + p2;
    const seen = new Set();
    const result = [];
    [p1, p2].forEach(prog => {
      getPlagasForEspecie(prog, anKey).forEach(p => {
        if(!seen.has(p.plaga)) { seen.add(p.plaga); result.push(p); }
      });
    });
    return result.sort((a,b) => a.plaga.localeCompare(b.plaga, 'es'));
  }

  espNombre = resolveEspecieCanonica(espNombre.trim());

  const genus = espNombre.split(' ')[0] + ' spp.';
  let allZoneData = [];

  if(espNombre.trim().endsWith('spp.') || espNombre.trim().endsWith('spp')) {
    // "Prunus spp." — aggregate plagas from ALL entries with the same genus
    const genusPrefix = espNombre.split(' ')[0].toLowerCase();
    Object.entries(PLAGAS_LOOKUP).forEach(([espKey, zonas]) => {
      if(espKey.toLowerCase().startsWith(genusPrefix)) {
        allZoneData.push(...Object.values(zonas).flat());
      }
    });
  } else {
    // Normal case: exact especie + genus spp. fallback
    allZoneData = [
      ...(Object.values(PLAGAS_LOOKUP[espNombre] || {})).flat(),
      ...(Object.values(PLAGAS_LOOKUP[genus]     || {})).flat(),
    ];
  }

  // Normalize tipo to anKey
  const tipoKey = tipo => {
    const t = (tipo||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    if(t.includes('ENTOMOL'))   return 'E';
    if(t.includes('NEMATOL'))   return 'N';
    if(t.includes('VIROL'))     return 'V';
    if(t.includes('MICOL'))     return 'H';
    if(t.includes('BACTERIOL')) return 'B';
    if(t.includes('FITOPLASMA'))return 'F';
    return 'V';
  };

  const seen = new Set();
  const result = allZoneData
    .filter(p => tipoKey(p.tipo) === anKey)
    .filter(p => { if(seen.has(p.plaga)) return false; seen.add(p.plaga); return true; })
    .sort((a,b) => a.plaga.localeCompare(b.plaga, 'es'));

  // Xylella fastidiosa es obligatoria para TODAS las especies — agregar al dropdown
  // si el tipo es Bacteriológico y no está ya en la lista
  if(anKey === 'B') {
    const hasXylella = result.some(p => p.plaga.toLowerCase().includes('xylella fastidiosa'));
    if(!hasXylella) {
      result.push({
        plaga: 'Xylella fastidiosa', tipo: 'BACTERIOLÓGICO',
        tipo_plaga: 'Bacteria', via: 'Plantas, estacas y ramillas', esExtra: true
      });
      result.sort((a,b) => a.plaga.localeCompare(b.plaga, 'es'));
    }
  }
  return result;
}

// Build <option> list for patógeno select given especie and anKey
// currentVal = existing value to pre-select (may not be in lookup list)
function buildPlagaOpts(espNombre, anKey, currentVal) {
  const plagas = getPlagasForEspecie(espNombre, anKey);
  let opts = '<option value="">— Seleccionar —</option>';
  // If current value not in list, add it first so it's selectable
  if(currentVal && !plagas.find(p => p.plaga === currentVal)) {
    opts += `<option value="${esc(currentVal)}" selected>${esc(currentVal)}</option>`;
  }
  plagas.forEach(p => {
    const sel = p.plaga === currentVal ? ' selected' : '';
    const sinSint = p.plaga.includes('(S)') ? ' style="color:var(--ok);font-style:italic"' : '';
    opts += `<option value="${esc(p.plaga)}"${sel}${sinSint}>${esc(p.plaga)}</option>`;
  });
  return opts;
}

// Called when the especie field changes — rebuild the patógeno select for that row
function onAnEspChange(key, i, newEsp) {
  const sel = document.getElementById(`ae-pat-${key}-${i}`);
  if(!sel) return;
  const currentPat = sel.value || '';
  sel.innerHTML = buildPlagaOpts(newEsp.trim(), key, currentPat);
  onAnPatChange(key, i, sel.value);
}

// Called when a patógeno is selected — updates R badge, obs, and row via/esRaiz
function onAnPatChange(key, i, patVal) {
  if(typeof PLAGAS_LOOKUP==='undefined') return;
  const espValLookup = document.getElementById(`ae-esp-${key}-${i}`)?.value || '';
  let viaFound = '';
  // Scope the vía lookup to this row's especie (and its genus) — never scan
  // other host species, since the same patógeno name can have a distinct vía
  // (con/sin raíz) según el huésped.
  if(espValLookup) {
    const espKeyLookup = typeof resolveEspecieCanonica==='function' ? resolveEspecieCanonica(espValLookup) : espValLookup;
    const genusKeyLookup = espValLookup.split(' ')[0] + ' spp.';
    const candidatos = [
      ...(Object.values(PLAGAS_LOOKUP[espKeyLookup] || {})).flat(),
      ...(Object.values(PLAGAS_LOOKUP[genusKeyLookup] || {})).flat()
    ];
    const match = candidatos.find(p=>p.plaga===patVal);
    if(match){ viaFound=match.via||''; }
  }
  const normStr = s => (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  const normV = normStr(viaFound);
  const isRootOnly = normV && (
    (normV === 'plantas') ||
    (normV.includes('plantas') && !normV.includes('ramilla') && !normV.includes('estaca') && !normV.includes('sin raiz'))
  );
  const esps = typeof getEspecies==='function' ? getEspecies() : [];
  const espVal = espValLookup;
  const matchEsp = esps.find(e=>e.especie===espVal);
  const tipoMat = (matchEsp?.tipo||v('f1-tipo-mat')||'').toLowerCase();
  const sinRaiz = !tipoMat.includes('raiz') && !tipoMat.includes('raíz');
  const esRaiz = isRootOnly && sinRaiz;

  const badge  = document.getElementById(`ae-rbadge-${key}-${i}`);
  const xbadge = document.getElementById(`ae-xbadge-${key}-${i}`);
  const patSel = document.getElementById(`ae-pat-${key}-${i}`);
  { const _sp = (typeof sinonimiaPlaga==='function') ? sinonimiaPlaga(patVal) : ''; const _sd = document.getElementById(`ae-sin-${key}-${i}`); if(_sd) _sd.textContent = _sp; }
  if(badge) {
    if(esRaiz) {
      badge.title='Plaga para material con raices';
      badge.textContent='R';
      badge.style.cssText='display:inline-block;position:absolute;left:3px;top:50%;transform:translateY(-50%);font-size:11px;font-weight:700;color:var(--warn);background:var(--warn-bg);border:1px solid var(--warn-bd);border-radius:6px;padding:1px 3px;line-height:1;z-index:1;cursor:help';
    } else {
      badge.style.display='none';
    }
  }
  // Reposition extra badge depending on whether R is also showing
  if(xbadge && xbadge.style.display !== 'none') {
    xbadge.style.left = esRaiz ? '24px' : '3px';
  }
  const hasExtra = xbadge && xbadge.style.display !== 'none';
  const leftPad = (esRaiz && hasExtra) ? '54px' : (esRaiz || hasExtra) ? '30px' : '6px';
  if(patSel) patSel.style.paddingLeft = leftPad;
  const obsInp = document.getElementById(`ae-obs-${key}-${i}`);
  if(obsInp && esRaiz && !obsInp.value) {
    obsInp.value='Requiere material con raices';
    obsInp.style.color='var(--warn)';
  } else if(obsInp && obsInp.value==='Requiere material con raices' && !esRaiz) {
    obsInp.value='';
    obsInp.style.color='';
  }
  if(anRows[key] && anRows[key][i] !== undefined) {
    anRows[key][i].via    = viaFound;
    anRows[key][i].esRaiz = esRaiz;
  }
}

function syncAnFromDOM(key) {
  // Only sync if the analysis table is actually rendered in DOM
  // If DOM inputs don't exist, preserve anRows as-is (avoid wiping in-memory data)
  const testEl = document.getElementById(`ae-esp-${key}-0`);
  if(!testEl) return; // table not rendered — keep anRows intact
  anRows[key]=(anRows[key]||[]).map((_,i)=>{
    const espEl   = document.getElementById(`ae-esp-${key}-${i}`);
    if(!espEl) return anRows[key][i]||{}; // row not in DOM — preserve
    return {
      ...(anRows[key][i]||{}),
      especie:   espEl.value||'',
      patogeno:  document.getElementById(`ae-pat-${key}-${i}`)?.value||'',
      ccaa_est:  document.getElementById(`ae-ccaa-est-${key}-${i}`)?.value||'',
      ccaa_real: document.getElementById(`ae-ccaa-real-${key}-${i}`)?.value||'',
      tdm_est:   document.getElementById(`ae-tdm-est-${key}-${i}`)?.value||'',
      tdm:       document.getElementById(`ae-tdm-${key}-${i}`)?.value||'',
      envio:     document.getElementById(`ae-env-${key}-${i}`)?.value||'',
      folio:     document.getElementById(`ae-folio-${key}-${i}`)?.value||'',
      corr_desde:document.getElementById(`ae-cd-${key}-${i}`)?.value||'',
      corr_hasta:document.getElementById(`ae-ch-${key}-${i}`)?.value||'',
      n_muestras:(()=>{
        const cd=parseInt(document.getElementById(`ae-cd-${key}-${i}`)?.value)||0;
        const ch=parseInt(document.getElementById(`ae-ch-${key}-${i}`)?.value)||0;
        if(cd>0 && ch>=cd) return String(ch-cd+1);
        // fallback: valor que tenga el input (puede venir cargado del Sheet)
        return document.getElementById(`ae-nm-${key}-${i}`)?.value||'';
      })(),
      fecha_inf: document.getElementById(`ae-finf-${key}-${i}`)?.value||'',
      estado:    document.getElementById(`ae-est-${key}-${i}`)?.value||'',
      resultado: document.getElementById(`ae-res-${key}-${i}`)?.value||'',
      obs:       document.getElementById(`ae-obs-${key}-${i}`)?.value||'',
      esExtra:   anRows[key][i]?.esExtra || false,
      via:       anRows[key][i]?.via || '',
      esRaiz:    anRows[key][i]?.esRaiz || false,
    };
  });
}

function autoEstadoFolio(key,i) {
  const folio   = document.getElementById(`ae-folio-${key}-${i}`)?.value?.trim();
  const corrD   = document.getElementById(`ae-cd-${key}-${i}`)?.value?.trim();
  const corrH   = document.getElementById(`ae-ch-${key}-${i}`)?.value?.trim();
  const estSel  = document.getElementById(`ae-est-${key}-${i}`);
  const resSel  = document.getElementById(`ae-res-${key}-${i}`);
  if(!estSel) return;
  const cur = estSel.value;
  // Only auto-advance if not already in a terminal state
  if(cur!=='Analizada' && cur!=='Sin sintomas') {
    estSel.value = folio ? 'En analisis' : 'No Analizada';
    updateEstadoColor(estSel);
  }
  // Reset resultado to blank only when truly no data
  if(resSel && !folio && !corrD && !corrH && !(resSel.value==='N/A' && estSel.value==='Sin sintomas')) resSel.value = '';
}

// Called when resultado select changes — auto-set estado to Analizada
function onAnResChange(key, i, sel) {
  updateResColor(sel);
  const val = sel.value;
  if(!val) return; // '—' selected — don't force estado
  const estSel = document.getElementById(`ae-est-${key}-${i}`);
  if(!estSel) return;
  // Any explicit result means analysis is done
  estSel.value = (val === 'N/A') ? 'Sin sintomas' : 'Analizada';
  updateEstadoColor(estSel);
}

function updateResColor(sel) {
  if(!sel) return;
  const map = {
    'Positivo': ['var(--err-bg)','var(--err)'],
    'Negativo': ['var(--ok-bg)','var(--ok)'],
    'Reservado':['var(--warn-bg)','var(--warn)'],
    'No Apta':  ['var(--warn-bg)','var(--warn)'],
    'N/A':      ['#eff6ff','#1e40af'],
  };
  const c = map[sel.value];
  sel.style.background = c ? c[0] : '';
  sel.style.color      = c ? c[1] : '';
  sel.style.fontWeight = c ? '600' : '';
}

function updateEstadoColor(sel) {
  if(!sel) return;
  const colMap = {
    'Pendiente':   {bg:'var(--err-bg)',   color:'var(--err)'},
    'No Analizada':{bg:'var(--err-bg)',   color:'var(--err)'},
    'En analisis': {bg:'var(--warn-bg)',  color:'var(--warn)'},
    'Analizada':   {bg:'var(--ok-bg)',    color:'var(--ok)'},
    'Sin sintomas':{bg:'#eff6ff',         color:'#1e40af'},
  };
  const c = colMap[sel.value]||{bg:'var(--g50)',color:'var(--g600)'};
  sel.style.background = c.bg;
  sel.style.color      = c.color;
}

// Auto-fit input width to its content length (for folio/corr fields)
function autoFitInput(inp) {
  if(!inp) return;
  const len = (inp.value||'').length;
  if(!len) { inp.style.width = '40px'; return; }
  // Use a hidden span to measure real text width
  let ruler = document.getElementById('_autofit_ruler');
  if(!ruler) {
    ruler = document.createElement('span');
    ruler.id = '_autofit_ruler';
    ruler.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-family:var(--mono);font-size:13px;pointer-events:none';
    document.body.appendChild(ruler);
  }
  ruler.textContent = inp.value;
  const w = Math.max(40, ruler.offsetWidth + 18);
  inp.style.width = w + 'px';
}

function replicarFila0An(key, field, val) {
  // Replicate value from row 0 to all subsequent rows of same analysis type
  const rows = anRows[key]||[];
  for(let j=1; j<rows.length; j++) {
    const el = document.getElementById(`ae-${field}-${key}-${j}`);
    if(el && !el.readOnly) {
      el.value = val;
      // If replicating corr fields, recalculate N°M for that row
      if(field==='cd'||field==='ch') calcNM(key,j);
      // If replicating folio, also trigger estado update
      if(field==='folio') autoEstadoFolio(key,j);
    }
  }
}

// ── Réplica por muestreo (Etapas IV y V) ──
// Al editar folio, correlativos, fechas (Etapa IV) o SPS/CORE (Etapa V), el valor
// se copia a las filas del mismo tipo y mismo muestreo (correlativos: además la
// misma especie) que estaban vacías o tenían el mismo valor que la fila editada.
// Un valor distinto ya ingresado se respeta. Los destinos se fijan al entrar al
// campo, para que cada tecla siga actualizando las mismas filas.
const _REPL_IV = { folio:'mu', cd:'esp', ch:'esp', 'ccaa-est':'mu', 'ccaa-real':'mu', 'tdm-est':'mu', tdm:'mu', env:'mu' };
function _replVal(id){ return (document.getElementById(id)?.value || '').trim(); }
function _replMuIV(key, j){ return _replVal(`ae-tdm-${key}-${j}`) || _replVal(`ae-env-${key}-${j}`) || _replVal(`ae-tdm-est-${key}-${j}`); }
function _replDestinos(el){
  let m = el.id.match(/^ae-(folio|cd|ch|ccaa-est|ccaa-real|tdm-est|tdm|env)-([A-Z])-(\d+)$/);
  if(m){
    const [, fld, key, si] = m, i = +si, prev = el.value.trim(), mu = _replMuIV(key, i);
    const esp = _replVal(`ae-esp-${key}-${i}`).toLowerCase();
    const out = [];
    for(let j = 0; j < (anRows[key]||[]).length; j++){
      if(j === i) continue;
      const t = document.getElementById(`ae-${fld}-${key}-${j}`);
      if(!t || t.readOnly || t.disabled) continue;
      if(!_replVal(`ae-esp-${key}-${j}`) && !document.getElementById(`ae-pat-${key}-${j}`)?.value) continue;
      if(_replMuIV(key, j) !== mu) continue;
      if(_REPL_IV[fld] === 'esp' && _replVal(`ae-esp-${key}-${j}`).toLowerCase() !== esp) continue;
      const tv = t.value.trim();
      if(tv === '' || tv === prev) out.push({ t, key, j, fld });
    }
    return out;
  }
  m = el.id.match(/^cobro-(sps|core)-([A-Z])-(\d+)$/);
  if(m){
    const [, fld, key, si] = m, prev = el.value.trim();
    const mu = document.getElementById(`cobro-mu-${key}-${si}`)?.dataset.mu || '';
    const out = [];
    document.querySelectorAll(`[id^="cobro-${fld}-${key}-"]`).forEach(t=>{
      if(t === el || t.disabled) return;
      const j = t.id.split('-').pop();
      if((document.getElementById(`cobro-mu-${key}-${j}`)?.dataset.mu || '') !== mu) return;
      if(spsEsNoCobro(document.getElementById(`cobro-sps-${key}-${j}`)?.value)) return;
      const tv = t.value.trim();
      if(tv === '' || tv === prev) out.push({ t, key, j, fld, cobro:true });
    });
    return out;
  }
  return null;
}
document.addEventListener('focusin', function(e){
  const el = e.target; if(!el || !el.id) return;
  const d = _replDestinos(el);
  el._replDest = d && d.length ? d : null;
});
document.addEventListener('input', function(e){
  const el = e.target; const d = el && el._replDest; if(!d) return;
  const v = el.value;
  d.forEach(({t, key, j, fld, cobro})=>{
    t.value = v;
    if(typeof autoFitInput === 'function' && t.type === 'text') try { autoFitInput(t); } catch(err){}
    if(cobro){ updateCobroStatus(t.closest('tr')); return; }
    if(fld === 'cd'){ autoFillCorrHasta(key, j); calcNM(key, j); }
    if(fld === 'ch') calcNM(key, j);
    if(fld === 'folio' || fld === 'cd' || fld === 'ch') try { autoEstadoFolio(key, j); } catch(err){}
  });
  if(d[0] && d[0].cobro) updateCobroTotal(d[0].key);
});
function _cobroAvisoReplicar(key, i, val, prev){
  const mu = document.getElementById(`cobro-mu-${key}-${i}`)?.dataset.mu || '';
  const sps = (document.getElementById(`cobro-sps-${key}-${i}`)?.value || '').trim();
  document.querySelectorAll(`[id^="cobro-aviso-${key}-"]`).forEach(hid=>{
    if(!/^cobro-aviso-[A-Z]-\d+$/.test(hid.id)) return;
    const j = hid.id.split('-').pop(); if(String(j) === String(i)) return;
    if((document.getElementById(`cobro-mu-${key}-${j}`)?.dataset.mu || '') !== mu) return;
    if((document.getElementById(`cobro-sps-${key}-${j}`)?.value || '').trim() !== sps) return;
    if(val ? hid.value : hid.value !== prev) return;
    hid.value = val;
    const icon = document.getElementById(`cobro-aviso-icon-${key}-${j}`);
    if(icon){
      if(val){ icon.style.color='var(--ok)'; icon.style.borderColor='var(--ok)'; icon.style.background='var(--ok-bg)'; icon.title='Aviso enviado el ' + new Date(val).toLocaleString('es-CL'); }
      else   { icon.style.color='transparent'; icon.style.borderColor='var(--g300,#b0b8c4)'; icon.style.background='#fff'; icon.title='Marcar aviso de SPS como enviado'; }
      updateCobroStatus(icon.closest('tr'));
    }
  });
}

function calcNM(key,i) {
  const desde=parseInt(document.getElementById(`ae-cd-${key}-${i}`)?.value)||0;
  const hasta=parseInt(document.getElementById(`ae-ch-${key}-${i}`)?.value)||0;
  const nm=document.getElementById(`ae-nm-${key}-${i}`);
  if(nm&&desde>0&&hasta>=desde) nm.value=String(hasta-desde+1);
  // Si el usuario borra ambos correlativos, N°M. también se limpia (antes
  // quedaba el valor anterior). Solo ocurre al editar C.Desde/C.Hasta, así que
  // no afecta filas históricas con N° Muestras sin correlativos.
  const cdTxt=(document.getElementById(`ae-cd-${key}-${i}`)?.value||'').trim();
  const chTxt=(document.getElementById(`ae-ch-${key}-${i}`)?.value||'').trim();
  if(nm&&!cdTxt&&!chTxt) nm.value='';
}

// Corr. Hasta se autocompleta con Corr. Desde si está vacío, pero permanece editable
function autoFillCorrHasta(key,i) {
  const chEl = document.getElementById(`ae-ch-${key}-${i}`);
  const cdEl = document.getElementById(`ae-cd-${key}-${i}`);
  if(chEl && cdEl && !chEl.value) chEl.value = cdEl.value;
}

function autoCargarAnalisis() {
  const esp    = getEspecies();
  const pais   = v('f1-pais');
  const tipoMat= v('f1-tipo-mat') || getEspecies().map(e=>e.tipo).find(Boolean) || '';

  if(!esp.length||!pais){ setS('Complete especie y pais en la Etapa I.','warn'); return; }
  if(typeof PLAGAS_LOOKUP==='undefined'){ setS('Datos de plagas no disponibles.','warn'); return; }

  // Determine zona key (still used for non-entomological lookup)
  const normStr = s => (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  const isCE    = typeof CE_PAISES!=='undefined' && CE_PAISES.includes(pais);
  let zonaKey   = isCE ? 'CE' : pais;
  if(!isCE) {
    const allZonas = ['CE','EEUU','Argentina','Australia','Canadá','China','Israel','Japón','México','Nueva Zelanda','Sudáfrica'];
    const match = allZonas.find(z => normStr(z)===normStr(pais));
    if(match) zonaKey = match;
  }

  // Determine if material has roots
  const tipoNorm   = normStr(tipoMat);
  const tieneRaiz  = tipoNorm.includes('raiz') || tipoNorm.includes('raíz') || tipoNorm.includes('a raiz');
  const sinRaiz    = !tieneRaiz && (
    tipoNorm.includes('ramilla') || tipoNorm.includes('esqueje') ||
    tipoNorm.includes('estaca') || tipoNorm.includes('in vitro') ||
    tipoNorm.includes('semilla') || tipoNorm.includes('yemer')
  );

  // Normalize tipo analisis → key
  const tipoKey = tipo => {
    const t = normStr(tipo).toUpperCase();
    if(t.includes('ENTOMOL'))   return 'E';
    if(t.includes('NEMATOL'))   return 'N';
    if(t.includes('VIROL'))     return 'V';
    if(t.includes('MICOL'))     return 'H';
    if(t.includes('BACTERIOL')) return 'B';
    if(t.includes('FITOPLASMA'))return 'F';
    return 'V';
  };

  // Determine if a plaga via is root-only
  const isRootOnlyVia = via => {
    const v2 = normStr(via||'');
    return v2.includes('raiz') && !v2.includes('sin raiz') && !v2.includes('estacas sin');
  };

  // Only reset anRows if empty — if loaded record has analysis, confirm overwrite
  const hasExistingAnalysis = Object.values(anRows).some(a => a.length > 0);
  if(hasExistingAnalysis) {
    if(!confirm('Este registro ya tiene análisis cargados. ¿Deseas reemplazarlos con los análisis automáticos?\n\nSe conservarán, por tipo de análisis, las fechas (CCAA estimada/real, muestreo estimado/real) y el SPS/CORE ya ingresados.')) return;
  }
  // Conserva por tipo de análisis los datos que son comunes a todo el tipo
  // (fechas de CCAA y muestreo, SPS/CORE, cambio solicitado), para que regenerar
  // los análisis — p. ej. al corregir la especie — no borre lo ya programado.
  const _conservadoPorTipo = {};
  Object.values(AN_TYPES).forEach(t => {
    syncAnFromDOM(t.key);
    const prev = (anRows[t.key] || []);
    const campos = ['ccaa_est','ccaa_real','tdm_est','tdm','sps','core','aviso','condSolicitada'];
    const c = {};
    campos.forEach(f => {
      const fila = prev.find(r => r && String(r[f] || '').trim());
      if (fila) c[f] = fila[f];
    });
    if (Object.keys(c).length) _conservadoPorTipo[t.key] = c;
  });
  initAnRows();
  let totalPlagas = 0, skippedRaiz = 0;

  // Deduplicate: one plaga per unique (especie, patogeno) pair
  const plagasVistas = new Set();

  // Get unique species (deduplicated), expandiendo híbridos (e.g. "Prunus salicina x Prunus armeniaca")
  // en sus progenitores para que el lookup de plagas cubra ambas especies parentales.
  const uniqueEsp = [];
  const espVistas = new Set();

  function expandirHibrido(espNombre) {
    // Detecta patrón "Género especie x Género especie" o "Género especie x especie"
    const m = espNombre.match(/^(.+?)\s+[xX]\s+(.+)$/);
    if(!m) return [espNombre];
    const p1 = m[1].trim(); // "Prunus salicina"
    let   p2 = m[2].trim(); // "Prunus armeniaca" o solo "armeniaca"
    // Si p2 no tiene espacio (solo epíteto), prefijarlo con el género de p1
    if(!p2.includes(' ')) p2 = p1.split(' ')[0] + ' ' + p2;
    return [p1, p2];
  }

  // Los híbridos se mantienen como UNA especie (nombre tal cual en Material): sus
  // plagas son la unión de las de cada progenitor, cada plaga una sola vez, y todas
  // las filas quedan con el nombre del híbrido — así Folio/correlativos SISVEG se
  // asignan con las variedades reales del híbrido y no por progenitor.
  esp.forEach(e => {
    if(!e.especie) return;
    const nombre = e.especie.trim();
    if(espVistas.has(nombre)) return;
    espVistas.add(nombre);
    const progenitores = expandirHibrido(nombre);
    uniqueEsp.push({...e, especie: nombre, _progenitores: progenitores.length > 1 ? progenitores : null});
  });

  // ── Entomológico: UNA sola fila "Insectos/Ácaros" por género ──
  // Se realiza un único análisis entomológico, al término de la cuarentena.
  const generosVistos = new Set();
  uniqueEsp.forEach(e => {
    const genus = (e.especie||'').split(' ')[0]; // e.g. "Prunus"
    if(!genus || generosVistos.has(genus)) return;
    generosVistos.add(genus);
    const genusFull = genus + ' spp.';
    anRows['E'].push({
      especie:   genusFull,
      patogeno:  'Insectos/Ácaros',
      via:       '',
      esRaiz:    false,
      obs:       'Análisis único al término de la cuarentena',
      estado:    'No Analizada',
      resultado: '',
      tecnica:   'Taxonomía',
    });
    totalPlagas += 1;
  });

  // ── Plagas obligatorias: siempre se agregan si la especie las tiene en cualquier zona ──
  const PLAGAS_SIEMPRE = [
    'Xylella fastidiosa',
    'Plum Pox Virus',
    'Candidatus Liberibacter',   // match parcial — cubre asiaticus, africanus, etc.
    'Erwinia amylovora',
  ];

  // ── All other analysis types: load from PLAGAS_LOOKUP filtered by zona ──
  // First pass: compute the plaga list for EACH unique species
  const plagasPorEspecie = {}; // espNombre (original, sin normalizar) -> [{plaga, tipo, via, esExtra}]
  const _plagasDeEspecieLookup = (espNombreLookup) => {
    // Usar la clave canónica SOLO para el lookup en PLAGAS_LOOKUP — la fila conserva
    // el nombre tal como está escrito en Material, para no alterar la trazabilidad.
    const espLookup  = resolveEspecieCanonica(String(espNombreLookup||'').trim());
    const genus      = espLookup.split(' ')[0] + ' spp.';

    const plagasZona = PLAGAS_LOOKUP[espLookup]?.[zonaKey]
                    || PLAGAS_LOOKUP[genus]?.[zonaKey]
                    || PLAGAS_LOOKUP[espLookup]?.['CE']
                    || PLAGAS_LOOKUP[genus]?.['CE']
                    || [];

    const todasZonas = [
      ...(Object.values(PLAGAS_LOOKUP[espLookup] || {})).flat(),
      ...(Object.values(PLAGAS_LOOKUP[genus]     || {})).flat(),
    ];
    const plagasObligatorias = todasZonas.filter(p => {
      const enZona = plagasZona.some(z => z.plaga === p.plaga);
      if(enZona) return false;
      return PLAGAS_SIEMPRE.some(s => p.plaga.toLowerCase().includes(s.toLowerCase()));
    });
    const seenObl = new Set();
    const plagasOblDedup = plagasObligatorias.filter(p => {
      if(seenObl.has(p.plaga)) return false;
      seenObl.add(p.plaga);
      return true;
    });

    return [...plagasZona, ...plagasOblDedup.map(p => ({...p, esExtra: true}))]
      .filter(p => tipoKey(p.tipo||'') !== 'E'); // entomologico handled separately
  };

  uniqueEsp.forEach(e => {
    const espNombre = e.especie || '';
    const fuentes = e._progenitores || [espNombre];
    // Unión de plagas (híbrido: de ambos progenitores). Misma plaga una sola vez:
    // si en un progenitor es de zona y en otro "extra", queda como de zona; si en
    // uno requiere muestreo y en otro es (S), prevalece la que requiere muestreo.
    const porPlaga = new Map();
    const clave = p => String(p.plaga||'').replace(/\s*\(S\)\s*/g,' ').trim().toLowerCase();
    fuentes.forEach(f => {
      _plagasDeEspecieLookup(f).forEach(p => {
        const k = clave(p);
        const prev = porPlaga.get(k);
        if (!prev) { porPlaga.set(k, p); return; }
        const prevS = String(prev.plaga).includes('(S)'), nuevoS = String(p.plaga).includes('(S)');
        if ((prev.esExtra && !p.esExtra) || (prevS && !nuevoS)) {
          porPlaga.set(k, {...p, esExtra: prev.esExtra && p.esExtra});
        } else if (prev.esExtra && !p.esExtra) {
          porPlaga.set(k, {...prev, esExtra: false});
        }
      });
    });
    plagasPorEspecie[espNombre] = [...porPlaga.values()];
  });

  // NOTA: NO se agrupan especies bajo "Género spp." — cada especie real conserva sus propias
  // filas de análisis, para mantener trazabilidad de variedad/cubículo por planta concreta.
  // El requisito (plagas a analizar) puede coincidir entre especies del mismo género, pero
  // el registro de análisis debe quedar asociado a la especie real, no a una etiqueta de grupo.
  const filasAEmitir = Object.keys(plagasPorEspecie).map(espNombre => (
    { especieLabel: espNombre, plagas: plagasPorEspecie[espNombre] }
  ));

  // Second pass: emit anRows from filasAEmitir (deduped by especie+plaga only)
  filasAEmitir.forEach(({especieLabel, plagas}) => {
    const tipoEspSrc = uniqueEsp.find(e => e.especie===especieLabel);
    const tipoEsp    = normStr((tipoEspSrc && tipoEspSrc.tipo) || tipoMat);
    const sinRaizEsp = !tipoEsp.includes('raiz') && !tipoEsp.includes('a raiz');

    plagas.forEach(p => {
      const k = tipoKey(p.tipo || '');
      if(k === 'E') return;
      // Nematológico solo se solicita si el material indica que viene con raíz(es)
      if(k === 'N' && !tieneRaiz) return;

      const plagaKey = especieLabel + '||' + (p.plaga||'');
      if(plagasVistas.has(plagaKey)) return;
      plagasVistas.add(plagaKey);

      const isSin    = (p.plaga || '').includes('(S)');
      const viaPlaga = p.via || '';
      const esRaiz   = isRootOnlyVia(viaPlaga);

      let obs = '';
      if(sinRaizEsp && esRaiz) {
        obs = 'Requiere material con raices';
        skippedRaiz++;
      }

      anRows[k].push({
        especie:   especieLabel,
        patogeno:  p.plaga || '',
        via:       viaPlaga,
        esRaiz:    esRaiz && sinRaizEsp,
        esExtra:   p.esExtra || false,
        obs:       obs,
        estado:    isSin ? 'Sin sintomas' : 'No Analizada',
        resultado: isSin ? 'N/A' : '',
        tecnica:   ''
      });
      totalPlagas++;
    });
  });

  // Reaplicar a cada fila nueva los datos conservados de su tipo de análisis
  let _tiposConservados = 0;
  Object.keys(_conservadoPorTipo).forEach(k => {
    if (!(anRows[k] || []).length) return;
    anRows[k] = anRows[k].map(r => ({ ...r, ..._conservadoPorTipo[k] }));
    _tiposConservados++;
  });
  if (_tiposConservados) _anRowsModified = true;

  renderAnalisisTabs();
  let msg = `${totalPlagas} análisis cargados (${zonaKey}). Entomológico: ${[...generosVistos].map(g=>g+' spp.').join(', ')} (único, al término).`;
  if (_tiposConservados) msg += ` Fechas y SPS conservados en ${_tiposConservados} tipo(s) de análisis — revise y presione Guardar.`;
  if(!tieneRaiz) msg += ' Nematológico no solicitado (material sin raíz).';
  if(skippedRaiz > 0) msg += ` ${skippedRaiz} plaga(s) requieren material con raices.`;
  setS(msg, 'ok');
}

// ── ETAPA V — COBRO ──
function renderEstimacionCobro() {
  const el = document.getElementById('estimacion-cobro-body');
  if (!el) return;

  // Get current registration key
  const res = v('f2-nres').trim();
  const sol = v('f1-nsol').trim();
  const origen = v('f1-pais').trim();

  if (!_matData.length) {
    el.innerHTML = '<div style="color:var(--g400);padding:16px;font-size:12px;text-align:center">Cargue un registro primero.</div>';
    return;
  }

  // Get Material rows for this record with Cant. Real > 0
  const matRows0 = _matData.filter(m => {
    const mRes = String(m['Res.']||'').trim();
    const mSol = String(m['Solicitud']||'').trim();
    if (res) return mRes === res;
    return !mRes && mSol === sol;
  }).filter(m => parseFloat(String(m['Cant. Real']||'').replace(',','.')) > 0);

  // Brotación vigente: R2 si está registrado; si no, R1 — misma regla que el
  // muestreo y la hoja de terreno. Antes esto miraba SOLO R2, así que una
  // variedad con R2 vacío y R1 = 0 se seguía cobrando aunque no hubiera brotado.
  //  · vigente = 0  → variedad perdida: fuera del cobro, listada aparte.
  //  · sin R1 ni R2 → se cobra, marcada para verificar: dejar de cobrar por
  //    falta de dato es peor error que cobrar de más y corregir después.
  const _estBrotEstado = m => {
    const r2 = _rcNum(m['Brotadas R2']), r1 = _rcNum(m['Brotadas R1']);
    const vig = r2 !== null ? r2 : r1;
    return vig === null ? 'verificar' : (vig === 0 ? 'nobroto' : 'ok');
  };
  const _estVarTxt = m => ({ especie: String(m['Especie']||'').trim(), variedad: String(m['Variedad']||'').trim() });
  const perdidas = [], porVerificar = [];
  const matRows = matRows0.filter(m => {
    const e = _estBrotEstado(m);
    if (e === 'nobroto') { perdidas.push(_estVarTxt(m)); return false; }
    if (e === 'verificar') porVerificar.push(_estVarTxt(m));
    return true;
  });

  const _estListaVars = l => l.map(x => `<i>${esc(x.especie)}</i> ${esc(x.variedad||'—')}`).join(' · ');
  const _estPerdidasHtml = () => perdidas.length
    ? `<div style="margin-top:12px;border:1px solid #F5C2C4;background:#FDECEC;border-radius:6px;padding:8px 12px;font-size:12px;color:#8A1015">
        <b>Variedades perdidas — fuera del cobro (${perdidas.length})</b>
        <div style="margin-top:4px;color:#6B1114">${_estListaVars(perdidas)}</div>
        <div style="margin-top:4px;font-size:11.5px;color:#8A1015">No brotaron (brotadas vigentes = 0). Confírmelas en la Etapa III para que queden registradas en Material.</div>
      </div>` : '';
  const _estVerificarHtml = () => porVerificar.length
    ? `<div style="margin-top:8px;border:1px solid #FDE68A;background:#FFFBEB;border-radius:6px;padding:8px 12px;font-size:12px;color:#92400E">
        <b>Sin brotación registrada — se cobran (${porVerificar.length})</b>
        <div style="margin-top:4px">${_estListaVars(porVerificar)}</div>
        <div style="margin-top:4px;font-size:11.5px">No tienen R1 ni R2 en la Etapa III. Registre la brotación para confirmar o descontar estos análisis.</div>
      </div>` : '';

  if (!matRows.length) {
    el.innerHTML = '<div style="color:var(--g400);padding:16px;font-size:12px;text-align:center">' +
      (perdidas.length ? 'Ninguna variedad brotó: no hay análisis que estimar.' : 'Sin variedades con Cant. Real registrada en Etapa III.') +
      '</div>' + _estPerdidasHtml() + _estimComplementariosHtml();
    return;
  }

  // Zona según origen (función común zonaDeOrigen, 05-datos-catalogos.js).
  // Corrección 06-11-2026: antes USA se convertía en 'EEUU', clave inexistente en
  // PLAGAS_LOOKUP ('Estados Unidos'), y la estimación usaba las plagas de CE.
  // Un origen no reconocido sigue usando CE, como antes.
  // Solo se aceptan las zonas que esta estimación ya reconocía, más la corrección
  // de USA. México y Argentina también tienen requisitos propios en los datos pero
  // aquí siguen cayendo a CE como antes (cambio pendiente de aprobación).
  const _ZONAS_ESTIM = ['CE','Estados Unidos','Sudáfrica','Israel','Australia','Nueva Zelanda','Canadá','China','Japón'];
  const _zo = zonaDeOrigen(origen).zona;
  let zonaKey = _ZONAS_ESTIM.indexOf(_zo) >= 0 ? _zo : 'CE';

  // Build especie → nVariedades map from matRows
  const espMap = {}; // espNorm → { espOriginal, nVars }
  matRows.forEach(m => {
    const esp = String(m['Especie']||'').trim();
    if (!esp) return;
    const key = esp.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    if (!espMap[key]) espMap[key] = { esp, nVars: 0 };
    espMap[key].nVars++;
  });

  // AN_TYPES order and labels
  const TIPOS = [
    { key:'V', label:'Virológico' },
    { key:'H', label:'Micológico' },
    { key:'B', label:'Bacteriológico' },
    { key:'F', label:'Fitoplasma' },
    { key:'E', label:'Entomológico' },
    { key:'N', label:'Nematológico' },
  ];

  const tipoKey = tipo => {
    const t = (tipo||'').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    if(t.includes('ENTOMOL'))   return 'E';
    if(t.includes('NEMATOL'))   return 'N';
    if(t.includes('VIROL'))     return 'V';
    if(t.includes('MICOL'))     return 'H';
    if(t.includes('BACTERIOL')) return 'B';
    if(t.includes('FITOPLASMA'))return 'F';
    return null;
  };

  const PLAGAS_SIEMPRE_EST = ['Xylella fastidiosa','Plum Pox Virus','Candidatus Liberibacter','Erwinia amylovora'];

  // Build analysis rows grouped by tipo
  const byTipo = { V:[], H:[], B:[], F:[], E:[], N:[] };
  const seenPlaga = new Set();

  Object.values(espMap).forEach(({ esp: espOriginal, nVars }) => {
    // Usar clave canónica SOLO para el lookup — nVars/agrupación siguen indexadas por el nombre original
    const esp = resolveEspecieCanonica(espOriginal.trim());
    const genus = esp.split(' ')[0] + ' spp.';
    const plagasZona = PLAGAS_LOOKUP[esp]?.[zonaKey]
                    || PLAGAS_LOOKUP[genus]?.[zonaKey]
                    || PLAGAS_LOOKUP[esp]?.['CE']
                    || PLAGAS_LOOKUP[genus]?.['CE']
                    || [];

    // Obligatorias — buscar en todas las zonas del lookup
    const todasZonas = [
      ...(Object.values(PLAGAS_LOOKUP[esp]   || {})).flat(),
      ...(Object.values(PLAGAS_LOOKUP[genus] || {})).flat(),
    ];
    const plagasObl = todasZonas.filter(p => {
      if (plagasZona.some(z => z.plaga === p.plaga)) return false;
      return PLAGAS_SIEMPRE_EST.some(s => p.plaga.toLowerCase().includes(s.toLowerCase()));
    });
    const seenObl = new Set();
    const plagasOblDedup = plagasObl.filter(p => { if(seenObl.has(p.plaga)) return false; seenObl.add(p.plaga); return true; });

    // Forzar Xylella fastidiosa como extra en TODAS las especies, sin excepción
    // Si no está en plagasZona ni en plagasOblDedup, agregarla explícitamente
    const xylInZona = plagasZona.some(z => z.plaga.toLowerCase().includes('xylella fastidiosa'));
    const xylInObl  = plagasOblDedup.some(p => p.plaga.toLowerCase().includes('xylella fastidiosa'));
    const xylExtra  = (!xylInZona && !xylInObl) ? [{
      plaga: 'Xylella fastidiosa', tipo: 'BACTERIOLÓGICO', tipo_plaga: 'Bacteria',
      via: 'Plantas, estacas y ramillas', esExtra: true
    }] : [];

    const plagas = [...plagasZona, ...plagasOblDedup.map(p => ({...p, esExtra:true})), ...xylExtra];
    plagas.forEach(p => {
      const tk = tipoKey(p.tipo);
      if (!tk) return;
      // Entomológico: 1 row per genus (nVars = 1)
      const nAn = tk === 'E' ? 1 : nVars;
      const rowKey = (tk === 'E' ? genus : esp) + '||' + p.plaga;
      if (seenPlaga.has(rowKey)) return;
      seenPlaga.add(rowKey);
      byTipo[tk].push({ esp: tk === 'E' ? genus : esp, plaga: p.plaga, nAn, esExtra: p.esExtra||false, isSin: (p.plaga||'').includes('(S)') });
    });
  });

  // Store rows globally for delete support
  window._estimRows = byTipo;

  function buildEstimHtml() {
    let html = '';
    let grandTotal = 0;

    TIPOS.forEach(({ key, label }) => {
      const rows = (window._estimRows[key]||[]).filter(r => !r.deleted);
      if (!rows.length) return;
      const totalTipo = rows.reduce((s,r) => s + r.nAn, 0);
      grandTotal += totalTipo;

      const chkAll = `estim-all-${key}`;
      html += `<div style="margin-bottom:18px" id="estim-section-${key}">
        <div style="background:var(--nv);color:rgba(255,255,255,.85);font-size:12px;font-weight:700;
          letter-spacing:.5px;padding:6px 10px;text-transform:uppercase;border-radius:4px 4px 0 0;
          display:flex;align-items:center;justify-content:space-between">
          <span>${label}</span>
          <button onclick="eliminarEstimSelec(${jsq(key)})"
            style="background:#ef4444;color:#fff;border:none;border-radius:6px;padding:2px 8px;
            font-size:11px;font-weight:700;cursor:pointer;letter-spacing:.3px">Eliminar selec.</button>
        </div>
        <table class="tbl" style="width:100%;border-radius:0 0 4px 4px">
          <thead><tr>
            <th style="text-align:left;padding:6px 10px">Especie</th>
            <th style="text-align:left;padding:6px 10px">Patógeno / Plaga</th>
            <th style="text-align:center;padding:6px 10px;width:110px">N° Análisis Est.</th>
            <th style="width:38px;text-align:center;padding:6px 8px">
              <label style="cursor:pointer;display:flex;align-items:center;justify-content:center"
                onclick="toggleEstimAll(${jsq(key)})">
                <span id="estim-all-icon-${key}" style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border:1.5px solid rgba(255,255,255,.6);border-radius:6px;background:rgba(255,255,255,.15);transition:all .15s;font-size:12px;font-family:var(--serif);font-weight:600;color:transparent">✓</span>
              </label>
            </th>
          </tr></thead>
          <tbody id="estim-body-${key}">`;

      rows.forEach((r, i) => {
        const sinStyle = r.isSin ? 'color:var(--ok);font-style:italic' : '';
        const extraBadge = r.esExtra
          ? '<span style="font-size:11px;background:#ef4444;color:#fff;padding:1px 4px;border-radius:6px;margin-left:4px;vertical-align:middle">extra</span>'
          : '';
        html += `<tr id="estim-row-${key}-${i}">
          <td style="font-style:italic;padding:5px 10px;font-size:12px">${esc(r.esp)}</td>
          <td style="padding:5px 10px;font-size:12px;${sinStyle}">${esc(r.plaga)}${extraBadge}</td>
          <td style="font-family:var(--mono);text-align:center;padding:5px 10px;font-weight:600">${r.nAn}</td>
          <td style="text-align:center;padding:4px 8px">
            <label style="cursor:pointer;display:flex;align-items:center;justify-content:center"
              onclick="toggleEstimRowChk(this)">
              <input type="checkbox" class="estim-chk estim-chk-${key}" data-tipo="${key}" data-idx="${i}" style="display:none">
              <span class="estim-chk-icon" style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border:1.5px solid var(--g300,#b0b8c4);border-radius:6px;background:#fff;transition:all .15s;font-size:12px;font-family:var(--serif);font-weight:600;color:transparent">&#10003;</span>
            </label>
          </td>
        </tr>`;
      });

      html += `</tbody>
          <tfoot><tr style="background:var(--gold-bg)">
            <td colspan="2" style="padding:5px 10px;font-size:12px;font-weight:700;color:var(--inkv);text-align:right">
              TOTAL ${label}
            </td>
            <td style="font-family:var(--mono);text-align:center;padding:5px 10px;font-weight:800;font-size:13px;color:var(--inkv)"
              id="estim-total-${key}">${totalTipo}</td>
            <td></td>
          </tr></tfoot>
        </table>
      </div>`;
    });

    // Grand total
    html += `<div style="background:var(--nv);color:#fff;border-radius:6px;padding:8px 14px;
      display:flex;justify-content:space-between;align-items:center;margin-top:4px">
      <span style="font-size:12px;font-weight:700;letter-spacing:.4px;text-transform:uppercase">TOTAL GENERAL ESTIMADO</span>
      <span style="font-family:var(--mono);font-size:16px;font-weight:800" id="estim-grand-total">${grandTotal}</span>
    </div>
    <div style="font-size:12px;color:var(--g400);margin-top:6px;font-style:italic">
      Zona: ${zonaKey} · Basado en ${Object.values(espMap).reduce((s,e)=>s+e.nVars,0)} variedad(es) que brotaron${perdidas.length ? ' · ' + perdidas.length + ' perdida(s), fuera del cobro' : ''}${porVerificar.length ? ' · ' + porVerificar.length + ' sin brotación registrada' : ''}
    </div>`;

    html += _estPerdidasHtml() + _estVerificarHtml() + _estimComplementariosHtml();

    return html;
  }

  el.innerHTML = buildEstimHtml();
}

// Análisis complementarios de la Etapa IV, en bloque aparte: no salen de
// Material × plagas como la estimación, sino de las filas marcadas como
// Muestreo Complementario, y se cobran en una SPS propia. Reutiliza _rsTipo
// para no duplicar el cálculo del Resumen SISVEG / SPS.
function _estimComplementariosHtml() {
  if (typeof _rsTipo !== 'function' || typeof _sisvegIdRegistro !== 'function') return '';
  let id;
  try { id = _sisvegIdRegistro(); } catch (e) { return ''; }
  const TL = { V:'Virológico', H:'Micológico', B:'Bacteriológico', F:'Fitoplasma', E:'Entomológico', N:'Nematológico' };
  const filas = [];
  ['V','H','B','F','E','N'].forEach(k => {
    let t;
    try { t = _rsTipo(k, id); } catch (e) { return; }
    (t && t.grupos || []).filter(g => g.compl).forEach(g => filas.push({ tipo: TL[k] || k, g }));
  });
  if (!filas.length) return '';
  const e = _sxEsc;
  const fTxt = iso => { const s = (typeof _nmFechaTxt === 'function') ? _nmFechaTxt(iso) : String(iso||''); return s || '—'; };
  const totAn = filas.reduce((s, f) => s + (f.g.nAn || 0), 0);
  const totMue = filas.reduce((s, f) => s + (f.g.muestras || 0), 0);
  const sinSps = filas.filter(f => !String(f.g.sps || '').trim()).reduce((s, f) => s + (f.g.nAn || 0), 0);
  const body = filas.map(f => {
    const g = f.g;
    const sps = String(g.sps || '').trim();
    return `<tr>
      <td style="padding:5px 10px;font-size:12px">${e(f.tipo)}</td>
      <td style="padding:5px 10px;font-size:12px;font-style:italic">${e(g.especie)}${g.varAn ? `<span style="font-style:normal;color:#5B2E8C"> · ${e(g.varAn)}</span>` : ''}</td>
      <td style="padding:5px 10px;font-size:12px;font-family:var(--mono);text-align:center;white-space:nowrap">${e(fTxt(g.fecha))}</td>
      <td style="padding:5px 10px;font-family:var(--mono);text-align:center">${g.muestras}</td>
      <td style="padding:5px 10px;font-family:var(--mono);text-align:center">${g.plagas.length}</td>
      <td style="padding:5px 10px;font-family:var(--mono);text-align:center;font-weight:700">${g.nAn}</td>
      <td style="padding:5px 10px;font-family:var(--mono);text-align:center">${sps ? e(sps) : '<span style="color:#b45309;font-weight:700">pendiente</span>'}</td>
    </tr>`;
  }).join('');
  return `<div style="margin-top:18px" id="estim-compl">
    <div style="background:#5B2E8C;color:rgba(255,255,255,.9);font-size:12px;font-weight:700;letter-spacing:.5px;
      padding:6px 10px;text-transform:uppercase;border-radius:4px 4px 0 0">Análisis complementarios — cobro aparte</div>
    <table class="tbl" style="width:100%;border-radius:0 0 4px 4px">
      <thead><tr>
        <th style="text-align:left;padding:6px 10px">Análisis</th>
        <th style="text-align:left;padding:6px 10px">Especie / variedades</th>
        <th style="text-align:center;padding:6px 10px">Fecha muestreo</th>
        <th style="text-align:center;padding:6px 10px;width:90px">Muestras</th>
        <th style="text-align:center;padding:6px 10px;width:90px">N° plagas</th>
        <th style="text-align:center;padding:6px 10px;width:100px">N° Análisis</th>
        <th style="text-align:center;padding:6px 10px;width:110px">N° SPS</th>
      </tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr style="background:var(--gold-bg)">
        <td colspan="3" style="padding:5px 10px;font-size:12px;font-weight:700;color:var(--inkv);text-align:right">TOTAL COMPLEMENTARIOS</td>
        <td style="font-family:var(--mono);text-align:center;font-weight:800">${totMue}</td>
        <td></td>
        <td style="font-family:var(--mono);text-align:center;font-weight:800;font-size:13px;color:var(--inkv)">${totAn}</td>
        <td></td>
      </tr></tfoot>
    </table>
    ${sinSps ? `<div style="margin-top:6px;border:1px solid #FDE68A;background:#FFFBEB;border-radius:6px;padding:8px 12px;font-size:12px;color:#92400E;font-weight:700">
      Atención: ${sinSps} análisis complementario${sinSps===1?'':'s'} sin N° SPS — cobro pendiente.</div>` : ''}
  </div>`;
}

function toggleEstimRowChk(label) {
  if (!label) return;
  const input = label.querySelector('input[type=checkbox]');
  const span  = label.querySelector('.estim-chk-icon');
  if (!input || !span) return;
  input.checked = !input.checked;
  span.style.color = input.checked ? 'var(--inkv)' : 'transparent';
  span.style.background = input.checked ? 'var(--gold-bg)' : '#fff';
}

function toggleEstimAll(tipo) {
  // Determine new state: if any unchecked → check all; else uncheck all
  const inputs = [...document.querySelectorAll('.estim-chk-' + tipo)];
  const allChecked = inputs.every(inp => inp.checked);
  const newState = !allChecked;
  inputs.forEach(inp => {
    inp.checked = newState;
    const span = inp.closest('label')?.querySelector('.estim-chk-icon');
    if (span) {
      span.style.color = newState ? 'var(--inkv)' : 'transparent';
      span.style.background = newState ? 'var(--gold-bg)' : '#fff';
    }
  });
  // Update header icon
  const hdrIcon = document.getElementById('estim-all-icon-' + tipo);
  if (hdrIcon) {
    hdrIcon.style.color = newState ? '#fff' : 'transparent';
    hdrIcon.style.background = newState ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.15)';
  }
}

function eliminarEstimSelec(tipo) {
  if (!window._estimRows || !window._estimRows[tipo]) return;
  const rows = window._estimRows[tipo].filter(r => !r.deleted);
  document.querySelectorAll('.estim-chk-' + tipo).forEach((chk, i) => {
    if (chk.checked && rows[i]) rows[i].deleted = true;
  });
  // Rebuild totals and DOM for this section
  const TIPOS_LBL = {V:'Virológico',H:'Micológico',B:'Bacteriológico',F:'Fitoplasma',E:'Entomológico',N:'Nematológico'};
  const remaining = (window._estimRows[tipo]||[]).filter(r => !r.deleted);
  const section = document.getElementById(`estim-section-${tipo}`);
  if (!section) return;
  if (!remaining.length) { section.remove(); }
  else {
    // Re-render just this section's tbody rows and total
    const tbody = document.getElementById(`estim-body-${tipo}`);
    if (tbody) {
      tbody.innerHTML = remaining.map((r, i) => {
        const sinStyle = r.isSin ? 'color:var(--ok);font-style:italic' : '';
        const extraBadge = r.esExtra ? '<span style="font-size:11px;background:#ef4444;color:#fff;padding:1px 4px;border-radius:6px;margin-left:4px;vertical-align:middle">extra</span>' : '';
        return `<tr id="estim-row-${tipo}-${i}">
          <td style="font-style:italic;padding:5px 10px;font-size:12px">${esc(r.esp)}</td>
          <td style="padding:5px 10px;font-size:12px;${sinStyle}">${esc(r.plaga)}${extraBadge}</td>
          <td style="font-family:var(--mono);text-align:center;padding:5px 10px;font-weight:600">${r.nAn}</td>
          <td style="text-align:center;padding:4px 8px">
            <label style="cursor:pointer;display:flex;align-items:center;justify-content:center" onclick="toggleEstimRowChk(this)">
              <input type="checkbox" class="estim-chk estim-chk-${tipo}" data-tipo="${tipo}" data-idx="${i}" style="display:none">
              <span class="estim-chk-icon" style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border:1.5px solid var(--g300,#b0b8c4);border-radius:6px;background:#fff;transition:all .15s;font-size:12px;font-family:var(--serif);font-weight:600;color:transparent">&#10003;</span>
            </label>
          </td>
        </tr>`;
      }).join('');
      // Uncheck the "all" header checkbox
      const allChk = document.getElementById(`estim-all-${tipo}`);
      if (allChk) allChk.checked = false;
    }
    const totalEl = document.getElementById(`estim-total-${tipo}`);
    if (totalEl) totalEl.textContent = remaining.reduce((s,r)=>s+r.nAn,0);
  }
  // Update grand total
  const gtEl = document.getElementById('estim-grand-total');
  if (gtEl) {
    const gt = Object.entries(window._estimRows||{})
      .reduce((s,[,rs]) => s + rs.filter(r=>!r.deleted).reduce((ss,r)=>ss+r.nAn,0), 0);
    gtEl.textContent = gt;
  }
}

// ── Cobro Análisis: agrupación por especie + patógeno + muestreo ──
// Una misma especie puede tener dos muestreos (años distintos), cada uno con su
// folio, su SPS y su CORE. La clave incluye el muestreo para que no colapsen en
// una fila y la SPS de un muestreo no pise la del otro (caso Res. 587/2025).
// renderCobroTabs y syncCobroFromDOM usan esta misma función: el índice i de
// cada fila de Cobro corresponde siempre al mismo grupo.
function _cobroMuKey(r) {
  return String(r.tdm||'').trim() || String(r.envio||'').trim() || String(r.tdm_est||'').trim();
}
function _cobroMuFmt(r) {
  const fmt = s => { const m = String(s||'').trim().match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : String(s||'').trim().replace(/\//g,'-'); };
  if(String(r.tdm||'').trim())   return { txt: fmt(r.tdm),     est: false };
  if(String(r.envio||'').trim()) return { txt: fmt(r.envio),   est: false };
  if(String(r.tdm_est||'').trim()) return { txt: fmt(r.tdm_est), est: true };
  return { txt: '', est: false };
}
function _cobroMuOrd(s) {
  const t = String(s||'').trim(); let m;
  if((m = t.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[1]+m[2]+m[3];
  if((m = t.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/))) return m[3]+m[2].padStart(2,'0')+m[1].padStart(2,'0');
  return t;
}
function _cobroEspCorta(esp) {
  const t = String(esp||'').trim(); const p = t.split(/\s+/);
  if(p.length < 2 || /^spp?\.?$/i.test(p[1])) return t;
  return p[0].charAt(0).toUpperCase() + '. ' + p.slice(1).join(' ');
}
const _COBRO_CSS = "#cobro-tbl td{vertical-align:middle}"
 + "#cobro-tbl .cb-mu{font-family:'IBM Plex Mono',Consolas,monospace;font-size:12px;white-space:nowrap;color:#475569;text-align:center}"
 + "#cobro-tbl .cb-mu-n{color:#b45309;font-weight:600}"
 + "#cobro-tbl .cb-pat{text-align:left;padding:4px 8px;font-size:13px;color:#0F172A;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}"
 + "#cobro-tbl .cb-pat i{font-style:italic}"
 + "#cobro-tbl input.cb-nan{border:0;background:transparent;box-shadow:none;font-family:'IBM Plex Mono',Consolas,monospace;font-size:13px;text-align:center;width:100%;padding:2px 0}"
 + "#cobro-tbl input.cb-nan:focus{background:#fff;outline:1px solid #cbd5e1;border-radius:6px}"
 + "#cobro-tbl input.cb-in{font-family:'IBM Plex Mono',Consolas,monospace;text-align:center;width:100%;border:1px solid #cbd5e1;border-radius:6px;background:#fff}"
 + "#cobro-tbl input.cb-falta{border-color:#b45309;background:#FFF7ED;color:#92400E}"
 + "#cobro-tbl input.cb-falta::placeholder{color:#b45309}"
 + "#cobro-tbl .cb-av{display:flex;align-items:center;justify-content:center;gap:6px}"
 + "#cobro-tbl .cb-mail{border:0;background:transparent;cursor:pointer;padding:2px;line-height:1;color:#005691}"
 + "#cobro-tbl .cb-na{margin-top:3px;font-size:11px;border:1px dashed #94a3b8;background:#fff;border-radius:6px;padding:1px 7px;color:#475569;cursor:pointer}"
 + "#cobro-tbl tr.cb-grp td{background:#005691;color:#fff;font-size:12px;font-weight:600;letter-spacing:.5px;padding:6px 10px;text-transform:uppercase}"
 + "#cobro-tbl tr.cb-grp .btn{float:right;margin-top:-2px;margin-left:4px;font-size:12px;text-transform:none;letter-spacing:0}";
function _cobroCssOnce() {
  if(document.getElementById('cobro-v2-css')) return;
  const st = document.createElement('style'); st.id = 'cobro-v2-css'; st.textContent = _COBRO_CSS;
  document.head.appendChild(st);
}
function _cobroAgrupar(key) {
  const rows = (anRows[key]||[]).filter(r=>r.patogeno||r.especie);
  if(key==='E') return rows.map(r=>({ r, filas:[r] }));
  const grupos = new Map();
  rows.forEach(r=>{
    const compl = r.compl ? 'C:' + String(r.var_an||'').trim().toLowerCase() : '';
    const gk = `${r.especie}||${r.patogeno}||${compl}||${_cobroMuKey(r)}`;
    if(!grupos.has(gk)) grupos.set(gk, { r, filas:[] });
    grupos.get(gk).filas.push(r);
  });
  return [...grupos.values()];
}

function renderCobroTabs() {
  // Sync analysis DOM → anRows before rendering cobro
  Object.values(AN_TYPES).forEach(({key})=>{ if(key) syncAnFromDOM(key); });
  // ── Cobro Analisis ──
  const tbody=$('cobro-body'); if(!tbody) return;
  _cobroCssOnce();
  tbody.innerHTML='';
  let totalRows=0;

  Object.entries(AN_TYPES).forEach(([idx,{key,label}])=>{
    const rows=(anRows[key]||[]).filter(r=>r.patogeno||r.especie);
    if(!rows.length) return;

    // Group header
    const htr=document.createElement('tr');
    htr.className='cb-grp';
    htr.innerHTML=`<td colspan="8">${label}
      <button class="btn btn-gh btn-sm" onclick="addCobroRow(${jsq(key)})">+ Agregar</button>
      <button class="btn btn-danger btn-sm" id="cobro-del-${key}" style="display:none"
        onclick="delCobroSelected(${jsq(key)})">Eliminar selec.</button>
    </td>`;
    tbody.appendChild(htr);

    // Group rows by especie — one cobro row per unique especie
    // For entomologico: group by genus (r.especie is already "Prunus spp.")
    // Sum n_muestras across all rows with same especie+patogeno combo
    // For E (ento): show ALL rows as-is (each row = one cobro entry, default nAn=1 each)
    // For others: group by especie+patogeno, summing n_muestras
    let rowIdx=0;
    const _grs = _cobroAgrupar(key);
    // Con más de un muestreo en el tipo, el más reciente se destaca en ámbar.
    const _mus = [...new Set(_grs.map(g=>_cobroMuOrd(_cobroMuKey(g.r))).filter(Boolean))].sort();
    const _muNuevo = _mus.length > 1 ? _mus[_mus.length-1] : '';
    _grs.forEach(({r:r0, filas}) => {
      const r = {...r0};
      r._muNuevo = !!_muNuevo && _cobroMuOrd(_cobroMuKey(r0)) === _muNuevo;
      let totalNan = 0;
      filas.forEach(x => {
        totalNan += (parseInt(x.n_muestras)||0);
        if(x.sps)   r.sps   = x.sps;
        if(x.core)  r.core  = x.core;
        if(x.aviso) r.aviso = x.aviso;
      });
      const nAn = key==='E' ? (parseInt(r.n_muestras)||1) : (totalNan||r.n_muestras||'');
      tbody.appendChild(makeCobroRow(key, rowIdx, r, nAn));
      rowIdx++; totalRows++;
    });
    // Update total after rendering all rows
    setTimeout(()=>updateCobroTotal(key), 0);

    // Total N° Análisis row (no SPS/CORE total - removed per request)
    const ttr=document.createElement('tr');
    ttr.style.background='var(--gold-bg)';
    ttr.innerHTML=`
      <td></td>
      <td></td>
      <td style="font-size:12px;font-weight:700;color:var(--inkv);padding:6px 8px;text-align:center">
        TOTAL ${label}
      </td>
      <td style="text-align:center;font-family:var(--mono);font-weight:700;font-size:12px" id="cobro-total-nan-${key}">—</td>
      <td colspan="3"></td>
      <td></td>`;
    tbody.appendChild(ttr);
  });

  if(!totalRows) tbody.innerHTML='<tr><td colspan="8" style="color:var(--g400);padding:16px;font-size:12px;text-align:center">Complete análisis en la Etapa IV.</td></tr>';


  // Check core blocks after cobro renders
  setTimeout(checkCoreBlocks, 100);
  // Restore saved column widths and attach resize handlers
  setTimeout(()=>{ _applyCobroColWidths(); _initCobroColResize(); }, 50);
}  // renderEstadiaTable now in stage 6 tab 2

function makeCobroRow(key, i, r, nAn) {
  const tr=document.createElement('tr');
  const avisoSent = !!(r.aviso);
  const avisoStyle = avisoSent
    ? 'color:var(--ok);border-color:var(--ok);background:var(--ok-bg)'
    : 'color:transparent;border-color:var(--g300,#b0b8c4);background:#fff';
  const avisoTitle = avisoSent
    ? 'Aviso enviado el ' + new Date(r.aviso).toLocaleString('es-CL')
    : 'Marcar aviso de SPS como enviado';
  const mu = _cobroMuFmt(r);
  const muTitle = [r.folio ? 'Folio ' + r.folio : '', mu.est ? 'Fecha estimada' : ''].filter(Boolean).join(' · ');
  const esp = String(r.especie||'').trim(), pat = String(r.patogeno||'').trim();
  tr.innerHTML=`
    <td style="text-align:center;padding:4px 6px">
      <label style="cursor:pointer;display:flex;align-items:center;justify-content:center"
        onclick="toggleCobroChk(this.querySelector('.cobro-chk-icon'))">
        <input type="checkbox" class="cobro-row-chk" data-key="${key}" data-idx="${i}" style="display:none">
        <span class="cobro-chk-icon" style="display:inline-flex;align-items:center;justify-content:center;
          width:15px;height:15px;border:1.5px solid var(--g300,#b0b8c4);border-radius:6px;
          background:#fff;font-size:12px;font-weight:600;color:transparent;transition:all .15s">✓</span>
      </label>
    </td>
    <td class="cb-mu${r._muNuevo ? ' cb-mu-n' : ''}" id="cobro-mu-${key}-${i}" data-mu="${esc(_cobroMuKey(r))}" title="${esc(muTitle)}">${mu.txt ? esc(mu.txt) + (mu.est ? '*' : '') : '—'}</td>
    <td class="cb-pat" title="${esc(esp + (esp && pat ? ' · ' : '') + pat)}">
      <input type="hidden" id="cobro-pat-${key}-${i}" value="${esc(pat)}">
      ${esp ? `<i>${esc(_cobroEspCorta(esp))}</i>${pat ? ' · ' : ''}` : ''}${esc(pat) || (esp ? '' : '<span style="color:#94a3b8">—</span>')}
      ${r.compl ? `<div style="margin-top:2px">${_vchipHtml(r.var_an, true)}</div>` : ''}
    </td>
    <td style="text-align:center;padding:4px 2px">
      <input type="number" class="cb-nan" id="cobro-nan-${key}-${i}" value="${escA(nAn)}" title="N° de análisis"
        oninput="updateCobroTotal(${jsq(key)})">
    </td>
    <td style="text-align:center;padding:4px 6px">
      <input class="cb-in" id="cobro-sps-${key}-${i}" value="${esc(r.sps||'')}" placeholder="N° SPS"
        oninput="updateCobroTotal(${jsq(key)});updateCobroStatus(this.closest('tr'));autoFitInput(this)">
      <button type="button" class="cb-na" id="cobro-na-${key}-${i}" onclick="abrirNoCobroSPS(${jsq(key)},${i})"
        title="Marcar como no cobrable (análisis interno, ya analizada en otra oficina, etc.)">N/A</button>
    </td>
    <td style="text-align:center;padding:4px 6px">
      <input type="hidden" id="cobro-aviso-${key}-${i}" value="${esc(r.aviso||'')}">
      <div class="cb-av">
        <span class="cobro-aviso-icon" id="cobro-aviso-icon-${key}-${i}" onclick="marcarAvisoSPS(${jsq(key)},${i})"
          title="${esc(avisoTitle)}"
          style="cursor:pointer;display:inline-flex;align-items:center;justify-content:center;
          width:15px;height:15px;border:1.5px solid;border-radius:6px;${avisoStyle};
          font-size:12px;font-weight:600;transition:all .15s">✓</span>
        <button type="button" class="cb-mail" id="cobro-mail-${key}-${i}" title="Redactar aviso por correo (Outlook)"
          onclick="enviarCorreoSPS(${jsq(key)},${i})"><svg class="ic" aria-hidden="true"><use href="#i-mail"/></svg></button>
      </div>
      ${typeof _spsCobroBadge==='function' ? _spsCobroBadge(r,'AN') : ''}
    </td>
    <td style="text-align:center;padding:4px 6px">
      <input class="cb-in" id="cobro-core-${key}-${i}" value="${esc(r.core||'')}" placeholder="N° CORE"
        oninput="updateCobroTotal(${jsq(key)});updateCobroStatus(this.closest('tr'));autoFitInput(this)">
    </td>
    <td style="text-align:center;padding:4px 6px">
      <span class="badge" id="cobro-status-${key}-${i}"></span>
    </td>`;
  updateCobroStatus(tr);
  return tr;
}

function addCobroRow(key) {
  const tbody=$('cobro-body'); if(!tbody) return;
  // Find last row of this key group
  const allRows=[...tbody.querySelectorAll(`[id^="cobro-sps-${key}-"]`)];
  const idx=allRows.length;
  // Find the total row for this key and insert before it
  const totalRow=document.getElementById(`cobro-total-nan-${key}`)?.closest('tr');
  const newRow=makeCobroRow(key,idx,{},false);
  if(totalRow) tbody.insertBefore(newRow,totalRow);
  else tbody.appendChild(newRow);
}

function delCobroSelected(key) {
  const chks=[...document.querySelectorAll(`.cobro-row-chk[data-key="${key}"]`)];
  const toDelete=chks.filter(c=>c.checked).map(c=>c.closest('tr'));
  if(!toDelete.length){ setS('Seleccione al menos una fila.','warn'); return; }
  toDelete.forEach(tr=>tr.remove());
  const del=document.getElementById(`cobro-del-${key}`); if(del) del.style.display='none';
  setS(`${toDelete.length} fila(s) eliminada(s).`,'ok');
}

function toggleCobroChk(span) {
  if(!span) return;
  const input=span.closest('label')?.querySelector('input[type=checkbox]');
  if(!input) return;
  input.checked=!input.checked;
  if(input.checked){
    span.style.color='var(--ok)';span.style.borderColor='var(--ok)';span.style.background='var(--ok-bg)';
  } else {
    span.style.color='transparent';span.style.borderColor='var(--g300,#b0b8c4)';span.style.background='#fff';
  }
  const k = input.dataset.key, del = document.getElementById(`cobro-del-${k}`);
  if(del) del.style.display = document.querySelector(`.cobro-row-chk[data-key="${k}"]:checked`) ? '' : 'none';
}

// ── REDIMENSIONAR COLUMNAS cobro-tbl ──
const _COBRO_COL_STORAGE = 'eca_cobro_col_widths';
(function _restoreCobroColWidths() {
  try { window._cobroColWidths = JSON.parse(localStorage.getItem(_COBRO_COL_STORAGE)||'null')||{}; }
  catch(e) { window._cobroColWidths = {}; }
})();

function _applyCobroColWidths() {
  const row = document.getElementById('cobro-thead-row');
  if(!row) return;
  const saved = window._cobroColWidths||{};
  row.querySelectorAll('th[data-cobro-col]').forEach(th => {
    const col = th.dataset.cobroCol;
    if(saved[col]) th.style.width = saved[col]+'px';
  });
}

function _initCobroColResize() {
  const row = document.getElementById('cobro-thead-row');
  if(!row || row.dataset.resizeInit) return;
  row.dataset.resizeInit = '1';
  row.querySelectorAll('.cobro-col-resize').forEach(handle => {
    handle.addEventListener('mousedown', function(e) {
      e.preventDefault(); e.stopPropagation();
      const th = handle.closest('th');
      const col = handle.dataset.col;
      const startX = e.clientX;
      const startW = th.offsetWidth;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      function onMove(ev) {
        const w = Math.max(40, startW + ev.clientX - startX);
        th.style.width = w + 'px';
      }
      function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        if(!window._cobroColWidths) window._cobroColWidths = {};
        window._cobroColWidths[col] = th.offsetWidth;
        try { localStorage.setItem(_COBRO_COL_STORAGE, JSON.stringify(window._cobroColWidths)); } catch(err) {}
      }
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  });
}

// ── Aviso de SPS por correo (Etapa V — Cobro Analisis) ──
function _tipoAnalisisLabelSPS(key) {
  const found = Object.values(AN_TYPES).find(t=>t.key===key);
  return found ? found.label.toUpperCase() : '';
}

function _contextoCorreoSPS() {
  const res = (v('f2-nres')||_lastLoadedRow['Res.']||'').trim();
  const sol = (v('f1-nsol')||_lastLoadedRow['Solicitud']||'').trim();
  const refCPE = res ? `Res. ${res}` : `Solicitud ${sol}`;
  const anio = res
    ? (fmtD(v('f2-fres')||_lastLoadedRow['Fecha Res.']||'').substring(0,4))
    : (fmtD(_lastLoadedRow['Fecha Solicitud']||'').substring(0,4));
  const contraparte = (v('f1-cp1-nombre')||_lastLoadedRow['Contraparte Importacion']||'').trim();
  const primerNombre = contraparte.split(' ')[0]||'Importador';
  const correoReg = (v('f1-cp1-email')||_lastLoadedRow['Email Importacion']||'').trim();
  // Correo de aviso y pago de SPS del importador (Importadores › «Correo Pago SPS»); si no tiene, el de la contraparte del registro.
  const impNom = (v('f1-imp')||_lastLoadedRow['Importador']||'').trim();
  const impRut = String(_lastLoadedRow['Rut']||'').trim();
  const correoImp = (typeof cmailPagoDe==='function') ? cmailPagoDe(impNom, impRut) : '';
  const correo = correoImp || correoReg;
  // Copia: CC propio del importador (Directorio) + copia SAG (Configuración), sin repetir a quien va en «Para».
  const cc = (typeof cmailSpsCc==='function') ? cmailSpsCc(impNom, impRut, correo) : '';
  return {refCPE, anio: anio||new Date().getFullYear(), contraparte, primerNombre, correo, cc};
}

function enviarCorreoSPS(key, i) {
  if(typeof cmailPagoPendiente==='function' && cmailPagoPendiente()){ setS('Leyendo correos de importadores…','warn'); cmailCargarPago().then(()=>enviarCorreoSPS(key,i)); return; }
  const spsInp = document.getElementById(`cobro-sps-${key}-${i}`);
  const sps = (spsInp?.value||'').trim();
  if(!sps){ setS('Ingrese el N° de SPS antes de redactar el aviso.','warn'); return; }
  const {refCPE, anio, primerNombre, correo, cc} = _contextoCorreoSPS();
  if(!correo){ setS('No hay correo de pago SPS del importador ni de Contraparte Importación en Etapa I.','warn'); return; }
  const tipoLabel = _tipoAnalisisLabelSPS(key);
  const asunto = `SPS N°${sps} cobro por ANÁLISIS ${tipoLabel} de CPE ${refCPE} del año ${anio}`;
  const cuerpo =
`Estimado/a Importador/a,\n\n`+
`Junto con saludar, envío correo correspondiente a cobro por ANÁLISIS ${tipoLabel} de CPE ${refCPE} del año ${anio}:\n\n`+
`Se le informa que se ha emitido el cupón adjunto por la SPS N°${sps}.\n\n`+
`- El pago se debe efectuar solamente a través de la página web del portal pagos (https://portalpagos.sag.gob.cl/Account/Login.aspx)\n`+
`- Consultas con respecto a problemas con el uso del portal deberán ser dirigidas al correo de Portal Pagos SAG portalpagos@sag.gob.cl\n\n`+
`Si se tienen consultas respecto a facturas u otro documento, favor dirigirlas al correo de Tesorería Lo Aguirre tesoreria.loaguirre@sag.gob.cl.\n\n`+
`Recuerde siempre revisar la vigencia del valor al momento de efectuar el pago del cupón, ya que los valores pueden variar dependiendo de los servicios y la fecha de emisión de su SPS.\n\n`+
`Nota: adjunte manualmente el cupón de pago y el detalle de la solicitud de prestación de servicios (SPS) correspondientes antes de enviar.\n\n`+
`Saludos cordiales,\n\n`+
`Eduardo Chávez Weisser\n`+
`Ingeniero Agrónomo | Fitopatólogo | MSc\n`+
`Estación de Cuarentena Agrícola (ECA)\n`+
`+56223451861\n\n`+
`Departamento RED SAG de Laboratorios\n`+
`Servicio Agrícola y Ganadero | Ministerio de Agricultura\n`+
`Gobierno de Chile`;
  const mailto = `mailto:${correo}?subject=${encodeURIComponent(asunto)}${typeof cmailParamCc==='function'?cmailParamCc(cc):''}&body=${encodeURIComponent(cuerpo)}`;
  window.location.href = mailto;
}

function marcarAvisoSPS(key, i) {
  const spsInp = document.getElementById(`cobro-sps-${key}-${i}`);
  const sps = (spsInp?.value||'').trim();
  const hid  = document.getElementById(`cobro-aviso-${key}-${i}`);
  const icon = document.getElementById(`cobro-aviso-icon-${key}-${i}`);
  if(!hid||!icon) return;
  const prevAviso = hid.value;
  if(hid.value) {
    showModal('Desmarcar aviso', '¿Confirma que desea quitar el registro de aviso de SPS enviado para esta fila?', ()=>{
      closeModal();
      hid.value='';
      icon.style.color='transparent'; icon.style.borderColor='var(--g300,#b0b8c4)'; icon.style.background='#fff';
      icon.title='Marcar aviso de SPS como enviado';
      markDirty(5); updateCobroStatus(icon.closest('tr'));
      _cobroAvisoReplicar(key, i, '', prevAviso);
    }, 'Desmarcar','btn-err');
    return;
  }
  if(!sps){ setS('Ingrese el N° de SPS antes de marcar el aviso como enviado.','warn'); return; }
  const ahora = new Date().toISOString();
  hid.value = ahora;
  icon.style.color='var(--ok)'; icon.style.borderColor='var(--ok)'; icon.style.background='var(--ok-bg)';
  icon.title = 'Aviso enviado el ' + new Date(ahora).toLocaleString('es-CL');
  markDirty(5); updateCobroStatus(icon.closest('tr'));
  _cobroAvisoReplicar(key, i, ahora, '');
  try { const pb = document.getElementById(`cobro-avpend-${key}-${i}`); if(pb) pb.remove(); } catch(e){}
  setS('Aviso de SPS marcado como enviado.','ok');
}

function enviarCorreoSPSEstadia() {
  if(typeof cmailPagoPendiente==='function' && cmailPagoPendiente()){ setS('Leyendo correos de importadores…','warn'); cmailCargarPago().then(()=>enviarCorreoSPSEstadia()); return; }
  const sps = (document.getElementById('est-sps-0')?.value||'').trim();
  if(!sps){ setS('Ingrese el N° de SPS de estadía antes de redactar el aviso.','warn'); return; }
  const {refCPE, anio, primerNombre, correo, cc} = _contextoCorreoSPS();
  if(!correo){ setS('No hay correo de pago SPS del importador ni de Contraparte Importación en Etapa I.','warn'); return; }
  const asunto = `SPS N°${sps} cobro por ESTADÍA EN ECA de CPE ${refCPE} del año ${anio}`;
  const cuerpo =
`Estimado/a Importador/a,\n\n`+
`Junto con saludar, envío correo correspondiente a cobro por ESTADÍA EN ECA de CPE ${refCPE} del año ${anio}:\n\n`+
`Se le informa que se ha emitido el cupón adjunto por la SPS N°${sps}.\n\n`+
`- El pago se debe efectuar solamente a través de la página web del portal pagos (https://portalpagos.sag.gob.cl/Account/Login.aspx)\n`+
`- Consultas con respecto a problemas con el uso del portal deberán ser dirigidas al correo de Portal Pagos SAG portalpagos@sag.gob.cl\n\n`+
`Si se tienen consultas respecto a facturas u otro documento, favor dirigirlas al correo de Tesorería Lo Aguirre tesoreria.loaguirre@sag.gob.cl.\n\n`+
`Recuerde siempre revisar la vigencia del valor al momento de efectuar el pago del cupón, ya que los valores pueden variar dependiendo de los servicios y la fecha de emisión de su SPS.\n\n`+
`Nota: adjunte manualmente el cupón de pago y el detalle de la solicitud de prestación de servicios (SPS) correspondientes antes de enviar.\n\n`+
`Saludos cordiales,\n\n`+
`Eduardo Chávez Weisser\n`+
`Ingeniero Agrónomo | Fitopatólogo | MSc\n`+
`Estación de Cuarentena Agrícola (ECA)\n`+
`+56223451861\n\n`+
`Departamento RED SAG de Laboratorios\n`+
`Servicio Agrícola y Ganadero | Ministerio de Agricultura\n`+
`Gobierno de Chile`;
  window.location.href = `mailto:${correo}?subject=${encodeURIComponent(asunto)}${typeof cmailParamCc==='function'?cmailParamCc(cc):''}&body=${encodeURIComponent(cuerpo)}`;
  // Registrar automáticamente la fecha de notificación (si aún no existe)
  const _hid  = document.getElementById('est-aviso-0');
  const _icon = document.getElementById('est-aviso-icon-0');
  if (_hid && !_hid.value) {
    const ahora = new Date().toISOString();
    _hid.value = ahora;
    if (_icon) {
      _icon.style.color='var(--ok)'; _icon.style.borderColor='var(--ok)'; _icon.style.background='var(--ok-bg)';
      _icon.title = 'Aviso enviado el ' + new Date(ahora).toLocaleString('es-CL');
    }
    markDirty(6);
    try { const pb = document.getElementById('est-avpend-0'); if(pb) pb.remove(); } catch(e){}
    setS('Aviso de SPS estadía registrado. Guarde para persistir.','ok');
  }
}

function marcarAvisoSPSEstadia() {
  const sps = (document.getElementById('est-sps-0')?.value||'').trim();
  const hid  = document.getElementById('est-aviso-0');
  const icon = document.getElementById('est-aviso-icon-0');
  if(!hid||!icon) return;
  if(hid.value) {
    showModal('Desmarcar aviso', '¿Confirma que desea quitar el registro de aviso de SPS estadía enviado?', ()=>{
      closeModal();
      hid.value='';
      icon.style.color='transparent'; icon.style.borderColor='var(--g300,#b0b8c4)'; icon.style.background='#fff';
      icon.title='Marcar aviso de SPS estadía como enviado';
      markDirty(6);
    }, 'Desmarcar','btn-err');
    return;
  }
  if(!sps){ setS('Ingrese el N° de SPS de estadía antes de marcar el aviso como enviado.','warn'); return; }
  const ahora = new Date().toISOString();
  hid.value = ahora;
  icon.style.color='var(--ok)'; icon.style.borderColor='var(--ok)'; icon.style.background='var(--ok-bg)';
  icon.title = 'Aviso enviado el ' + new Date(ahora).toLocaleString('es-CL');
  markDirty(6);
  try { const pb = document.getElementById('est-avpend-0'); if(pb) pb.remove(); } catch(e){}
  setS('Aviso de SPS estadía marcado como enviado.','ok');
}

function updateCobroTotal(key) {
  // Sum all N° Análisis inputs for this analysis type
  let total=0;
  document.querySelectorAll(`[id^="cobro-nan-${key}-"]`).forEach(inp=>{
    const mm = inp.id.match(new RegExp('cobro-nan-'+key+'-(\\d+)$'));
    const sps = mm ? (document.getElementById(`cobro-sps-${key}-${mm[1]}`)?.value||'') : '';
    if(spsEsNoCobro(sps)) return;
    total += parseInt(inp.value)||0;
  });
  const nanEl=document.getElementById(`cobro-total-nan-${key}`);
  if(nanEl) nanEl.textContent = total ? total : '—';
}

function renderEstadiaTable() {
  const estbody=$('estadia-body'); if(!estbody) return;
  estbody.innerHTML='';

  // Get rows from verif-body where cantReal >= 1
  // Each variedad with real quantity gets its own row
  const verifBody = document.getElementById('verif-body');
  let rows = [];
  if(verifBody && verifBody.children.length) {
    [...verifBody.children].forEach((tr,i)=>{
      const esp     = document.getElementById('ve-'+i)?.value||'';
      const vari    = document.getElementById('vv-'+i)?.value||'';
      const cantReal= parseFloat(document.getElementById('vcr-'+i)?.value||'0')||0;
      // Use N° Plantas Establ. from merged verif column (vnplan-i)
      // nplanEstadia from Material sheet (saved estadía edit) takes priority
      const espData2 = (window._loadedEspData||[]).find(e=>e.especie===esp&&(e.variedad||'')===(vari||''));
      const savedEstadia = espData2?.nplanEstadia;
      const vnplanVal = document.getElementById('vnplan-'+i)?.value||'';
      const nplan = (savedEstadia!==undefined && savedEstadia!=='')
        ? savedEstadia
        : (vnplanVal||String(cantReal));
      if(esp && cantReal >= 1) rows.push({especie:esp, variedad:vari, nplan});
    });
  }
  // Fallback: use getEspecies() if verif-body not populated yet
  if(!rows.length) {
    const esp=getEspecies();
    const seen=new Set();
    esp.filter(e=>e.especie).forEach(e=>{
      if(!seen.has(e.especie+'|'+e.variedad)){
        seen.add(e.especie+'|'+e.variedad);
        rows.push({especie:e.especie, variedad:e.variedad||'', nplan:e.nplan||''});
      }
    });
  }

  if(!rows.length){
    estbody.innerHTML='<tr><td colspan="7" style="color:var(--g400);padding:12px;text-align:center;font-size:12px">Complete material en Etapa III.</td></tr>';
    return;
  }

  const loadedSpsEst  = _lastLoadedRow['SPS estadía']||_lastLoadedRow['SPS estadia']||'';
  const loadedCoreEst = _lastLoadedRow['CORE/Factura3']||'';

  rows.forEach((e,i)=>{
    const tr=document.createElement('tr');
    tr.innerHTML=`
      <td style="text-align:center;padding:4px 6px">
        <label style="cursor:pointer;display:flex;align-items:center;justify-content:center"
          onclick="toggleEstChk(this.querySelector('.est-chk-icon'))">
          <input type="checkbox" class="est-row-chk" data-idx="${i}" style="display:none">
          <span class="est-chk-icon" style="display:inline-flex;align-items:center;justify-content:center;
            width:15px;height:15px;border:1.5px solid var(--g300,#b0b8c4);border-radius:6px;
            background:#fff;font-size:12px;font-family:var(--serif);font-weight:600;color:transparent;transition:all .15s">✓</span>
        </label>
      </td>
      <td style="font-style:italic;padding:5px 8px;text-align:center">${esc(e.especie)}</td>
      <td style="padding:5px 8px;text-align:center">${esc(e.variedad||'—')}</td>
      <td style="padding:5px 8px">
        <input type="number" id="est-n-${i}" value="${esc(e.nplan||'')}"
          style="font-family:var(--mono);text-align:center" oninput="calcTotalEstadia()">
      </td>
      <td style="padding:5px 8px">
        <input type="number" id="est-m-${i}" value="12"
          style="font-family:var(--mono);text-align:center">
      </td>
      <td style="padding:5px 8px;text-align:center">
        <input id="est-sps-${i}" value="${esc(loadedSpsEst)}" placeholder="N° SPS"
          style="font-family:var(--mono);text-align:center;width:100%" oninput="replicarSPSEst(this.value)">
      </td>
      <td style="padding:5px 8px;text-align:center">
        <input id="est-core-${i}" value="${esc(loadedCoreEst)}" placeholder="N° CORE"
          style="font-family:var(--mono);text-align:center;width:100%" oninput="replicarCOREEst(this.value)">
      </td>`;
    estbody.appendChild(tr);
  });
  calcTotalEstadia();
}

function toggleEstChk(span) {
  if(!span) return;
  const input=span.closest('label')?.querySelector('input[type=checkbox]');
  if(!input) return;
  input.checked=!input.checked;
  if(input.checked){
    span.style.color='var(--ok)';span.style.borderColor='var(--ok)';span.style.background='var(--ok-bg)';
  } else {
    span.style.color='transparent';span.style.borderColor='var(--g300,#b0b8c4)';span.style.background='#fff';
  }
}
// Replicate SPS/CORE to all rows of same analysis type

function updateCobroStatus(tr, key, otherVal) {
  if(!tr) return;
  const badge = tr.querySelector('[id^="cobro-status-"]');
  if(!badge) return;
  const spsInp  = tr.querySelector('[id^="cobro-sps-"]');
  const coreInp = tr.querySelector('[id^="cobro-core-"]');
  const spsVal  = spsInp?.value?.trim() || '';
  const hasSps  = !!spsVal;
  const coreVal = coreInp?.value?.trim() || '';
  const hasCoreOk = coreEsValido(coreVal);
  const hasCoreSC = coreEsSinCore(coreVal);
  const noCobro = spsEsNoCobro(spsInp?.value);
  let cls, txt;
  if(noCobro)                    { cls='badge-ok';   txt='No se cobra'; }
  else if(hasSps && hasCoreOk)   { cls='badge-ok';   txt='Cobrado'; }
  else if(hasSps && hasCoreSC)   { cls='badge-ok';   txt='Cobrado s/CORE'; }
  else if(hasSps)                { cls='badge-warn'; txt='Sin CORE'; }
  else if(coreVal)               { cls='badge-warn'; txt='Sin SPS'; }
  else                           { cls='badge-err';  txt='Sin pago'; }
  badge.className = 'badge ' + cls; badge.textContent = txt;
  if(coreInp) coreInp.classList.toggle('cb-falta', hasSps && !noCobro && !hasCoreOk && !hasCoreSC);
  const na = tr.querySelector('[id^="cobro-na-"]');
  if(na) na.style.display = hasSps ? 'none' : '';
  const mail = tr.querySelector('[id^="cobro-mail-"]');
  const aviso = tr.querySelector('[id^="cobro-aviso-"]')?.value || '';
  if(mail) mail.style.visibility = (/\d/.test(spsVal) && !noCobro && !aviso && !hasCoreOk && !hasCoreSC) ? 'visible' : 'hidden';
}

// ── No cobrar SPS de análisis (N/A con justificación) ──
const _NOCOBRO_MOTIVOS = ['Análisis interno', 'Ya analizada en otra oficina', 'Otro'];
function abrirNoCobroSPS(key, i) {
  const inp = document.getElementById(`cobro-sps-${key}-${i}`); if (!inp) return;
  let motivo = 'Análisis interno', detalle = '';
  const cur = String(inp.value || '').trim();
  if (spsEsNoCobro(cur)) {
    const rest = cur.replace(/^\s*n\/a\b\s*[—:–-]*\s*/i, '').trim();
    const mi = _NOCOBRO_MOTIVOS.find(m => m !== 'Otro' && rest.toLowerCase().startsWith(m.toLowerCase()));
    if (mi) { motivo = mi; detalle = rest.slice(mi.length).replace(/^\s*[:—–-]\s*/, '').trim(); }
    else if (rest) { motivo = 'Otro'; detalle = rest; }
  }
  let ov = document.getElementById('nocobro-overlay');
  if (!ov) { ov = document.createElement('div'); ov.id = 'nocobro-overlay'; ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px'; document.body.appendChild(ov); }
  const radios = _NOCOBRO_MOTIVOS.map(m => `<label style="display:flex;gap:8px;align-items:center;padding:3px 0;cursor:pointer"><input type="radio" name="nocobro-m" value="${esc(m)}" ${m === motivo ? 'checked' : ''}> ${esc(m)}</label>`).join('');
  ov.innerHTML = `<div class="win" role="dialog" aria-modal="true" style="max-width:460px">
    <div class="win-h"><div><div class="win-t">No cobrar SPS de análisis</div></div>
      <button type="button" class="win-x" onclick="_nocobroCerrar()" aria-label="Cerrar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button></div>
    <div class="win-b" style="display:flex;flex-direction:column;gap:12px">
      <div><div style="font-weight:600;color:var(--nv);font-size:12px;margin-bottom:6px">Motivo</div>${radios}</div>
      <label style="font-size:12px;font-weight:600;color:var(--nv)">Detalle (oficina u observación)<br>
        <input type="text" id="nocobro-detalle" maxlength="120" value="${esc(detalle)}" placeholder="p. ej. AMB (aeropuerto)" style="width:100%;margin-top:4px;font-size:13px;border:1.5px solid var(--bd);border-radius:6px;padding:6px 8px"></label>
      <div style="font-size:12px;color:var(--g600)">Se guarda en «SPS análisis» como «N/A — motivo». El análisis deja de aparecer como pendiente SPS.</div>
    </div>
    <div class="win-f" style="display:flex;gap:8px;justify-content:flex-end">
      <button class="btn btn-gh btn-sm" onclick="_nocobroCerrar()">Cancelar</button>
      <button class="btn btn-nv btn-sm" onclick="_aplicarNoCobroSPS(${jsq(key)},${i})">Aplicar N/A</button>
    </div></div>`;
}
function _nocobroCerrar() { const ov = document.getElementById('nocobro-overlay'); if (ov) ov.remove(); }
function _aplicarNoCobroSPS(key, i) {
  const sel = document.querySelector('input[name="nocobro-m"]:checked');
  const motivo = sel ? sel.value : 'Análisis interno';
  const det = (document.getElementById('nocobro-detalle')?.value || '').trim();
  const inp = document.getElementById(`cobro-sps-${key}-${i}`); if (!inp) return;
  inp.value = 'N/A — ' + (motivo === 'Otro' ? (det || 'Otro') : (motivo + (det ? ': ' + det : '')));
  _nocobroCerrar();
  if (typeof autoFitInput === 'function') autoFitInput(inp);
  const tr = inp.closest('tr'); updateCobroStatus(tr, key); updateCobroTotal(key);
}

// Read cobro DOM → anRows (called before buildRows)
function syncCobroFromDOM() {
  Object.values(AN_TYPES).forEach(({key})=>{
    const rows = anRows[key]||[];
    // Only sync if cobro table is rendered
    const testCobro = document.querySelector(`[id^="cobro-sps-${key}-"]`);
    if(!testCobro) return; // not rendered — preserve sps/core in anRows
    const grupos = _cobroAgrupar(key);
    document.querySelectorAll(`[id^="cobro-sps-${key}-"]`).forEach(spsInp=>{
      const m = spsInp.id.match(new RegExp('cobro-sps-'+key+'-(\\d+)$'));
      if(!m) return;
      const i   = parseInt(m[1]);
      const sps  = spsInp.value||'';
      const core = document.getElementById(`cobro-core-${key}-${i}`)?.value||'';
      const nAn  = document.getElementById(`cobro-nan-${key}-${i}`)?.value||'';
      const aviso = document.getElementById(`cobro-aviso-${key}-${i}`)?.value||'';
      // Mismo orden de grupos que renderCobroTabs (especie + patógeno + muestreo).
      // SPS, CORE y aviso van a todas las filas del grupo (mismo muestreo);
      // N° de análisis solo se escribe cuando el grupo tiene una sola fila.
      const g = grupos[i]; if(!g) return;
      g.filas.forEach(row=>{ row.sps=sps; row.core=core; row.aviso=aviso; });
      if(nAn && g.filas.length===1) g.filas[0].n_muestras=nAn;
    });
  });
}
function replicarSPSEst(val) {
  // Only replicate within Etapa VI tabla (plantas-body), not Etapa V
  const tb = document.getElementById('plantas-body');
  if(tb) tb.querySelectorAll('[id^="est-sps-"]').forEach(inp=>{ inp.value=val; });
}
function replicarCOREEst(val) {
  const tb = document.getElementById('plantas-body');
  if(tb) tb.querySelectorAll('[id^="est-core-"]').forEach(inp=>{ inp.value=val; });
}
function calcTotalEstadia() {
  let total=0;
  document.querySelectorAll('[id^="est-n-"]').forEach(inp=>{ total+=parseInt(inp.value)||0; });
  const el=document.getElementById('f5-total-plantas');
  if(el) el.textContent = total>0 ? String(total) : '—';
}



// ── ETAPA VI — CIERRE ──
function renderCierreTabs() {
  const tbody=$('plantas-body'); if(!tbody) return;
  tbody.innerHTML='';

  // Guard: if _loadedEspKey is still "__loading__...", data is not ready — show loading state and retry
  const _espKey = window._loadedEspKey||'';
  if(_espKey.startsWith('__loading__')) {
    tbody.innerHTML='<tr><td colspan="9" style="color:var(--g400);padding:16px;font-size:12px;text-align:center">Cargando datos...</td></tr>';
    setTimeout(()=>renderCierreTabs(), 150);
    return;
  }

  // Build rows from _loadedEspData (most reliable — always set on record load)
  // Fallback chain: _loadedEspData → verif-body DOM → getEspecies()
  let rows = [];

  const espData = window._loadedEspData||[];
  if(espData.length) {
    // Primary: use loaded data with saved nplanEstab, nplanBrot and nplanFin
    espData.forEach(e => {
      rows.push({
        especie:    e.especie||'',
        variedad:   e.variedad||'',
        nplanEstab: parseInt(e.nplanEstab||e.nplan||'0')||0,
        nplanBrot:  e.nplanBrot||'',
        nplanFin:   e.nplanFin||'',  // keep raw string — rendering logic handles fallback
        entregaFinal: e.entregaFinal!==false,
      });
    });
  } else {
    // Secondary: read from verif-body DOM if rendered
    const verifBody = document.getElementById('verif-body');
    if(verifBody && verifBody.children.length) {
      let estIdx = 0;
      [...verifBody.children].forEach((_,i) => {
        const esp  = document.getElementById('ve-'+i)?.value||'';
        const vari = document.getElementById('vv-'+i)?.value||'';
        const cantReal = parseFloat(document.getElementById('vcr-'+i)?.value||'0')||0;
        if(!esp) return;
        const nplanEstab = parseInt(document.getElementById('vnplan-'+i)?.value||'0')||0;
        let nplanFin = 0;
        if(cantReal >= 1) { nplanFin = parseInt(document.getElementById('est-n-'+estIdx)?.value||'0')||0; estIdx++; }
        rows.push({especie:esp, variedad:vari, nplanEstab, nplanFin});
      });
    }
    // Tertiary: getEspecies()
    if(!rows.length) {
      getEspecies().filter(e=>e.especie).forEach(e => rows.push({
        especie:e.especie||'', variedad:e.variedad||'',
        nplanEstab:parseInt(e.nplan||'0')||0, nplanFin:parseInt(e.nplan||'0')||0,
      }));
    }
  }

  if(!rows.length) {
    tbody.innerHTML='<tr><td colspan="9" style="color:var(--g400);padding:16px;font-size:12px;text-align:center">Complete la tabla de material en la Etapa I.</td></tr>';
    return;
  }

  // Load saved SPS/CORE Estadía values
  const loadedSpsEst  = _lastLoadedRow['SPS estadía']||_lastLoadedRow['SPS estadia']||'';
  const loadedCoreEst = _lastLoadedRow['CORE/Factura3']||'';
  const loadedAvisoEst = _lastLoadedRow['Fecha Aviso SPS Estadía']||'';

  // Todas las variedades de la solicitud se muestran en el recuento final,
  // incluidas las que no brotaron, no llegaron o no fueron recibidas en la ECA
  // (nEstab=0) — para estas, el recuento final se fuerza a 0 explícito en vez
  // de ocultarlas (antes se excluían del todo, dejando la tabla incompleta).
  const visibleRows = rows.map((e,i) => ({e, i}));

  visibleRows.forEach(({e,i}, visIdx) => {
    const nEstab = e.nplanEstab||0;
    const brot = e.nplanBrot;
    const sinBrote = brot!==undefined && brot!=='' && parseInt(brot)===0;
    const noRecibida = nEstab===0; // no llegó / no fue recibida en la ECA
    // nplanFin: usar valor guardado siempre que exista (incluso 0 explícito, ej. entrega
    // parcial con 0 plantas finales de esa variedad); solo cae a brotadas si nunca se guardó
    const nFin = (e.nplanFin!==undefined && e.nplanFin!=='')
      ? (parseInt(e.nplanFin)||0)
      : ((e.nplanBrot!==undefined && e.nplanBrot!=='' && parseInt(e.nplanBrot)>0)
          ? parseInt(e.nplanBrot) : 0);
    const tr = document.createElement('tr');
    tr.id = 'pf-row-'+i;
    const incChecked = e.entregaFinal!==false;
    if(!incChecked) tr.style.opacity = '0.5';
    const hasSavedFin = e.nplanFin!==undefined && e.nplanFin!=='';
    // Valor a mostrar en el input: si hay valor guardado (incluso 0), mostrarlo tal cual.
    // Si no llegó/no fue recibida (nEstab=0) o no brotó, se fuerza 0 explícito — son
    // desenlaces ya conocidos, no pendientes. Si no hay nada guardado y sigue en proceso
    // (con establecidas >0), se muestra el fallback de brotadas solo cuando es >0, o vacío
    // (pendiente real, no un cero confirmado).
    const nFinDisplay = hasSavedFin ? nFin : ((noRecibida || sinBrote) ? 0 : (nFin>0 ? nFin : ''));
    const nFinCell = '<input type="number" id="pf-'+i+'" value="'+nFinDisplay+'" placeholder="0"'
      +' style="font-family:var(--mono);text-align:center;width:80px" oninput="markDirty(6);calcPlantasTotal();syncPfToEstadia()">';
    const incCell = '<input type="checkbox" id="pf-inc-'+i+'" '+(incChecked?'checked':'')
      +' onchange="toggleFilaEntrega('+i+')" title="Incluir esta variedad en el conteo final y en el Acta de Entrega">';
    tr.innerHTML=`
      <td style="font-style:italic;padding:5px 8px">${esc(e.especie)}</td>
      <td style="padding:5px 8px;text-align:center;font-size:12px;color:var(--g600)">${esc(e.variedad||'—')}</td>
      <td style="font-family:var(--mono);text-align:center;padding:5px 8px">${nEstab||'—'}</td>
      <td style="padding:4px 6px;text-align:center;vertical-align:middle">${nFinCell}</td>
      <td style="padding:4px 6px;text-align:center;vertical-align:middle">${incCell}</td>
      <td style="padding:5px 8px;text-align:center">
        <input id="est-sps-${visIdx}" value="${esc(loadedSpsEst)}" placeholder="N° SPS"
          style="font-family:var(--mono);text-align:center;width:100%"
          oninput="markDirty(6);${visIdx===0?'replicarSPSEst(this.value)':''}">
      </td>
      <td style="padding:5px 6px;text-align:center">${visIdx===0?`
        <input type="hidden" id="est-aviso-0" value="${esc(loadedAvisoEst)}">
        <div style="display:flex;align-items:center;justify-content:center;gap:6px">
          <button type="button" title="Redactar aviso por correo (Outlook)" onclick="enviarCorreoSPSEstadia()"
            style="border:none;background:transparent;cursor:pointer;font-size:15px;line-height:1;padding:2px;color:var(--g500,#6b7688)"><svg class="ic" aria-hidden="true"><use href="#i-mail"/></svg></button>
          <span class="est-aviso-icon" id="est-aviso-icon-0" onclick="marcarAvisoSPSEstadia()"
            title="${loadedAvisoEst?('Aviso enviado el '+new Date(loadedAvisoEst).toLocaleString('es-CL')):'Marcar aviso de SPS estadía como enviado'}"
            style="cursor:pointer;display:inline-flex;align-items:center;justify-content:center;
            width:15px;height:15px;border:1.5px solid;border-radius:6px;font-size:12px;font-family:var(--serif);font-weight:600;transition:all .15s;${loadedAvisoEst?'color:var(--ok);border-color:var(--ok);background:var(--ok-bg)':'color:transparent;border-color:var(--g300,#b0b8c4);background:#fff'}">✓</span>
        </div>${(/\d/.test(String(loadedSpsEst||'')) && !loadedAvisoEst && !loadedCoreEst) ? '<span class="badge badge-warn" id="est-avpend-0" title="SPS de estadía emitida sin aviso al importador" style="margin-top:3px">Sin aviso</span>' : ''}${typeof _spsCobroBadge==='function' ? _spsCobroBadge({sps:loadedSpsEst,core:loadedCoreEst,aviso:loadedAvisoEst,rec:_lastLoadedRow['Fecha Recordatorio SPS Estadía']||'',recn:_lastLoadedRow['N° Recordatorios SPS Estadía']||''},'EST') : ''}`:''}
      </td>
      <td style="padding:5px 8px;text-align:center">
        <input id="est-core-${visIdx}" value="${esc(loadedCoreEst)}" placeholder="N° CORE"
          style="font-family:var(--mono);text-align:center;width:100%"
          oninput="markDirty(6);${visIdx===0?'replicarCOREEst(this.value)':''}">
      </td>
      <td style="padding:4px 6px;text-align:center"><input id="pf-obs-${i}" placeholder="Observaciones..." oninput="markDirty(6)"></td>`;
    tbody.appendChild(tr);
  });

  // Total row (7 cols now)
  const totalTr = document.createElement('tr');
  totalTr.style.cssText = 'background:var(--nv);color:#fff;font-weight:700';
  totalTr.innerHTML=`
    <td colspan="2" style="padding:7px 8px;font-size:12px;letter-spacing:.4px;text-transform:uppercase">Total</td>
    <td style="font-family:var(--mono);text-align:center;padding:7px 8px">—</td>
    <td id="pf-total" style="font-family:var(--mono);text-align:center;padding:7px 8px;font-size:14px">—</td>
    <td></td>
    <td colspan="4"></td>`;
  tbody.appendChild(totalTr);
  calcPlantasTotal();
  actualizarVariedadesPendientes();
}
function toggleFilaEntrega(i) {
  const chk = document.getElementById('pf-inc-'+i);
  const tr  = document.getElementById('pf-row-'+i);
  if(tr) tr.style.opacity = (chk && chk.checked) ? '1' : '0.5';
  markDirty(6);
  calcPlantasTotal();
  syncPfToEstadia();
  actualizarVariedadesPendientes();
}
function actualizarVariedadesPendientes() {
  const box = document.getElementById('pend-var-list');
  if(!box) return;
  const pend = [];
  document.querySelectorAll('[id^="pf-inc-"]').forEach(chk=>{
    if(chk.checked) return;
    const i = chk.id.replace('pf-inc-','');
    const tr = document.getElementById('pf-row-'+i);
    if(!tr) return;
    const esp  = tr.children[0]?.textContent||'';
    const vari = tr.children[1]?.textContent||'';
    pend.push(esp + (vari && vari!=='—' ? ' — '+vari : ''));
  });
  box.textContent = pend.length ? pend.join(' · ') : 'Sin variedades pendientes.';
}

// ── DIRTY STATE TRACKING ──
let _dirtyStages = new Set(); // which stages have unsaved changes
let _lastSavedRecord = null;  // key of last saved record
let _isDirty = false;

function markDirty(stageN) {
  if(!stageN) stageN = currentStage;
  if(!stageN || stageN==='panel' || stageN==='hist' || stageN==='config') return;
  _isDirty = true;
  _dirtyStages.add(stageN);
  // Show banner
  const banner = document.getElementById('unsaved-banner');
  if(banner) banner.classList.add('show');
  _unsavedTxt();
  // Mark dot as dirty for this stage
  const dot = document.getElementById('dot-'+stageN);
  if(dot && !dot.classList.contains('dirty')) {
    dot.dataset.prevClass = dot.className; // save current state
    dot.className = 'sb-dot dirty';
  }
  renderEtapasBar();
}

// FASE 1: si hay cambios sin guardar, el navegador pide confirmación antes de cerrar o recargar la pestaña.
window.addEventListener('beforeunload', ev => { if(_isDirty){ ev.preventDefault(); ev.returnValue=''; } });

function clearDirty() {
  _isDirty = false;
  _dirtyStages.clear();
  const banner = document.getElementById('unsaved-banner');
  if(banner) banner.classList.remove('show');
  // Restore dots to completion state
  updateSidebarDots();
}

// Wire global input/change listener to detect edits
function initDirtyTracking() {
  // Use event delegation on the content area
  const contentEl = document.querySelector('.content');
  if(!contentEl) return;
  ['input','change'].forEach(evt => {
    contentEl.addEventListener(evt, e => {
      // Ignore readonly fields and hidden inputs
      const t = e.target;
      if(t.readOnly || t.type==='hidden' || t.closest('#status-bar')) return;
      markDirty(currentStage);
    }, {passive:true});
  });
}

// ── SIDEBAR STATUS DOTS ──
function setDot(n, state, tip) {
  const el = document.getElementById('dot-'+n);
  if(!el) return;
  el.className = 'sb-dot ' + state;
  const tips = {
    ok:    tip?.ok    || 'Completo',
    warn:  tip?.warn  || 'Incompleto — faltan campos',
    empty: tip?.empty || 'Sin datos'
  };
  el.title = tips[state] || '';
  renderEtapasBar();
}

function updateSidebarDots() {
  const val = id => (document.getElementById(id)?.value||'').trim();

  // I — Solicitud
  const hasNsol = !!val('f1-nsol');
  const hasImp  = !!val('f1-imp');
  const hasPais = !!val('f1-pais');
  setDot(1, (hasNsol && hasImp && hasPais) ? 'ok' : (hasNsol || hasImp) ? 'warn' : 'empty', {
    ok:    'Solicitud completa',
    warn:  'Faltan: ' + [!hasNsol&&'N° Solicitud', !hasImp&&'Importador', !hasPais&&'País Origen'].filter(Boolean).join(', '),
    empty: 'Sin datos — ingrese N° Solicitud, Importador y País'
  });

  // II — Resolución
  const hasRes    = !!val('f2-nres');
  const hasEstado = !!val('f2-estado');
  setDot(2, hasRes ? 'ok' : hasEstado ? 'warn' : 'empty', {
    ok:    'Resolución registrada',
    warn:  'Falta N° Resolución',
    empty: 'Sin resolución ingresada'
  });

  // III — Ingreso ECA
  const hasFing = !!val('f3-fing');
  const hasCub  = !!val('f3-cub');
  setDot(3, (hasFing && hasCub) ? 'ok' : (hasFing || hasCub) ? 'warn' : 'empty', {
    ok:    'Ingreso ECA registrado',
    warn:  'Faltan: ' + [!hasFing&&'Fecha Ingreso', !hasCub&&'Cubículo'].filter(Boolean).join(', '),
    empty: 'Sin datos de ingreso ECA'
  });

  // IV — Análisis: verde si alguna fila tiene folio, naranja si hay filas sin folio
  const allAn = Object.values(anRows).flat().filter(a => a.patogeno||a.especie);
  const hasAnalisis = allAn.length > 0;
  const hasCompleto = allAn.some(a => a.folio || a.resultado);
  setDot(4, !hasAnalisis ? 'empty' : hasCompleto ? 'ok' : 'warn', {
    ok:    'Análisis con folio/resultado registrado',
    warn:  allAn.length + ' análisis sin folio ni resultado',
    empty: 'Sin análisis cargados'
  });

  // V — Cobro: verde si alguna fila cobro tiene SPS+CORE, naranja si hay filas sin SPS
  const cobroRows = document.querySelectorAll('[id^="cobro-sps-"]');
  const hasCobro  = cobroRows.length > 0;
  const cobroPago = [...cobroRows].some(el => el.value?.trim());
  setDot(5, !hasCobro ? 'empty' : cobroPago ? 'ok' : 'warn', {
    ok:    'SPS registrado en cobro',
    warn:  'Análisis sin número SPS',
    empty: 'Sin datos de cobro'
  });

  // VI — Recuento: verde si hay filas en plantas-body con valor > 0
  const pfRows = document.querySelectorAll('[id^="pf-"]');
  const hasPf  = pfRows.length > 0;
  const pfVal  = [...pfRows].some(el => parseInt(el.value||'0') > 0);
  setDot(6, !hasPf ? 'empty' : pfVal ? 'ok' : 'warn', {
    ok:    'Plantas finales registradas',
    warn:  'N° Plantas Finales en cero',
    empty: 'Sin datos de recuento'
  });

  // VII — Término: verde si tiene N° res. término, naranja si solo fecha
  const hasNrest  = !!val('f6-nrest');
  const hasFrterm = !!val('f6-frterm');
  setDot(7, hasNrest ? 'ok' : hasFrterm ? 'warn' : 'empty', {
    ok:    'Resolución de término registrada',
    warn:  'Fecha de término sin N° resolución',
    empty: 'Sin resolución de término'
  });
}

function calcNplanEstab() {
  let totalNplan = 0, totalVar = 0;
  document.querySelectorAll('[id^="vnplan-"]').forEach(inp => {
    const val = parseInt(inp.value)||0;
    totalNplan += val;
    if(val > 0) totalVar++;
  });
  const nplanEl = document.getElementById('f3-nplan');
  const nvarEl  = document.getElementById('f3-nvar');
  if(nplanEl) nplanEl.value = totalNplan || '';
  if(nvarEl)  nvarEl.value  = totalVar  || '';
  renderConsolidadoEspecies();
}

function calcPlantasTotal() {
  let total = 0;
  document.querySelectorAll('[id^="pf-"]').forEach(inp => {
    if(inp.id === 'pf-total' || inp.id.startsWith('pf-obs') || inp.id.startsWith('pf-inc')) return;
    const i = inp.id.replace('pf-','');
    const chk = document.getElementById('pf-inc-'+i);
    if(chk && !chk.checked) return;
    total += parseInt(inp.value)||0;
  });
  const el = document.getElementById('pf-total');
  if(el) el.textContent = total || '—';
  // Also update f6-total-fin for buildRows
  const tf = document.getElementById('f6-total-fin');
  if(tf) tf.value = total||'';
  calcTotalFin();
}


function syncPfToEstadia() {
  // Copy N° Plantas Finales (pf-{i}) → N° Plantas in Cobro Estadía (est-n-{i})
  document.querySelectorAll('[id^="pf-"]').forEach(pfInp => {
    if (pfInp.id === 'pf-total' || pfInp.id.startsWith('pf-obs') || pfInp.id.startsWith('pf-inc')) return;
    const i = pfInp.id.replace('pf-', '');
    const estEl = document.getElementById('est-n-' + i);
    if (estEl && pfInp.value !== '') estEl.value = pfInp.value;
  });
}

function calcTotalFin() {
  let total=0;
  document.querySelectorAll('[id^="pfin-n-"]').forEach(inp=>{ total+=parseInt(inp.value)||0; });
  sv('f6-total-fin', total>0?String(total):'');
}

function updateStatusBadge() {
  const stat=v('f6-stat');
  const badge=$('status-badge-display'); if(!badge) return;
  if(!stat){ badge.style.display='none'; return; }
  badge.style.display='inline-block';
  const map={'Entregada':'badge-ok','No Recibida':'badge-err','A destruir':'badge-warn','Destruida':'badge-err','No Prosperó':'badge-err','Perdida':'badge-err'};
  badge.className='badge '+(map[stat]||'badge-nv');
  badge.textContent=stat;
}

// ── TIMELINE ──
// TL_ITEMS: main hitos + collapsible sub-items per analysis type
const TL_MAIN = [
  {id:'tl-solicitud',   label:'Solicitud recibida',       field:'f1-fech-rec'},
  {id:'tl-resolucion',  label:'Resolucion emitida',       field:'f2-fres'},
  {id:'tl-ingreso',     label:'Ingreso ECA',              field:'f3-fing'},
  {id:'tl-injertacion', label:'Injertacion / Plantacion', field:'f3-finj'},
  // Individual collapsible per analysis type
  {id:'tl-an-v', label:'Analisis Virologico',    collapsible:true, anKey:'V',
   children:[{id:'tl-ccaa-v',label:'CCAA',anKey:'V'},{id:'tl-tdm-v',label:'TDM',anKey:'V',tdm:true},{id:'tl-sps-v',label:'SPS',anKey:'V',sps:true},{id:'tl-core-v',label:'CORE',anKey:'V',core:true}]},
  {id:'tl-an-h', label:'Analisis Micologico',    collapsible:true, anKey:'H',
   children:[{id:'tl-ccaa-h',label:'CCAA',anKey:'H'},{id:'tl-tdm-h',label:'TDM',anKey:'H',tdm:true},{id:'tl-sps-h',label:'SPS',anKey:'H',sps:true},{id:'tl-core-h',label:'CORE',anKey:'H',core:true}]},
  {id:'tl-an-b', label:'Analisis Bacteriologico',collapsible:true, anKey:'B',
   children:[{id:'tl-ccaa-b',label:'CCAA',anKey:'B'},{id:'tl-tdm-b',label:'TDM',anKey:'B',tdm:true},{id:'tl-sps-b',label:'SPS',anKey:'B',sps:true},{id:'tl-core-b',label:'CORE',anKey:'B',core:true}]},
  {id:'tl-an-f', label:'Analisis Fitoplasma',    collapsible:true, anKey:'F',
   children:[{id:'tl-ccaa-f',label:'CCAA',anKey:'F'},{id:'tl-tdm-f',label:'TDM',anKey:'F',tdm:true},{id:'tl-sps-f',label:'SPS',anKey:'F',sps:true},{id:'tl-core-f',label:'CORE',anKey:'F',core:true}]},
  {id:'tl-an-e', label:'Analisis Entomologico',  collapsible:true, anKey:'E',
   children:[{id:'tl-ccaa-e',label:'CCAA',anKey:'E'},{id:'tl-tdm-e',label:'TDM',anKey:'E',tdm:true},{id:'tl-sps-e',label:'SPS',anKey:'E',sps:true},{id:'tl-core-e',label:'CORE',anKey:'E',core:true}]},
  {id:'tl-an-n', label:'Analisis Nematologico',  collapsible:true, anKey:'N',
   children:[{id:'tl-ccaa-n',label:'CCAA',anKey:'N'},{id:'tl-tdm-n',label:'TDM',anKey:'N',tdm:true},{id:'tl-sps-n',label:'SPS',anKey:'N',sps:true},{id:'tl-core-n',label:'CORE',anKey:'N',core:true}]},
  {id:'tl-levant',  label:'Levantamiento estimado', field:'f3-flev'},
  {id:'tl-recuento',label:'Recuento / Estadia',     collapsible:true,
   children:[{id:'tl-sps-est',label:'SPS Estadia',spsEst:true},{id:'tl-core-est',label:'CORE Estadia',coreEst:true}]},
  {id:'tl-firma',   label:'A firma Res. Termino',   field:null},
  {id:'tl-termino', label:'Res. Termino firmada',   field:'f6-frterm'},
  {id:'tl-entrega', label:'Entrega / Cierre',       field:'f6-fent'},
];

function toggleTimeline() {
  const tl  = document.getElementById('timeline');
  const btn = document.getElementById('tl-collapse-btn');
  if(!tl) return;
  const collapsed = tl.classList.toggle('collapsed');
  if(btn) btn.innerHTML = collapsed ? '&lsaquo;&lsaquo;' : '&rsaquo;&rsaquo;';
  // Also adjust content max-width
  const content = document.querySelector('.content');
  if(content) content.style.maxWidth = '';
}

// Manual overrides: key = item.id, value = true (forced done) / false (forced undone) / undefined (auto)
let _tlOverrides = {};

function toggleTlItem(id) {
  const el=$(id); if(!el) return;
  const cur = el.classList.contains('done');
  _tlOverrides[id] = !cur;
  // Apply visually
  el.classList.toggle('done', !cur);
  el.classList.toggle('active', false);
  // Re-run active marker
  let foundActive=false;
  TL_MAIN.forEach(item=>{
    const e=$(item.id); if(!e) return;
    e.classList.remove('active');
    if(!foundActive && !e.classList.contains('done')){ e.classList.add('active'); foundActive=true; }
  });
}

function initTimeline() {
  const body=$('tl-body'); if(!body) return;
  _tlOverrides = {};
  body.innerHTML='';
  TL_MAIN.forEach(item=>{
    const div=document.createElement('div');
    div.className='tl-item'; div.id=item.id;
    // Analysis items: hidden by default, shown only if anRows has data for that key
    if(item.anKey) div.style.display='none';
    // Build children HTML inside tl-info
    let childrenHtml='';
    if(item.collapsible && item.children) {
      childrenHtml=`<div id="${item.id}-children" data-open="0"
        style="display:none;margin-top:6px;border-left:2px solid var(--g200);padding-left:10px">`;
      item.children.forEach(c=>{
        childrenHtml+=`
        <div class="tl-item tl-sub" id="${c.id}" style="padding:4px 0;gap:8px;align-items:flex-start">
          <div class="tl-dot" style="width:12px;height:12px;flex-shrink:0;margin-top:2px;cursor:pointer" onclick="toggleTlItem(${jsq(c.id)})" title="Marcar/desmarcar"></div>
          <div style="flex:1;min-width:0">
            <div class="tl-label" style="font-size:12px;white-space:normal;line-height:1.3">${c.label}</div>
            <div class="tl-date" id="${c.id}-date" style="font-size:11px;margin-top:1px;color:var(--g400)">—</div>
          </div>
        </div>`;
      });
      childrenHtml+='</div>';
    }
    div.innerHTML=`
      <div class="tl-dot" style="flex-shrink:0;cursor:pointer" onclick="toggleTlItem(${jsq(item.id)})" title="Marcar/desmarcar manualmente"></div>
      <div class="tl-info" style="flex:1;min-width:0">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:4px">
          <div class="tl-label" style="white-space:normal;line-height:1.3;flex:1">
            ${item.label}
            ${item.collapsible?`<span id="${item.id}-count" style="font-size:11px;color:var(--g400);font-weight:400;display:block"></span>`:''}
          </div>
          ${item.collapsible?`<button onclick="event.stopPropagation();toggleTlSection(${jsq(item.id)})" 
            id="${item.id}-toggle"
            style="background:none;border:1px solid var(--g200);border-radius:6px;cursor:pointer;
                   font-size:11px;color:var(--g500);padding:1px 5px;flex-shrink:0;line-height:1.4"
            title="Expandir/colapsar">▶</button>`:''}
        </div>
        <div class="tl-date" id="${item.id}-date" style="margin-top:2px">—</div>
        ${childrenHtml}
      </div>`;
    body.appendChild(div);
  });
}

function toggleTlSection(id) {
  const children = document.getElementById(id+'-children');
  const btn      = document.getElementById(id+'-toggle');
  if(!children) return;
  const isOpen = children.dataset.open === '1';
  if(isOpen) {
    children.style.display = 'none';
    children.dataset.open  = '0';
    if(btn) btn.textContent = '▶';
  } else {
    children.style.display = 'block';
    children.dataset.open  = '1';
    if(btn) btn.textContent = '▼';
  }
}

function updateTimeline(res, year, rows) {
  const r=rows?.[0]||_lastLoadedRow||{};
  const FIELD_TO_COL = {
    'f1-fech-rec': 'Fecha Recepcion',
    'f2-fres':     'Fecha Res.',
    'f3-fing':     'Fecha de Ingreso',
    'f3-finj':     'Fecha Injertación',
    'f3-flev':     'Fecha aprox. Levant.',
    'f6-frterm':   'Fecha Res.4',
    'f6-fent':     'Entregada'
  };
  function getTlDate(item) {
    if(!item.field) return '';
    const domVal = v(item.field);
    if(domVal) return fmtD(domVal);
    const col = FIELD_TO_COL[item.field];
    return col ? fmtD(r[col]||'') : '';
  }
  TL_MAIN.forEach(item=>{
    const el=$(item.id); if(!el) return;
    const dateEl=$(`${item.id}-date`);
    let date=getTlDate(item);
    let doneCount=0, totalCount=0;

    // Analysis items: show only if anRows has at least one row for that key
    if(item.anKey) {
      const hasRows = (anRows[item.anKey]||[]).filter(a=>a.patogeno||a.especie).length > 0;
      el.style.display = hasRows ? 'flex' : 'none';
      if(!hasRows) return; // skip further processing
    }

    // Special case: tl-firma
    if(item.id==='tl-firma') {
      const firmaVal = v('f6-afirma') || r['A Firma Res. Termino'] || r['A firma'] || '';
      const firmaDone = firmaVal && firmaVal !== 'Pendiente Envío a Firma';
      date = firmaDone ? firmaVal : '';
    }

    // Update children for collapsible items
    if(item.collapsible && item.children) {
      let lastDate='';
      item.children.forEach(c=>{
        const cel=$(c.id); if(!cel) return;
        const cdateEl=$(`${c.id}-date`);
        let cdate='';
        if(c.anKey) {
          const anList=anRows[c.anKey]||[];
          if(c.tdm) cdate=anList.map(a=>a.tdm||a.tdm_est).filter(Boolean).sort().pop()||'';
          else if(c.sps) cdate=anList.map(a=>a.sps).filter(Boolean).sort().pop()||'';
          else if(c.core) cdate=anList.map(a=>a.core).filter(Boolean).sort().pop()||'';
          else cdate=anList.map(a=>a.ccaa_real||a.ccaa_est).filter(Boolean).sort().pop()||'';
        } else if(c.spsEst) cdate=v('f5-sps-est')||r['SPS estadía']||r['SPS estadia']||'';
        else if(c.coreEst) cdate=v('f5-core-est')||r['CORE/Factura3']||'';
        // Apply manual override for child
        const childOverride = _tlOverrides[c.id];
        const childDone = childOverride !== undefined ? childOverride : !!cdate;
        if(cdateEl) cdateEl.textContent=cdate||'—';
        cel.classList.toggle('done',childDone);
        cel.classList.remove('active');
        totalCount++; if(childDone){ doneCount++; if(cdate) lastDate=cdate; }
      });
      if(doneCount===totalCount && totalCount>0) {
        date = lastDate || 'Completo';
      } else if(doneCount>0) {
        date = '';
      }
      const countEl=$(`${item.id}-count`);
      if(countEl&&totalCount>0) countEl.textContent=`(${doneCount}/${totalCount})`;
    }

    // Apply manual override for main item
    const override = _tlOverrides[item.id];
    const isDone = override !== undefined ? override : !!date;
    if(dateEl) dateEl.textContent=date ? fmtDisplay(date) : '—';
    el.classList.toggle('done',isDone);
    el.classList.remove('active');
  });
  // Mark first visible undone item as active
  let foundActive=false;
  TL_MAIN.forEach(item=>{
    const el=$(item.id); if(!el||el.style.display==='none') return;
    if(!foundActive&&!el.classList.contains('done')){ el.classList.add('active'); foundActive=true; }
  });
}

// ── HISTORIAL ──
let _histAllRows=[];
function filterHist() {
  if(!gsData.length) return;
  const q=(v('hq')||'').toLowerCase();
  const est=v('hest'),hres=v('hres'),stat=v('hstat');
  let rows=gsData.filter(r=>{
    const t=[r['Importador'],r['Especie'],r['Res.'],r['Solicitud'],r['Patógenos'],r['Origen']].join(' ').toLowerCase();
    if(q&&!t.includes(q)) return false;
    if(est&&(r['Estado Análisis']||r['Estado Analisis']||'')!==est) return false;
    if(hres&&(r['Resultado']||'')!==hres) return false;
    if(stat&&(r['Status']||'')!==stat) return false;
    return true;
  });
  if(_histSortCol) {
    rows=[...rows].sort((a,b)=>{
      const av=String(a[_histSortCol]||''),bv=String(b[_histSortCol]||'');
      const an=parseFloat(av),bn=parseFloat(bv);
      return ((!isNaN(an)&&!isNaN(bn))?an-bn:av.localeCompare(bv,'es',{numeric:true}))*_histSortDir;
    });
  }
  _histAllRows=rows;
  _histPage=0;
  renderHist(rows);
}

function renderHist(rows) {
  const tb=$('ht-body'); if(!tb) return;
  const _np=Math.max(1,Math.ceil(rows.length/_HIST_PAG));
  if(_histPage>=_np) _histPage=_np-1;
  const _d=_histPage*_HIST_PAG, _h=Math.min(rows.length,_d+_HIST_PAG);
  const hi=$('h-info'); if(hi) hi.textContent=rows.length?`${rows.length.toLocaleString('es-CL')} filas de análisis`:'0 filas';
  const hp=$('h-pager');
  if(hp) hp.innerHTML = rows.length>_HIST_PAG ? `<span>Mostrando <b>${(_d+1).toLocaleString('es-CL')}–${_h.toLocaleString('es-CL')}</b> de <b>${rows.length.toLocaleString('es-CL')}</b></span><button class="btn btn-gh btn-sm" onclick="_histIr(-1)" ${_histPage?'':'disabled'}>Anterior</button><button class="btn btn-gh btn-sm" onclick="_histIr(1)" ${_histPage<_np-1?'':'disabled'}>Siguiente</button>` : '';
  if(!rows.length){tb.innerHTML='<tr><td colspan="17" style="text-align:center;padding:20px;color:var(--g400)">Sin resultados</td></tr>';return;}
  buildHistHeaders();
  const hidden=_histHiddenCols;
  const cs=(key)=>hidden.has(key)?'display:none':'';
  tb.innerHTML='';
  rows.slice(_d,_h).forEach(r=>{
    const tr=document.createElement('tr');
    const res=String(r['Res.']||'').trim();
    const yr=fmtD(r['Fecha Res.']||'').substring(0,4);
    tr.innerHTML=`
      <td data-col="#" style="${cs('#')};font-family:var(--mono);font-size:12px;color:var(--g400)">${r['#']||''}</td>
      <td data-col="Solicitud" style="${cs('Solicitud')};font-family:var(--mono);font-weight:700">${r['Solicitud']||''}</td>
      <td data-col="Res." style="${cs('Res.')};font-family:var(--mono)">${res}</td>
      <td data-col="Importador" style="${cs('Importador')};max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${r['Importador']||''}">${r['Importador']||''}</td>
      <td data-col="Especie" style="${cs('Especie')};font-style:italic;font-size:12px">${r['Especie']||''}</td>
      <td data-col="Origen" style="${cs('Origen')}">${r['Origen']||''}</td>
      <td data-col="Año de Ingreso" style="${cs('Año de Ingreso')};text-align:center;font-family:var(--mono)">${r['Año de Ingreso']||''}</td>
      <td data-col="Cubículo" style="${cs('Cubículo')};text-align:center;font-weight:600">${r['Cubículo']||r['Cubiculo']||''}</td>
      <td data-col="Análisis" style="${cs('Análisis')};font-size:12px">${r['Análisis']||r['Analisis']||''}</td>
      <td data-col="Patógenos" style="${cs('Patógenos')};font-size:12px;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${r['Patógenos']||r['Patogenos']||''}</td>
      <td data-col="SPS análisis" style="${cs('SPS análisis')};font-family:var(--mono);font-size:12px;text-align:center">${r['SPS análisis']||r['SPS analisis']||'—'}</td>
      <td data-col="CORE/Factura" style="${cs('CORE/Factura')};font-family:var(--mono);font-size:12px;text-align:center">${r['CORE/Factura']||'—'}</td>
      <td data-col="SPS estadía" style="${cs('SPS estadía')};font-family:var(--mono);font-size:12px;text-align:center">${r['SPS estadía']||r['SPS estadia']||'—'}</td>
      <td data-col="CORE/Factura3" style="${cs('CORE/Factura3')};font-family:var(--mono);font-size:12px;text-align:center">${r['CORE/Factura3']||'—'}</td>
      <td data-col="Estado Análisis" style="${cs('Estado Análisis')}">${statBadge(r['Estado Análisis']||r['Estado Analisis']||'')}</td>
      <td data-col="Resultado" style="${cs('Resultado')}">${resBadge(r['Resultado']||'')}</td>
      <td data-col="Status" style="${cs('Status')}">${statusBadge(r['Status']||'')}</td>`;
    tr.onclick=()=>{
      const rrows=gsData.filter(x=>{
        if(String(x['Res.']||'').trim()!==res) return false;
        return !yr||fmtD(x['Fecha Res.']||'').substring(0,4)===yr;
      });
      if(typeof _rzAbrirFilas === 'function') _rzAbrirFilas(rrows.length?rrows:_filasDelRegistro(r)); else cargarFilaMulti(rrows.length?rrows:[r]);
    };
    tb.appendChild(tr);
  });
  const ico=$('hsort-Solicitud');
  if(ico&&!ico.className.includes('desc')) ico.className='hist-sort-ico desc';
  makeHistResizable();
}

function statBadge(v){const m={'Analizada':'badge-ok','Pendiente':'badge-warn','En analisis':'badge-warn','Sin sintomas':'badge-gd'};return`<span class="badge ${m[v]||'badge-nv'}">${v||'—'}</span>`;}
function resBadge(v){const m={'Negativo':'badge-ok','Positivo':'badge-err','N/A':'badge-gd'};return`<span class="badge ${m[v]||''}">${v||'—'}</span>`;}
function statusBadge(v){const m={'Entregada':'badge-ok','A destruir':'badge-err','No Recibida':'badge-warn'};return`<span class="badge ${m[v]||'badge-nv'}">${v||'En proceso'}</span>`;}

let _histHeadersBuilt=false;
const HIST_COLS=[
  {key:'#',label:'#',filter:'none'},
  {key:'Solicitud',label:'Solicitud',filter:'text'},
  {key:'Res.',label:'Resolucion',filter:'text'},
  {key:'Importador',label:'Importador',filter:'text'},
  {key:'Especie',label:'Especie',filter:'text'},
  {key:'Origen',label:'Pais',filter:'text'},
  {key:'Año de Ingreso',label:'Año Ing.',filter:'text'},
  {key:'Cubículo',label:'Cubiculo',filter:'text'},
  {key:'Análisis',label:'Analisis',filter:'text'},
  {key:'Patógenos',label:'Patogeno',filter:'text'},
  {key:'SPS análisis',label:'SPS Anal.',filter:'sps',group:'pagos'},
  {key:'CORE/Factura',label:'CORE Anal.',filter:'sps',group:'pagos'},
  {key:'SPS estadía',label:'SPS Est.',filter:'sps',group:'pagos'},
  {key:'CORE/Factura3',label:'CORE Est.',filter:'sps',group:'pagos'},
  {key:'Estado Análisis',label:'Estado',filter:'select',opts:['Analizada','En analisis','No Analizada','Pendiente','Sin sintomas'],group:'resultado'},
  {key:'Resultado',label:'Resultado',filter:'select',opts:['N/A','Negativo','Positivo','Reservado'],group:'resultado'},
  {key:'Status',label:'Status',filter:'select',opts:['A destruir','Entregada','Liberada','No Recibida'],group:'resultado'},
];

// Track collapsed groups
const _colGroupState = {pagos: false, resultado: false};

function buildHistHeaders() {
  const thead=$('hist-thead'); if(!thead||_histHeadersBuilt) return;
  _histHeadersBuilt=true;
  const tr=document.createElement('tr');
  let lastGroup=null;
  HIST_COLS.forEach(col=>{
    // Insert group toggle header before first col of a new group
    if(col.group && col.group!==lastGroup) {
      lastGroup=col.group;
      const gth=document.createElement('th');
      gth.colSpan=HIST_COLS.filter(c=>c.group===col.group).length;
      gth.className='hist-col-group-toggle';
      gth.dataset.group=col.group;
      const groupLabel=col.group==='pagos'?'SPS / CORE':col.group==='resultado'?'Estado / Resultado / Status':'';
      const isCollapsed=_colGroupState[col.group];
      gth.innerHTML=`<div class="hist-th-inner"><div class="hist-th-label" onclick="toggleColGroup(${jsq(col.group)})">
        <span class="hist-col-group-label">${groupLabel}</span>
        <span id="grp-toggle-${col.group}" style="font-size:12px;color:var(--gd)">${isCollapsed?'▶':'▼'}</span>
      </div></div>`;
      // We'll insert group header in a separate row - simpler: just mark cols
    }
    const th=document.createElement('th');
    th.className='hist-th-r';
    th.dataset.col=col.key;
    if(col.group) { th.dataset.group=col.group; if(_colGroupState[col.group]) th.style.display='none'; }
    let filterHtml='';
    if(col.filter==='text') filterHtml=`<div class="hist-th-filter"><input id="hcol-${col.key}" placeholder="${col.label}..." oninput="filterHist()"></div>`;
    else if(col.filter==='select') filterHtml=`<div class="hist-th-filter"><select id="hcol-${col.key}" onchange="filterHist()"><option value="">${col.label}...</option>${col.opts.map(o=>`<option>${o}</option>`).join('')}</select></div>`;
    else if(col.filter==='sps') filterHtml=`<div class="hist-th-filter"><select id="hcol-${col.key}" onchange="filterHist()"><option value="">Todos</option><option value="__con__">Con</option><option value="__sin__">Sin</option></select></div>`;
    // Add group toggle button on first col of group
    const isFirstInGroup=col.group&&HIST_COLS.filter(c=>c.group===col.group)[0].key===col.key;
    const groupToggleBtn=isFirstInGroup?`<button onclick="toggleColGroup(${jsq(col.group)})" style="background:none;border:none;cursor:pointer;color:var(--gd);font-size:12px;padding:0 2px;margin-left:auto" id="grp-btn-${col.group}">▼</button>`:'';
    th.innerHTML=`<div class="hist-th-inner"><div class="hist-th-label" onclick="sortHist(${jsq(col.key)})"><span>${col.label}</span>${groupToggleBtn}<span class="hist-sort-ico" id="hsort-${col.key}"></span></div>${filterHtml}</div>`;
    tr.appendChild(th);
  });
  thead.innerHTML=''; thead.appendChild(tr);
  buildColToggle();
}

function toggleColGroup(group) {
  _colGroupState[group]=!_colGroupState[group];
  const collapsed=_colGroupState[group];
  // Toggle header cells
  document.querySelectorAll(`th[data-group="${group}"]`).forEach(th=>{
    th.style.display=collapsed?'none':'';
  });
  // Toggle body cells
  document.querySelectorAll(`td[data-col]`).forEach(td=>{
    const col=HIST_COLS.find(c=>c.key===td.dataset.col);
    if(col&&col.group===group) td.style.display=collapsed?'none':'';
  });
  // Update toggle button
  const btn=document.getElementById(`grp-btn-${group}`);
  if(btn) btn.textContent=collapsed?'▶':'▼';
}

function buildColToggle() {
  const wrap=$('col-toggle-wrap'); if(!wrap) return;
  wrap.innerHTML='';
  HIST_COLS.forEach(col=>{
    const btn=document.createElement('button');
    btn.className='hist-col-btn'; btn.dataset.col=col.key;
    btn.textContent=col.label;
    btn.onclick=()=>toggleHistCol(col.key);
    wrap.appendChild(btn);
  });
}

function toggleHistCol(k) {
  if(_histHiddenCols.has(k)) _histHiddenCols.delete(k); else _histHiddenCols.add(k);
  const btn=document.querySelector(`.hist-col-btn[data-col="${k}"]`);
  if(btn) btn.classList.toggle('hidden',_histHiddenCols.has(k));
  document.querySelectorAll(`[data-col="${k}"]`).forEach(el=>{ el.style.display=_histHiddenCols.has(k)?'none':''; });
}

function sortHist(col) {
  if(col==='#') return;
  _histSortDir=_histSortCol===col?_histSortDir*-1:1;
  _histSortCol=col;
  document.querySelectorAll('.hist-sort-ico').forEach(e=>e.className='hist-sort-ico');
  const ico=$('hsort-'+col); if(ico) ico.className='hist-sort-ico '+(_histSortDir===1?'asc':'desc');
  filterHist();
}

function limpiarFiltrosHist() {
  ['hq','hest','hres','hstat'].forEach(id=>{ const e=$(id); if(e) e.value=''; });
  HIST_COLS.forEach(col=>{ const e=$(`hcol-${col.key}`); if(e) e.value=''; });
  filterHist();
}

function makeHistResizable() {
  const table=$('hist-table-main'); if(!table) return;
  table.querySelectorAll('th.hist-th-r').forEach(th=>{
    if(th._ri) return; th._ri=true;
    const h=document.createElement('div');
    h.style.cssText='position:absolute;right:0;top:0;height:100%;width:5px;cursor:col-resize;z-index:10;background:rgba(0,108,184,.15)';
    th.appendChild(h);
    let sx,sw;
    h.addEventListener('mousedown',e=>{
      sx=e.pageX;sw=th.offsetWidth;
      document.body.style.cursor='col-resize';
      document.body.style.userSelect='none';
      const mv=e2=>th.style.width=Math.max(50,sw+e2.pageX-sx)+'px';
      const up=()=>{ document.body.style.cursor=''; document.body.style.userSelect=''; document.removeEventListener('mousemove',mv); document.removeEventListener('mouseup',up); };
      document.addEventListener('mousemove',mv); document.addEventListener('mouseup',up);
      e.preventDefault(); e.stopPropagation();
    });
  });
}

function descargarExcelHistorial() {
  const rows=_histAllRows; if(!rows.length){ setS('Sin datos.','warn'); return; }
  const cols=[];
  HIST_COLS.forEach(c=>{
    if(c.key==='#') return;
    cols.push(c.key);
    if(c.key==='Solicitud') cols.push('Año Solicitud');
    if(c.key==='Res.') cols.push('Año Resolución');
  });
  const cellVal = (r,c) => {
    if(c==='Año Solicitud') return fmtD(r['Fecha Solicitud']||'').substring(0,4);
    if(c==='Año Resolución') return fmtD(r['Fecha Res.']||'').substring(0,4);
    return r[c];
  };
  _xlsxDescargar(cols, rows.map(r=>cols.map(c=>cellVal(r,c))), 'Filas de análisis', 'ECA filas de analisis '+hoyLocalISO());
  setS(`${rows.length} filas exportadas a Excel.`,'ok');
}

// ── PANEL CONSULTA ──


function cargarFichaPanel(res,yr,sol) {
  let rows;
  if(res) {
    rows=gsData.filter(r=>{
      if(String(r['Res.']||'').trim()!==res) return false;
      if(!yr) return true;
      const rYr=fmtD(r['Fecha Res.']||'').substring(0,4);
      return !rYr||rYr===yr;
    });
    // Fallback: if no rows found with year filter, load all with this res number
    if(!rows.length) rows=gsData.filter(r=>String(r['Res.']||'').trim()===res);
  } else if(sol) {
    rows=gsData.filter(r=>String(r['Solicitud']||'').trim()===sol && !String(r['Res.']||'').trim());
  }
  if(rows&&rows.length) cargarFilaMulti(rows);
  try { if(typeof accessToken!=='undefined' && accessToken) _cargarDetecciones(_sisvegIdRegistro()); } catch(e){}
}

function buscarPanel() {
  if(!gsData.length){setS('Conecte Google Sheets.','warn');return;}
  const resVal  = (document.getElementById('pb-res')?.value||'').trim();
  const anioRes = (document.getElementById('pb-anio-res')?.value||'').trim();
  const solVal  = (document.getElementById('pb-sol')?.value||'').trim();
  const texto   = (document.getElementById('pb-texto')?.value||'').toLowerCase().trim();
  const anioIng = (document.getElementById('pb-anio-ing')?.value||'').trim();
  const anioSol = (document.getElementById('pb-anio-sol')?.value||'').trim();

  if(!resVal&&!solVal&&!texto&&!anioRes&&!anioIng&&!anioSol){
    setS('Ingrese al menos un criterio de búsqueda.','warn'); return;
  }

  const seen=new Set(); const found=[];
  gsData.forEach(r=>{
    const rRes=String(r['Res.']||'').trim();
    const rSol=String(r['Solicitud']||'').trim();
    const key=rRes?rRes:('__sinres__'+rSol);
    if(seen.has(key)) return;
    if(resVal && rRes!==resVal) return;
    if(anioRes && fmtD(r['Fecha Res.']||'').substring(0,4)!==anioRes) return;
    if(solVal && rSol!==solVal) return;
    if(anioIng && String(r['Año de Ingreso']||r['Ano de Ingreso']||'').trim()!==anioIng) return;
    if(anioSol && fmtD(r['Fecha Solicitud']||'').substring(0,4)!==anioSol) return;
    if(texto){
      const t=[r['Importador'],r['Especie'],r['Variedades'],r['Res.'],r['Solicitud'],r['Status']].join(' ').toLowerCase();
      if(!t.includes(texto)) return;
    }
    seen.add(key); found.push(r);
  });

  if(!found.length){setS('Sin resultados para los criterios ingresados.','warn');return;}

  // Búsqueda por N° de Resolución / Solicitud: NO abre la ficha; localiza la fila
  // dentro de la lista, la remarca y baja hasta ella.
  if(resVal||solVal){ _panelLocalizar(found); return; }

  const pThead=$('panel-thead'),pTbody=$('panel-tbody');
  if(!pThead||!pTbody) return;
  _sortPanelFound(found);
  pThead.innerHTML = _panelThead();
  _panelRowsBuild(found, pTbody);
  found.forEach(r => {
    if(r['Año de Ingreso'] && r['Año de Ingreso'].trim()) return;
    const rRes=String(r['Res.']||'').trim(), rSol=String(r['Solicitud']||'').trim();
    const allR=gsData.filter(x=>rRes?String(x['Res.']||'').trim()===rRes:String(x['Solicitud']||'').trim()===rSol);
    const best=allR.map(x=>x['Año de Ingreso']||fmtD(x['Fecha de Ingreso']||'').substring(0,4)||fmtD(x['Fecha Res.']||'').substring(0,4)||fmtD(x['Fecha Ing. Solicitada']||'').substring(0,4)||'').find(y=>y&&y.trim())||'';
    if(best) r['Año de Ingreso']=best;
  });
  window._lastPanelFound = found;
  setS(`${found.length} registro(s) encontrado(s).`,'ok');
}

function _panelKey(r){ const a=String(r['Res.']||'').trim(); return a ? 'R|'+a+'|'+fmtD(r['Fecha Res.']||'').substring(0,4) : 'S|'+String(r['Solicitud']||'').trim(); }
function _panelLocalizar(found) {
  const pThead=$('panel-thead'), pTbody=$('panel-tbody');
  if(!pThead||!pTbody) return;
  if(!window._lastPanelFoundRaw || !window._lastPanelFoundRaw.length) buscarPanelDefault();
  const base = window._lastPanelFoundRaw || [];
  const byKey = new Map(); base.forEach(r=>byKey.set(_panelKey(r), r));
  // Asegurar que los registros buscados estén en la lista (aunque estén fuera de la ventana de años)
  const objetivo = found.map(r=>byKey.get(_panelKey(r)) || r);
  objetivo.forEach(r=>{ if(!byKey.has(_panelKey(r))) byKey.set(_panelKey(r), r); });
  const merged = [...byKey.values()];
  let lista = _applyColFilters(merged);
  const enLista = new Set(lista.map(_panelKey));
  objetivo.forEach(r=>{ if(!enLista.has(_panelKey(r))){ lista.push(r); enLista.add(_panelKey(r)); } });
  window._lastPanelFound = lista;
  _sortPanelFound(lista);
  pThead.innerHTML = _panelThead();
  _panelRowsBuild(lista, pTbody);
  const trs = [...pTbody.rows].filter(tr=>objetivo.some(r=>{
    const rr=String(r['Res.']||'').trim(), ss=String(r['Solicitud']||'').trim();
    return rr ? tr.dataset.res===rr : (tr.dataset.sol===ss && !tr.dataset.res);
  }));
  if(!trs.length){ setS('No se pudo ubicar la fila en la lista.','warn'); return; }
  trs.forEach(tr=>tr.classList.add('panel-hit'));
  trs[0].scrollIntoView({behavior:'smooth', block:'center'});
  setS(`Registro localizado${trs.length>1?' ('+trs.length+' coincidencias)':''}.`,'ok');
}

function limpiarBusqueda() {
  ['pb-res','pb-anio-res','pb-sol','pb-anio-ing','pb-anio-sol','pb-texto','pb-q'].forEach(id=>{const e=$(id);if(e) e.value='';});
  _pbQ=''; window._panelColFilters={};
  buscarPanelDefault();
}

// ── GUARDAR ──
// Fecha/hora actual en formato 'DD-MM-YYYY HH:MM' (mismo formato que las
// columnas de traza del portal) — usado para timbrar cambios de badge/estado
// hechos desde index_v2 (Guardar, Aprobar, Rechazar).
function _nowStrSAG() {
  const d = new Date();
  const p = n => String(n).padStart(2,'0');
  return `${p(d.getDate())}-${p(d.getMonth()+1)}-${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

