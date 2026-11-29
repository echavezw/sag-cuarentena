// ══════════════════════════════════════════════════════════════════════════
// CAPACIDAD DE CUBÍCULOS — disponibilidad hoy, liberaciones proyectadas y
// demanda comprometida (solicitudes por llegar), para decidir si cerrar la
// recepción del portal. Lee gsData (Detalle) y _matData (Material).
// ══════════════════════════════════════════════════════════════════════════
const CAP_MES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
let _capUltimo = null;

function _capEsc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function _capNorm(s){ return String(s||'').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,''); }
function _capYM(d){ return d.getFullYear()*12 + d.getMonth(); }
function _capLblM(m){ return CAP_MES[m%12] + '-' + String(Math.floor(m/12)).slice(2); }
function _capFmt(d){ return d ? String(d.getDate()).padStart(2,'0')+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+d.getFullYear() : '—'; }
// Zona de origen para compartir cubículo: países CE → "Europa (CE)"; resto, el país.
function _capZona(origen){
  const o = String(origen||'').trim();
  if(!o) return '(sin origen)';
  const n = _capNorm(o);
  if((typeof CE_PAISES!=='undefined' && CE_PAISES.some(p=>_capNorm(p)===n)) || /europa|\bce\b|comunidad europea/.test(n)) return 'Europa (CE)';
  if(/eeuu|estados unidos|usa|united states/.test(n)) return 'EEUU';
  return o;
}

// Agrupa Detalle por registro (Res., o Solicitud si no tiene Res.)
function _capRegistros(){
  const regs = {};
  (gsData||[]).forEach(r=>{
    const res = String(r['Res.']||'').trim(), sol = String(r['Solicitud']||'').trim();
    const k = res ? 'R'+res : (sol ? 'S'+sol : '');
    if(!k) return;
    (regs[k] = regs[k] || { k, res, sol, filas:[] }).filas.push(r);
  });
  return Object.values(regs).map(g=>{
    const f = c => { for(const r of g.filas){ const v=String(r[c]||'').trim(); if(v) return v; } return ''; };
    g.imp = f('Importador'); g.origen = f('Origen');
    g.ing = toSafeDate(f('Fecha de Ingreso'));
    g.lev = toSafeDate(f('Fecha aprox. Levant.'));
    g.fIng = toSafeDate(f('Fecha Ing. Asignada')) || toSafeDate(f('Fecha Ing. Solicitada'));
    g.fSolicitud = toSafeDate(f('Fecha Solicitud'));
    g.estadoRes = f('Estado Res.'); g.status = f('Status');
    // Vigencia de la resolución calculada por fechas (la más tardía de las filas); el
    // 'Estado Res.' guardado es un snapshot que queda obsoleto al vencer el plazo.
    g.vigFin = g.res ? g.filas.map(r=>(typeof _plazoVigenciaISO==='function' ? _plazoVigenciaISO(r) : '')).filter(Boolean).sort().pop() || '' : '';
    g.resVencida = g.res ? (g.vigFin ? g.vigFin < new Date().toISOString().slice(0,10) : _capNorm(g.estadoRes)==='vencida') : false;
    g.cubs = _cubiculosDeFilas(g.filas);
    // Análisis complementario pendiente (variedades sin muestrear): el registro
    // sigue ocupando el cubículo aunque esté terminado o con entrega parcial; su
    // liberación estimada pasa a ser el último muestreo complementario.
    const _cpl = g.filas.filter(r=>typeof _complFilaPendiente==='function' && _complFilaPendiente(r));
    g.complPend = _cpl.length > 0;
    if(g.complPend){
      const fc = _cpl.map(r=>toSafeDate(r['Fecha Estimada Muestreo'])).filter(Boolean).sort((a,b)=>b-a)[0];
      if(fc) g.lev = fc;
    }
    // Levantamiento ya pasado pero con muestreos aún pendientes (p. ej. análisis
    // finales de fitoplasma/entomológico): la cuarentena sigue vigente y su
    // levantamiento estimado pasa a ser el último muestreo pendiente.
    const _hoyL = new Date(); _hoyL.setHours(0,0,0,0);
    if(g.lev && g.lev < _hoyL){
      const fp = g.filas.filter(_progFilaPendiente).map(r=>toSafeDate(r['Fecha Estimada Muestreo'])).filter(Boolean).sort((a,b)=>b-a)[0];
      if(fp){ if(fp > g.lev) g.lev = fp; g.levExt = true; }
    }
    g.cerrado = (g.filas.some(r=>_condRegistroCerrado(r)) && !g.complPend) || ['rechazada','cancelada'].includes(_capNorm(g.status));
    g.filtro = g.filas.some(r=>_condEsFiltro(r));
    // Terminada/Liberada pero aún NO entregada: el material sigue físicamente en
    // el cubículo. Solo cuenta si el cierre se debe a Terminada/Liberada (no a
    // destrucción, no recibida, anulada, etc.).
    const _stN = _capNorm(g.status);
    const _sinTerm = r => _condRegistroCerrado({ ...r, 'Terminada':'', 'Liberada':'', 'Status': /^(terminada|liberada)$/.test(_capNorm(r['Status'])) ? '' : r['Status'] });
    g.liberada = g.filas.some(r=>_condCampoActivo(r['Liberada'])) || _stN==='liberada';
    g.entregada = g.filas.some(r=>_condCampoActivo(r['Entregada'])) || _stN==='entregada';
    g.term = !g.complPend && !g.entregada && !['rechazada','cancelada'].includes(_stN)
      && (g.liberada || _stN==='terminada' || g.filas.some(r=>_condCampoActivo(r['Terminada'])))
      && !g.filas.some(_sinTerm);
    // N° plantas: Detalle; si no, suma de Cantidad en Material
    let pl = parseFloat(String(f('N° Plantas')).replace(',','.'));
    if(!(pl>0)) {
      pl = (typeof _matData!=='undefined'?_matData:[]).filter(m=>{
        const mRes=String(m['Res.']||'').trim(), mSol=String(m['Solicitud']||'').trim();
        return g.res ? mRes===g.res : (!mRes && mSol===g.sol);
      }).reduce((a,m)=>a+(parseFloat(String(m['Cantidad']||'').replace(',','.'))||0),0);
    }
    g.plantas = pl>0 ? Math.round(pl) : 0;
    return g;
  });
}

function _capCalcular(){
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const m0 = _capYM(hoy);
  const H = +document.getElementById('cap-hor').value || 12;
  const umb = Math.max(0, +document.getElementById('cap-umb').value || 0);
  const perm = +document.getElementById('cap-perm').value || 12;
  const anio = +document.getElementById('cap-anio').value || 0;
  const sinRes = document.getElementById('cap-sinres').checked;
  const comp = document.getElementById('cap-comp').checked;
  const maxPl = Math.max(1, +document.getElementById('cap-maxpl').value || 80);
  const inv = _getInvernaderosActivos();
  const cap = inv.length * 10;
  // Las cuarentenas de filtro también ocupan su cubículo (no entran a la demanda por llegar).
  const regs = _capRegistros().filter(g=>!g.cerrado || g.term);

  // ── Ocupación actual: registros con ingreso y cubículo asignado ──
  const cub = {};
  regs.filter(g=>g.ing && (!anio || g.ing.getFullYear()>=anio) && g.cubs.length).forEach(g=>{
    g.cubs.forEach(c=>{
      const invN = parseInt(String(c).split('.')[0],10);
      if(!inv.includes(invN)) return;
      const x = cub[c] = cub[c] || { c, occ:[], term:[], lev:null };
      if(g.term){ x.term.push(g); return; }
      x.occ.push(g);
      if(g.lev && (!x.lev || g.lev>x.lev)) x.lev = g.lev;
      if(!g.lev) x.sinLev = true;
    });
  });
  // Terminadas por entregar: si el cubículo ya tiene una cuarentena activa que
  // ingresó después, la terminada ya salió (solo faltó marcar la entrega).
  Object.keys(cub).forEach(c=>{
    const x = cub[c];
    x.term = x.term.filter(t=>!x.occ.some(o=>o.ing && t.ing && o.ing>t.ing));
    if(!x.occ.length && !x.term.length) delete cub[c];
  });
  const lista = Object.values(cub).map(x=>{
    const soloTerm = !x.occ.length;
    const occ = [...x.occ, ...x.term];
    if(soloTerm) return { ...x, occ, soloTerm, lev:null, dias:null, venc:false, mLib:m0+1,
      aLiberar: x.term.some(t=>!t.liberada) };
    const dias = x.lev ? Math.round((x.lev-hoy)/864e5) : null;
    const levExt = x.occ.some(o=>o.levExt);
    const venc = dias!==null && dias<0 && !levExt;
    const mLib = x.sinLev || !x.lev ? Infinity : (dias<0 ? m0+1 : _capYM(x.lev));
    return { ...x, occ, soloTerm:false, dias, venc, levExt, mLib };
  }).sort((a,b)=>(b.soloTerm-a.soloTerm) || (a.lev?a.lev.getTime():9e15)-(b.lev?b.lev.getTime():9e15) || a.c.localeCompare(b.c,'es',{numeric:true}));

  // ── Demanda comprometida: sin ingreso, no cerradas, resolución no vencida ──
  const limiteViejo = new Date(hoy.getTime() - 180*864e5);
  let pend = regs.filter(g=>{
    if(g.ing || g.term || g.filtro) return false;
    if(g.resVencida) return false;
    if(!g.res && !sinRes) return false;
    const ref = g.fIng || g.fSolicitud;
    if(ref && ref < limiteViejo) return false;      // registro antiguo sin cerrar
    if(!g.fIng && !g.fSolicitud && !g.res && !g.sol) return false;
    return true;
  }).map(g=>({ ...g, atras: !!(g.fIng && g.fIng<hoy), mIn: g.fIng ? Math.max(_capYM(g.fIng), m0) : m0, zona:_capZona(g.origen) }));
  pend.sort((a,b)=>(a.fIng?a.fIng.getTime():9e15)-(b.fIng?b.fIng.getTime():9e15));

  // Compartir: agrupa por zona y mes de llegada (first-fit hasta maxPl plantas).
  // Solicitudes sin N° de plantas o que superan el máximo ocupan 1 cubículo propio.
  const grupos = [];
  pend.forEach(p=>{
    let g = null;
    if(comp && p.plantas>0 && p.plantas<=maxPl)
      g = grupos.find(x=>x.comp && x.zona===p.zona && x.mIn===p.mIn && x.pl+p.plantas<=maxPl);
    if(g){ g.items.push(p); g.pl += p.plantas; p.grupo = g.id; }
    else { const ng = { id: grupos.length+1, zona:p.zona, mIn:p.mIn, pl:p.plantas||0, comp: comp && p.plantas>0 && p.plantas<=maxPl, items:[p] }; grupos.push(ng); p.grupo = ng.id; }
  });
  grupos.forEach(g=>{ if(g.items.length>1) g.items.forEach(p=>p.compartido=g.items.length); });

  const meses = [];
  for(let k=0;k<H;k++){
    const m = m0+k;
    const occ = lista.filter(x=>x.mLib>m).length;
    const com = grupos.filter(g=>g.mIn<=m && m<g.mIn+perm).length;
    meses.push({ m, occ, com, libre: cap-occ-com });
  }
  const minM = meses.reduce((a,b)=>b.libre<a.libre?b:a, meses[0]);
  return { hoy, m0, H, umb, perm, inv, cap, lista, cub, pend, grupos, meses, minM, comp, maxPl,
    libresHoy: cap - lista.length,
    prox90: lista.filter(x=>x.dias!==null && !x.venc && x.dias<=90).length,
    venc: lista.filter(x=>x.venc).length,
    term: lista.filter(x=>x.soloTerm).length };
}

function capToggleInv(n){
  const cur = _getInvernaderosActivos();
  _setInvernaderosActivos(cur.includes(n) ? cur.filter(x=>x!==n) : [...cur,n].sort((a,b)=>a-b));
  if(window._cubMapSnapshot && typeof renderCubDisponibilidad==='function') renderCubDisponibilidad(window._cubMapSnapshot);
  capRender();
}

function capRender(){
  const el = document.getElementById('cap-kpis');
  if(!el) return;
  if(!(gsData||[]).length){ document.getElementById('cap-verdict').innerHTML='<div class="cap-note">Cargue los datos del Sheet (Panel / Búsqueda) para calcular la capacidad.</div>'; return; }
  const inv = _getInvernaderosActivos();
  document.getElementById('cap-inv').innerHTML = [1,2,3,4,5,6,7].map(i=>`<span class="cap-chip ${inv.includes(i)?'on':''}" onclick="capToggleInv(${i})">${i}</span>`).join('');
  const d = _capCalcular(); _capUltimo = d;
  const { cap, umb, minM, lista, pend, grupos, meses } = d;
  const cabenMas = Math.max(0, minM.libre - umb);

  // Veredicto
  let v;
  if(!cap) v = { c:'g600', bg:'g100', ic:'?', t:'Sin invernaderos activos', d:'Active al menos un invernadero.' };
  else if(minM.libre < umb) v = { c:'err', bg:'err-bg', ic:'✕', t:'Capacidad insuficiente — evaluar cerrar recepción',
    d:`En <b>${_capLblM(minM.m)}</b> quedarían <b>${minM.libre}</b> cubículo(s) libre(s), bajo el mínimo de ${umb}.` };
  else if(minM.libre < umb*2) v = { c:'warn', bg:'warn-bg', ic:'!', t:'Capacidad ajustada — monitorear',
    d:`Hoy hay <b>${d.libresHoy}</b> libres. Con lo comprometido, el mínimo proyectado es <b>${minM.libre}</b> en <b>${_capLblM(minM.m)}</b>: caben ~<b>${cabenMas}</b> solicitud(es) más sin bajar del mínimo de ${umb}.` };
  else v = { c:'ok', bg:'ok-bg', ic:'✓', t:'Hay espacio disponible — mantener recepción abierta',
    d:`Hoy hay <b>${d.libresHoy}</b> libres. Con lo comprometido, el mínimo proyectado es <b>${minM.libre}</b> en <b>${_capLblM(minM.m)}</b>: caben ~<b>${cabenMas}</b> solicitud(es) más sin bajar del mínimo de ${umb}.` };
  document.getElementById('cap-verdict').innerHTML = `<div class="cap-verdict" style="background:var(--${v.bg});border-color:var(--${v.c})">
    <div class="ic" style="background:var(--${v.c})">${v.ic}</div>
    <div><div class="t" style="color:var(--${v.c})">${v.t}</div><div class="d">${v.d}</div></div>
    <div class="act"><span class="cap-rec" id="cap-recepcion">Recepción: …</span>
      <button class="btn btn-gh btn-sm" onclick="capSetRecepcion(true)">✓ Abrir</button>
      <button class="btn btn-gh btn-sm" onclick="capSetRecepcion(false)" style="border-color:var(--err);color:var(--err)">✕ Cerrar recepción</button></div></div>`;
  _capPintarRecepcion();

  const ahorro = pend.length - grupos.length;
  const K = (l,val,s,col)=>`<div class="cap-kpi" style="border-top:4px solid ${col}"><div class="l">${l}</div><div class="v" style="color:${col}">${val}</div><div class="s">${s}</div></div>`;
  document.getElementById('cap-kpis').innerHTML =
    K('Libres hoy', d.libresHoy, 'sin cuarentena activa', '#005691') +
    K('Por llegar', pend.length, `${grupos.length} cubículo(s) comprometido(s)${ahorro>0?` · ${ahorro} compartido(s)`:''}`, '#C2416B') +
    K('Mínimo proyectado', minM.libre, `libres en ${_capLblM(minM.m)}${minM.libre<umb?' · bajo el umbral':''}`, minM.libre<umb?'#ef3f44':'#005691') +
    K('Se liberan ≤ 90 días', d.prox90, 'con levantamiento estimado', '#1E3A5F') +
    K('Levantamiento vencido', d.venc, d.venc ? 'revisar entrega' : 'sin pendientes', d.venc ? '#ef3f44' : '#64748B') +
    K('Capacidad', cap, `${d.inv.length} invernadero(s) activo(s) × 10`, '#005691');
  // Anillo de ocupación: ocupados / por liberar ≤ 90 d / vencidos / libres
  try {
    const nT = d.term || 0, nV = lista.filter(x=>x.venc).length, nP = lista.filter(x=>!x.soloTerm && !x.venc && x.dias!==null && x.dias<=90).length;
    const nO = lista.length - nV - nP - nT, nL = Math.max(0, d.libresHoy);
    const tot = Math.max(1, nO + nP + nV + nT + nL), R = 54, C = 2*Math.PI*R;
    let off = 0, arcs = '';
    [[nO,'#2B4C7E'],[nP,'#7C93B5'],[nV,'#ef3f44'],[nT,'#2E9E6B'],[nL,'#CFE2F5']].forEach(([v,col])=>{ if(!v) return; const L = C*v/tot;
      arcs += `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${col}" stroke-width="18" stroke-dasharray="${L.toFixed(2)} ${(C-L).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 70 70)"/>`; off += L; });
    const it = (col,t,v)=>`<span><i style="background:${col}"></i>${t} <b>${v}</b></span>`;
    document.getElementById('cap-anillo').innerHTML = `<svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label="${lista.length} de ${cap} ocupados"><circle cx="70" cy="70" r="${R}" fill="none" stroke="#EDF1F5" stroke-width="18"/>${arcs}<text x="70" y="68" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="26" font-weight="600" fill="#0F172A">${lista.length}</text><text x="70" y="87" text-anchor="middle" font-size="11" fill="#64748B">de ${cap} ocupados</text></svg>
      <div class="cap-anillo-l">${it('#2B4C7E','Ocupados',nO)}${it('#7C93B5','Por liberar ≤ 90 d',nP)}${it('#ef3f44','Levant. vencido',nV)}${nT?it('#2E9E6B','Terminadas por entregar',nT):''}${it('#CFE2F5','Libres',nL)}</div>`;
  } catch(e) { console.warn('Anillo capacidad', e); }

  // Gráfico (SVG)
  const W=480, Hh=330, pl=30, pb=26, pt=10, bw=(W-pl-8)/meses.length;
  const top = Math.max(cap, 10), y = val => pt+(Hh-pt-pb)*(1-Math.max(0,val)/top);
  let s = `<svg viewBox="0 0 ${W} ${Hh}" width="100%" role="img" aria-label="Proyección mensual de cubículos">`;
  for(let t=0;t<=top;t+=10) s += `<line x1="${pl}" x2="${W}" y1="${y(t)}" y2="${y(t)}" stroke="#e5e7eb"/><text x="${pl-5}" y="${y(t)+3}" font-size="9" text-anchor="end" fill="#94a3b8">${t}</text>`;
  meses.forEach((m,i)=>{
    const x = pl+4+i*bw, w = Math.max(4, bw-6); let base = top;
    const seg = (val,col)=>{ if(val<=0) return ''; const r=`<rect x="${x}" y="${y(base)}" width="${w}" height="${y(base-val)-y(base)}" fill="${col}" rx="1.5"></rect>`; base-=val; return r; };
    s += `<g><title>${_capLblM(m.m)} — ocupados ${m.occ} · comprometidos ${m.com} · libres ${m.libre}</title>`;
    base = top; s += seg(top-cap,'#f1f5f9'); s += seg(m.occ,'#2B4C7E'); s += seg(m.com,'#F4A3AD'); s += seg(Math.max(0,m.libre),'#CFE2F5');
    s += `<text x="${x+w/2}" y="${m.libre>3 ? y(m.libre)+13 : y(Math.max(0,m.libre))-3}" font-size="10" font-weight="700" text-anchor="middle" fill="${m.libre<umb?'#ef3f44':'#005691'}">${m.libre}</text>`;
    s += `<text x="${x+w/2}" y="${Hh-8}" font-size="9.5" text-anchor="middle" fill="#475569">${_capLblM(m.m)}</text></g>`;
  });
  s += `<line x1="${pl}" x2="${W}" y1="${y(umb)}" y2="${y(umb)}" stroke="#005691" stroke-width="1.5" stroke-dasharray="5 3"/><text x="${W-2}" y="${y(umb)-4}" font-size="9" text-anchor="end" fill="#005691" font-weight="600">mínimo ${umb} libres</text></svg>`;
  document.getElementById('cap-chart').innerHTML = s;

  // Mapa: orden físico, impares arriba y pares abajo con el pasillo al medio
  const _lx = {}; (d.lista||[]).forEach(l=>{ _lx[l.c] = l; });
  const _tile = (n,i)=>{
    const c = n+'.'+i, x = _lx[c] || d.cub[c];
    const cl = !x ? 'libre' : x.soloTerm ? 'term' : x.venc ? 'venc' : (x.dias!=null && x.dias<=90 ? 'pronto' : 'ocup');
    const _ext = x && x.levExt ? '\nLevantamiento extendido: quedan muestreos pendientes' : '';
    const _tEst = o => o.term ? (o.liberada ? ' · TERMINADA — liberada, por entregar' : ' · TERMINADA — por liberar y entregar') : '';
    const tt = !x ? 'Libre' : x.occ.map(o=>(o.res?'Res. '+o.res:'Sol. '+o.sol)+' · '+o.imp+(o.complPend?' · análisis complementario pendiente':'')+(o.filtro?' · cuarentena de filtro':'')+_tEst(o)).join('\n') + (x.soloTerm ? '' : '\n' + ((x.occ||[]).some(o=>o.complPend) ? 'Muestreo complementario est.: ' : 'Levant. est.: ') + _capFmt(x.lev)) + _ext;
    const sub = cl==='libre' ? 'libre' : cl==='term' ? (x.aLiberar ? '✓ a liberar' : '✓ a entregar') : cl==='venc' ? 'vencido' : cl==='pronto' ? (x.dias<0 ? 'muestreo atrasado' : 'en ' + x.dias + ' d') : (x.lev ? CAP_MES[x.lev.getMonth()] + '-' + String(x.lev.getFullYear()).slice(2) : 'sin fecha');
    let res = '';
    if (x && x.occ && x.occ.length) { const o = x.occ[0]; res = o.res ? 'Res. '+o.res : 'Sol. '+o.sol; }
    let barra = '';
    if (x && x.lev && (cl==='ocup' || cl==='pronto')) {
      const ing = (x.occ||[]).map(o=>o.ing).filter(Boolean).sort((a,b)=>a-b)[0];
      if (ing && x.lev > ing) { const pct = Math.max(3, Math.min(100, Math.round((Date.now()-ing)/(x.lev-ing)*100))); barra = `<span class="bar" style="width:${pct}%"></span>`; }
    }
    const k = x && x.occ && x.occ[0] && x.occ[0].k;
    const mas = x && x.occ && x.occ.length>1 ? `<i class="mas">+${x.occ.length-1}</i>` : '';
    return `<div class="cap-cub ${cl}${k?' lnk':''}" title="${_capEsc(c+'\n'+tt)}"${k?` onclick="capAbrir('${_capEsc(k)}')"`:''}><b>${c}</b>${mas}${res?`<em>${_capEsc(res)}</em>`:''}<small>${_capEsc(sub)}</small>${barra}</div>`;
  };
  const _activos = [1,2,3,4,5,6,7].filter(n=>d.inv.includes(n)), _inact = [1,2,3,4,5,6,7].filter(n=>!d.inv.includes(n));
  // Disposición física (U): brazo izquierdo 7→6→5, brazo derecho 1→2→3, fondo 4.
  const _invCard = n=>{
    const nOcc = Array.from({length:10},(_,i)=>_lx[n+'.'+(i+1)]||d.cub[n+'.'+(i+1)]).filter(Boolean).length;
    return `<div class="cap-invc"><div class="cap-invh"><b>Invernadero ${n}</b><span>${nOcc}/10</span></div>
      <div class="cap-fila"><span class="cap-lado">IMP</span>${[1,3,5,7,9].map(i=>_tile(n,i)).join('')}</div>
      <div class="cap-fila"><span></span><div class="cap-pasillo">PASILLO</div></div>
      <div class="cap-fila"><span class="cap-lado">PAR</span>${[2,4,6,8,10].map(i=>_tile(n,i)).join('')}</div></div>`;
  };
  const _izq = [7,6,5].filter(n=>_activos.includes(n)), _der = [1,2,3].filter(n=>_activos.includes(n)), _fondo = [4].filter(n=>_activos.includes(n));
  document.getElementById('cap-map').innerHTML = `<div class="cap-plano"><div class="cap-col">${_izq.map(_invCard).join('')}</div><div class="cap-col">${_der.map(_invCard).join('')}</div>`
    + (_fondo.length ? `<div class="cap-fondo">${_fondo.map(_invCard).join('')}</div>` : '') + `</div>`;
  const _ia = document.getElementById('cap-inact');
  if (_ia) _ia.innerHTML = _inact.length ? 'Inactivos: ' + _inact.map(n=>`<a href="#" onclick="capToggleInv(${n});return false" title="Activar invernadero ${n}">Inv. ${n}</a>`).join(' · ') : '';

  // Tablas — el contenido se arma en _capTablaLib/_capTablaPend para que
  // Inicio pueda mostrar exactamente las mismas, sin duplicar el markup.
  document.getElementById('cap-t-lib').innerHTML = _capTablaLib(lista);
  document.getElementById('cap-t-pend').innerHTML = _capTablaPend(pend);
}

// Filas de «Próximas liberaciones». Recibe d.lista de _capCalcular().
function _capTablaLib(lista){
  lista = lista || [];
  return '<tr><th>Cub.</th><th>Res.</th><th>Importador</th><th>Levant. est.</th><th>Plazo</th></tr>' +
    (lista.map(x=>`<tr class="lnk" onclick="capAbrir('${_capEsc(x.occ[0].k)}')"><td class="m"><b>${_capEsc(x.c)}</b></td>
      <td class="m">${_capEsc(x.occ.map(o=>o.res||('Sol. '+o.sol)).join(', '))}</td><td>${_capEsc(x.occ[0].imp)}</td><td class="m">${_capFmt(x.lev)}</td>
      <td>${x.soloTerm?`<span class="cap-bdg cap-b-ok" title="Cuarentena terminada; el material sigue en el cubículo">Terminada · ${x.aLiberar?'a liberar':'a entregar'}</span>`:x.dias===null?'<span class="cap-bdg cap-b-g">sin fecha</span>':x.venc?`<span class="cap-bdg cap-b-e">Vencido ${-x.dias} d</span>`:x.dias<0?`<span class="cap-bdg cap-b-w" title="Levantamiento extendido: quedan muestreos pendientes">Muestreo atrasado</span>`:`<span class="cap-bdg ${x.dias<=90?'cap-b-w':'cap-b-g'}">${x.dias} d${x.levExt?' · ext.':''}</span>`}</td></tr>`).join('') ||
      '<tr><td colspan="5" class="cap-note">Sin cubículos ocupados.</td></tr>');
}

// Estado visible de una solicitud por llegar: la vigencia se calcula por fechas.
function _capEstadoPend(p){
  if(p.resVencida) return 'Vencida';
  const st = String(p.status||'').trim();
  if(st && !/^(vigente|vencida)$/i.test(st)) return st;
  const er = String(p.estadoRes||'').trim();
  if(p.res && p.vigFin) return 'Vigente';
  return st || er || (p.res ? 'Vigente' : 'Sin Res.');
}

// Filas de «Solicitudes por llegar». Recibe d.pend de _capCalcular().
function _capTablaPend(pend){
  pend = pend || [];
  return '<tr><th>Sol.</th><th>Res.</th><th>Importador</th><th>Origen</th><th>Plantas</th><th>Estado</th><th>Ingreso</th></tr>' +
    (pend.map(p=>{
      const est = _capEstadoPend(p);
      const b = /vigente/i.test(est) ? 'cap-b-ok' : /firma/i.test(est) ? 'cap-b-i' : 'cap-b-w';
      return `<tr class="lnk" onclick="capAbrir('${_capEsc(p.k)}')"><td class="m"><b>${_capEsc(p.sol)}</b></td><td class="m">${_capEsc(p.res||'—')}</td><td>${_capEsc(p.imp)}</td>
        <td>${_capEsc(p.zona)}${p.compartido?` <span class="cap-bdg cap-b-i" title="Comparte cubículo con ${p.compartido-1} solicitud(es) del mismo origen">comparte</span>`:''}</td>
        <td class="m">${p.plantas||'—'}</td><td><span class="cap-bdg ${b}">${_capEsc(est)}</span></td>
        <td class="m">${_capFmt(p.fIng)}${p.atras?' <span class="cap-bdg cap-b-e" title="La fecha de ingreso ya pasó y no registra Fecha de Ingreso">sin ingreso</span>':''}</td></tr>`;
    }).join('') || '<tr><td colspan="7" class="cap-note">Sin solicitudes por llegar.</td></tr>');
}

function capAbrir(k){
  const res = k.charAt(0)==='R' ? k.slice(1) : '', sol = k.charAt(0)==='S' ? k.slice(1) : '';
  const rows = (gsData||[]).filter(r=> res ? String(r['Res.']||'').trim()===res
    : (String(r['Solicitud']||'').trim()===sol && !String(r['Res.']||'').trim()));
  if(!rows.length) return;
  // Resumen de solo lectura (el mismo de Inicio); «Abrir expediente» lleva a la etapa.
  if(typeof _rzAbrirFilas === 'function'){ const k0 = getRowsForKey(_ihClaveDe(res, sol)); _rzAbrirFilas(k0.length ? k0 : rows); return; }
  cargarFilaMulti(rows).then(()=>setTimeout(()=>goStage(res?3:1),120)).catch(()=>goStage(res?3:1));
}

// Estado de recepción del portal (mismo endpoint que Configuración)
let _capRecepcionAbierta = null;
function _capPintarRecepcion(){
  const b = document.getElementById('cap-recepcion'); if(!b) return;
  if(_capRecepcionAbierta===null){ b.textContent='Recepción: …'; b.style.background='var(--g100)'; b.style.color='var(--g600)'; return; }
  b.textContent = 'Recepción: ' + (_capRecepcionAbierta ? 'ABIERTA' : 'CERRADA');
  b.style.background = _capRecepcionAbierta ? 'var(--ok-bg)' : 'var(--err-bg)';
  b.style.color = _capRecepcionAbierta ? 'var(--ok)' : 'var(--err)';
}
async function capCargarRecepcion(){
  try {
    const resp = await fetch(_PORTAL_ENDPOINT, { method:'POST', body: JSON.stringify({ action:'getRecepcion', adminToken:_ADMIN_TOKEN }) });
    const data = await resp.json();
    if(data.ok){ _capRecepcionAbierta = !!data.abierta; _capPintarRecepcion(); if(typeof renderRecepcionBadge==='function') renderRecepcionBadge(data.abierta); }
  } catch(e){ /* silencioso */ }
}
function capSetRecepcion(abierta){
  showModal(abierta ? 'Abrir recepción' : 'Cerrar recepción',
    abierta ? 'El portal volverá a aceptar nuevas solicitudes. ¿Continuar?'
            : 'El portal dejará de aceptar nuevas solicitudes y el importador verá un aviso de que no hay espacios disponibles. ¿Continuar?',
    async ()=>{ closeModal(); await setRecepcionSolicitudes(abierta); await capCargarRecepcion();
      setS(abierta ? 'Recepción de solicitudes abierta.' : 'Recepción de solicitudes cerrada.', 'ok'); },
    abierta ? 'Abrir' : 'Cerrar recepción', 'btn-nv');
}

function capExportarExcel(){
  if(typeof XLSX==='undefined'){ setS('Librería Excel no disponible.','warn'); return; }
  const d = _capUltimo || (capRender(), _capUltimo); if(!d) return;
  const iso = x => x ? x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0') : '';
  const wb = XLSX.utils.book_new();
  const add = (aoa, nom, anchos) => { const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = anchos.map(w=>({wch:w})); XLSX.utils.book_append_sheet(wb, ws, nom); };
  add([
    ['Capacidad de cubículos ECA — ' + _capFmt(d.hoy)], [],
    ['Invernaderos activos', d.inv.join(', ')], ['Capacidad', d.cap], ['Ocupados hoy', d.lista.length], ['Libres hoy', d.libresHoy],
    ['Solicitudes por llegar', d.pend.length], ['Cubículos comprometidos', d.grupos.length],
    ['Mínimo libres (umbral)', d.umb], ['Mínimo proyectado', d.minM.libre + ' en ' + _capLblM(d.minM.m)],
    ['Permanencia mínima (meses)', d.perm], ['Compartir cubículo', d.comp ? 'Sí (≤ '+d.maxPl+' plantas, mismo origen)' : 'No'], [],
    ['Mes','Ocupados (actuales)','Comprometidos (por llegar)','Libres'],
    ...d.meses.map(m=>[_capLblM(m.m), m.occ, m.com, m.libre])
  ], 'Resumen', [28,22,26,10]);
  add([['Cubículo','Res./Sol.','Importador','Fecha aprox. Levant.','Días','Estado'],
    ...d.lista.map(x=>[x.c, x.occ.map(o=>o.res||('Sol. '+o.sol)).join(', '), x.occ.map(o=>o.imp).join(' / '), iso(x.lev), x.dias, x.soloTerm?(x.aLiberar?'Terminada · a liberar':'Terminada · a entregar'):x.dias===null?'Sin fecha':x.venc?'Vencido':x.dias<=90?'≤ 90 días':''])
  ], 'Liberaciones', [10,16,40,18,8,12]);
  add([['Solicitud','Res.','Importador','Origen','Plantas','Estado','Fecha ingreso','Sin ingreso (fecha pasada)','Grupo cubículo'],
    ...d.pend.map(p=>[p.sol, p.res, p.imp, p.zona, p.plantas||'', _capEstadoPend(p), iso(p.fIng), p.atras?'Sí':'', p.grupo])
  ], 'Por llegar', [10,10,40,16,9,26,14,14,12]);
  XLSX.writeFile(wb, 'Capacidad cubiculos ECA ' + iso(d.hoy) + '.xlsx');
}

