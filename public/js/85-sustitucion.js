// ══════════════════════════════════════════════════════════════════════════
//  NUEVA SOLICITUD POR VENCIMIENTO · TRAZABILIDAD  (17-11-2026)
//  Cuando la resolución venció sin recepción de material, el importador
//  repite la solicitud (misma información, mismo ingreso). Este módulo deja
//  el vínculo entre ambas y lo muestra en Etapa I/II, Búsqueda, Resumen y
//  Calidad de datos.
//
//  Columnas nuevas de Detalle (solo en la solicitud NUEVA, al final de la hoja):
//    Tipo Solicitud · Sustituye a Sol. · Sustituye a Res. · Motivo Sustitución ·
//    Vínculo Sustitución (Declarado por el importador / Confirmado por SAG).
//  «Sustituida por», N.º de intento y Caso se calculan, no se guardan.
//
//  Se carga después de 83-estado-calidad.js y se engancha envolviendo
//  funciones existentes (estadoCuarentena, buildRows, cargarFilaMulti, doSave,
//  limpiarFormSilent, goStage, _buildPanelCell, _colRawValue, _applyColFilters,
//  _rzHtmlRes, _rzHtmlSol, _rzTexto, _cqProblemasGrupo).
// ══════════════════════════════════════════════════════════════════════════
(function(){
'use strict';

const TIPO_NUEVA = 'Nueva por vencimiento';
const MOT_VENC   = 'Resolución vencida sin recepción';
const COL = { tipo:'Tipo Solicitud', sol:'Sustituye a Sol.', res:'Sustituye a Res.', mot:'Motivo Sustitución', vin:'Vínculo Sustitución' };

const S   = x => String(x == null ? '' : x).trim();
const esc = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const nImp = x => S(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const pk  = (imp, sol) => nImp(imp) + '|' + S(sol);
const fv  = (rows, c) => { for(const r of (rows || [])){ const v = S(r && r[c]); if(v) return v; } return ''; };
const el  = id => document.getElementById(id);
const anioDe = r => fmtD((r && r['Fecha Res.']) || '').substring(0, 4);
const ordinal = n => n + '.º';
const hoyISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

// ── Índice de vínculos (se recalcula cuando gsData cambia) ──────────────────
let _ix = null, _ixSrc = null, _ixLen = -1;
function indice(){
  if(_ix && _ixSrc === gsData && _ixLen === gsData.length) return _ix;
  const nuevas = new Map();
  gsData.forEach(r => {
    if(S(r[COL.tipo]) !== TIPO_NUEVA) return;
    const solAnt = S(r[COL.sol]);
    if(!solAnt) return;
    const k = pk(r['Importador'], r['Solicitud']);
    let i = nuevas.get(k);
    if(!i){
      i = { sol:S(r['Solicitud']), imp:S(r['Importador']), res:'', anio:'', solAnt, resAnt:S(r[COL.res]), motivo:S(r[COL.mot]) || MOT_VENC, vinculo:S(r[COL.vin]) || 'Declarado' };
      nuevas.set(k, i);
    }
    if(!i.res && S(r['Res.'])){ i.res = S(r['Res.']); i.anio = anioDe(r); }
  });
  const porAnt = new Map();
  nuevas.forEach(i => { const k = pk(i.imp, i.solAnt); if(!porAnt.has(k)) porAnt.set(k, []); porAnt.get(k).push(i); });
  _ix = { nuevas, porAnt }; _ixSrc = gsData; _ixLen = gsData.length;
  return _ix;
}
// Vínculo de la solicitud NUEVA (a qué sustituye) o null
function susDe(rows){
  const r = (rows || []).find(Boolean); if(!r) return null;
  return indice().nuevas.get(pk(r['Importador'], r['Solicitud'])) || null;
}
// Solicitudes NUEVAS que sustituyen a este registro (lista, confirmadas primero) o null
function susPor(rows){
  const r = (rows || []).find(Boolean); if(!r) return null;
  const l = indice().porAnt.get(pk(r['Importador'], r['Solicitud']));
  if(!l || !l.length) return null;
  return l.slice().sort((a, b) => (b.vinculo === 'Confirmado') - (a.vinculo === 'Confirmado'));
}
function intentoDe(imp, sol){
  let n = 1, cur = S(sol), g = 0;
  while(g++ < 20){ const i = indice().nuevas.get(pk(imp, cur)); if(!i) break; n++; cur = i.solAnt; }
  return n;
}
// Cadena del caso: lista de solicitudes de la primera a la última
function cadena(imp, sol){
  const ix = indice(); let first = S(sol), g = 0; const vis = new Set();
  while(g++ < 20){ const i = ix.nuevas.get(pk(imp, first)); if(!i || vis.has(first)) break; vis.add(first); first = i.solAnt; }
  const out = [first]; let cur = first; g = 0;
  while(g++ < 20){
    const nx = (ix.porAnt.get(pk(imp, cur)) || []).slice().sort((a, b) => (b.vinculo === 'Confirmado') - (a.vinculo === 'Confirmado'))[0];
    if(!nx || out.includes(nx.sol)) break;
    out.push(nx.sol); cur = nx.sol;
  }
  return out;
}
function filasDeSol(imp, sol){ return gsData.filter(x => S(x['Solicitud']) === S(sol) && nImp(x['Importador']) === nImp(imp)); }
function resLabel(res, anio){ return res ? res + (anio ? '/' + anio : '') : ''; }
function fechaVenc(rows){
  const r0 = (rows || []).find(r => S(r['Res.'])) || (rows || [])[0];
  let iso = ''; try { iso = _plazoVigenciaISO(r0) || ''; } catch(e){}
  return iso;
}
function dmy(iso){ return iso ? (typeof fmtDisplay === 'function' ? fmtDisplay(iso) : iso) : ''; }

// ── Elegibilidad: resolución vencida, sin recepción, sin sustituta ──────────
const _estBase = window.estadoCuarentena;
function elegible(rows){
  if(!rows || !rows.length) return false;
  if(!fv(rows, 'Res.') || fv(rows, 'Fecha de Ingreso')) return false;
  const e = _estBase(rows);
  if(!e || (e.k !== 'ven' && e.k !== 'vig') || e.motivo) return false;
  const r0 = rows.find(r => S(r['Res.'])) || rows[0];
  let venc = false; try { venc = _resolucionVencidaSinRecibir(r0); } catch(e2){}
  if(!venc) return false;
  const p = susPor(rows);
  return !(p && p.length);
}
function candidatas(imp, excluirSol){
  const out = [], vis = new Set();
  gsData.forEach(r => {
    if(nImp(r['Importador']) !== nImp(imp)) return;
    const res = S(r['Res.']); if(!res) return;
    const an = anioDe(r), k = res + '|' + an, sol = S(r['Solicitud']);
    if(vis.has(k) || sol === S(excluirSol)) return;
    vis.add(k);
    const rows = gsData.filter(x => S(x['Res.']) === res && anioDe(x) === an);
    if(!elegible(rows)) return;
    out.push({ sol, res, anio:an, venc:fechaVenc(rows), esp:(typeof _rzEsps === 'function' ? _rzEsps(rows) : []).join(', ') });
  });
  return out.sort((a, b) => String(b.venc).localeCompare(String(a.venc)));
}

// ── Estado: la solicitud vencida queda «Cerrada · Res. vencida · sustituida» ─
window.estadoCuarentena = function(rows){
  const e = _estBase(rows);
  try {
    if(e && (e.k === 'ven' || e.k === 'vig') && !e.motivo){
      const p = susPor(rows);
      if(p && p.some(i => i.vinculo === 'Confirmado')){
        return { k:'cer', label:_EQ_DEF.cer.l + ' · Res. vencida · sustituida', cls:_EQ_DEF.cer.c, motivo:'Res. vencida · sustituida', filtro:e.filtro };
      }
    }
  } catch(err){}
  return e;
};

// ── Estilos ────────────────────────────────────────────────────────────────
(function(){
  if(el('sus-css')) return;
  const st = document.createElement('style'); st.id = 'sus-css';
  st.textContent =
    '.sus-chip{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;line-height:1.5;padding:1px 7px;border-radius:6px;border:1px solid;cursor:pointer;white-space:nowrap;background:none;font-family:inherit}' +
    '.sus-nv{color:#005691;background:#EAF2F8;border-color:#B9D3E6}.sus-ve{color:#B45309;background:#FEF3E2;border-color:#F1D29B}' +
    '.sus-or{color:#64748B;font-size:11px}' +
    '.sus-card{margin-bottom:12px}.sus-card .sus-t{font-size:14px;font-weight:700;color:#0F172A;margin-bottom:8px;padding-bottom:6px;border-bottom:2px solid #005691}' +
    '.sus-row{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:flex-end}.sus-row .ff{min-width:150px}' +
    '.sus-row input[readonly]{background:#F1F5F9;font-family:var(--mono)}.sus-int{font-family:var(--mono);font-weight:700;color:#005691}' +
    '.sus-note{font-size:12px;color:#64748B;margin-top:6px}' +
    '.sus-ban{display:flex;gap:12px;align-items:center;flex-wrap:wrap;border:1px solid #F1D29B;background:#FEF3E2;border-radius:10px;padding:10px 14px;margin:10px 0;font-size:13px;color:#0F172A}' +
    '.sus-ban.inf{border-color:#B9D3E6;background:#EAF2F8}.sus-ban b{font-weight:700}.sus-ban .sus-sp{flex:1}' +
    '.sus-tl{display:flex;flex-direction:column;gap:8px;font-size:12px;color:#0F172A}.sus-tl>div{border-left:3px solid #B9D3E6;padding:2px 0 2px 10px}.sus-tl>div.act{border-left-color:#005691;background:#F5F9FC}' +
    '.sus-tl .m{font-family:var(--mono)}.sus-tl .g{color:#64748B}.sus-tl button{background:none;border:none;color:#005691;font-weight:700;cursor:pointer;padding:0;font-family:var(--mono);font-size:12px;text-decoration:underline}' +
    '.sus-tb{width:100%;border-collapse:collapse;font-size:12px}.sus-tb th{text-align:left;color:#64748B;font-weight:600;padding:4px 6px;border-bottom:1px solid #E2E8F0}.sus-tb td{padding:5px 6px;border-bottom:1px solid #F1F5F9;vertical-align:middle}.sus-tb .m{font-family:var(--mono)}';
  document.head.appendChild(st);
})();

// ── Navegación a la ficha de otra solicitud ────────────────────────────────
window.susAbrir = function(res, anio, sol){
  try { if(typeof _rzAbrirRS === 'function') _rzAbrirRS(S(res), S(anio), S(res) ? '' : S(sol), 'Trazabilidad'); } catch(e){ console.warn('susAbrir', e); }
};
function argsAnt(i){ // argumentos para abrir la solicitud sustituida
  const m = S(i.resAnt).match(/^(\d+)(?:\/(\d{4}))?$/);
  return m ? [m[1], m[2] || '', ''] : ['', '', i.solAnt];
}
function argsNueva(i){ // argumentos para abrir la solicitud nueva
  return i.res ? [i.res, i.anio, ''] : ['', '', i.sol];
}
const inl = a => "susAbrir('" + a.map(x => esc(x)).join("','") + "')";
const lblAnt   = i => S(i.resAnt) ? 'Res. ' + i.resAnt : 'Sol. ' + i.solAnt;
const lblNueva = i => i.res ? 'Res. ' + resLabel(i.res, i.anio) : 'Sol. ' + i.sol;

// ══ ETAPA I: bloque «Origen de la solicitud» ═══════════════════════════════
let _sigCargada = '';   // firma del vínculo tal como está guardado
function firma(){
  const t = (el('sus-tipo') || {}).value || '';
  return t === TIPO_NUEVA ? [t, (el('sus-sol') || {}).value || '', (el('sus-vin-v') || {}).value || ''].join('|') : '';
}
function asegurarBloqueF1(){
  if(el('sus-f1')) return el('sus-f1');
  const stage = el('stage-1'); if(!stage) return null;
  const card = stage.querySelector('.card'); if(!card) return null;
  const b = document.createElement('div'); b.className = 'card sus-card'; b.id = 'sus-f1';
  b.innerHTML =
    '<div class="sus-t">Origen de la solicitud</div>' +
    '<div class="sus-row">' +
      '<div class="ff"><label class="lbl" for="sus-tipo">Tipo de solicitud</label><select id="sus-tipo"><option value="">Original</option><option value="' + TIPO_NUEVA + '">' + TIPO_NUEVA + '</option></select></div>' +
      '<div class="ff sus-x"><label class="lbl" for="sus-sol">Sustituye a Sol.</label><select id="sus-sol"></select></div>' +
      '<div class="ff sus-x"><label class="lbl" for="sus-res">Sustituye a Res.</label><input id="sus-res" readonly style="width:130px"></div>' +
      '<div class="ff sus-x"><label class="lbl" for="sus-venc">Venció</label><input id="sus-venc" readonly style="width:110px"></div>' +
      '<div class="ff sus-x"><label class="lbl" for="sus-mot">Motivo</label><select id="sus-mot"><option>' + MOT_VENC + '</option></select></div>' +
      '<div class="ff sus-x"><label class="lbl">N.º de intento</label><div class="sus-int" id="sus-int">—</div></div>' +
      '<div class="ff sus-x"><label class="lbl">Vínculo</label><div id="sus-vin" style="font-size:13px">—</div><input type="hidden" id="sus-vin-v"></div>' +
      '<div class="ff sus-x"><button type="button" class="btn btn-gh btn-sm" id="sus-conf" style="display:none" onclick="susConfirmarVinculo()">Confirmar vínculo</button></div>' +
    '</div>' +
    '<div class="sus-note sus-x" id="sus-nota"></div>';
  card.parentNode.insertBefore(b, card);
  el('sus-tipo').addEventListener('change', () => { if(el('sus-tipo').value === TIPO_NUEVA && !el('sus-vin-v').value) el('sus-vin-v').value = 'Confirmado'; refrescarF1(true); marcarSucio(); });
  el('sus-sol').addEventListener('change', () => { el('sus-vin-v').value = 'Confirmado'; refrescarF1(false); marcarSucio(); });
  const imp = el('f1-imp'); if(imp) imp.addEventListener('change', () => refrescarF1(true));
  return b;
}
function marcarSucio(){ try { if(typeof markDirty === 'function') markDirty(); else if(typeof setDirty === 'function') setDirty(); } catch(e){} }

// Rellena el selector «Sustituye a Sol.» según el importador y deja los campos coherentes
function refrescarF1(recargarLista){
  const b = asegurarBloqueF1(); if(!b) return;
  const nueva = el('sus-tipo').value === TIPO_NUEVA;
  b.querySelectorAll('.sus-x').forEach(x => { x.style.display = nueva ? '' : 'none'; });
  if(!nueva){ return; }
  const imp = (el('f1-imp') || {}).value || '';
  const sel = el('sus-sol'), actual = sel.value || sel.dataset.sel || '';
  if(recargarLista !== false || !sel.options.length){
    const lista = candidatas(imp, (el('f1-nsol') || {}).value);
    const opts = ['<option value="">— Seleccionar —</option>'];
    const vistos = new Set();
    lista.forEach(c => { vistos.add(c.sol); opts.push('<option value="' + esc(c.sol) + '" data-res="' + esc(resLabel(c.res, c.anio)) + '" data-venc="' + esc(c.venc) + '">Sol. ' + esc(c.sol) + ' · Res. ' + esc(resLabel(c.res, c.anio)) + '</option>'); });
    if(actual && !vistos.has(actual)) opts.push('<option value="' + esc(actual) + '" data-res="' + esc(sel.dataset.res || '') + '" data-venc="' + esc(sel.dataset.venc || '') + '">Sol. ' + esc(actual) + (sel.dataset.res ? ' · Res. ' + esc(sel.dataset.res) : '') + '</option>');
    sel.innerHTML = opts.join('');
    sel.value = actual;
  }
  const o = sel.options[sel.selectedIndex];
  if(o && o.value){ el('sus-res').value = o.dataset.res || ''; el('sus-venc').value = dmy(o.dataset.venc || ''); sel.dataset.res = o.dataset.res || ''; sel.dataset.venc = o.dataset.venc || ''; }
  else { el('sus-res').value = ''; el('sus-venc').value = ''; }
  sel.dataset.sel = sel.value;
  const nSol = (el('f1-nsol') || {}).value || '';
  el('sus-int').textContent = sel.value ? ordinal(intentoDe(imp, sel.value) + 1) + ' (calculado)' : '—';
  const vin = el('sus-vin-v').value || 'Confirmado';
  el('sus-vin').textContent = vin === 'Declarado' ? 'Declarado por el importador' : 'Confirmado por SAG';
  el('sus-vin').style.color = vin === 'Declarado' ? '#B45309' : '#0F172A';
  el('sus-conf').style.display = vin === 'Declarado' ? '' : 'none';
  el('sus-nota').textContent = sel.value && o && o.dataset.res
    ? 'La placa «Sustituye a Res. ' + o.dataset.res + '» aparece en Búsqueda, Resumen, informes y portal. Si se cambia la solicitud sustituida, se actualiza sola.'
    : 'Elija la solicitud cuya resolución venció sin recepción.';
}

// Carga el bloque desde el registro abierto (columnas guardadas)
function cargarF1(r){
  const b = asegurarBloqueF1(); if(!b) return;
  const nueva = !!r && S(r[COL.tipo]) === TIPO_NUEVA && S(r[COL.sol]);
  el('sus-tipo').value = nueva ? TIPO_NUEVA : '';
  const sel = el('sus-sol'); sel.innerHTML = '';
  if(nueva){
    sel.dataset.sel = S(r[COL.sol]); sel.dataset.res = S(r[COL.res]);
    const ant = filasDeSol(r['Importador'], r[COL.sol]);
    sel.dataset.venc = fechaVenc(ant);
    el('sus-vin-v').value = S(r[COL.vin]) || 'Declarado';
  } else { sel.dataset.sel = ''; sel.dataset.res = ''; sel.dataset.venc = ''; el('sus-vin-v').value = ''; }
  refrescarF1(true);
  _sigCargada = firma();
}
function reiniciarF1(){
  if(!el('sus-f1')) return;
  el('sus-tipo').value = ''; el('sus-sol').innerHTML = ''; el('sus-sol').dataset.sel = ''; el('sus-vin-v').value = '';
  refrescarF1(true); _sigCargada = '';
}

// Escritura en Detalle de todas las filas de una solicitud (por importador)
async function filasSheet(imp, sol){
  const rows = await fetchAllRows();
  const h = rows[0] || [], iS = h.indexOf('Solicitud'), iI = h.indexOf('Importador'), out = [];
  for(let i = 1; i < rows.length; i++){
    if(S(rows[i][iS]) === S(sol) && nImp(rows[i][iI]) === nImp(imp)) out.push(i + 1);
  }
  return out;
}
async function escribirVinculo(imp, sol, valores){
  await ensureToken();
  const filas = await filasSheet(imp, sol);
  if(!filas.length) throw new Error('No se encontraron filas de la Sol. ' + sol + ' en Detalle.');
  await _escribirColumnasFilas(filas, valores);
  return filas.length;
}
window.susConfirmarVinculo = async function(){
  const imp = (el('f1-imp') || {}).value || '', sol = (el('f1-nsol') || {}).value || '';
  el('sus-vin-v').value = 'Confirmado'; refrescarF1(false);
  const guardada = filasDeSol(imp, sol).length > 0;
  if(!guardada){ marcarSucio(); setS('Vínculo confirmado. Presione Guardar para dejarlo registrado.', 'ok'); return; }
  try {
    await escribirVinculo(imp, sol, { [COL.vin]:'Confirmado' });
    await registrarEventoHistorial(sol, '', imp, 'Vínculo de sustitución confirmado por SAG (sustituye a Sol. ' + (el('sus-sol').value || '') + ')', 'SAG interno');
    _sigCargada = firma(); setS('Vínculo confirmado.', 'ok'); recargar();
  } catch(e){ if(/401/.test(e.message)) accessToken = null; setS('Error confirmando el vínculo: ' + e.message, 'err'); }
};

// Valores que se guardan con la solicitud
function valoresF1(){
  if(!el('sus-tipo')) return null;
  if(el('sus-tipo').value !== TIPO_NUEVA) return { [COL.tipo]:'', [COL.sol]:'', [COL.res]:'', [COL.mot]:'', [COL.vin]:'' };
  return { [COL.tipo]:TIPO_NUEVA, [COL.sol]:el('sus-sol').value || '', [COL.res]:el('sus-res').value || '', [COL.mot]:(el('sus-mot') || {}).value || MOT_VENC, [COL.vin]:el('sus-vin-v').value || 'Confirmado' };
}
const _buildRows = window.buildRows;
window.buildRows = function(nsol, imp){
  const rows = _buildRows(nsol, imp);
  let v = null;
  try { v = valoresF1(); } catch(e){ console.warn('sustitución: buildRows', e); }
  if(v && v[COL.tipo] === TIPO_NUEVA && !v[COL.sol]){ goStage(1); throw new Error('Indique a qué solicitud sustituye (Etapa I › Origen de la solicitud) o cambie el tipo a «Original».'); }
  if(v) rows.forEach(r => Object.assign(r, v));
  return rows;
};
// Al guardar por primera vez (o al cambiar) el vínculo: deja el evento en ambas fichas
const _doSave = window.doSave;
window.doSave = async function(rows, isUpdate, res, nsol, eventoSAG){
  const antes = firma(), cargada = _sigCargada;
  const imp = (rows && rows[0] && rows[0]['Importador']) || '';
  const out = await _doSave.apply(this, arguments);
  try {
    if(antes && antes !== cargada){
      const solAnt = (el('sus-sol') || {}).value || '', resAnt = (el('sus-res') || {}).value || '';
      const nres = (resAnt.match(/^(\d+)/) || [])[1] || '';
      await registrarEventoHistorial(nsol, res || '', imp, 'Nueva solicitud por vencimiento · sustituye a Sol. ' + solAnt + (resAnt ? ' (Res. ' + resAnt + ')' : ''), 'SAG interno');
      await registrarEventoHistorial(solAnt, nres, imp, 'Sustituida por la Sol. ' + nsol + ' (resolución vencida sin recepción)', 'SAG interno');
      _sigCargada = antes;
    }
  } catch(e){ console.warn('sustitución: historial', e); }
  return out;
};

// ══ ETAPA II: aviso y botón «Crear nueva solicitud por vencimiento» ════════
function filasActivas(){
  try { if(typeof _activeRes !== 'undefined' && _activeRes){ const r = getRowsForKey(_activeRes); if(r.length) return r; } } catch(e){}
  return (typeof _lastLoadedRow !== 'undefined' && _lastLoadedRow && Object.keys(_lastLoadedRow).length) ? [_lastLoadedRow] : [];
}
function renderE2(){
  const stage = el('stage-2'); if(!stage) return;
  let b = el('sus-e2');
  if(!b){ b = document.createElement('div'); b.id = 'sus-e2'; const sh = stage.querySelector('.sec-h'); if(sh) sh.insertAdjacentElement('afterend', b); else stage.insertBefore(b, stage.firstChild); }
  const rows = filasActivas();
  let html = '';
  try {
    if(rows.length){
      const p = susPor(rows);
      if(p && p.length){
        const i = p[0];
        html = '<div class="sus-ban inf"><span><b>Sustituida por la ' + esc(lblNueva(i)) + '.</b> La resolución venció sin recepción de material y el importador presentó una solicitud nueva' + (i.vinculo === 'Confirmado' ? '.' : ' (vínculo declarado, pendiente de confirmar).') + '</span><span class="sus-sp"></span><button type="button" class="btn btn-gh btn-sm" onclick="' + inl(argsNueva(i)) + '">Ver solicitud nueva</button></div>';
      } else if(elegible(rows)){
        const r0 = rows.find(r => S(r['Res.'])) || rows[0];
        html = '<div class="sus-ban"><span><b>Res. vencida · sin recepción.</b> Res. ' + esc(resLabel(S(r0['Res.']), anioDe(r0))) + ' · venció ' + esc(dmy(fechaVenc(rows))) + '. Corresponde una solicitud nueva con la misma información.</span><span class="sus-sp"></span><button type="button" class="btn btn-nv btn-sm" onclick="susCrearNueva()">Crear nueva solicitud por vencimiento</button></div>';
      }
    }
  } catch(e){ console.warn('sustitución: E2', e); }
  b.innerHTML = html; b.style.display = html ? '' : 'none';
}
window.susCrearNueva = function(){
  const rows = filasActivas();
  if(!elegible(rows)){ setS('Esta solicitud no cumple las condiciones: debe tener resolución vencida, sin recepción y sin otra solicitud que la sustituya.', 'warn'); return; }
  const r0 = rows.find(r => S(r['Res.'])) || rows[0];
  showModal('Crear nueva solicitud por vencimiento',
    'Se prepara la Sol. N° ' + calcNextSol() + ' con la misma información de la Sol. ' + S(r0['Solicitud']) + ' (Res. ' + resLabel(S(r0['Res.']), anioDe(r0)) + '): importador, proveedor, país de origen, especies, variedades y cantidades. No se copian fechas de resolución, recepción, cubículo, análisis ni cobro. Revise y presione Guardar: recién entonces queda el vínculo en ambas fichas y la solicitud vencida pasa a «Cerrada · Res. vencida · sustituida».',
    async () => { closeModal(); try { await prepararNueva(rows); } catch(e){ console.error(e); setS('No se pudo preparar la solicitud nueva: ' + e.message, 'err'); } },
    'Crear', 'btn-nv');
};
const KEEP = ['Importador','Rut','Origen','Proveedor','Ciudad Proveedor','Representante','Nombre Representante','RUT Representante','Uso','Cod. Registro Vivero','Req Frio','Horas Frio','Pto Ingreso','Contraparte Importacion','Tel Importacion','Email Importacion','Contraparte Territorial','Tel Territorial','Email Territorial','N° Plantas'];
async function prepararNueva(rows){
  const r0 = rows.find(r => S(r['Res.'])) || rows[0];
  const res = S(r0['Res.']), solAnt = S(r0['Solicitud']), an = anioDe(r0), imp = S(r0['Importador']);
  const venc = fechaVenc(rows);
  let mat = []; try { mat = await loadMaterialForRecord(res, solAnt); } catch(e){}
  const base = {}; KEEP.forEach(c => { base[c] = S(r0[c]); });
  const hoy = dmy(hoyISO());
  base['Solicitud'] = String(calcNextSol()); base['Fecha Solicitud'] = hoy; base['Fecha Recepcion'] = hoy;
  let fuente = mat.map(x => ({ 'Especie':x['Especie'], 'Variedades':x['Variedad'], 'Tipo Material':x['Tipo Material'], 'Cantidad':x['Cantidad'], 'Portainjerto':x['Portainjerto'], 'N° Plantas':x['N° Plantas'] }));
  if(!fuente.length){
    const vis = new Set();
    rows.filter(x => x['Especie'] || x['Variedades']).forEach(x => {
      const k = S(x['Especie']) + '||' + S(x['Variedades']); if(vis.has(k)) return; vis.add(k);
      fuente.push({ 'Especie':x['Especie'], 'Variedades':x['Variedades'], 'Tipo Material':x['Tipo Material'], 'Cantidad':x['Cantidad'], 'Portainjerto':x['Portainjerto'], 'N° Plantas':x['N° Plantas'] });
    });
  }
  const nrows = (fuente.length ? fuente : [{}]).map(x => Object.assign({}, base, x));
  await cargarFilaMulti(nrows);
  // Tras cargar, queda en edición con el vínculo ya puesto
  const b = asegurarBloqueF1();
  el('sus-tipo').value = TIPO_NUEVA;
  const sel = el('sus-sol'); sel.dataset.sel = solAnt; sel.dataset.res = resLabel(res, an); sel.dataset.venc = venc;
  el('sus-vin-v').value = 'Confirmado';
  refrescarF1(true);
  _sigCargada = '';          // vínculo aún sin guardar → al guardar deja los eventos
  try { if(typeof _isEditMode !== 'undefined' && !_isEditMode) toggleEdit(); } catch(e){}
  marcarSucio();
  try { goStage(1); } catch(e){}
  try { if(b && b.scrollIntoView) b.scrollIntoView({ behavior:'smooth', block:'start' }); } catch(e){}
  setS('Sol. N° ' + base['Solicitud'] + ' preparada desde la Sol. ' + solAnt + '. Revise y presione Guardar.', 'ok');
}

// ── Enganches sobre la carga/limpieza/navegación ───────────────────────────
const _cargar = window.cargarFilaMulti;
window.cargarFilaMulti = async function(rows){
  const out = await _cargar.apply(this, arguments);
  try { cargarF1(rows && rows[0]); renderE2(); } catch(e){ console.warn('sustitución: carga', e); }
  return out;
};
const _limpiar = window.limpiarFormSilent;
window.limpiarFormSilent = function(){ const o = _limpiar.apply(this, arguments); try { reiniciarF1(); renderE2(); } catch(e){} return o; };
const _goStage = window.goStage;
window.goStage = function(n){
  const o = _goStage.apply(this, arguments);
  if(n === 1 || n === 2){ setTimeout(() => { try { asegurarBloqueF1(); refrescarF1(false); renderE2(); } catch(e){} }, 30); }
  return o;
};

// ══ BÚSQUEDA: columna «Origen», placas y filtro ═════════════════════════════
function claseOrigen(rows){
  const d = susDe(rows), p = susPor(rows);
  return { d, p, nueva:!!d, sust:!!(p && p.length) };
}
function txtOrigen(rows){
  const c = claseOrigen(rows);
  if(c.nueva && c.sust) return 'Nueva por vencimiento · sustituida';
  if(c.nueva) return 'Nueva por vencimiento';
  if(c.sust) return 'Sustituida (vencida)';
  return 'Original';
}
function placa(txt, cls, args, title){
  const b = document.createElement('button'); b.type = 'button'; b.className = 'sus-chip ' + cls; b.textContent = txt;
  if(title) b.title = title;
  b.addEventListener('click', e => { e.stopPropagation(); window.susAbrir.apply(null, args); });
  return b;
}
function celdaOrigen(r, ctx){
  const td = document.createElement('td'); td.style.cursor = 'pointer'; td.classList.add('pcol-left');
  td.addEventListener('click', ctx.loadRow);
  const rows = _filasDelRegistro(r), c = claseOrigen(rows);
  const caja = document.createElement('div'); caja.style.cssText = 'display:flex;flex-direction:column;gap:3px;align-items:flex-start';
  if(c.d) caja.appendChild(placa('Sustituye a ' + lblAnt(c.d), 'sus-nv', argsAnt(c.d), 'Nueva solicitud por vencimiento · intento ' + intentoDe(c.d.imp, c.d.sol) + (c.d.vinculo === 'Confirmado' ? '' : ' · vínculo declarado, sin confirmar')));
  if(c.sust) caja.appendChild(placa('Sustituida por ' + lblNueva(c.p[0]), 'sus-ve', argsNueva(c.p[0]), 'La resolución venció sin recepción y se presentó una solicitud nueva'));
  if(!c.d && !c.sust){ const s = document.createElement('span'); s.className = 'sus-or'; s.textContent = 'Original'; caja.appendChild(s); }
  td.appendChild(caja);
  return td;
}
const _cell = window._buildPanelCell;
window._buildPanelCell = function(key, r, ctx){
  if(key === 'origen') return celdaOrigen(r, ctx);
  const td = _cell.apply(this, arguments);
  try {
    if(key === 'stat'){
      const p = susPor(_filasDelRegistro(r));
      if(p && p.some(i => i.vinculo === 'Confirmado')){
        const mini = document.createElement('span'); mini.className = 'anul-motivo-mini'; mini.textContent = 'Res. vencida · sustituida'; td.appendChild(mini);
      }
    }
  } catch(e){}
  return td;
};
const _raw = window._colRawValue;
window._colRawValue = function(key, r){
  if(key === 'origen') return txtOrigen(_filasDelRegistro(r));
  return _raw.apply(this, arguments);
};
// Columna fija nueva, justo después de «Status»
(function(){
  if(typeof _PANEL_COLS === 'undefined' || _PANEL_COLS.some(c => c.key === 'origen')) return;
  const i = _PANEL_COLS.findIndex(c => c.key === 'stat');
  const col = { key:'origen', label:'Origen sol.', fn:function(r){ const t = txtOrigen(_filasDelRegistro(r)); return t === 'Original' ? 0 : (t.indexOf('Nueva') === 0 ? 1 : 2); } };
  _PANEL_COLS.splice(i >= 0 ? i + 1 : _PANEL_COLS.length, 0, col);
})();
// Filtro: Todas · Nuevas por vencimiento · Sustituidas (vencidas) · Originales
window._susFiltro = '';
const _aplicarFiltros = window._applyColFilters;
window._applyColFilters = function(arr){
  const out = _aplicarFiltros.apply(this, arguments);
  const f = window._susFiltro; if(!f) return out;
  return out.filter(r => {
    const c = claseOrigen(_filasDelRegistro(r));
    return f === 'nuevas' ? c.nueva : f === 'sustituidas' ? c.sust : f === 'originales' ? (!c.nueva && !c.sust) : true;
  });
};
function inyectarControlesBusqueda(){
  const bar = document.querySelector('#panel-content-1 .exp-bar');
  if(bar && !el('sus-pb-filtro')){
    const s = document.createElement('select'); s.id = 'sus-pb-filtro'; s.title = 'Origen de la solicitud';
    s.innerHTML = '<option value="">Origen: todas</option><option value="nuevas">Nuevas por vencimiento</option><option value="sustituidas">Sustituidas (vencidas)</option><option value="originales">Originales</option>';
    s.addEventListener('change', () => { window._susFiltro = s.value; try { _rerenderPanelWithFilters(); } catch(e){ try { buscarPanelDefault(); } catch(e2){} } });
    const d = el('pb-desde'); if(d && d.parentNode === bar) d.insertAdjacentElement('afterend', s); else bar.appendChild(s);
  }
  const tools = document.querySelector('#panel-content-1 .exp-tools');
  if(tools && !el('sus-vincular-btn')){
    const b = document.createElement('button'); b.type = 'button'; b.id = 'sus-vincular-btn'; b.className = 'btn btn-gh btn-sm'; b.style.fontSize = '12px'; b.textContent = 'Vincular solicitud sustituida…';
    b.onclick = () => susAbrirVincular();
    tools.appendChild(b);
  }
}

// ══ RESUMEN: chip + «Trazabilidad del caso» ═════════════════════════════════
function nodoCaso(imp, sol){
  const rows = filasDeSol(imp, sol);
  const r0 = rows.find(r => S(r['Res.'])) || rows[0] || {};
  const e = rows.length ? window.estadoCuarentena(rows) : null;
  const i = indice().nuevas.get(pk(imp, sol));
  return { sol:S(sol), res:S(r0['Res.']), anio:anioDe(r0), rows, estado:e, intento:intentoDe(imp, sol), info:i || null, venc:fechaVenc(rows), ing:fv(rows, 'Fecha de Ingreso') };
}
function bloqueCaso(d){
  const rows = d.rows, r0 = rows.find(Boolean); if(!r0) return { chip:'', html:'', cuenta:'' };
  const c = claseOrigen(rows); if(!c.nueva && !c.sust) return { chip:'', html:'', cuenta:'' };
  const imp = S(r0['Importador']), ids = cadena(imp, r0['Solicitud']);
  const nodos = ids.map(s => nodoCaso(imp, s)), actual = S(r0['Solicitud']);
  const chip = c.d ? '<span class="eqc s-sol" title="Nueva solicitud por vencimiento">Sustituye a ' + esc(lblAnt(c.d)) + '</span>'
                   : '<span class="eqc s-ven" title="La resolución venció sin recepción">Sustituida por ' + esc(lblNueva(c.p[0])) + '</span>';
  const hubo = nodos.some(n => n.ing);
  const filas = nodos.map((n, k) => {
    const ord = k === 0 ? 'primer intento' : ordinal(k + 1) + ' intento';
    const link = (n.res ? '<button type="button" onclick="susAbrir(\'' + esc(n.res) + '\',\'' + esc(n.anio) + '\',\'\')">Res. ' + esc(resLabel(n.res, n.anio)) + '</button>' : '<span class="g">Res. pendiente</span>');
    const detalle = n.res ? (n.venc ? (n.estado && n.estado.motivo === 'Res. vencida · sustituida' ? 'venció ' + dmy(n.venc) + ' sin recepción' : 'vigente hasta ' + dmy(n.venc)) : '') : 'aún sin emitir';
    return '<div' + (n.sol === actual ? ' class="act"' : '') + '><b class="m">Sol. ' + esc(n.sol) + '</b> <span class="g">· ' + ord + (n.sol === actual ? ' (esta solicitud)' : '') + '</span> ' +
      (n.estado ? '<span class="eqc ' + n.estado.cls + '">' + esc(n.estado.label) + '</span>' : '') + '<br>' + link + (detalle ? ' <span class="g">· ' + esc(detalle) + '</span>' : '') +
      (n.info && n.info.vinculo !== 'Confirmado' ? ' <span style="color:#B45309">· vínculo declarado, sin confirmar</span>' : '') + '</div>';
  }).join('');
  const pie = '<div class="g" style="margin-top:8px;font-size:12px;color:#64748B">Ingresó a la ECA: <b>' + (hubo ? 'Sí' : 'No, aún') + '</b>. Motivo: ' + esc(MOT_VENC) + '. Es un solo caso: se cuenta una vez en los informes.</div>';
  const html = '<details open><summary><b>Trazabilidad del caso</b><span>' + nodos.length + (nodos.length === 1 ? ' solicitud' : ' solicitudes') + ' · ' + (hubo ? 'con ingreso' : 'sin ingreso') + '</span></summary><div class="rz-in"><div class="sus-tl">' + filas + '</div>' + pie + '</div></details>';
  return { chip, html, nodos, hubo };
}
function inyectarResumen(htmlOrig, d){
  try {
    const b = bloqueCaso(d); if(!b.html) return htmlOrig;
    let h = htmlOrig.replace('</h2>', ' ' + b.chip + '</h2>');
    h = h.replace('<div class="rz-acc">', '<div class="rz-acc">' + b.html);
    return h;
  } catch(e){ console.warn('sustitución: resumen', e); return htmlOrig; }
}
const _hRes = window._rzHtmlRes, _hSol = window._rzHtmlSol;
window._rzHtmlRes = function(d, o){ return inyectarResumen(_hRes.apply(this, arguments), d); };
window._rzHtmlSol = function(d, o){ return inyectarResumen(_hSol.apply(this, arguments), d); };
const _rzTxt = window._rzTexto;
window._rzTexto = function(d){
  let t = _rzTxt.apply(this, arguments);
  try {
    const b = bloqueCaso(d);
    if(b.nodos){
      t += '\nTrazabilidad del caso (' + b.nodos.length + ' solicitudes, ' + (b.hubo ? 'con ingreso a la ECA' : 'sin ingreso a la ECA') + '):';
      b.nodos.forEach((n, k) => { t += '\n  - Sol. ' + n.sol + (n.res ? ' · Res. ' + resLabel(n.res, n.anio) : ' · sin resolución') + ' · ' + (k === 0 ? 'primer intento' : ordinal(k + 1) + ' intento') + (n.estado ? ' · ' + n.estado.label : ''); });
    }
  } catch(e){}
  return t;
};

// ══ CALIDAD DE DATOS ═══════════════════════════════════════════════════════
const _cqPG = window._cqProblemasGrupo;
window._cqProblemasGrupo = function(rows, key){
  const out = _cqPG.apply(this, arguments);
  try {
    const d = susDe(rows);
    if(d){
      const imp = d.imp;
      if(!filasDeSol(imp, d.solAnt).length) out.push({ sev:'r', cat:'oblig', problema:'La solicitud que sustituye no existe', campo:'Sustituye a Sol.', valor:'Sol. ' + d.solAnt, etapa:1 });
      else if(d.vinculo !== 'Confirmado') out.push({ sev:'a', cat:'oblig', problema:'Vínculo de sustitución sin confirmar', campo:'Vínculo de sustitución', valor:'Declarado por el importador', etapa:1 });
      if(cadena(imp, d.sol).length > 8) out.push({ sev:'a', cat:'oblig', problema:'Cadena de solicitudes muy larga: revisar los vínculos', campo:'Sustituye a Sol.', valor:'Sol. ' + d.solAnt, etapa:1 });
    }
  } catch(e){}
  return out;
};

// ══ HERRAMIENTA «Vincular solicitud sustituida» (casos anteriores) ═════════
function sugerencias(){
  const out = [], vis = new Set();
  gsData.forEach(r => {
    const res = S(r['Res.']); if(!res) return;
    const an = anioDe(r), k = res + '|' + an; if(vis.has(k)) return; vis.add(k);
    const rows = gsData.filter(x => S(x['Res.']) === res && anioDe(x) === an);
    if(!elegible(rows)) return;
    const imp = S(r['Importador']), solAnt = S(r['Solicitud']);
    const espA = (typeof _rzEsps === 'function' ? _rzEsps(rows) : []).map(x => nImp(x).split(' ').slice(0, 2).join(' '));
    const fSol = toSafeDate(fv(rows, 'Fecha Solicitud'));
    const cand = [], v2 = new Set();
    gsData.forEach(x => {
      if(nImp(x['Importador']) !== nImp(imp)) return;
      const s = S(x['Solicitud']); if(!s || s === solAnt || v2.has(s)) return; v2.add(s);
      const filas = filasDeSol(imp, s);
      if(indice().nuevas.has(pk(imp, s))) return;                          // ya es una sustituta
      if(!(parseFloat(s) > parseFloat(solAnt))) return;                     // posterior
      const f2 = toSafeDate(fv(filas, 'Fecha Solicitud')); if(fSol && f2 && f2 < fSol) return;
      const espB = (typeof _rzEsps === 'function' ? _rzEsps(filas) : []).map(z => nImp(z).split(' ').slice(0, 2).join(' '));
      if(espA.length && espB.length && !espB.some(z => espA.includes(z))) return;   // misma especie
      cand.push(s);
    });
    if(cand.length) out.push({ imp, solAnt, res, an, venc:fechaVenc(rows), esp:espA.join(', '), cand });
  });
  return out;
}
window.susAbrirVincular = function(pre){
  pre = pre || {};
  const sug = (() => { try { return sugerencias(); } catch(e){ console.warn(e); return []; } })();
  const filas = sug.map(s => '<tr><td class="m">' + s.cand.map(c => '<button type="button" class="sus-chip sus-nv" onclick="susPrefijar(\'' + esc(s.imp).replace(/'/g, "\\'") + '\',\'' + esc(c) + '\',\'' + esc(s.solAnt) + '\')">Sol. ' + esc(c) + '</button>').join(' ') + '</td>' +
    '<td class="m">Sol. ' + esc(s.solAnt) + ' · Res. ' + esc(resLabel(s.res, s.an)) + '</td><td>' + esc(s.imp) + '</td><td><i>' + esc(s.esp) + '</i></td><td class="m">' + esc(dmy(s.venc)) + '</td>' +
    '<td>' + (s.cand.length > 1 ? s.cand.length + ' candidatas' : '') + '</td></tr>').join('');
  abrirModal(
    '<div style="max-width:760px">' +
    '<div style="font-size:16px;font-weight:700;color:#005691;margin-bottom:4px">Vincular solicitud sustituida</div>' +
    '<div class="sus-note" style="margin:0 0 12px">Sirve para cargar casos anteriores a este cambio. El vínculo queda «Confirmado por SAG» y la solicitud vencida pasa a «Cerrada · Res. vencida · sustituida».</div>' +
    '<div class="sus-row"><div class="ff"><label class="lbl" for="sv-imp">Importador</label><input id="sv-imp" list="sv-imp-dl" placeholder="Importador" style="width:240px" value="' + esc(pre.imp || '') + '" oninput="susVincRefrescar()"><datalist id="sv-imp-dl">' + [...new Set(gsData.map(r => S(r['Importador'])).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')).map(n => '<option value="' + esc(n) + '">').join('') + '</datalist></div>' +
    '<div class="ff"><label class="lbl" for="sv-nueva">Solicitud nueva (N° Sol.)</label><input id="sv-nueva" placeholder="ej. 301" style="width:110px;font-family:var(--mono)" value="' + esc(pre.nueva || '') + '" oninput="susVincRefrescar()"></div>' +
    '<div class="ff"><label class="lbl" for="sv-ant">Solicitud que sustituye</label><select id="sv-ant" style="min-width:230px"></select></div></div>' +
    '<div id="sv-info" class="sus-note" style="min-height:18px"></div>' +
    '<div id="sv-msg" style="font-size:12px;min-height:16px;margin:4px 0"></div>' +
    '<div style="display:flex;gap:8px;margin-bottom:16px"><button type="button" class="btn btn-nv btn-sm" id="sv-ok" onclick="susVincular()">Vincular</button><button type="button" class="btn btn-gh btn-sm" onclick="cerrarModal()">Cancelar</button></div>' +
    '<div style="font-weight:700;font-size:13px;margin-bottom:4px">Posibles vínculos detectados</div>' +
    '<div class="sus-note" style="margin:0 0 8px">Mismo importador y misma especie, con una resolución vencida sin recepción y una solicitud posterior. Son sugerencias: nada se guarda sin su confirmación.</div>' +
    (filas ? '<div style="max-height:240px;overflow:auto"><table class="sus-tb"><thead><tr><th>Solicitud nueva</th><th>Sustituiría a</th><th>Importador</th><th>Especie</th><th>Resolución venció</th><th></th></tr></thead><tbody>' + filas + '</tbody></table></div>' : '<div class="sus-note">No se detectaron posibles vínculos.</div>') +
    '<div class="sus-note" style="margin-top:8px">Pendientes de revisar: ' + sug.length + '</div></div>');
  setTimeout(() => susVincRefrescar(pre.ant), 0);
};
window.susPrefijar = function(imp, nueva, ant){ el('sv-imp').value = imp; el('sv-nueva').value = nueva; susVincRefrescar(ant); };
window.susVincRefrescar = function(selAnt){
  const imp = (el('sv-imp') || {}).value || '', nueva = (el('sv-nueva') || {}).value || '', sel = el('sv-ant'); if(!sel) return;
  const prev = typeof selAnt === 'string' ? selAnt : sel.value;
  const lista = candidatas(imp, nueva);
  sel.innerHTML = '<option value="">— Seleccionar —</option>' + lista.map(c => '<option value="' + esc(c.sol) + '">Sol. ' + esc(c.sol) + ' · Res. ' + esc(resLabel(c.res, c.anio)) + '</option>').join('');
  if(prev) sel.value = prev;
  const info = el('sv-info'), filasN = imp && nueva ? filasDeSol(imp, nueva) : [];
  if(info){
    const e = filasN.length ? window.estadoCuarentena(filasN) : null;
    info.textContent = !imp || !nueva ? '' : !filasN.length ? 'No existe la Sol. ' + nueva + ' de ese importador.' : 'Sol. ' + nueva + ' · ' + (typeof _rzEsps === 'function' ? _rzEsps(filasN).join(', ') : '') + (e ? ' · ' + e.label : '') + (lista.length ? '' : ' · Sin candidatas con resolución vencida sin recepción.');
  }
};
window.susVincular = async function(){
  const imp = ((el('sv-imp') || {}).value || '').trim(), nueva = ((el('sv-nueva') || {}).value || '').trim(), ant = ((el('sv-ant') || {}).value || '').trim(), msg = el('sv-msg');
  const err = t => { if(msg){ msg.textContent = t; msg.style.color = '#ef3f44'; } };
  if(!imp || !nueva || !ant){ err('Complete el importador, la solicitud nueva y la que sustituye.'); return; }
  if(nueva === ant){ err('La solicitud nueva y la sustituida no pueden ser la misma.'); return; }
  const filasN = filasDeSol(imp, nueva), filasA = filasDeSol(imp, ant);
  if(!filasN.length){ err('No existe la Sol. ' + nueva + ' de ese importador.'); return; }
  if(!filasA.length || !elegible(filasA)){ err('La Sol. ' + ant + ' debe tener resolución vencida, sin recepción y sin otra solicitud que la sustituya.'); return; }
  if(indice().nuevas.has(pk(imp, nueva))){ err('La Sol. ' + nueva + ' ya sustituye a otra solicitud.'); return; }
  const r0 = filasA.find(r => S(r['Res.'])) || filasA[0], resAnt = resLabel(S(r0['Res.']), anioDe(r0));
  const btn = el('sv-ok'); if(btn){ btn.disabled = true; btn.textContent = 'Vinculando…'; }
  try {
    await escribirVinculo(imp, nueva, { [COL.tipo]:TIPO_NUEVA, [COL.sol]:ant, [COL.res]:resAnt, [COL.mot]:MOT_VENC, [COL.vin]:'Confirmado' });
    await registrarEventoHistorial(nueva, S(fv(filasN, 'Res.')), imp, 'Nueva solicitud por vencimiento · sustituye a Sol. ' + ant + ' (Res. ' + resAnt + ')', 'SAG interno');
    await registrarEventoHistorial(ant, S(r0['Res.']), imp, 'Sustituida por la Sol. ' + nueva + ' (resolución vencida sin recepción)', 'SAG interno');
    if(msg){ msg.textContent = 'Vinculadas: Sol. ' + nueva + ' sustituye a Sol. ' + ant + '.'; msg.style.color = '#15803d'; }
    setS('Vínculo registrado.', 'ok');
    setTimeout(() => { try { cerrarModal(); } catch(e){} }, 900);
    recargar();
  } catch(e){
    if(/401/.test(e.message)) accessToken = null;
    err('Error: ' + e.message);
    if(btn){ btn.disabled = false; btn.textContent = 'Vincular'; }
  }
};

// ── Inicio ────────────────────────────────────────────────────────────────
inyectarControlesBusqueda();
try { asegurarBloqueF1(); refrescarF1(true); } catch(e){}

// Utilidades públicas para informes y portal (Entregas 2 y 3)
window.susInfo = { TIPO_NUEVA, MOT_VENC, COL, indice, susDe, susPor, intentoDe, cadena, elegible, candidatas, txtOrigen };
})();
