// ══════════════════════════════════════════════════════════════════════
//  IMPORTADORES — Directorio (pestaña principal del módulo Importadores).
//  Datos de contacto desde la hoja Importadores; cuarentenas activas y en
//  trámite con la MISMA regla que Capacidad (_capRegistros): activa =
//  ingresada a la ECA, con cubículo y sin cierre; en trámite = sin ingreso,
//  sin cierre, resolución no vencida y fecha de ingreso/solicitud de los
//  últimos 180 días. «Acceso al portal» queda solo para administradores.
// ══════════════════════════════════════════════════════════════════════
let _impdFiltro = 'todos', _impdAbierto = '', _impdAccesos = null, _impdLista = [], _impdVista = [];
const _IMPD_CAMPOS = [
  {h:'Nombre', l:'Nombre', req:true, span:2}, {h:'RUT', l:'RUT'}, {h:'Telefono', l:'Teléfono'},
  {h:'Email', l:'Correo', span:2},
  {h:'Correo Pago SPS', l:'Aviso y pago de SPS · Para', span:2, hint:'Destinatario principal. Varios correos se separan con coma. Si está vacío, se usa el correo de la contraparte de importación del registro.'},
  {h:'CC Pago SPS', l:'Aviso y pago de SPS · Con copia (CC)', span:2, hint:'Opcional. Recibe copia del mismo aviso. Varios correos se separan con coma.'},
  {h:'Direccion', l:'Dirección', span:2}, {h:'Comuna', l:'Comuna'},
  {h:'Ciudad', l:'Ciudad'}, {h:'Región', l:'Región', span:2},
  {h:'Contraparte Importacion', l:'Representante (contraparte importación)', span:2},
  {h:'Tel Contraparte Importacion', l:'Teléfono representante'}, {h:'Email Contraparte Importacion', l:'Correo representante'},
  {h:'Contraparte Cuarentena', l:'Contraparte cuarentena', span:2},
  {h:'Tel Contraparte Cuarentena', l:'Teléfono contraparte cuarentena'}, {h:'Email Contraparte Cuarentena', l:'Correo contraparte cuarentena'}
];
function _impdNorm(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,''); }
function _impdRut(s){ return String(s||'').replace(/[^0-9kK]/g,'').toUpperCase().replace(/^0+/,''); }
function _impdPerm(k){ const p = window._currentPerms; return !p || !!p[k]; }
function _impdF(d){ return d ? String(d.getDate()).padStart(2,'0')+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+d.getFullYear() : '—'; }

function impTab(k){
  if(k === 'acc' && !_impdPerm('gestionar_usuarios')){ setS('Solo administradores pueden gestionar el acceso al portal.','warn'); k = 'dir'; }
  const d = $('imp-p-dir'), a = $('imp-p-acc'); if(!d || !a) return;
  d.hidden = (k !== 'dir'); a.hidden = (k !== 'acc');
  document.querySelectorAll('#imp-tabs .tab').forEach(b=>b.classList.toggle('active', b.dataset.k === k));
  const tA = $('imp-tab-acc'); if(tA) tA.classList.toggle('perm-hidden', !_impdPerm('gestionar_usuarios'));
  const ver = (id, on)=>{ const x=$(id); if(x) x.style.display = on ? '' : 'none'; };
  ver('imp-btn-act-acc', k === 'acc');
  ver('imp-btn-excel', k === 'dir');
  ver('imp-btn-nuevo', k === 'dir' && !(window._currentPerms && window._currentPerms.solo_consulta));
  if(k === 'acc'){ try{ cargarImportadoresAcceso(); }catch(e){} try{ habCargar(); }catch(e){} }
  else impdRender();
}

// Cuentas del portal (solo administradores): RUT normalizado → activo.
async function _impdCargarAccesos(){
  if(!_impdPerm('gestionar_usuarios') || _impdAccesos) return;
  try {
    const resp = await fetch(_PORTAL_ENDPOINT, { method:'POST', body: JSON.stringify({ action:'listarAccesos', adminToken:_ADMIN_TOKEN }) });
    const data = await resp.json();
    if(!data.ok) return;
    _impdAccesos = {};
    (data.importadores||[]).forEach(i=>{ _impdAccesos[_impdRut(i.rut)] = i.activo === 'SI'; });
    if($('imp-p-dir') && !$('imp-p-dir').hidden) impdRender();
  } catch(e){}
}

function _impdDatos(){
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const limite = new Date(hoy.getTime() - 180*864e5);
  const anio = +((document.getElementById('cap-anio')||{}).value) || 0;
  const t = v => String(v==null?'':v).trim();
  const lista = (refImportadores||[]).filter(r=>t(r['Nombre'])).map(r=>({
    nom:t(r['Nombre']), rut:t(r['RUT']), tel:t(r['Telefono']), mail:t(r['Email']),
    pagoSps:(typeof cmailPagoDe==='function' && cmailPagoDe(t(r['Nombre']), t(r['RUT']))) || t(r['Correo Pago SPS']),
    pagoSpsCc:(typeof cmailPagoCcDe==='function' && cmailPagoCcDe(t(r['Nombre']), t(r['RUT']))) || t(r['CC Pago SPS']),
    dir:t(r['Direccion']), comuna:t(r['Comuna']), ciudad:t(r['Ciudad']), region:t(r['Región']),
    rep:t(r['Contraparte Importacion']), repTel:t(r['Tel Contraparte Importacion']), repMail:t(r['Email Contraparte Importacion']),
    cq:t(r['Contraparte Cuarentena']), cqTel:t(r['Tel Contraparte Cuarentena']), cqMail:t(r['Email Contraparte Cuarentena']),
    enHoja:true, activas:[], tramite:[], total:0, repDet:''
  }));
  const porRut = {}, porNom = {};
  lista.forEach(x=>{ const k=_impdRut(x.rut); if(k && !porRut[k]) porRut[k]=x; const n=_impdNorm(x.nom); if(n && !porNom[n]) porNom[n]=x; });
  const regs = (typeof gsData!=='undefined' && gsData && gsData.length && typeof _capRegistros==='function') ? _capRegistros() : [];
  regs.forEach(g=>{
    let rut = '', rep = '';
    for(const r of g.filas){ if(!rut) rut = t(r['Rut']); if(!rep) rep = t(r['Representante']); if(rut && rep) break; }
    let x = porRut[_impdRut(rut)] || porNom[_impdNorm(g.imp)];
    if(!x){
      if(!g.imp) return;
      // Importador que aparece en Detalle pero no en la hoja Importadores.
      x = { nom:g.imp, rut, tel:'', mail:'', pagoSps:'', pagoSpsCc:'', dir:'', comuna:'', ciudad:'', region:'', rep:'', repTel:'', repMail:'', cq:'', cqTel:'', cqMail:'',
        enHoja:false, activas:[], tramite:[], total:0, repDet:'' };
      lista.push(x); if(_impdRut(rut)) porRut[_impdRut(rut)] = x; porNom[_impdNorm(g.imp)] = x;
    }
    x.total++;
    if(rep) x.repDet = rep;
    if(!x.rut && rut) x.rut = rut;
    if(g.cerrado || g.filtro) return;
    if(g.ing && g.cubs.length && (!anio || g.ing.getFullYear() >= anio)) x.activas.push(g);
    else if(!g.ing && _capNorm(g.estadoRes) !== 'vencida'){
      const ref = g.fIng || g.fSolicitud;
      if(!ref || ref >= limite) x.tramite.push(g);
    }
  });
  lista.forEach(x=>{
    x.incompleta = !x.tel || !x.dir || !x.rep;
    x.portal = _impdAccesos ? (_impdAccesos.hasOwnProperty(_impdRut(x.rut)) ? (_impdAccesos[_impdRut(x.rut)] ? 'si' : 'inactivo') : 'no') : '';
    x.id = _impdNorm(x.nom) + '|' + _impdRut(x.rut);
  });
  lista.sort((a,b)=>b.activas.length-a.activas.length || b.tramite.length-a.tramite.length || a.nom.localeCompare(b.nom,'es'));
  return lista;
}

function impdFiltrar(k){ _impdFiltro = (_impdFiltro === k ? 'todos' : k); const s=$('impd-cuar'); if(s) s.value = ['activas','tramite','sin'].includes(_impdFiltro) ? _impdFiltro : ''; impdRender(); }
function impdToggle(id){ _impdAbierto = (_impdAbierto === id ? '' : id); impdRender(); }
function impdLimpiar(){ ['impd-q','impd-cuar','impd-reg','impd-portal'].forEach(i=>{ const e=$(i); if(e) e.value=''; }); _impdFiltro='todos'; impdRender(); }

function impdRender(){
  const box = $('imp-p-dir'); if(!box) return;
  const e = _tdmEsc;
  if(!(refImportadores||[]).length && !(typeof gsData!=='undefined' && gsData && gsData.length)){
    box.innerHTML = '<div class="al-vacio">Conecte Google Sheets para ver el directorio.</div>';
    try{ if(typeof loadRefData==='function') loadRefData().then(()=>{ if((refImportadores||[]).length) impdRender(); }); }catch(err){}
    return;
  }
  _impdCargarAccesos();
  const foco = document.activeElement && document.activeElement.id === 'impd-q';
  const caret = foco ? document.activeElement.selectionStart : 0;
  // Conserva los valores de los filtros entre renders.
  const val = id => ((document.getElementById(id)||{}).value||'');
  const q = val('impd-q'), selC = val('impd-cuar'), selR = val('impd-reg'), selP = val('impd-portal');
  if(selC) _impdFiltro = selC; else if(['activas','tramite','sin'].includes(_impdFiltro)) _impdFiltro = 'todos';
  _impdLista = _impdDatos();
  const L = _impdLista;
  const nAct = L.filter(x=>x.activas.length).length, nCuar = L.reduce((a,x)=>a+x.activas.length,0);
  const nTra = L.filter(x=>x.tramite.length).length, nInc = L.filter(x=>x.incompleta).length;
  const regiones = [...new Set(L.map(x=>x.region).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
  const qn = _impdNorm(q), qr = _impdRut(q);
  const V = _impdVista = L.filter(x=>{
    if(qn && !( _impdNorm([x.nom,x.rep,x.repDet,x.cq,x.comuna,x.ciudad,x.mail].join(' ')).includes(qn) || (qr.length>=4 && _impdRut(x.rut).includes(qr)) )) return false;
    if(_impdFiltro==='activas' && !x.activas.length) return false;
    if(_impdFiltro==='tramite' && !x.tramite.length) return false;
    if(_impdFiltro==='sin' && (x.activas.length || x.tramite.length)) return false;
    if(_impdFiltro==='incompleta' && !x.incompleta) return false;
    if(selR && x.region !== selR) return false;
    if(selP && x.portal !== selP) return false;
    return true;
  });
  const kpi = (k, l, n, s, cls)=>`<button type="button" class="cond-kpi${_impdFiltro===k?' on':''}${cls?' '+cls:''}" onclick="impdFiltrar(${jsq(k)})"><span class="l">${l}</span><span class="n">${n}</span><span class="s">${s}</span></button>`;
  const opt = (v, l, cur)=>`<option value="${e(v)}"${cur===v?' selected':''}>${e(l)}</option>`;
  const conPortal = !!_impdAccesos;
  const edita = !(window._currentPerms && window._currentPerms.solo_consulta);
  const falta = '<span class="impd-falta">Falta</span>';
  let h = `<div class="cond-kpis">
    ${kpi('todos','Importadores', L.length, 'en la hoja Importadores' + (L.some(x=>!x.enHoja) ? ' y en Detalle' : ''))}
    ${kpi('activas','Con cuarentenas activas', nAct, nCuar + ' cuarentena' + (nCuar===1?'':'s') + ' en la ECA')}
    ${kpi('tramite','Con solicitudes en trámite', nTra, 'resolución sin ingreso de material')}
    ${kpi('incompleta','Ficha incompleta', nInc, 'sin teléfono, dirección o representante', 'impd-kpi-warn')}
  </div>
  <div class="impd-filtros">
    <label class="impd-q">Buscar<input type="search" id="impd-q" value="${e(q)}" placeholder="Nombre, RUT, representante o comuna" oninput="clearTimeout(window._impdT);window._impdT=setTimeout(impdRender,250)" autocomplete="off"></label>
    <label>Cuarentenas<select id="impd-cuar" onchange="impdRender()">${opt('','Todas',selC)}${opt('activas','Con activas',selC)}${opt('tramite','Con solicitudes en trámite',selC)}${opt('sin','Sin cuarentenas activas',selC)}</select></label>
    <label>Región<select id="impd-reg" onchange="impdRender()">${opt('','Todas',selR)}${regiones.map(r=>opt(r,r,selR)).join('')}</select></label>
    ${conPortal ? `<label>Portal<select id="impd-portal" onchange="impdRender()">${opt('','Todos',selP)}${opt('si','Con acceso',selP)}${opt('inactivo','Acceso inactivo',selP)}${opt('no','Sin cuenta',selP)}</select></label>` : ''}
    <button type="button" class="btn btn-gh btn-sm" onclick="impdLimpiar()">Limpiar</button>
  </div>
  <div class="impd-info"><strong>${V.length} importador${V.length===1?'':'es'}</strong> <span>· ordenados por cuarentenas activas${_impdFiltro==='incompleta'?' · solo fichas incompletas':''}</span></div>
  <div class="tbl-wrap impd-wrap"><table class="tbl impd-tbl"><thead><tr>
    <th>Importador</th><th>RUT</th><th>Representante</th><th>Teléfono</th><th>Dirección</th><th>Correo pago SPS</th><th>Cuarentenas</th>${conPortal?'<th>Portal</th>':''}<th style="width:40px"><span class="sr-only">Abrir</span></th>
  </tr></thead><tbody>`;
  if(!V.length) h += `<tr><td colspan="${conPortal?9:8}" class="al-vacio">Ningún importador coincide con los filtros.</td></tr>`;
  V.forEach(x=>{
    const ab = _impdAbierto === x.id;
    const idq = e(x.id).replace(/'/g,'&#39;');
    const rep = x.rep || (x.repDet ? `${e(x.repDet)} <span class="impd-sub">según Detalle</span>` : '');
    const chip = x.activas.length
      ? `<span class="impd-chip act">${x.activas.length} activa${x.activas.length===1?'':'s'}</span>`
      : `<span class="impd-chip sin">Sin activas</span>`;
    const portal = !conPortal ? '' : `<td class="impd-portal ${x.portal}"><span class="dot"></span>${x.portal==='si'?'Con acceso':x.portal==='inactivo'?'Inactivo':'Sin cuenta'}</td>`;
    h += `<tr class="impd-r${ab?' on':''}" onclick="impdToggle(${jsq(idq)})">
      <td><span class="impd-nom">${e(x.nom)}</span>${x.mail?`<span class="impd-sub">${e(x.mail)}</span>`:''}${x.enHoja?'':'<span class="impd-sub impd-falta">No está en la hoja Importadores</span>'}</td>
      <td class="mono nw">${x.rut?e(x.rut):falta}</td>
      <td>${x.rep?e(x.rep):(rep||falta)}</td>
      <td class="mono nw">${x.tel?e(x.tel):falta}</td>
      <td>${x.dir?`<span>${e(x.dir)}</span>`:falta}${(x.comuna||x.region)?`<span class="impd-sub">${e([x.comuna||x.ciudad, x.region].filter(Boolean).join(' · '))}</span>`:''}</td>
      <td class="mono" style="font-size:12px">${x.pagoSps?e(x.pagoSps.split(/\s*,\s*/).join(', ')):'<span class="impd-sub">—</span>'}${x.pagoSpsCc?`<span class="impd-sub">CC: ${e(x.pagoSpsCc.split(/\s*,\s*/).join(', '))}</span>`:''}</td>
      <td class="nw">${chip}${x.tramite.length?`<span class="impd-tra">${x.tramite.length} en trámite</span>`:''}</td>
      ${portal}
      <td style="text-align:center"><button type="button" class="impd-chev" aria-expanded="${ab}" aria-label="${ab?'Cerrar':'Ver'} ficha de ${e(x.nom)}" onclick="event.stopPropagation();impdToggle(${jsq(idq)})"><svg class="ic" aria-hidden="true"><use href="#i-chev-${ab?'d':'r'}"/></svg></button></td>
    </tr>`;
    if(ab) h += `<tr class="impd-det"><td colspan="${conPortal?9:8}">${_impdDetalleHtml(x, edita)}</td></tr>`;
  });
  h += '</tbody></table></div>';
  box.innerHTML = h;
  if(foco){ const qi = $('impd-q'); if(qi){ qi.focus(); try{ qi.setSelectionRange(caret, caret); }catch(err){} } }
}

function _impdDetalleHtml(x, edita){
  const e = _tdmEsc;
  const contacto = (tit, n, tel, mail)=>`<div class="impd-ct"><span class="impd-sub">${tit}</span><b>${n?e(n):'<span class="impd-falta">Sin registrar</span>'}</b>${(tel||mail)?`<span class="mono impd-ct-d">${e([tel,mail].filter(Boolean).join(' · '))}</span>`:''}</div>`;
  const idq = e(x.id).replace(/'/g,'&#39;');
  const filas = x.activas.map(g=>({g, est:'Activa'})).concat(x.tramite.map(g=>({g, est:'En trámite'})));
  const esp = g=>{ try{ return _especiesConsolidadas(g.filas[0]) || ''; }catch(err){ return ''; } };
  let t = '';
  if(filas.length){
    t = `<table class="impd-sub-tbl"><thead><tr><th>Res. / Sol.</th><th>Especie</th><th>Cubículo</th><th>Ingreso</th><th>Levant. aprox.</th><th>Estado</th></tr></thead><tbody>` +
      filas.map(({g,est})=>`<tr><td class="nw"><button type="button" class="impd-link" onclick="capAbrir(${jsq(g.res?'R'+(g.res):'S'+(g.sol))})">${g.res?'Res. '+e(g.res):'Sol. '+e(g.sol)}</button></td>
        <td class="it">${e(esp(g))}</td><td class="mono">${e(g.cubs.join(', ')||'—')}</td>
        <td class="mono">${g.ing?_impdF(g.ing):(g.fIng?'asig. '+_impdF(g.fIng):'—')}</td><td class="mono">${_impdF(g.lev)}</td>
        <td><span class="impd-chip ${est==='Activa'?'act':'tra'}">${est}</span></td></tr>`).join('') + '</tbody></table>';
  } else t = '<div class="impd-vacio">Sin cuarentenas activas ni solicitudes en trámite.' + (x.total ? ' ' + x.total + ' registro' + (x.total===1?'':'s') + ' históricos.' : '') + '</div>';
  return `<div class="impd-det-in">
    <div class="impd-det-c">
      <div class="impd-h">Contactos</div>
      ${contacto('Empresa', x.nom, x.tel, x.mail)}
      ${contacto('Aviso y pago de SPS · Para', x.pagoSps ? 'Correo propio del importador' : 'Usa el correo del registro (contraparte de importación)', '', x.pagoSps)}
      ${x.pagoSpsCc ? contacto('Aviso y pago de SPS · Con copia (CC)', 'Copia al importador', '', x.pagoSpsCc) : ''}
      ${contacto('Representante (contraparte importación)', x.rep || x.repDet, x.repTel, x.repMail)}
      ${contacto('Contraparte cuarentena', x.cq, x.cqTel, x.cqMail)}
      <div class="impd-acc">
        ${edita ? `<button type="button" class="btn btn-gh btn-sm" onclick="impdEditar(${jsq(idq)})">${x.enHoja?'Editar datos':'Agregar a la hoja'}</button>` : ''}
        <button type="button" class="btn btn-gh btn-sm" onclick="impdVerBusqueda(${jsq(idq)})">Ver todas en Búsqueda</button>
        ${_impdPerm('gestionar_usuarios') ? `<button type="button" class="btn btn-gh btn-sm" onclick="impdHabilitar(${jsq(idq)})">Habilitar envío</button>` : ''}
      </div>
    </div>
    <div class="impd-det-q">
      <div class="impd-h">Cuarentenas activas · ${x.activas.length}${x.tramite.length?` <span class="impd-tra-h">· ${x.tramite.length} en trámite</span>`:''}</div>
      ${t}
    </div>
  </div>`;
}

function _impdPorId(id){ return _impdLista.find(x=>x.id === id); }

function impdVerBusqueda(id){
  const x = _impdPorId(id); if(!x) return;
  goStage('hist');
  setTimeout(()=>{ try{ showPanelTab(1); const i=$('pb-q'); if(i){ i.value = x.nom; } _pbBuscarYa(); }catch(err){} }, 120);
}

function impdHabilitar(id){
  const x = _impdPorId(id); if(!x) return;
  impTab('acc');
  const r = $('hab-rut'); if(r) r.value = x.rut || '';
  const m = $('hab-motivo'); if(m){ m.value = ''; m.focus(); }
  if(!x.rut) setS('Este importador no tiene RUT registrado; complételo antes de habilitar.','warn');
}

// ── Editar / agregar importador (escribe en la hoja Importadores por encabezado) ──
function impdNuevo(){ impdEditar(null); }
function impdEditar(id){
  const x = id ? _impdPorId(id) : null;
  const e = _tdmEsc;
  const val = {
    'Nombre':x?x.nom:'', 'RUT':x?x.rut:'', 'Telefono':x?x.tel:'', 'Email':x?x.mail:'', 'Correo Pago SPS':x?x.pagoSps:'', 'CC Pago SPS':x?x.pagoSpsCc:'', 'Direccion':x?x.dir:'',
    'Comuna':x?x.comuna:'', 'Ciudad':x?x.ciudad:'', 'Región':x?x.region:'',
    'Contraparte Importacion':x?(x.rep||x.repDet):'', 'Tel Contraparte Importacion':x?x.repTel:'', 'Email Contraparte Importacion':x?x.repMail:'',
    'Contraparte Cuarentena':x?x.cq:'', 'Tel Contraparte Cuarentena':x?x.cqTel:'', 'Email Contraparte Cuarentena':x?x.cqMail:''
  };
  const regiones = [...new Set(_impdLista.map(i=>i.region).filter(Boolean))];
  const html = `<div class="impd-form">
    ${_IMPD_CAMPOS.map((c,i)=>`<label class="${c.span===2?'s2':''}"><span>${e(c.l)}${c.req?' <span style="color:#C81E24">*</span>':''}</span><input id="impd-f${i}" value="${e(val[c.h]||'')}"${c.h==='Región'?' list="impd-reg-dl"':''}${/Email/.test(c.h)?' type="email"':''} autocomplete="off">${c.hint?`<small class="impd-sub" style="font-weight:400">${e(c.hint)}</small>`:''}</label>`).join('')}
    <datalist id="impd-reg-dl">${regiones.map(r=>`<option value="${e(r)}">`).join('')}</datalist>
  </div>
  ${x && x.enHoja ? '<div class="impd-nota">Cambiar el nombre aquí no modifica las cuarentenas ya registradas en Detalle; esas conservan el nombre con que se ingresaron.</div>' : ''}
  <div id="impd-f-err" class="impd-nota err" hidden></div>`;
  showModalHtml(x ? (x.enHoja ? 'Editar importador' : 'Agregar importador a la hoja') : 'Nuevo importador', html, ()=>_impdGuardar(x && x.enHoja ? x.nom : null), 'Guardar', 'btn-nv');
  setTimeout(()=>{ try{ attachRutFormatter('impd-f1'); }catch(err){} const f=$('impd-f0'); if(f) f.focus(); }, 60);
}

function _impdCol(n){ let s=''; n++; while(n>0){ const m=(n-1)%26; s=String.fromCharCode(65+m)+s; n=Math.floor((n-1)/26); } return s; }

async function _impdGuardar(nombreOriginal){
  const err = $('impd-f-err'), btn = $('m-ok');
  const msg = t=>{ if(err){ err.textContent = t; err.hidden = false; } };
  const campos = {};
  _IMPD_CAMPOS.forEach((c,i)=>{ campos[c.h] = String(($('impd-f'+i)||{}).value||'').trim(); });
  if(!campos['Nombre']) return msg('Indique el nombre del importador.');
  if(typeof cmailValidar==='function'){
    const rot = {'Correo Pago SPS':'Aviso y pago de SPS (Para)', 'CC Pago SPS':'Aviso y pago de SPS (CC)'};
    for(const h of Object.keys(rot)){
      if(!campos[h]) continue;
      const vc = cmailValidar(campos[h]);
      if(!vc.ok) return msg(rot[h] + ': correo no válido (' + vc.malos.join(', ') + ').');
      campos[h] = vc.lista.join(', ');
    }
  }
  try {
    if(btn){ btn.disabled = true; btn.textContent = 'Guardando…'; }
    await ensureToken();
    if(typeof cmailAsegurarColumnaPago==='function') await cmailAsegurarColumnaPago();   // agrega «Correo Pago SPS» al final si falta
    const rango = encodeURIComponent(SHEET_IMPORTADORES + '!A1:AZ');
    const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${rango}`, { headers:{ Authorization:`Bearer ${accessToken}` } });
    if(!r.ok) throw new Error('No se pudo leer la hoja Importadores ('+r.status+').');
    const vals = (await r.json()).values || [];
    const hdr = (vals[0]||[]).map(x=>String(x||'').trim());
    let ultima = hdr.length - 1; while(ultima>=0 && !hdr[ultima]) ultima--;
    const iNom = hdr.indexOf('Nombre');
    if(iNom < 0) throw new Error('La hoja Importadores no tiene la columna «Nombre».');
    const faltan = _IMPD_CAMPOS.filter(c=>hdr.indexOf(c.h) < 0).map(c=>c.h);
    if(faltan.length) throw new Error('Faltan columnas en la hoja Importadores: ' + faltan.join(', ') + '.');
    let fila = -1;
    if(nombreOriginal){
      fila = vals.findIndex((row,i)=>i>0 && _impdNorm(row[iNom])===_impdNorm(nombreOriginal));
      if(fila < 0) throw new Error('No se encontró «'+nombreOriginal+'» en la hoja Importadores. Actualice e intente de nuevo.');
    }
    const dup = vals.findIndex((row,i)=>i>0 && i!==fila && _impdNorm(row[iNom])===_impdNorm(campos['Nombre']));
    if(dup > 0) throw new Error('Ya existe un importador con ese nombre en la fila ' + (dup+1) + '.');
    const iRut = hdr.indexOf('RUT');
    if(campos['RUT'] && iRut >= 0){
      const dr = vals.findIndex((row,i)=>i>0 && i!==fila && _impdRut(row[iRut]) && _impdRut(row[iRut])===_impdRut(campos['RUT']));
      if(dr > 0) throw new Error('El RUT ya está registrado para «' + (vals[dr][iNom]||'') + '» (fila ' + (dr+1) + ').');
    }
    const row = [];
    for(let i=0;i<=ultima;i++) row[i] = (fila>0 && vals[fila][i]!=null) ? vals[fila][i] : '';
    hdr.forEach((hh,i)=>{ if(i<=ultima && Object.prototype.hasOwnProperty.call(campos, hh)) row[i] = campos[hh]; });
    let resp;
    if(fila > 0){
      const rg = encodeURIComponent(`${SHEET_IMPORTADORES}!A${fila+1}:${_impdCol(ultima)}${fila+1}`);
      resp = await fetch(`${BASE_URL}/${GS.sheetId}/values/${rg}?valueInputOption=RAW`, { method:'PUT',
        headers:{ Authorization:`Bearer ${accessToken}`, 'Content-Type':'application/json' }, body: JSON.stringify({ values:[row] }) });
    } else {
      const rg = encodeURIComponent(`${SHEET_IMPORTADORES}!A:${_impdCol(ultima)}`);
      resp = await fetch(`${BASE_URL}/${GS.sheetId}/values/${rg}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { method:'POST',
        headers:{ Authorization:`Bearer ${accessToken}`, 'Content-Type':'application/json' }, body: JSON.stringify({ values:[row] }) });
    }
    if(!resp.ok) throw new Error('Error ' + resp.status + ' al guardar en la hoja.');
    closeModal();
    setS((fila>0 ? 'Importador actualizado: ' : 'Importador agregado: ') + campos['Nombre'] + '.', 'ok');
    _refLoaded = false;
    try{ await loadRefData(); }catch(e2){}
    try{ if(typeof cmailCargarPago==='function') await cmailCargarPago(true); }catch(e3){}
    _impdAbierto = _impdNorm(campos['Nombre']) + '|' + _impdRut(campos['RUT']);
    impdRender();
  } catch(ex){
    msg(ex.message || String(ex));
    if(btn){ btn.disabled = false; btn.textContent = 'Guardar'; }
  }
}

function impdExcel(){
  if(typeof XLSX==='undefined'){ setS('Librería Excel no disponible.','warn'); return; }
  if(!_impdVista.length){ impdRender(); }
  const V = _impdVista; if(!V.length){ setS('No hay importadores para exportar.','warn'); return; }
  const aoa = [['Importador','RUT','Teléfono','Correo','Correo pago SPS','CC pago SPS','Dirección','Comuna','Ciudad','Región','Representante','Tel. representante','Correo representante','Contraparte cuarentena','Tel. contraparte cuarentena','Correo contraparte cuarentena','Cuarentenas activas','Res./Sol. activas','En trámite','Res./Sol. en trámite'].concat(_impdAccesos?['Portal']:[])];
  const ids = l=>l.map(g=>g.res?g.res:('Sol. '+g.sol)).join(', ');
  V.forEach(x=>aoa.push([x.nom,x.rut,x.tel,x.mail,x.pagoSps,x.pagoSpsCc,x.dir,x.comuna,x.ciudad,x.region,x.rep||x.repDet,x.repTel,x.repMail,x.cq,x.cqTel,x.cqMail,
    x.activas.length, ids(x.activas), x.tramite.length, ids(x.tramite)].concat(_impdAccesos?[x.portal==='si'?'Con acceso':x.portal==='inactivo'?'Inactivo':'Sin cuenta']:[])));
  const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [36,14,16,28,30,30,34,16,16,16,28,16,28,28,16,28,10,30,10,30,12].map(w=>({wch:w}));
  XLSX.utils.book_append_sheet(wb, ws, 'Importadores');
  const n = new Date(), p = v=>String(v).padStart(2,'0');
  XLSX.writeFile(wb, `Importadores_ECA_${n.getFullYear()}${p(n.getMonth()+1)}${p(n.getDate())}.xlsx`);
}

function impAbrir(){
  const t = document.querySelector('#imp-tabs .tab.active');
  impTab(t && t.dataset.k === 'acc' && _impdPerm('gestionar_usuarios') ? 'acc' : 'dir');
}

