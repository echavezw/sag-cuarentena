// ═══════════════════════════════════════════════════════════════════════
// ETAPA III · Búsqueda de variedad, orden por M (hoja de terreno / TDM) y llenado rápido
//  El orden y el filtro son solo visuales: los ids de cada fila (ve-i, vbr1-i…) no
//  cambian, así que el guardado conserva el orden original de Material.
// ═══════════════════════════════════════════════════════════════════════
let _vbOrden = 'm';
try { const o = localStorage.getItem('eca_vb_orden'); if(o === 'm' || o === 'alfa' || o === 'orig') _vbOrden = o; } catch(e){}
const _VB_NUM = ['vcr','vnplan','vbr1','vbr2','vbrot'];
const _VB_NOMBRE = { vbr1:'Brotadas R1', vbr2:'Brotadas R2', vbrot:'N° Plantas Brotadas', vnplan:'N° Plantas Establ.', vcr:'Cant. Real' };
function _vbNorm(t){ return String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').trim(); }
function _vbFilas(soloVisibles){
  const tb = document.getElementById('verif-body'); if(!tb) return [];
  return [...tb.children].filter(tr=>tr.dataset && tr.dataset.i !== undefined && (!soloVisibles || tr.style.display !== 'none'));
}
function _vbM(i){
  try {
    const id = _sisvegIdRegistro();
    const x = _nmDe(id.res, id.sol, (document.getElementById('ve-'+i)||{}).value, (document.getElementById('vv-'+i)||{}).value);
    return x && x.m ? parseInt(x.m, 10) || 0 : 0;
  } catch(e){ return 0; }
}
function _vbAplicar(){
  const tb = document.getElementById('verif-body'); if(!tb) return;
  const filas = _vbFilas(false);
  filas.forEach(tr=>{ const i = tr.dataset.i, c = document.getElementById('vm-'+i); if(c){ const m = _vbM(i); c.textContent = m ? _mFmt(m) : ''; } });
  _vbOrdenar(_vbOrden, true);
  _vbFiltrar();
  if(!_nmCache && typeof _nmCacheCargar === 'function' && !_vbAplicar._esperando){
    _vbAplicar._esperando = true;
    _nmCacheCargar().then(()=>{ _vbAplicar._esperando = false; if(_nmCache) _vbAplicar(); }).catch(()=>{ _vbAplicar._esperando = false; });
  }
}
function _vbOrdenar(o, silencioso){
  _vbOrden = o; try { localStorage.setItem('eca_vb_orden', o); } catch(e){}
  document.querySelectorAll('#vb-seg button').forEach(b=>b.classList.toggle('on', b.dataset.o === o));
  const tb = document.getElementById('verif-body'); if(!tb) return;
  const val = (p,i)=>(document.getElementById(p+'-'+i)||{}).value || '';
  const filas = _vbFilas(false).map(tr=>{ const i = +tr.dataset.i; return { tr, i, m:_vbM(i), e:_vbNorm(val('ve',i)), v:_vbNorm(val('vv',i)) }; });
  const alfa = (a,b)=>a.e.localeCompare(b.e) || a.v.localeCompare(b.v,'es',{numeric:true}) || a.i - b.i;
  if(o === 'm') filas.sort((a,b)=>((a.m||9999)-(b.m||9999)) || alfa(a,b));
  else if(o === 'alfa') filas.sort(alfa);
  else filas.sort((a,b)=>a.i - b.i);
  filas.forEach(f=>tb.appendChild(f.tr));
  if(!silencioso && o === 'm' && !filas.some(f=>f.m)) setS('Este registro aún no tiene N° M asignados (Etapa IV › Muestras tomadas). Se ordena por especie y variedad.', 'warn');
}
function _vbFiltrar(){
  const q = _vbNorm((document.getElementById('vb-q')||{}).value);
  const filas = _vbFilas(false); let n = 0;
  filas.forEach(tr=>{
    const i = tr.dataset.i;
    const t = _vbNorm((document.getElementById('ve-'+i)||{}).value + ' ' + (document.getElementById('vv-'+i)||{}).value + ' ' + ((document.getElementById('vm-'+i)||{}).textContent||''));
    const ok = !q || t.indexOf(q) >= 0;
    tr.style.display = ok ? '' : 'none';
    tr.classList.toggle('vb-hit', !!q && ok);
    if(ok) n++;
  });
  const c = document.getElementById('vb-cnt');
  if(c) c.innerHTML = q ? `Mostrando <b>${n}</b> de <b>${filas.length}</b>` : `<b>${filas.length}</b> variedad${filas.length===1?'':'es'}`;
}
function _vbIrPrimera(){
  const tr = _vbFilas(true)[0]; if(!tr) return;
  const el = document.getElementById('vbr2-'+tr.dataset.i) || document.getElementById('vbr1-'+tr.dataset.i);
  if(el){ el.focus(); el.select && el.select(); }
}
// Dispara la lógica propia de cada celda (recuentos, totales, aviso de reinjerto).
function _vbDisparar(el){
  if(!el) return;
  if(/^vbrot-/.test(el.id)){ if(typeof markDirty === 'function') markDirty(); return; }
  el.dispatchEvent(new Event('input', { bubbles:true }));
}
function _vbFin(n, txt){
  try { _vMuestreoActualizar(); } catch(e){}
  try { if(typeof markDirty === 'function') markDirty(); } catch(e){}
  setS(n ? txt.replace('{n}', n) + ' Revise y guarde.' : 'No había celdas para completar.', n ? 'ok' : 'warn');
}
function _vbPoner(el, val){ el.value = val; el.classList.add('vb-new'); _vbDisparar(el); }
// «= Establ.»: copia N° Plantas Establ. (o Cant. Real si falta) a las celdas vacías visibles.
function _vbIgualEstab(p){
  let n = 0;
  _vbFilas(true).forEach(tr=>{
    const i = tr.dataset.i, el = document.getElementById(p+'-'+i);
    if(!el || el.readOnly || String(el.value).trim() !== '') return;
    const chk = document.getElementById('vchk-'+i);
    const base = String((document.getElementById('vnplan-'+i)||{}).value||'').trim() || String((document.getElementById('vcr-'+i)||{}).value||'').trim();
    if(chk && !chk.checked) return;           // variedad no recibida
    if(base === '') return;
    _vbPoner(el, base); n++;
  });
  _vbFin(n, `${_VB_NOMBRE[p]}: {n} celda(s) completadas con N° Plantas Establ.`);
}
// «= R1» en Brotadas R2: copia el valor de una columna a las celdas VACÍAS de
// otra, en las filas visibles. En R2 lo habitual es repetir lo de R1 salvo en
// las variedades que cambiaron, así que anotarlas una a una era trabajo
// perdido. No pisa valores ya escritos (para eso está «↓ Llenar») y respeta el
// check de variedad recibida, igual que «= Establ.».
function _vbIgualCol(pDest, pOrig){
  let n = 0;
  _vbFilas(true).forEach(tr=>{
    const i = tr.dataset.i, el = document.getElementById(pDest+'-'+i);
    if(!el || el.readOnly || String(el.value).trim() !== '') return;
    const chk = document.getElementById('vchk-'+i);
    if(chk && !chk.checked) return;           // variedad no recibida
    const base = String((document.getElementById(pOrig+'-'+i)||{}).value||'').trim();
    if(base === '') return;
    _vbPoner(el, base); n++;
  });
  _vbFin(n, `${_VB_NOMBRE[pDest]}: {n} celda(s) completadas con ${_VB_NOMBRE[pOrig]}.`);
}
function _vbLlenarCerrar(){ const p = document.getElementById('vb-pop'); if(p) p.remove(); document.removeEventListener('mousedown', _vbLlenarFuera, true); }
function _vbLlenarFuera(ev){ const p = document.getElementById('vb-pop'); if(p && !p.contains(ev.target)) _vbLlenarCerrar(); }
function _vbObjetivos(p, alc){
  return _vbFilas(alc !== 'todas' && alc !== 'recib' ? true : false).filter(tr=>{
    const i = tr.dataset.i, el = document.getElementById(p+'-'+i);
    if(!el || el.readOnly) return false;
    if(alc === 'vacias') return String(el.value).trim() === '';
    if(alc === 'recib'){ const c = document.getElementById('vchk-'+i); return !!(c && c.checked); }
    return true;
  });
}
function _vbLlenarAbrir(p, btn){
  _vbLlenarCerrar();
  const q = !!String((document.getElementById('vb-q')||{}).value||'').trim();
  const n = a=>_vbObjetivos(p, a).length;
  const d = document.createElement('div'); d.className = 'vb-pop'; d.id = 'vb-pop';
  d.innerHTML = `<h4>↓ Llenar ${_VB_NOMBRE[p]}</h4>
    <div class="r" style="margin:0 0 6px"><span>Valor</span><input type="number" id="vb-pop-v" min="0"></div>
    <label><input type="radio" name="vb-alc" value="vacias" checked> Solo celdas vacías <span>(${n('vacias')})</span></label>
    <label><input type="radio" name="vb-alc" value="recib"> Variedades recibidas ✓ <span>(${n('recib')})</span></label>
    ${q ? `<label><input type="radio" name="vb-alc" value="visibles"> Filas visibles del buscador <span>(${n('visibles')})</span></label>` : ''}
    <label><input type="radio" name="vb-alc" value="todas"> Todas, sobrescribiendo <span>(${n('todas')})</span></label>
    ${q ? '<div style="font-size:11.5px;color:#64748B;margin-top:4px">«Solo celdas vacías» aplica a las filas que muestra el buscador.</div>' : ''}
    <div class="r"><span style="flex:1"></span><button type="button" class="btn btn-gh btn-sm" onclick="_vbLlenarCerrar()">Cancelar</button><button type="button" class="btn btn-nv btn-sm" onclick="_vbLlenarAplicar(${jsq(p)})">Aplicar</button></div>`;
  document.body.appendChild(d);
  const r = btn.getBoundingClientRect();
  d.style.top = Math.min(window.innerHeight - d.offsetHeight - 8, r.bottom + 6) + 'px';
  d.style.left = Math.max(8, Math.min(window.innerWidth - d.offsetWidth - 8, r.left - 100)) + 'px';
  const inp = document.getElementById('vb-pop-v');
  inp.focus();
  inp.addEventListener('keydown', ev=>{ if(ev.key === 'Enter'){ ev.preventDefault(); _vbLlenarAplicar(p); } else if(ev.key === 'Escape') _vbLlenarCerrar(); });
  setTimeout(()=>document.addEventListener('mousedown', _vbLlenarFuera, true), 0);
}
function _vbLlenarAplicar(p){
  const val = String((document.getElementById('vb-pop-v')||{}).value||'').trim();
  if(val === '' || isNaN(parseFloat(val)) || parseFloat(val) < 0){ setS('Ingrese un número (0 o más).', 'warn'); return; }
  const alc = (document.querySelector('#vb-pop input[name=vb-alc]:checked')||{}).value || 'vacias';
  const obj = _vbObjetivos(p, alc);
  if(alc === 'todas' && obj.length && !confirm(`Se reemplazará ${_VB_NOMBRE[p]} en ${obj.length} fila(s). ¿Continuar?`)) return;
  obj.forEach(tr=>_vbPoner(document.getElementById(p+'-'+tr.dataset.i), val));
  _vbLlenarCerrar();
  _vbFin(obj.length, `${_VB_NOMBRE[p]}: {n} celda(s) con valor ${val}.`);
}
function _vbPegarAyuda(){ setS('Copie la columna en Excel, haga clic en la primera celda (p. ej. Brotadas R2) y presione Ctrl+V: los valores se reparten hacia abajo en el orden visible.', 'ok'); }
function _vbAtajos(){ setS('En las celdas numéricas: Enter o ↓ baja a la fila siguiente · ↑ sube · Ctrl+D copia el valor de la fila de arriba · Ctrl+V con varias líneas pega la columna.', 'ok'); }
// Celda vecina visible de la misma columna.
function _vbVecina(el, paso){
  const m = /^([a-z0-9]+)-(\d+)$/i.exec(el.id||''); if(!m) return null;
  const filas = _vbFilas(true), k = filas.findIndex(tr=>tr.dataset.i === m[2]);
  for(let j = k + paso; j >= 0 && j < filas.length; j += paso){
    const x = document.getElementById(m[1]+'-'+filas[j].dataset.i);
    if(x && !x.readOnly) return x;
  }
  return null;
}
document.addEventListener('keydown', ev=>{
  const el = ev.target; if(!el || el.tagName !== 'INPUT' || !el.closest || !el.closest('#verif-body')) return;
  const m = /^([a-z0-9]+)-\d+$/i.exec(el.id||''); if(!m || _VB_NUM.indexOf(m[1]) < 0) return;
  if(ev.key === 'Enter' || (ev.key === 'ArrowDown' && !ev.altKey) || ev.key === 'ArrowUp'){
    ev.preventDefault();
    const x = _vbVecina(el, ev.key === 'ArrowUp' ? -1 : 1);
    if(x){ x.focus(); try { x.select(); } catch(e){} }
  } else if((ev.ctrlKey || ev.metaKey) && (ev.key === 'd' || ev.key === 'D')){
    ev.preventDefault();
    const arriba = _vbVecina(el, -1);
    if(arriba && String(arriba.value).trim() !== '' && !el.readOnly){ _vbPoner(el, arriba.value); try { _vMuestreoActualizar(); } catch(e){} }
  }
});
document.addEventListener('paste', ev=>{
  const el = ev.target; if(!el || el.tagName !== 'INPUT' || !el.closest || !el.closest('#verif-body')) return;
  const m = /^([a-z0-9]+)-\d+$/i.exec(el.id||''); if(!m || _VB_NUM.indexOf(m[1]) < 0) return;
  const txt = (ev.clipboardData || window.clipboardData).getData('text') || '';
  const vals = txt.replace(/\r/g,'').split('\n').map(l=>l.split('\t')[0].trim()).filter((l,i,a)=>!(i === a.length - 1 && l === ''));
  if(vals.length < 2) return;                 // un solo valor: pegado normal
  ev.preventDefault();
  let cel = el.readOnly ? _vbVecina(el, 1) : el, n = 0;
  for(const v0 of vals){
    if(!cel) break;
    const v1 = v0.replace(',', '.');
    if(v1 !== '' && !isNaN(parseFloat(v1))){ _vbPoner(cel, String(parseFloat(v1))); n++; }
    cel = _vbVecina(cel, 1);
  }
  _vbFin(n, `${_VB_NOMBRE[m[1]] || 'Columna'}: {n} valor(es) pegados en el orden visible.`);
  if(vals.length > n) setS(`Se pegaron ${n} de ${vals.length} valores (no había más filas visibles o había valores no numéricos). Revise y guarde.`, 'warn');
});

function makeVerifRow(i,r) {
  const tr=document.createElement('tr');
  tr.dataset.i = i;
  const cantDecl = r.cant||'';
  // Default: check marcado y cantidad real = cantidad declarada
  const checked = r.ok !== false ? 'checked' : '';
  const cantReal = r.cantReal !== undefined ? r.cantReal : cantDecl;
  tr.innerHTML=`
    <td style="text-align:center;padding:5px 8px">
      <label for="vchk-${i}" style="cursor:pointer;display:flex;align-items:center;justify-content:center">
        <input type="checkbox" id="vchk-${i}" ${checked}
          onchange="onVerifCheck(${i})"
          style="display:none">
        <span id="vchk-icon-${i}" style="
          font-size:15px;font-weight:300;font-family:var(--serif);
          color:${checked?'var(--ok)':'var(--g200)'};
          line-height:1;transition:color .15s;user-select:none">✓</span>
      </label>
    </td>
    <td class="vb-m" id="vm-${i}"></td>
    <td style="text-align:center"><input id="ve-${i}" value="${esc(r.especie||'')}" placeholder="Especie..." style="font-style:italic;text-align:center" list="esp-dl"></td>
    <td style="text-align:center"><input id="vv-${i}" value="${esc(r.variedad||'')}" placeholder="Variedad..." style="text-align:center"></td>
    <td style="text-align:center"><input id="vt-${i}" value="${esc(r.tipo||'')}" style="text-align:center"></td>
    <td style="text-align:center">
      <input type="number" id="vcd-${i}" value="${escA(cantDecl)}"
        style="font-family:var(--mono);text-align:center;font-weight:600;background:var(--g50);width:100%" readonly>
    </td>
    <td style="text-align:center">
      <input type="number" id="vcr-${i}" value="${escA(cantReal)}"
        style="font-family:var(--mono);text-align:center;width:100%;${checked?'background:var(--ok-bg);color:var(--ok)':''}"
        placeholder="Real" oninput="onVerifCantReal(${i})">
    </td>
    <td style="text-align:center;padding:4px 6px;background:var(--gold-bg)">
      <input type="number" id="vnplan-${i}" value="${escA(r.nplan||'')}" min="0"
        placeholder="—" style="font-family:var(--mono);text-align:center;width:70px;background:var(--gold-bg)"
        oninput="calcNplanEstab()">
    </td>
    <td style="text-align:center;padding:4px 6px;background:var(--gold-bg)">
      <input type="number" id="vbr1-${i}" value="${esc(r.brotR1==null?'':r.brotR1)}" min="0"
        placeholder="—" style="font-family:var(--mono);text-align:center;width:64px;background:var(--gold-bg)"
        oninput="onRecuentoInput(${i})">
    </td>
    <td style="text-align:center;padding:4px 6px;background:var(--gold-bg)">
      <input type="number" id="vbr2-${i}" value="${esc(r.brotR2==null?'':r.brotR2)}" min="0"
        placeholder="—" style="font-family:var(--mono);text-align:center;width:64px;background:var(--gold-bg)"
        oninput="onRecuentoInput(${i})">
    </td>
    <td style="text-align:center;padding:4px 6px;background:var(--gold-bg)">
      <input type="number" id="vbrot-${i}" value="${escA(getBrotDefault(r))}" min="0"
        ${(String(r.brotR1==null?'':r.brotR1).trim()!==''||String(r.brotR2==null?'':r.brotR2).trim()!=='')?'readonly title="Calculado desde R1/R2"':''}
        placeholder="—" style="font-family:var(--mono);text-align:center;width:70px;background:${(String(r.brotR1==null?'':r.brotR1).trim()!==''||String(r.brotR2==null?'':r.brotR2).trim()!=='')?'var(--g100)':'var(--gold-bg)'}"
        oninput="autoFillDownEsp('vbrot',${i})">
    </td>
    <td id="vmue-${i}" style="text-align:center;white-space:nowrap"></td>
    <td><input id="vobs-${i}" value="${esc(r.obs||'')}" placeholder="Observaciones..."></td>
    <td><button class="del-btn" onclick="delVerifRow(${i})">×</button></td>`;
  return tr;
}

function onVerifCheck(i) {
  const chk      = document.getElementById('vchk-'+i);
  const icon     = document.getElementById('vchk-icon-'+i);
  const cantDecl = document.getElementById('vcd-'+i)?.value||'';
  const cantReal = document.getElementById('vcr-'+i);
  if(!cantReal) return;
  if(chk.checked) {
    cantReal.value = cantDecl;
    cantReal.style.background = 'var(--ok-bg)';
    cantReal.style.color      = 'var(--ok)';
    if(icon){ icon.style.color='var(--ok)'; }
  } else {
    // Variedad no llegó — Cant. Real pasa a 0
    cantReal.value = '0';
    cantReal.style.background = 'var(--warn-bg)';
    cantReal.style.color      = 'var(--warn)';
    if(icon){ icon.style.color='var(--g200)'; }
  }
  markDirty();
}

function onVerifCantReal(i) {
  const cantDecl = document.getElementById('vcd-'+i)?.value||'';
  const cantReal = document.getElementById('vcr-'+i);
  const chk      = document.getElementById('vchk-'+i);
  const icon     = document.getElementById('vchk-icon-'+i);
  if(!cantReal||!chk) return;
  const match = cantReal.value===cantDecl && cantDecl!=='';
  // El check indica que la variedad llegó (Cant. Real > 0); si la cantidad difiere de la
  // declarada, el check se mantiene y solo cambia el color de la cantidad (aviso de diferencia).
  const llego = (parseFloat(cantReal.value)||0) > 0;
  chk.checked = llego;
  cantReal.style.background = match ? 'var(--ok-bg)' : 'var(--warn-bg)';
  cantReal.style.color      = match ? 'var(--ok)'    : 'var(--warn)';
  if(icon){ icon.style.color = llego?'var(--ok)':'var(--g200)'; }
}

function syncVerifFromDOM() {
  const tb = document.getElementById('verif-body');
  if(!tb) return;
  verifRows = [...tb.children].map((_,i) => ({
    especie:  document.getElementById('ve-'+i)?.value||'',
    variedad: document.getElementById('vv-'+i)?.value||'',
    tipo:     document.getElementById('vt-'+i)?.value||'',
    cant:     document.getElementById('vcd-'+i)?.value||'',
    cantReal: document.getElementById('vcr-'+i)?.value||'',
    nplan:    document.getElementById('vnplan-'+i)?.value||'',
    nplanBrot:document.getElementById('vbrot-'+i)?.value||'',
    brotR1:   document.getElementById('vbr1-'+i)?.value||'',
    brotR2:   document.getElementById('vbr2-'+i)?.value||'',
    obs:      document.getElementById('vobs-'+i)?.value||'',
    ok:       document.getElementById('vchk-'+i)?.checked ?? true,
  }));
}

function addVerifRow() { const tb=$('verif-body'); if(!tb) return; tb.appendChild(makeVerifRow(tb.children.length,{ok:true})); }
function delVerifRow(i) {
  const tb=$('verif-body'); if(!tb) return;
  const rows=[...tb.children].map((_,j)=>({
    ok:       document.getElementById(`vchk-${j}`)?.checked,
    especie:  v(`ve-${j}`), variedad:v(`vv-${j}`), tipo:v(`vt-${j}`),
    cant:     v(`vcd-${j}`), cantReal:v(`vcr-${j}`), obs:v(`vobs-${j}`),
    nplan:    v(`vnplan-${j}`),
    nplanBrot:v(`vbrot-${j}`),
    brotR1:   v(`vbr1-${j}`),
    brotR2:   v(`vbr2-${j}`)
  }));
  const removed = rows[i];
  rows.splice(i,1);
  renderVerifTable(rows);

  // Sin esto, la fila eliminada reaparecía: al volver a Etapa III el merge de
  // goStage(3) la reconstruía desde window._loadedEspData, y al Guardar
  // saveMaterial() la volvía a crear porque toma la lista de Etapa I
  // (getEspecies()/esp-body), no la de Etapa III. Se elimina en las tres fuentes.
  if(removed && (removed.especie||removed.variedad)) {
    const espBody = document.getElementById('esp-body');
    if(espBody && espBody.children.length) {
      const espRows = [...espBody.children].map((_,j)=>({
        especie:v(`es-${j}`), variedad:v(`ev-${j}`),
        tipo:document.getElementById(`et-${j}`)?.value||'',
        cant:v(`ec-${j}`), portainjerto:v(`ep-${j}`), nplan:v(`en-${j}`)
      }));
      const espIdx = espRows.findIndex(r =>
        (r.especie||'').trim()===(removed.especie||'').trim() &&
        (r.variedad||'').trim()===(removed.variedad||'').trim());
      if(espIdx>=0) { espRows.splice(espIdx,1); renderEspTable(espRows); }
    }
    if(window._loadedEspData && window._loadedEspData.length) {
      window._loadedEspData = window._loadedEspData.filter(e =>
        !((e.especie||'').trim()===(removed.especie||'').trim() &&
          (e.variedad||'').trim()===(removed.variedad||'').trim()));
    }
    markDirty(1); markDirty(3);
  }
}

// ── ETAPA IV — ANALYSIS ──
let _lastLoadedRow = {}; // fallback for fields not rendered when saving

function initAnRows() {
  anRows={V:[],H:[],B:[],F:[],E:[],N:[]}; _anRowsModified=false;
}

