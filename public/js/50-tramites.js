// ══════════════════════════════════════════════════════════════════════════
// TRÁMITES DE IMPORTADORES — bandeja del panel. Los datos viven en la pestaña
// 'Tramites' (Code.gs). Aprobar = responder (correo) + cargar el registro con
// los cambios aplicados en el formulario; al Guardar se marca el trámite.
// ══════════════════════════════════════════════════════════════════════════
let _tramData = [], _tramSel = null;
window._tramAplicando = null;   // { id, key, alGuardar:{campos} }

function _trE(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function _trJ(s){ try { return JSON.parse(s||'{}'); } catch(e){ return {}; } }
function _trFd(iso){ const d = String(iso||''); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.slice(8,10)+'-'+d.slice(5,7)+'-'+d.slice(0,4) : (d||'—'); }
function _trIso(dmy){ const p = String(dmy||'').split('-'); return p.length===3 && p[2].length===4 ? p[2]+'-'+p[1]+'-'+p[0] : (/^\d{4}-\d{2}-\d{2}$/.test(dmy||'') ? dmy : ''); }
function _trBadge(e){
  const n = String(e||'').toLowerCase();
  const c = /rechaz/.test(n) ? 'cap-b-e' : /aplicad/.test(n) ? 'cap-b-ok' : /modificatoria/.test(n) ? 'cap-b-i' : /aprob/.test(n) ? 'cap-b-ok' : 'cap-b-w';
  return `<span class="cap-bdg ${c}">${_trE(e||'—')}</span>`;
}
async function _trPost(body){
  const resp = await fetch(_PORTAL_ENDPOINT, { method:'POST', body: JSON.stringify(Object.assign({ adminToken:_ADMIN_TOKEN }, body)) });
  return resp.json();
}

async function tramContarPendientes(){
  try {
    const d = await _trPost({ action:'listarTramites' });
    if(!d.ok) return;
    _tramData = d.tramites || [];
    const n = _tramData.filter(t=>/^pendiente$/i.test(t['Estado']||'')).length;
    const cambio = window._tramPend !== n; window._tramPend = n;
    const ih = document.getElementById('inicio-home');
    if(cambio && ih && ih.classList.contains('on') && typeof mostrarInicio==='function') mostrarInicio();
  } catch(e){ /* silencioso */ }
}

async function tramCargar(){
  const tb = document.getElementById('tram-tabla'); if(!tb) return;
  tb.innerHTML = '<tr><td class="cap-note">Cargando trámites…</td></tr>';
  try {
    const d = await _trPost({ action:'listarTramites' });
    if(!d.ok){ tb.innerHTML = `<tr><td class="cap-note">${_trE(d.error||'No se pudieron cargar los trámites.')}</td></tr>`; return; }
    _tramData = (d.tramites || []).sort((a,b)=>String(b['ID']).localeCompare(String(a['ID'])));
    window._tramPend = _tramData.filter(t=>/^pendiente$/i.test(t['Estado']||'')).length;
    tramRender();
  } catch(e){ tb.innerHTML = '<tr><td class="cap-note">Error de conexión con el servidor.</td></tr>'; }
}

function tramRender(){
  const est = document.getElementById('tram-f-est').value, tipo = document.getElementById('tram-f-tipo').value;
  const q = (document.getElementById('tram-f-q').value||'').toLowerCase().trim();
  const lista = _tramData.filter(t=>{
    const e = t['Estado']||'';
    if(est==='abiertos' && !/^pendiente/i.test(e)) return false;
    if(est && est!=='abiertos' && e!==est) return false;
    if(tipo && t['Tipo']!==tipo) return false;
    if(q && ![t['ID'],t['Solicitud'],t['Res.'],t['Importador'],t['Rut']].join(' ').toLowerCase().includes(q)) return false;
    return true;
  });
  const pend = _tramData.filter(t=>/^pendiente$/i.test(t['Estado']||'')).length;
  const mod = _tramData.filter(t=>t['Estado']==='Pendiente Res. Modificatoria').length;
  document.getElementById('tram-sub').innerHTML = `${lista.length} trámite(s) · <b>${pend}</b> pendiente(s) · ${mod} por Res. modificatoria`;
  document.getElementById('tram-tabla').innerHTML = '<tr><th>ID / Fecha</th><th>Tipo</th><th>Sol. / Res.</th><th>Importador</th><th>Estado</th></tr>' +
    (lista.map(t=>`<tr class="lnk" onclick="tramVer('${_trE(t['ID'])}')" style="${_tramSel===t['ID']?'background:var(--gds)':''}">
      <td class="m">${_trE(t['ID'])}<div style="font-size:12px;color:var(--g400)">${_trE(t['Fecha Hora'])}</div></td>
      <td>${_trE(t['Tipo'])}</td>
      <td class="m">${t['Res.']?'Res. '+_trE(t['Res.']):'Sol. '+_trE(t['Solicitud'])}${t['Res.']?`<div style="font-size:12px;color:var(--g400)">Sol. ${_trE(t['Solicitud'])}</div>`:''}</td>
      <td>${_trE(t['Importador'])}</td><td>${_trBadge(t['Estado'])}</td></tr>`).join('') ||
     '<tr><td colspan="5" class="cap-note">No hay trámites con este filtro.</td></tr>');
  _tramPintarAplicando();
}

// Comparación anterior → nuevo
function _tramDiff(t){
  const a = _trJ(t['Datos Anteriores']), n = _trJ(t['Datos Nuevos']);
  if(t['Tipo']==='Extensión de plazo'){
    return `<table class="cap-tbl"><tr><th></th><th>Registrado</th><th>Solicitado</th></tr>
      <tr><td>Plazo de vigencia</td><td class="m">${_trE(a.plazoVigencia||'—')}</td><td class="m" style="background:var(--warn-bg);font-weight:700">${_trE(t['Fecha Ingreso Nueva']||_trFd(n.fechaIngreso))}</td></tr>
      <tr><td>Fecha de ingreso</td><td class="m">${_trFd(a.fechaIngreso)}</td><td class="m">${_trFd(n.fechaIngreso)}</td></tr></table>`;
  }
  const fila = (l,va,vn)=>{ const c = String(va||'')!==String(vn||''); return `<tr><td>${l}</td><td>${_trE(va||'—')}</td><td style="${c?'background:var(--warn-bg);font-weight:700':''}">${_trE(vn||'—')}</td></tr>`; };
  let h = `<table class="cap-tbl"><tr><th></th><th>Registrado</th><th>Solicitado</th></tr>
    ${fila('País de origen',a.origen,n.origen)}${fila('Proveedor',a.proveedor,n.proveedor)}${fila('Ciudad proveedor',a.ciudadProveedor,n.ciudadProveedor)}
    ${fila('Fecha de ingreso',_trFd(a.fechaIngreso),_trFd(n.fechaIngreso))}</table>`;
  const k = m=>[m.especie,m.variedad,m.tipoMaterial,+m.cantidad||0,+m.nPlantas||0,m.portainjerto||''].join('|').toLowerCase();
  const am = a.material||[], nm = n.material||[], ka = am.map(k), kn = nm.map(k);
  const tx = m=>`<i>${_trE(m.especie)}</i> <b>${_trE(m.variedad)}</b> · ${_trE(m.tipoMaterial||'—')} · cant. ${_trE(m.cantidad)} · ${_trE(m.nPlantas)} pl.${m.portainjerto?' · '+_trE(m.portainjerto):''}`;
  const tot = l=>l.reduce((s,m)=>s+(+m.nPlantas||0),0);
  h += `<div style="font-weight:700;font-size:12px;margin:12px 0 4px">Material <span style="font-weight:400;color:var(--g400)">(${tot(am)} → ${tot(nm)} plantas)</span></div><div style="font-size:12px;line-height:1.75">` +
    am.map((m,i)=>kn.indexOf(ka[i])<0?`<div style="color:var(--err)">− ${tx(m)}</div>`:'').join('') +
    nm.map((m,i)=>ka.indexOf(kn[i])<0?`<div style="color:var(--ok);font-weight:600">+ ${tx(m)}</div>`:`<div style="color:var(--g600)">= ${tx(m)}</div>`).join('') + '</div>';
  return h;
}

function tramVer(id){
  _tramSel = id; tramRender();
  const t = _tramData.find(x=>x['ID']===id); if(!t) return;
  const est = t['Estado']||'';
  const ref = t['Res.'] ? 'Res. '+t['Res.'] : 'Sol. '+t['Solicitud'];
  let acciones = '';
  if(/^pendiente$/i.test(est)){
    acciones = `<button class="btn btn-nv btn-sm" onclick="tramAprobar('${_trE(id)}')">✓ Aprobar y aplicar</button>
      <button class="btn btn-gh btn-sm" style="border-color:var(--err);color:var(--err)" onclick="tramRechazar('${_trE(id)}')">✕ Rechazar</button>`;
  } else if(est==='Pendiente Res. Modificatoria'){
    acciones = `<button class="btn btn-nv btn-sm" onclick="tramRegistrarResMod('${_trE(id)}')">Registrar Res. modificatoria</button>`;
  }
  acciones += ` <button class="btn btn-gh btn-sm" onclick="tramAnexo('${_trE(id)}')"><svg class="ic" aria-hidden="true"><use href="#i-file"/></svg>Anexo PDF</button>
    <button class="btn btn-gh btn-sm" onclick="tramAbrirRegistro('${_trE(id)}')">Abrir registro</button>`;
  document.getElementById('tram-detalle').innerHTML = `
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline">
      <h3>${_trE(t['Tipo'])} · ${_trE(ref)}</h3>${_trBadge(est)}</div>
    <div class="cap-sub">${_trE(t['ID'])} · ${_trE(t['Fecha Hora'])} · ${_trE(t['Importador'])} (${_trE(t['Rut'])})${t['Correo']?' · '+_trE(t['Correo']):''}</div>
    <div style="font-size:12.5px;margin-bottom:10px;background:var(--g50);border:1px solid var(--g100);border-radius:6px;padding:8px 10px"><b>Motivo del importador:</b> ${_trE(t['Motivo'])}</div>
    ${_tramDiff(t)}
    ${t['Respuesta SAG']?`<div style="font-size:12.5px;margin-top:10px"><b>Respuesta SAG:</b> ${_trE(t['Respuesta SAG'])} <span style="color:var(--g400)">(${_trE(t['Fecha Respuesta'])}${t['Resuelto Por']?' · '+_trE(t['Resuelto Por']):''})</span></div>`:''}
    ${t['Res. Modificatoria']?`<div style="font-size:12.5px;margin-top:4px"><b>Res. modificatoria:</b> N° ${_trE(t['Res. Modificatoria'])} del ${_trE(_trFd(t['Fecha Res. Modificatoria']))}</div>`:''}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">${acciones}</div>
    ${/^pendiente$/i.test(est)?`<div class="cap-note" style="margin-top:8px">${t['Res.']
      ? 'Con resolución: al aprobar se notifica al importador y el trámite queda "Pendiente Res. Modificatoria" (o se aplica de inmediato si ingresa el N° de la modificatoria). Los cambios se cargan al registro al registrar la resolución.'
      : 'Al aprobar se notifica al importador y se abre el registro con los cambios aplicados (Etapa I). Revise y presione <b>Guardar</b>.'}</div>`:''}
    ${est==='Pendiente Res. Modificatoria'?'<div class="cap-note" style="margin-top:8px">Use el <b>anexo PDF</b> para preparar la resolución modificatoria. Al registrarla, los cambios se cargan al registro.</div>':''}`;
}

function _tramFilasRegistro(t){
  const res = String(t['Res.']||'').trim(), sol = String(t['Solicitud']||'').trim();
  return (gsData||[]).filter(r=> res ? String(r['Res.']||'').trim()===res : (String(r['Solicitud']||'').trim()===sol && !String(r['Res.']||'').trim()));
}

async function tramAbrirRegistro(id, despues){
  const t = _tramData.find(x=>x['ID']===id); if(!t) return false;
  const rows = _tramFilasRegistro(t);
  if(!rows.length){ setS('No se encontró el registro en Detalle (actualice los datos del Sheet).','warn'); return false; }
  await cargarFilaMulti(rows);
  if(typeof despues==='function') despues(t);
  setTimeout(()=>goStage(t['Tipo']==='Extensión de plazo' ? 2 : 1), 120);
  return true;
}

// Aplica los datos nuevos al formulario cargado (Etapa I o II). No guarda.
function _tramAplicarAlFormulario(t, extra){
  const n = _trJ(t['Datos Nuevos']);
  if(t['Tipo']==='Extensión de plazo'){
    const iso = _trIso(t['Fecha Ingreso Nueva']) || n.fechaIngreso || '';
    sv('f2-vfin-hasta', (extra && extra.vigencia) || iso);
    if(extra && extra.resMod) sv('f2-res-mod', extra.resMod);
    if(extra && extra.fResMod) sv('f2-fres-mod', extra.fResMod);
    try { onVfinHasta(); } catch(e){}
    try { markDirty(2); } catch(e){}
    return;
  }
  if(extra && extra.resMod){ sv('f2-res-mod', extra.resMod); if(extra.fResMod) sv('f2-fres-mod', extra.fResMod); try { markDirty(2); } catch(e){} }
  if(n.origen){
    try { selPaisAuto(n.origen); } catch(e){}
    const sel = document.getElementById('f1-pais');
    if(sel && !sel.value){ const o=document.createElement('option'); o.value=o.textContent=n.origen; sel.appendChild(o); sel.value=n.origen; try { onPais(); } catch(e){} }
  }
  if(n.proveedor!==undefined){ sv('f1-prov', n.proveedor); try { cacheField('f1-prov'); } catch(e){} }
  if(n.ciudadProveedor!==undefined) sv('f1-prov-ciudad', n.ciudadProveedor);
  if(n.fechaIngreso) sv('f1-fing', n.fechaIngreso);
  const filas = (n.material||[]).map(m=>({ especie:m.especie, variedad:m.variedad,
    tipo:(typeof normalizeTipoMaterial==='function' ? normalizeTipoMaterial(m.tipoMaterial) : '') || m.tipoMaterial || '',
    cant:m.cantidad, portainjerto:m.portainjerto||'', nplan:m.nPlantas }));
  if(filas.length){
    renderEspTable(filas);
    filas.forEach((f,i)=>{ const sel = document.getElementById('et-'+i);
      if(sel && f.tipo && sel.value!==f.tipo){ const o=document.createElement('option'); o.textContent=f.tipo; sel.appendChild(o); sel.value=f.tipo; } });
  }
  try { markDirty(1); } catch(e){}
}

function _tramPintarAplicando(){
  const box = document.getElementById('tram-aplicando'); if(!box) return;
  const a = window._tramAplicando;
  box.innerHTML = a ? `<div class="cap-verdict" style="background:var(--warn-bg);border-color:var(--warn);padding:9px 14px">
    <div style="font-size:12.5px">Trámite <b>${_trE(a.id)}</b> aplicado al formulario de <b>${_trE(a.ref)}</b>: falta <b>Guardar</b> el registro para que el cambio quede en el Sheet.${a.tipo!=='Extensión de plazo'?' Si cambiaron especies, revise los análisis en Etapa IV.':''}</div>
    <div class="act"><button class="btn btn-gh btn-sm" onclick="tramAbrirRegistro('${_trE(a.id)}', t=>_tramAplicarAlFormulario(t, window._tramAplicando.extra))">Volver a aplicar</button>
    <button class="btn btn-gh btn-sm" onclick="window._tramAplicando=null;_tramPintarAplicando()">Descartar aviso</button></div></div>` : '';
}

// Modal con HTML (showModal del panel solo admite texto)
function _trModal(titulo, html, onOk, lbl){
  let ov = document.getElementById('tr-ov');
  if(!ov){ ov = document.createElement('div'); ov.id='tr-ov';
    ov.style.cssText='position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9500;display:flex;align-items:center;justify-content:center;padding:16px';
    document.body.appendChild(ov); }
  const _trT = (_tramData||[]).find(x=>String(titulo).indexOf(x['ID'])>=0);
  const _trSub = _trT ? [_trT['Tipo'], _trT['Res.'] ? 'Res. N° ' + _trT['Res.'] : 'Sol. N° ' + _trT['Solicitud'], _trT['Importador']].filter(Boolean).join(' · ') : '';
  const _trPeligro = /^Rechazar/.test(String(titulo));
  ov.innerHTML = `<div class="win" role="dialog" aria-modal="true" style="max-width:540px">
    <div class="win-h"><div><div class="win-t">${_trE(titulo)}</div>${_trSub ? `<div class="win-s">${_trE(_trSub)}</div>` : ''}</div>
      <button type="button" class="win-x" onclick="_trModalCerrar()" aria-label="Cerrar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button></div>
    <div class="win-b">${html}</div>
    <div class="win-f">
      <button class="btn btn-gh btn-sm" onclick="_trModalCerrar()">Cancelar</button><button class="btn ${_trPeligro ? 'btn-err' : 'btn-nv'} btn-sm" id="tr-ok">${_trE(lbl||'Aceptar')}</button></div></div>`;
  document.getElementById('tr-ok').onclick = onOk;
  ov.style.display='flex';
}
function _trModalCerrar(){ const ov=document.getElementById('tr-ov'); if(ov) ov.style.display='none'; }

function tramAprobar(id){
  const t = _tramData.find(x=>x['ID']===id); if(!t) return;
  const tieneRes = !!String(t['Res.']||'').trim(), ext = t['Tipo']==='Extensión de plazo';
  const nuevaIso = _trIso(t['Fecha Ingreso Nueva']) || (_trJ(t['Datos Nuevos']).fechaIngreso||'');
  const inp = 'style="width:100%;padding:6px 8px;border:1.5px solid var(--bd);border-radius:6px;font-size:12px;margin-top:3px"';
  const cuerpo = `<div style="display:grid;gap:10px;font-size:12px;text-align:left">
    ${ext?`<label>Vigencia final hasta (nuevo plazo)<input type="date" id="tr-vig" value="${_trE(nuevaIso)}" ${inp}></label>`:''}
    ${tieneRes?`<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label>N° Res. modificatoria (opcional)<input id="tr-resmod" ${inp}></label><label>Fecha Res. modificatoria<input type="date" id="tr-fresmod" ${inp}></label></div>
      <div class="cap-note">Si aún no se emite la resolución modificatoria, déjelo en blanco: el trámite queda "Pendiente Res. Modificatoria" y los cambios se aplican al registro recién cuando registre la resolución (use el anexo PDF para prepararla).</div>`:''}
    <label>Observaciones para el importador (opcional)<textarea id="tr-resp" rows="2" ${inp}></textarea></label></div>`;
  _trModal('Aprobar trámite '+id, cuerpo, async ()=>{
    const vig = ext ? (document.getElementById('tr-vig')||{}).value||'' : '';
    const resMod = tieneRes ? ((document.getElementById('tr-resmod')||{}).value||'').trim() : '';
    const fResMod = tieneRes ? (document.getElementById('tr-fresmod')||{}).value||'' : '';
    const resp = ((document.getElementById('tr-resp')||{}).value||'').trim();
    if(ext && !vig){ setS('Indique el nuevo plazo de vigencia.','warn'); return; }
    _trModalCerrar();
    const estado = (tieneRes && !resMod) ? 'Pendiente Res. Modificatoria' : 'Aprobado';
    setS('Aprobando trámite…','');
    try {
      const d = await _trPost({ action:'responderTramite', id, decision:'Aprobado', estado, respuesta: resp, notificar:false, usuario:(window._currentUser||{}).user||'' });
      if(!d.ok){ setS(d.error||'No se pudo aprobar el trámite.','err'); return; }
      t['Estado'] = estado; t['Respuesta SAG'] = resp;
      if(estado==='Pendiente Res. Modificatoria'){
        // Con resolución: los datos NO se aplican hasta registrar la Res. modificatoria.
        if(ext) t['_vigAprobada'] = vig;
        setS('Trámite aprobado. Queda "Pendiente Res. Modificatoria": use el anexo PDF para preparar la resolución.','ok');
        tramContarPendientes(); tramRender(); tramVer(id);
        _correoTramiteOutlook(t, 'Aprobado', estado, resp, 'Trámite aprobado.');
        return;
      }
      const alGuardar = { 'Estado':'Aplicado' };
      if(resMod) Object.assign(alGuardar, { 'Res. Modificatoria':resMod, 'Fecha Res. Modificatoria':_trFd(fResMod) });
      const extra = { vigencia: vig, resMod, fResMod };
      window._tramAplicando = { id, tipo:t['Tipo'], ref:(t['Res.']?'Res. '+t['Res.']:'Sol. '+t['Solicitud']), key:(t['Res.']||'sol:'+t['Solicitud']), alGuardar, extra };
      await tramAbrirRegistro(id, tt=>_tramAplicarAlFormulario(tt, extra));
      setS('Trámite aprobado. Revise los cambios aplicados y presione Guardar.','ok');
      tramContarPendientes();
      _correoTramiteOutlook(t, 'Aprobado', estado, resp, 'Trámite aprobado. Después revise los cambios aplicados y presione Guardar.');
    } catch(e){ setS('Error de conexión al aprobar el trámite.','err'); }
  }, 'Aprobar');
}

function tramRechazar(id){
  _trModal('Rechazar trámite '+id,
    `<div style="text-align:left;font-size:12px">Motivo del rechazo (se envía al importador)<textarea id="tr-motrech" rows="3" style="width:100%;padding:6px 8px;border:1.5px solid var(--bd);border-radius:6px;font-size:12px;margin-top:3px"></textarea></div>`,
    async ()=>{
      const m = ((document.getElementById('tr-motrech')||{}).value||'').trim();
      if(!m){ setS('Indique el motivo del rechazo.','warn'); return; }
      _trModalCerrar();
      try {
        const d = await _trPost({ action:'responderTramite', id, decision:'Rechazado', respuesta:m, notificar:false, usuario:(window._currentUser||{}).user||'' });
        if(!d.ok){ setS(d.error||'No se pudo rechazar.','err'); return; }
        setS('Trámite rechazado.','ok');
        const tR = _tramData.find(x=>x['ID']===id);
        await tramCargar(); tramVer(id);
        if(tR) _correoTramiteOutlook(tR, 'Rechazado', 'Rechazado', m, 'Trámite rechazado.');
      } catch(e){ setS('Error de conexión.','err'); }
    }, 'Rechazar');
}

function tramRegistrarResMod(id){
  const t = _tramData.find(x=>x['ID']===id); if(!t) return;
  const ext = t['Tipo']==='Extensión de plazo';
  const vigDef = t['_vigAprobada'] || _trIso(t['Fecha Ingreso Nueva']) || (_trJ(t['Datos Nuevos']).fechaIngreso||'');
  const inp = 'style="width:100%;padding:6px 8px;border:1.5px solid var(--bd);border-radius:6px;font-size:12px;margin-top:3px"';
  _trModal('Res. modificatoria · trámite '+id,
    `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;text-align:left"><label>N° Res. modificatoria<input id="tr-rm" ${inp}></label><label>Fecha<input type="date" id="tr-frm" ${inp}></label>
     ${ext?`<label style="grid-column:1/-1">Vigencia final hasta (nuevo plazo)<input type="date" id="tr-vig2" value="${_trE(vigDef)}" ${inp}></label>`:''}</div>
     <div class="cap-note" style="margin-top:8px">Se abrirá el registro con los cambios del trámite aplicados${ext?' (Vigencia Final Hasta)':' (Etapa I)'} y la Res. modificatoria en Etapa II. Revise y presione <b>Guardar</b>.</div>`,
    async ()=>{
      const rm = ((document.getElementById('tr-rm')||{}).value||'').trim(), frm = (document.getElementById('tr-frm')||{}).value||'';
      const vig = ext ? ((document.getElementById('tr-vig2')||{}).value||'') : '';
      if(!rm || !frm){ setS('Indique N° y fecha de la resolución modificatoria.','warn'); return; }
      if(ext && !vig){ setS('Indique el nuevo plazo de vigencia.','warn'); return; }
      _trModalCerrar();
      const extra = { vigencia: vig, resMod: rm, fResMod: frm };
      window._tramAplicando = { id, tipo:t['Tipo'], ref:(t['Res.']?'Res. '+t['Res.']:'Sol. '+t['Solicitud']), key:(t['Res.']||'sol:'+t['Solicitud']),
        alGuardar:{ 'Estado':'Aplicado', 'Res. Modificatoria':rm, 'Fecha Res. Modificatoria':_trFd(frm) }, extra };
      const ok = await tramAbrirRegistro(id, tt=>_tramAplicarAlFormulario(tt, extra));
      if(ok) setS('Cambios del trámite y Res. modificatoria cargados. Presione Guardar para completar el trámite.','ok');
    }, 'Continuar');
}

// Anexo PDF del trámite (comparación) — se genera en el servidor y se abre en otra pestaña
async function tramAnexo(id){
  const t = _tramData.find(x=>x['ID']===id); if(!t) return;
  if(t['Link Anexo']){ window.open(t['Link Anexo'], '_blank'); return; }
  const w = window.open('', '_blank');
  if(w) w.document.write('<p style="font-family:Arial;padding:24px">Generando anexo PDF…</p>');
  try {
    const d = await _trPost({ action:'generarAnexoTramite', id });
    if(!d.ok){ if(w) w.close(); setS(d.error||'No se pudo generar el anexo.','err'); return; }
    t['Link Anexo'] = d.url;
    if(w) w.location.href = d.url; else window.open(d.url,'_blank');
  } catch(e){ if(w) w.close(); setS('Error de conexión al generar el anexo.','err'); }
}

// Se llama después de un doSave exitoso: si el registro guardado es el del trámite en curso, lo marca.
async function tramAlGuardar(res, nsol){
  const a = window._tramAplicando; if(!a) return;
  const key = String(res||'').trim() || ('sol:'+String(nsol||'').trim());
  if(key !== a.key && !(a.key.indexOf('sol:')===0 && String(nsol)===a.key.slice(4))) return;
  if(!Object.keys(a.alGuardar||{}).length){ window._tramAplicando = null; return; }
  try {
    const d = await _trPost({ action:'actualizarTramite', id:a.id, campos:a.alGuardar });
    if(d.ok){ setS('Registro guardado y trámite '+a.id+' marcado como '+(a.alGuardar['Estado']||'actualizado')+'.','ok'); window._tramAplicando = null; }
  } catch(e){ /* se reintenta en el próximo guardado */ }
}

// ── Habilitación puntual de envío (recepción cerrada) — se usa desde Capacidad ──
async function habCargar(){
  const box = document.getElementById('hab-lista'); if(!box) return;
  try {
    const d = await _trPost({ action:'listarHabilitaciones' });
    if(!d.ok){ box.innerHTML = `<div class="cap-note">${_trE(d.error||'')}</div>`; return; }
    box.innerHTML = (d.habilitaciones||[]).length
      ? '<table class="cap-tbl"><tr><th>RUT</th><th>Importador</th><th>Hasta</th><th>Motivo</th><th></th></tr>' + d.habilitaciones.map(h=>`<tr><td class="m">${_trE(h.rut)}</td><td>${_trE(h.nombre)}</td><td class="m">${_trE(h.hasta)}</td><td>${_trE(h.motivo)}</td>
          <td><button class="btn btn-gh btn-sm" onclick="habGuardar('${_trE(h.rut)}',0)">Quitar</button></td></tr>`).join('') + '</table>'
      : '<div class="cap-note">No hay importadores habilitados.</div>';
  } catch(e){ box.innerHTML = '<div class="cap-note">Error de conexión.</div>'; }
}
async function habGuardar(rut, dias, motivo){
  rut = rut || (document.getElementById('hab-rut')||{}).value || '';
  if(dias===undefined) dias = +(document.getElementById('hab-dias')||{}).value || 7;
  if(motivo===undefined) motivo = ((document.getElementById('hab-motivo')||{}).value||'').trim();
  if(!rut.trim()){ setS('Indique el RUT del importador.','warn'); return; }
  if(dias>0 && !motivo){ setS('Indique el motivo de la habilitación.','warn'); return; }
  try {
    const d = await _trPost({ action:'habilitarEnvio', rut, dias, motivo });
    if(!d.ok){ setS(d.error||'No se pudo guardar.','err'); return; }
    setS(dias>0 ? 'Importador habilitado para enviar una solicitud hasta el '+d.hasta+'.' : 'Habilitación retirada.','ok');
    ['hab-rut','hab-motivo'].forEach(i=>{ const e=document.getElementById(i); if(e) e.value=''; });
    habCargar();
  } catch(e){ setS('Error de conexión.','err'); }
}

