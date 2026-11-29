// ══════════════════════════════════════════════════════════════════════
//  INICIO — franja «Hoy en la estación». Cada cifra abre el módulo ya
//  filtrado. Se calcula con las mismas funciones de cada módulo (Alertas,
//  Seguimiento, Capacidad, Pendientes de registro, Bitácora › Muestreos),
//  así la cifra coincide con lo que se ve al abrirlo. Solo lectura.
// ══════════════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════════════
//  INICIO (diseño D3): buscador, «Qué hacer hoy», muestreos de la semana,
//  «Seguir trabajando» con avance de los últimos registros abiertos.
// ══════════════════════════════════════════════════════════════════════
const _IH_REC_KEY = 'eca_recientes';
function _ihYr(v){ return (typeof fmtD==='function' ? fmtD(v||'') : String(v||'')).substring(0,4); }
const _IH_ETAPAS = ['','Solicitud','Resolución','Ingreso ECA','Análisis','Cobro','Recuento','Término'];
const _IH_ROM = ['','I','II','III','IV','V','VI','VII'];
function _ihRecordarReciente(key){
  if(!key) return;
  try {
    let l = JSON.parse(localStorage.getItem(_IH_REC_KEY) || '[]').filter(x=>x && x.k !== key);
    l.unshift({ k:key, t:Date.now() });
    localStorage.setItem(_IH_REC_KEY, JSON.stringify(l.slice(0, 8)));
  } catch(e){}
}
function _ihRecientes(){ try { return JSON.parse(localStorage.getItem(_IH_REC_KEY) || '[]').filter(x=>x && x.k); } catch(e){ return []; } }
function _ihEsc(s){ return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function _ihDM(iso){ return iso ? iso.slice(8,10) + '-' + iso.slice(5,7) : ''; }

// Etapa actual y avance aproximado de un registro (filas de Detalle).
function _ihEtapaReg(rows){
  const f = c=>{ for(const r of rows){ const v = String(r[c]||'').trim(); if(v) return v; } return ''; };
  const hoy = _progIso(new Date());
  if(rows.some(r=>{ try { return _condRegistroCerrado(r); } catch(e){ return false; } })) return { n:7, pct:100, hito:'Cerrada', est:'ok' };
  if(!f('Res.')) return { n:1, pct:8, hito:'Emitir resolución', est:'' };
  if(!f('Fecha de Ingreso')) {
    const fi = _msFecha(f('Fecha Ing. Asignada') || f('Fecha Ing. Solicitada'));
    return { n:3, pct:20, hito: fi && fi < hoy ? 'Recepción atrasada' : ('Recepción' + (fi ? ' ' + _ihDM(fi) : '')), est: fi && fi < hoy ? 'atr' : '' };
  }
  const an = rows.filter(r=>String(r['Análisis']||'').trim() || String(r['Patógenos']||'').trim());
  if(!an.length) return { n:4, pct:35, hito:'Cargar plagas', est:'' };
  const hecha = r=>String(r['Fecha muestreo/Indexaje']||'').trim() || String(r['Fecha de envío']||'').trim();
  const lista = r=>_complEsAnalizada(r['Estado Análisis']);
  const score = an.reduce((s,r)=>s + (lista(r) ? 1 : (hecha(r) ? .5 : 0)), 0) / an.length;
  if(score < 1){
    const p = an.filter(_progFilaPendiente).map(r=>({ f:_msFecha(r['Fecha Estimada Muestreo']), a:_msAnalisis(r['Análisis']) })).filter(x=>x.f).sort((a,b)=>a.f.localeCompare(b.f))[0];
    if(p) return { n:4, pct:Math.round(40 + score*40), hito:{ an:p.a, f:p.f }, est: p.f < hoy ? 'venc' : '' };
    return { n:4, pct:Math.round(40 + score*40), hito:'Resultados de análisis', est:'' };
  }
  if(!an.every(r=> (typeof spsEsNoCobro==='function' && spsEsNoCobro(r['SPS análisis'])) || _msCoreValido(r['CORE/Factura']))) return { n:5, pct:85, hito:'Cobro SPS / CORE', est:'' };
  return { n:6, pct:92, hito:'Recuento final y término', est:'' };
}
// Abre un registro por clave (res|año o |sol:N) en la etapa indicada o en la que va.
async function _ihAbrirClave(key, stage){
  const rows = getRowsForKey(key);
  if(!rows.length){ setS('No se encontró el registro.', 'warn'); return; }
  try { ocultarInicio(); } catch(e){}
  try { await cargarFilaMulti(rows); } catch(e){ setS('Error al cargar el registro.', 'warn'); return; }
  const n = stage || _ihEtapaReg(rows).n;
  const ok = (typeof window._ihAllowed === 'function') ? window._ihAllowed : ()=>true;
  setTimeout(()=>{ try { goStage(ok(n) ? n : 1); window.scrollTo(0,0); } catch(e){} }, 80);
}
// Registro más reciente con esa Res. o Sol. (para tareas y semana, que no traen año).
function _ihClaveDe(res, sol){
  res = String(res||'').trim(); sol = String(sol||'').trim();
  if(res){
    const anios = [...new Set((gsData||[]).filter(r=>String(r['Res.']||'').trim()===res).map(r=>_ihYr(r['Fecha Res.'])))].sort();
    return res + '|' + (anios[anios.length-1] || '');
  }
  return sol ? '|sol:' + sol : '';
}
function _ihAbrir(res, sol, stage){ const k = _ihClaveDe(res, sol); if(k) _ihAbrirClave(k, stage); }

// ── Buscar por N° (Res. o Sol.) sin pedir año, salvo que el N° se repita ──
// Devuelve las opciones encontradas: [{key, tipo:'Res.'|'Sol.', num, anio, imp, esp, rows}]
function _buscarRegistrosPorNumero(num, tipo, anio){
  num = String(num||'').trim(); anio = String(anio||'').trim();
  const out = {}, add = (key, t, y, r)=>{ if(!out[key]) out[key] = { key, tipo:t, num, anio:y, rows:[] }; out[key].rows.push(r); };
  (gsData||[]).forEach(r=>{
    const re = String(r['Res.']||'').trim(), so = String(r['Solicitud']||'').trim();
    if((!tipo || tipo==='res') && re === num){ const y = _ihYr(r['Fecha Res.']); if(!anio || !y || y === anio) add(re + '|' + y, 'Res.', y, r); }
    if((!tipo || tipo==='sol') && so === num){
      if(re){ const y = _ihYr(r['Fecha Res.']); add(re + '|' + y, 'Res.', y, r); }
      else { const y = _ihYr(r['Fecha Solicitud'] || r['Fecha Recepcion']); if(!anio || !y || y === anio) add('|sol:' + so, 'Sol.', y, r); }
    }
  });
  return Object.values(out).map(o=>{
    o.rows = getRowsForKey(o.key);
    const f = c=>{ for(const r of o.rows){ const v = String(r[c]||'').trim(); if(v) return v; } return ''; };
    o.label = o.key.startsWith('|sol:') ? 'Sol. ' + o.key.slice(5) : 'Res. ' + o.key.split('|')[0] + (o.anio ? ' / ' + o.anio : '');
    o.imp = f('Importador'); o.esp = f('Especie'); o.sol = f('Solicitud');
    return o;
  }).filter(o=>o.rows.length).sort((a,b)=>String(b.anio).localeCompare(String(a.anio)));
}
// Si hay más de un registro con el mismo N° (otro año, o una Res. y una Sol.), se pregunta cuál.
function _elegirRegistro(ops, alElegir){
  window._elegirRegOps = ops; window._elegirRegFn = alElegir;
  const html = `<p style="margin:0 0 10px;color:#475569">Hay ${ops.length} registros con ese número. Elija cuál abrir:</p><div style="display:grid;gap:8px">` +
    ops.map((o,i)=>{ const e = _ihEtapaReg(o.rows); return `<button type="button" class="btn btn-gh" style="justify-content:flex-start;text-align:left;padding:10px 12px;height:auto" onclick="closeModal();window._elegirRegFn(window._elegirRegOps[${i}])">
      <span style="display:flex;flex-direction:column;gap:2px"><b style="font-family:var(--mono);color:var(--nv)">${_ihEsc(o.label)}</b><span style="font-size:12px;color:#475569">${_ihEsc(o.imp||'—')}${o.sol && o.tipo==='Res.' ? ' · Sol. ' + _ihEsc(o.sol) : ''} · <i>${_ihEsc(o.esp||'')}</i> · Etapa ${_IH_ROM[e.n]} ${_IH_ETAPAS[e.n]}</span></span></button>`; }).join('') + '</div>';
  showModalHtml('¿Qué registro?', html, closeModal, 'Cancelar', 'btn-gh');
  try { const mo = document.getElementById('modal'); if(mo) mo.style.zIndex = '10050'; const ok = document.getElementById('m-ok'); if(ok) ok.style.display = 'none'; } catch(e){}
}
// Buscador de Inicio: N° → abre el registro; texto → Panel / Búsqueda.
function _ihBuscar(){
  const q = String((document.getElementById('ih-q')||{}).value||'').trim();
  if(!q) return;
  if(typeof gsData === 'undefined' || !gsData || !gsData.length){ setS('Conecte Google Sheets.', 'warn'); return; }
  const m = q.match(/^(?:(res|resoluci[oó]n|sol|solicitud)\.?\s*)?(\d{1,6})(?:\s*[\/\-]\s*(\d{4}))?$/i);
  if(m){
    const tipo = m[1] ? (/^s/i.test(m[1]) ? 'sol' : 'res') : '';
    const ops = _buscarRegistrosPorNumero(m[2], tipo, m[3]);
    if(!ops.length){ setS('No hay registros con el N° ' + m[2] + (m[3] ? ' / ' + m[3] : '') + '.', 'warn'); return; }
    if(ops.length === 1){ _rzAbrir(ops[0].key, 'Inicio'); return; }
    _rzElegir(ops, 'Inicio');
    return;
  }
  try { abrirDesdeInicio('hist'); } catch(e){ return; }
  setTimeout(()=>{ const i = document.getElementById('pb-q'); if(i){ i.value = q; try { _pbBuscarYa(); } catch(e){} } }, 150);
}

// ── Paneles de Inicio ──
function _ihTareasHtml(d){
  const e = _ihEsc, hoy = new Date(); hoy.setHours(0,0,0,0);
  const items = [];
  const ok = (typeof window._ihAllowed === 'function') ? window._ihAllowed : ()=>true;
  if(ok('seguimiento')){
    let venc = [];
    try { venc = _progDatos(false).filter(x=>x.f < hoy).sort((a,b)=>a.f - b.f); } catch(err){}
    venc.slice(0,3).forEach(x=>{
      const dias = Math.round((hoy - x.f)/864e5);
      items.push({ sev:'r', t:`Muestreo vencido · ${x.res ? 'Res. ' + x.res : 'Sol. ' + x.sol} ` + x.an.map(a=>`<i class="prog-an prog-${a}">${a}</i>`).join(''),
        s:`Cub. ${e(x.cub||'—')} · ${e(x.imp||'')} · hace ${dias} día${dias===1?'':'s'}${x.mue && x.mue.nVar ? ' · ' + x.mue.total + ' muestra' + (x.mue.total===1?'':'s') : ''}`,
        b:'Abrir', p:true, a:`_ihAbrir(${jsq(x.res||'')},${jsq(x.sol||'')},4)` });
    });
    if(venc.length > 3) items.push({ sev:'r', t:`${venc.length - 3} muestreo${venc.length-3===1?'':'s'} vencido${venc.length-3===1?'':'s'} más`, s:'Seguimiento · vencidos', b:'Ver', a:"_ihIr('venc')" });
  }
  if(d.condMal) items.push({ sev:'r', t:`${d.condMal} cubículo${d.condMal===1?'':'s'} fuera de condición`, s:d.condProx ? d.condProx + ' cambian en 7 días' : 'Capacidad › Condición ambiental', b:'Ver', a:"_ihIr('cond')" });
  if(ok('alerts')){
    try { (_alerts||[]).filter(a=>a.tag==='RECEPCIÓN' && a.severity==='vencido').slice(0,2).forEach(a=>{
      items.push({ sev:'a', t:`Recepción atrasada · ${e(a.reg||'')}`, s:`${e(a.imp||'')}${a.cub ? ' · Cub. ' + e(a.cub) : ''}`, b:'Abrir', a:`_ihAbrirClave(${jsq(a.key||'')},3)` }); }); } catch(err){}
  }
  if(d.sps) items.push({ sev:'a', t:`${d.sps} muestreo${d.sps===1?'':'s'} con SPS sin CORE`, s:'Bitácora › Muestreos', b:'Ver', a:"_ihIr('sps')" });
  if(d.spsAviso) items.push({ sev:'a', t:`${d.spsAviso} SPS sin aviso enviado`, s:'Correo con el cupón pendiente · Bitácora › Muestreos', b:'Ver', a:"_ihIr('aviso')" });
  if(d.compl) items.push({ sev:'a', t:`${d.compl} registro${d.compl===1?'':'s'} con análisis complementarios`, s:'Variedades postergadas o sin muestrear', b:'Ver', a:"_ihIr('compl')" });
  if(d.pend) items.push({ sev:'b', t:`Pendientes de registro · ${d.pend} expediente${d.pend===1?'':'s'}`, s:`Injert. ${d.pendInj||0} · Brot. 1: ${d.pendR1||0} · Brot. 2: ${d.pendR2||0}`, b:'Ver', a:"_ihIr('pend')" });
  const col = { r:'#C81E24', a:'#B45309', b:'#006cb8' };
  const lista = items.slice(0,7).map(x=>`<div class="ih-task"><span class="ih-dot" style="background:${col[x.sev]}"></span><div class="ih-tx"><div class="t">${x.t}</div><div class="s">${x.s}</div></div><button type="button" class="btn btn-sm ${x.p?'btn-nv':'btn-gh'}" onclick="${x.a}">${x.b}</button></div>`).join('');
  return `<div class="ih-ch"><span class="ih-lbl">Qué hacer hoy</span><span class="ih-cn2">por urgencia</span></div>` +
    (lista || '<div class="ih-vacio">✓ Sin tareas urgentes por ahora.</div>');
}
function _ihSemCols(lun, todos, actual){
  const e = _ihEsc, hoy = new Date(); hoy.setHours(0,0,0,0);
  const hoyIso = _progIso(hoy);
  const dias = [0,1,2,3,4].map(i=>{ const d = new Date(lun); d.setDate(lun.getDate()+i); return d; });
  const DS = ['dom','lun','mar','mié','jue','vie','sáb'];
  const it = x=>`<button type="button" class="ih-wi${x.hecho?' ok':''}" onclick="_ihAbrir(${jsq((x.res))},${jsq((x.sol))},4)" title="${e(x.imp||'')} · Cub. ${e(x.cub||'—')}${x.mue && x.mue.nVar ? ' · ' + x.mue.total + ' muestra' + (x.mue.total===1?'':'s') : ''}"><b>${e(x.res || 'S' + x.sol)}</b> ${x.an.map(a=>`<i class="prog-an prog-${a}">${a}</i>`).join('')}${x.cub ? ' <span class="cb">' + e(x.cub) + '</span>' : ''}${x.hecho ? ' <span class="okc">✓</span>' : (!x.cub && x.mue && x.mue.nVar ? ' <span class="nm">' + x.mue.total + '</span>' : '')}${x._venc ? ' <span class="vc">venc.</span>' : ''}</button>`;
  let total = 0;
  const cols = dias.map(d=>{
    const iso = _progIso(d), esHoy = iso === hoyIso;
    let l = todos.filter(x=>{ const f = x.hecho ? x.f : _sigDiaHabil(x.f); return _progIso(f) === iso && (x.hecho || x.f >= hoy || esHoy); });
    if(esHoy) l = l.concat(todos.filter(x=>!x.hecho && x.f < hoy).map(x=>Object.assign({}, x, { _venc:true })));
    total += l.length;
    const max = actual ? 5 : 4;
    const mas = l.length > max ? `<div class="ih-wm">+${l.length - max} más</div>` : '';
    return `<div class="ih-wd${esHoy?' hoy':''}"><div class="h">${DS[d.getDay()]} ${d.getDate()}${esHoy?' · hoy':''}</div>${l.slice(0,max).map(it).join('') || '<div class="ih-wv">—</div>'}${mas}</div>`;
  }).join('');
  return { cols, total, ini:dias[0], fin:dias[4] };
}
function _ihSemanaHtml(){
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const lun = new Date(hoy); lun.setDate(hoy.getDate() - ((hoy.getDay()+6)%7));
  const lun2 = new Date(lun); lun2.setDate(lun.getDate() + 7);
  let todos = [];
  try { todos = _progDatos(true); } catch(err){}
  const MS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  const rango = (a,b)=> a.getDate() + (a.getMonth()!==b.getMonth() ? ' ' + MS[a.getMonth()] : '') + '–' + b.getDate() + ' ' + MS[b.getMonth()];
  const a = _ihSemCols(lun, todos, true);
  const b = _ihSemCols(lun2, todos.filter(x=>!x.hecho), false);
  const cab = (t, w)=>`<div class="ih-wkh"><b>${t}</b><span>${rango(w.ini, w.fin)}</span><span>· ${w.total} muestreo${w.total===1?'':'s'}</span></div>`;
  return `<div class="ih-ch"><span class="ih-lbl">Muestreos · esta semana y la siguiente</span><button type="button" class="btn btn-nv btn-sm" onclick="_ihHojaTerreno()" title="Imprimir la hoja de terreno de la semana"><svg class="ic" aria-hidden="true"><use href="#i-printer"/></svg>Hoja de terreno</button></div>` +
    `<div class="ih-wk">${cab('Esta semana', a)}<div class="ih-week">${a.cols}</div></div>` +
    `<div class="ih-wk sig">${cab('Semana siguiente', b)}<div class="ih-week">${b.cols}</div></div>`;
}
function _ihHojaTerreno(){ if(typeof _progHoja === 'function' && (gsData||[]).length){ try { _progHoja(); return; } catch(e){} } try { abrirDesdeInicio('seguimiento'); setTimeout(()=>{ try { _segTab('prog'); setTimeout(()=>{ try { _progHoja(); } catch(e){} }, 150); } catch(e){} }, 150); } catch(e){} }
function _ihRecHtml(){
  const e = _ihEsc, rec = _ihRecientes();
  const filas = [];
  rec.forEach(x=>{
    if(filas.length >= 5) return;
    const rows = getRowsForKey(x.k); if(!rows.length) return;
    const f = c=>{ for(const r of rows){ const v = String(r[c]||'').trim(); if(v) return v; } return ''; };
    const et = _ihEtapaReg(rows);
    const lbl = x.k.startsWith('|sol:') ? 'Sol. ' + x.k.slice(5) : 'Res. ' + x.k.split('|')[0];
    const col = et.est === 'venc' ? '#C81E24' : et.est === 'atr' ? '#B45309' : et.pct >= 90 ? '#15803D' : '#006cb8';
    const hito = typeof et.hito === 'object'
      ? `<i class="prog-an prog-${_PROG_AN[et.hito.an] || 'NEM'}">${_PROG_AN[et.hito.an] || e(et.hito.an)}</i> ${et.est === 'venc' ? '<span style="color:#C81E24;font-weight:600">vencido ' + _ihDM(et.hito.f) + '</span>' : (et.hito.f === _progIso(new Date()) ? '<b>hoy</b>' : _ihDM(et.hito.f))}`
      : `<span${et.est ? ' style="color:' + col + ';font-weight:600"' : ''}>${e(et.hito)}</span>`;
    filas.push(`<tr onclick="_ihAbrirClave(${jsq((x.k))})" title="Abrir"><td class="m"><b>${e(lbl)}</b></td><td class="imp">${e(f('Importador'))}</td><td>${_IH_ROM[et.n]} · ${_IH_ETAPAS[et.n]}</td><td><span class="ih-pbar"><i style="width:${et.pct}%;background:${col}"></i></span><span class="ih-pct">${et.pct}%</span></td><td>${hito}</td></tr>`);
  });
  return `<div class="ih-ch"><span class="ih-lbl">Seguir trabajando · avance de registros</span><span class="ih-cn2">últimos abiertos</span></div>` +
    (filas.length ? `<table class="ih-rt"><thead><tr><th>Registro</th><th class="imp">Importador</th><th>Etapa</th><th>Avance</th><th>Próximo hito</th></tr></thead><tbody>${filas.join('')}</tbody></table>`
      : '<div class="ih-vacio">Los registros que abra aparecerán aquí con su avance.</div>');
}

// ── Pendientes por registro: SPS por generar, SPS sin CORE, muestras sin envío,
//    muestreos vencidos y registros de injertación / brotación pendientes ──
const _IH_PEND_TIPOS = {
  muestreo: { t:'Muestreo hoy o vencido', sev:'r', st:4 },
  sps:      { t:'Generar SPS',        sev:'a', st:5 },
  core:     { t:'SPS sin CORE',       sev:'a', st:5 },
  envio:    { t:'Muestra sin envío',  sev:'a', st:4 },
  resultado:{ t:'Sin resultado (+30 días)', sev:'a', st:4 },
  inj:      { t:'Fecha de injertación', sev:'b', st:3 },
  brot:     { t:'Brotación 1 y 2',    sev:'b', st:3 }
};
// Tipos que se muestran por defecto; el usuario marca cuáles quiere y queda guardado.
const _IH_PEND_DEF = ['muestreo','sps','core','envio'];
let _ihPendFiltro = '', _ihPendTodos = false, _ihPendCfgAbierto = false;
function _ihPendClave(){ return 'eca_inicio_pend_' + String((window._currentUser||{}).user || '').toLowerCase(); }
function _ihPendTiposActivos(){
  try { const t = JSON.parse(localStorage.getItem(_ihPendClave()) || 'null'); if(Array.isArray(t)) return t.filter(k=>_IH_PEND_TIPOS[k]); } catch(e){}
  return _IH_PEND_DEF.slice();
}
function _ihPendMarcar(k, on){
  let t = _ihPendTiposActivos();
  t = on ? (t.includes(k) ? t : t.concat(k)) : t.filter(x=>x!==k);
  try { localStorage.setItem(_ihPendClave(), JSON.stringify(t)); } catch(e){}
  if(_ihPendFiltro === k && !on) _ihPendFiltro = '';
  _ihPendRefrescar();
}
function _ihPendCfg(){ _ihPendCfgAbierto = !_ihPendCfgAbierto; _ihPendRefrescar(); }
function _ihPendDatos(){
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const act = new Set(_ihPendTiposActivos());
  const regs = {}, hoyIso = _progIso(hoy);
  const reg = (key, res, sol)=>{
    if(!key) return null;
    if(!regs[key]){
      const rows = getRowsForKey(key); if(!rows.length) return null;
      const f = c=>{ for(const r of rows){ const v = String(r[c]||'').trim(); if(v) return v; } return ''; };
      regs[key] = { key, res, sol, label: key.startsWith('|sol:') ? 'Sol. ' + key.slice(5) : 'Res. ' + key.split('|')[0], imp:f('Importador'), cub:f('Cubículo') || f('Cubículo2'), items:[] };
    }
    return regs[key];
  };
  const add = (R, tipo, txt, fecha, extra)=>{ if(R && act.has(tipo)) R.items.push(Object.assign({ tipo, txt, fecha:fecha||'' }, extra||{})); };
  const ok = (typeof window._ihAllowed === 'function') ? window._ihAllowed : ()=>true;
  // Muestreos ya tomados: SPS y envío (mismo corte por año que la Bitácora de muestreos)
  if((ok('bitacora') || ok('seguimiento')) && ['sps','core','envio','resultado'].some(k=>act.has(k))){
    let corte = (typeof _msAnioMin !== 'undefined' && _msAnioMin) || '';
    try { const v = parseInt(localStorage.getItem('eca_anio_desde')||'',10); if(v>2000) corte = String(v); } catch(e){}
    let hechas = [];
    try { hechas = _msEntradas().hechas; } catch(e){}
    hechas.forEach(g=>{
      if(corte && !(/^\d{4}/.test(String(g.ref||'')) && String(g.ref).slice(0,4) >= corte)) return;
      const key = g.res ? g.res + '|' + g.anio : (g.sol ? '|sol:' + g.sol : '');
      const pide = (g.estadoSps === 'sin-sps' || g.estadoSps === 'pendiente') || (!g.sinMuestra && g.estadoMuestra === 'sin-enviar' && g.tdm) || (!g.sinMuestra && act.has('resultado') && g.estadoMuestra === 'analisis');
      if(!pide) return;
      const R = reg(key, g.res, g.sol); if(!R) return;
      const an = _PROG_AN[_etqAnCanon(g.analisis)] || String(g.analisis||'').slice(0,3).toUpperCase();
      const tdm = g.tdm || g.fecha || '';
      if(g.estadoSps === 'sin-sps') add(R, 'sps', 'Generar SPS', tdm, { an });
      else if(g.estadoSps === 'pendiente') add(R, 'core', 'SPS ' + g.sps + ' sin CORE', g.aviso || tdm, { an });
      if(g.estadoMuestra === 'sin-enviar' && g.tdm) add(R, 'envio', 'Sin fecha de envío', g.tdm, { an });
      if(!g.sinMuestra && g.estadoMuestra === 'analisis' && g.envio){ const d = Math.round((hoy - new Date(g.envio + 'T00:00:00'))/864e5); if(d > 30) add(R, 'resultado', 'Sin resultado', g.envio, { an, venc:true }); }
    });
  }
  // Muestreos programados vencidos o para hoy
  if(ok('seguimiento') && act.has('muestreo')){
    let prog = [];
    try { prog = _progDatos(false).filter(x=>x.f <= hoy); } catch(e){}
    prog.forEach(x=>{
      const R = reg(_ihClaveDe(x.res, x.sol), x.res, x.sol);
      const iso = _progIso(x.f);
      x.an.forEach(a=>add(R, 'muestreo', iso === hoyIso ? 'Muestrear hoy' : 'Muestreo vencido', iso, { an:a, hoy: iso === hoyIso }));
    });
  }
  // Injertación y brotación (expedientes), solo si el usuario los marcó
  if(ok('seguimiento') && (act.has('inj') || act.has('brot'))){
    try {
      if(!(_pendData.inj||[]).length && !(_pendData.r1||[]).length && !(_pendData.r2||[]).length) _pendConstruir();
      const vistos = new Set();
      [['inj','Fecha de injertación','inj'],['r1','Brotación 1','brot'],['r2','Brotación 2','brot']].forEach(([k, t, tipo])=>{
        if(!act.has(tipo)) return;
        (_pendData[k]||[]).forEach(p=>{
          const m = String(p.clave||'').match(/^Res\.\s*(\S+)|^Sol\.\s*(\S+)/); if(!m) return;
          const res = m[1] || '', sol = m[2] || '';
          const key = _ihClaveDe(res, sol), u = key + '|' + k; if(vistos.has(u)) return; vistos.add(u);
          add(reg(key, res, sol), tipo, t, '', { venc: !!p.venc });
        });
      });
    } catch(e){}
  }
  // Sin cubículo = probablemente ya entregada sin registro completo: no se lista.
  return Object.values(regs).filter(R=>R.items.length && R.cub);
}
function _ihPendHtml(){
  const e = _ihEsc, T = _IH_PEND_TIPOS;
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const todos = _ihPendDatos();
  const act = _ihPendTiposActivos();
  const cnt = {}; Object.keys(T).forEach(k=>cnt[k] = 0);
  todos.forEach(R=>{ const ts = new Set(R.items.map(i=>i.tipo)); ts.forEach(t=>cnt[t]++); });
  if(_ihPendFiltro && !cnt[_ihPendFiltro]) _ihPendFiltro = '';
  const lista = todos.map(R=>{
    const items = _ihPendFiltro ? R.items.filter(i=>i.tipo===_ihPendFiltro) : R.items;
    const fechas = items.map(i=>i.fecha).filter(Boolean).sort();
    const rojo = items.some(i=>T[i.tipo].sev==='r' || i.venc);
    return { R, items, f0:fechas[0]||'', rojo };
  }).filter(x=>x.items.length)
    .sort((a,b)=>(b.rojo-a.rojo) || ((a.f0||'9999').localeCompare(b.f0||'9999')) || a.R.label.localeCompare(b.R.label));
  const col = { r:['#FDECEC','#C81E24'], a:['#FEF3E2','#B45309'], b:['#EAF3FB','#005691'] };
  const chip = (R, grupo)=>{
    const i0 = grupo[0], d = T[i0.tipo], sev = (i0.venc && d.sev==='b') ? 'a' : (i0.hoy ? 'b' : d.sev), c = col[sev];
    const ans = [...new Set(grupo.map(i=>i.an).filter(Boolean))];
    const f = grupo.map(i=>i.fecha).filter(Boolean).sort()[0] || '';
    const tit = d.t + (ans.length ? ' · ' + ans.join(', ') : '') + (f ? ' · ' + _ihDM(f) : '');
    return `<button type="button" class="ih-pc" style="background:${c[0]};color:${c[1]}" title="${e(tit)} — abrir Etapa ${_IH_ROM[d.st]}" onclick="event.stopPropagation();_ihAbrirClave(${jsq((R.key))},${d.st})">${e(i0.txt)}${ans.length ? ' ' + ans.map(a=>`<i class="prog-an prog-${e(a)}">${e(a)}</i>`).join('') : ''}${grupo.length > 1 && !ans.length ? ' ×' + grupo.length : ''}</button>`;
  };
  const filas = lista.slice(0, _ihPendTodos ? lista.length : 8).map(x=>{
    const g = {}; x.items.forEach(i=>{ const k = i.tipo + '|' + i.txt; (g[k] = g[k] || []).push(i); });
    const orden = Object.keys(T);
    const chips = Object.values(g).sort((a,b)=>orden.indexOf(a[0].tipo)-orden.indexOf(b[0].tipo)).map(gr=>chip(x.R, gr)).join('');
    const dias = x.f0 ? Math.round((hoy - new Date(x.f0 + 'T00:00:00'))/864e5) : null;
    const desde = x.f0 ? `${_ihDM(x.f0)}${dias > 0 ? ' <span class="ih-pd">· ' + dias + ' d</span>' : ''}` : '—';
    return `<tr onclick="_ihAbrirClave(${jsq((x.R.key))})" title="Abrir"><td class="m"><b>${e(x.R.label)}</b></td><td class="imp">${e(x.R.imp)}</td><td class="m cub">${e(x.R.cub||'—')}</td><td><div class="pcw">${chips}</div></td><td class="m">${desde}</td></tr>`;
  }).join('');
  const fbtn = (k, t, n)=>`<button type="button" class="ih-pf${_ihPendFiltro===k?' sel':''}" onclick="_ihPendFiltrar(${jsq(k)})"${n===0?' disabled':''}>${t} <b>${n}</b></button>`;
  const filtros = fbtn('', 'Todos', todos.length) + Object.keys(T).filter(k=>act.includes(k)).map(k=>fbtn(k, T[k].t, cnt[k])).join('');
  const cfg = _ihPendCfgAbierto ? `<div class="ih-pcfg"><span>Mostrar en Pendientes:</span>${Object.keys(T).map(k=>`<label><input type="checkbox"${act.includes(k)?' checked':''} onchange="_ihPendMarcar(${jsq(k)},this.checked)"> ${e(T[k].t)}</label>`).join('')}<button type="button" class="btn btn-nv btn-sm" onclick="_ihPendCfg()">Listo</button></div>` : '';
  const mas = lista.length > 8 ? `<button type="button" class="btn btn-gh btn-sm" style="margin-top:8px" onclick="_ihPendTodos=!_ihPendTodos;_ihPendRefrescar()">${_ihPendTodos ? 'Ver menos' : 'Ver todos (' + lista.length + ')'}</button>` : '';
  return `<div class="ih-ch"><span class="ih-lbl">Pendientes · por registro</span><span class="ih-cn2">${todos.length} registro${todos.length===1?'':'s'} con pendientes <button type="button" class="btn btn-gh btn-sm" style="margin-left:6px" onclick="_ihPendCfg()" title="Elegir qué tipos de pendientes mostrar">Elegir pendientes</button></span></div>` +
    cfg + `<div class="ih-pfs">${filtros}</div>` +
    (filas ? `<table class="ih-rt ih-pt"><thead><tr><th>Registro</th><th class="imp">Importador</th><th class="cub">Cub.</th><th>Pendiente</th><th>Desde</th></tr></thead><tbody>${filas}</tbody></table>${mas}`
      : '<div class="ih-vacio">' + (act.length ? '✓ Sin pendientes.' : 'No hay tipos de pendientes marcados. Use «Elegir pendientes».') + '</div>');
}
function _ihPendFiltrar(k){ _ihPendFiltro = k; _ihPendTodos = false; _ihPendRefrescar(); }
function _ihPendRefrescar(){ const el = document.getElementById('ih-pend'); if(el){ try { el.innerHTML = _ihPendHtml(); el.hidden = false; } catch(er){ console.warn('Inicio pendientes', er); } } try { if(typeof window._ihFit === 'function') window._ihFit(); } catch(er){} }
function _ihChipsHtml(){
  const e = _ihEsc;
  const l = _ihRecientes().slice(0,5).filter(x=>getRowsForKey(x.k).length);
  return l.map(x=>`<button type="button" class="ih-chip" onclick="_ihAbrirClave(${jsq((x.k))})">${e(x.k.startsWith('|sol:') ? 'Sol. ' + x.k.slice(5) : 'Res. ' + x.k.split('|')[0])}</button>`).join('');
}
// ── Capacidad de cubículos en Inicio ──────────────────────────────────────
// Las dos tablas que se necesitan para decidir si se puede recibir material:
// qué cubículos se liberan y qué está por llegar. Reutiliza _capCalcular() del
// módulo Capacidad, así los números de Inicio nunca difieren de los de allá.
// Devuelve '' si todavía no hay datos del Sheet: el bloque queda oculto.
function _ihCapHtml(){
  // gsData se declara con let en 10-core.js, así que NO existe como window.gsData.
  const _gd = (typeof gsData !== 'undefined' && gsData) ? gsData : [];
  if(typeof _capCalcular !== 'function' || typeof _capTablaLib !== 'function' || !_gd.length) return '';
  if(!document.getElementById('cap-hor')) return '';   // la etapa Capacidad aún no está en el DOM
  let d;
  try { d = _capCalcular(); } catch(e){ console.warn('Inicio capacidad', e); return ''; }
  if(!d || !d.minM) return '';
  // Mismas dos tarjetas del módulo Capacidad, con el mismo markup y las mismas
  // clases: las filas salen de _capTablaLib/_capTablaPend, así Inicio y
  // Capacidad no pueden mostrar columnas ni cifras distintas.
  return `<span class="ih-lbl">Capacidad de cubículos</span>
    <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:baseline;font-size:12px;color:#475569;margin:-2px 0 10px">
      <span>Libres hoy <b style="font-family:var(--mono);color:#005691">${d.libresHoy}</b></span>
      <span>Por llegar <b style="font-family:var(--mono);color:#C2416B">${(d.pend||[]).length}</b></span>
      <span>Mínimo proyectado <b style="font-family:var(--mono);color:${d.minM.libre<d.umb?'#C81E24':'#005691'}">${d.minM.libre}</b></span>
      <span style="margin-left:auto"><a href="#" onclick="abrirDesdeInicio('capacidad');return false" style="color:#006cb8">Abrir Capacidad</a></span>
    </div>
    <div class="cap-grid2" style="grid-template-columns:1fr 1fr">
      <div class="cap-card"><h3>Próximas liberaciones</h3><div class="cap-sub">Cubículos ordenados por fecha de levantamiento estimada</div><div class="cap-scroll"><table class="cap-tbl">${_capTablaLib(d.lista)}</table></div></div>
      <div class="cap-card"><h3>Solicitudes por llegar</h3><div class="cap-sub">Demanda comprometida que ocupará cubículos</div><div class="cap-scroll"><table class="cap-tbl">${_capTablaPend(d.pend)}</table></div></div>
    </div>`;
}
function _ihPaneles(d){
  const set = (id, h)=>{ const el = document.getElementById(id); if(el){ el.innerHTML = h; el.hidden = false; } };
  try { set('ih-tareas', _ihTareasHtml(d || {})); } catch(e){ console.warn('Inicio tareas', e); }
  try { const h = _ihCapHtml(); const c = document.getElementById('ih-cap'); if(c){ c.innerHTML = h; c.hidden = !h; } } catch(e){ console.warn('Inicio capacidad', e); }
  try { set('ih-semana', _ihSemanaHtml()); } catch(e){ console.warn('Inicio semana', e); }
  try { set('ih-pend', _ihPendHtml()); } catch(e){ console.warn('Inicio pendientes', e); }
  try { set('ih-rec', _ihRecHtml()); } catch(e){ console.warn('Inicio recientes', e); }
  try { const c = document.getElementById('ih-chips'); if(c) c.innerHTML = _ihChipsHtml(); } catch(e){}
}
document.addEventListener('keydown', e=>{
  if((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')){
    const ih = document.getElementById('inicio-home');
    if(ih && ih.classList.contains('on')){ e.preventDefault(); const q = document.getElementById('ih-q'); if(q){ q.focus(); q.select(); } }
  }
});


// ── Inicio personalizable: bloques movibles con diseños preestablecidos ──
// Diseño = { side:[id…], main:[{id,w}…], ocultos:[id…] }. Se guarda por usuario en este navegador.
const _IH_BLOQUES = {
  kpis:      { t:'Indicadores de hoy',      lado:true  },
  etapas:    { t:'Etapas del proceso',      lado:true  },
  tareas:    { t:'Qué hacer hoy',           lado:true  },
  capacidad: { t:'Capacidad de cubículos',  lado:false },
  semana:    { t:'Muestreos (2 semanas)',   lado:false },
  pendientes:{ t:'Pendientes',              lado:false },
  recientes: { t:'Seguir trabajando',       lado:false },
  modulos:   { t:'Módulos',                 lado:true  }
};
const _IH_PRESETS = {
  E2: { n:'Barra lateral', side:['etapas','modulos'], main:[{id:'kpis',w:12},{id:'capacidad',w:12},{id:'tareas',w:5},{id:'semana',w:7},{id:'pendientes',w:12},{id:'recientes',w:12}] },
  E1: { n:'Etapas bajo indicadores', side:[], main:[{id:'kpis',w:12},{id:'capacidad',w:12},{id:'etapas',w:12},{id:'tareas',w:5},{id:'semana',w:7},{id:'pendientes',w:12},{id:'recientes',w:7},{id:'modulos',w:5}] }
};
const _IH_ANCHOS = [[12,'Completo'],[8,'2/3'],[7,'7/12'],[6,'1/2'],[5,'5/12'],[4,'1/3']];
let _ihLay = null, _ihDragId = null;
window._ihEnEdicion = false;
function _ihLayoutClave(){ const u = (window._currentUser||{}).user || ''; return 'eca_inicio_layout_' + String(u).toLowerCase(); }
function _ihLayoutDe(p){ const x = _IH_PRESETS[p] || _IH_PRESETS.E2; return { preset:p in _IH_PRESETS ? p : 'E2', side:x.side.slice(), main:x.main.map(b=>({id:b.id, w:b.w})), ocultos:[] }; }
function _ihLayoutNormalizar(L){
  const ok = id => Object.prototype.hasOwnProperty.call(_IH_BLOQUES, id), vistos = new Set();
  const out = { preset:L && L.preset || '', side:[], main:[], ocultos:[] };
  const W = _IH_ANCHOS.map(a=>a[0]);
  ((L && L.side) || []).forEach(id=>{ if(!ok(id) || vistos.has(id)) return; vistos.add(id); if(_IH_BLOQUES[id].lado) out.side.push(id); else out.main.push({id, w:12}); });
  ((L && L.main) || []).forEach(b=>{ const id = b && b.id; if(!ok(id) || vistos.has(id)) return; vistos.add(id); out.main.push({ id, w: W.includes(+b.w) ? +b.w : 12 }); });
  ((L && L.ocultos) || []).forEach(id=>{ if(!ok(id) || vistos.has(id)) return; vistos.add(id); out.ocultos.push(id); });
  const ordE2 = _IH_PRESETS.E2.side.concat(_IH_PRESETS.E2.main.map(b=>b.id));
  Object.keys(_IH_BLOQUES).forEach(id=>{
    if(vistos.has(id)) return;
    const sig = ordE2.slice(ordE2.indexOf(id) + 1).find(x=>out.main.some(b=>b.id===x));
    const i = sig ? out.main.findIndex(b=>b.id===sig) : -1;
    const def = _IH_PRESETS.E2.main.find(b=>b.id===id);
    out.main.splice(i < 0 ? out.main.length : i, 0, { id, w: def ? def.w : 12 });
  });
  return out;
}
function _ihLayoutCargar(){
  let L = null;
  try { const t = localStorage.getItem(_ihLayoutClave()); if(t) L = JSON.parse(t); } catch(e){ L = null; }
  _ihLay = _ihLayoutNormalizar(L || _ihLayoutDe('E2'));
  return _ihLay;
}
function _ihLayoutGuardar(){ try { localStorage.setItem(_ihLayoutClave(), JSON.stringify(_ihLay)); } catch(e){} }
function _ihLayoutRender(){
  if(!_ihLay) _ihLayoutCargar();
  const side = document.getElementById('ih-zside'), main = document.getElementById('ih-zmain'), pool = document.getElementById('ih-pool'), lay = document.getElementById('ih-lay');
  if(!side || !main || !pool) return;
  const blk = id => document.getElementById('ihb-' + id);
  _ihLay.side.forEach(id=>{ const b = blk(id); if(b){ b.style.gridColumn = ''; b.dataset.w = ''; side.appendChild(b); } });
  _ihLay.main.forEach(x=>{ const b = blk(x.id); if(b){ b.style.gridColumn = 'span ' + x.w; b.dataset.w = String(x.w); main.appendChild(b); } });
  _ihLay.ocultos.forEach(id=>{ const b = blk(id); if(b) pool.appendChild(b); });
  if(lay){ lay.classList.toggle('sin-lado', !_ihLay.side.length); lay.classList.toggle('ih-edit', !!window._ihEnEdicion); }
  document.querySelectorAll('#inicio-home .ih-blk').forEach(b=>{ b.draggable = !!window._ihEnEdicion; });
  if(window._ihEnEdicion){ _ihBlkTools(); _ihCfgRender(); }
  try { if(typeof window._ihFit === 'function') window._ihFit(); } catch(e){}
}
function _ihBlkTools(){
  const e = _ihEsc, L = _ihLay;
  const ico = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const ubic = id => { let i = L.side.indexOf(id); if(i >= 0) return { z:'side', i, n:L.side.length }; i = L.main.findIndex(b=>b.id===id); return { z:'main', i, n:L.main.length, w:(L.main[i]||{}).w }; };
  Object.keys(_IH_BLOQUES).forEach(id=>{
    const b = document.getElementById('ihb-' + id); if(!b) return;
    const t = b.querySelector('.ih-btool'); if(!t) return;
    const u = ubic(id), def = _IH_BLOQUES[id];
    const sel = u.z === 'main' ? `<select title="Ancho del bloque" onchange="_ihAncho(${jsq(id)},this.value)">${_IH_ANCHOS.map(a=>`<option value="${escA(a[0])}"${a[0]===u.w?' selected':''}>${a[1]}</option>`).join('')}</select>` : '';
    const zona = u.z === 'main'
      ? (def.lado ? `<button type="button" title="Pasar a la barra lateral" onclick="_ihMover(${jsq(id)},'side',null,true)">${ico('chev-l')}Lateral</button>` : '')
      : `<button type="button" title="Pasar a la zona principal" onclick="_ihMover(${jsq(id)},'main',null,true)">Principal${ico('chev-r')}</button>`;
    t.innerHTML = `<span class="gp" title="Arrastre para mover">${ico('grip')}</span><span class="nm">${e(def.t)}</span>${sel}` +
      `<button type="button" title="Subir" onclick="_ihPaso(${jsq(id)},-1)"${u.i<=0?' disabled':''}>${ico('chev-u')}</button>` +
      `<button type="button" title="Bajar" onclick="_ihPaso(${jsq(id)},1)"${u.i>=u.n-1?' disabled':''}>${ico('chev-d')}</button>` +
      zona + `<button type="button" title="Ocultar este bloque" onclick="_ihOcultar(${jsq(id)})">${ico('eye-off')}</button>`;
    b.ondragstart = ev=>{ _ihDragId = id; b.classList.add('drag'); try { ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', id); } catch(er){} };
    b.ondragend = ()=>{ _ihDragId = null; document.querySelectorAll('#inicio-home .ih-blk').forEach(x=>x.classList.remove('drag','ins-a','ins-d')); };
  });
}
function _ihCfgRender(){
  const c = document.getElementById('ih-cfg'); if(!c) return;
  const e = _ihEsc, L = _ihLay;
  const pres = Object.keys(_IH_PRESETS).map(k=>`<button type="button" class="btn btn-gh btn-sm${L.preset===k?' sel':''}" onclick="_ihPreset(${jsq(k)})" title="Aplicar el diseño preestablecido ${k}">${k} · ${e(_IH_PRESETS[k].n)}</button>`).join('');
  const ocu = L.ocultos.length ? `<div class="gr"><span>Ocultos</span>${L.ocultos.map(id=>`<button type="button" class="btn btn-gh btn-sm" onclick="_ihMostrar(${jsq(id)})" title="Volver a mostrar">+ ${e(_IH_BLOQUES[id].t)}</button>`).join('')}</div>` : '';
  c.innerHTML = `<span class="tt">Personalizar Inicio</span><span class="ay">Arrastre cada bloque o use las flechas. Los cambios se guardan en este navegador.</span>` +
    `<div class="gr"><span>Diseños</span>${pres}</div>${ocu}` +
    `<div class="fin"><button type="button" class="btn btn-gh btn-sm" onclick="_ihPreset('E2')">Restablecer</button><button type="button" class="btn btn-nv btn-sm" onclick="_ihEditar(false)">Listo</button></div>`;
  c.classList.add('on');
}
function _ihEditar(on){
  window._ihEnEdicion = !!on;
  if(!_ihLay) _ihLayoutCargar();
  const c = document.getElementById('ih-cfg');
  if(!on && c){ c.classList.remove('on'); c.innerHTML = ''; }
  _ihLayoutRender();
  if(on){ try { document.getElementById('inicio-home').scrollTop = 0; } catch(e){} }
}
function _ihCambio(){ _ihLay.preset = ''; _ihLay = _ihLayoutNormalizar(_ihLay); _ihLayoutGuardar(); _ihLayoutRender(); }
function _ihPreset(k){ _ihLay = _ihLayoutDe(k); _ihLayoutGuardar(); _ihLayoutRender(); }
function _ihAncho(id, w){ const b = _ihLay.main.find(x=>x.id===id); if(b){ b.w = +w || 12; _ihCambio(); } }
function _ihSacar(id){
  let w = 0; const i = _ihLay.main.findIndex(x=>x.id===id);
  if(i >= 0){ w = _ihLay.main[i].w; _ihLay.main.splice(i,1); }
  _ihLay.side = _ihLay.side.filter(x=>x!==id); _ihLay.ocultos = _ihLay.ocultos.filter(x=>x!==id);
  return w;
}
function _ihMover(id, zona, refId, despues){
  if(!_IH_BLOQUES[id] || id === refId) return;
  if(zona === 'side' && !_IH_BLOQUES[id].lado){ setS('«' + _IH_BLOQUES[id].t + '» necesita la zona principal por su ancho.', 'warn'); return; }
  const w = _ihSacar(id) || (zona === 'main' ? 6 : 12);
  if(zona === 'side'){
    let i = refId ? _ihLay.side.indexOf(refId) : -1; if(i < 0) i = _ihLay.side.length; else if(despues) i++;
    _ihLay.side.splice(i, 0, id);
  } else {
    let i = refId ? _ihLay.main.findIndex(x=>x.id===refId) : -1; if(i < 0) i = _ihLay.main.length; else if(despues) i++;
    _ihLay.main.splice(i, 0, { id, w });
  }
  _ihCambio();
}
function _ihPaso(id, d){
  const L = _ihLay; let a = L.side, i = a.indexOf(id);
  if(i < 0){ a = L.main; i = a.findIndex(x=>x.id===id); }
  const j = i + d; if(i < 0 || j < 0 || j >= a.length) return;
  const t = a[i]; a[i] = a[j]; a[j] = t; _ihCambio();
}
function _ihOcultar(id){ _ihSacar(id); _ihLay.ocultos.push(id); _ihCambio(); }
function _ihMostrar(id){ _ihSacar(id); _ihLay.main.push({ id, w:12 }); _ihCambio(); }
function _ihDragOver(ev){
  if(!_ihDragId || !window._ihEnEdicion) return;
  ev.preventDefault();
  document.querySelectorAll('#inicio-home .ih-blk.ins-a,#inicio-home .ih-blk.ins-d').forEach(x=>x.classList.remove('ins-a','ins-d'));
  const z = ev.currentTarget, b = ev.target.closest && ev.target.closest('.ih-blk');
  if(b && b.dataset.id !== _ihDragId && z.contains(b)){
    const r = b.getBoundingClientRect();
    const desp = z.dataset.zona === 'side' ? ev.clientY > r.top + r.height/2 : ev.clientX > r.left + r.width/2;
    b.classList.add(desp ? 'ins-d' : 'ins-a');
  }
}
function _ihDrop(ev){
  if(!_ihDragId || !window._ihEnEdicion) return;
  ev.preventDefault();
  const z = ev.currentTarget, b = ev.target.closest && ev.target.closest('.ih-blk');
  let ref = null, desp = true;
  if(b && b.dataset.id !== _ihDragId && z.contains(b)){
    const r = b.getBoundingClientRect(); ref = b.dataset.id;
    desp = z.dataset.zona === 'side' ? ev.clientY > r.top + r.height/2 : ev.clientX > r.left + r.width/2;
  }
  const id = _ihDragId; _ihDragId = null;
  _ihMover(id, z.dataset.zona, ref, desp);
}


// ── Tema de Inicio (por usuario, en este navegador) ──
const _IH_TEMAS = ['', 'glassy'];
function _ihTemaClave(){ return 'eca_inicio_tema_' + String((window._currentUser||{}).user || '').toLowerCase(); }
function _ihTemaAplicar(){
  let t = '';
  try { t = localStorage.getItem(_ihTemaClave()) || ''; } catch(e){}
  if(_IH_TEMAS.indexOf(t) < 0) t = '';
  const ih = document.getElementById('inicio-home') || document.createElement('div');
  _IH_TEMAS.forEach(x=>{ if(x) ih.classList.remove('tema-' + x); });
  if(t) ih.classList.add('tema-' + t);
  // El tema se aplica también al resto de las páginas
  ['claro','oscuro','invernadero','calido'].concat(_IH_TEMAS).forEach(x=>{ if(x) document.body.classList.remove('tema-' + x); });
  if(t) document.body.classList.add('tema-' + t);
  const sel = document.getElementById('ih-tema'); if(sel) sel.value = t;
}
function _ihTema(t){
  try { if(t) localStorage.setItem(_ihTemaClave(), t); else localStorage.removeItem(_ihTemaClave()); } catch(e){}
  _ihTemaAplicar();
}

let _ihHoyTimer = null;
function _ihSegContar(r){
  if(typeof renderSeguimientoTabla!=='function' || !document.getElementById('seg-tbody')) return null;
  const prev = _segR;
  try {
    _segR = r; renderSeguimientoTabla();
    const m = String((document.getElementById('seg-count')||{}).textContent||'').match(/(\d+)/);
    return m ? parseInt(m[1],10) : 0;
  } catch(e){ return null; }
  finally { _segR = prev; }
}
function _ihHoyDatos(){
  if(typeof gsData==='undefined' || !gsData || !gsData.length) return null;
  const d = {};
  try { if(!_alerts.length) buildAlerts(); } catch(e){}
  try {
    const rec = (_alerts||[]).filter(a=>a.tag==='RECEPCIÓN');
    d.recep = new Set(rec.map(a=>a.reg||a.key)).size;
    d.recepVenc = new Set(rec.filter(a=>a.severity==='vencido').map(a=>a.reg||a.key)).size;
  } catch(e){}
  d.prox7 = _ihSegContar('prox7');
  d.venc = _ihSegContar('venc');
  try { if(typeof renderSeguimientoTabla==='function') renderSeguimientoTabla(); } catch(e){}
  try { const c = _capCalcular(); d.libres = c.libresHoy; d.cap = c.cap; d.umb = c.umb; } catch(e){}
  // Pendientes de registro: expedientes (no filas por variedad), por tipo.
  try {
    _pendConstruir();
    const u = L => new Set((L||[]).map(r=>r.clave)).size;
    d.pendInj = u(_pendData.inj); d.pendR1 = u(_pendData.r1); d.pendR2 = u(_pendData.r2);
    d.pend = new Set([].concat(_pendData.inj||[], _pendData.r1||[], _pendData.r2||[]).map(r=>r.clave)).size;
  } catch(e){}
  try {
    let corte = _msAnioMin || '';
    try { const v = parseInt(localStorage.getItem('eca_anio_desde')||'',10); if(v>2000) corte = String(v); } catch(e){}
    d.sps = _msEntradas().hechas.filter(g=>g.estadoSps==='pendiente' &&
      (!corte || (/^\d{4}/.test(String(g.ref||'')) && String(g.ref).slice(0,4) >= corte))).length;
  } catch(e){}
  try { const n = _condResumen(_condCubiculos()); d.condMal = n.vencido + n.conflicto; d.condProx = n.proximo; } catch(e){}
  try { const a = _spsSinAvisoConteo(); d.spsAviso = a.an + a.est; d.spsAvisoEst = a.est; } catch(e){}
  try {
    d.compl = new Set((gsData||[]).filter(r => _complFilaPendiente(r) && !_statusIndicaCierre(r['Status'])).map(r => regLabel(r))).size;
  } catch(e){}
  return d;
}
function _ihHoyRender(){
  const box = document.getElementById('ih-hoy'); if(!box) return;
  clearTimeout(_ihHoyTimer);
  // Se dibuja después de la portada para que Inicio aparezca de inmediato.
  _ihHoyTimer = setTimeout(()=>{
    const d = _ihHoyDatos();
    if(!d){ box.hidden = true; return; }
    const ok = (typeof window._ihAllowed==='function') ? window._ihAllowed : ()=>true;
    const n = v => (v===null || v===undefined) ? '—' : v;
    const card = (cond, accion, lbl, val, sub, color, extra)=> cond
      ? `<button type="button" class="ih-hoy-c" style="border-left-color:${color}" onclick="${accion}"><span class="l">${lbl}</span><span class="n" style="color:${color}">${n(val)}${extra||''}</span><span class="s">${sub}</span></button>` : '';
    const cards =
      card(ok('alerts'), "_ihIr('recep')", 'Material por recibir', d.recep, d.recepVenc ? d.recepVenc+' con fecha de ingreso pasada' : 'Alertas · recepción', d.recepVenc ? '#B45309' : '#005691') +
      card(ok('seguimiento'), "_ihIr('prox7')", 'A muestrear (7 días)', d.prox7, 'Seguimiento', '#005691') +
      card(ok('seguimiento'), "_ihIr('venc')", 'Vencidos', d.venc, 'Seguimiento · muestreo y CCAA', d.venc ? '#C81E24' : '#005691') +
      card(ok('capacidad'), "_ihIr('cap')", 'Cubículos libres', d.libres, 'Capacidad', (d.libres!==undefined && d.umb!==undefined && d.libres < d.umb) ? '#C81E24' : '#005691', d.cap ? `<span class="t"> / ${d.cap}</span>` : '') +
      card(ok('seguimiento'), "_ihIr('pend')", 'Pendientes de registro', d.pend, d.pend ? `Injert. ${n(d.pendInj)} · Brot. 1: ${n(d.pendR1)} · Brot. 2: ${n(d.pendR2)}` : 'Injertación · Brotación 1 y 2', '#005691') +
      card(ok('capacidad'), "_ihIr('cond')", 'Fuera de condición', d.condMal, d.condProx ? d.condProx+' cambian en 7 días' : 'Capacidad · condición ambiental', d.condMal ? '#C81E24' : '#005691') +
      card(ok('bitacora'), "_ihIr('sps')", 'SPS sin CORE', d.sps, 'Bitácora · Muestreos', d.sps ? '#B45309' : '#005691') +
      card(ok('bitacora'), "_ihIr('aviso')", 'SPS sin aviso', d.spsAviso, d.spsAvisoEst ? 'Cupón por enviar · ' + d.spsAvisoEst + ' de estadía' : 'Cupón por enviar · Bitácora', d.spsAviso ? '#B45309' : '#005691') +
      card(ok('seguimiento') && d.compl > 0, "_ihIr('compl')", 'Análisis complementarios', d.compl, 'Variedades sin muestrear', '#B45309');
    if(!cards){ box.hidden = true; return; }
    box.innerHTML = `<div class="ih-hoy-h"><span class="ih-lbl">Hoy en la estación</span><span class="ih-hoy-nota">Cada cifra abre el módulo ya filtrado</span><button type="button" class="btn btn-gh btn-sm" style="margin-left:auto" onclick="pthAbrir()">Pendientes de hoy <span id="pth-cont" class="mono"></span></button></div><div class="ih-hoy-g" style="--n:${(cards.match(/class="ih-hoy-c"/g)||[]).length}">${cards}</div>`;
    box.hidden = false;
    setTimeout(()=>{ try { const c = document.getElementById('pth-cont'); if(c){ const n = pthTotal(); c.textContent = n ? '· ' + n : ''; } } catch(e){} try { _pthAuto(); } catch(e){} }, 250);
    try { _ihPaneles(d); } catch(e){}
    try { if(typeof window._ihFit==='function') window._ihFit(); } catch(e){}
  }, 60);
}
function _ihIr(k){
  if(k==='compl'){
    abrirDesdeInicio('seguimiento');
    setTimeout(()=>{ try{ _segTab('act'); const b=document.querySelector('.seg-rapido .chip-f[data-r="compl"]'); if(b) _segRapido(b); }catch(e){} }, 150);
    return;
  }
  if(k==='recep'){ abrirDesdeInicio('alerts'); setTimeout(()=>{ try{ _alSetTipo('RECEPCIÓN'); }catch(e){} }, 150); return; }
  if(k==='prox7' || k==='venc'){
    abrirDesdeInicio('seguimiento');
    setTimeout(()=>{ try{ _segTab('act'); const b=document.querySelector('.seg-rapido .chip-f[data-r="'+k+'"]'); if(b) _segRapido(b); }catch(e){} }, 150);
    return;
  }
  if(k==='cap'){ abrirDesdeInicio('capacidad'); setTimeout(()=>{ try{ capTab('ocup'); }catch(e){} }, 150); return; }
  if(k==='cond'){ abrirDesdeInicio('capacidad'); setTimeout(()=>{ try{ _condFiltro='accion'; capTab('cond'); }catch(e){} }, 150); return; }
  if(k==='pend'){ abrirDesdeInicio('seguimiento'); setTimeout(()=>{ try{ _segTab('pend'); }catch(e){} }, 150); return; }
  if(k==='aviso'){
    try{ _bitacoraAlcance = 'todas'; }catch(e){}
    abrirDesdeInicio('bitacora');
    setTimeout(()=>{ try{ bitSetVista({dataset:{vista:'muestreos'}}); const c=document.querySelector('#ms-estado .bit-chip[data-estado="aviso"]'); if(c) msSetEstado(c); }catch(e){} }, 150);
    return;
  }
  if(k==='sps'){
    try{ _bitacoraAlcance = 'todas'; }catch(e){}
    abrirDesdeInicio('bitacora');
    setTimeout(()=>{ try{ bitSetVista({dataset:{vista:'muestreos'}}); const c=document.querySelector('#ms-estado .bit-chip[data-estado="sps"]'); if(c) msSetEstado(c); }catch(e){} }, 150);
  }
}

// ══════════════════════════════════════════════════════════════════════
//  ALERTAS — descartadas y pospuestas: lista para restaurar una por una.
//  Restaurar agrega una fila con fecha vencida (la pestaña es append-only
//  y manda la fila más reciente), no borra filas de la planilla.
// ══════════════════════════════════════════════════════════════════════
function _alDescRotulo(k){ return String(k||'').split('||').filter(Boolean).join(' · '); }
function _alDescLista(){
  const out = [], vistos = {};
  const mapa = _alertasDescSheetCache || new Map();
  mapa.forEach((snooze, k)=>{
    if(!snooze || _snoozeVigente(snooze)){ out.push({k, snooze}); vistos[k]=1; }
  });
  (_getDescartadas()||[]).forEach(k=>{ if(!vistos[k]){ out.push({k, snooze:''}); vistos[k]=1; } });
  return out.sort((a,b)=>a.k.localeCompare(b.k,'es',{numeric:true}));
}
async function abrirDescartadas(){
  try { await _cargarAlertasDescartadasSheet(false); } catch(e){}
  const lista = _alDescLista();
  window._alDescCache = lista;
  const e = _tdmEsc;
  let html;
  if(!lista.length) html = '<p style="margin:0;color:#475569">No hay alertas descartadas ni pospuestas.</p>';
  else {
    html = `<p style="margin:0 0 10px;color:#475569">${lista.length} alerta${lista.length===1?'':'s'} oculta${lista.length===1?'':'s'}. Restaure solo las que necesite volver a ver.</p>
      <div style="max-height:55vh;overflow:auto;border:1px solid #E2E8F0;border-radius:8px"><table class="tbl" style="margin:0"><thead><tr><th>Alerta</th><th style="width:170px">Estado</th><th style="width:96px"></th></tr></thead><tbody>` +
      lista.map((x,i)=>`<tr><td>${e(_alDescRotulo(x.k))}</td><td style="font-size:12.5px;color:#475569">${x.snooze ? 'Pospuesta hasta '+e(x.snooze) : 'Descartada'}</td><td style="text-align:right"><button class="btn btn-gh btn-sm" onclick="restaurarAlertaUna(${i})">Restaurar</button></td></tr>`).join('') +
      `</tbody></table></div>
      <div style="margin-top:10px;text-align:right"><button class="btn btn-danger btn-sm" onclick="if(confirm('¿Restaurar todas las alertas descartadas y pospuestas?')){closeModal();restaurarAlertas();}">Restaurar todas</button></div>`;
  }
  showModalHtml('Alertas descartadas', html, closeModal, 'Cerrar', 'btn-gh');
}
async function restaurarAlertaUna(i){
  const x = (window._alDescCache||[])[i]; if(!x) return;
  const ayer = _addDiasDDMMYYYY(-1);
  _setDescartadas((_getDescartadas()||[]).filter(k=>k!==x.k));
  _alertasDescSheetCache = _alertasDescSheetCache || new Map();
  _alertasDescSheetCache.set(x.k, ayer);
  try { buildAlerts(); renderAlertsStage(); } catch(e){}
  setS('Alerta restaurada: '+_alDescRotulo(x.k)+'.','ok');
  abrirDescartadas();
  try {
    await ensureToken();
    await _asegurarTabAlertasDescartadas();
    const usuario = (typeof _obtenerUsuarioActual === 'function') ? await _obtenerUsuarioActual() : '';
    await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_ALERTAS_DESC}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {method:'POST', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[[x.k, _nowStrSAG(), "'"+ayer, (usuario||'')+' (restaurada)']]})});
  } catch(e){ console.error('No se pudo registrar la restauración en el Sheet:', e); }
}

// ══════════════════════════════════════════════════════════════════════
//  CONDICIÓN AMBIENTAL POR CUBÍCULO — «está en» / «debería estar en».
//  Solo lectura sobre Detalle. Reglas:
//   · Está en: condición del último cambio con Fecha Real de CCAA (si no hay, Normal).
//   · Debería: el primer análisis aún sin toma de muestra, ordenado por
//     Fecha estimada de CCAA; manda desde que esa fecha llega. Con la
//     muestra tomada pasa al análisis siguiente. Sin pendientes: Normal.
//   · Conflicto: cuarentenas del mismo cubículo que exigen condiciones distintas.
// ══════════════════════════════════════════════════════════════════════
const _COND_COLOR = { Virus:['#CFE3F7','#0C447C'], Hongo:['#DCD9FB','#3C3489'], Bacteria:['#F6D5C9','#993C1D'], Normal:['#E7E4DA','#444441'] };
const _COND_EST_TXT = { vencido:'Cambio vencido', solicitado:'Solicitado, sin confirmar', conflicto:'Conflicto', proximo:'Cambia pronto', normalizar:'Puede volver a Normal', ok:'Correcta' };
function _condChip(c, extra){
  const k = _COND_COLOR[c] || _COND_COLOR.Normal;
  return `<span class="cond-chip" style="background:${k[0]};color:${k[1]}${extra?';'+extra:''}">${_tdmEsc(c||'—')}</span>`;
}
function _condHoyISO(){ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function _condDias(a, b){ return Math.round((new Date(b+'T12:00:00') - new Date(a+'T12:00:00')) / 864e5); }

// Grupos por análisis de un registro: condición, fechas de CCAA y de muestreo.
function _condGruposAnalisis(rows){
  const g = {};
  (rows||[]).forEach(r=>{
    const cond = _condCondicionRequerida(_condCodigoAnalisis(r));
    if(!cond) return;
    // Las filas de muestreo complementario forman su propio grupo: si se
    // juntaran con el análisis principal ya muestreado, el grupo quedaría
    // «hecho» y el cubículo pasaría a pedir otra condición (caso Res. 587/2025).
    const compl = !!String(r['Muestreo Complementario']||'').trim();
    const an = _msAnalisis(r['Análisis']) + (compl ? ' (complementario)' : '');
    const k = an + '|' + cond;
    const x = g[k] = g[k] || { analisis:an, cond, ccaaEst:'', ccaaReal:'', tdm:'', fem:'', falta:false };
    const ce = _msFecha(r['Fecha estimada de CCAA']), cr = _msFecha(r['Fecha Real de CCAA']);
    const tm = _msFecha(r['Fecha muestreo/Indexaje']) || _msFecha(r['Fecha de envío']), fe = _msFecha(r['Fecha Estimada Muestreo']);
    if(ce && (!x.ccaaEst || ce < x.ccaaEst)) x.ccaaEst = ce;
    if(cr && cr > x.ccaaReal) x.ccaaReal = cr;
    if(tm && tm > x.tdm) x.tdm = tm;
    if(fe && (!x.fem || fe < x.fem)) x.fem = fe;
    // Pendiente: sin toma de muestra y sin resultado (una fila Analizada sin
    // fecha de TDM, p. ej. Fitoplasma histórico, ya no exige condición).
    if(!tm && !_complEsAnalizada(r['Estado Análisis'])) x.falta = true;
  });
  return Object.values(g);
}
function _condActualDe(grupos){
  let m = null;
  grupos.forEach(x=>{ if(x.ccaaReal && (!m || x.ccaaReal > m.desde)) m = { cond:x.cond, desde:x.ccaaReal }; });
  return m || { cond:'Normal', desde:'' };
}
// Estado de un registro. actual: {cond, desde} (si viene, es la del cubículo compartido).
function _condEstadoRegistro(rows, actual){
  const hoy = _condHoyISO();
  const grupos = _condGruposAnalisis(rows);
  if(!grupos.length) return null;
  actual = actual || _condActualDe(grupos);
  const pend = grupos.filter(x=>x.falta).sort((a,b)=>((a.ccaaEst||a.fem||'9999').localeCompare(b.ccaaEst||b.fem||'9999')));
  const out = { actual, grupos, deberia:null, siguiente:pend[0]||null, estado:'ok', dias:null, porque:'', solicitada:null };
  for(const r of rows){ const s=_condActualGuardada(r); if(s && s.label){ out.solicitada=s; break; } }
  const hechos = grupos.filter(x=>!x.falta && x.tdm).sort((a,b)=>b.tdm.localeCompare(a.tdm));
  const ult = hechos[0];
  if(!pend.length){
    out.deberia = 'Normal';
    out.porque = 'Todos los análisis ya tienen toma de muestra' + (ult ? ' (último: ' + ult.analisis + ', ' + _tdmDMY(ult.tdm) + ')' : '');
    out.estado = actual.cond === 'Normal' ? 'ok' : 'normalizar';
    return out;
  }
  const f = pend[0], ref = f.ccaaEst || f.fem;
  const prev = ult ? ult.analisis + ' ya muestreado (' + _tdmDMY(ult.tdm) + '). ' : '';
  if(ref && ref <= hoy){
    out.deberia = f.cond;
    out.porque = prev + f.analisis + ': cambio estimado ' + _tdmDMY(ref) + (f.fem ? ', muestreo prog. ' + _tdmDMY(f.fem) : '');
    if(actual.cond !== f.cond){
      out.dias = _condDias(ref, hoy);
      // Ya se pidió el cambio por correo: falta registrar «Cambio efectuado».
      out.estado = (out.solicitada && out.solicitada.label === f.cond) ? 'solicitado' : 'vencido';
    }
  } else {
    out.porque = prev + 'Siguiente: ' + f.analisis + (ref ? ', cambio estimado ' + _tdmDMY(ref) : ', sin fecha estimada');
    if(actual.cond !== f.cond && ref){ const d=_condDias(hoy, ref); if(d <= 7){ out.estado = 'proximo'; out.dias = d; } }
  }
  return out;
}

// Todos los cubículos ocupados con su estado de condición.
function _condCubiculos(){
  if(typeof gsData==='undefined' || !gsData || !gsData.length) return [];
  // Con complementario pendiente el material sigue en su cubículo (aunque esté Terminada/Entregada).
  const regs = _capRegistros().filter(g=>!g.cerrado && !g.filtro && g.ing && g.cubs.length && g.filas.some(r=>isActive(r) || _complFilaPendiente(r)));
  const porCub = {};
  regs.forEach(g=>{ g.cubs.forEach(c=>{ (porCub[c] = porCub[c] || []).push(g); }); });
  const ORD = { conflicto:0, vencido:1, solicitado:2, proximo:3, normalizar:4, ok:5 };
  return Object.keys(porCub).sort((a,b)=>a.localeCompare(b,'es',{numeric:true})).map(c=>{
    const gs = porCub[c];
    // Condición física del cubículo: el último cambio registrado entre sus cuarentenas.
    let actual = null;
    gs.forEach(g=>{ const a=_condActualDe(_condGruposAnalisis(g.filas)); if(a.desde && (!actual || a.desde > actual.desde)) actual = a; });
    actual = actual || { cond:'Normal', desde:'' };
    const items = gs.map(g=>({ g, e:_condEstadoRegistro(g.filas, actual) })).filter(x=>x.e);
    if(!items.length) return null;
    const exig = [...new Set(items.map(x=>x.e.deberia).filter(Boolean))];
    let estado = items.reduce((m,x)=>ORD[x.e.estado] < ORD[m] ? x.e.estado : m, 'ok');
    if(exig.length > 1) estado = 'conflicto';
    return { cub:c, actual, items, exig, estado };
  }).filter(Boolean);
}
function _condResumen(lista){
  const n = { ok:0, vencido:0, solicitado:0, proximo:0, conflicto:0, normalizar:0 };
  (lista||[]).forEach(x=>{ n[x.estado] = (n[x.estado]||0) + 1; });
  return n;
}

// ── Capacidad › pestaña «Condición ambiental» ───────────────────────────
let _condFiltro = 'accion';
function capTab(k){
  const o = $('cap-p-ocup'), c = $('cap-p-cond'); if(!o || !c) return;
  o.hidden = (k === 'cond'); c.hidden = (k !== 'cond');
  document.querySelectorAll('#cap-tabs .tab').forEach(b=>b.classList.toggle('active', b.dataset.k === k));
  if(k === 'cond') condRender(); else { try{ capRender(); }catch(e){} }
}
function condFiltrar(k){ _condFiltro = k; condRender(); }
function condRender(){
  const box = $('cap-p-cond'); if(!box) return;
  const e = _tdmEsc;
  if(typeof gsData==='undefined' || !gsData || !gsData.length){ box.innerHTML = '<div class="al-vacio">Conecte Google Sheets.</div>'; return; }
  const lista = _condCubiculos(), n = _condResumen(lista);
  const kpi = (k, lbl, val, sub, color)=>`<button type="button" class="cond-kpi${_condFiltro===k?' on':''}" onclick="condFiltrar(${jsq(k)})"><span class="l">${lbl}</span><span class="n" style="color:${color}">${val}</span><span class="s">${sub}</span></button>`;
  let h = `<div class="cond-kpis">
    ${kpi('ok','En la condición correcta', n.ok, 'cubículos ocupados', '#15803D')}
    ${kpi('vencido','Cambio vencido', n.vencido, 'debían cambiar y siguen igual', n.vencido?'#C81E24':'#005691')}
    ${kpi('solicitado','Solicitados sin confirmar', n.solicitado, 'falta registrar «Cambio efectuado»', n.solicitado?'#B45309':'#005691')}
    ${kpi('proximo','Cambian en 7 días', n.proximo, 'programar con mantención', n.proximo?'#B45309':'#005691')}
    ${kpi('conflicto','Conflicto en cubículo compartido', n.conflicto, 'cuarentenas que piden distinto', n.conflicto?'#7A2E8E':'#005691')}
    ${kpi('normalizar','Pueden volver a Normal', n.normalizar, 'todos los análisis muestreados', '#005691')}
  </div>`;
  // Mapa por invernadero
  const porInv = {};
  lista.forEach(x=>{ const inv = String(x.cub).split(/[.\-\s]/)[0] || '—'; (porInv[inv] = porInv[inv] || []).push(x); });
  h += `<section class="cap-card" style="margin-bottom:14px"><div class="cond-map-h"><h3 style="margin:0">Mapa de cubículos ocupados</h3><div class="cond-ley">${['Virus','Hongo','Bacteria','Normal'].map(c=>_condChip(c)).join('')}<span class="cond-ley-x">Fuera de condición</span></div></div>`;
  Object.keys(porInv).sort((a,b)=>a.localeCompare(b,'es',{numeric:true})).forEach(inv=>{
    h += `<div class="cond-inv"><span class="cond-inv-l">Inv. ${e(inv)}</span><div class="cond-grid">` + porInv[inv].map(x=>{
      const k = _COND_COLOR[x.actual.cond] || _COND_COLOR.Normal;
      const deb = x.exig.length === 1 ? x.exig[0] : '';
      const pie = x.estado === 'conflicto' ? '<span style="color:#7A2E8E;font-weight:600">conflicto</span>'
        : x.estado === 'vencido' ? `<span style="font-weight:600;color:${(_COND_COLOR[deb]||_COND_COLOR.Normal)[1]}">debe: ${e(deb)}</span>`
        : x.estado === 'solicitado' ? `<span style="color:#B45309">pedido: ${e(deb)}</span>`
        : x.estado === 'proximo' ? `<span style="color:#B45309">→ ${e(x.items[0].e.siguiente ? x.items[0].e.siguiente.cond : '')}</span>`
        : x.estado === 'normalizar' ? '<span style="color:#64748B">→ Normal</span>' : '<span style="color:#15803D">correcto</span>';
      const tit = x.items.map(i=>(i.g.res ? 'Res. '+i.g.res : 'Sol. '+i.g.sol)+' · '+(i.g.imp||'')).join('\n');
      return `<button type="button" class="cond-cell ${x.estado}" title="${e(tit)}" onclick="condFiltrar('todos');setTimeout(()=>{const t=document.getElementById('cond-f-${e(x.cub).replace(/[^\w]/g,'_')}');if(t)t.scrollIntoView({block:'center'});},50)"><span class="c">${e(x.cub)}${x.estado==='vencido'||x.estado==='conflicto'?'<b>!</b>':''}</span><span class="a" style="background:${k[0]};color:${k[1]}">${e(x.actual.cond)}</span><span class="p">${pie}</span></button>`;
    }).join('') + '</div></div>';
  });
  if(!lista.length) h += '<div class="al-vacio">No hay cubículos ocupados con análisis cargados.</div>';
  h += `<div class="cap-sub" style="margin-top:6px">Franja de color: condición en que está hoy (último cambio registrado). Debajo, lo que corresponde. Clic para ver el detalle.</div></section>`;
  // Tabla
  const filas = lista.filter(x=> _condFiltro==='todos' ? true : _condFiltro==='accion' ? x.estado!=='ok' : x.estado===_condFiltro);
  const nAcc = lista.filter(x=>x.estado!=='ok').length;
  h += `<section class="al-lista"><div class="al-lista-h"><b style="margin-right:auto">Detalle por cubículo</b><div class="al-chips">
    <button type="button" class="chip-f${_condFiltro==='accion'?' on':''}" onclick="condFiltrar('accion')">Requieren acción <span>${nAcc}</span></button>
    <button type="button" class="chip-f${_condFiltro==='todos'?' on':''}" onclick="condFiltrar('todos')">Todos <span>${lista.length}</span></button></div></div>
    <div class="al-scroll"><table class="tbl cond-tbl"><thead><tr><th style="width:80px">Cubículo</th><th>Cuarentena(s)</th><th style="width:150px">Está en</th><th style="width:150px">Debería estar en</th><th>Por qué</th><th style="width:150px">Estado</th><th style="width:170px"></th></tr></thead><tbody>`;
  if(!filas.length) h += `<tr><td colspan="7" class="al-vacio">${_condFiltro==='accion'?'Todos los cubículos están en la condición que corresponde.':'Sin cubículos en este filtro.'}</td></tr>`;
  filas.forEach(x=>{
    const regs = x.items.map(i=>`<a href="#" class="lnk-reg" onclick="event.preventDefault();_abrirRegistro(${jsq((i.g.res))},${jsq((i.g.res?fmtD(i.g.filas[0]['Fecha Res.']||'').substring(0,4):''))},${jsq((i.g.res?'':i.g.sol))})">${i.g.res?'Res. '+e(i.g.res):'Sol. '+e(i.g.sol)}</a>`).join(' · ');
    const imps = [...new Set(x.items.map(i=>i.g.imp).filter(Boolean))].join(' · ');
    const deb = x.exig.length ? x.exig.map(c=>_condChip(c,'font-weight:600')).join(' / ')
      : (x.items[0].e.siguiente ? _condChip(x.actual.cond) + ` <span class="al-sub">→ ${e(x.items[0].e.siguiente.cond)}${x.items[0].e.siguiente.ccaaEst?' '+e(_tdmDMY(x.items[0].e.siguiente.ccaaEst).slice(0,5)):''}</span>` : _condChip('Normal'));
    const porque = x.items.map(i=>(x.items.length>1?'<b>'+(i.g.res?'Res. '+e(i.g.res):'Sol. '+e(i.g.sol))+':</b> ':'')+e(i.e.porque)+(i.e.solicitada?` <span class="al-sub">· solicitado ${e(i.e.solicitada.label)}${i.e.solicitada.fecha?' el '+e(i.e.solicitada.fecha):''}</span>`:'')).join('<br>');
    const d0 = x.items.find(i=>i.e.estado===x.estado) || x.items[0];
    const est = x.estado==='vencido' ? `Vencido${d0.e.dias!=null?' hace '+d0.e.dias+' día'+(d0.e.dias===1?'':'s'):''}`
      : x.estado==='solicitado' ? `Solicitado${d0.e.solicitada&&d0.e.solicitada.fecha?' el '+String(d0.e.solicitada.fecha).slice(0,10):''}, sin confirmar`
      : x.estado==='proximo' ? `Cambia en ${d0.e.dias} día${d0.e.dias===1?'':'s'}` : _COND_EST_TXT[x.estado];
    if(x.estado==='solicitado') { /* texto propio */ }
    const col = {vencido:'#C81E24',solicitado:'#B45309',conflicto:'#7A2E8E',proximo:'#B45309',normalizar:'#475569',ok:'#15803D'}[x.estado];
    const claves = x.items.map(i=>(i.g.res||('sol:'+i.g.sol))+'|'+(i.e.deberia || (i.e.siguiente?i.e.siguiente.cond:'Normal')));
    const acc = x.estado==='solicitado'
      ? `<button class="btn btn-gh btn-sm" onclick="_condVerSeguimiento(${jsq((x.items[0].g.res||x.items[0].g.sol))})">Registrar cambio efectuado</button>`
      : x.estado==='conflicto'
      ? `<button class="btn btn-gh btn-sm" onclick="_abrirRegistro(${jsq((x.items[0].g.res))},'',${jsq((x.items[0].g.res?'':x.items[0].g.sol))})">Revisar expediente</button>`
      : x.estado==='ok' ? '' : `<button class="btn btn-${x.estado==='vencido'?'nv':'gh'} btn-sm" onclick='abrirModalCondiciones(${jsonAttr(claves)})'>Solicitar cambio</button>`;
    h += `<tr id="cond-f-${e(x.cub).replace(/[^\w]/g,'_')}" class="cond-r ${x.estado}"><td class="mono" style="font-weight:600">${e(x.cub)}</td><td>${regs}<div class="al-sub">${e(imps)}${x.items.length>1?' · cubículo compartido':''}</div></td>
      <td>${_condChip(x.actual.cond)}<div class="al-sub">${x.actual.desde?'desde '+e(_tdmDMY(x.actual.desde)):'sin cambio registrado'}</div></td>
      <td>${deb}</td><td style="font-size:12.5px;color:#334155">${porque}</td>
      <td style="font-weight:600;color:${col}">${e(est)}</td><td>${acc}</td></tr>`;
  });
  h += '</tbody></table></div></section>';
  box.innerHTML = h;
}

// Abre Seguimiento filtrado por la Res./Sol. para marcar «Cambio efectuado».
function _condVerSeguimiento(q){
  goStage('seguimiento');
  setTimeout(()=>{ try{ _segTab('act'); const b=document.getElementById('seg-buscar'); if(b){ b.value=q; } const t=document.querySelector('.seg-rapido .chip-f[data-r=""]'); if(t) _segRapido(t); else renderSeguimientoTabla(); }catch(e){} }, 150);
}
// Texto corto para cabeceras (Etapa IV, Bitácora, ficha TDM).
function _condTextoRegistro(key){
  try {
    const rows = getRowsForKey(key); if(!rows.length) return null;
    const cubs = _cubiculosDeFilas(rows);
    const cub = cubs.length ? (_condCubiculos().find(x=>x.cub===cubs[0]) || null) : null;
    const e2 = _condEstadoRegistro(rows, cub ? cub.actual : null);
    if(!e2) return null;
    const deb = e2.deberia || null;
    return { actual:e2.actual.cond, desde:e2.actual.desde, deberia:deb, estado: cub ? cub.estado : e2.estado, cub: cubs[0]||'', siguiente:e2.siguiente };
  } catch(err){ return null; }
}

// ══════════════════════════════════════════════════════════════════════
//  AVISO AL REGISTRAR LA TOMA DE MUESTRA — siguiente condición ambiental.
//  No envía nada solo: «Solicitar ahora» abre el correo de cambio de
//  condiciones ya existente con la cuarentena marcada.
// ══════════════════════════════════════════════════════════════════════
let _ccaaAvisoSilencio = false, _ccaaAvisoCtx = null;
// Análisis que no tenían toma de muestra antes de guardar y ahora sí.
function _ccaaNuevasTomas(antes, despues){
  const tiene = (rows)=>{ const s = {}; (rows||[]).forEach(r=>{ if(_msFecha(r['Fecha muestreo/Indexaje'])) s[_msAnalisis(r['Análisis'])] = 1; }); return s; };
  const a = tiene(antes), d = tiene(despues);
  return Object.keys(d).filter(k=>!a[k] && k && k!=='—');
}
// grupos: [{rows, analisis:[...]}] — uno por cuarentena.
function _ccaaAviso(grupos){
  if(_ccaaAvisoSilencio || !grupos || !grupos.length) return;
  const e = _tdmEsc;
  const items = grupos.map(g=>{
    const r0 = g.rows[0] || {};
    const res = String(r0['Res.']||'').trim(), sol = String(r0['Solicitud']||'').trim();
    const cubs = _cubiculosDeFilas(g.rows);
    const cub = cubs.length ? (_condCubiculos().find(x=>x.cub===cubs[0]) || null) : null;
    const est = _condEstadoRegistro(g.rows, cub ? cub.actual : null);
    if(!est) return null;
    const sig = est.siguiente;
    const condSig = sig ? sig.cond : 'Normal';
    const otros = cub ? cub.items.filter(i=>(i.g.res||'S'+i.g.sol)!==(res||'S'+sol) && (i.e.deberia||(i.e.siguiente&&i.e.siguiente.cond)) && (i.e.deberia||i.e.siguiente.cond)!==condSig) : [];
    return { res, sol, rot: res ? 'Res. '+res+(fmtD(r0['Fecha Res.']||'')?' / '+fmtD(r0['Fecha Res.']||'').slice(0,4):'') : 'Sol. '+sol,
      cub: cubs.join(', '), analisis: g.analisis, actual: est.actual, sig, condSig, otros,
      clave: (res || ('sol:'+sol)) + '|' + condSig, tdm: _tdmDMY(_msFecha(g.rows.map(r=>r['Fecha muestreo/Indexaje']).filter(Boolean).sort().slice(-1)[0]||'')) };
  }).filter(Boolean).filter(x=>x.condSig !== x.actual.cond);
  if(!items.length) return;
  _ccaaAvisoCtx = items;
  const hoy = _condHoyISO();
  const uno = items.length === 1 ? items[0] : null;
  let h = '<div class="ccaa-av">';
  if(uno){
    const ref = uno.sig ? (uno.sig.ccaaEst || '') : '';
    const pasado = ref && ref <= hoy;
    h += `<p class="ccaa-sub">${e(uno.rot)}${uno.cub?' · Cubículo '+e(uno.cub):''}${uno.tdm?' · tomada el '+e(uno.tdm):''}</p>
      <div class="ccaa-flujo"><div><div class="l">Condición actual</div>${_condChip(uno.actual.cond,'font-weight:600')}<div class="s">${uno.actual.desde?'desde '+e(_tdmDMY(uno.actual.desde)):'sin cambio registrado'}</div></div>
      <svg class="ic" style="width:26px;height:26px;color:#64748B" aria-hidden="true"><use href="#i-chev-d" transform="rotate(-90 12 12)"/></svg>
      <div><div class="l">${uno.sig?'Siguiente análisis: '+e(uno.sig.analisis):'Sin análisis pendientes'}</div>${_condChip(uno.condSig,'font-weight:600')}<div class="s">${ref?'cambio estimado <b>'+e(_tdmDMY(ref))+'</b>'+(pasado?' · <span style="color:#C81E24;font-weight:600">ya pasó</span>':''):(uno.sig?'sin fecha estimada':'vuelve a condición Normal')}</div></div></div>
      ${uno.sig && uno.sig.fem ? `<p class="ccaa-sub" style="margin-top:10px">Con la toma de ${e(uno.analisis.join(', '))} registrada, el cubículo ya puede pasar a ${e(uno.condSig)}. El muestreo de ${e(uno.sig.analisis)} está programado para el ${e(_tdmDMY(uno.sig.fem))}.</p>` : ''}
      ${uno.otros.length ? `<div class="ccaa-otro">Cubículo compartido: ${uno.otros.map(o=>e(o.g.res?'Res. '+o.g.res:'Sol. '+o.g.sol)+' sigue en '+e(o.e.deberia||o.e.siguiente.cond)).join('; ')}. Revise antes de pedir el cambio.</div>` : ''}`;
  } else {
    h += `<p class="ccaa-sub">${items.length} cuarentenas con toma de muestra recién registrada. Marque las que deben cambiar de condición.</p><table class="tbl" style="margin:0"><thead><tr><th style="width:30px"></th><th>Cuarentena</th><th>Está en</th><th>Pasa a</th><th>Cambio estimado</th></tr></thead><tbody>` +
      items.map((x,i)=>`<tr><td><input type="checkbox" class="ccaa-chk" data-i="${i}"${x.otros.length?'':' checked'}></td><td>${e(x.rot)}${x.cub?'<div class="al-sub">Cub. '+e(x.cub)+'</div>':''}${x.otros.length?'<div class="al-sub" style="color:#7A2E8E">cubículo compartido</div>':''}</td><td>${_condChip(x.actual.cond)}</td><td>${_condChip(x.condSig,'font-weight:600')}</td><td class="mono">${x.sig&&x.sig.ccaaEst?e(_tdmDMY(x.sig.ccaaEst)):'—'}</td></tr>`).join('') + '</tbody></table>';
  }
  const conflicto = uno && uno.otros.length;
  h += `<div class="ccaa-ops">
    <label class="${conflicto?'':'on'}"><input type="radio" name="ccaa-op" value="ahora"${conflicto?'':' checked'}><span><b>Solicitar el cambio ahora</b><small>Abre el correo de cambio de condiciones con ${uno?'esta cuarentena':'las marcadas'} ya seleccionada${uno?'':'s'}. Usted lo revisa y lo envía.</small></span></label>
    <label class="${conflicto?'on':''}"><input type="radio" name="ccaa-op" value="luego"${conflicto?' checked':''}><span><b>Recordarme en la fecha programada</b><small>Queda en Alertas › CCAA como hoy. Si la fecha ya pasó, aparece de inmediato como pendiente.</small></span></label>
    <label><input type="radio" name="ccaa-op" value="no"><span><b>No corresponde cambiar</b><small>Se pide un motivo y queda en la Bitácora.</small></span></label>
  </div>
  <label class="ccaa-sil"><input type="checkbox" id="ccaa-sil"> No volver a preguntar en esta sesión</label></div>`;
  showModalHtml(uno ? 'Toma de muestra registrada · ' + uno.analisis.join(', ') : 'Tomas de muestra registradas', h, _ccaaAvisoContinuar, 'Continuar', 'btn-nv');
  setTimeout(()=>{ document.querySelectorAll('.ccaa-ops input').forEach(i=>i.addEventListener('change',()=>{ document.querySelectorAll('.ccaa-ops label').forEach(l=>l.classList.toggle('on', l.querySelector('input').checked)); })); }, 0);
}
async function _ccaaAvisoContinuar(){
  const items = _ccaaAvisoCtx || [];
  const op = (document.querySelector('input[name="ccaa-op"]:checked')||{}).value || 'luego';
  if(($('ccaa-sil')||{}).checked) _ccaaAvisoSilencio = true;
  let sel = items;
  if(items.length > 1){ const m = [...document.querySelectorAll('.ccaa-chk:checked')].map(c=>items[+c.dataset.i]).filter(Boolean); sel = m; }
  closeModal();
  if(op === 'ahora'){
    if(!sel.length){ setS('No marcó ninguna cuarentena.','warn'); return; }
    abrirModalCondiciones(sel.map(x=>x.clave));
    return;
  }
  if(op === 'luego'){ setS('Queda pendiente en Alertas › CCAA según la fecha programada.','ok'); return; }
  const motivo = prompt('Motivo por el que no corresponde cambiar la condición:');
  if(motivo === null) return;
  try {
    await ensureToken(); await _asegurarTabBitacora();
    const usuario = (typeof _obtenerUsuarioActual==='function') ? await _obtenerUsuarioActual() : '';
    const n = new Date(), p = v=>String(v).padStart(2,'0');
    const fecha = p(n.getDate())+'-'+p(n.getMonth()+1)+'-'+n.getFullYear(), hora = p(n.getHours())+':'+p(n.getMinutes());
    const base = Date.now();
    const filas = sel.map((x,i)=>[base+i, x.sol, x.res, '', x.cub, fecha, hora, 'Cambio Condición Ambiental',
      'No corresponde cambiar a ' + x.condSig + ' tras la toma de muestra de ' + x.analisis.join(', ') + '. Motivo: ' + (motivo||'(sin motivo)'),
      usuario||'', '', 'condición ambiental', _nowStrSAG(), usuario||'']);
    const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_BITACORA}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {method:'POST', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'}, body:JSON.stringify({values:filas})});
    if(!r.ok) throw new Error('HTTP '+r.status);
    setS('Registrado en la Bitácora: no corresponde cambiar la condición.','ok');
    try{ cargarBitacora(true); }catch(e){}
  } catch(err){ console.error('Aviso CCAA:', err); setS('No se pudo registrar el motivo en la Bitácora.','err'); }
}
// Seguimiento › «Marcar muestra tomada»: filas del Sheet → grupos por cuarentena.
function _ccaaAvisoDesdeFilas(filasSheet){
  const porReg = {};
  (filasSheet||[]).forEach(f=>{
    const r = gsData[f-2]; if(!r) return;
    const res = String(r['Res.']||'').trim(), sol = String(r['Solicitud']||'').trim();
    const k = res ? res+'|'+fmtD(r['Fecha Res.']||'').substring(0,4) : '|sol:'+sol;
    const g = porReg[k] = porReg[k] || { rows:getRowsForKey(k), analisis:[] };
    const an = _msAnalisis(r['Análisis']); if(an && an!=='—' && g.analisis.indexOf(an)<0) g.analisis.push(an);
  });
  _ccaaAviso(Object.values(porReg).filter(g=>g.rows.length));
}

// ══════════════════════════════════════════════════════════════════════
//  BROTACIÓN → QUÉ VARIEDADES MUESTREAR
//  Regla (vale para Etapa III, etiquetas, muestras tomadas y ficha TDM):
//   · No recibida (Cant. Real 0 / Recibida no) → no se muestrea.
//   · Plantas brotadas vigentes = R2; si no hay R2, R1; si no hay ninguna,
//     «N° Plantas Brotadas» (registros antiguos).
//   · 0 plantas → «No brotó · no muestrear».
//   · Sin dato → «Verificar brote»: se muestrea igual (puede faltar el acta).
// ══════════════════════════════════════════════════════════════════════
function _brotEstado(recibida, r1, r2, brotLegacy){
  if(recibida === false) return { estado:'norecibida', n:null };
  const n2 = _rcNum(r2), n1 = _rcNum(r1), nl = _rcNum(brotLegacy);
  const n = n2 !== null ? n2 : (n1 !== null ? n1 : nl);
  if(n === null) return { estado:'verificar', n:null };
  const reinj = n1 === 0 && n2 !== null && n2 > 0;
  return { estado: n > 0 ? 'muestrear' : 'nobroto', n, reinj };
}
function _brotDeMaterial(m){
  return _brotEstado(_matVariedadRecibida_(m), m['Brotadas R1'], m['Brotadas R2'], m['N° Plantas Brotadas']);
}
// Estado por especie|variedad (clave _mKey) para un registro.
function _brotMapaRegistro(res, sol){
  const mapa = new Map();
  (typeof _matData !== 'undefined' ? _matData : []).forEach(m=>{
    const mRes = String(m['Res.']||'').trim(), mSol = String(m['Solicitud']||'').trim();
    if(res ? mRes !== String(res) : (mRes || mSol !== String(sol))) return;
    mapa.set(_mKey(m['Especie'], m['Variedad']), _brotDeMaterial(m));
  });
  return mapa;
}
function _brotChip(b, corto){
  if(!b) return '';
  const t = { muestrear:['#F0FDF4','#15803D','#86EFAC', 'Muestrear' + (b.n ? ' · ' + b.n + ' pl.' : '')],
    nobroto:['#FEF2F2','#B91C1C','#FCA5A5', corto ? 'No brotó' : 'No brotó · no muestrear'],
    verificar:['#FFFBEB','#92400E','#FCD34D', 'Verificar brote'],
    norecibida:['#F1F5F9','#475569','#CBD5E1', 'No recibida'] }[b.estado];
  return `<span class="brot-chip" style="background:${t[0]};color:${t[1]};border-color:${t[2]}">${t[3]}</span>` +
    (b.reinj ? ' <span class="brot-chip" style="background:#FAF5FF;color:#6B21A8;border-color:#D8B4FE" title="R1 = 0 y R2 con plantas">posible reinjerto</span>' : '');
}
function _brotResumen(lista){
  const n = { muestrear:0, verificar:0, nobroto:0, norecibida:0 };
  lista.forEach(b=>{ if(b && n[b.estado] !== undefined) n[b.estado]++; });
  n.muestrearTotal = n.muestrear + n.verificar;
  n.recibidas = n.muestrear + n.verificar + n.nobroto;
  return n;
}

// ── Etapa III: columna «Muestreo» y resumen sobre la tabla ──────────────
function _vMuestreoActualizar(){
  const tb = document.getElementById('verif-body'); if(!tb) return;
  const estados = [];
  [...tb.children].forEach((tr, i)=>{
    const cell = document.getElementById('vmue-' + i); if(!cell) return;
    const esp = (document.getElementById('ve-' + i)||{}).value || '';
    if(!esp.trim()){ cell.innerHTML = ''; return; }
    const chk = document.getElementById('vchk-' + i);
    const cr = _rcNum((document.getElementById('vcr-' + i)||{}).value);
    const recibida = !!(chk && chk.checked) && !(cr !== null && cr <= 0);
    const r1 = (document.getElementById('vbr1-' + i)||{}).value;
    const r2 = (document.getElementById('vbr2-' + i)||{}).value;
    const rl = (String(r1||'').trim()==='' && String(r2||'').trim()==='') ? (document.getElementById('vbrot-' + i)||{}).value : '';
    const b = _brotEstado(recibida, r1, r2, rl);
    estados.push(b);
    cell.innerHTML = _brotChip(b, true);
    const vv = document.getElementById('vv-' + i);
    if(vv){ vv.style.textDecoration = b.estado === 'nobroto' ? 'line-through' : ''; vv.style.color = b.estado === 'nobroto' ? '#64748B' : ''; }
    (cell.closest('tr') || tr).classList.toggle('brot-no', b.estado === 'nobroto');
  });
  const res = document.getElementById('vmue-resumen'); if(!res) return;
  if(!estados.length){ res.hidden = true; return; }
  const n = _brotResumen(estados);
  res.innerHTML = `<b>Muestrear ${n.muestrearTotal} de ${n.recibidas} variedades recibidas</b>` +
    (n.nobroto ? ` <span>· ${n.nobroto} no brotaron</span>` : '') +
    (n.verificar ? ` <span>· ${n.verificar} sin brotación registrada (se muestrean con aviso)</span>` : '') +
    `<span class="vmue-regla">Vale R2; si no hay R2, R1. Con 0 plantas no se muestrea.</span>`;
  res.hidden = false;
}
document.addEventListener('input', e=>{ if(e.target && e.target.closest && e.target.closest('#verif-body')) _vMuestreoActualizar(); });
document.addEventListener('change', e=>{ if(e.target && e.target.closest && e.target.closest('#verif-body')) _vMuestreoActualizar(); });

// ── Etiquetas: vista previa de variedades por resolución ───────────────
function _etqVistaPrevia(){
  // Una sección por análisis marcado; los complementarios muestran solo sus variedades pendientes.
  const box = document.getElementById('etq-vars'); if(!box || typeof _etqItems === 'undefined') return;
  const soloRec = document.getElementById('etq-recibidas')?.checked;
  const omitirNb = (document.getElementById('etq-brot')?.value || 'marcar') === 'omitir';
  const e = _etqEsc;
  let h = '<table><thead><tr><th>Especie</th><th>Variedad</th><th>Estado</th><th>Etiqueta</th></tr></thead><tbody>';
  let total = 0;
  _etqItems.forEach((it, i) => {
    if (!document.querySelector('.etq-item[data-i="' + i + '"]')?.checked) return;
    let vars = _etqVariedades(it.res, it.sol, it.especies || [], soloRec);
    if (it.compl && it.varsCompl) vars = vars.filter(v => it.varsCompl.has(String(v.variedad || '').trim().toLowerCase()));
    const n = _brotResumen(vars.map(v => v.brot));
    h += `<tr class="grp"><td colspan="4">${e(it.resDisp)} · ${e(it.analisis)}${it.compl ? ' · complementario' : ''} · muestrear ${n.muestrearTotal} de ${vars.length}${n.nobroto ? ' · ' + n.nobroto + ' no brotaron' : ''}${n.verificar ? ' · ' + n.verificar + ' por verificar' : ''}</td></tr>`;
    if (it.compl && !vars.length) h += '<tr><td colspan="4" style="color:#B45309">Las variedades del complementario no coinciden con el Material del registro: revise «Variedades Análisis».</td></tr>';
    vars.forEach(v => {
      const st = v.brot ? v.brot.estado : 'verificar';
      const imp = st === 'nobroto' ? (omitirNb ? 'no se imprime' : 'marcada «No brotó»') : st === 'norecibida' ? 'marcada «No recibida»' : st === 'verificar' ? 'con «Verificar brote»' : 'normal';
      h += `<tr class="${st === 'nobroto' ? 'nb' : st === 'verificar' ? 'vb' : ''}"><td><i>${e(v.especie)}</i></td><td>${(st === 'nobroto' || st === 'norecibida') ? '<s>' + e(v.variedad) + '</s>' : e(v.variedad || '—')}</td><td>${_brotChip(v.brot, true)}</td><td>${e(imp)}</td></tr>`;
      total++;
    });
  });
  box.innerHTML = total ? h + '</tbody></table>' : '<div style="padding:10px 12px;color:#64748B">Marque al menos un análisis.</div>';
}

