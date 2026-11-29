// ══════════════════════════════════════════════════════════════════════════
// PROGRAMACIÓN DE MUESTREO (Seguimiento › pestaña) — muestreos pendientes por
// semana o por invernadero, con hoja de terreno imprimible. Pendiente = fila
// con Fecha Estimada Muestreo, sin fecha real (Fecha muestreo/Indexaje o Fecha
// de envío) y sin análisis terminado.
// ══════════════════════════════════════════════════════════════════════════
const _PROG_AN = {'Virológico':'VIR','Micológico':'MIC','Bacteriológico':'BAC','Fitoplasma':'FIT','Entomológico':'ENT','Nematológico':'NEM'};
const _PROG_ORD_AN = ['VIR','MIC','BAC','FIT','ENT','NEM'];
const _PROG_DIAS = ['dom','lun','mar','mié','jue','vie','sáb'];
const _PROG_U = [7,6,5,4,3,2,1];   // recorrido físico (U)
let _progVista = 'semana', _progUlt = [];

function _progFilaPendiente(r){
  if(!r || !String(r['Fecha Estimada Muestreo']||'').trim()) return false;
  if(String(r['Fecha muestreo/Indexaje']||'').trim() || String(r['Fecha de envío']||'').trim()) return false;
  if(!(String(r['Análisis']||'').trim() || String(r['Patógenos']||'').trim())) return false;
  return !_complEsAnalizada(r['Estado Análisis']);
}
function _progIso(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function _progDM(d){ return String(d.getDate()).padStart(2,'0')+'-'+String(d.getMonth()+1).padStart(2,'0'); }
function _progAbrevEsp(e){
  let t = String(e||'').trim().replace(/\s+/g,' ');
  if(t && t === t.toUpperCase()) t = t.charAt(0) + t.slice(1).toLowerCase().replace(/ x ([a-z])/g,(m,c)=>' x '+c.toUpperCase());
  return t.replace(/\b([A-Z])[a-z]+ (?=[a-z])/g,'$1. ');
}

// Rótulo del registro con el año de la resolución: «Res. 852/2026». En los
// documentos impresos el número solo no basta, porque se repite entre años.
function _progRotulo(o){
  if(!o) return '';
  return o.res ? ('Res. ' + o.res + (o.anio ? '/' + o.anio : '')) : ('Sol. ' + (o.sol||''));
}
// Muestreo ya tomado: fila con fecha real (TDM real o, si no hay, fecha de envío).
function _progFilaHecha(r){
  if(!r) return '';
  if(!(String(r['Análisis']||'').trim() || String(r['Patógenos']||'').trim())) return '';
  return String(r['Fecha muestreo/Indexaje']||'').trim() || String(r['Fecha de envío']||'').trim();
}
// soloK: clave de un registro ('R'+Res. o 'S'+Sol.) para la hoja de terreno de una resolución
// (Etapa IV): incluye ese registro aunque esté cerrado, sea de filtro externo o de otro año.
function _progDatos(conHechos, soloK, anSel){
  const anio = _anioDesde();
  const idx = new Map((gsData||[]).map((r,i)=>[r,i]));
  const out = [];
  _capRegistros().filter(g=>soloK ? g.k === soloK : (!g.cerrado && g.ing && g.ing.getFullYear()>=anio && !(typeof _muestreoExterno === 'function' && _muestreoExterno(g.filas)))).forEach(g=>{
    const porF = {};
    const sel = [];
    g.filas.forEach(r=>{
      if(_progFilaPendiente(r)) sel.push([r, r['Fecha Estimada Muestreo'], false]);
      else if(conHechos){ const fr = _progFilaHecha(r); if(fr) sel.push([r, fr, true]); }
    });
    sel.forEach(([r, fv, hecho])=>{
      if(anSel){ const an0 = _etqAnCanon(r['Análisis']); if(!anSel.has(_PROG_AN[an0] || an0.slice(0,3).toUpperCase() || '?')) return; }
      const f = toSafeDate(fv); if(!f) return; f.setHours(0,0,0,0);
      const k = (hecho ? 'h|' : '') + _progIso(f);
      const it = porF[k] = porF[k] || { k:g.k, res:g.res, sol:g.sol, anio:fmtD(r['Fecha Res.']||'').substring(0,4), imp:g.imp, f, hecho, cub:g.cubs.join(' / '), inv:parseInt(String(g.cubs[0]||'').split('.')[0],10)||0,
        lev:g.lev, levExt:!!g.levExt, filtro:g.filtro, an:new Set(), esp:new Set(), filas:[], compl:false, nPat:0, _an:{} };
      const an = _etqAnCanon(r['Análisis']); const cod = _PROG_AN[an] || an.slice(0,3).toUpperCase() || '?'; it.an.add(cod);
      const e = String(r['Especie']||'').trim(); if(e) it.esp.add(_progAbrevEsp(e));
      const ta = it._an[cod] = it._an[cod] || { esp:new Set(), todo:false, varAn:new Set() };
      if(e) ta.esp.add(e);
      if(String(r['Muestreo Complementario']||'').trim()) String(r['Variedades Análisis']||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean).forEach(x=>ta.varAn.add(x));
      else ta.todo = true;
      if(idx.has(r)) it.filas.push(idx.get(r)+2);
      if(String(r['Muestreo Complementario']||'').trim()) it.compl = true;
      it.nPat++;
    });
    Object.values(porF).forEach(it=>{ it.an = [...it.an].sort((a,b)=>_PROG_ORD_AN.indexOf(a)-_PROG_ORD_AN.indexOf(b)); it.esp = [...it.esp].join(' · '); it.mue = _progMuestras(it); out.push(it); });
  });
  out.sort((a,b)=>(a.f-b.f) || ((a.lev?a.lev.getTime():9e15)-(b.lev?b.lev.getTime():9e15)) || (b.nPat-a.nPat) || ((+a.res||+a.sol||0)-(+b.res||+b.sol||0)));
  out.filter(it=>!it.hecho).forEach((it,i)=>it.prior=i+1);
  return out;
}

// Muestras a tomar de un muestreo programado: 1 por variedad a muestrear (Material,
// regla _brotEstado) y por tipo de análisis. Los complementarios cuentan solo las
// variedades de 'Variedades Análisis'. No brotó / no recibida = no se cuentan;
// sin dato de brotación = se cuentan con aviso.
function _progMuestras(it){
  const nv = s => String(s||'').trim().toLowerCase();
  const porAn = {}, porEsp = {}, vars = new Map(), sinVar = [], nr = new Map();
  let total = 0;
  it.an.forEach(cod=>{
    const a = it._an[cod]; if(!a) return;
    // Recibidas (Cant. Real > 0 o Recibida ≠ no) + las que no llegaron, marcadas «norecibida» solo para mostrarlas.
    const kRec = new Set(_etqVariedades(it.res, it.sol, [...a.esp], true).map(v=>v.especie + '|' + v.variedad));
    const lista0 = _etqVariedades(it.res, it.sol, [...a.esp], false).map(v=>kRec.has(v.especie + '|' + v.variedad) ? v : Object.assign({}, v, { brot:{ estado:'norecibida', n:null } }));
    let lista = lista0.filter(v=>!(v.brot && v.brot.estado==='norecibida'));
    // No recibidas: solo para mostrarlas tachadas en la hoja de terreno (no se cuentan).
    if(a.todo) lista0.filter(v=>v.brot && v.brot.estado==='norecibida').forEach(v=>{ const k = v.especie + '|' + v.variedad; const y = nr.get(k) || { especie:v.especie, variedad:v.variedad, brot:{ estado:'norecibida', n:null }, an:[] }; if(y.an.indexOf(cod) < 0) y.an.push(cod); nr.set(k, y); });
    if(!a.todo && a.varAn.size){ const sub = lista.filter(v=>a.varAn.has(nv(v.variedad))); if(sub.length) lista = sub; }
    if(!lista.length){ sinVar.push(cod); porAn[cod] = null; return; }
    const c = porAn[cod] = { n:0, nb:0, vb:0 };
    lista.forEach(v=>{
      const st = v.brot ? v.brot.estado : 'verificar';
      const k = v.especie + '|' + v.variedad;
      const x = vars.get(k) || { especie:v.especie, variedad:v.variedad, brot:v.brot || { estado:'verificar', n:null }, an:[] };
      vars.set(k, x); if(x.an.indexOf(cod) < 0) x.an.push(cod);
      const e = porEsp[v.especie] = porEsp[v.especie] || { n:0, vars:new Set(), nb:new Set(), vb:new Set() };
      e.vars.add(v.variedad);
      if(st === 'nobroto'){ c.nb++; e.nb.add(v.variedad); return; }
      if(a.todo){
        const nm = _nmAplica(it.res, it.sol, v.especie, v.variedad, _NM_COD2K[cod], _progIso(it.f));
        if(nm){ c.nm = (c.nm||0) + 1; (x.nm = x.nm || {})[cod] = nm.motivo || 'No muestreable'; return; }
      }
      c.n++; e.n++; total++;
      if(st === 'verificar'){ c.vb++; e.vb.add(v.variedad); }
    });
  });
  const lv = [...vars.values()].sort((a,b)=>a.especie.localeCompare(b.especie) || a.variedad.localeCompare(b.variedad,'es',{numeric:true}));
  return { total, porAn, porEsp, vars:lv, sinVar, nr:[...nr.values()].filter(y=>!vars.has(y.especie + '|' + y.variedad)),
    nVar: lv.length, nNb: lv.filter(x=>x.brot.estado==='nobroto').length, nVb: lv.filter(x=>x.brot.estado==='verificar').length,
    nNm: lv.filter(x=>x.nm && Object.keys(x.nm).length).length };
}
const _progAbiertos = new Set();
function _progDet(i){
  const x = _progUlt[i]; if(!x) return;
  const k = x.k + '|' + _progIso(x.f) + (x.hecho ? '|h' : '');
  if(_progAbiertos.has(k)) _progAbiertos.delete(k); else _progAbiertos.add(k);
  progRender();
}
// Totales de una lista de muestreos: muestras, por especie y variedades sin brotar.
function _progTot(l){
  const esp = {}; let total = 0, nb = 0, vb = 0;
  l.forEach(x=>{ const m = x.mue; if(!m) return; total += m.total; nb += m.nNb; vb += m.nVb;
    Object.keys(m.porEsp).forEach(e=>{ esp[e] = (esp[e]||0) + m.porEsp[e].n; }); });
  return { total, nb, vb, esp };
}
function _progEspHtml(x){
  const esc = _capEsc, m = x.mue;
  if(!m || !Object.keys(m.porEsp).length) return `<span class="tx esp" title="${esc(x.esp)}">${esc(x.esp||'—')}</span>`;
  return '<span class="esp-l">' + Object.keys(m.porEsp).sort().map(e=>{
    const d = m.porEsp[e], nom = _progAbrevEsp(e);
    const nb = d.nb.size, vb = d.vb.size, cero = d.n === 0;
    const tit = e + ': ' + d.n + ' muestra(s) · ' + d.vars.size + ' variedad(es)' + (nb ? ' · no brotaron: ' + [...d.nb].join(', ') : '') + (vb ? ' · sin brotación: ' + [...d.vb].join(', ') : '');
    const aviso = cero ? '<span class="esp-nb">· no brotó</span>'
      : nb ? `<span class="esp-nb">· ${nb} var. no ${nb===1?'brotó':'brotaron'}${vb ? ' · ' + vb + ' sin brotación' : ''}</span>`
      : vb ? `<span class="esp-vb">· ${vb} sin brotación</span>` : '<span></span>';
    return `<span class="esp-i${cero?' cero':''}" title="${esc(tit)}"><i>${esc(nom)}</i><span class="esp-n">${d.n}</span>${aviso}</span>`;
  }).join('') + '</span>';
}
function _progMueHtml(x, i, abierto){
  const m = x.mue;
  if(!m || !m.nVar) return `<span class="mue"><b>—</b><small class="w">sin variedades en Material</small></span>`;
  const noC = m.nNb ? `<small class="e">${m.nNb} var. no brotaron</small>` : '';
  const vb = m.nVb ? `<small class="w">${m.nVb} var. sin brotación</small>` : '';
  const sv = m.sinVar.length ? `<small class="w">sin variedades: ${_capEsc(m.sinVar.join(', '))}</small>` : '';
  const nmH = m.nNm ? `<small class="w">${m.nNm} var. no muestreable${m.nNm===1?'':'s'}</small>` : '';
  return `<span class="mue"><b>${m.total}</b><span class="de">de ${m.nVar} var.</span>${noC}${vb}${nmH}${sv}<button type="button" onclick="_progDet(${i})" aria-expanded="${abierto}">${abierto?'▾ ocultar variedades':'▸ ver variedades'}</button></span>`;
}
function _progDetHtml(x){
  const m = x.mue, esc = _capEsc; if(!m || !m.nVar) return '';
  const ans = x.an.filter(a=>m.porAn[a]);
  const ix = _progUlt.indexOf(x);
  const filas = m.vars.map((v, vi)=>{
    const nb = v.brot.estado === 'nobroto';
    const reg = _nmDe(x.res, x.sol, v.especie, v.variedad);
    const nmTxt = v.nm ? Object.keys(v.nm).map(a=>a + ': ' + v.nm[a]).join(' · ') : '';
    const btn = (x.hecho || nb || ix < 0) ? '' : `<button type="button" class="btn btn-gh btn-sm" onclick="_nmProgAbrirSafe(${ix},${vi})" title="${esc(reg && reg.nm ? 'Marcada: ' + _nmTexto(reg.nm) : 'No se pudo tomar la muestra (p. ej. sin follaje)')}">${reg && reg.nm ? 'Editar marca' : 'No muestrear'}</button>`;
    return `<tr class="${nb?'nb':''}"><td class="m">${reg ? esc(_mFmt(reg.m)) : ''}</td><td><i>${esc(_progAbrevEsp(v.especie))}</i></td><td>${nb ? '<s>'+esc(v.variedad||'—')+'</s>' : esc(v.variedad||'—')}${nmTxt ? '<small class="w" style="display:block">' + esc(nmTxt) + '</small>' : ''}</td>
      <td class="n">${v.brot.n === null || v.brot.n === undefined ? '—' : v.brot.n}</td><td>${_brotChip(v.brot, true)}</td>` +
      ans.map(a=>`<td class="n">${v.an.indexOf(a) < 0 ? '' : (nb ? '—' : (v.nm && v.nm[a] ? '<span class="nm-tag" title="' + esc(v.nm[a]) + '">NM</span>' : '✓'))}</td>`).join('') + `<td>${btn}</td></tr>`;
  }).join('');
  return `<div class="prog-det"><table><thead><tr><th>M</th><th>Especie</th><th>Variedad</th><th class="n">Brotadas</th><th>Estado</th>${ans.map(a=>`<th class="n"><i class="prog-an prog-${esc(a)}">${esc(a)}</i></th>`).join('')}<th></th></tr></thead>
    <tbody>${filas}<tr class="tot"><td colspan="5">Muestras a tomar: ${m.total}</td>${ans.map(a=>`<td class="n">${m.porAn[a].n}</td>`).join('')}<td></td></tr></tbody></table>
    <div class="rg">1 muestra por variedad y por análisis. Brotadas: R2; si no hay R2, R1. NM = no muestreable en este muestreo (no se cuenta).${m.sinVar.length ? ' Sin variedades en Material para: ' + esc(m.sinVar.join(', ')) + ' (no se cuentan).' : ''}</div></div>`;
}

function _progHechosToggle(){
  // Al incluir lo ya muestreado, el período parte el lunes de esta semana para ver lo de días anteriores.
  const dI = $('prog-desde');
  if($('prog-hechos')?.checked && dI){
    const hoy = new Date(); hoy.setHours(0,0,0,0);
    const lun = new Date(hoy); lun.setDate(hoy.getDate() - ((hoy.getDay()+6)%7));
    const d = toSafeDate(dI.value); if(d) d.setHours(0,0,0,0);
    if(!d || d > lun) dI.value = _progIso(lun);
  }
  progRender();
}
function _progVer(v){ _progVista = v; $('prog-v-sem')?.classList.toggle('on', v==='semana'); $('prog-v-inv')?.classList.toggle('on', v!=='semana'); progRender(); }

function progRender(){
  const cont = $('prog-grupos'); if(!cont) return;
  if(!(gsData||[]).length){ cont.innerHTML = '<div class="prog-vac">Cargue los datos del Sheet para ver la programación.</div>'; return; }
  if(!_nmCache && !_nmCargando && Date.now() - _nmUltIntento > 60000) _nmCacheCargar().then(()=>{ if(_nmCache) progRender(); });
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const dI = $('prog-desde'), dF = $('prog-hasta');
  if(!dI.value) dI.value = _progIso(hoy);
  if(!dF.value){ const h = new Date(hoy); h.setDate(h.getDate()+27); dF.value = _progIso(h); }
  const desde = toSafeDate(dI.value) || hoy, hasta = toSafeDate(dF.value) || hoy;
  desde.setHours(0,0,0,0); hasta.setHours(0,0,0,0);
  const conVenc = $('prog-venc').checked;
  const conHechos = !!$('prog-hechos')?.checked;
  const todos = _progDatos(conHechos);
  const venc = todos.filter(x=>!x.hecho && x.f < hoy);
  const enPer = todos.filter(x=>x.f >= desde && x.f <= hasta && (x.hecho || x.f >= hoy));
  const enPerP = enPer.filter(x=>!x.hecho), nHechos = enPer.length - enPerP.length;
  const vis = (conVenc ? venc : []).concat(enPer);
  _progUlt = vis;
  const lun = new Date(hoy); lun.setDate(hoy.getDate() - ((hoy.getDay()+6)%7));
  const dom = new Date(lun); dom.setDate(lun.getDate()+6);
  const nAn = l => l.reduce((a,x)=>a+x.an.length,0);
  const sub = l => l.length + ' registro(s) · ' + nAn(l) + ' análisis · ' + _progTot(l).total + ' muestras';
  const esc = _capEsc;
  const fds = enPerP.filter(x=>!_esDiaHabil(x.f));
  const K = (l,v,s,c)=>`<div class="prog-kpi" style="border-top:4px solid ${c}"><div class="l">${l}</div><div class="v" style="color:${c==='#ef3f44'?'#C81E24':c}">${v}</div><div class="s">${s}</div></div>`;
  const tPer = _progTot(enPerP);
  $('prog-kpis').innerHTML =
    K('Vencidos', venc.length, 'fecha programada ya pasó', venc.length ? '#ef3f44' : '#64748B') +
    K('Esta semana', todos.filter(x=>!x.hecho && x.f>=hoy && x.f<=dom).length, _progDM(lun)+' a '+_progDM(dom), '#005691') +
    K('En el período', enPerP.length, _progDM(desde)+' a '+_progDM(hasta) + (conHechos ? ' · ' + nHechos + ' ya muestreado(s)' : ''), '#006cb8') +
    K('Muestras en el período', tPer.total, [tPer.nb ? tPer.nb + ' var. no brotaron' : '', tPer.vb ? tPer.vb + ' sin brotación' : ''].filter(Boolean).join(' · ') || 'sin variedades descartadas', '#0F172A') +
    K('Fin de semana o feriado', new Set(fds.map(x=>_progIso(x.f))).size, 'fechas a reprogramar', '#b45309');

  const fila = (x)=>{
    const dw = x.f.getDay(), fer = _feriadoNombre(x.f), esF = !x.hecho && (dw===0 || dw===6 || !!fer), vc = !x.hecho && x.f < hoy;
    const alt = esF ? _sigDiaHabil(x.f) : null;
    const levTxt = x.lev ? _capFmt(x.lev) : '—';
    const levNota = x.levExt ? '<small class="w" title="La fecha de levantamiento ya pasó, pero quedan muestreos pendientes: se extiende hasta el último">se extiende · análisis pendientes</small>' : '';
    const id = _progRotulo(x);
    const ix = _progUlt.indexOf(x), abierto = _progAbiertos.has(x.k + '|' + _progIso(x.f) + (x.hecho ? '|h' : ''));
    const nA = a => (x.mue && x.mue.porAn[a]) ? `<b>${x.mue.porAn[a].n}</b>` : '';
    return `<div class="prog-r${x.hecho?' hecho':vc?' venc':esF?' fds':''}">
      <span>${x.hecho ? '' : `<input type="checkbox" class="prog-chk" data-i="${ix}" aria-label="Marcar ${esc(id)}" onchange="_progSel()">`}</span>
      <span class="m" style="color:#475569;font-weight:600">${x.hecho ? '' : x.prior}</span>
      <span><span class="m">${_PROG_DIAS[dw]} ${_progDM(x.f)}</span>${x.hecho?'<small class="ok">✓ ya muestreado</small>':''}${vc?`<small class="e">vencido ${Math.round((hoy-x.f)/864e5)} d</small>`:''}${esF?`<small class="w" title="${esc(_habilNota(x.f))}: siguiente día hábil ${_PROG_DIAS[alt.getDay()]} ${_progDM(alt)}">${fer?'feriado':dw===6?'sábado':'domingo'} → ${_PROG_DIAS[alt.getDay()]} ${_progDM(alt)}</small>`:''}</span>
      <span class="mb">${esc(x.cub||'—')}</span>
      <span class="m"><a onclick="capAbrir(${jsq((x.k))})" title="Abrir el registro">${esc(x.res||('S'+x.sol))}</a></span>
      <span class="tx" title="${esc(x.imp)}">${esc(x.imp)}</span>
      ${_progEspHtml(x)}
      ${_progMueHtml(x, ix, abierto)}
      <span class="ans">${x.an.map(a=>`<i class="prog-an prog-${esc(a)}" title="${esc(a)}: muestras a tomar">${esc(a)}${nA(a)}</i>`).join('')}${x.compl?'<i class="prog-an prog-NEM" title="Análisis complementario">COMPL</i>':''}${x.filtro?'<i class="prog-an prog-NEM">FILTRO</i>':''}</span>
      <span><span class="m">${levTxt}</span>${levNota}</span></div>${abierto ? _progDetHtml(x) : ''}`;
  };
  const cab = `<div class="prog-r h"><span></span><span>Prior.</span><span>Fecha</span><span>Cub.</span><span>Res.</span><span>Importador</span><span>Especie(s) · muestras</span><span>Muestras</span><span>Análisis</span><span>Levant. est.</span></div>`;
  const pie = l => { const t = _progTot(l); if(!t.total && !t.nb) return '';
    return `<div class="prog-pie"><span>Total: <b>${t.total}</b> muestras</span>` + Object.keys(t.esp).filter(e=>t.esp[e]>0).sort((a,b)=>t.esp[b]-t.esp[a] || a.localeCompare(b)).map(e=>`<span><i>${esc(_progAbrevEsp(e))}</i> <b>${t.esp[e]}</b></span>`).join('') +
      (t.nb ? `<span style="color:#B91C1C;font-weight:600">${t.nb} var. no brotaron</span>` : '') + (t.vb ? `<span style="color:#92400E;font-weight:600">${t.vb} var. sin brotación</span>` : '') + '</div>'; };
  const grupo = (tit, l, tag, cls)=>`<div class="prog-g ${cls||''}"><div class="prog-gh"><div><h3 style="display:inline">${esc(tit)}</h3><span class="sub">${sub(l)}</span></div><span class="tag">${esc(tag)}</span></div>
    <div class="prog-sc"><div class="prog-t">${cab}${l.length ? l.map(fila).join('') : '<div class="prog-vac">Sin muestreos programados.</div>'}</div></div>${l.length ? pie(l) : ''}</div>`;

  let h = '';
  if(_progVista === 'semana'){
    if(conVenc && venc.length) h += grupo('Vencidos — sin muestrear', venc, 'Prioridad', 'err');
    let a = new Date(desde); a.setDate(a.getDate() - ((a.getDay()+6)%7));
    for(let k=0; a<=hasta && k<60; k++){
      const b = new Date(a); b.setDate(a.getDate()+6);
      const l = enPer.filter(x=>x.f>=a && x.f<=b);
      const esta = a.getTime()===lun.getTime();
      const dd = Math.round((a-lun)/864e5);
      h += grupo('Semana ' + a.getDate() + ' ' + CAP_MES[a.getMonth()] + ' – ' + b.getDate() + ' ' + CAP_MES[b.getMonth()], l, esta ? 'Esta semana' : (dd>0 ? 'En ' + dd + ' días' : 'Semana pasada'), esta ? 'now' : '');
      a = new Date(b); a.setDate(b.getDate()+1);
    }
  } else {
    const invs = [...new Set(vis.map(x=>x.inv))].sort((a,b)=>{ const ia=_PROG_U.indexOf(a), ib=_PROG_U.indexOf(b); return (ia<0?99:ia)-(ib<0?99:ib); });
    invs.forEach(n=>{
      const l = vis.filter(x=>x.inv===n);
      const v = l.filter(x=>!x.hecho && x.f<hoy).length;
      h += grupo(n ? 'Invernadero ' + n : 'Sin cubículo', l, v ? v + ' vencido(s)' : 'Al día', v ? 'err' : '');
    });
  }
  cont.innerHTML = h || '<div class="prog-vac">Sin muestreos pendientes en el período.</div>';

  // Más adelante: por mes, después de «Hasta»
  const post = todos.filter(x=>!x.hecho && x.f > hasta), pm = {};
  post.forEach(x=>{ const k = x.f.getFullYear()*12 + x.f.getMonth(); pm[k] = (pm[k]||0) + 1; });
  const ks = Object.keys(pm).map(Number).sort((a,b)=>a-b);
  $('prog-mas').innerHTML = post.length ? '<b style="color:#005691">Más adelante</b>' + ks.slice(0,4).map(k=>`<span>${CAP_MES[k%12]}-${String(Math.floor(k/12)).slice(2)} · <b>${pm[k]}</b> registro(s)</span>`).join('') + (ks.length>4 ? `<span>y ${post.length - ks.slice(0,4).reduce((a,k)=>a+pm[k],0)} más</span>` : '') : '';
  _progSel();
}

function _progSel(){
  const n = document.querySelectorAll('.prog-chk:checked').length;
  const b = $('prog-sel-bar'); if(b) b.classList.toggle('on', n>0);
  const t = $('prog-sel-n'); if(t) t.textContent = n + ' fila(s) marcada(s)';
}

function _progMarcar(){
  const sel = Array.from(document.querySelectorAll('.prog-chk:checked')).map(cb=>_progUlt[+cb.dataset.i]).filter(Boolean);
  if(!sel.length){ setS('Marque al menos una fila.', 'warn'); return; }
  const filas = [...new Set(sel.flatMap(x=>x.filas))];
  if(!filas.length){ setS('No se pudo determinar las filas del Sheet para la selección.', 'warn'); return; }
  window._segBulkTipo = 'muestreo';
  window._segBulkFilas = filas;
  abrirModal(`<div style="font-size:16px;font-weight:600;color:var(--nv);margin-bottom:4px">Confirmar toma de muestra</div>
    <div style="font-size:12px;color:var(--g600);margin-bottom:14px">${sel.length} muestreo(s) seleccionado(s) — ${filas.length} fila(s) de Detalle</div>
    <div class="ff" style="margin-bottom:16px"><label class="lbl">Fecha en que se efectuó</label>
      <input type="date" id="seg-bulk-fecha" value="${escA(_progIso(new Date()))}" style="width:100%"></div>
    <div id="seg-bulk-status" style="font-size:12px;margin-bottom:8px"></div>
    <div style="text-align:right;display:flex;gap:8px;justify-content:flex-end">
      <button class="btn btn-gh btn-sm" onclick="cerrarModal()">Cancelar</button>
      <button class="btn btn-nv btn-sm" id="seg-bulk-confirm-btn" onclick="_confirmarSeguimientoBulkAplicar()">Confirmar</button>
    </div>`);
}

function _progExcel(){
  const l = _progUlt || []; if(!l.length){ setS('No hay muestreos para exportar.', 'warn'); return; }
  const mE = x => x.mue ? Object.keys(x.mue.porEsp).sort().map(e=>_progAbrevEsp(e)+' '+x.mue.porEsp[e].n).join(' · ') : '';
  const mA = x => x.mue ? x.an.filter(a=>x.mue.porAn[a]).map(a=>a+' '+x.mue.porAn[a].n).join(' · ') : '';
  const vS = (x, st) => x.mue ? x.mue.vars.filter(v=>st ? v.brot.estado===st : v.brot.estado!=='nobroto').map(v=>_progAbrevEsp(v.especie)+' '+(v.variedad||'—')).join(', ') : '';
  _xlsxDescargar(['Prior.','Fecha programada','Día','Cubículo','Res.','Solicitud','Importador','Especie(s)','Análisis','Muestras','Muestras por análisis','Muestras por especie','Variedades a muestrear','No brotaron','Sin brotación registrada','Levant. est.','Observación'],
    l.map(x=>[x.prior, _capFmt(x.f), _PROG_DIAS[x.f.getDay()], x.cub, x.res, x.sol, x.imp, x.esp, x.an.join(', '),
      x.mue && x.mue.nVar ? x.mue.total : '', mA(x), mE(x), vS(x), vS(x,'nobroto'), vS(x,'verificar'), x.lev?_capFmt(x.lev):'',
      [x.hecho ? 'Ya muestreado (fecha real)' : '', !x.hecho && x.f < new Date(new Date().setHours(0,0,0,0)) ? 'Vencido' : '', !x.hecho && !_esDiaHabil(x.f) ? 'No hábil (' + _habilNota(x.f) + ') → ' + _PROG_DIAS[_sigDiaHabil(x.f).getDay()] + ' ' + _progDM(_sigDiaHabil(x.f)) : '', x.levExt ? 'Levant. extendido' : '', x.compl ? 'Complementario' : '', x.filtro ? 'Filtro' : ''].filter(Boolean).join(' · ')]),
    'Programación', 'Programacion muestreo ECA ' + _progIso(new Date()));
}

function _progHoja(){
  if(!(gsData||[]).length){ setS('Cargue los datos del Sheet para imprimir la hoja de terreno.', 'warn'); return; }
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const lun = new Date(hoy); lun.setDate(hoy.getDate() - ((hoy.getDay()+6)%7));
  if(!window._phOpts || window._phOpts.modo === 'res') window._phOpts = { modo:'semana', orden:'dia', adel:0, venc:true, sig:true };
  const o = window._phOpts;
  o.dia = _progIso(_sigDiaHabil(hoy));
  o.hechos = !!$('prog-hechos')?.checked;
  _nmCacheCargar();   // N° M para la columna M de la hoja
  if(!o.semana || o.semana < _progIso(lun)) o.semana = _progIso(lun);
  _phRender();
}
// Etapa IV › Muestreo: hoja de terreno solo de la resolución (o solicitud) cargada.
function abrirHojaTerrenoRegistro(){
  const id = _sisvegIdRegistro();
  if(!id.res && !id.sol){ setS('Cargue un registro primero.', 'warn'); return; }
  if(!(gsData||[]).length){ setS('Cargue los datos del Sheet para imprimir la hoja de terreno.', 'warn'); return; }
  if(typeof _dirtyStages !== 'undefined' && _dirtyStages.size) setS('La hoja usa lo guardado en el Sheet: guarde antes para incluir los cambios recientes.', 'warn');
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  window._phOpts = { modo:'res', soloK: id.res ? 'R' + id.res : 'S' + id.sol, lbl: id.res ? 'Res. ' + id.res + (id.anio ? '/' + id.anio : '') : 'Sol. ' + id.sol,
    venc:true, hechos:false, sig:false, dia:_progIso(hoy), semana:_progIso(hoy), adel:0, orden:'dia' };
  // Análisis del registro (pendientes y ya muestreados), todos marcados al abrir.
  const disp = new Set(); _progDatos(true, window._phOpts.soloK).forEach(x=>x.an.forEach(a=>disp.add(a)));
  window._phOpts.anDisp = [...disp].sort((a,b)=>_PROG_ORD_AN.indexOf(a)-_PROG_ORD_AN.indexOf(b));
  window._phOpts.an = window._phOpts.anDisp.slice();
  _nmCacheCargar();
  if(!_phSel(window._phOpts).nReg) window._phOpts.hechos = true;   // sin pendientes: muestra lo ya muestreado
  _phRender();
}
function _phTogAn(cod){
  const o = window._phOpts; if(!o || !o.an) return;
  const i = o.an.indexOf(cod);
  if(i >= 0){ if(o.an.length === 1){ setS('Deje al menos un análisis marcado.', 'warn'); return; } o.an.splice(i, 1); } else o.an.push(cod);
  _phRender();
}
function _phSet(k, v){ const o = window._phOpts; if(!o) return; o[k] = v; _phRender(); }
function _phCerrar(){ const ov = document.getElementById('ph-overlay'); if(ov) ov.remove(); }
// Muestreos que entran en la hoja según las opciones (día o semana).
function _phSel(o){
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const hoyIso = _progIso(hoy);
  const sum = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return _progIso(d); };
  const todos = _progDatos(!!o.hechos, o.modo === 'res' ? o.soloK : undefined, o.modo === 'res' && o.an ? new Set(o.an) : null);
  todos.forEach(x=>{ x.eff = x.hecho ? x.f : _sigDiaHabil(x.f); x.effIso = _progIso(x.eff); x.venc = !x.hecho && x.f < hoy; });
  const venc = o.venc ? todos.filter(x=>x.venc) : [];
  let ini, fin, sIni, sFin, dias = [];
  if(o.modo === 'res'){
    // Hoja de una resolución: todos sus muestreos (cualquier fecha), sin «semana siguiente».
    const isos = todos.filter(x=>!x.venc).map(x=>x.effIso).sort();
    ini = isos[0] || hoyIso; fin = isos[isos.length-1] || hoyIso; sIni = sFin = '';
  } else if(o.modo === 'dia'){
    ini = hoyIso; fin = sum(o.dia, o.adel || 0);
    sIni = sum(fin, 1); sFin = sum(fin, 7);
  } else {
    ini = o.semana; fin = sum(o.semana, 4);
    for(let i=0;i<5;i++) dias.push(sum(o.semana, i));
    sIni = sum(o.semana, 7); sFin = sum(o.semana, 11);
  }
  const per = todos.filter(x=>!x.venc && x.effIso >= ini && x.effIso <= fin);
  const sig = (o.sig && o.modo !== 'res') ? todos.filter(x=>!x.venc && !x.hecho && x.effIso >= sIni && x.effIso <= sFin) : [];
  const tot = l => l.reduce((s,x)=>s + ((x.mue && x.mue.nVar) ? x.mue.total : 0), 0);
  return { hoy, hoyIso, venc, per, sig, ini, fin, sIni, sFin, dias, tot,
    nReg: new Set(venc.concat(per).map(x=>x.k)).size, nMue: tot(venc) + tot(per), nVencReg: new Set(venc.map(x=>x.k)).size,
    nDias: new Set(per.map(x=>x.effIso)).size, nHechos: new Set(per.filter(x=>x.hecho).map(x=>x.k+'|'+x.effIso)).size };
}
function _phRender(){
  const o = window._phOpts; if(!o) return;
  let ov = document.getElementById('ph-overlay');
  if(!ov){
    ov = document.createElement('div'); ov.id = 'ph-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
    ov.addEventListener('click', e=>{ if(e.target === ov) _phCerrar(); });
    document.body.appendChild(ov);
  }
  const s = _phSel(o);
  const hoy = s.hoy, lun = new Date(hoy); lun.setDate(hoy.getDate() - ((hoy.getDay()+6)%7));
  const semOpts = [0,1,2,3].map(i=>{ const a = new Date(lun); a.setDate(lun.getDate() + 7*i); const b = new Date(a); b.setDate(a.getDate()+4);
    const iso = _progIso(a);
    return `<option value="${escA(iso)}" ${iso===o.semana?'selected':''}>${a.getDate()} ${CAP_MES[a.getMonth()]} – ${b.getDate()} ${CAP_MES[b.getMonth()]} ${b.getFullYear()}${i===0?' (esta semana)':i===1?' (próxima)':''}</option>`; }).join('');
  const seg = (k, val, txt) => `<button type="button" class="${o[k]===val?'on':''}" onclick="_phSet(${jsq(k)},${typeof val==='number'?val:`${jsq(val)}`})">${txt}</button>`;
  const lbl = 'font-size:11.5px;font-weight:600;color:#475569;text-transform:uppercase;letter-spacing:.05em';
  ov.innerHTML = `<div class="win" role="dialog" aria-modal="true" style="max-width:470px">
    <div class="win-h">
      <div><div class="win-t">Hoja de terreno${o.modo==='res' ? ' · ' + _capEsc(o.lbl||'') : ''}</div><div class="win-s">${o.modo==='res' ? 'Todos los muestreos de este registro' : 'Muestreos en orden de recorrido'}</div></div>
      <button type="button" class="win-x" onclick="_phCerrar()" aria-label="Cerrar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button></div>
    <div class="win-b" style="display:grid;gap:12px;font-size:12.5px">
      ${o.modo === 'res' ? `<div style="color:#334155">Incluye los muestreos programados de esta resolución en todas sus fechas, con la tabla de variedades y el resumen SISVEG / SPS de cada fecha. Usa los datos guardados en el Sheet.</div>
      <div style="display:grid;gap:5px"><span style="${lbl}">Análisis</span>${(o.anDisp||[]).length ? `<div class="prog-seg" style="justify-self:start;flex-wrap:wrap">${o.anDisp.map(a=>`<button type="button" class="${o.an.indexOf(a)>=0?'on':''}" onclick="_phTogAn(${jsq(a)})" title="${_capEsc(Object.keys(_PROG_AN).find(k=>_PROG_AN[k]===a)||a)}">${a}</button>`).join('')}</div>` : '<span style="color:#64748B">Sin análisis con fecha de muestreo.</span>'}</div>` : `<div style="display:grid;gap:5px"><span style="${lbl}">Período</span><div class="prog-seg" style="justify-self:start">${seg('modo','dia','Día')}${seg('modo','semana','Semana')}</div></div>`}
      ${o.modo === 'res' ? '' : o.modo === 'dia' ? `
      <label style="display:grid;gap:5px"><span style="${lbl}">Fecha de la jornada</span><input type="date" value="${escA(o.dia)}" min="${s.hoyIso}" onchange="_phSet('dia', this.value || ${jsq(s.hoyIso)})" style="height:32px;border:1.5px solid var(--bd);border-radius:6px;padding:0 8px;font:inherit"></label>
      <div style="display:grid;gap:5px"><span style="${lbl}">Adelantar muestreos programados</span><div class="prog-seg" style="justify-self:start">${seg('adel',0,'No')}${seg('adel',3,'+3 días')}${seg('adel',7,'+7 días')}</div></div>` : `
      <label style="display:grid;gap:5px"><span style="${lbl}">Semana</span><select onchange="_phSet('semana', this.value)" style="height:32px;border:1.5px solid var(--bd);border-radius:6px;padding:0 8px;font:inherit">${semOpts}</select></label>
      <div style="display:grid;gap:5px"><span style="${lbl}">Ordenar</span><div class="prog-seg" style="justify-self:start">${seg('orden','dia','Por día')}${seg('orden','ruta','Por recorrido (una salida)')}</div></div>`}
      <label class="prog-chkl"><input type="checkbox" ${o.venc?'checked':''} onchange="_phSet('venc', this.checked)"> Incluir vencidos sin muestrear</label>
      <label class="prog-chkl"><input type="checkbox" ${o.hechos?'checked':''} onchange="_phSet('hechos', this.checked)"> Incluir ya muestreados (marcados con ✓)</label>
      ${o.modo === 'res' ? '' : `<label class="prog-chkl"><input type="checkbox" ${o.sig?'checked':''} onchange="_phSet('sig', this.checked)"> Agregar ${o.modo==='dia'?'«Próximos 7 días»':'«Semana siguiente»'} al final</label>`}
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:6px;padding:8px 10px;color:#334155">Entran <b class="m">${s.nReg}</b> registro(s) · <b class="m">${s.nMue}</b> muestras${s.nVencReg ? ` · <b style="color:#C81E24">${s.nVencReg}</b> vencido(s)` : ''}${o.modo==='semana' ? ` · ${s.nDias} día(s) con muestreo` : o.modo==='res' ? ` · ${s.nDias} fecha(s) de muestreo` : ''}${o.modo==='res' && !s.nReg ? ` · <b style="color:#b45309">sin muestreos pendientes${o.hechos ? '' : ': marque «Incluir ya muestreados»'}</b>` : ''}${o.hechos ? ` · <b style="color:#15803D">${s.nHechos}</b> ya muestreado(s)` : ''}</div>
    </div>
    <div class="win-f">
      <button type="button" class="btn btn-gh btn-sm" onclick="_phCerrar()">Cancelar</button>
      <button type="button" class="btn btn-nv btn-sm" ${s.nReg ? '' : 'disabled'} onclick="_phImprimir()"><svg class="ic" aria-hidden="true"><use href="#i-printer"/></svg>Imprimir hoja</button>
    </div></div>`;
}
// Agrupa los muestreos de un mismo registro en un solo bloque (una visita al cubículo).
function _phConsolidar(items){
  const m = new Map();
  items.forEach(x=>{
    const g = m.get(x.k) || { k:x.k, inv:x.inv, cub:x.cub, res:x.res, sol:x.sol, anio:x.anio, imp:x.imp, filtro:false, compl:false, items:[] };
    g.items.push(x); g.filtro = g.filtro || x.filtro; m.set(x.k, g);
  });
  const ordC = c => String(c||'').split('.').map(n=>parseInt(n,10)||0);
  const ordInv = n => { const k = _PROG_U.indexOf(n); return k < 0 ? 99 : k; };
  return [...m.values()].map(g=>{ g.items.sort((a,b)=>a.f-b.f); g.f = g.items[0].f; return g; })
    .sort((a,b)=>(ordInv(a.inv)-ordInv(b.inv)) || (ordC(a.cub)[1]-ordC(b.cub)[1]) || (a.f-b.f));
}
// Resumen SISVEG / SPS de un muestreo (una fecha) dentro del bloque de la hoja de terreno.
// Por tipo de análisis y especie: muestras = variedades a muestrear (sin no brotó ni
// no muestreables); análisis = N° plagas × muestras. Complementarios en el mismo cuadro.
// Si ya hay correlativos (o N° Muestras) en Detalle se usan, igual que en la Etapa IV.
function _phResumenSV(g, x, dLbl){
  if(!x || !x.mue) return '';
  const esc = _capEsc, ne = s => _sxNormEsp(cleanEspecie(String(s||'')));
  const grupos = new Map();
  (x.filas||[]).forEach(n=>{
    const r = (gsData||[])[n-2]; if(!r) return;
    const an = _etqAnCanon(r['Análisis']); const cod = _PROG_AN[an] || an.slice(0,3).toUpperCase() || '?';
    const esp = cleanEspecie(String(r['Especie']||'').trim()) || '';
    const compl = !!String(r['Muestreo Complementario']||'').trim();
    const varAn = compl ? String(r['Variedades Análisis']||'').trim() : '';
    const k = cod + '|' + ne(esp) + '|' + (compl ? 'c:' + varAn.toLowerCase() : '');
    const gr = grupos.get(k) || { cod, esp, compl, varAn, plagas:[], filas:[] };
    const p = String(r['Patógenos']||'').trim();
    if(p && !gr.plagas.some(q=>_sxNormPat(q)===_sxNormPat(p))) gr.plagas.push(p);
    gr.filas.push(r); grupos.set(k, gr);
  });
  if(!grupos.size) return '';
  const desc = new Map();   // variedad → {m, nb:[cod], nm:[{cod,mot,post}]}
  const dsc = (v, m) => { const k = v.especie + '|' + v.variedad; if(!desc.has(k)) desc.set(k, { v, m, nb:[], nm:[] }); return desc.get(k); };
  const mDe = v => { const r0 = _nmDe(g.res, g.sol, v.especie, v.variedad); return r0 && r0.m ? _mFmt(r0.m) : ''; };
  const lista = [...grupos.values()].sort((a,b)=>(a.compl-b.compl) || (_PROG_ORD_AN.indexOf(a.cod)-_PROG_ORD_AN.indexOf(b.cod)) || a.esp.localeCompare(b.esp));
  const filas = lista.map(gr=>{
    const esGen = /\bspp?\.?$/i.test(gr.esp);
    const gen = ne(gr.esp).split(' ')[0];
    let vars = x.mue.vars.filter(v=>v.an.indexOf(gr.cod) >= 0 && (esGen ? ne(v.especie).split(' ')[0] === gen : ne(v.especie) === ne(gr.esp)));
    if(gr.compl && gr.varAn){ const set = new Set(gr.varAn.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean)); const sub = vars.filter(v=>set.has(String(v.variedad||'').trim().toLowerCase())); if(sub.length) vars = sub; }
    const nb = esGen ? [] : vars.filter(v=>v.brot && v.brot.estado === 'nobroto');
    const nm = (esGen || gr.compl) ? [] : vars.filter(v=>!(v.brot && v.brot.estado === 'nobroto') && v.nm && v.nm[gr.cod]);
    nb.forEach(v=>dsc(v, mDe(v)).nb.push(gr.cod));
    nm.forEach(v=>{ const p = _nmPostergado(g.res, g.sol, _NM_COD2K[gr.cod], v.variedad); dsc(v, mDe(v)).nm.push({ cod:gr.cod, mot:String(v.nm[gr.cod]||'No muestreable').toLowerCase(), post:p }); });
    const aMue = esGen ? (vars.length ? 1 : 0) : vars.length - nb.length - nm.length;
    const porFolio = {};
    gr.filas.forEach(r=>{ const rg = _sisvegRangoFila({ folio:r['Folio'], corr_desde:r['Corr. Desde'], corr_hasta:r['Corr. Hasta'] }); if(!rg) return;
      const f = porFolio[rg.folio]; if(!f || (rg.ch - rg.cd) > (f.ch - f.cd)) porFolio[rg.folio] = rg; });
    const folios = Object.keys(porFolio);
    const nCorr = folios.reduce((s,f)=>s + porFolio[f].ch - porFolio[f].cd + 1, 0);
    const corr = folios.map(f=>porFolio[f].cd === porFolio[f].ch ? String(porFolio[f].cd) : porFolio[f].cd + '–' + porFolio[f].ch).join(', ');
    const nmFila = gr.filas.reduce((mx,r)=>{ const n = parseInt(r['N° Muestras'],10); return isNaN(n) ? mx : Math.max(mx, n); }, 0);
    let mue = nCorr || nmFila || aMue;
    if((nCorr || nmFila) && nm.length && vars.length && mue > aMue) mue = aMue;
    const sps = [...new Set(gr.filas.map(r=>String(r['SPS análisis']||r['SPS analisis']||'').trim()).filter(Boolean))];
    return { gr, esGen, nVar: esGen ? null : vars.length, nb: nb.length, nm: nm.length, mue, nAn: mue * gr.plagas.length, folios, corr, sps };
  });
  const sum = f => filas.reduce((s,y)=>s + (f(y)||0), 0);
  const dash = n => n ? n : '<span class="g">—</span>';
  const ln2 = y => y.corr ? `<b class="m">${esc(y.corr)}</b>` : '<span></span>' + ((y.mue >= 4 || y.nb || y.nm) ? '<span></span>' : '');
  const body = filas.map(y=>`<tr class="dt"><td class="l"><span class="an ${esc(y.gr.cod)}">${esc(y.gr.cod)}</span>${y.gr.compl ? ' <span class="cmp">compl.</span>' : ''}</td><td class="l"><i>${esc(y.esGen ? y.gr.esp : _progAbrevEsp(y.gr.esp))}</i>${y.gr.compl && y.gr.varAn ? ' · ' + esc(y.gr.varAn) : ''}</td>` +
    `<td>${y.nVar === null ? '—' : y.nVar}</td><td class="${y.nb?'d':'g'}">${y.nb || '—'}</td><td class="${y.nm?'d':'g'}">${y.nm || '—'}</td><td class="s">${y.mue}</td><td>${y.gr.plagas.length}</td><td class="s">${y.nAn}</td><td class="tw">${y.folios.length ? '<b class="m">' + esc(y.folios.join(', ')) + '</b>' : '<span></span>'}</td><td class="cr">${ln2(y)}</td></tr>` +
    `<tr class="pl"><td colspan="10"><b>Plagas</b>${y.gr.plagas.length ? y.gr.plagas.map(p=>'<i>' + esc(p) + '</i>').join(' · ') : '<span class="g">sin plagas cargadas</span>'}</td></tr>`).join('');
  const tot = `<tr class="t"><td class="l" colspan="2">Total a ingresar</td><td>${sum(y=>y.nVar)}</td><td>${sum(y=>y.nb)}</td><td>${sum(y=>y.nm)}</td><td class="s">${sum(y=>y.mue)}</td><td></td><td class="s">${sum(y=>y.nAn)}</td><td></td><td></td></tr>`;
  const dTxt = [...desc.values()].map(d=>{ const p = [];
    if(d.nb.length) p.push('no brotó ' + (d.m ? d.m + ' ' : '') + (d.v.variedad||'') + ' (' + d.nb.join(', ') + ')');
    d.nm.forEach(z=>p.push('no muestreable ' + (d.m ? d.m + ' ' : '') + (d.v.variedad||'') + ' — ' + z.mot + ' (' + z.cod + ')' + (z.post ? ', postergado al ' + _progDM(new Date(z.post + 'T00:00:00')) : '')));
    return p.join(' · '); }).filter(Boolean).join(' · ');
  const sps = [...new Set(filas.flatMap(y=>y.sps))];
  const fecha = x.hecho ? '✓ muestreado ' + dLbl(x.f) : dLbl(x.f) + (x.effIso !== _progIso(x.f) ? ' → ' + dLbl(x.eff) : '') + (x.venc ? ' (vencido)' : '');
  return `<div class="rsv"><div class="rsv-h"><b>Resumen para SISVEG y SPS · muestreo ${esc(fecha)}</b><span>calculado con lo que se muestrea</span></div>
    <table><thead><tr><th class="l">Análisis</th><th class="l">Especie</th><th>Variedades</th><th>No brotó</th><th>No muestr.</th><th class="s">Muestras<br>SISVEG</th><th>N° plagas</th><th class="s">Análisis<br>SISVEG / SPS</th><th class="l">N° Folio</th><th class="l">Correlativos SISVEG</th></tr></thead>
    <tbody>${body}${tot}</tbody></table>
    ${dTxt ? `<div class="dsc">Descontadas (constancia, no van a SISVEG): ${esc(dTxt)}.</div>` : ''}
    <div class="fo"><span>Correlativos adicionales: <span class="ln" style="width:200px"></span></span><span>SPS: ${sps.length ? '<b class="m">' + esc(sps.join(', ')) + '</b>' : '<span class="ln" style="width:90px"></span>'}</span></div></div>`;
}
function _phImprimir(){
  const o = window._phOpts; if(!o) return;
  // Los N° M (columna M) vienen de MuestrasSISVEG: si aún no están leídos, se leen y se imprime después.
  if(!_nmCache && !o._nmEspera){
    o._nmEspera = true; setS('Leyendo N° M…', '');
    _nmCacheCargar().then(()=>{ if(!_nmCache) setS('No se pudieron leer los N° M (MuestrasSISVEG): la columna M sale con «—».', 'warn'); _phImprimir(); });
    return;
  }
  o._nmEspera = false;
  const s = _phSel(o);
  if(!s.nReg){ setS('No hay muestreos para imprimir con esas opciones.', 'warn'); return; }
  const esc = _capEsc, hoy = s.hoy;
  const pl = n => n === 1 ? 'muestra' : 'muestras';
  const totX = x => (x.mue && x.mue.nVar) ? x.mue.total : 0;
  const nAn = (x, a) => (x.mue && x.mue.porAn[a]) ? x.mue.porAn[a].n : 0;
  const dLbl = d => _PROG_DIAS[d.getDay()] + ' ' + _progDM(d);
  const dIso = iso => new Date(iso + 'T00:00:00');
  const DIAS_L = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const nomInv = n => n ? 'Invernadero ' + n : 'Sin cubículo';
  const celda = v => v ? v : '—';
  // Nombre completo del tipo de análisis a partir de su código (VIR → Virológico).
  const _anNom = a => Object.keys(_PROG_AN).find(k=>_PROG_AN[k]===a) || a;
  const ansUsados = _PROG_ORD_AN.filter(a=>s.venc.concat(s.per).some(x=>nAn(x,a)>0));
  const anLeyenda = ansUsados.length
    ? `<div class="anleg"><b>Tipos de análisis</b>${ansUsados.map(a=>`<span><i class="an ${esc(a)}">${esc(a)}</i>${esc(_anNom(a))}</span>`).join('')}</div>`
    : '';
  const sumA = (l, a) => l.reduce((t,x)=>t+nAn(x,a),0);
  const sumT = l => l.reduce((t,x)=>t+totX(x),0);
  const ln = w => `<span class="ln" style="width:${w}px"></span>`;
  // ── Bloque de un registro ──
  const bloque = (g, ref, etiquetarTodo) => {
    const vencG = g.items.some(x=>x.venc);
    const id = _progRotulo(g);
    const fechasDist = [...new Set(g.items.map(x=>x.effIso))];
    const cols = [];
    g.items.forEach(x=>{ if(x.mue) x.an.forEach(a=>{ if(x.mue.porAn[a]) cols.push({x, a}); }); });
    const colLbl = c => {
      const p = [];
      if(c.x.compl) p.push('compl.');
      if(c.x.hecho) p.push('✓ ' + _progDM(c.x.f));
      else if(c.x.venc) p.push('vencido');
      else if(etiquetarTodo ? fechasDist.length > 1 || g.items.length > 1 : c.x.effIso !== ref) p.push(_progDM(c.x.eff));
      return p.length ? `<span class="th2${c.x.venc?' e':c.x.hecho?' ok':''}">${esc(p.join(' · '))}</span>` : '';
    };
    const total = g.items.reduce((t,x)=>t+totX(x),0);
    // Tipos de análisis de este bloque, remarcados en el encabezado: evita tener
    // que leer las columnas de la tabla para saber qué se viene a muestrear.
    const ansBlk = [...new Set(cols.map(c=>c.a))].sort((a,b)=>_PROG_ORD_AN.indexOf(a)-_PROG_ORD_AN.indexOf(b));
    const ansH = ansBlk.length ? `<span class="ansb">${ansBlk.map(a=>`<i class="an ${esc(a)}" title="${esc(_anNom(a))}">${esc(a)}</i>`).join('')}</span>` : '<span></span>';
    const tags = (g.items.some(x=>x.compl) && !cols.some(c=>c.x.compl) ? '<span class="tag">COMPLEMENTARIO</span>' : '') + (g.filtro ? '<span class="tag">FILTRO</span>' : '');
    const v0 = g.items.find(x=>x.venc);
    const hechoG = g.items.every(x=>x.hecho);
    const progTxt = vencG ? `${dLbl(v0.f)} ✕ vencido ${Math.round((hoy - v0.f)/864e5)} d` : hechoG ? '✓ muestreado ' + fechasDist.map(i=>dLbl(dIso(i))).join(' · ') : fechasDist.map(i=>dLbl(dIso(i))).join(' · ');
    const movido = g.items.some(x=>!x.venc && !x.hecho && x.effIso !== _progIso(x.f));
    const head = `<div class="bh"><span class="cub">${esc(g.cub||'—')}</span><span class="rs">${esc(id)}</span><span class="imp">${esc(g.imp||'')}${tags}</span>${ansH}
      <span class="pr">${hechoG ? '' : 'Prog. '}<b${vencG ? ' class="v"' : hechoG ? ' class="ok"' : ''}>${progTxt}</b>${movido ? '<span class="w"> (día hábil)</span>' : ''}<br><b>${total}</b> ${pl(total)}</span></div>`;
    const sinMat = g.items.filter(x=>!x.mue || !x.mue.nVar);
    const sinV = [...new Set(g.items.flatMap(x=>x.mue ? x.mue.sinVar : []))];
    const svH = (sinMat.length ? `<div class="sv">Sin variedades en Material para ${esc(sinMat.map(x=>x.esp||'este registro').join(', '))} (${esc([...new Set(sinMat.flatMap(x=>x.an))].join(', '))}): verificar en terreno.</div>` : '') +
      (sinV.length ? `<div class="sv">Sin variedades en Material para: ${esc(sinV.join(', '))} (no se cuentan): verificar en terreno.</div>` : '');
    const blkC = vencG ? ' venc' : hechoG ? ' hecho' : '';
    if(!cols.length) return `<div class="blk${blkC}">${head}${svH}</div>`;
    const vars = new Map();
    g.items.forEach(x=>(x.mue ? x.mue.vars : []).forEach(v=>{ const k = v.especie + '|' + v.variedad; if(!vars.has(k)) vars.set(k, v); }));
    const lv = [...vars.values()].sort((a,b)=>a.especie.localeCompare(b.especie) || a.variedad.localeCompare(b.variedad,'es',{numeric:true}));
    // N° M de cada variedad (el de la etiqueta); las filas van en orden M.
    const mOf = v => { const r0 = _nmDe(g.res, g.sol, v.especie, v.variedad); return r0 && r0.m ? r0.m : 0; };
    const ok = lv.filter(v=>v.brot.estado!=='nobroto').sort((a,b)=>((mOf(a)||9999)-(mOf(b)||9999)) || a.especie.localeCompare(b.especie) || a.variedad.localeCompare(b.variedad,'es',{numeric:true}));
    const nb = lv.filter(v=>v.brot.estado==='nobroto');
    // No brotadas y no recibidas: se muestran tachadas en su lugar (orden M), sin casillas ni conteo.
    const nrM = new Map(); g.items.forEach(x=>((x.mue && x.mue.nr) || []).forEach(v=>{ const k = v.especie + '|' + v.variedad; if(!vars.has(k) && !nrM.has(k)) nrM.set(k, v); }));
    const tch = nb.concat([...nrM.values()]);
    const filaTch = v => `<tr class="tch"><td class="m mm">${mOf(v) ? _mFmt(mOf(v)) : '—'}</td><td class="tx"><i>${esc(_progAbrevEsp(v.especie))}</i></td><td class="tx">${esc(v.variedad||'—')}</td><td class="n est">${v.brot.estado === 'norecibida' ? 'No recibida' : 'No brotó'}</td>` +
      cols.map(()=>'<td class="c"><span class="na">—</span></td>').join('') + '<td class="ob"><span></span></td></tr>';
    const tiene = (c, v) => (c.x.mue.vars.find(w=>w.especie===v.especie && w.variedad===v.variedad) || {an:[]}).an.indexOf(c.a) >= 0;
    const nmDe = (c, v) => { const w = c.x.mue.vars.find(w=>w.especie===v.especie && w.variedad===v.variedad); return w && w.nm ? (w.nm[c.a] || '') : ''; };
    const nmLst = [];
    const filasOk = ok.map((v,k)=>{
      const vb = v.brot.estado === 'verificar' ? ' <span class="w">verificar brote</span>' : '';
      const obsNm = cols.filter(c=>tiene(c, v) && nmDe(c, v)).map(c=>{ const p = _nmPostergado(g.res, g.sol, _NM_COD2K[c.a], v.variedad); return c.a + (p ? ' postergado al ' + _progDM(new Date(p + 'T00:00:00')) : ' no muestreable'); }).join(' · ');
      if(obsNm){ const r0 = _nmDe(g.res, g.sol, v.especie, v.variedad); nmLst.push((r0 ? _mFmt(r0.m) + ' ' : '') + (v.variedad||'') + ' — ' + cols.filter(c=>tiene(c, v) && nmDe(c, v)).map(c=>nmDe(c, v).toLowerCase() + ' (' + c.a + ')').filter((t,i,a)=>a.indexOf(t)===i).join(', ') + (/postergado/.test(obsNm) ? ' · ' + obsNm.split(' · ').filter(t=>/postergado/.test(t)).join(' · ') : '')); }
      const nomV = v.variedad ? esc(v.variedad) : '<span style="color:#64748B">sin variedades en Material</span>';
      return `<tr${obsNm ? ' class="nmr"' : ''}><td class="m mm">${mOf(v) ? _mFmt(mOf(v)) : '—'}</td><td><i>${esc(_progAbrevEsp(v.especie))}</i></td><td>${nomV}${vb}</td><td class="n">${v.brot.n === null || v.brot.n === undefined ? '—' : v.brot.n}</td>` +
        cols.map(c=>`<td class="c">${tiene(c, v) ? (nmDe(c, v) ? '<span class="nmt">' + esc(nmDe(c, v).toLowerCase()) + '</span>' : c.x.hecho ? '<span class="hc">✓</span>' : '<span class="bx"></span>') : '<span class="na">—</span>'}</td>`).join('') + `<td class="ob">${obsNm ? '<small class="nmo">' + esc(obsNm) + '</small>' : '<span></span>'}</td></tr>`;
    });
    const ordV = (a,b)=>((mOf(a)||9999)-(mOf(b)||9999)) || a.especie.localeCompare(b.especie) || String(a.variedad||'').localeCompare(String(b.variedad||''),'es',{numeric:true});
    const filas = ok.map((v,i)=>({ v, h:filasOk[i] })).concat(tch.map(v=>({ v, h:filaTch(v) }))).sort((a,b)=>ordV(a.v, b.v)).map(z=>z.h).join('') +
      (!ok.length && tch.length ? `<tr><td colspan="${5+cols.length}" style="color:#64748B">Ninguna variedad a muestrear.</td></tr>` : '');
    const nmH = nmLst.length ? `<div class="sv"><b>No muestreables:</b> ${esc(nmLst.join('; '))}.</div>` : '';
    const suma = ok.length > 1 || cols.length > 1 ? `<tr class="sum"><td></td><td colspan="3">Muestras por análisis</td>${cols.map(c=>`<td class="c m">${c.x.mue.porAn[c.a].n}</td>`).join('')}<td>Total ${total}</td></tr>` : '';
    const nbH = '';   // no brotadas y no recibidas van tachadas en la tabla
    return `<div class="blk${blkC}">${head}<table class="vt"><thead><tr><th style="width:34px">M</th><th>Especie</th><th>Variedad</th><th class="n">Brot.</th>${cols.map(c=>`<th class="c"><span class="an ${esc(c.a)}">${esc(c.a)}</span>${colLbl(c)}</th>`).join('')}<th class="ob">Obs.</th></tr></thead>
      <tbody>${filas || `<tr><td colspan="${5+cols.length}" style="color:#64748B">Ninguna variedad a muestrear.</td></tr>`}${suma}</tbody></table>${svH}${nmH}${nbH}${g.items.map(x=>_phResumenSV(g, x, dLbl)).join('')}</div>`;
  };
  // ── Lista de muestreos agrupada por invernadero ──
  const porInv = (items, ref, etiquetarTodo) => {
    const gs = _phConsolidar(items);
    const invs = [...new Set(gs.map(g=>g.inv))];
    return invs.map(n=>{ const gi = gs.filter(g=>g.inv===n); const li = items.filter(x=>x.inv===n), t = sumT(li);
      return `<div class="inv">${nomInv(n)} <span>${gi.length} registro${gi.length===1?'':'s'} · ${t} ${pl(t)}</span></div>` + gi.map(g=>bloque(g, ref, etiquetarTodo)).join(''); }).join('');
  };
  const nRegs = l => new Set(l.map(x=>x.k)).size;
  const filaRes = (tit, l, cls, extra) => `<tr${cls?` class="${cls}"`:''}><td class="d">${tit}</td><td class="n">${nRegs(l)}</td>${ansUsados.map(a=>`<td class="n">${celda(sumA(l,a))}</td>`).join('')}<td class="n">${sumT(l)}</td>${extra!==undefined?`<td>${extra}</td>`:''}</tr>`;
  const todosSel = s.venc.concat(s.per);
  const nbG = todosSel.reduce((t,x)=>t+(x.mue ? x.mue.nNb : 0),0);
  const totBox = (tit) => `<div class="tot"><div class="l">${tit}</div><div class="v">${s.nMue}</div>${s.nVencReg ? `<div class="s2">${s.nVencReg} registro${s.nVencReg===1?'':'s'} vencido${s.nVencReg===1?'':'s'}</div>` : ''}${nbG ? `<div class="s">${nbG} var. no brotaron</div>` : ''}</div>`;
  const porDia = o.modo === 'semana' && o.orden === 'dia';
  let resumen, cuerpo, titulo, sub, fechaHd = true;
  if(porDia){
    const invsDe = l => [...new Set(l.map(x=>x.inv))].sort((a,b)=>{ const ia=_PROG_U.indexOf(a), ib=_PROG_U.indexOf(b); return (ia<0?99:ia)-(ib<0?99:ib); }).map(n=>n||'s/c').join(' · ');
    const diasCon = s.dias.filter(d=>s.per.some(x=>x.effIso===d));
    resumen = `<div class="res">${totBox('Muestras de la semana')}<table class="rt"><thead><tr><th>Día</th><th class="n">Registros</th>${ansUsados.map(a=>`<th class="n">${a}</th>`).join('')}<th class="n">Total</th><th>Invernaderos</th></tr></thead><tbody>` +
      (s.venc.length ? filaRes('Atrasados', s.venc, 'v', invsDe(s.venc)) : '') +
      diasCon.map(d=>{ const l = s.per.filter(x=>x.effIso===d); return filaRes(dLbl(dIso(d)), l, '', invsDe(l)); }).join('') +
      `<tr class="t"><td>Total</td><td class="n">${s.nReg}</td>${ansUsados.map(a=>`<td class="n">${celda(sumA(todosSel,a))}</td>`).join('')}<td class="n">${s.nMue}</td><td></td></tr></tbody></table></div>`;
    const sinDia = s.dias.filter(d=>d >= s.hoyIso && !diasCon.includes(d));
    if(sinDia.length) resumen += `<div class="nt">Sin muestreos programados: ${sinDia.map(d=>dLbl(dIso(d))).join(', ')}. Los que caían en fin de semana o feriado figuran en su siguiente día hábil.</div>`;
    let h = '';
    if(s.venc.length) h += `<div class="dia"><h2 class="e">Pendientes atrasados</h2><span>hacer en la primera salida · ${nRegs(s.venc)} registro(s) · ${sumT(s.venc)} ${pl(sumT(s.venc))}</span></div>` + porInv(s.venc, null, true);
    diasCon.forEach((d,i)=>{ const l = s.per.filter(x=>x.effIso===d); const dd = dIso(d);
      h += `<div class="pg${(i===0 && !s.venc.length) ? ' first' : ''}"><div class="dia"><h2>${DIAS_L[dd.getDay()]} ${_progDM(dd)}</h2><span>${nRegs(l)} registro(s) · ${sumT(l)} ${pl(sumT(l))} · Fecha muestreo: ${ln(80)}</span></div>${porInv(l, d, false)}</div>`; });
    cuerpo = h;
    titulo = 'Hoja de terreno — Muestreo semanal';
    sub = `Semana <b>${dLbl(dIso(s.ini))} al ${dLbl(dIso(s.fin))}-${dIso(s.fin).getFullYear()}</b>${s.venc.length ? ' · incluye vencidos' : ''} · por día, en orden de recorrido`;
    fechaHd = false;
  } else {
    const invs = [...new Set(_phConsolidar(todosSel).map(g=>g.inv))];
    resumen = `<div class="res">${totBox(o.modo!=='semana' ? 'Muestras a tomar' : 'Muestras de la semana')}<table class="rt"><thead><tr><th>Invernadero</th><th class="n">Registros</th>${ansUsados.map(a=>`<th class="n">${a}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>` +
      invs.map(n=>filaRes(nomInv(n), todosSel.filter(x=>x.inv===n))).join('') +
      `<tr class="t"><td>Total</td><td class="n">${s.nReg}</td>${ansUsados.map(a=>`<td class="n">${celda(sumA(todosSel,a))}</td>`).join('')}<td class="n">${s.nMue}</td></tr></tbody></table></div>`;
    cuerpo = porInv(todosSel, o.modo==='dia' ? o.dia : null, o.modo !== 'dia');
    if(o.modo === 'res'){
      titulo = 'Hoja de terreno — ' + (o.lbl || 'Resolución');
      sub = `Muestreos de la resolución${o.an && o.anDisp && o.an.length < o.anDisp.length ? ' · <b>' + _capEsc(o.an.slice().sort((a,b)=>_PROG_ORD_AN.indexOf(a)-_PROG_ORD_AN.indexOf(b)).join(', ')) + '</b>' : ''}${s.per.length ? ' · ' + [...new Set(s.per.map(x=>x.effIso))].sort().map(i=>dLbl(dIso(i))).join(', ') : ''}${s.venc.length ? ' · incluye vencidos' : ''}${o.hechos ? ' · incluye ya muestreados' : ''}`;
    } else if(o.modo === 'dia'){
      titulo = 'Hoja de terreno — Muestreo';
      sub = `Jornada <b>${dLbl(dIso(o.dia))}-${dIso(o.dia).getFullYear()}</b>${o.adel ? ' · adelanta programados hasta ' + dLbl(dIso(s.fin)) : ''}${s.venc.length ? ' · incluye vencidos' : ''} · ordenada por recorrido`;
    } else {
      titulo = 'Hoja de terreno — Muestreo semanal';
      sub = `Semana <b>${dLbl(dIso(s.ini))} al ${dLbl(dIso(s.fin))}-${dIso(s.fin).getFullYear()}</b>${s.venc.length ? ' · incluye vencidos' : ''} · una salida, en orden de recorrido`;
    }
  }
  // ── Siguientes (sin casillas) ──
  let sigH = '';
  if(o.sig){
    const tit = o.modo === 'dia' ? `Próximos 7 días (${dLbl(dIso(s.sIni))} al ${dLbl(dIso(s.sFin))}) — no incluidos en esta hoja` : `Semana siguiente (${dLbl(dIso(s.sIni))} al ${dLbl(dIso(s.sFin))})`;
    const l = s.sig.slice().sort((a,b)=>(a.eff-b.eff) || ((_PROG_U.indexOf(a.inv)+99)%99 - (_PROG_U.indexOf(b.inv)+99)%99));
    sigH = `<h3 class="sec pgn">${tit}</h3>` + (l.length ? `<table class="prox"><thead><tr><th>Fecha</th><th>Cub.</th><th>Res.</th><th>Importador</th><th>Análisis</th><th class="n">Muestras</th></tr></thead><tbody>` +
      l.map(x=>`<tr><td class="m">${dLbl(x.eff)}</td><td class="m">${esc(x.cub||'—')}</td><td class="m">${esc(_progRotulo(x))}</td><td>${esc(x.imp||'')}</td><td>${esc(x.an.join(' · '))}${x.compl?' (compl.)':''}</td><td class="n">${(x.mue && x.mue.nVar) ? x.mue.total : '—'}</td></tr>`).join('') + '</tbody></table>'
      : '<div class="nt">Sin muestreos programados.</div>');
  }
  const ahora = new Date(), hhmm = String(ahora.getHours()).padStart(2,'0') + ':' + String(ahora.getMinutes()).padStart(2,'0');
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600;700&family=IBM+Plex+Mono:wght@400;600;700&display=swap" rel="stylesheet">
<style>@page{size:A4 portrait;margin:12mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:'IBM Plex Sans',Arial,sans-serif;color:#0F172A;font-size:11.5px;margin:0}
.m{font-family:'IBM Plex Mono',monospace}
.hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #005691;padding-bottom:8px;margin-bottom:12px}
.hd small{font-size:9px;letter-spacing:.12em;text-transform:uppercase;color:#475569}.hd h1{margin:2px 0 3px;font-size:19px;color:#005691}
.hd .per{color:#334155}.hd .r{text-align:right;line-height:1.7;white-space:nowrap}
.ln{display:inline-block;border-bottom:1px solid #64748B;width:110px;height:11px;vertical-align:bottom}
.res{display:grid;grid-template-columns:150px 1fr;gap:12px;margin-bottom:10px;page-break-inside:avoid}
.tot{border:1.5px solid #005691;border-radius:8px;padding:8px 12px;display:flex;flex-direction:column;justify-content:center}
.tot .l{font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:#475569;font-weight:600}
.tot .v{font:600 30px 'IBM Plex Mono',monospace;color:#005691;line-height:1.1}.tot .s{font-size:10px;color:#B91C1C;font-weight:600}.tot .s2{font-size:10px;color:#C81E24;font-weight:700}
table{width:100%;border-collapse:collapse}
.rt th{background:#F1F5F9;color:#334155;font-size:9px;text-transform:uppercase;letter-spacing:.05em;padding:4px 6px;text-align:left;border-bottom:1px solid #CBD5E1}
.rt td{padding:3px 6px;border-bottom:1px solid #EEF2F6}.rt .n{text-align:center;font-family:'IBM Plex Mono',monospace}.rt td.d{font-family:'IBM Plex Mono',monospace;white-space:nowrap}
.rt tr.v td{color:#C81E24;font-weight:600}.rt tr.t td{font-weight:700;border-top:1.5px solid #94A3B8;border-bottom:0}
.nt{font-size:10px;color:#475569;margin:2px 0 8px}
.dia{display:flex;justify-content:space-between;align-items:baseline;gap:10px;border-bottom:2px solid #005691;padding-bottom:6px;margin:14px 0 10px;page-break-after:avoid}
.dia h2{margin:0;font-size:17px;color:#005691}.dia h2.e{color:#C81E24}.dia span{font-size:11px;color:#334155}
.pg{page-break-before:always;break-before:page}.pg.first{page-break-before:auto;break-before:auto}.pg>.dia{margin-top:0}
.inv{display:flex;justify-content:space-between;align-items:baseline;background:#005691;color:#fff;padding:5px 10px;border-radius:5px;margin:12px 0 8px;font-weight:600;font-size:12.5px;page-break-after:avoid}
.inv span{font-weight:400;font-size:10.5px;opacity:.9}
.blk{border:1px solid #CBD5E1;border-radius:6px;margin-bottom:10px;page-break-inside:avoid;break-inside:avoid;overflow:hidden}
.blk.venc{border:1.5px solid #ef3f44}.blk.venc .bh{background:#FDECEC}.vt td.mm{font-weight:700;color:#005691;white-space:nowrap}.nmt{font-size:9px;font-weight:700;color:#b45309}.nmo{color:#92400E;font-size:9.5px;font-weight:600}.vt tr.nmr td{background:#FFFBEB}
.blk.hecho{border-color:#86EFAC}.blk.hecho .bh{background:#F0FDF4}.bh .pr b.ok{color:#15803D}.th2.ok{color:#15803D}.hc{color:#15803D;font-weight:700;font-size:13px}
.bh{display:grid;grid-template-columns:minmax(52px,auto) 80px 1fr auto auto;gap:10px;align-items:center;background:#F8FAFC;border-bottom:1px solid #CBD5E1;padding:6px 10px}
.ansb{display:flex;gap:5px;white-space:nowrap}.ansb .an{font-size:12.5px;padding:3px 9px;border:1px solid rgba(15,23,42,.22)}
.anleg{display:flex;flex-wrap:wrap;align-items:center;gap:4px 16px;margin:0 0 10px;font-size:10.5px;color:#334155;page-break-inside:avoid}
.anleg b{font-size:9px;text-transform:uppercase;letter-spacing:.08em;color:#475569}
.anleg span{display:inline-flex;align-items:center;gap:5px}
.bh .cub{font:700 16px 'IBM Plex Mono',monospace;color:#005691;white-space:nowrap}.bh .rs{font:600 12.5px 'IBM Plex Mono',monospace}
.bh .imp{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:#334155}
.bh .pr{text-align:right;font-size:10.5px;color:#475569;line-height:1.35}.bh .pr b{font-family:'IBM Plex Mono',monospace;color:#0F172A}.bh .pr b.v{color:#C81E24}
.vt th{font-size:9px;text-transform:uppercase;letter-spacing:.05em;color:#475569;text-align:left;padding:4px 8px;border-bottom:1px solid #E2E8F0;font-weight:600;vertical-align:bottom}
.vt td{padding:4px 8px;border-bottom:1px solid #F1F5F9;vertical-align:middle}
.vt .c{text-align:center;width:58px}.vt .n{text-align:center;font-family:'IBM Plex Mono',monospace;width:44px}
.vt .ob{width:140px}.vt td.ob span{display:block;border-bottom:1px solid #CBD5E1;height:12px}
.th2{display:block;font-size:8.5px;font-weight:700;letter-spacing:0;text-transform:none;margin-top:2px;color:#475569;white-space:nowrap}.th2.e{color:#C81E24}
.bx{display:inline-block;width:12px;height:12px;border:1.5px solid #005691;border-radius:2px;vertical-align:middle}.na{color:#CBD5E1}
.an{display:inline-block;padding:2px 7px;border-radius:4px;font-weight:700;font-size:11px;letter-spacing:.03em}
.vt th .an{font-size:13px;padding:3px 9px;border:1px solid rgba(15,23,42,.22)}
.VIR{background:#E3EDF8;color:#0B4A85}.MIC{background:#FBEBD4;color:#7A4A06}.BAC{background:#DDF2EE;color:#0E5E52}.FIT{background:#EEE6F7;color:#5B2E8C}.ENT{background:#E7F2DD;color:#3B5E16}.NEM{background:#F1F5F9;color:#334155}
.vt tr.sum td{background:#F8FAFC;font-weight:600;border-bottom:0;font-size:10.5px}
.vt tr.tch td{color:#94A3B8;background:#FAFAFA}.vt tr.tch td.tx{text-decoration:line-through;text-decoration-color:#64748B}.vt tr.tch td.mm{color:#64748B}.vt tr.tch td.est{font:700 8.5px 'IBM Plex Sans',Arial,sans-serif;color:#C81E24;line-height:1.15;white-space:normal}
.w{color:#92400E;font-size:9.5px;font-weight:600}
.nb{padding:5px 10px;background:#FEF2F2;color:#B91C1C;font-size:10.5px;border-top:1px solid #FECACA}
.sv{padding:5px 10px;background:#FFFBEB;color:#92400E;font-size:10.5px;border-top:1px solid #FDE68A}
.tag{font-size:9px;font-weight:700;padding:1px 6px;border-radius:999px;background:#F1F5F9;color:#334155;margin-left:6px;vertical-align:middle}
h3.sec{font-size:12px;color:#005691;margin:16px 0 6px;border-bottom:1px solid #CBD5E1;padding-bottom:3px;page-break-after:avoid}
.prox th{background:#F1F5F9;color:#334155;font-size:9px;text-transform:uppercase;letter-spacing:.05em;padding:4px 6px;text-align:left;border-bottom:1px solid #CBD5E1}
.prox td{padding:3px 6px;border-bottom:1px solid #EEF2F6;font-size:10.5px}.prox .n{text-align:center;font-family:'IBM Plex Mono',monospace}
.rsv{border-top:2px solid #005691;padding:6px 10px 8px;background:#fff;page-break-inside:avoid;break-inside:avoid}.rsv+.rsv{border-top:1px dashed #94A3B8}
.rsv-h{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px}.rsv-h b{font-size:10.5px;color:#005691;text-transform:uppercase;letter-spacing:.05em}.rsv-h span{font-size:10px;color:#475569}
.rsv table th{font-size:8.5px;text-transform:uppercase;letter-spacing:.04em;color:#334155;background:#F1F5F9;padding:3px 6px;text-align:center;border-bottom:1px solid #CBD5E1;font-weight:600;vertical-align:bottom}
.rsv table th.l,.rsv table td.l{text-align:left}.rsv table th.s{background:#005691;color:#fff}
.rsv table td{padding:3px 6px;border-bottom:1px solid #EEF2F6;text-align:center;font-family:'IBM Plex Mono',monospace;font-size:10.5px}.rsv table td.l{font-family:'IBM Plex Sans',Arial,sans-serif}
.rsv table td.s{background:#F0F6FC;font-weight:700;color:#005691}.rsv table td.d{color:#b45309;font-weight:600}.rsv .g{color:#CBD5E1}
.rsv table td.tw{width:84px;text-align:left}.rsv table td.tw span{display:block;border-bottom:1px solid #94A3B8;height:11px}
.rsv table td.cr{width:130px;text-align:left}.rsv table td.cr span{display:block;border-bottom:1px solid #94A3B8;height:11px}.rsv table td.cr span+span{margin-top:6px;border-bottom-style:dotted}
.rsv tr.dt td{border-bottom:0}.rsv tr.pl td{border-bottom:1px solid #E2E8F0;padding:0 6px 4px;text-align:left;font-family:'IBM Plex Sans',Arial,sans-serif;font-size:9.5px;color:#475569}.rsv tr.pl td i{color:#334155}.rsv tr.pl td b{font-size:8.5px;text-transform:uppercase;letter-spacing:.04em;color:#64748B;font-weight:600;margin-right:4px}
.rsv tr.t td{font-weight:700;border-top:1.5px solid #94A3B8;border-bottom:0;background:#E8F1FA}.rsv tr.t td.s{background:#D6E6F5}
.rsv .dsc{font-size:10px;color:#92400E;margin-top:4px}.rsv .fo{display:flex;gap:18px;font-size:10.5px;color:#334155;margin-top:6px}.cmp{font-size:8.5px;font-weight:700;color:#5B2E8C}
.pie{font-size:9.5px;color:#475569;margin-top:10px;line-height:1.5}
.fir{display:flex;gap:40px;margin-top:100px;page-break-inside:avoid}
h3.sec.pgn{page-break-before:always;break-before:page;margin-top:0}
.blk>table.vt,.blk>.sv,.blk>.nb{page-break-after:avoid;break-after:avoid}.blk>table.vt tr{page-break-inside:avoid;break-inside:avoid}.blk>.rsv{page-break-before:avoid;break-before:avoid}.blk>.rsv+.rsv{page-break-before:auto;break-before:auto}.fir div{flex:1;border-top:1px solid #0F172A;padding-top:4px;font-size:10.5px;color:#334155}</style></head><body>
<div class="hd"><div><small>SAG · Estación de Cuarentena Agrícola</small><h1>${esc(titulo)}</h1><div class="per">${sub}</div></div>
<div class="r">${fechaHd ? 'Fecha muestreo: ' + ln(110) + '<br>' : ''}Responsable: ${ln(110)}<br><span style="color:#64748B">Impreso ${_capFmt(ahora)} ${hhmm}</span></div></div>
${anLeyenda}${resumen}${cuerpo}${sigH}
<div class="pie">M = N° de muestra de la etiqueta («—» si aún no tiene). Cada casilla = 1 muestra (variedad × análisis). Brot. = plantas brotadas vigentes (R2; si no hay R2, R1). «Verificar brote» = sin brotación registrada: revisar en terreno y muestrear si brotó. Fila tachada = no brotó o no recibida: no se muestrea ni se cuenta. Bloque rojo = muestreo vencido. ✓ / bloque verde = ya muestreado (fecha real registrada en Etapa IV). «sin follaje» u otro motivo = no muestreable en este muestreo (no se cuenta; ver postergación en Obs.). Columna con fecha o «compl.» = análisis de otra fecha o complementario agrupado en la misma visita. «(día hábil)» = la fecha programada caía en fin de semana o feriado. Registrar lo tomado en Seguimiento › Programación de muestreo › Marcar muestra tomada. <b>Resumen SISVEG / SPS</b> (uno por fecha de muestreo): Muestras SISVEG = variedades a muestrear, sin las que no brotaron ni las no muestreables; Análisis SISVEG / SPS = N° plagas × N° muestras, por especie y tipo de análisis; complementarios incluidos. Si ya hay correlativos o N° Muestras en la Etapa IV, se usan esos. «N° Folio» y «Correlativos SISVEG»: impresos si ya están en la Etapa IV; si no, anotarlos a mano. Correlativos no seguidos: usar la segunda línea de la fila o «Correlativos adicionales».</div>
<div class="fir"><div>Responsable del muestreo — nombre y firma</div><div>V°B° Encargado ECA</div></div>
<script>window.onload=()=>setTimeout(()=>window.print(),500)<\/script></body></html>`;
  const w = window.open('', '_blank');
  if(!w){ setS('El navegador bloqueó la ventana de impresión: permita ventanas emergentes.', 'warn'); return; }
  w.document.open(); w.document.write(html); w.document.close();
  _phCerrar();
}

