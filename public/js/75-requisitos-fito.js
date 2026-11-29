// ══════════════════════════════════════════════════════════════════════
//  REQUISITOS FITOSANITARIOS (Consultar › Requisitos) — SOLO LECTURA
//  Plagas exigidas por hospedero y zona de origen, desde PLAGAS_LOOKUP
//  (embebido en 05-datos-catalogos.js; marcas (S) de la hoja Plagas) y la
//  resolución vigente desde la hoja RequisitosFitosanitarios.
//  Criterio igual al que usa el sistema al cargar análisis: la especie exacta
//  en esa zona y, si no tiene, su «Género spp.». No se rellena con CE cuando
//  la zona no tiene requisitos: se informa.
//  No escribe en la planilla.
// ══════════════════════════════════════════════════════════════════════
const _RQ = { origen:'', hosp:'', tipo:'', q:'', filas:[] };
const _RQ_ORDEN_TIPO = ['VIROLÓGICO','MICOLÓGICO','BACTERIOLÓGICO','FITOPLASMA','ENTOMOLÓGICO','NEMATOLÓGICO'];

function _rqEsc(v){ return String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function _rqZonas(){
  const z = new Set();
  Object.values(PLAGAS_LOOKUP).forEach(o=>Object.keys(o||{}).forEach(k=>z.add(k)));
  return [...z].sort((a,b)=>a==='CE'?-1:b==='CE'?1:a.localeCompare(b));
}
function _rqEsObl(plaga){ const k = String(plaga||'').toLowerCase(); return (typeof _TDM_OBLIG!=='undefined'?_TDM_OBLIG:[]).some(o=>k.indexOf(o)>=0); }

// Llena los selectores una sola vez.
function _rqLlenarFiltros(){
  const so = $('rq-origen'), sh = $('rq-hosp'), st = $('rq-tipo');
  if (!so || so.options.length) return;
  const zonas = _rqZonas();
  const ue = CE_PAISES_ZONA.filter((p,i,a)=>a.indexOf(p)===i).sort((a,b)=>a.localeCompare(b));
  let h = '<option value="">Todos los orígenes</option><optgroup label="Zonas">';
  zonas.forEach(z=>{ h += `<option value="${escA(_rqEsc(z))}">${_rqEsc(z==='CE'?'CE (Unión Europea)':z)}</option>`; });
  h += '</optgroup><optgroup label="Países de la UE (requisitos CE)">';
  ue.forEach(p=>{ h += `<option value="${escA(_rqEsc(p))}">${_rqEsc(p)}</option>`; });
  so.innerHTML = h + '</optgroup>';
  const esp = Object.keys(PLAGAS_LOOKUP).sort((a,b)=>a.localeCompare(b));
  sh.innerHTML = '<option value="">Todos los hospederos</option>' + esp.map(e=>`<option value="${escA(_rqEsc(e))}">${_rqEsc(e)}</option>`).join('');
  st.innerHTML = '<option value="">Todos los análisis</option>' + _RQ_ORDEN_TIPO.map(t=>`<option>${t}</option>`).join('');
}

// Filas según filtros. Cada fila: {hosp, hospReq, zona, viaGenero, plaga, tipo, tipoPlaga, via, s, obl}
function _rqFilas(){
  const zSel = _RQ.origen ? zonaDeOrigen(_RQ.origen).zona : '';
  const zonas = _RQ.origen ? (zSel ? [zSel] : []) : _rqZonas();
  let hosp = Object.keys(PLAGAS_LOOKUP);
  if (_RQ.hosp) hosp = [_RQ.hosp];
  const out = [];
  hosp.forEach(h=>{
    const genero = h.split(' ')[0] + ' spp.';
    zonas.forEach(z=>{
      let lista = PLAGAS_LOOKUP[h] && PLAGAS_LOOKUP[h][z], viaGenero = false, hReq = h;
      // Con hospedero elegido, igual que la carga de análisis: si la especie no
      // tiene requisitos en la zona, se usan los de su género.
      if ((!lista || !lista.length) && _RQ.hosp && genero !== h && PLAGAS_LOOKUP[genero] && PLAGAS_LOOKUP[genero][z]) {
        lista = PLAGAS_LOOKUP[genero][z]; viaGenero = true; hReq = genero;
      }
      (lista||[]).forEach(p=>{
        const s = /\(S\)/.test(p.plaga);
        out.push({ hosp:h, hospReq:hReq, zona:z, viaGenero, plaga:String(p.plaga).replace(/\s*\(S\)\s*/,'').trim(),
          tipo:p.tipo||'', tipoPlaga:p.tipo_plaga||'', via:p.via||'', s, obl:_rqEsObl(p.plaga) });
      });
    });
  });
  const q = normEspecieKey_(_RQ.q);
  return out.filter(r=>(!_RQ.tipo || r.tipo === _RQ.tipo) &&
      (!q || normEspecieKey_(r.plaga+' '+r.hosp+' '+r.tipoPlaga).indexOf(q) >= 0))
    .sort((a,b)=>a.hosp.localeCompare(b.hosp) || a.zona.localeCompare(b.zona) ||
      (_RQ_ORDEN_TIPO.indexOf(a.tipo)-_RQ_ORDEN_TIPO.indexOf(b.tipo)) || (b.obl-a.obl) || a.plaga.localeCompare(b.plaga));
}

// Resolución vigente (hoy) por hospedero, solo con un origen elegido.
function _rqResolucion(hosp){
  if (!_RQ.origen || typeof _buscarResolucionesFitosanitarias !== 'function') return '';
  try {
    const r = _buscarResolucionesFitosanitarias([hosp], _RQ.origen, '');
    return r.encontrado ? r.lista.map(x=>x.completa).join('; ') + (r.viaGenero ? ' (género)' : '') : 'Sin resolución cargada';
  } catch(e){ return ''; }
}

function rqFiltro(){
  _RQ.origen = $('rq-origen').value; _RQ.hosp = $('rq-hosp').value;
  _RQ.tipo = $('rq-tipo').value; _RQ.q = $('rq-q').value.trim();
  renderRequisitos();
}
function rqLimpiar(){
  ['rq-origen','rq-hosp','rq-tipo','rq-q'].forEach(id=>{ const el=$(id); if (el) el.value=''; });
  rqFiltro();
}

function renderRequisitos(){
  if (typeof PLAGAS_LOOKUP === 'undefined') { $('rq-tabla').innerHTML = '<div class="rq-vacio">Datos de plagas no disponibles.</div>'; return; }
  _rqLlenarFiltros();
  const zInfo = _RQ.origen ? zonaDeOrigen(_RQ.origen) : { zona:'', viaCE:false };
  const filas = _RQ.filas = _rqFilas();
  const avisos = [];
  if (zInfo.viaCE) avisos.push(`<b>${_rqEsc(_RQ.origen)}</b> pertenece a la Unión Europea: se muestran los requisitos de la zona <b>CE</b>. No hay requisitos por país europeo.`);
  if (_RQ.origen && !zInfo.zona) avisos.push(`<b>${_rqEsc(_RQ.origen)}</b> no corresponde a una zona con requisitos cargados.`);
  if (_RQ.hosp && filas.some(r=>r.viaGenero)) avisos.push(`<i>${_rqEsc(_RQ.hosp)}</i> no tiene requisitos propios para esa zona: se muestran los de <i>${_rqEsc(_RQ.hosp.split(' ')[0])} spp.</i>, igual que al cargar los análisis.`);
  if (_RQ.hosp && _RQ.origen && zInfo.zona && !filas.length && !_RQ.tipo && !_RQ.q)
    avisos.push('Sin requisitos cargados para esta combinación. Ojo: al cargar análisis, el sistema usa los de CE como respaldo.');
  $('rq-avisos').innerHTML = avisos.map(a=>`<div class="rq-aviso">${a}</div>`).join('');

  const nPl = new Set(filas.map(r=>r.plaga.toLowerCase())).size, nH = new Set(filas.map(r=>r.hosp)).size;
  $('rq-conteo').textContent = `${filas.length} requisito${filas.length===1?'':'s'} · ${nPl} plaga${nPl===1?'':'s'} · ${nH} hospedero${nH===1?'':'s'}`;
  if (!filas.length) { $('rq-tabla').innerHTML = '<div class="rq-vacio">Sin requisitos para los filtros aplicados.</div>'; return; }

  const conRes = !!_RQ.origen;
  const resCache = {};
  let h = `<table class="rq-t"><thead><tr><th>Hospedero</th><th>Zona</th><th>Análisis</th><th>Plaga</th><th>Sinonimia</th><th>Tipo de plaga</th><th>Vía</th><th title="Muestreo solo con síntomas">(S)</th><th title="Plaga de análisis obligatorio">OBL</th>${conRes?'<th>Resolución vigente</th>':''}</tr></thead><tbody>`;
  let prev = '';
  filas.forEach(r=>{
    const grupo = r.hosp + '|' + r.zona, nuevo = grupo !== prev; prev = grupo;
    if (conRes && !(r.hosp in resCache)) resCache[r.hosp] = _rqResolucion(r.hosp);
    const _sin = (typeof sinonimiaPlaga==='function') ? sinonimiaPlaga(r.plaga) : '';
    h += `<tr class="${nuevo?'rq-g':''}"><td class="rq-h">${nuevo?_rqEsc(r.hosp)+(r.viaGenero?` <span class="rq-gen">vía ${_rqEsc(r.hospReq)}</span>`:''):''}</td>`
      + `<td>${nuevo?_rqEsc(r.zona):''}</td><td>${_rqEsc(r.tipo)}</td><td class="rq-pl">${_rqEsc(r.plaga)}</td><td class="rq-syn" style="color:var(--g500,#64748B);font-size:11px">${_sin?_rqEsc(_sin):''}</td>`
      + `<td>${_rqEsc(r.tipoPlaga)}</td><td class="rq-via">${_rqEsc(r.via)}</td>`
      + `<td class="rq-c">${r.s?'S':''}</td><td class="rq-c">${r.obl?'<span class="rq-obl">OBL</span>':''}</td>`
      + (conRes ? `<td class="rq-res">${nuevo?_rqEsc(resCache[r.hosp]):''}</td>` : '') + '</tr>';
  });
  $('rq-tabla').innerHTML = h + '</tbody></table>';
}

function _rqTituloFiltros(){
  return [_RQ.origen ? 'Origen: '+_RQ.origen : 'Todos los orígenes', _RQ.hosp ? 'Hospedero: '+_RQ.hosp : 'Todos los hospederos',
    _RQ.tipo ? 'Análisis: '+_RQ.tipo : '', _RQ.q ? 'Texto: '+_RQ.q : ''].filter(Boolean).join(' · ');
}

function rqExcel(){
  if (typeof XLSX === 'undefined') { setS('La librería de Excel aún no carga. Intente en unos segundos.','warn'); return; }
  const filas = _RQ.filas || [];
  if (!filas.length) { setS('No hay filas para exportar.','warn'); return; }
  const conRes = !!_RQ.origen, cache = {};
  const enc = ['Hospedero','Requisito de','Zona','Análisis','Plaga','Sinonimia','Tipo de plaga','Vía','(S)','OBL'].concat(conRes?['Resolución vigente']:[]);
  const aoa = [['Requisitos fitosanitarios — ECA'], [_rqTituloFiltros() + ' · Generado ' + new Date().toLocaleDateString('es-CL')], enc];
  filas.forEach(r=>{
    if (conRes && !(r.hosp in cache)) cache[r.hosp] = _rqResolucion(r.hosp);
    const sy = (typeof sinonimiaPlaga==='function') ? sinonimiaPlaga(r.plaga) : '';
    aoa.push([r.hosp, r.hospReq, r.zona, r.tipo, r.plaga, sy, r.tipoPlaga, r.via, r.s?'S':'', r.obl?'OBL':''].concat(conRes?[cache[r.hosp]]:[]));
  });
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [24,24,14,16,40,40,14,30,5,5,40].map(w=>({wch:w}));
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({s:{r:2,c:0}, e:{r:aoa.length-1, c:enc.length-1}}) };
  const hs = { font:{bold:true,color:{rgb:'FFFFFF'}}, fill:{fgColor:{rgb:'005691'}} };
  enc.forEach((_,i)=>{ const c = XLSX.utils.encode_cell({r:2,c:i}); if (ws[c]) ws[c].s = hs; });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Requisitos');
  XLSX.writeFile(wb, 'Requisitos_fitosanitarios_' + (_RQ.origen||'todos').replace(/[^\w]+/g,'_') + '.xlsx');
}

function rqImprimir(){
  const t = $('rq-tabla'); if (!t || !(_RQ.filas||[]).length) { setS('No hay filas para imprimir.','warn'); return; }
  const w = window.open('', '_blank'); if (!w) { setS('Permita ventanas emergentes para imprimir.','warn'); return; }
  // Ventana aparte: no hereda :root del panel, así que repite las variables institucionales.
  const css = ':root{--nv:#005691;--ink:#0F172A;--g600:#475569;--g500:#64748B;--g300:#CBD5E1;--rd:#ef3f44;--wh:#fff;--font:"IBM Plex Sans",Arial,sans-serif}'
    + 'body{font-family:var(--font);color:var(--ink);font-size:11px;margin:16px}h1{font-size:15px;color:var(--nv);margin:0 0 4px}p{margin:0 0 10px;color:var(--g600)}'
    + 'table{border-collapse:collapse;width:100%}th,td{border:1px solid var(--g300);padding:3px 6px;text-align:left;vertical-align:top}th{background:var(--nv);color:var(--wh)}'
    + '.rq-pl{font-style:italic}.rq-h{font-style:italic;font-weight:600}.rq-obl{color:var(--rd);font-weight:700}.rq-gen{color:var(--g500);font-size:10px}tr.rq-g td{border-top:2px solid var(--nv)}';
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Requisitos fitosanitarios</title><style>${css}</style></head><body>`
    + `<h1>Requisitos fitosanitarios — ECA</h1><p>${_rqEsc(_rqTituloFiltros())} · ${_rqEsc($('rq-conteo').textContent)}</p>${t.innerHTML}</body></html>`);
  w.document.close(); w.focus(); setTimeout(()=>w.print(), 300);
}
