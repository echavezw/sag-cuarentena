// ══════════════════════════════════════════════════════════════════════
//  PESTICIDAS (09-11-2026)
//  · Selector de plaga por niveles: tipo › grupo › especie (Bitácora y módulo).
//  · Lista desplegable propia para productos (reemplaza <datalist>, que después
//    de elegir solo mostraba el producto escrito): la flecha muestra siempre
//    todos y escribir filtra.
//  · Módulo Consultar › Pesticidas: Buscar · Programa de rotación · Calendario ECA.
//  Datos de productos y plagas: window.PLAG (js/77, se carga a pedido desde js/76).
//  Calendario: hoja ProgramaAplicaciones (se crea al primer uso). Al marcar una
//  aplicación como realizada se agrega una fila «Pesticida» a la Bitácora de cada
//  cuarentena afectada.
// ══════════════════════════════════════════════════════════════════════

const _PT_TIPOS = [['Ácaros',['Ácaro']],['Insectos',['Insecto']],['Hongos',['Hongo','Oomycete']],['Bacterias',['Bacteria']],['Nematodos',['Nematodo']]];
// Colores de grupo del buscador APPS; dos se oscurecen para que el texto blanco tenga contraste.
const _PT_COL_FIX = {'4':'#a35a0f','23':'#8a6409'};
const _PT_SVG_X = '<svg class="ic" aria-hidden="true"><use href="#i-x"/></svg>';
const _PT_SVG_CHK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
const _PT_SVG_DOWN = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

function _ptE(v){ return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function _ptN(s){ return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\s+/g,' ').trim(); }
function _ptIso(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function _ptDMY(d){ return d ? String(d.getDate()).padStart(2,'0')+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+d.getFullYear() : ''; }
function _ptFecha(v){ if(!v) return null; if(v instanceof Date) return v; const d = (typeof toSafeDate==='function') ? toSafeDate(v) : new Date(v); if(!d || isNaN(d)) return null; d.setHours(0,0,0,0); return d; }
function _ptFechaTxt(v){ const d = _ptFecha(v); return d ? _ptDMY(d) : (v || '—'); }
function _ptHoy(){ const d = new Date(); d.setHours(0,0,0,0); return d; }
function _ptAdd(d, n){ const r = new Date(d); r.setDate(r.getDate()+n); return r; }
const _PT_DIAS = ['dom','lun','mar','mié','jue','vie','sáb'];
function _ptGNom(n){ const m = String(n||'').match(/^(.*?)\s*\((.*)\)\s*$/); return m ? [m[1], m[2]] : [String(n||''), '']; }

// ── Nombre científico de los grupos de plagas ──
// Agentes sin especie científica en la base (complejos): se completan aquí.
const _PT_CIENT_EXTRA = { acida:'Acetobacter spp., Gluconobacter spp. y levaduras' };
// Una especie para el cultivo → su nombre (Pudrición gris → Botrytis cinerea); varias → la familia
// si el grupo la trae (Arañitas → Tetranychidae) o, si no, los géneros.
function ptGrupoCient(PL, k, cults){
  if (!PL.G[k]) return '';
  if (_PT_CIENT_EXTRA[k]) return _PT_CIENT_EXTRA[k];
  cults = (cults||[]).filter(Boolean);
  let sp = PL.ESP.filter(e=>e.g===k && (!cults.length || cults.some(c=>e.cu.includes(c)))).map(e=>e.s);
  if (!sp.length) sp = PL.ESP.filter(e=>e.g===k).map(e=>e.s);
  sp = [...new Set(sp)].filter(x=>/^[A-Z][a-z]+ /.test(x));
  const fam = _ptGNom(PL.G[k].n)[1];
  if (sp.length === 1) return sp[0];
  if (fam) return fam;
  if (!sp.length) return '';
  const gen = [...new Set(sp.map(x=>x.split(' ')[0] + ' spp.'))];
  return gen.length <= 3 ? gen.join(', ') : gen.slice(0,3).join(', ') + '…';
}
function ptGrupoEtq(PL, k, cults){ if (!PL.G[k]) return ''; const nom = _ptGNom(PL.G[k].n)[0], c = ptGrupoCient(PL, k, cults); return c ? nom + ' — ' + c : nom; }
function ptGrupoEtqHtml(PL, k, cults){ if (!PL.G[k]) return ''; const nom = _ptGNom(PL.G[k].n)[0], c = ptGrupoCient(PL, k, cults); return _ptE(nom) + (c ? ' <i class="pt-cient">' + _ptE(c) + '</i>' : ''); }
function ptGrupoKeyDeNombre(PL, n){ const t = _ptN(n); if (!t) return ''; return Object.keys(PL.G).find(k=>_ptN(PL.G[k].n) === t || _ptN(_ptGNom(PL.G[k].n)[0]) === t) || ''; }
// Plaga guardada (grupo o «Común — Científico») → texto con nombre científico.
function ptPlagaEtq(PL, txt){
  if (!txt || !PL) return txt || '';
  const k = ptGrupoKeyDeNombre(PL, txt); if (k) return ptGrupoEtq(PL, k);
  const e = typeof recBuscarPlaga === 'function' ? recBuscarPlaga(PL, txt) : null;
  return e && !e.grupo ? e.c + ' — ' + e.s : txt;
}

// ── Etiquetas de grupo IRAC/FRAC ──
function ptColor(g){
  const m = String(g).match(/^\d+/);
  if (m && _PT_COL_FIX[m[0]]) return _PT_COL_FIX[m[0]];
  return window.PLAG ? window.PLAG.colorFor(String(g)) : '#5a6b7a';
}
function pestBadges(p){
  return (p && p.g || []).map(g=>`<span class="pt-gb" style="background:${ptColor(g)}">${_ptE(p.sys)} ${_ptE(g)}</span>`).join(' ');
}
function ptBadgeTxt(txt){   // «IRAC 20B», «FRAC 9+12» → etiquetas
  const m = String(txt||'').trim().match(/^(IRAC|FRAC|HRAC)\s+(.+)$/i);
  if (!m) return _ptE(txt);
  return pestBadges({ sys:m[1].toUpperCase(), g:m[2].split('+').map(s=>s.trim()).filter(Boolean) });
}
function _ptEstadoProd(PL, p){ return !p.reg ? 'sinreg' : PL.vencido(p.reg) ? 'venc' : p.inv==='no' ? 'noinv' : 'ok'; }
function _ptPills(PL, p){
  const e = _ptEstadoProd(PL, p);
  return (p.eca ? '<span class="pt-pill pt-eca">En ECA</span>' : '') +
    (e==='noinv' ? '<span class="pt-pill pt-warn">No en invernadero</span>' :
     e==='venc'  ? '<span class="pt-pill pt-err">Autorización vencida</span>' :
     e==='sinreg'? '<span class="pt-pill pt-warn">Sin registro SAG</span>' : '');
}

// ── Árbol de plagas para uno o más cultivos: tipo › grupo › especies ──
function ptArbol(PL, cults){
  cults = (cults||[]).filter(Boolean);
  const ok = arr => !cults.length || cults.some(c=>(arr||[]).includes(c));
  const out = _PT_TIPOS.map(([label, ts])=>({ label, ts, gr:{} }));
  const idx = t => out.findIndex(o=>o.ts.includes(t));
  PL.ESP.forEach(e=>{
    if (!ok(e.cu)) return;
    const i = idx(PL.tipoDe(e)); if (i < 0) return;
    const g = out[i].gr[e.g] = out[i].gr[e.g] || { k:e.g, n:PL.G[e.g].n, sp:[] };
    g.sp.push(e);
  });
  // Grupos con productos para el cultivo aunque la base no liste especies (p. ej. eriófidos en cerezo).
  Object.entries(PL.G).forEach(([k, g])=>{
    const i = g.t ? idx(g.t) : -1;
    if (i < 0 || out[i].gr[k]) return;
    if (PL.P.some(p=>p.t[k] && ok(p.c))) out[i].gr[k] = { k, n:g.n, sp:[] };
  });
  out.forEach(o=>{
    o.grupos = Object.values(o.gr).sort((a,b)=>a.n.localeCompare(b.n,'es'));
    o.grupos.forEach(g=>g.sp.sort((a,b)=>a.c.localeCompare(b.c,'es')));
    o.n = o.grupos.reduce((s,g)=>s+(g.sp.length||1), 0);
    delete o.gr;
  });
  return out;
}
function _ptTipoIdx(t){ return _PT_TIPOS.findIndex(([,ts])=>ts.includes(t)); }
function ptValorEsp(e){ return e.c + ' — ' + e.s; }
// Texto guardado → {tipo, grupo, esp}
function ptParseValor(PL, txt){
  const t = String(txt||'').trim(); if (!t) return null;
  const e = (typeof recBuscarPlaga==='function') ? recBuscarPlaga(PL, t) : null;
  if (e && !e.grupo) return { tipo:_ptTipoIdx(PL.tipoDe(e)), grupo:e.g, esp:e };
  const gk = e && e.grupo ? e.g : Object.keys(PL.G).find(k=>_ptN(PL.G[k].n)===_ptN(t) || _ptN(_ptGNom(PL.G[k].n)[0])===_ptN(t));
  if (gk) return { tipo:_ptTipoIdx(PL.G[gk].t), grupo:gk, esp:null };
  return null;
}

// ── Selector de plaga por niveles ──
// o = {cults:[cultivo…], hosts:[{esp, cult}], valor, onChange(v), aviso}
const _ptSelS = {};
function ptSelMontar(id, contId, o){
  const PL = window.PLAG; if (!PL) return;
  const s = _ptSelS[id] = Object.assign({ cont:contId, tipo:null, grupo:null, esp:null, val:'' }, o||{});
  const p = ptParseValor(PL, s.valor);
  if (p && p.tipo >= 0){ s.tipo = p.tipo; s.grupo = p.grupo; s.esp = p.esp; s.val = p.esp ? ptValorEsp(p.esp) : PL.G[p.grupo].n; }
  ptSelRender(id);
}
function ptSelRender(id){
  const s = _ptSelS[id], PL = window.PLAG, c = document.getElementById(s && s.cont);
  if (!c || !PL) return;
  const arbol = s.arbol = ptArbol(PL, s.cults);
  if (s.val && !s.abierto){
    const T0 = s.tipo != null ? arbol[s.tipo] : null;
    c.innerHTML = `<div class="pt-ruta pt-ruta-sel"><span>${_ptE(T0 ? T0.label : '')}</span><span>›</span>` +
      (s.esp ? `<b>${_ptE(s.esp.c)}</b><i>${_ptE(s.esp.s)}</i>` : `<b>${ptGrupoEtqHtml(PL, s.grupo, s.cults)}</b><span>(sin identificar a especie)</span>`) +
      `<button type="button" class="pt-lnk" onclick="ptSelAbrir(${jsq(id)})">Cambiar</button></div>`;
    return;
  }
  let h = s.aviso ? `<div class="pt-nota">${_ptE(s.aviso)}</div>` : '';
  h += `<div class="pt-step"><i>1</i>Tipo de plaga</div><div class="pt-chips">` +
    arbol.map((t,i)=>`<button type="button" class="pt-chip${s.tipo===i?' sel':''}"${t.grupos.length?'':' disabled'} onclick="ptSelTipo(${jsq(id)},${i})">${_ptE(t.label)}<small>${t.n}</small></button>`).join('') + '</div>';
  const T = s.tipo != null ? arbol[s.tipo] : null;
  if (T){
    const G = T.grupos.find(g=>g.k===s.grupo);
    h += '<div class="pt-niv">';
    h += `<div><div class="pt-step"><i>2</i>Grupo</div><div class="pt-lista">` + T.grupos.map((g,i)=>{
      const nom = _ptGNom(g.n)[0];
      return `<button type="button" class="pt-op${g.k===s.grupo?' sel':''}" onclick="ptSelGrupo(${jsq(id)},${i})"><span class="pt-sp"><b>${_ptE(nom)}</b><br><i class="pt-cient">${_ptE(ptGrupoCient(PL, g.k, s.cults))}</i></span><small>${g.sp.length > 1 ? g.sp.length+' spp.' : ''}</small></button>`;
    }).join('') + '</div></div>';
    if (G){
      h += `<div><div class="pt-step"><i>3</i>Especie</div><div class="pt-lista">`;
      G.sp.forEach((e,i)=>{
        const tags = (s.hosts||[]).length > 1 ? [...new Set(s.hosts.filter(x=>e.cu.includes(x.cult)).map(x=>PL.CNAME[x.cult]||x.cult))] : [];
        const q = e.q==='A' ? '<span class="pt-pill pt-err">Cuarentenaria</span>' : e.q==='R' ? '<span class="pt-pill pt-warn">Reglamentada</span>' : e.q==='O' ? '<span class="pt-pill pt-warn">Control oficial</span>' : '';
        h += `<button type="button" class="pt-op${s.esp===e?' sel':''}" onclick="ptSelEsp(${jsq(id)},${i})"><span class="pt-rad" aria-hidden="true"></span><span class="pt-sp"><i>${_ptE(e.s)}</i><br><small>${_ptE(e.c)}</small></span>${q}${tags.map(t=>`<span class="pt-host">${_ptE(t)}</span>`).join('')}</button>`;
      });
      h += `<button type="button" class="pt-op${!s.esp && s.val?' sel':''}" onclick="ptSelEsp(${jsq(id)},-1)"><span class="pt-rad" aria-hidden="true"></span><span class="pt-sp">Sin identificar a especie<br><small>Se registra como «${_ptE(G.n)}»</small></span></button>`;
      h += '</div></div>';
    }
    h += '</div>';
  }
  if (s.val) h += `<div class="pt-ruta"><button type="button" class="pt-lnk" onclick="ptSelLimpiar(${jsq(id)})">Quitar plaga</button></div>`;
  c.innerHTML = h;
}
function _ptSelSet(id, val){ const s = _ptSelS[id]; s.val = val; ptSelRender(id); if (s.onChange) s.onChange(val); }
function ptSelAbrir(id){ _ptSelS[id].abierto = true; ptSelRender(id); }
function ptSelTipo(id, i){ const s = _ptSelS[id]; s.abierto = true; s.tipo = i; s.grupo = null; s.esp = null; _ptSelSet(id, ''); }
function ptSelGrupo(id, i){
  const s = _ptSelS[id], G = s.arbol[s.tipo].grupos[i]; if (!G) return;
  s.grupo = G.k;
  if (G.sp.length === 1){ s.esp = G.sp[0]; s.abierto = false; _ptSelSet(id, ptValorEsp(G.sp[0])); return; }
  s.esp = null; s.abierto = true; _ptSelSet(id, G.n);
}
function ptSelEsp(id, i){
  const s = _ptSelS[id], G = s.arbol[s.tipo].grupos.find(g=>g.k===s.grupo); if (!G) return;
  s.esp = i >= 0 ? G.sp[i] : null; s.abierto = false;
  _ptSelSet(id, s.esp ? ptValorEsp(s.esp) : G.n);
}
function ptSelLimpiar(id){ const s = _ptSelS[id]; s.abierto = true; s.grupo = null; s.esp = null; _ptSelSet(id, ''); }
function ptSelGrupoKey(id){ const s = _ptSelS[id]; return s && s.val ? s.grupo : null; }

// ── Lista desplegable con búsqueda (combobox) ──
// o = {items:()=>[{label, sub, grp, right, ...}], onPick(it|null), header:()=>html}
const _ptCbx = {};
function ptCombo(inputId, o){
  const inp = document.getElementById(inputId); if (!inp) return;
  if (_ptCbx[inputId] && _ptCbx[inputId].inp === inp){ _ptCbx[inputId].o = o; return; }
  inp.removeAttribute('list'); inp.setAttribute('autocomplete','off');
  inp.setAttribute('role','combobox'); inp.setAttribute('aria-expanded','false');
  const wrap = document.createElement('div'); wrap.className = 'pt-cbx';
  inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
  const bx = document.createElement('button'); bx.type = 'button'; bx.className = 'pt-cbx-b'; bx.setAttribute('aria-label','Limpiar'); bx.innerHTML = _PT_SVG_X;
  const ba = document.createElement('button'); ba.type = 'button'; ba.className = 'pt-cbx-b pt-cbx-a'; ba.setAttribute('aria-label','Ver la lista completa'); ba.innerHTML = _PT_SVG_DOWN;
  const dd = document.createElement('div'); dd.className = 'pt-cbx-dd'; dd.hidden = true; dd.setAttribute('role','listbox');
  wrap.append(bx, ba, dd);
  const st = _ptCbx[inputId] = { o, inp, dd, filtro:false, act:-1, vis:[] };
  inp.addEventListener('focus', ()=>{ st.filtro = false; ptComboAbrir(inputId); });
  inp.addEventListener('click', ()=>{ if (dd.hidden){ st.filtro = false; ptComboAbrir(inputId); } });
  inp.addEventListener('input', ()=>{ st.filtro = true; ptComboAbrir(inputId); });
  inp.addEventListener('blur', ()=>setTimeout(()=>{ if (document.activeElement !== inp) ptComboCerrar(inputId); }, 120));
  inp.addEventListener('keydown', ev=>{
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp'){
      ev.preventDefault();
      if (dd.hidden){ st.filtro = false; ptComboAbrir(inputId); return; }
      const n = st.vis.length; if (!n) return;
      st.act = (st.act + (ev.key === 'ArrowDown' ? 1 : -1) + n) % n; _ptComboMarcar(inputId);
    } else if (ev.key === 'Enter'){
      if (!dd.hidden && st.act >= 0){ ev.preventDefault(); _ptComboElegir(inputId, st.act); }
    } else if (ev.key === 'Escape'){ ptComboCerrar(inputId); }
  });
  [bx, ba, dd].forEach(el=>el.addEventListener('mousedown', ev=>ev.preventDefault()));
  bx.addEventListener('click', ()=>{ inp.value = ''; if (st.o.onPick) st.o.onPick(null); st.filtro = false; inp.focus(); ptComboAbrir(inputId); });
  ba.addEventListener('click', ()=>{ if (dd.hidden){ st.filtro = false; if (document.activeElement !== inp) inp.focus(); ptComboAbrir(inputId); } else ptComboCerrar(inputId); });
  dd.addEventListener('click', ev=>{ const it = ev.target.closest('[data-i]'); if (it) _ptComboElegir(inputId, +it.dataset.i); });
}
function ptComboAbrir(inputId){
  const st = _ptCbx[inputId]; if (!st) return;
  const items = (st.o.items && st.o.items()) || [];
  const q = st.filtro ? _ptN(st.inp.value) : '';
  st.vis = items.filter(it=>!q || _ptN(it.label + ' ' + (it.sub||'') + ' ' + (it.busca||'')).includes(q)).slice(0, 400);
  const actual = _ptN(st.inp.value);
  st.act = st.vis.findIndex(it=>_ptN(it.label) === actual);
  let h = st.o.header ? (st.o.header() || '') : '', grp = null;
  if (!st.vis.length) h += '<div class="pt-cbx-vacio">Sin coincidencias.</div>';
  st.vis.forEach((it,i)=>{
    if (it.grp && it.grp !== grp){ grp = it.grp; h += `<div class="pt-cbx-g">${_ptE(grp)}</div>`; }
    const sel = _ptN(it.label) === actual;
    h += `<div class="pt-cbx-it${sel?' sel':''}" data-i="${i}" role="option" aria-selected="${sel}"><span class="pt-cbx-ck">${sel?_PT_SVG_CHK:''}</span><span class="pt-cbx-tx"><b>${_ptE(it.label)}</b>${it.sub?`<small>${_ptE(it.sub)}</small>`:''}</span><span class="pt-cbx-r">${it.right||''}</span></div>`;
  });
  st.dd.innerHTML = h; st.dd.hidden = false; st.inp.setAttribute('aria-expanded','true');
  _ptComboMarcar(inputId, true);
}
function _ptComboMarcar(inputId, centrar){
  const st = _ptCbx[inputId];
  st.dd.querySelectorAll('.pt-cbx-it').forEach(el=>el.classList.toggle('act', +el.dataset.i === st.act));
  const a = st.dd.querySelector('.pt-cbx-it.act');
  if (a) a.scrollIntoView({ block: centrar ? 'center' : 'nearest' });
}
function _ptComboElegir(inputId, i){
  const st = _ptCbx[inputId], it = st.vis[i]; if (!it) return;
  st.inp.value = it.label; st.filtro = false; ptComboCerrar(inputId);
  if (st.o.onPick) st.o.onPick(it);
}
function ptComboCerrar(inputId){ const st = _ptCbx[inputId]; if (!st) return; st.dd.hidden = true; st.inp.setAttribute('aria-expanded','false'); }

// Productos como ítems de la lista: primero los de la ECA, luego otros autorizados, al final los no recomendados.
const _PT_GRP_ORD = ['EN STOCK ECA','OTROS AUTORIZADOS','NO RECOMENDADOS'];
function ptProdItems(PL, o){
  o = o || {};
  let L = PL.P.filter(p=>!o.cult || p.c.includes(o.cult));
  if (o.grupo) L = L.filter(p=>p.t[o.grupo]);
  return L.map(p=>{
    const est = _ptEstadoProd(PL, p);
    return { p, label:p.n, sub:p.ia + (p.max ? ' · máx. '+p.max+' aplic.' : ''), busca:p.sys+' '+p.g.join(' '),
      grp: est !== 'ok' ? _PT_GRP_ORD[2] : (p.eca ? _PT_GRP_ORD[0] : _PT_GRP_ORD[1]),
      right: pestBadges(p) + _ptPills(PL, p) };
  }).sort((a,b)=>(_PT_GRP_ORD.indexOf(a.grp)-_PT_GRP_ORD.indexOf(b.grp)) || a.label.localeCompare(b.label,'es'));
}
function ptProdPorNombre(PL, n){ const k = PL.nrm(n); return k ? PL.P.find(p=>PL.nrm(p.n) === k) : null; }

// ══════════════════════════════════════════════════════════════════════
//  BITÁCORA › Presencia de plaga / Pesticida
// ══════════════════════════════════════════════════════════════════════
let _bitProdTodos = false;
function _bitEspElegir(i){
  const e = (window._bitEsps||[])[i]; if (e == null) return;
  if ($('bit-esp').value !== e){ $('bit-esp').value = e; $('bit-pl').value = ''; $('bit-vars').value = ''; if ($('bit-rec')) $('bit-rec').innerHTML = ''; }
  _bitLlenarListasPlag();
}
function _bitVarsRender(){
  const c = $('bit-vars-chips'); if (!c) return;
  const vs = [...(((window._bitMat||{})[$('bit-esp').value]) || [])].filter(Boolean).sort((a,b)=>a.localeCompare(b,'es'));
  const sel = new Set($('bit-vars').value.split(',').map(x=>x.trim()).filter(Boolean));
  window._bitVarsL = vs;
  c.innerHTML = vs.length ? vs.map((v,i)=>`<button type="button" class="pt-chip${sel.has(v)?' sel':''}" onclick="_bitVarTog(${i})">${_ptE(v)}</button>`).join('')
    : '<span class="pt-nota">Sin variedades en Material para esta especie.</span>';
}
function _bitVarTog(i){
  const v = (window._bitVarsL||[])[i]; if (!v) return;
  const sel = new Set($('bit-vars').value.split(',').map(x=>x.trim()).filter(Boolean));
  sel.has(v) ? sel.delete(v) : sel.add(v);
  $('bit-vars').value = [...sel].join(', ');
  _bitVarsRender();
}
function _bitProdItems(){
  const PL = window.PLAG; if (!PL) return [];
  const cult = cultivoDeEspecie($('bit-esp').value);
  const grupo = _bitTipoSel() === 'Pesticida' && !_bitProdTodos ? ptSelGrupoKey('bit') : null;
  return ptProdItems(PL, { cult, grupo });
}
function _bitProdHeader(){
  const PL = window.PLAG; if (!PL) return '';
  const cult = cultivoDeEspecie($('bit-esp').value), cn = cult ? (PL.CNAME[cult]||cult) : 'todos los cultivos';
  const g = _bitTipoSel() === 'Pesticida' ? ptSelGrupoKey('bit') : null;
  if (!g) return `<div class="pt-cbx-h">Productos para <b>${_ptE(cn)}</b></div>`;
  return `<div class="pt-cbx-h">${_bitProdTodos ? `Todos los productos para <b>${_ptE(cn)}</b>` : `Para <b>${ptGrupoEtqHtml(PL, g, cult ? [cult] : [])}</b> en <b>${_ptE(cn)}</b>`}
    <button type="button" class="pt-lnk" onmousedown="event.preventDefault()" onclick="_bitProdTodosTog()">${_bitProdTodos ? 'Solo los de la plaga' : 'Ver todos los del cultivo'}</button></div>`;
}
function _bitProdTodosTog(){ _bitProdTodos = !_bitProdTodos; ptComboAbrir('bit-prod'); }
function _bitProdElegir(it){
  const PL = window.PLAG;
  if (it && it.p && PL) $('bit-dosis').value = PL.range(it.p.d, it.p.u) + (it.p.d ? ' / L agua' : '');
  _bitProdInfo(); _bitAplHist();
}
function _bitProdInfo(){
  const el = $('bit-prod-info'), PL = window.PLAG; if (!el) return;
  if (!PL || _bitTipoSel() !== 'Pesticida'){ el.innerHTML = ''; return; }
  const p = ptProdPorNombre(PL, $('bit-prod').value);
  const reg = _bitacoraRegistroActivo();
  const u = reg && typeof _recUltimaAplicacion === 'function' ? _recUltimaAplicacion(PL, reg.res, reg.sol) : null;
  let h = p ? `<span>Grupo ${pestBadges(p)}</span>${_ptPills(PL,p)}` : '';
  if (u && u.prod){
    const choca = p && (u.prod === p || PL.clash(p, u.prod));
    h += `<span class="${choca?'pt-txt-warn':''}">Última aplicación: <b>${_ptE(u.prod.n)}</b> ${pestBadges(u.prod)} el ${_ptE(_ptFechaTxt(u.fila['Fecha']))}${choca?' · mismo grupo: conviene rotar':''}</span>`;
  }
  el.innerHTML = h;
}
function _bitPlCambio(){
  const t = _bitTipoSel();
  if (t === 'Presencia'){
    if ($('bit-pl').value) bitPresRecomendar(); else if ($('bit-rec')) $('bit-rec').innerHTML = '';
  }
  if (t === 'Pesticida' && _ptCbx['bit-prod'] && !_ptCbx['bit-prod'].dd.hidden) ptComboAbrir('bit-prod');
}

// ══════════════════════════════════════════════════════════════════════
//  MÓDULO PESTICIDAS
// ══════════════════════════════════════════════════════════════════════
const _PT = {
  tab:'buscar',
  bus:{ modo:'plaga', cult:'cerezo', tipo:0, grupo:null, esp:-1, soloEca:false, ocNoInv:true, ocVenc:false, prod:'', filas:[] },
  rot:{ cult:'cerezo', grupo:'', k:'', inv:'', ini:'', n:4, eca:true, res:null },
  cal:{ ini:null, filas:[], hdr:[], cargado:false, sel:'', nuevo:false }
};

async function renderPesticidas(){
  const body = $('pt-body'); if (!body) return;
  document.querySelectorAll('#pt-tabs .pt-tab').forEach(b=>b.classList.toggle('sel', b.dataset.t === _PT.tab));
  if (!window.PLAG){
    body.innerHTML = '<div class="pt-vacio">Cargando la base de plaguicidas…</div>';
    try { await cargarDatosPlaguicidas(); } catch(e){ body.innerHTML = '<div class="pt-vacio">No se pudo cargar la base de plaguicidas.</div>'; return; }
  }
  if (_PT.tab === 'buscar') _ptBusRender();
  else if (_PT.tab === 'registro') _ptRegRender();
  else if (_PT.tab === 'rotacion') _ptRotRender();
  else _ptCalRender();
}
function ptTab(t){ _PT.tab = t; renderPesticidas(); }
function _ptCultOpts(sel){
  const PL = window.PLAG;
  return Object.values(PL.TCULT).map(t=>`<optgroup label="${_ptE(t.n)}">` +
    Object.entries(t.c).map(([k,n])=>`<option value="${escA(k)}"${k===sel?' selected':''}>${_ptE(n)}</option>`).join('') + '</optgroup>').join('');
}
function _ptGrupoOpts(PL, cult, sel){
  return ptArbol(PL, [cult]).filter(t=>t.grupos.length).map(t=>`<optgroup label="${_ptE(t.label)}">` +
    t.grupos.filter(g=>PL.P.some(p=>p.t[g.k] && p.c.includes(cult))).map(g=>`<option value="${escA(g.k)}"${g.k===sel?' selected':''}>${_ptE(ptGrupoEtq(PL, g.k, [cult]))}</option>`).join('') + '</optgroup>').join('');
}

// ── Buscar ──
function _ptBusRender(){
  const PL = window.PLAG, b = _PT.bus;
  const arbol = ptArbol(PL, [b.cult]);
  if (!arbol[b.tipo] || !arbol[b.tipo].grupos.length) b.tipo = Math.max(0, arbol.findIndex(t=>t.grupos.length));
  const T = arbol[b.tipo];
  if (!T.grupos.some(g=>g.k===b.grupo)){ b.grupo = T.grupos.length ? T.grupos[0].k : null; b.esp = -1; }
  const G = T.grupos.find(g=>g.k===b.grupo);
  let f = `<div class="pt-f"><span class="lbl">Buscar por</span><div class="pt-chips">
      <button type="button" class="pt-chip${b.modo==='plaga'?' sel':''}" onclick="_ptBusSet('modo','plaga')">Plaga y hospedero</button>
      <button type="button" class="pt-chip${b.modo==='prod'?' sel':''}" onclick="_ptBusSet('modo','prod')">Producto</button></div></div>`;
  if (b.modo === 'plaga'){
    f += `<div class="pt-f"><label class="lbl" for="pt-b-cult">Hospedero</label><select id="pt-b-cult" onchange="_ptBusSet('cult',this.value)">${_ptCultOpts(b.cult)}</select></div>
      <div class="pt-f"><span class="lbl">Tipo de plaga</span><div class="pt-chips">${arbol.map((t,i)=>`<button type="button" class="pt-chip${i===b.tipo?' sel':''}"${t.grupos.length?'':' disabled'} onclick="_ptBusSet('tipo',${i})">${_ptE(t.label)}<small>${t.n}</small></button>`).join('')}</div></div>
      <div class="pt-f"><label class="lbl" for="pt-b-gr">Grupo</label><select id="pt-b-gr" onchange="_ptBusSet('grupo',this.value)">${T.grupos.map(g=>`<option value="${escA(g.k)}"${g.k===b.grupo?' selected':''}>${_ptE(ptGrupoEtq(PL, g.k, [b.cult]))}</option>`).join('')}</select></div>
      <div class="pt-f"><label class="lbl" for="pt-b-esp">Especie (opcional)</label><select id="pt-b-esp" onchange="_ptBusSet('esp',+this.value)"><option value="-1">Todas las del grupo</option>${(G?G.sp:[]).map((e,i)=>`<option value="${escA(i)}"${i===b.esp?' selected':''}>${_ptE(e.s+' — '+e.c)}</option>`).join('')}</select></div>
      <div class="pt-f pt-chks">
        <label><input type="checkbox"${b.soloEca?' checked':''} onchange="_ptBusSet('soloEca',this.checked)"> Solo en stock ECA</label>
        <label><input type="checkbox"${b.ocNoInv?' checked':''} onchange="_ptBusSet('ocNoInv',this.checked)"> Ocultar no aptos para invernadero</label>
        <label><input type="checkbox"${b.ocVenc?' checked':''} onchange="_ptBusSet('ocVenc',this.checked)"> Ocultar sin registro o vencidos</label></div>`;
    if (G){
      const g = PL.G[G.k], e = G.sp[b.esp];
      f += `<div class="pt-info"><b>${ptGrupoEtqHtml(PL, G.k, [b.cult])}.</b>${G.sp.length > 1 ? `<br>Especies en ${_ptE((PL.CNAME[b.cult]||'').toLowerCase())}: ${G.sp.map(x=>'<i>'+_ptE(x.s)+'</i>').join(', ')}.` : ''}<br>${_ptE(g.nota||'')} ${g.int?`Intervalo de monitoreo: <span class="mono">${g.int} días</span>.`:''}` +
        (e && e.nt ? `<br><i>${_ptE(e.s)}</i>: ${_ptE(e.nt)}` : '') +
        (e && e.q==='A' ? '<br><b class="pt-txt-err">Plaga cuarentenaria ausente en Chile: notifique al SAG antes de cualquier manejo.</b>' : '') + '</div>';
    }
  } else {
    f += `<div class="pt-f"><label class="lbl" for="pt-b-prod">Producto</label><input id="pt-b-prod" type="text" placeholder="Nombre comercial o ingrediente activo" value="${_ptE(b.prod)}"></div>`;
  }
  $('pt-body').innerHTML = `<div class="pt-cols"><section class="pt-panel pt-fil" aria-label="Filtros">${f}</section><section class="pt-panel pt-res" id="pt-b-res" aria-label="Resultados"></section></div>`;
  if (b.modo === 'prod'){
    ptCombo('pt-b-prod', { items:()=>ptProdItems(PL, {}), onPick:it=>{ b.prod = it ? it.label : ''; _ptBusResultados(); } });
  }
  _ptBusResultados();
}
function _ptBusSet(k, v){
  const b = _PT.bus; b[k] = v;
  if (k === 'cult' || k === 'tipo'){ b.grupo = null; b.esp = -1; }
  if (k === 'grupo') b.esp = -1;
  _ptBusRender();
}
function _ptBusFilas(){
  const PL = window.PLAG, b = _PT.bus; if (!b.grupo) return [];
  return PL.P.filter(p=>p.c.includes(b.cult) && p.t[b.grupo]).filter(p=>{
    const e = _ptEstadoProd(PL, p);
    if (b.soloEca && !p.eca) return false;
    if (b.ocNoInv && e === 'noinv') return false;
    if (b.ocVenc && (e === 'venc' || e === 'sinreg')) return false;
    return true;
  }).sort((a,c)=>((c.eca?1:0)-(a.eca?1:0)) || ((_ptEstadoProd(PL,a)==='ok'?0:1)-(_ptEstadoProd(PL,c)==='ok'?0:1)) || a.n.localeCompare(c.n,'es'));
}
function _ptInvTxt(p){ return p.inv==='ok' ? '<span class="pt-pill pt-ok">Apto</span>' : p.inv==='prec' ? `<span class="pt-pill pt-warn" title="${_ptE(p.invn||'')}">Con restricciones</span>` : `<span class="pt-pill pt-err" title="${_ptE(p.invn||'')}">No recomendado</span>`; }
function _ptRegTxt(PL, p){
  if (!p.reg) return '<span class="pt-txt-warn">sin registro en planilla</span>';
  const v = PL.vencido(p.reg);
  return `<span class="mono">${_ptE(p.reg[0])}</span> · ${v?'<span class="pt-pill pt-err">Vencida '+_ptE(PL.fdate(p.reg[7]))+'</span>':'<span class="mono">'+_ptE(PL.fdate(p.reg[7]))+'</span>'}`;
}
function _ptBusResultados(){
  const PL = window.PLAG, b = _PT.bus, el = $('pt-b-res'); if (!el) return;
  if (b.modo === 'prod'){
    const p = ptProdPorNombre(PL, b.prod);
    if (!p){ el.innerHTML = '<div class="pt-vacio">Elija un producto para ver qué controla y en qué cultivos.</div>'; return; }
    const filas = Object.keys(p.t).map(k=>({ k, g:PL.G[k], est:PL.stagesOf(p,k) })).sort((a,c)=>(a.g.t||'').localeCompare(c.g.t||'') || a.g.n.localeCompare(c.g.n,'es'));
    el.innerHTML = `<div class="pt-res-h"><b>${_ptE(p.n)}</b> ${pestBadges(p)} ${_ptPills(PL,p)}
        <button type="button" class="btn btn-gh btn-sm" style="margin-left:auto" onclick="ptExcel()">Excel</button><button type="button" class="btn btn-gh btn-sm" onclick="ptPdf()">PDF</button></div>
      <div class="pt-ficha">
        <div><span>Ingrediente activo</span>${_ptE(p.ia)}${p.reg && p.reg[4] ? ' · '+_ptE(p.reg[4]) : ''}</div>
        <div><span>Grupo</span>${_ptE(p.gd||'')} · ${_ptE(p.acc||'')}</div>
        <div><span>Formulación</span>${_ptE(p.f||'')}</div>
        <div><span>Dosis</span><span class="mono">${_ptE(PL.range(p.d,p.u))}${p.d?' / L agua':''}</span>${p.max?' · máx. '+p.max+' aplic./temporada':''}${p.fen?' · '+_ptE(p.fen):''}</div>
        <div><span>Invernadero</span>${_ptInvTxt(p)} ${_ptE(p.invn||'')}</div>
        <div><span>Registro SAG</span>${_ptRegTxt(PL,p)}${p.reg && p.reg[6] ? ' · '+_ptE(p.reg[6]) : ''}</div>
        <div><span>Cultivos</span>${_ptE(p.c.map(c=>PL.CNAME[c]||c).join(', '))}</div>
      </div>
      <div class="pt-tw"><table class="pt-t"><thead><tr><th>Tipo</th><th>Grupo de plagas</th><th>Estados que controla</th></tr></thead><tbody>` +
      filas.map(f=>`<tr><td>${_ptE(f.g.t||'')}</td><td>${ptGrupoEtqHtml(PL, f.k, p.c)}</td><td>${_ptE((f.est||[]).join(', '))}</td></tr>`).join('') + '</tbody></table></div>';
    return;
  }
  const L = b.filas = _ptBusFilas();
  const modos = new Set(L.flatMap(p=>PL.keys(p))).size, eca = L.filter(p=>p.eca).length;
  const todos = PL.P.filter(p=>p.c.includes(b.cult) && p.t[b.grupo]).length;
  let h = `<div class="pt-res-h"><b>${L.length} producto${L.length===1?'':'s'}</b><span>· ${modos} modo${modos===1?'':'s'} de acción · ${eca} en stock ECA${todos>L.length?' · '+(todos-L.length)+' ocultos por filtros':''}</span>
    <button type="button" class="btn btn-gh btn-sm" style="margin-left:auto" onclick="ptExcel()">Excel</button><button type="button" class="btn btn-gh btn-sm" onclick="ptPdf()">PDF</button></div>`;
  if (!L.length){ el.innerHTML = h + '<div class="pt-vacio">No hay productos con estos filtros.</div>'; return; }
  if (modos < 2) h += '<div class="pt-aviso">Solo hay un modo de acción disponible: alto riesgo de resistencia.</div>';
  h += '<div class="pt-tw"><table class="pt-t"><thead><tr><th>Producto</th><th>Ingrediente activo</th><th>Grupo</th><th>Estados que controla</th><th>Dosis / L agua</th><th>Invernadero</th><th>N° SAG · vence</th></tr></thead><tbody>';
  L.forEach(p=>{
    const e = _ptEstadoProd(PL, p);
    h += `<tr class="${e==='ok'?'':'pt-tr-dim'}"><td><b>${_ptE(p.n)}</b>${p.eca?' <span class="pt-pill pt-eca">ECA</span>':''}</td><td>${_ptE(p.ia)}</td><td>${pestBadges(p)}</td>
      <td>${_ptE((PL.stagesOf(p,b.grupo)||[]).join(', '))}</td><td class="mono">${_ptE(PL.range(p.d,p.u))}</td><td>${_ptInvTxt(p)}</td><td>${_ptRegTxt(PL,p)}</td></tr>`;
  });
  h += `</tbody></table></div><div class="pt-ley">Base del buscador fitosanitario (planilla SAG al ${_ptE(PL.BASE_FECHA)}). Verifique en la etiqueta vigente la autorización para el cultivo, la dosis, la carencia y el reingreso.</div>`;
  el.innerHTML = h;
}
function ptExcel(){
  if (typeof XLSX === 'undefined'){ setS('La librería de Excel aún no carga. Intente en unos segundos.','warn'); return; }
  const PL = window.PLAG, b = _PT.bus; if (!PL) return;
  let aoa, nombre;
  if (_PT.tab === 'rotacion'){
    const r = _PT.rot.res; if (!r || !r.apl.length){ setS('Genere primero el programa.','warn'); return; }
    aoa = [['Programa de rotación — ECA'], [`${PL.CNAME[_PT.rot.cult]} · ${ptGrupoEtq(PL, _PT.rot.grupo, [_PT.rot.cult])}`], ['N°','Fecha','Producto','Ingrediente activo','Grupo','Dosis / L agua','Nota']];
    r.apl.forEach(a=>aoa.push([a.n, _ptDMY(a.fecha), a.p.n, a.p.ia, a.p.sys+' '+a.p.g.join('+'), PL.range(a.p.d,a.p.u), a.nota||'']));
    nombre = 'Programa_rotacion';
  } else if (b.modo === 'prod'){
    const p = ptProdPorNombre(PL, b.prod); if (!p){ setS('Elija un producto.','warn'); return; }
    aoa = [[p.n + ' — ' + p.ia + ' (' + p.sys + ' ' + p.g.join('+') + ')'], ['Tipo','Grupo de plagas','Nombre científico','Estados que controla']];
    Object.keys(p.t).forEach(k=>aoa.push([PL.G[k].t||'', _ptGNom(PL.G[k].n)[0], ptGrupoCient(PL, k, p.c), (PL.stagesOf(p,k)||[]).join(', ')]));
    nombre = 'Producto_' + p.n;
  } else {
    if (!b.filas.length){ setS('No hay filas para exportar.','warn'); return; }
    aoa = [['Pesticidas — ECA'], [`${PL.CNAME[b.cult]} · ${ptGrupoEtq(PL, b.grupo, [b.cult])}`], ['Producto','En ECA','Ingrediente activo','Grupo','Estados que controla','Dosis / L agua','Invernadero','N° SAG','Vence']];
    b.filas.forEach(p=>aoa.push([p.n, p.eca?'Sí':'', p.ia, p.sys+' '+p.g.join('+'), (PL.stagesOf(p,b.grupo)||[]).join(', '), PL.range(p.d,p.u),
      p.inv==='ok'?'Apto':p.inv==='prec'?'Con restricciones':'No recomendado', p.reg?p.reg[0]:'', p.reg?PL.fdate(p.reg[7]):'']));
    nombre = 'Pesticidas_' + PL.CNAME[b.cult] + '_' + _ptGNom(PL.G[b.grupo].n)[0];
  }
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = aoa[aoa.length > 2 ? 2 : 1].map(()=>({ wch:22 }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Pesticidas');
  XLSX.writeFile(wb, nombre.replace(/[^\wÁÉÍÓÚáéíóúñÑ]+/g,'_') + '.xlsx');
}

// ── Cuarentenas activas e invernaderos (de Capacidad) ──
// Cuarentenas presentes hoy en un cubículo: mismo criterio que Capacidad › Ocupación.
// Abiertas (o terminadas aún no entregadas) con ingreso y cubículo, desde el año de
// Configuración; una terminada deja de contar si su cubículo ya tiene otra que ingresó después.
function _ptRegs(){
  if (typeof _capRegistros !== 'function') return [];
  let anio = 0;
  try { if (typeof _anioDesde === 'function') anio = +_anioDesde() || 0; } catch(e){}
  if (!anio){ try { const v = parseInt(localStorage.getItem('eca_anio_desde')||'', 10); if (v > 2000) anio = v; } catch(e){} }
  const hoy = _ptHoy();
  const L = _capRegistros().filter(g=>(!g.cerrado || g.term) && g.ing && g.ing <= hoy && (!anio || g.ing.getFullYear() >= anio) && g.cubs && g.cubs.length);
  const act = L.filter(g=>!g.term);
  return L.filter(g=>!g.term || !g.cubs.every(c=>act.some(o=>o.cubs.includes(c) && o.ing > g.ing)))
    .map(g=>Object.assign(g, { invs:[...new Set(g.cubs.map(c=>parseInt(String(c).split('.')[0],10)).filter(n=>n>0))] }));
}
function _ptMuestreos(regs, inv, cubs){
  // Muestreos pendientes con fecha estimada en el invernadero (o en los cubículos indicados).
  const out = [];
  regs.forEach(g=>{
    if (inv && !g.invs.includes(inv)) return;
    if (cubs && cubs.length && !g.cubs.some(c=>cubs.includes(c))) return;
    g.filas.forEach(r=>{
      if (typeof _progFilaPendiente === 'function' ? !_progFilaPendiente(r) : true) return;
      const d = _ptFecha(r['Fecha Estimada Muestreo']); if (!d) return;
      const an = typeof _etqAnCanon === 'function' ? _etqAnCanon(r['Análisis']) : String(r['Análisis']||'');
      out.push({ iso:_ptIso(d), f:d, res:g.res, sol:g.sol, an:(typeof _PROG_AN !== 'undefined' && _PROG_AN[an]) || String(an).slice(0,3).toUpperCase() });
    });
  });
  return out;
}
function _ptHabil(d){ return typeof _sigDiaHabil === 'function' ? _sigDiaHabil(d) : (d.getDay()===0 ? _ptAdd(d,1) : d.getDay()===6 ? _ptAdd(d,2) : d); }
function _ptNotaDia(d){ return typeof _habilNota === 'function' ? _habilNota(d) : (d.getDay()===6 ? 'sábado' : 'domingo'); }

// ── Programa de rotación ──
function _ptRotRender(){
  const PL = window.PLAG, r = _PT.rot;
  if (!r.ini){ r.ini = _ptIso(_ptHabil(_ptAdd(_ptHoy(), 1))); }
  const regs = _ptRegs();
  if (!r.grupo || !PL.P.some(p=>p.t[r.grupo] && p.c.includes(r.cult))){
    const t = ptArbol(PL, [r.cult]).find(t=>t.grupos.some(g=>PL.P.some(p=>p.t[g.k] && p.c.includes(r.cult))));
    r.grupo = t ? t.grupos.find(g=>PL.P.some(p=>p.t[g.k] && p.c.includes(r.cult))).k : '';
  }
  const regOpts = regs.slice().sort((a,b)=>(a.cubs[0]||'').localeCompare(b.cubs[0]||'','es',{numeric:true}))
    .map(g=>`<option value="${_ptE(g.k)}"${g.k===r.k?' selected':''}>${g.res?'Res. '+_ptE(g.res):'Sol. '+_ptE(g.sol)} · Cub. ${_ptE(g.cubs.join(' / '))} · ${_ptE(String(g.imp||'').slice(0,28))}</option>`).join('');
  $('pt-body').innerHTML = `<section class="pt-panel pt-params" aria-label="Parámetros">
      <div class="pt-f"><label class="lbl" for="pt-r-cult">Hospedero</label><select id="pt-r-cult" onchange="_ptRotSet('cult',this.value)">${_ptCultOpts(r.cult)}</select></div>
      <div class="pt-f"><label class="lbl" for="pt-r-gr">Plaga</label><select id="pt-r-gr" onchange="_ptRotSet('grupo',this.value)">${_ptGrupoOpts(PL, r.cult, r.grupo)}</select></div>
      <div class="pt-f"><label class="lbl" for="pt-r-k">Cuarentena (opcional)</label><select id="pt-r-k" onchange="_ptRotSet('k',this.value)"><option value="">Ninguna</option>${regOpts}</select></div>
      <div class="pt-f"><label class="lbl" for="pt-r-inv">Invernadero</label><select id="pt-r-inv" onchange="_ptRotSet('inv',this.value)"><option value="">—</option>${[1,2,3,4,5,6,7].map(n=>`<option${String(n)===String(r.inv)?' selected':''}>${n}</option>`).join('')}</select></div>
      <div class="pt-f"><label class="lbl" for="pt-r-ini">Primera aplicación</label><input id="pt-r-ini" type="date" value="${_ptE(r.ini)}" onchange="_ptRotSet('ini',this.value)"></div>
      <div class="pt-f"><label class="lbl" for="pt-r-n">Aplicaciones</label><select id="pt-r-n" onchange="_ptRotSet('n',+this.value)">${[2,3,4,5,6].map(n=>`<option${n===r.n?' selected':''}>${n}</option>`).join('')}</select></div>
      <label class="pt-chk1"><input type="checkbox"${r.eca?' checked':''} onchange="_ptRotSet('eca',this.checked)"> Preferir stock ECA</label>
      <div class="pt-f" style="grid-column:1/-1"><span class="lbl">Cubículos donde se aplica</span>${ptCubsHtml('pt-r-cubs', +r.inv || 0, r.cubs || [])}</div>
    </section>
    <div class="pt-cols"><section class="pt-panel pt-res" id="pt-r-res" aria-label="Programa"></section>
    <aside class="pt-panel pt-side"><b>Reglas del programa</b><ul>
      <li>Nunca dos aplicaciones seguidas del mismo grupo IRAC/FRAC.</li>
      <li>Respeta el máximo de aplicaciones por temporada de cada producto.</li>
      <li>Intervalo según el grupo de plaga, corrido a día hábil con los mismos feriados del muestreo.</li>
      <li>Solo productos aptos para invernadero y con autorización vigente.</li>
      <li>Con cuarentena o invernadero: no aplica el día de un muestreo pendiente ni el día anterior. Con cuarentena: considera la última aplicación registrada en su Bitácora y no genera programa si la plaga es requisito de esa cuarentena.</li>
    </ul></aside></div>`;
  if (r.k && !_PT._bitLeida){ $('pt-r-res').innerHTML = '<div class="pt-vacio">Leyendo la Bitácora de la cuarentena…</div>'; _ptLeerBitacora().then(_ptRotCalcular); }
  else _ptRotCalcular();
}
// Lee la Bitácora sin dibujarla, para conocer la última aplicación registrada.
async function _ptLeerBitacora(){
  if (_PT._bitLeida) return;
  try {
    if (typeof _bitacoraAll !== 'undefined' && _bitacoraAll.length){ _PT._bitLeida = true; return; }
    if (typeof _fetchBitacoraRaw !== 'function') return;
    const rows = await _fetchBitacoraRaw();
    if (rows && rows.length >= 2){
      const h = rows[0];
      _bitacoraAll = rows.slice(1).map(r=>{ const o = {}; h.forEach((k,i)=>o[k] = r[i] || ''); return o; }).filter(o=>String(o['Descripción']||o['Tipo']||'').trim());
    }
    _PT._bitLeida = true;
  } catch(e){ console.warn('Bitácora no disponible para la rotación:', e.message); }
}
function _ptRotSet(k, v){
  const r = _PT.rot; r[k] = v;
  if (k === 'cult') r.grupo = '';
  if (k === 'inv') r.cubs = [];
  if (k === 'k'){ const g = _ptRegs().find(x=>x.k===v); if (g && g.invs.length){ r.inv = String(g.invs[0]); r.cubs = g.cubs.filter(c=>parseInt(c,10) === g.invs[0]); }
    if (g){ const e = g.filas.map(x=>String(x['Especie']||'').trim()).find(Boolean); const c = e && cultivoDeEspecie(e); if (c && c !== r.cult){ r.cult = c; r.grupo = ''; } } }
  _ptRotRender();
}
function _ptRotCalcular(){
  const PL = window.PLAG, r = _PT.rot, el = $('pt-r-res'); if (!el) return;
  r.res = null;
  if (!r.grupo){ el.innerHTML = '<div class="pt-vacio">No hay plagas con productos para este hospedero.</div>'; return; }
  const G = PL.G[r.grupo];
  const cand = PL.P.filter(p=>p.c.includes(r.cult) && p.t[r.grupo] && _ptEstadoProd(PL,p) === 'ok');
  const regs = _ptRegs(), reg = r.k ? regs.find(g=>g.k===r.k) : null, inv = parseInt(r.inv,10) || 0;
  const avisos = [];
  let ultima = null;
  if (reg){
    const pseudo = { i:-1, c:G.n, s:G.n, g:r.grupo, cu:[], q:null, nt:'', grupo:true };
    const esp = reg.filas.map(x=>String(x['Especie']||'').trim()).find(e=>e && cultivoDeEspecie(e) === r.cult) || reg.filas.map(x=>String(x['Especie']||'').trim()).find(Boolean) || '';
    const req = typeof _recRequisito === 'function' ? _recRequisito(G.n, pseudo, reg.filas, esp, PL) : '';
    if (req){
      el.innerHTML = `<div class="rec-bloq"><b>No se genera programa.</b> La plaga ${_ptE(req)}. Tratar puede enmascarar síntomas y afectar la detección. Registre la presencia en la Bitácora e informe al profesional a cargo.</div>`;
      return;
    }
    if (typeof _bitacoraAll !== 'undefined' && _bitacoraAll.length) ultima = _recUltimaAplicacion(PL, reg.res, reg.sol);
    if (!_PT._bitLeida) avisos.push('No se pudo leer la Bitácora: la rotación no considera la última aplicación registrada.');
  }
  if (!cand.length){ el.innerHTML = '<div class="pt-vacio">No hay productos autorizados y aptos para invernadero para esta plaga y hospedero.</div>'; return; }
  const mue = (reg || inv) ? _ptMuestreos(reg ? [reg] : regs, reg ? 0 : inv) : [];
  const mueSet = new Set(mue.map(m=>m.iso));
  const evita = d => mueSet.has(_ptIso(d)) || mueSet.has(_ptIso(_ptAdd(d,1)));
  const ajusta = d => { let x = _ptHabil(d), n = 0; while (evita(x) && n < 40){ x = _ptHabil(_ptAdd(x,1)); n++; } return x; };
  const motivo = (base, fin) => {
    if (_ptIso(base) === _ptIso(fin)) return '';
    const m = [];
    if (typeof _esDiaHabil === 'function' ? !_esDiaHabil(base) : (base.getDay()===0||base.getDay()===6)) m.push(_ptNotaDia(base));
    const mm = mue.find(x=>x.iso === _ptIso(base) || x.iso === _ptIso(_ptAdd(base,1)));
    if (mm) m.push('muestreo ' + mm.an + (mm.res ? ' Res. ' + mm.res : '') + ' el ' + _ptDMY(mm.f).slice(0,5));
    return 'Corrida desde ' + _PT_DIAS[base.getDay()] + ' ' + _ptDMY(base).slice(0,5) + (m.length ? ' (' + m.join('; ') + ')' : '');
  };
  const int = G.int || 10;
  const usos = {}, apl = [], keysUsadas = new Set();
  let prev = ultima && ultima.prod ? ultima.prod : null;
  let base = _ptFecha(r.ini) || _ptHabil(_ptAdd(_ptHoy(),1));
  for (let i = 0; i < r.n; i++){
    const pool = cand.filter(p=>(!prev || !PL.clash(p, prev)) && (usos[p.n]||0) < (p.max || 99));
    if (!pool.length){ avisos.push(`No hay más productos de un grupo distinto al anterior: el programa queda con ${i} aplicaciones.`); break; }
    const score = p => (r.eca && p.eca ? 3 : 0) + (p.inv === 'ok' ? 1 : 0) + (PL.stagesOf(p, r.grupo)||[]).length * .3
      - PL.keys(p).filter(k=>keysUsadas.has(k)).length * 2.5 - (usos[p.n]||0) * 2
      + (i === 0 && (PL.stagesOf(p, r.grupo)||[]).includes('Huevo') ? .4 : 0);
    const p = pool.slice().sort((a,b)=>(score(b)-score(a)) || a.n.localeCompare(b.n,'es'))[0];
    const fecha = ajusta(base);
    apl.push({ n:i+1, fecha, p, nota:motivo(base, fecha) });
    usos[p.n] = (usos[p.n]||0) + 1; PL.keys(p).forEach(k=>keysUsadas.add(k)); prev = p;
    base = _ptAdd(fecha, int);
  }
  if (ultima && ultima.prod) avisos.unshift(`Última aplicación registrada: ${ultima.prod.n} (${ultima.grupo}) el ${_ptFechaTxt(ultima.fila['Fecha'])}. La primera del programa es de otro grupo.`);
  if (r.eca && apl.some(a=>!a.p.eca)) avisos.push('Algunas aplicaciones usan productos que no están en stock ECA: no hay suficientes grupos distintos en la ECA.');
  r.res = { apl, avisos, int };
  _ptRotPintar();
}
// Dibuja el programa calculado (conserva las aplicaciones ya confirmadas).
function _ptRotPintar(){
  const PL = window.PLAG, r = _PT.rot, el = $('pt-r-res'); if (!el || !r.res) return;
  const { apl, avisos, int } = r.res, inv = parseInt(r.inv,10) || 0;
  const nModos = new Set(apl.flatMap(a=>PL.keys(a.p))).size;
  let h = `<div class="pt-res-h"><b>${ptGrupoEtqHtml(PL, r.grupo, [r.cult])} en ${_ptE(PL.CNAME[r.cult])} · ${apl.length} aplicaciones · ${nModos} modo${nModos===1?'':'s'} de acción</b><span style="margin-left:auto">Intervalo base <span class="mono">${int} días</span></span></div>`;
  h += '<div class="pt-tw"><table class="pt-t"><thead><tr><th>N°</th><th>Fecha</th><th>Producto</th><th>Grupo</th><th>Dosis / L agua</th><th>Aplicación</th></tr></thead><tbody>';
  apl.forEach(a=>{
    h += `<tr><td><span class="pt-num">${a.n}</span></td><td class="mono">${_PT_DIAS[a.fecha.getDay()]} ${_ptDMY(a.fecha)}${a.nota?`<div class="pt-sub">${_ptE(a.nota)}</div>`:''}</td>
      <td><b>${_ptE(a.p.n)}</b>${a.p.eca?' <span class="pt-pill pt-eca">ECA</span>':''}<div class="pt-sub">${_ptE(a.p.ia)} · ${_ptE((PL.stagesOf(a.p, r.grupo)||[]).join(', ').toLowerCase())}${a.p.max?' · máx. '+a.p.max+' por temporada':''}</div></td>
      <td>${pestBadges(a.p)}</td><td class="mono">${_ptE(PL.range(a.p.d,a.p.u))}</td>
      <td>${a.hecha ? `<span class="pt-pill pt-ok">Confirmada ${_ptE(a.hecha)}</span>` : `<button type="button" class="btn btn-gh btn-sm"${inv ? '' : ' disabled title="Elija una cuarentena o un invernadero"'} onclick="ptRotConfirmar(${a.n - 1})">Confirmar</button>`}</td></tr>`;
  });
  h += '</tbody></table></div>';
  avisos.forEach(a=>{ h += `<div class="pt-aviso">${_ptE(a)}</div>`; });
  h += `<div class="pt-pie"><button type="button" class="btn btn-gh btn-sm" onclick="ptExcel()">Excel</button><button type="button" class="btn btn-gh btn-sm" onclick="ptPdf()">PDF</button>
    <button type="button" class="btn btn-gd btn-sm"${inv?'':' disabled title="Elija una cuarentena o un invernadero"'} onclick="ptRotAlCalendario()">Llevar al calendario ECA</button></div>`;
  el.innerHTML = h;
}

// ══════════════════════════════════════════════════════════════════════
//  CALENDARIO ECA — hoja ProgramaAplicaciones
// ══════════════════════════════════════════════════════════════════════
const SHEET_PROG_APL = 'ProgramaAplicaciones';
const PROG_APL_HEADERS = ['ID','Fecha','Invernadero','Cubículos','Producto','Ingrediente activo','Grupo modo de acción','Dosis','Plaga objetivo','Hospedero',
  'Estado','Origen','Programa','Observación','Fecha realizada','Fecha Hora Registro','Usuario'];
let _ptAplTab = false;
async function _ptAsegurarTabApl(){
  if (_ptAplTab) return;
  await ensureToken();
  const H = { Authorization:`Bearer ${accessToken}`, 'Content-Type':'application/json' };
  const meta = await (await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties`, { headers:H })).json();
  if (!(meta.sheets||[]).some(s=>s.properties && s.properties.title === SHEET_PROG_APL)){
    const r1 = await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`, { method:'POST', headers:H, body:JSON.stringify({ requests:[{ addSheet:{ properties:{ title:SHEET_PROG_APL } } }] }) });
    if (!r1.ok) throw new Error('No se pudo crear la pestaña ' + SHEET_PROG_APL + ' (' + r1.status + ')');
    const r2 = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_PROG_APL}!A1?valueInputOption=RAW`, { method:'PUT', headers:H, body:JSON.stringify({ values:[PROG_APL_HEADERS] }) });
    if (!r2.ok) throw new Error('No se pudieron escribir los encabezados (' + r2.status + ')');
  }
  _ptAplTab = true;
}
async function _ptCalCargar(){
  const c = _PT.cal;
  try {
    const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_PROG_APL}!A1:Z5000?key=${GS.apiKey}`);
    if (!r.ok){ c.filas = []; c.hdr = PROG_APL_HEADERS.slice(); c.cargado = true; return; }   // pestaña aún no existe
    const v = (await r.json()).values || [];
    c.hdr = v[0] && v[0].length ? v[0] : PROG_APL_HEADERS.slice();
    c.filas = v.slice(1).map((row,i)=>{ const o = { _fila:i+2 }; c.hdr.forEach((h,j)=>o[h] = row[j] || ''); return o; }).filter(o=>String(o['ID']).trim());
  } catch(e){ console.error('ProgramaAplicaciones:', e); c.filas = []; c.hdr = PROG_APL_HEADERS.slice(); }
  c.cargado = true;
}
async function _ptAplAgregar(objs){
  await _ptAsegurarTabApl();
  const H = { Authorization:`Bearer ${accessToken}`, 'Content-Type':'application/json' };
  const rh = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_PROG_APL}!1:1`, { headers:H });
  const hdr = ((await rh.json()).values || [[]])[0] || PROG_APL_HEADERS;
  const usuario = await _ptUsuario();
  const vals = objs.map(o=>hdr.map(h=>{ const x = Object.assign({ 'Fecha Hora Registro':_ptAhora(), 'Usuario':usuario }, o)[h]; return x == null ? '' : x; }));
  const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_PROG_APL}!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    { method:'POST', headers:H, body:JSON.stringify({ values:vals }) });
  if (!r.ok) throw new Error('No se pudo guardar en ' + SHEET_PROG_APL + ' (' + r.status + ')');
}
// Actualiza una aplicación por ID (relee la hoja para ubicar la fila vigente).
async function _ptAplActualizar(id, cambios){
  await _ptCalCargar();
  const c = _PT.cal, o = c.filas.find(x=>String(x['ID']) === String(id));
  if (!o) throw new Error('No se encontró la aplicación ' + id + ' en la hoja.');
  Object.assign(o, cambios);
  await ensureToken();
  const fila = c.hdr.map(h=>o[h] == null ? '' : o[h]);
  const col = n => { let s = ''; n++; while (n > 0){ const m = (n-1) % 26; s = String.fromCharCode(65+m) + s; n = Math.floor((n-1)/26); } return s; };
  const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_PROG_APL}!A${o._fila}:${col(c.hdr.length-1)}${o._fila}?valueInputOption=RAW`,
    { method:'PUT', headers:{ Authorization:`Bearer ${accessToken}`, 'Content-Type':'application/json' }, body:JSON.stringify({ values:[fila] }) });
  if (!r.ok) throw new Error('No se pudo actualizar la aplicación (' + r.status + ')');
  return o;
}
async function _ptUsuario(){
  try { if (typeof _obtenerUsuarioActual === 'function') return await _obtenerUsuarioActual(); } catch(e){}
  return (window._currentUser && (window._currentUser.email || window._currentUser.nombre)) || '';
}
function _ptAhora(){ return typeof _nowStrSAG === 'function' ? _nowStrSAG() : new Date().toLocaleString('es-CL'); }
function _ptLunes(d){ const x = new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate() - ((x.getDay()+6) % 7)); return x; }
function _ptSemana(d){ const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); const y = new Date(Date.UTC(t.getUTCFullYear(),0,1)); return Math.ceil(((t - y) / 86400000 + 1) / 7); }

// Fila de ProgramaAplicaciones para la aplicación i del programa.
function _ptRotObj(i){
  const PL = window.PLAG, r = _PT.rot, a = r.res.apl[i];
  const reg = r.k ? _ptRegs().find(g=>g.k===r.k) : null;
  if (!r.res.prog) r.res.prog = 'ROT-' + Date.now();
  return { 'ID':r.res.prog + '-' + (i+1), 'Fecha':_ptDMY(a.fecha), 'Invernadero':String(parseInt(r.inv,10)), 'Cubículos':r.res.cubs || '',
    'Producto':a.p.n, 'Ingrediente activo':a.p.ia, 'Grupo modo de acción':a.p.sys + ' ' + a.p.g.join('+'), 'Dosis':PL.range(a.p.d,a.p.u) + (a.p.d?' / L agua':''),
    'Plaga objetivo':PL.G[r.grupo].n, 'Hospedero':PL.CNAME[r.cult]||r.cult, 'Estado':'Planificada', 'Origen':'Programa de rotación', 'Programa':r.res.prog,
    'Observación':reg ? (reg.res ? 'Res. ' + reg.res : 'Sol. ' + reg.sol) : '' };
}
function _ptRotLeerCubs(){
  const v = ptCubsLeer('pt-r-cubs'); if (v === null){ setS('Marque al menos un cubículo.','warn'); return null; }
  _PT.rot.cubs = v ? v.split(', ') : []; return v;
}
async function ptRotAlCalendario(){
  const r = _PT.rot, res = r.res;
  if (!res || !res.apl.length) return;
  const inv = parseInt(r.inv,10); if (!inv){ setS('Elija una cuarentena o un invernadero.','warn'); return; }
  const cubs = _ptRotLeerCubs(); if (cubs === null) return;
  if (res.enCal){ setS('Este programa ya está en el calendario.','warn'); return; }
  res.cubs = cubs;
  const objs = res.apl.map((a,i)=>Object.assign(_ptRotObj(i), a.hecha ? { 'Estado':'Realizada', 'Fecha realizada':a.hecha } : {})).filter((o,i)=>!res.apl[i].guardada);
  try {
    if (objs.length) await _ptAplAgregar(objs);
    res.enCal = true;
    setS(`Programa agregado al calendario: ${res.apl.length} aplicaciones en el invernadero ${inv}.`, 'ok');
    _PT.cal.ini = _ptLunes(res.apl[0].fecha); _PT.cal.cargado = false; _PT.cal.sel = r.res.prog + '-1';
    ptTab('calendario');
  } catch(e){ console.error(e); setS(e.message, 'err'); }
}
// Confirmar una aplicación del programa directamente (sin pasar por el calendario).
async function ptRotConfirmar(i){
  const r = _PT.rot, res = r.res; if (!res || !res.apl[i]) return;
  if (!parseInt(r.inv,10)){ setS('Elija una cuarentena o un invernadero.','warn'); return; }
  const cubs = _ptRotLeerCubs(); if (cubs === null) return;
  res.cubs = cubs;
  const o = _ptRotObj(i);
  if (await _ptRealizar(o, !res.enCal)){
    const f0 = _ptFecha(o['Fecha']), hoy = _ptHoy();
    res.apl[i].hecha = _ptDMY(f0 && f0 <= hoy ? f0 : hoy); res.apl[i].guardada = true;
    _ptRotPintar();
  }
}

async function _ptCalRender(){
  const c = _PT.cal, body = $('pt-body');
  if (!c.ini) c.ini = _ptLunes(_ptHoy());
  if (!c.cargado){ body.innerHTML = '<div class="pt-vacio">Cargando calendario…</div>'; await _ptCalCargar(); }
  const PL = window.PLAG, regs = _ptRegs(), hoy = _ptHoy();
  const sem = [0,1,2,3].map(i=>_ptAdd(c.ini, i*7));
  const fin = _ptAdd(c.ini, 28);
  const mue = _ptMuestreos(regs, 0);
  const apl = c.filas.filter(o=>o['Estado'] !== 'Anulada').map(o=>Object.assign(o, { _f:(o['Estado'] === 'Realizada' && _ptFecha(o['Fecha realizada'])) || _ptFecha(o['Fecha']), _inv:parseInt(o['Invernadero'],10)||0 }));
  apl.forEach(o=>{ o._conf = _ptAplConflicto(o, regs, mue); o._cls = o['Estado'] === 'Realizada' ? 'hecha' : (o._f && o._f < hoy ? 'atr' : (o._conf.length ? 'conf' : 'plan')); });
  const nInv = n => regs.filter(g=>g.invs.includes(n)).length;
  let h = `<div class="pt-cal-bar">
      <button type="button" class="btn btn-gh btn-sm" onclick="ptCalMover(-4)">Anteriores</button>
      <b>${_ptDMY(c.ini)} al ${_ptDMY(_ptAdd(fin,-1))}</b>
      <button type="button" class="btn btn-gh btn-sm" onclick="ptCalMover(4)">Siguientes</button>
      <button type="button" class="btn btn-gh btn-sm" onclick="ptCalMover(0)">Hoy</button>
      <span style="flex:1"></span>
      <span class="pt-k"><i class="plan"></i>Planificada</span><span class="pt-k"><i class="hecha"></i>Realizada</span>
      <span class="pt-k"><i class="atr"></i>Atrasada</span><span class="pt-k"><i class="conf"></i>Choca con muestreo</span>
      <button type="button" class="btn btn-gh btn-sm" onclick="ptPdf()">PDF</button>
      <button type="button" class="btn btn-gd btn-sm" onclick="ptCalNueva()">Nueva aplicación</button></div>`;
  h += '<div class="pt-panel pt-tw"><table class="pt-t pt-cal"><thead><tr><th style="width:120px">Invernadero</th>' +
    sem.map(d=>`<th>Sem. ${_ptSemana(d)} · ${_ptDMY(d).slice(0,5)}</th>`).join('') + '</tr></thead><tbody>';
  for (let n = 1; n <= 7; n++){
    h += `<tr><th>${n} <span class="pt-sub" style="display:inline">· ${nInv(n)} cuar.</span></th>`;
    sem.forEach(d=>{
      const d2 = _ptAdd(d, 7);
      const L = apl.filter(o=>o._inv === n && o._f && o._f >= d && o._f < d2).sort((a,b)=>a._f-b._f);
      h += '<td>' + L.map(o=>`<div class="pt-ap ${o._cls}${String(o['ID'])===String(c.sel)?' act':''}" data-id="${_ptE(o['ID'])}"><button type="button" class="pt-ap-b" onclick="ptCalVer(${jsq((o['ID']))})">
        <b>${_ptE(o['Producto'])}</b> ${ptBadgeTxt(o['Grupo modo de acción'])}<br>${_ptE(ptPlagaEtq(PL, o['Plaga objetivo'])||'Sin plaga objetivo')} · ${_PT_DIAS[o._f.getDay()]} ${_ptDMY(o._f).slice(0,2)}${o['Cubículos']?' · cub. '+_ptE(o['Cubículos']):' · todo el inv.'}</button>` +
        (o['Estado'] === 'Realizada' ? '' : `<button type="button" class="pt-ap-ok" onclick="ptCalConfirmar(${jsq((o['ID']))})" title="Confirmar que la aplicación se hizo">Confirmar</button>`) + '</div>').join('') + '</td>';
    });
    h += '</tr>';
  }
  h += '</tbody></table></div>';
  // Atrasadas fuera del período visible
  const atrFuera = apl.filter(o=>o._cls === 'atr' && o._f < c.ini);
  if (atrFuera.length) h += `<div class="pt-aviso">${atrFuera.length} aplicación${atrFuera.length===1?'':'es'} planificada${atrFuera.length===1?'':'s'} antes de este período sin registrar: ${atrFuera.slice(0,6).map(o=>`<button type="button" class="pt-lnk" onclick="ptCalVer(${jsq((o['ID']))})">${_ptE(o['Producto'])} · inv. ${o._inv} · ${_ptDMY(o._f)}</button>`).join(', ')}</div>`;
  h += '<div class="pt-cols"><section class="pt-panel pt-res" id="pt-cal-det" aria-label="Detalle"></section><aside class="pt-panel pt-side"><b>Cómo funciona</b><ul>' +
    '<li>Se planifica por invernadero o por cubículos, a mano o desde un programa de rotación.</li>' +
    '<li>Ámbar: cae el día de un muestreo pendiente o el día anterior. Rojo: la fecha pasó y no se marcó como realizada.</li>' +
    '<li>«Confirmar» (en la celda o en el detalle) agrega una fila Pesticida en la Bitácora de cada cuarentena afectada. En cubículos sin cuarentena queda en el Registro de aplicaciones.</li>' +
    `<li>Se guarda en la pestaña ${SHEET_PROG_APL} de la planilla.</li></ul></aside></div>`;
  body.innerHTML = h;
  _PT.cal._apl = apl; _PT.cal._regs = regs; _PT.cal._mue = mue;
  if (c.nuevo) _ptCalFormNueva(); else _ptCalDetalle();
}
function _ptAplCubs(o){ return String(o['Cubículos']||'').split(',').map(x=>x.trim()).filter(Boolean); }
function _ptCubsDeInv(inv){ return Array.from({ length:10 }, (_, i)=>inv + '.' + (i+1)); }
// Cubículos 1–10 del invernadero. sel vacío = todos (todo el invernadero).
function ptCubsHtml(id, inv, sel){
  if (!inv) return '<span class="pt-nota">Elija un invernadero.</span>';
  const regs = _ptRegs(), todos = !sel || !sel.length;
  return `<div class="pt-chips" id="${id}">` + _ptCubsDeInv(inv).map(c=>{
    const g = regs.filter(x=>x.cubs.includes(c)), on = todos || sel.includes(c);
    const q = g.map(x=>x.res ? 'Res. ' + x.res : 'Sol. ' + x.sol).join(', ');
    return `<label class="pt-cub${g.length ? ' pt-cub-oc' : ''}" title="${_ptE(q || 'Sin cuarentena activa')}"><input type="checkbox" value="${escA(c)}"${on ? ' checked' : ''}> ${c}${g.length ? '<small>' + _ptE(q) + '</small>' : ''}</label>`;
  }).join('') + `</div><div class="pt-row pt-cub-acc"><span class="pt-sub">Marcar:</span>
    <button type="button" class="pt-lnk" onclick="ptCubsMarcar(${jsq(id)},'todos')">todos</button>
    <button type="button" class="pt-lnk" onclick="ptCubsMarcar(${jsq(id)},'oc')">solo con cuarentena</button>
    <button type="button" class="pt-lnk" onclick="ptCubsMarcar(${jsq(id)},'nada')">ninguno</button></div>`;
}
function ptCubsMarcar(id, m){ document.querySelectorAll('#' + id + ' label').forEach(l=>{ l.querySelector('input').checked = m === 'todos' || (m === 'oc' && l.classList.contains('pt-cub-oc')); }); }
// '' = todo el invernadero · null = ninguno marcado · «3.1, 3.4» = esos cubículos
function ptCubsLeer(id){
  const all = [...document.querySelectorAll('#' + id + ' input')]; if (!all.length) return '';
  const on = all.filter(i=>i.checked).map(i=>i.value);
  return !on.length ? null : on.length === all.length ? '' : on.join(', ');
}
// Confirma una aplicación: una fila «Pesticida» en la Bitácora de cada cuarentena afectada
// y la aplicación queda «Realizada» en ProgramaAplicaciones (nueva o existente).
async function _ptRealizar(o, nueva){
  const regs = _ptRegs(), inv = parseInt(o['Invernadero'],10) || 0, afect = _ptAplRegs(o, regs);
  const hoy = _ptHoy(), f0 = _ptFecha(o['Fecha']), fecha = f0 && f0 <= hoy ? f0 : hoy;
  const donde = _ptAplCubs(o).length ? 'cubículos ' + _ptAplCubs(o).join(', ') : 'todo el invernadero ' + inv;
  if (!confirm(`Confirmar aplicación de ${o['Producto']} el ${_ptDMY(fecha)} en ${donde}.\n` +
    (afect.length ? `Se registrará en la Bitácora de ${afect.length} cuarentena${afect.length===1?'':'s'}: ${afect.map(g=>g.res ? 'Res. ' + g.res : 'Sol. ' + g.sol).join(', ')}.` : 'No hay cuarentenas activas ahí: queda solo en el registro de aplicaciones.'))) return false;
  try {
    const usuario = await _ptUsuario();
    for (const g of afect){
      const cubs = g.cubs.filter(x=>parseInt(String(x).split('.')[0],10) === inv && (!_ptAplCubs(o).length || _ptAplCubs(o).includes(x)));
      await _agregarFilaBitacoraPorNombre({
        'ID':Date.now() + Math.floor(Math.random()*1000), 'Solicitud':g.sol||'', 'Res.':g.res||'', 'Importador':g.imp||'', 'Cubículo':cubs.join(', '),
        'Fecha':_ptIso(fecha), 'Hora':'', 'Tipo':'Pesticida',
        'Descripción':`Aplicación de ${o['Producto']} (${o['Ingrediente activo']||''}; ${o['Grupo modo de acción']||''})` + (o['Plaga objetivo'] ? ' contra ' + o['Plaga objetivo'] : '') + ` · programa ECA, invernadero ${inv}.`,
        'Responsable':'', 'Duración (min)':'', 'Etiquetas':'Programa ECA · ' + o['ID'], 'Fecha Hora Registro':_ptAhora(), 'Usuario':usuario,
        'Especie afectada':'', 'Plaga':o['Plaga objetivo']||'', 'Producto':o['Producto'], 'Dosis':o['Dosis']||'', 'Grupo modo de acción':o['Grupo modo de acción']||''
      });
    }
    const cambios = { 'Estado':'Realizada', 'Fecha realizada':_ptDMY(fecha) };
    if (nueva) await _ptAplAgregar([Object.assign({}, o, cambios)]); else await _ptAplActualizar(o['ID'], cambios);
    setS(`Aplicación confirmada${afect.length ? ' y registrada en la Bitácora de ' + afect.length + ' cuarentena' + (afect.length===1?'':'s') : ''}.`, 'ok');
    try { _bitacoraCargada = false; _bitacoraAll = []; _PT._bitLeida = false; } catch(e){}
    _PT.cal.cargado = false;
    return true;
  } catch(e){ console.error(e); setS(e.message + ' Revise la Bitácora antes de reintentar.', 'err'); return false; }
}
function _ptAplRegs(o, regs){
  const inv = parseInt(o['Invernadero'],10)||0, cubs = _ptAplCubs(o);
  return regs.filter(g=>g.invs.includes(inv) && (!cubs.length || g.cubs.some(c=>cubs.includes(c))));
}
function _ptAplConflicto(o, regs, mue){
  const f = _ptFecha(o['Fecha']); if (!f) return [];
  const afect = new Set(_ptAplRegs(o, regs).map(g=>g.k));
  const dia = _ptIso(f), sig = _ptIso(_ptAdd(f,1));
  return mue.filter(m=>(m.iso === dia || m.iso === sig) && afect.has(m.res ? 'R'+m.res : 'S'+m.sol));
}
function ptCalMover(n){ const c = _PT.cal; c.ini = n ? _ptAdd(c.ini, n*7) : _ptLunes(_ptHoy()); _ptCalRender(); }
function ptCalVer(id){ _PT.cal.sel = id; _PT.cal.nuevo = false; document.querySelectorAll('.pt-ap').forEach(b=>b.classList.toggle('act', b.dataset.id === String(id))); _ptCalDetalle(); }
function _ptCalDetalle(){
  const c = _PT.cal, el = $('pt-cal-det'); if (!el) return;
  const o = (c._apl||[]).find(x=>String(x['ID']) === String(c.sel));
  if (!o){ el.innerHTML = '<div class="pt-vacio">Elija una aplicación del calendario o cree una nueva.</div>'; return; }
  const regs = c._regs || [], afect = _ptAplRegs(o, regs), inv = o._inv;
  const hecha = o['Estado'] === 'Realizada';
  let h = `<div class="pt-res-h"><b>Invernadero ${inv} · ${_ptE(o['Producto'])} · ${_PT_DIAS[o._f.getDay()]} ${_ptDMY(o._f)}</b> ${ptBadgeTxt(o['Grupo modo de acción'])}
      <span class="pt-pill ${hecha?'pt-eca':o._cls==='atr'?'pt-err':o._cls==='conf'?'pt-warn':'pt-ok'}">${hecha?'Realizada '+_ptE(o['Fecha realizada']||''):o._cls==='atr'?'Atrasada':o._cls==='conf'?'Choca con muestreo':'Planificada'}</span></div>
    <div class="pt-ficha">
      <div><span>Plaga objetivo</span>${_ptE(ptPlagaEtq(window.PLAG, o['Plaga objetivo'])||'—')}${o['Hospedero']?' · '+_ptE(o['Hospedero']):''}</div>
      <div><span>Producto</span>${_ptE(o['Producto'])} · ${_ptE(o['Ingrediente activo']||'')} · <span class="mono">${_ptE(o['Dosis']||'')}</span></div>
      <div><span>Cuarentenas</span>${afect.length ? afect.map(g=>(g.res?'Res. '+_ptE(g.res):'Sol. '+_ptE(g.sol))+' (cub. '+_ptE(g.cubs.filter(x=>parseInt(String(x).split('.')[0],10)===inv).join(', '))+')').join(', ') : 'Ninguna activa en esos cubículos'}</div>
      ${o['Observación']?`<div><span>Observación</span>${_ptE(o['Observación'])}</div>`:''}
      ${o['Origen']?`<div><span>Origen</span>${_ptE(o['Origen'])}</div>`:''}
    </div>`;
  if (o._conf.length && !hecha){
    h += `<div class="pt-aviso">${o._conf.map(m=>`Muestreo ${_ptE(m.an)} ${m.res?'Res. '+_ptE(m.res):'Sol. '+_ptE(m.sol)} estimado el ${_ptDMY(m.f)}`).join('; ')}. Aplicar antes del muestreo puede enmascarar síntomas: mueva la fecha o excluya esos cubículos.</div>`;
  }
  if (!hecha){
    h += `<div class="pt-acc">
      <div class="pt-f"><label class="lbl" for="pt-c-f">Fecha</label><div class="pt-row"><input id="pt-c-f" type="date" value="${escA(_ptIso(o._f))}"><button type="button" class="btn btn-gh btn-sm" onclick="ptCalCambiarFecha()">Cambiar fecha</button></div></div>
      <div class="pt-f"><span class="lbl">Cubículos donde se aplica</span>${ptCubsHtml('pt-c-cubs', inv, _ptAplCubs(o))}
        <button type="button" class="btn btn-gh btn-sm" style="margin-top:6px" onclick="ptCalGuardarCubs()">Guardar cubículos</button></div>
      <div class="pt-pie"><button type="button" class="btn btn-gh btn-sm pt-btn-err" onclick="ptCalAnular()">Anular</button>
        <button type="button" class="btn btn-gd btn-sm" onclick="ptCalRealizada()">Confirmar aplicación</button></div></div>`;
  }
  el.innerHTML = h;
}
async function _ptCalCambio(cambios, msg){
  const id = _PT.cal.sel;
  try { await _ptAplActualizar(id, cambios); setS(msg, 'ok'); await _ptCalRender(); }
  catch(e){ console.error(e); setS(e.message, 'err'); }
}
function ptCalCambiarFecha(){
  const v = $('pt-c-f').value; if (!v){ setS('Indique la fecha.','warn'); return; }
  const d = new Date(v + 'T12:00:00'); d.setHours(0,0,0,0);
  _ptCalCambio({ 'Fecha':_ptDMY(d) }, 'Fecha actualizada.');
}
function ptCalGuardarCubs(){
  const v = ptCubsLeer('pt-c-cubs'); if (v === null){ setS('Marque al menos un cubículo.','warn'); return; }
  _ptCalCambio({ 'Cubículos':v }, v ? 'Cubículos actualizados.' : 'La aplicación queda para todo el invernadero.');
}
function ptCalAnular(){
  if (!confirm('¿Anular esta aplicación? Queda en la hoja con estado Anulada.')) return;
  _ptCalCambio({ 'Estado':'Anulada' }, 'Aplicación anulada.');
}
async function ptCalRealizada(){
  const c = _PT.cal, o = (c._apl||[]).find(x=>String(x['ID']) === String(c.sel)); if (!o) return;
  if (await _ptRealizar(o, false)) await _ptCalRender();
}
async function ptCalConfirmar(id){
  const o = (_PT.cal._apl||[]).find(x=>String(x['ID']) === String(id)); if (!o) return;
  _PT.cal.sel = id;
  if (await _ptRealizar(o, false)) await _ptCalRender();
}
function ptCalNueva(){ _PT.cal.nuevo = true; _PT.cal.sel = ''; _ptCalFormNueva(); }
function _ptCalFormNueva(){
  const PL = window.PLAG, el = $('pt-cal-det'); if (!el) return;
  const f = _PT.cal.form = _PT.cal.form || { cult:'cerezo', grupo:'' };
  el.innerHTML = `<div class="pt-res-h"><b>Nueva aplicación</b><button type="button" class="pt-lnk" style="margin-left:auto" onclick="_PT.cal.nuevo=false;_ptCalDetalle()">Cancelar</button></div>
    <div class="pt-form">
      <div class="pt-f"><label class="lbl" for="pt-n-f">Fecha</label><input id="pt-n-f" type="date" value="${escA(_ptIso(_ptHabil(_ptAdd(_ptHoy(),1))))}"></div>
      <div class="pt-f"><label class="lbl" for="pt-n-inv">Invernadero</label><select id="pt-n-inv" onchange="_PT.cal.form.inv=this.value;$('pt-n-cubs-box').innerHTML=ptCubsHtml('pt-n-cubs', +this.value, [])">${[1,2,3,4,5,6,7].map(n=>`<option${String(n)===String(f.inv||1)?' selected':''}>${n}</option>`).join('')}</select></div>
      <div class="pt-f"><label class="lbl" for="pt-n-cult">Hospedero</label><select id="pt-n-cult" onchange="_PT.cal.form.cult=this.value;_PT.cal.form.grupo='';_ptCalFormNueva()">${_ptCultOpts(f.cult)}</select></div>
      <div class="pt-f"><label class="lbl" for="pt-n-gr">Plaga objetivo</label><select id="pt-n-gr" onchange="_PT.cal.form.grupo=this.value"><option value="">—</option>${_ptGrupoOpts(PL, f.cult, f.grupo)}</select></div>
      <div class="pt-f pt-f2"><label class="lbl" for="pt-n-prod">Producto</label><input id="pt-n-prod" type="text" placeholder="Nombre comercial"></div>
      <div class="pt-f"><label class="lbl" for="pt-n-dosis">Dosis</label><input id="pt-n-dosis" type="text" placeholder="ej. 0,5 mL / L agua"></div>
      <div class="pt-f pt-f2"><label class="lbl" for="pt-n-obs">Observación</label><input id="pt-n-obs" type="text"></div>
      <div class="pt-f" style="grid-column:1/-1"><span class="lbl">Cubículos donde se aplica</span><div id="pt-n-cubs-box">${ptCubsHtml('pt-n-cubs', +(f.inv||1), [])}</div></div>
    </div>
    <div class="pt-pie"><button type="button" class="btn btn-gh btn-sm" onclick="ptCalGuardarNueva(true)">Guardar y confirmar ya realizada</button>
      <button type="button" class="btn btn-gd btn-sm" onclick="ptCalGuardarNueva()">Planificar</button></div>`;
  ptCombo('pt-n-prod', {
    items:()=>ptProdItems(PL, { cult:f.cult, grupo:$('pt-n-gr').value || null }),
    onPick:it=>{ if (it && it.p) $('pt-n-dosis').value = PL.range(it.p.d, it.p.u) + (it.p.d ? ' / L agua' : ''); }
  });
}
async function ptCalGuardarNueva(yaHecha){
  const PL = window.PLAG, f = _PT.cal.form;
  const fecha = $('pt-n-f').value, p = ptProdPorNombre(PL, $('pt-n-prod').value);
  if (!fecha || !$('pt-n-prod').value.trim()){ setS('Indique fecha y producto.','warn'); return; }
  const cubs = ptCubsLeer('pt-n-cubs'); if (cubs === null){ setS('Marque al menos un cubículo.','warn'); return; }
  const d = new Date(fecha + 'T12:00:00'); d.setHours(0,0,0,0);
  if (yaHecha && d > _ptHoy()){ setS('Una aplicación ya realizada no puede tener fecha futura.','warn'); return; }
  const id = 'MAN-' + Date.now();
  const o = { 'ID':id, 'Fecha':_ptDMY(d), 'Invernadero':$('pt-n-inv').value, 'Cubículos':cubs,
      'Producto':p ? p.n : $('pt-n-prod').value.trim(), 'Ingrediente activo':p ? p.ia : '', 'Grupo modo de acción':p ? p.sys + ' ' + p.g.join('+') : '',
      'Dosis':$('pt-n-dosis').value.trim(), 'Plaga objetivo':$('pt-n-gr').value ? PL.G[$('pt-n-gr').value].n : '', 'Hospedero':PL.CNAME[f.cult]||'',
      'Estado':'Planificada', 'Origen':'Manual', 'Programa':'', 'Observación':$('pt-n-obs').value.trim() };
  try {
    if (yaHecha){ if (!(await _ptRealizar(o, true))) return; }
    else { await _ptAplAgregar([o]); setS('Aplicación planificada.', 'ok'); }
    _PT.cal.nuevo = false; _PT.cal.sel = id; _PT.cal.cargado = false; _PT.cal.ini = _ptLunes(d);
    await _ptCalRender();
  } catch(e){ console.error(e); setS(e.message, 'err'); }
}
function ptCalImprimir(){
  const t = document.querySelector('#pt-body .pt-cal'); if (!t) return;
  const w = window.open('', '_blank'); if (!w){ setS('Permita ventanas emergentes para imprimir.','warn'); return; }
  const css = 'body{font-family:"IBM Plex Sans",Arial,sans-serif;color:#0F172A;font-size:11px;margin:16px}h1{font-size:15px;color:#005691;margin:0 0 8px}' +
    'table{border-collapse:collapse;width:100%}th,td{border:1px solid #CBD5E1;padding:5px;vertical-align:top;text-align:left}th{background:#F1F5F9}' +
    '.pt-ap{display:block;border:1px solid #CBD5E1;border-radius:4px;padding:3px 5px;margin-bottom:3px;background:#fff;font:inherit;text-align:left;width:100%}' +
    '.pt-ap.hecha{background:#E6F0F8}.pt-ap.atr{border-color:#C81E24}.pt-ap.conf{border-color:#B45309}.pt-gb{font-family:monospace;font-size:10px;border:1px solid #64748B;border-radius:3px;padding:0 3px;color:#0F172A!important;background:#fff!important}.pt-sub{color:#475569}';
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Calendario de aplicaciones ECA</title><style>${css}</style></head><body><h1>Calendario de aplicaciones · ECA · desde ${_ptDMY(_PT.cal.ini)}</h1>${t.outerHTML}</body></html>`);
  w.document.close(); w.focus(); setTimeout(()=>w.print(), 300);
}

// ══════════════════════════════════════════════════════════════════════
//  REGISTRO DE APLICACIONES (filas Pesticida/Fumigación de la Bitácora)
//  Por cuarentena, cubículo o invernadero: para ver qué se aplicó y no repetir grupo.
// ══════════════════════════════════════════════════════════════════════
const _PT_DIAS_ROT = 60;   // ventana para «grupos usados recientemente»
function _ptCubsTxt(t){ return String(t||'').split(/[,\/;]+/).map(x=>x.trim().replace(/^'/,'')).filter(Boolean); }
function ptAplicaciones(o){
  o = o || {};
  const PL = window.PLAG;
  const filas = (typeof _bitacoraAll !== 'undefined' ? _bitacoraAll : []).filter(r=>/^(pesticida|fumigacion)$/.test(_ptN(r['Tipo'])));
  // Confirmadas en el calendario que no dejaron fila en la Bitácora (cubículos sin cuarentena).
  const enBit = new Set(filas.map(r=>(String(r['Etiquetas']||'').match(/Programa ECA · (\S+)/)||[])[1]).filter(Boolean));
  const cal = (_PT.cal.filas || []).filter(x=>x['Estado'] === 'Realizada' && !enBit.has(String(x['ID']))).map(x=>{
    const inv = parseInt(x['Invernadero'],10) || 0, cubs = _ptAplCubs(x);
    return { r:{ 'Fecha':x['Fecha realizada'] || x['Fecha'] }, f:_ptFecha(x['Fecha realizada'] || x['Fecha']), res:'', sol:'', imp:'', cubs: cubs.length ? cubs : _ptCubsDeInv(inv),
      p: PL ? ptProdPorNombre(PL, x['Producto']) : null, prod:x['Producto']||'', grupo:x['Grupo modo de acción']||'', plaga:x['Plaga objetivo']||'', dosis:x['Dosis']||'',
      desc:'Calendario ECA · invernadero ' + inv + (cubs.length ? '' : ' completo'), usuario:x['Usuario']||'', tipo:'Pesticida', invTodo: !cubs.length, inv };
  });
  return filas.map(r=>{
    let p = PL ? ptProdPorNombre(PL, r['Producto']) : null;
    if (!p && PL){ const d = _ptN(r['Descripción']); p = PL.P.find(x=>d && d.indexOf(_ptN(x.n)) >= 0) || null; }
    return { r, f:_ptFecha(r['Fecha']), res:String(r['Res.']||'').trim(), sol:String(r['Solicitud']||'').trim(), imp:r['Importador']||'',
      cubs:_ptCubsTxt(r['Cubículo']), p, prod:r['Producto'] || (p ? p.n : ''), grupo:r['Grupo modo de acción'] || (p ? p.sys + ' ' + p.g.join('+') : ''),
      plaga:r['Plaga']||'', dosis:r['Dosis']||'', desc:r['Descripción']||'', usuario:r['Usuario']||r['Responsable']||'', tipo:r['Tipo'] };
  }).concat(cal).filter(a=>{
    if (o.todas) return true;
    if (o.res && a.res === String(o.res)) return true;
    if (!o.res && o.sol && !a.res && a.sol === String(o.sol)) return true;
    if (o.cubs && o.cubs.length && a.cubs.some(c=>o.cubs.includes(c))) return true;
    if (o.inv && a.cubs.some(c=>parseInt(c,10) === +o.inv)) return true;
    return false;
  }).sort((a,b)=>((b.f ? b.f.getTime() : 0) - (a.f ? a.f.getTime() : 0)));
}
function _ptHace(f){ if (!f) return ''; const d = Math.round((_ptHoy() - f) / 86400000); return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : 'hace ' + d + ' días'; }
// Grupos IRAC/FRAC usados en los últimos días (para rotar).
function ptGruposRecientes(lista, dias){
  const lim = _ptAdd(_ptHoy(), -(dias || _PT_DIAS_ROT)), m = new Map();
  lista.filter(a=>a.f && a.f >= lim && a.grupo).forEach(a=>{ if (!m.has(a.grupo)) m.set(a.grupo, a); });
  return [...m.values()];
}
// Tabla. opt.marcar: producto elegido (resalta las de su mismo grupo). opt.max: filas.
function ptAplTablaHtml(lista, opt){
  opt = opt || {};
  const PL = window.PLAG;
  if (!lista.length) return '<div class="pt-vacio">Sin aplicaciones registradas.</div>';
  const L = opt.max ? lista.slice(0, opt.max) : lista;
  let h = '<div class="pt-tw"><table class="pt-t"><thead><tr><th>Fecha</th>' + (opt.sinReg ? '' : '<th>Cuarentena · cub.</th>') + '<th>Producto</th><th>Grupo</th><th>Plaga</th><th>Dosis</th></tr></thead><tbody>';
  L.forEach(a=>{
    const choca = opt.marcar && a.p && PL && (a.p === opt.marcar || PL.clash(a.p, opt.marcar));
    h += `<tr class="${choca ? 'pt-tr-warn' : ''}"><td class="mono">${_ptE(a.f ? _ptDMY(a.f) : (a.r['Fecha']||''))}<div class="pt-sub">${_ptE(_ptHace(a.f))}</div></td>` +
      (opt.sinReg ? '' : `<td>${a.res ? 'Res. ' + _ptE(a.res) : (a.sol ? 'Sol. ' + _ptE(a.sol) : 'Sin cuarentena')}${a.invTodo ? '<div class="pt-sub">invernadero ' + a.inv + ' completo</div>' : a.cubs.length ? '<div class="pt-sub">cub. ' + _ptE(a.cubs.join(', ')) + '</div>' : ''}</td>`) +
      `<td>${a.prod ? '<b>' + _ptE(a.prod) + '</b>' : `<span class="pt-sub" title="${_ptE(a.desc)}">${_ptE(a.desc.slice(0,60))}${a.desc.length>60?'…':''}</span>`}${choca ? '<div class="pt-sub pt-txt-warn">mismo grupo que el elegido</div>' : ''}</td>` +
      `<td>${a.grupo ? ptBadgeTxt(a.grupo) : '<span class="pt-sub">—</span>'}</td><td>${_ptE(ptPlagaEtq(PL, a.plaga) || '—')}</td><td class="mono">${_ptE(a.dosis||'')}</td></tr>`;
  });
  h += '</tbody></table></div>';
  if (opt.max && lista.length > opt.max) h += `<div class="pt-ley">${lista.length - opt.max} aplicación(es) más en Pesticidas › Registro de aplicaciones.</div>`;
  return h;
}

// ── En el formulario de Bitácora ──
async function _bitAplHist(){
  const el = $('bit-apl-hist'); if (!el) return;
  const t = _bitTipoSel(); if (t !== 'Pesticida' && t !== 'Presencia'){ el.innerHTML = ''; return; }
  const reg = _bitacoraRegistroActivo(); if (!reg){ el.innerHTML = ''; return; }
  if (!_PT._bitLeida) await _ptLeerBitacora();
  if (!_PT.cal.cargado) await _ptCalCargar();
  const cubs = _ptCubsTxt(reg.cubiculo);
  const lista = ptAplicaciones({ res:reg.res, sol:reg.sol, cubs });
  const PL = window.PLAG, prod = PL && t === 'Pesticida' ? ptProdPorNombre(PL, $('bit-prod').value) : null;
  const rec = ptGruposRecientes(lista);
  el.innerHTML = `<details class="pt-hist"${lista.length && t === 'Pesticida' ? ' open' : ''}><summary><b>Aplicaciones registradas</b> en ${reg.res ? 'Res. ' + _ptE(reg.res) : 'Sol. ' + _ptE(reg.sol)}${cubs.length ? ' y cub. ' + _ptE(cubs.join(', ')) : ''} <span class="pt-sub" style="display:inline">(${lista.length})</span>` +
    (rec.length ? ` · grupos usados en ${_PT_DIAS_ROT} días: ${rec.map(a=>ptBadgeTxt(a.grupo)).join(' ')}` : '') + '</summary>' +
    ptAplTablaHtml(lista, { max:6, marcar:prod }) + '</details>';
}

// ── Pestaña «Registro de aplicaciones» del módulo ──
_PT.reg = { k:'', inv:'', cub:'', dias:'180' };
async function _ptRegRender(){
  const body = $('pt-body'), R = _PT.reg;
  if (!_PT._bitLeida){ body.innerHTML = '<div class="pt-vacio">Leyendo la Bitácora…</div>'; await _ptLeerBitacora(); }
  if (!_PT.cal.cargado) await _ptCalCargar();
  const regs = _ptRegs();
  const regOpts = regs.slice().sort((a,b)=>(a.cubs[0]||'').localeCompare(b.cubs[0]||'','es',{numeric:true}))
    .map(g=>`<option value="${_ptE(g.k)}"${g.k===R.k?' selected':''}>${g.res?'Res. '+_ptE(g.res):'Sol. '+_ptE(g.sol)} · Cub. ${_ptE(g.cubs.join(' / '))}</option>`).join('');
  body.innerHTML = `<section class="pt-panel pt-params" aria-label="Filtros">
      <div class="pt-f"><label class="lbl" for="pt-g-k">Cuarentena</label><select id="pt-g-k" onchange="_ptRegSet('k',this.value)"><option value="">Todas</option>${regOpts}</select></div>
      <div class="pt-f"><label class="lbl" for="pt-g-inv">Invernadero</label><select id="pt-g-inv" onchange="_ptRegSet('inv',this.value)"><option value="">Todos</option>${[1,2,3,4,5,6,7].map(n=>`<option${String(n)===R.inv?' selected':''}>${n}</option>`).join('')}</select></div>
      <div class="pt-f"><label class="lbl" for="pt-g-cub">Cubículo</label><input id="pt-g-cub" type="text" placeholder="ej. 3.1" value="${_ptE(R.cub)}" onchange="_ptRegSet('cub',this.value.trim())"></div>
      <div class="pt-f"><label class="lbl" for="pt-g-d">Período</label><select id="pt-g-d" onchange="_ptRegSet('dias',this.value)">${[['60','Últimos 60 días'],['180','Últimos 6 meses'],['365','Último año'],['','Todo']].map(([v,t])=>`<option value="${escA(v)}"${v===R.dias?' selected':''}>${t}</option>`).join('')}</select></div>
    </section><section class="pt-panel pt-res" id="pt-g-res" style="margin-top:14px" aria-label="Aplicaciones"></section>`;
  const g = R.k ? regs.find(x=>x.k===R.k) : null;
  let lista = ptAplicaciones(g ? { res:g.res, sol:g.sol, cubs:g.cubs } : R.cub ? { cubs:[R.cub] } : R.inv ? { inv:+R.inv } : { todas:true });
  if (g && R.inv) lista = lista.filter(a=>a.cubs.some(c=>parseInt(c,10) === +R.inv) || a.res === g.res);
  if (R.dias){ const lim = _ptAdd(_ptHoy(), -(+R.dias)); lista = lista.filter(a=>!a.f || a.f >= lim); }
  _PT.reg.lista = lista;
  const rec = ptGruposRecientes(lista);
  $('pt-g-res').innerHTML = `<div class="pt-res-h"><b>${lista.length} aplicación${lista.length===1?'':'es'}</b>` +
    (rec.length ? `<span>· grupos usados en ${_PT_DIAS_ROT} días: ${rec.map(a=>ptBadgeTxt(a.grupo)).join(' ')}</span>` : '') +
    '<button type="button" class="btn btn-gh btn-sm" style="margin-left:auto" onclick="ptRegExcel()">Excel</button><button type="button" class="btn btn-gh btn-sm" onclick="ptPdf()">PDF</button></div>' +
    (rec.length ? '<div class="pt-ley">Para la próxima aplicación en estos cubículos, prefiera un grupo distinto de los usados recientemente.</div>' : '') +
    ptAplTablaHtml(lista, {});
}
function _ptRegSet(k, v){ _PT.reg[k] = v; if (k === 'k' && v){ _PT.reg.inv = ''; _PT.reg.cub = ''; } _ptRegRender(); }
function ptRegExcel(){
  if (typeof XLSX === 'undefined'){ setS('La librería de Excel aún no carga. Intente en unos segundos.','warn'); return; }
  const L = _PT.reg.lista || []; if (!L.length){ setS('No hay filas para exportar.','warn'); return; }
  const aoa = [['Registro de aplicaciones — ECA'], ['Fecha','Res.','Solicitud','Importador','Cubículo','Producto','Grupo','Plaga','Dosis','Descripción','Usuario']];
  L.forEach(a=>aoa.push([a.f ? _ptDMY(a.f) : a.r['Fecha'], a.res, a.sol, a.imp, a.cubs.join(', '), a.prod, a.grupo, ptPlagaEtq(window.PLAG, a.plaga), a.dosis, a.desc, a.usuario]));
  const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = aoa[1].map(()=>({ wch:18 }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Aplicaciones');
  XLSX.writeFile(wb, 'Registro_aplicaciones_ECA.xlsx');
}

// ══════════════════════════════════════════════════════════════════════
//  PDF de cada pestaña (jsPDF + autoTable, se cargan a pedido)
// ══════════════════════════════════════════════════════════════════════
function _ptCargarScript(urls){
  return urls.reduce((p, u)=>p.catch(()=>new Promise((ok, mal)=>{
    const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = ()=>{ s.remove(); mal(new Error('No se pudo cargar ' + u)); };
    document.head.appendChild(s);
  })), Promise.reject());
}
async function _ptJsPDF(){
  if (!(window.jspdf && window.jspdf.jsPDF))
    await _ptCargarScript(['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js']);
  if (!window.jspdf.jsPDF.API.autoTable)
    await _ptCargarScript(['https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js', 'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js']);
  return window.jspdf.jsPDF;
}
function _ptHex(h){ const m = String(h||'').replace('#','').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i); return m ? [parseInt(m[1],16), parseInt(m[2],16), parseInt(m[3],16)] : [90,107,122]; }
// Color de fondo de la celda de grupo («IRAC 20B», «FRAC 9+12» → color del primer grupo).
function _ptColorTxt(txt){ const m = String(txt||'').trim().match(/^(?:IRAC|FRAC|HRAC)\s+([^+\s]+)/i); return m ? _ptHex(ptColor(m[1])) : null; }
// o = {titulo, sub, tablas:[{titulo?, cols, rows, grupoCol?, anchos?}], nota?, horizontal?, archivo}
async function _ptPdfGenerar(o){
  let jsPDF;
  try { jsPDF = await _ptJsPDF(); } catch(e){ setS('No se pudo cargar el generador de PDF. Revise la conexión e intente de nuevo.', 'err'); return; }
  const doc = new jsPDF({ orientation: o.horizontal ? 'landscape' : 'portrait', unit:'mm', format:'a4' });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 12;
  const AZUL = [0,86,145], GRIS = [71,85,105];
  let y = M;
  try { if (typeof SAG_LOGO !== 'undefined' && /^data:image\/(png|jpe?g)/.test(SAG_LOGO)) { doc.addImage(SAG_LOGO, SAG_LOGO.indexOf('png') > 0 ? 'PNG' : 'JPEG', M, y, 14, 14); } } catch(e){}
  doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor(...GRIS);
  doc.text('Servicio Agrícola y Ganadero · Departamento RED SAG de Laboratorios · Estación de Cuarentena Agrícola (ECA)', M + 17, y + 4);
  doc.setFont('helvetica','bold'); doc.setFontSize(14); doc.setTextColor(...AZUL);
  doc.text(o.titulo, M + 17, y + 10.5);
  y += 17;
  if (o.sub){ doc.setFont('helvetica','normal'); doc.setFontSize(9.5); doc.setTextColor(15,23,42); const l = doc.splitTextToSize(o.sub, W - 2*M); doc.text(l, M, y); y += l.length * 4.4 + 1; }
  const usuario = await _ptUsuario();
  doc.setFontSize(8); doc.setTextColor(...GRIS);
  doc.text('Generado el ' + new Date().toLocaleString('es-CL', { dateStyle:'short', timeStyle:'short' }) + (usuario ? ' por ' + usuario : ''), M, y); y += 4;
  o.tablas.forEach(t=>{
    if (t.titulo){ doc.setFont('helvetica','bold'); doc.setFontSize(10.5); doc.setTextColor(...AZUL); y += 3; doc.text(t.titulo, M, y); y += 1.5; }
    doc.autoTable({
      startY: y + 1.5, head:[t.cols], body:t.rows, margin:{ left:M, right:M, bottom:16 },
      styles:{ font:'helvetica', fontSize:8, cellPadding:1.6, textColor:[15,23,42], lineColor:[226,232,240], lineWidth:0.1, valign:'top', overflow:'linebreak' },
      headStyles:{ fillColor:AZUL, textColor:255, fontStyle:'bold' },
      alternateRowStyles:{ fillColor:[248,250,252] },
      columnStyles: t.anchos ? Object.fromEntries(t.anchos.map((w,i)=>[i, w ? { cellWidth:w } : {}])) : {},
      didParseCell: d=>{
        if (d.section !== 'body') return;
        if (t.grupoCol != null && d.column.index === t.grupoCol){ const c = _ptColorTxt(d.cell.raw); if (c){ d.cell.styles.fillColor = c; d.cell.styles.textColor = 255; d.cell.styles.fontStyle = 'bold'; } }
        if (t.estiloFila){ const s = t.estiloFila(d.row.index, d.column.index); if (s) Object.assign(d.cell.styles, s); }
      }
    });
    y = doc.lastAutoTable.finalY + 4;
  });
  if (o.nota){ if (y > H - 24){ doc.addPage(); y = M; } doc.setFont('helvetica','italic'); doc.setFontSize(7.5); doc.setTextColor(...GRIS); doc.text(doc.splitTextToSize(o.nota, W - 2*M), M, y + 2); }
  const n = doc.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++){
    doc.setPage(i); doc.setFont('helvetica','normal'); doc.setFontSize(7.5); doc.setTextColor(...GRIS);
    doc.text('ECA · ' + o.titulo, M, H - 7);
    doc.text('Página ' + i + ' de ' + n, W - M, H - 7, { align:'right' });
  }
  doc.save((o.archivo || 'Pesticidas').replace(/[^\wÁÉÍÓÚáéíóúñÑ]+/g,'_') + '_' + _ptIso(new Date()) + '.pdf');
}
const _PT_NOTA_BASE = () => `Base del buscador fitosanitario (planilla SAG al ${window.PLAG ? window.PLAG.BASE_FECHA : '—'}). Verifique en la etiqueta vigente la autorización para el cultivo, la dosis, la carencia y el reingreso.`;
function _ptInvTexto(p){ return p.inv==='ok' ? 'Apto' : p.inv==='prec' ? 'Con restricciones' : 'No recomendado'; }

async function ptPdf(){
  const PL = window.PLAG; if (!PL) return;
  const tab = _PT.tab;
  setS('Generando PDF…', 'ok');
  if (tab === 'buscar'){
    const b = _PT.bus;
    if (b.modo === 'prod'){
      const p = ptProdPorNombre(PL, b.prod); if (!p){ setS('Elija un producto.','warn'); return; }
      return _ptPdfGenerar({ titulo:'Ficha de producto · ' + p.n, archivo:'Producto_' + p.n,
        sub:`${p.ia}${p.reg && p.reg[4] ? ' (' + p.reg[4] + ')' : ''} · ${p.sys} ${p.g.join('+')} · ${p.gd||''} · ${p.acc||''}`,
        tablas:[
          { cols:['Dato','Valor'], anchos:[45, null], rows:[
            ['Formulación', p.f||''], ['Dosis', PL.range(p.d,p.u) + (p.d ? ' / L agua' : '') + (p.max ? ' · máx. ' + p.max + ' aplic./temporada' : '') + (p.fen ? ' · ' + p.fen : '')],
            ['Invernadero', _ptInvTexto(p) + (p.invn ? ' · ' + p.invn : '')],
            ['Registro SAG', p.reg ? p.reg[0] + ' · vence ' + PL.fdate(p.reg[7]) + (PL.vencido(p.reg) ? ' (VENCIDA)' : '') + (p.reg[6] ? ' · ' + p.reg[6] : '') : 'Sin registro en planilla'],
            ['Stock ECA', p.eca ? 'Sí' : 'No'], ['Cultivos', p.c.map(c=>PL.CNAME[c]||c).join(', ')] ] },
          { titulo:'Plagas que controla', cols:['Tipo','Grupo de plagas','Nombre científico','Estados que controla'],
            rows:Object.keys(p.t).map(k=>[PL.G[k].t||'', _ptGNom(PL.G[k].n)[0], ptGrupoCient(PL, k, p.c), (PL.stagesOf(p,k)||[]).join(', ')]) } ],
        nota:_PT_NOTA_BASE() });
    }
    if (!b.filas.length){ setS('No hay productos para el PDF.','warn'); return; }
    const G = PL.G[b.grupo], e = (ptArbol(PL,[b.cult]).flatMap(t=>t.grupos).find(g=>g.k===b.grupo)||{sp:[]}).sp[b.esp];
    return _ptPdfGenerar({ horizontal:true, titulo:'Pesticidas por plaga y hospedero', archivo:'Pesticidas_' + PL.CNAME[b.cult] + '_' + _ptGNom(G.n)[0],
      sub:`Hospedero: ${PL.CNAME[b.cult]} · Plaga: ${ptGrupoEtq(PL, b.grupo, [b.cult])}${e ? ' · Especie: ' + e.s + ' (' + e.c + ')' : ''}` +
        `${b.soloEca ? ' · solo stock ECA' : ''}${b.ocNoInv ? ' · sin no aptos para invernadero' : ''}${b.ocVenc ? ' · sin vencidos ni sin registro' : ''}` +
        (G.nota ? '\n' + G.nota : ''),
      tablas:[{ cols:['Producto','ECA','Ingrediente activo','Grupo','Estados que controla','Dosis / L agua','Invernadero','N° SAG','Vence'], grupoCol:3,
        anchos:[38, 11, 42, 24, 46, 28, 28, 18, 22],
        rows:b.filas.map(p=>[p.n, p.eca ? 'Sí' : '', p.ia, p.sys + ' ' + p.g.join('+'), (PL.stagesOf(p,b.grupo)||[]).join(', '), PL.range(p.d,p.u),
          _ptInvTexto(p), p.reg ? p.reg[0] : 'Sin registro', p.reg ? PL.fdate(p.reg[7]) + (PL.vencido(p.reg) ? ' (vencida)' : '') : '']) }],
      nota:_PT_NOTA_BASE() });
  }
  if (tab === 'registro'){
    const R = _PT.reg, L = R.lista || [];
    if (!L.length){ setS('No hay aplicaciones para el PDF.','warn'); return; }
    const g = R.k ? _ptRegs().find(x=>x.k===R.k) : null;
    const filtro = [g ? (g.res ? 'Res. ' + g.res : 'Sol. ' + g.sol) + ' · cub. ' + g.cubs.join(', ') + (g.imp ? ' · ' + g.imp : '') : '',
      R.inv ? 'Invernadero ' + R.inv : '', R.cub ? 'Cubículo ' + R.cub : '', R.dias ? 'Últimos ' + R.dias + ' días' : 'Todo el período'].filter(Boolean).join(' · ');
    const rec = ptGruposRecientes(L);
    return _ptPdfGenerar({ horizontal:true, titulo:'Registro de aplicaciones', archivo:'Registro_aplicaciones',
      sub:filtro + (rec.length ? `\nGrupos usados en los últimos ${_PT_DIAS_ROT} días: ${rec.map(a=>a.grupo).join(', ')}. Para la próxima aplicación prefiera un grupo distinto.` : ''),
      tablas:[{ cols:['Fecha','Cuarentena','Cubículo','Producto','Grupo','Plaga','Dosis','Registró'], grupoCol:4, anchos:[20, 24, 18, 42, 24, 70, 30, 40],
        rows:L.map(a=>[a.f ? _ptDMY(a.f) : (a.r['Fecha']||''), a.res ? 'Res. ' + a.res : (a.sol ? 'Sol. ' + a.sol : ''), a.cubs.join(', '),
          a.prod || a.desc.slice(0, 80), a.grupo, ptPlagaEtq(PL, a.plaga), a.dosis, a.usuario]) }] });
  }
  if (tab === 'rotacion'){
    const r = _PT.rot, res = r.res;
    if (!res || !res.apl.length){ setS('Genere primero el programa.','warn'); return; }
    const g = r.k ? _ptRegs().find(x=>x.k===r.k) : null;
    return _ptPdfGenerar({ titulo:'Programa de rotación', archivo:'Programa_rotacion_' + _ptGNom(PL.G[r.grupo].n)[0],
      sub:`Hospedero: ${PL.CNAME[r.cult]} · Plaga: ${ptGrupoEtq(PL, r.grupo, [r.cult])}` + (g ? ` · ${g.res ? 'Res. ' + g.res : 'Sol. ' + g.sol} (cub. ${g.cubs.join(', ')})` : '') +
        (r.inv ? ` · Invernadero ${r.inv}` : '') + ` · Intervalo base ${PL.G[r.grupo].int || 10} días`,
      tablas:[{ cols:['N°','Fecha','Producto','Ingrediente activo','Grupo','Dosis / L agua','Nota'], grupoCol:4, anchos:[9, 26, 34, 34, 22, 25, null],
        rows:res.apl.map(a=>[a.n, _PT_DIAS[a.fecha.getDay()] + ' ' + _ptDMY(a.fecha), a.p.n + (a.p.eca ? ' (ECA)' : ''), a.p.ia, a.p.sys + ' ' + a.p.g.join('+'), PL.range(a.p.d,a.p.u), a.nota || '']) }],
      nota:(res.avisos.length ? res.avisos.join(' ') + '\n' : '') + 'Reglas: no se repite el grupo IRAC/FRAC entre aplicaciones seguidas; se respeta el máximo por temporada; fechas en días hábiles, evitando el día de un muestreo pendiente y el anterior. ' + _PT_NOTA_BASE() });
  }
  // Calendario: grilla del período y detalle de cada aplicación
  const c = _PT.cal, apl = (c._apl || []).filter(o=>o._f);
  const sem = [0,1,2,3].map(i=>_ptAdd(c.ini, i*7)), fin = _ptAdd(c.ini, 28);
  const est = o => o['Estado'] === 'Realizada' ? 'Realizada' : o._cls === 'atr' ? 'Atrasada' : o._cls === 'conf' ? 'Choca con muestreo' : 'Planificada';
  const grilla = [1,2,3,4,5,6,7].map(n=>[String(n)].concat(sem.map(d=>apl.filter(o=>o._inv === n && o._f >= d && o._f < _ptAdd(d,7)).sort((a,b)=>a._f-b._f)
    .map(o=>`${_PT_DIAS[o._f.getDay()]} ${_ptDMY(o._f).slice(0,5)} · ${o['Producto']} (${o['Grupo modo de acción']||'—'})${o['Cubículos'] ? ' · cub. ' + o['Cubículos'] : ''} · ${est(o)}`).join('\n'))));
  const det = apl.filter(o=>o._f >= c.ini && o._f < fin).sort((a,b)=>(a._f-b._f) || (a._inv-b._inv));
  return _ptPdfGenerar({ horizontal:true, titulo:'Calendario de aplicaciones ECA', archivo:'Calendario_aplicaciones',
    sub:`Período: ${_ptDMY(c.ini)} al ${_ptDMY(_ptAdd(fin,-1))} · ${det.length} aplicación${det.length===1?'':'es'}`,
    tablas:[
      { cols:['Inv.'].concat(sem.map(d=>'Sem. ' + _ptSemana(d) + ' · ' + _ptDMY(d).slice(0,5))), anchos:[12, 65, 65, 65, 65], rows:grilla },
      { titulo:'Detalle de aplicaciones', cols:['Fecha','Inv.','Cubículos','Producto','Grupo','Plaga objetivo','Dosis','Estado'], grupoCol:4, anchos:[24, 10, 24, 40, 24, 70, 30, 30],
        rows:det.map(o=>[_PT_DIAS[o._f.getDay()] + ' ' + _ptDMY(o._f), o._inv, o['Cubículos'] || 'Todo', o['Producto'], o['Grupo modo de acción'], ptPlagaEtq(PL, o['Plaga objetivo']), o['Dosis'], est(o)]),
        estiloFila:(i, col)=>{ const s = est(det[i]); return col === 7 ? (s === 'Atrasada' ? { textColor:[200,30,36], fontStyle:'bold' } : s === 'Choca con muestreo' ? { textColor:[146,64,14], fontStyle:'bold' } : null) : null; } } ],
    nota:'Choca con muestreo: la aplicación cae el día de un muestreo pendiente o el día anterior en esos cubículos. Atrasada: la fecha pasó y no se marcó como realizada.' });
}
