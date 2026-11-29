(function(){
  const MODS=[
    {num:'I',group:'Etapa',stage:1,name:'Solicitud',desc:'Ingreso de la solicitud de cuarentena del importador.'},
    {num:'II',group:'Etapa',stage:2,name:'Resolución',desc:'Emisión y registro de la resolución.'},
    {num:'III',group:'Etapa',stage:3,name:'Ingreso ECA',desc:'Recepción del material, injertación y ubicación en cubículo.'},
    {num:'IV',group:'Etapa',stage:4,name:'Análisis',desc:'Análisis virológico, bacteriológico y otros.'},
    {num:'V',group:'Etapa',stage:5,name:'Cobro',desc:'Cálculo y registro de cobros.'},
    {num:'VI',group:'Etapa',stage:6,name:'Recuento',desc:'Recuento de plantas por cubículo.'},
    {num:'VII',group:'Etapa',stage:7,name:'Término',desc:'Cierre y liberación del material.'},
    {num:'B',group:'Campo',stage:'bitacora',name:'Bitácora',desc:'Labores por cubículo y resumen de todas las cuarentenas.'},
    {num:'V',group:'Campo',stage:'voz',name:'Propuestas de Voz',desc:'Registros dictados pendientes de revisión.'},
    {num:'C',group:'Admin',stage:'config',name:'Configuración',desc:'Conexiones, API y parámetros del sistema.'},
    {num:'U',group:'Admin',stage:'usuarios',name:'Gestionar Usuarios',desc:'Usuarios, roles y permisos.'},
    {num:'I',group:'Admin',stage:'importadores',name:'Importadores',desc:'Directorio, cuarentenas activas y acceso al portal.'}
  ];
  const CONS=[
    {num:'H',stage:'hist',name:'Panel / Búsqueda',desc:'Buscar solicitudes'},
    {num:'A',stage:'alerts',name:'Alertas',desc:'Plazos y hallazgos'},
    {num:'K',stage:'capacidad',name:'Capacidad',desc:'Cubículos libres y proyección'},
    {num:'Q',stage:'consultas',name:'Consultas rápidas',desc:'Liberaciones, espacio, muestreo y registros por período'},
    {num:'T',stage:'tramites',name:'Trámites',desc:'Correcciones, modificaciones y extensiones'},
    {num:'S',stage:'seguimiento',name:'Seguimiento de muestreo',desc:'Muestreos, cambios de condición y programación'},
    {num:'G',stage:'seggeneral',name:'Seguimiento General',desc:'Estado de cada solicitud por etapa (I–VII)'},
    {num:'R',stage:'requisitos',name:'Requisitos fitosanitarios',desc:'Plagas exigidas por hospedero y origen'},
    {num:'P',stage:'pesticidas',name:'Pesticidas',desc:'Productos, rotación y calendario de aplicaciones'}
  ];
  function allowed(s){
    const p=window._currentPerms; if(!p) return true;
    const m={hist:(p.ver_panel||p.ver_busqueda),alerts:p.ver_alertas,capacidad:p.ver_alertas,consultas:(p.ver_panel||p.ver_busqueda||p.ver_alertas),tramites:(p.ver_panel||p.ver_busqueda),seggeneral:(p.ver_panel||p.ver_busqueda),requisitos:(p.ver_panel||p.ver_busqueda),pesticidas:(p.ver_panel||p.ver_busqueda),
      1:p.editar_e1,2:p.editar_e2,3:p.editar_e3,4:p.editar_e4,5:p.editar_e5,6:p.editar_e6,7:p.editar_e7,
      config:p.ver_config,usuarios:p.gestionar_usuarios,importadores:p.gestionar_usuarios};
    return m.hasOwnProperty(s)?!!m[s]:true;
  }
  window._ihAllowed=allowed;
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const ROLES={admin:'Administrador',usuario_basico:'Usuario básico'};
  window.abrirDesdeInicio=function(s){
    ocultarInicio();
    if(s==='alerts'){goStage('alerts');try{buildAlerts();renderAlertsStage();}catch(e){}}
    else if(s==='importadores'){goStage('importadores');}
    else goStage(s);
    window.scrollTo(0,0);
  };
  const _goStage=window.goStage;
  window.goStage=function(n){
    const r=_goStage.apply(this,arguments);
    try{const nav=document.getElementById('nav-'+((typeof currentStage!=='undefined'&&currentStage!=null)?currentStage:n));
      const lbl=document.getElementById('ab-sec');
      if(lbl&&nav){const num=nav.querySelector('.sb-num');lbl.textContent=(num?num.textContent+' · ':'')+nav.textContent.replace(num?num.textContent:'','').trim();}}catch(e){}
    syncBar();
    try{ renderEtapasBar(); }catch(e){}
    return r;
  };
  function yrOf(v){return (typeof fmtD==='function'?fmtD(v||''):String(v||'')).substring(0,4);}
  window.cargarDesdeBarra=async function(){
    if(!gsData.length){setS('Conecte Google Sheets.','warn');return;}
    if(typeof currentStage!=='undefined' && currentStage==='seggeneral'){ sggBuscar(); return; }
    const res=(document.getElementById('abf-res').value||'').trim();
    const sol=(document.getElementById('abf-sol').value||'').trim();
    const yr=(document.getElementById('abf-anio').value||'').trim();
    if(!res&&!sol){setS('Ingrese N° de Resolución o de Solicitud.','warn');return;}
    let groups={};
    if(res){
      gsData.forEach(r=>{ if(String(r['Res.']||'').trim()!==res) return;
        const y=yrOf(r['Fecha Res.']); if(yr&&y&&y!==yr) return;
        (groups['R|'+y]=groups['R|'+y]||[]).push(r); });
    } else {
      gsData.forEach(r=>{ if(String(r['Solicitud']||'').trim()!==sol) return;
        const y=yrOf(r['Fecha Solicitud']||r['Fecha Recepcion']); if(yr&&y&&y!==yr) return;
        const rr=String(r['Res.']||'').trim();
        const k=rr?('R|'+rr+'|'+yrOf(r['Fecha Res.'])):('S|'+y);
        (groups[k]=groups[k]||[]).push(r); });
      // solicitudes con resolución: cargar todas las filas de esa resolución
      Object.keys(groups).forEach(k=>{ if(k[0]!=='R') return; const [,rr,ry]=k.split('|');
        groups[k]=gsData.filter(x=>String(x['Res.']||'').trim()===rr&&(!ry||yrOf(x['Fecha Res.'])===ry)); });
    }
    let keys=Object.keys(groups);
    if(!keys.length && yr){ const ops=_buscarRegistrosPorNumero(res||sol, res?'res':'sol', ''); if(ops.length){ setS('No hay '+(res?'Res. '+res:'Sol. '+sol)+' del año '+yr+'; se muestran los registros con ese número.','warn'); if(ops.length===1){ groups={x:ops[0].rows}; keys=['x']; } else { const st0=(typeof currentStage!=='undefined')?currentStage:undefined; _elegirRegistro(ops, async o=>{ try{ await cargarFilaMulti(o.rows); }catch(e){} if(st0!==undefined&&currentStage!==st0) goStage(st0); }); return; } } }
    if(!keys.length){setS('Sin registros para '+(res?'Res. '+res:'Solicitud '+sol)+(yr?' ('+yr+')':'')+'.','warn');return;}
    const st=(typeof currentStage!=='undefined')?currentStage:undefined;
    // Mismo N° en distintos años (o una Res. y una Sol. sin resolución): se pregunta cuál.
    if(keys.length>1){
      const ops=_buscarRegistrosPorNumero(res||sol, res?'res':'sol', yr);
      if(ops.length>1){ _elegirRegistro(ops, async o=>{ try{ await cargarFilaMulti(o.rows); }catch(e){ setS('Error al cargar el registro.','warn'); return; } if(st!==undefined&&currentStage!==st) goStage(st); }); return; }
    }
    try{ await cargarFilaMulti(groups[keys[0]]); }catch(e){ setS('Error al cargar el registro.','warn'); return; }
    // En la Bitácora, cargar una Res./Sol. deja la vista filtrada a ese expediente.
    if(st==='bitacora'){ try{ _bitacoraAlcance='registro'; _bitacoraFiltroTipo=''; }catch(e){} }
    if(st!==undefined&&currentStage!==st) goStage(st);
    else if(st==='bitacora'&&typeof cargarBitacora==='function'){
      if(typeof _bitVista!=='undefined' && _bitVista==='muestreos') renderMuestreosVista();
      else cargarBitacora(false);
    }
  };
  function syncBar(){
    const n=(typeof currentStage!=='undefined')?currentStage:null, f=document.getElementById('ab-find');
    const on=(typeof n==='number' && n>=1 && n<=7) || n==='bitacora';
    try { if (typeof _ctxEtapaRender === 'function') _ctxEtapaRender(); } catch(e) {}
    const _go=f&&f.querySelector('.abf-go'); if(_go) _go.textContent=(n==='seggeneral')?'Buscar':'Cargar';
    if(f){
      f.classList.toggle('on', on);
      const y=document.getElementById('abf-anio'); if(y&&!y.placeholder) y.placeholder='opcional';
      if(on){
        const sh=document.querySelector('#stage-'+n+' .sec-h');
        if(sh&&f.parentNode!==sh){ const a=sh.querySelector('.sec-actions'); sh.insertBefore(f,a||null); }
        const ih=document.getElementById('inicio-home');
        if(!(ih&&ih.classList.contains('on'))) setTimeout(()=>{const i=document.getElementById('abf-res'); if(i){i.focus({preventScroll:true});i.select();}},60);
      }
    }
  }
  window.addEventListener('resize',syncBar);
  // ── Bitácora: actividad en varias cuarentenas ──
  let _bm={recs:[],sel:new Set(),cubs:new Set()};
  function bmRecs(){
    const map={};
    gsData.forEach(r=>{
      if(typeof isActive==='function'&&!isActive(r)) return;
      const res=String(r['Res.']||'').trim(), sol=String(r['Solicitud']||'').trim();
      const k=res?('R|'+res+'|'+yrOf(r['Fecha Res.'])):('S|'+sol);
      if(!res&&!sol) return;
      const o=map[k]||(map[k]={k,res,sol,imp:r['Importador']||'',cub:r['Cubículo']||'',cubs:new Set(),esp:new Set()});
      if(!o.imp&&r['Importador']) o.imp=r['Importador'];
      if(!o.cub&&r['Cubículo']) o.cub=r['Cubículo'];
      String(r['Cubículo']||'').split(/[,;\/]/).map(s=>s.trim()).filter(Boolean).forEach(c=>o.cubs.add(c));
      if(r['Especie']) o.esp.add(String(r['Especie']).trim());
    });
    return Object.values(map).sort((a,b)=>String(a.cub).localeCompare(String(b.cub),'es',{numeric:true})||String(a.res||a.sol).localeCompare(String(b.res||b.sol),'es',{numeric:true}));
  }
  window.abrirBitMulti=function(){
    if(!gsData.length){setS('Conecte Google Sheets.','warn');return;}
    _bm.recs=bmRecs(); _bm.sel=new Set(); _bm.cubs=new Set();
    const act=(typeof _bitacoraRegistroActivo==='function')?_bitacoraRegistroActivo():null;
    if(act){const m=_bm.recs.find(x=>act.res?x.res===String(act.res):x.sol===String(act.sol)); if(m) _bm.sel.add(m.k);}
    const allC=new Set(); _bm.recs.forEach(x=>x.cubs.forEach(c=>allC.add(c)));
    document.getElementById('bm-cubs').innerHTML=[...allC].sort((a,b)=>a.localeCompare(b,'es',{numeric:true})).map(c=>'<button class="bm-chip" data-c="'+esc(c)+'" onclick="bmCub(this)">'+esc(c)+'</button>').join('')||'<span class="bm-sub">Sin cubículos registrados</span>';
    const hoy=new Date();
    document.getElementById('bm-fecha').value=hoy.toISOString().split('T')[0];
    document.getElementById('bm-hora').value=String(hoy.getHours()).padStart(2,'0')+':'+String(hoy.getMinutes()).padStart(2,'0');
    ['bm-resp','bm-dur','bm-desc','bm-tags','bm-q'].forEach(id=>document.getElementById(id).value='');
    document.querySelectorAll('#bm-tipos .bit-tipo-btn').forEach(b=>b.classList.toggle('sel',b.dataset.tipo==='Riego'));
    renderBitMultiList();
    document.getElementById('bm-overlay').classList.add('on');
    setTimeout(()=>document.getElementById('bm-q').focus(),50);
  };
  window.cerrarBitMulti=function(){document.getElementById('bm-overlay').classList.remove('on');};
  window.bmTipo=function(el){document.querySelectorAll('#bm-tipos .bit-tipo-btn').forEach(b=>b.classList.remove('sel'));el.classList.add('sel');};
  window.bmCub=function(el){
    const c=el.dataset.c, on=!_bm.cubs.has(c);
    on?_bm.cubs.add(c):_bm.cubs.delete(c); el.classList.toggle('sel',on);
    _bm.recs.forEach(x=>{ if(x.cubs.has(c)){ on?_bm.sel.add(x.k):_bm.sel.delete(x.k);} });
    renderBitMultiList();
  };
  window.bmToggle=function(k,on){ on?_bm.sel.add(k):_bm.sel.delete(k); bmCount(); };
  window.bitMultiTodas=function(on){ bmVisibles().forEach(x=>on?_bm.sel.add(x.k):_bm.sel.delete(x.k)); if(!on){_bm.cubs.clear();document.querySelectorAll('#bm-cubs .bm-chip').forEach(b=>b.classList.remove('sel'));} renderBitMultiList(); };
  function bmVisibles(){
    const q=(document.getElementById('bm-q').value||'').toLowerCase().trim();
    return _bm.recs.filter(x=>!q||[x.res,x.sol,x.imp,x.cub,[...x.esp].join(' ')].join(' ').toLowerCase().includes(q));
  }
  function bmCount(){
    const n=_bm.sel.size;
    document.getElementById('bm-count').textContent=n+(n===1?' seleccionada':' seleccionadas');
    document.getElementById('bm-save').textContent='Guardar en '+n+(n===1?' cuarentena':' cuarentenas');
  }
  window.renderBitMultiList=function(){
    const v=bmVisibles();
    document.getElementById('bm-list').innerHTML=v.length?v.map(x=>'<label class="bm-row"><input type="checkbox" '+(_bm.sel.has(x.k)?'checked':'')+' onchange="bmToggle(\''+x.k.replace(/'/g,"\\'")+'\',this.checked)"><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><span class="k">'+(x.res?'Res. '+esc(x.res):'Sol. '+esc(x.sol))+'</span><span class="d">'+esc(x.imp)+([...x.esp].length?' · '+esc([...x.esp].slice(0,3).join(', ')):'')+'</span></span><span class="c">'+(x.cubs.size?'Cub. '+esc([...x.cubs].join(', ')):'—')+'</span></label>').join(''):'<div style="padding:16px;text-align:center;color:var(--g400);font-size:12px">Sin cuarentenas activas que coincidan.</div>';
    bmCount();
  };
  window.guardarBitMulti=async function(){
    const recs=_bm.recs.filter(x=>_bm.sel.has(x.k));
    if(!recs.length){setS('Seleccione al menos una cuarentena.','warn');return;}
    const tb=document.querySelector('#bm-tipos .bit-tipo-btn.sel'), tipo=tb?tb.dataset.tipo:'Observación';
    const g=id=>document.getElementById(id).value;
    const fecha=g('bm-fecha'), hora=g('bm-hora'), desc=g('bm-desc').trim();
    if(!fecha||!desc){setS('Fecha y descripción son obligatorias.','warn');return;}
    const btn=document.getElementById('bm-save'); btn.disabled=true; btn.textContent='Guardando...';
    try{
      await ensureToken(); await _asegurarTabBitacora();
      const usuario=(typeof _obtenerUsuarioActual==='function')?await _obtenerUsuarioActual():'';
      const base=Date.now(), ahora=_nowStrSAG();
      const filas=recs.map((x,i)=>[base+i,x.sol||'',x.res||'',x.imp||'',x.cub||'',fecha,hora||'',tipo,desc,g('bm-resp').trim(),g('bm-dur')||'',g('bm-tags').trim(),ahora,usuario||'']);
      const resp=await fetch(BASE_URL+'/'+GS.sheetId+'/values/'+SHEET_BITACORA+'!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS',
        {method:'POST',headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},body:JSON.stringify({values:filas})});
      if(!resp.ok) throw new Error('HTTP '+resp.status);
      setS('Actividad registrada en '+filas.length+(filas.length===1?' cuarentena.':' cuarentenas.'),'ok');
      cerrarBitMulti();
      if(typeof cargarBitacora==='function') cargarBitacora(true);
    }catch(e){ console.error('Bitácora múltiple:',e); setS('No se pudo guardar. Intente nuevamente.','err'); }
    finally{ btn.disabled=false; bmCount(); }
  };
  // Escala la portada según el tamaño de pantalla (ancho y alto disponibles)
  function ihFit(){
    const s=document.getElementById('ih-scale'); if(!s) return;
    s.style.zoom=1;
    const natH=s.scrollHeight||740;
    // Ancho manda; el alto solo agranda (si no cabe, Inicio se desplaza en vez de achicarse).
    const k=Math.min((window.innerWidth*0.96)/1600,Math.max((window.innerHeight-16)/natH,1));
    s.style.zoom=Math.max(0.9,Math.min(1.6,k)).toFixed(3);
  }
  window._ihFit=ihFit;
  window.addEventListener('resize',()=>{const ih=document.getElementById('inicio-home'); if(ih&&ih.classList.contains('on')) ihFit();});
  function ihTick(){const c=document.getElementById('ih-clock'); if(!c) return; const d=new Date(),p=n=>String(n).padStart(2,'0'); c.textContent=p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds());}
  ihTick(); setInterval(ihTick,1000);
  document.addEventListener('click',e=>{const tl=document.getElementById('timeline'); if(tl&&tl.classList.contains('collapsed')&&tl.contains(e.target)&&e.target.id!=='tl-collapse-btn') toggleTimeline();});
  window.ocultarInicio=function(){try{ if(window._ihEnEdicion) _ihEditar(false); }catch(e){} document.getElementById('inicio-home').classList.remove('on');document.body.style.overflow='';};
  window.mostrarInicio=function(){
    const u=window._currentUser||{}, name=String(u.user||'');
    const hr=new Date().getHours(), sal=hr<12?'Buenos días':hr<20?'Buenas tardes':'Buenas noches';
    const first=name.split(/[\s._@]/)[0]||'';
    document.getElementById('ih-hi').textContent=sal+(first?', '+first.charAt(0).toUpperCase()+first.slice(1):'');
    let d=new Date().toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    document.getElementById('ih-date').textContent=d.charAt(0).toUpperCase()+d.slice(1);
    document.getElementById('ih-uname').textContent=name;
    document.getElementById('ih-av').textContent=name.slice(0,2).toUpperCase();
    const lg=document.querySelector('.top-logo img'); if(lg) document.getElementById('ih-logo').src=lg.src;
    const badge=(document.getElementById('dot-alerts')||{}).textContent||'';
    if(window._tramPend===undefined && typeof tramContarPendientes==='function' && !window._tramContando){ window._tramContando=true; setTimeout(tramContarPendientes, 50); }
    // Módulos (Consultar + Campo + Admin) en mosaico; etapas abajo, a todo el ancho.
    let n=0;
    const CORTO={hist:['Búsqueda','Panel de registros'],alerts:['Alertas','Plazos y hallazgos'],capacidad:['Capacidad','Ocupación · condición'],tramites:['Trámites','Modificaciones'],consultas:['Consultas rápidas','Liberaciones · espacio'],
      seguimiento:['Seg. muestreo','Programación · hoja'],seggeneral:['Seg. general','Etapas I–VII'],requisitos:['Requisitos','Plagas por origen'],pesticidas:['Pesticidas','Productos · calendario'],bitacora:['Bitácora','Campo'],voz:['Voz','Propuestas'],
      config:['Configuración','Parámetros'],usuarios:['Usuarios','Roles y permisos'],importadores:['Importadores','Directorio · portal']};
    const tile=m=>{const ok=allowed(m.stage); if(ok)n++;
      const nm=(CORTO[m.stage]||[m.name,m.desc])[0], ds=(CORTO[m.stage]||[m.name,m.desc])[1];
      const b=(m.stage==='alerts'&&badge.trim())?'<span class="ih-badge">'+esc(badge.trim())+'</span>'
        :((m.stage==='tramites'&&window._tramPend)?'<span class="ih-badge" title="Trámites pendientes">'+window._tramPend+'</span>':'');
      return ok?'<button type="button" class="ih-tile" onclick="abrirDesdeInicio(\''+m.stage+'\')"><b>'+nm+'</b><small>'+ds+'</small>'+b+'</button>'
        :'<div class="ih-tile lock"><b>'+nm+'</b><small>Sin acceso</small></div>';};
    const tileHoja=()=>allowed('seguimiento')?'<button type="button" class="ih-tile ih-tile-hoja" onclick="_ihHojaTerreno()" title="Muestreos de la semana por día, en orden de recorrido"><b><svg class="ic" aria-hidden="true"><use href="#i-printer"/></svg>Hoja de terreno</b><small>Semana · imprimir</small></button>':'';
    const tileHist=()=>allowed('hist')?'<button type="button" class="ih-tile ih-tile-hoja" data-k="historial" onclick="abrirBuscadorHistorial()" title="Historial completo de una resolución o importador, con descarga a Excel e impresión"><b><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg>Historial completo</b><small>Resolución · importador</small></button>':'';
    const tiles=CONS.map(m=>tile(m)+(m.stage==='seguimiento'?tileHoja():'')+(m.stage==='hist'?tileHist():'')).join('')+MODS.filter(m=>m.group!=='Etapa').map(m=>tile(m)+(m.stage==='seguimiento'&&!CONS.some(c=>c.stage==='seguimiento')?tileHoja():'')).join('');
    const ETD={1:'Ingreso de la solicitud',2:'Emisión y registro',3:'Recepción · injertación',4:'Muestreos y resultados',5:'SPS / CORE',6:'Plantas finales',7:'Resolución de término'};
    const etapas=MODS.filter(m=>m.group==='Etapa').map(m=>{const ok=allowed(m.stage); if(ok)n++;
      return ok?'<button type="button" class="ih-e" onclick="abrirDesdeInicio('+m.stage+')"><i>'+m.num+'</i><b>'+m.name+'</b><small>'+(ETD[m.stage]||'')+'</small></button>'
        :'<div class="ih-e lock"><i>'+m.num+'</i><b>'+m.name+'</b><small>Sin acceso</small></div>';}).join('');
    document.getElementById('ih-cgrid').innerHTML=tiles;
    document.getElementById('ih-mgrid').innerHTML=etapas;
    try{ _ihTemaAplicar(); }catch(e){}
    try{ _ihLayoutCargar(); _ihLayoutRender(); }catch(e){ console.warn('Inicio diseño', e); }
    try{ const q=document.getElementById('ih-q'); if(q) q.value=''; }catch(e){}
    try{ _ihHoyRender(); }catch(e){}
    document.getElementById('ih-pill').innerHTML=esc(ROLES[u.rol]||String(u.rol||'').replace(/_/g,' '))+' · <strong>'+n+' de '+(MODS.length+CONS.length)+'</strong> módulos';
    document.getElementById('inicio-home').classList.add('on');document.body.style.overflow='hidden';
    ihFit();
    document.getElementById('inicio-home').scrollTop=0;
  };
})();

// ═══════════════════════════════════════════════════════════════════════
// PENDIENTES DE REGISTRO: Fecha de injertación, Brotación 1 (R1) y Brotación 2 (R2)
//  Injertación: expedientes con ingreso y sin Fecha Injertación.
//  R1: 30–45 días después de la injertación.  R2: desde 7 días antes de la 1ª fecha estimada de muestreo.
//  Una fila por variedad (Material). Reutiliza el aislamiento entre importadores del Seguimiento General.
// ═══════════════════════════════════════════════════════════════════════
const PEND_R2_ANTES = 7;
const PEND_EXCL_ESTADO = /no recibida|destruid|desist|eliminad|anulad|sin resoluci/i;
let _pendData = { inj: [], r1: [], r2: [] }, _pendVista = 'inj';
function _pendFmt(iso) { return iso ? iso.slice(8, 10) + '-' + iso.slice(5, 7) + '-' + iso.slice(0, 4) : ''; }
function _pendEsSi(v) { return /^(si|sí|1|true)$/i.test(String(v == null ? '' : v).trim()); }

function _pendConstruir() {
  const incTerm = !!document.getElementById('pend-term')?.checked;
  const incNoExig = !!document.getElementById('pend-noexig')?.checked;
  const incHist = !!document.getElementById('pend-hist')?.checked;
  const hoy = _rcHoyISO();
  _sggMapaNombreRut();
  const prop = _sggPropietarios();
  const porBase = {};
  (Array.isArray(gsData) ? gsData : []).forEach(function (r) {
    const re = _sggS(r['Res.']), so = _sggS(r['Solicitud']);
    if (!re && !so) return;
    const rk = _sggRutDe(r) || (_sggNomKey(r['Importador']) ? 'N:' + _sggNomKey(r['Importador']) : '');
    const b = re ? 'R:' + re + '|' + (fmtD(r['Fecha Res.']) || '').slice(0, 4) : 'S:' + so;
    ((porBase[b] = porBase[b] || {})[rk] = (porBase[b][rk] || [])).push(r);
  });
  const grupos = {};
  Object.keys(porBase).forEach(function (b) {
    const ks = Object.keys(porBase[b]), conId = ks.filter(function (x) { return x; });
    ks.forEach(function (rk) {
      const destino = (!rk && conId.length === 1) ? conId[0] : rk; // filas sin Rut ni nombre: se unen al único importador de ese N°
      const k = b + '|' + destino;
      grupos[k] = (grupos[k] || []).concat(porBase[b][rk]);
    });
  });
  const out = { inj: [], r1: [], r2: [] };
  Object.keys(grupos).forEach(function (k) {
    const filas = grupos[k], f0 = filas[0];
    const estados = filas.map(function (x) { return _sggS(x['Estado']); });
    if (estados.every(function (e) { return PEND_EXCL_ESTADO.test(e); })) return;
    if (filas.some(function (x) { return _sggS(x['Motivo Anulación']); })) return;
    const fIng = _sggMinFecha(filas.map(function (x) { return _sggSoloFecha(x['Fecha de Ingreso']); }));
    if (!fIng) return; // no ingresada: aún no corresponde registrar injertación/brotación
    const terminada = filas.some(function (x) { return _pendEsSi(x['Terminada']); });
    if (terminada && !incTerm) return;
    const iso = function (v) { const d = fmtD(v); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : ''; };
    const injs = filas.map(function (x) { return iso(x['Fecha Injertación']); }).filter(Boolean).sort();
    const fInj = injs[0] || '';
    const mues = filas.map(function (x) { return iso(x['Fecha Estimada Muestreo']); }).filter(Boolean).sort();
    const fMue = mues[0] || '';
    const yaMues = filas.some(function (x) { return _sggS(x['TDM']) !== '' || _pendEsSi(x['Muestreada?']); });
    const cubs = []; filas.forEach(function (x) { [x['Cubículo'], x['Cubículo2']].forEach(function (c) { c = _sggS(c); if (c && cubs.indexOf(c) < 0) cubs.push(c); }); });
    const nombres = []; filas.forEach(function (x) { const n = _sggS(x['Importador']); if (n && nombres.indexOf(n) < 0) nombres.push(n); });
    const rutN = _sggRutN(f0['Rut']) || filas.map(_sggRutDe).filter(Boolean)[0] || _sggRutDe(f0);
    const res = _sggS(f0['Res.']), sol = _sggS(f0['Solicitud']);
    // Variedades (Material), solo las de este importador
    let mats = (typeof _matData !== 'undefined' ? _matData : []).filter(function (m) {
      const r = _sggS(m['Res.']), s = _sggS(m['Solicitud']);
      if (res) { if (r !== res) return false; return _sggPermitido(prop, 'res', res, _sggS(m['Importador']), rutN, nombres); }
      if (r || s !== sol) return false;
      return _sggPermitido(prop, 'sol', sol, _sggS(m['Importador']), rutN, nombres);
    }).filter(function (m) {
      // 'Recibida'=0 solo excluye si no hay plantas reales ni establecidas (res. 5618, I 15: Recibida=0 pero 59 plantas)
      const hayPlantas = (_rcNum(m['Cant. Real']) || 0) > 0 || (_rcNum(m['N° Plantas Establ.']) || 0) > 0;
      return (_sggS(m['Recibida']) !== '0' || hayPlantas) && !(_rcNum(m['Cant. Real']) === 0);
    });
    let items;
    if (mats.length) {
      items = mats.map(function (m) {
        return { esp: _sggS(m['Especie']).replace(/_/g, ' '), vari: _sggS(m['Variedad']), tipo: _sggS(m['Tipo Material']),
          n: _sggS(m['N° Plantas Establ.']) || _sggS(m['Cant. Real']) || _sggS(m['N° Plantas']),
          r1: _sggS(m['Brotadas R1']), r2: _sggS(m['Brotadas R2']), brot: _sggS(m['N° Plantas Brotadas']) };
      });
    } else {
      items = [{ esp: _sggS(f0['Especie']), vari: _sggS(f0['Variedades']), tipo: _sggS(f0['Tipo Material']), n: _sggS(f0['N° Plantas']), r1: '', r2: '' }];
      if (/^\d+$/.test(items[0].vari)) items[0].vari = '';
    }
    const base = { clave: res ? 'Res. ' + res : 'Sol. ' + sol + ' (sin Res.)', importador: nombres[0] || '', cub: cubs.join(' / '),
      fIng: fIng, fInj: fInj, fMue: fMue, terminada: terminada, res: res, fRes: _sggSoloFecha(f0['Fecha Res.']),
      fR1: _sggMinFecha(filas.map(function (x) { return _sggSoloFecha(x['Fecha Recuento 1']); })),
      fR2: _sggMinFecha(filas.map(function (x) { return _sggSoloFecha(x['Fecha Recuento 2']); })) };
    items.forEach(function (it) {
      const row = Object.assign({}, base, { especie: it.esp, variedad: it.vari, tipo: it.tipo, n: it.n, brot: it.brot || '', r1: it.r1 || '', r2: it.r2 || '' });
      if (!fInj) { out.inj.push(Object.assign({}, row, { plazo: 'Ingresada el ' + _sggSoloFecha(fIng) + ' sin fecha de injertación' })); return; }
      const dInj = _rcDias(fInj, hoy);
      if (dInj > 365 && !incHist) return; // registros históricos: no se piden recuentos
      if (_rcNum(it.r1) === null && _rcNum(it.r2) === null) {
        if (dInj >= RC_R1_DESDE || incNoExig) {
          const lim = _rcSumar(fInj, RC_R1_HASTA);
          const pl = dInj < RC_R1_DESDE ? 'Aún no exigible (desde ' + _pendFmt(_rcSumar(fInj, RC_R1_DESDE)) + ')'
            : dInj <= RC_R1_HASTA ? 'En plazo hasta ' + _pendFmt(lim) : 'Vencido hace ' + (dInj - RC_R1_HASTA) + ' día(s) (plazo ' + _pendFmt(lim) + ')';
          out.r1.push(Object.assign({}, row, { plazo: pl, venc: dInj > RC_R1_HASTA }));
        }
      }
      if (_rcNum(it.r2) === null) {
        if (fMue) {
          const desde = _rcSumar(fMue, -PEND_R2_ANTES), dd = _rcDias(hoy, desde);
          if (dd <= 0 || incNoExig || yaMues) {
            const pl = yaMues ? 'Sin R2 y ya muestreada' : dd > 0 ? 'Aún no exigible (desde ' + _pendFmt(desde) + ')'
              : hoy > fMue ? 'Muestreo estimado vencido (' + _pendFmt(fMue) + ')' : 'Corresponde desde ' + _pendFmt(desde) + ' (muestreo ' + _pendFmt(fMue) + ')';
            out.r2.push(Object.assign({}, row, { plazo: pl, venc: yaMues || hoy > fMue }));
          }
        } else if (incNoExig) {
          out.r2.push(Object.assign({}, row, { plazo: 'Sin fecha estimada de muestreo' }));
        }
      }
    });
  });
  const ord = function (a, b) { return (a.importador || '').localeCompare(b.importador || '') || (a.clave || '').localeCompare(b.clave || '', 'es', { numeric: true }) || (a.especie || '').localeCompare(b.especie || '') || (a.variedad || '').localeCompare(b.variedad || ''); };
  out.inj.sort(ord); out.r1.sort(ord); out.r2.sort(ord);
  _pendData = out;
}

const PEND_COLS = {
  inj: [['clave', 'Res./Sol.'], ['importador', 'Importador'], ['especie', 'Especie'], ['variedad', 'Variedad'], ['n', 'N° plantas ingresadas'], ['cub', 'Cubículo'], ['fIng', 'F. ingreso'], ['_', 'Fecha injertación'], ['__', 'N° plantas injertadas']],
  r1: [['clave', 'Res./Sol.'], ['importador', 'Importador'], ['especie', 'Especie'], ['variedad', 'Variedad'], ['n', 'N° plantas'], ['cub', 'Cubículo'], ['fInj', 'F. injertación'], ['brot', 'Brotadas (dato previo)'], ['plazo', 'Plazo R1'], ['_', 'Fecha R1'], ['__', 'N° brotadas R1']],
  r2: [['clave', 'Res./Sol.'], ['importador', 'Importador'], ['especie', 'Especie'], ['variedad', 'Variedad'], ['n', 'N° plantas'], ['cub', 'Cubículo'], ['fInj', 'F. injertación'], ['fMue', 'F. est. muestreo'], ['brot', 'Brotadas (dato previo)'], ['plazo', 'Plazo R2'], ['_', 'Fecha R2'], ['__', 'N° brotadas R2']]
};
const PEND_TITULO = { inj: 'Sin fecha de injertación', r1: 'Sin Brotación 1 (R1)', r2: 'Sin Brotación 2 (R2)' };
function _pendVal(r, k) { if (k === '_' || k === '__') return ''; const v = r[k] || ''; return (k === 'fIng' || k === 'fInj' || k === 'fMue') ? _sggSoloFecha(v) : v; }
function _pendFiltradas(v) {
  const imp = document.getElementById('pend-imp')?.value || '';
  return (_pendData[v] || []).filter(function (r) { return !imp || r.importador === imp; });
}
function initPendientes() {
  _pendConstruir();
  const sel = document.getElementById('pend-imp');
  if (sel) {
    const cur = sel.value, set = {};
    ['inj', 'r1', 'r2'].forEach(function (v) { _pendData[v].forEach(function (r) { if (r.importador) set[r.importador] = true; }); });
    sel.innerHTML = '<option value="">Todos los importadores</option>' + Object.keys(set).sort().map(function (n) { return '<option value="' + n.replace(/"/g, '&quot;') + '">' + esc(n) + '</option>'; }).join('');
    if (set[cur]) sel.value = cur;
  }
  pendRender();
}
function pendVista(v) { _pendVista = v; pendRender(); }
function pendRender() {
  ['inj', 'r1', 'r2'].forEach(function (v) {
    const b = document.getElementById('pend-btn-' + v);
    if (b) { b.classList.toggle('btn-p', v === _pendVista); b.classList.toggle('btn-gh', v !== _pendVista); b.textContent = PEND_TITULO[v] + ' (' + _pendFiltradas(v).length + ')'; }
  });
  const cols = PEND_COLS[_pendVista], rows = _pendFiltradas(_pendVista);
  const th = document.getElementById('pend-thead'), tb = document.getElementById('pend-tbody');
  if (!th || !tb) return;
  th.innerHTML = '<tr>' + cols.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr>';
  tb.innerHTML = rows.length ? rows.map(function (r) {
    return '<tr>' + cols.map(function (c) {
      const t = esc(_pendVal(r, c[0]));
      return '<td' + (c[0] === 'plazo' && r.venc ? ' style="color:var(--err,#b3261e);font-weight:600"' : '') + '>' + t + '</td>';
    }).join('') + '</tr>';
  }).join('') : '<tr><td colspan="' + cols.length + '" style="text-align:center;padding:20px;color:var(--g400)">Sin pendientes en esta vista.</td></tr>';
}
function _pendHtmlTabla(v) {
  const cols = PEND_COLS[v], rows = _pendFiltradas(v);
  const td = 'border:1px solid #999;padding:4px 8px;font-size:12px;font-family:Arial,sans-serif';
  return '<table style="border-collapse:collapse"><thead><tr>' + cols.map(function (c) { return '<th style="' + td + ';background:#005691;color:#fff">' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
    rows.map(function (r) { return '<tr>' + cols.map(function (c) { return '<td style="' + td + '">' + esc(_pendVal(r, c[0])) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
}
async function pendCopiar() {
  const v = _pendVista, html = _pendHtmlTabla(v);
  const txt = [PEND_COLS[v].map(function (c) { return c[1]; }).join('\t')].concat(_pendFiltradas(v).map(function (r) { return PEND_COLS[v].map(function (c) { return _pendVal(r, c[0]); }).join('\t'); })).join('\n');
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([txt], { type: 'text/plain' }) })]);
    setS('Cuadro copiado. Péguelo en el correo.', 'ok');
  } catch (e) {
    try { await navigator.clipboard.writeText(txt); setS('Cuadro copiado como texto.', 'ok'); } catch (e2) { setS('No se pudo copiar.', 'warn'); }
  }
}
function pendExcel() {
  if (typeof XLSX === 'undefined') { setS('La librería de Excel aún está cargando, intente en unos segundos.', 'warn'); return; }
  const wb = XLSX.utils.book_new();
  ['inj', 'r1', 'r2'].forEach(function (v) {
    const cols = PEND_COLS[v], rows = _pendFiltradas(v);
    const aoa = [cols.map(function (c) { return c[1]; })].concat(rows.map(function (r) { return cols.map(function (c) { return _pendVal(r, c[0]); }); }));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = cols.map(function (c, i) { let m = c[1].length; rows.forEach(function (r) { m = Math.max(m, String(_pendVal(r, c[0])).length); }); return { wch: Math.min(Math.max(m + 2, 10), 46) }; });
    const rg = XLSX.utils.decode_range(ws['!ref']);
    for (let ci = rg.s.c; ci <= rg.e.c; ci++) {
      const h = ws[XLSX.utils.encode_cell({ r: 0, c: ci })];
      if (h) h.s = { fill: { fgColor: { rgb: '0A1628' } }, font: { color: { rgb: 'E8E6DE' }, bold: true, sz: 10 }, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } };
      for (let ri = 1; ri <= rows.length; ri++) {
        const cell = ws[XLSX.utils.encode_cell({ r: ri, c: ci })] || (ws[XLSX.utils.encode_cell({ r: ri, c: ci })] = { t: 's', v: '' });
        const k = cols[ci][0];
        cell.s = { alignment: { horizontal: 'left', vertical: 'center' }, fill: (k === '_' || k === '__') ? { fgColor: { rgb: 'FDF3D8' } } : undefined };
      }
    }
    ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rows.length, 1), c: cols.length - 1 } });
    XLSX.utils.book_append_sheet(wb, ws, PEND_TITULO[v].replace(/[()]/g, '').slice(0, 31));
  });
  XLSX.writeFile(wb, 'Pendientes de registro ECA ' + _rcHoyISO() + '.xlsx');
  setS('Excel descargado.', 'ok');
}

// Excel de brotación pendiente (R1 y R2): una hoja por resolución, con total al final.
function pendExcelRes(enviar) {
  if (typeof XLSX === 'undefined') { setS('La librería de Excel aún está cargando, intente en unos segundos.', 'warn'); return; }
  const vistos = {}, porRes = {};
  ['r1', 'r2'].forEach(function (v) {
    _pendFiltradas(v).forEach(function (r) {
      if (!r.res) return; // sin resolución no hay hoja que armar
      const k = r.res + '|' + (r.fRes || '') + '|' + r.especie + '|' + r.variedad;
      if (vistos[k]) return; vistos[k] = 1;
      const g = r.res + '|' + (r.fRes || '');
      (porRes[g] = porRes[g] || { res: r.res, fRes: r.fRes, importador: r.importador, filas: [] }).filas.push(r);
    });
  });
  const grupos = Object.keys(porRes).map(function (k) { return porRes[k]; }).sort(function (a, b) {
    return (a.importador || '').localeCompare(b.importador || '', 'es') || String(a.res).localeCompare(String(b.res), 'es', { numeric: true });
  });
  if (!grupos.length) { setS('No hay variedades con brotación pendiente y resolución para exportar.', 'warn'); return; }
  const wb = XLSX.utils.book_new(), usados = {};
  const borde = { style: 'thin', color: { rgb: 'BFBFBF' } };
  const bordes = { top: borde, bottom: borde, left: borde, right: borde };
  const centro = { horizontal: 'center', vertical: 'center', wrapText: true };
  const HDR = ['Resolución', 'Fecha de emisión', 'Importador', 'Especie', 'Variedad', 'Fecha de injertación', 'Cantidad injertada',
    'Fecha de evaluación 1', 'Brotación inicial', 'Fecha de evaluación 2', 'Brotación final'];
  const COL_SUMA = { 6: 'G', 8: 'I', 10: 'K' };      // índices de columnas con autosuma
  const COL_CAPTURA = { 7: 1, 8: 1, 9: 1, 10: 1 };   // columnas a completar (fondo amarillo)
  grupos.forEach(function (g) {
    g.filas.sort(function (a, b) { return (a.especie || '').localeCompare(b.especie || '', 'es') || (a.variedad || '').localeCompare(b.variedad || '', 'es', { numeric: true }); });
    const anio = (g.fRes || '').slice(-4), resTxt = g.res + (anio ? '/' + anio : '');
    const aoa = [HDR];
    const sumas = { 6: 0, 8: 0, 10: 0 };
    g.filas.forEach(function (r) {
      const n = _rcNum(r.n), b1 = _rcNum(r.r1), b2 = _rcNum(r.r2), bp = _rcNum(r.brot);
      // Dato previo de brotación (columna N° Plantas Brotadas) solo si no hay R1 ni R2 registrados
      const ini = b1 !== null ? b1 : ((b2 === null && bp !== null) ? bp : null);
      if (n !== null) sumas[6] += n; if (ini !== null) sumas[8] += ini; if (b2 !== null) sumas[10] += b2;
      aoa.push([resTxt, g.fRes || '', r.importador || '', r.especie || '', r.variedad || '', _sggSoloFecha(r.fInj || ''),
        n === null ? '' : n, _sggSoloFecha(r.fR1 || ''), ini === null ? '' : ini, _sggSoloFecha(r.fR2 || ''), b2 === null ? '' : b2]);
    });
    const ult = aoa.length;            // última fila de datos (1-based)
    aoa.push(['TOTAL', '', '', '', '', '', '', '', '', '', '']);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    Object.keys(COL_SUMA).forEach(function (ci) {
      const L = COL_SUMA[ci];
      ws[L + (ult + 1)] = { t: 'n', f: 'SUM(' + L + '2:' + L + ult + ')', v: sumas[ci] };
    });
    ws['!merges'] = [{ s: { r: ult, c: 0 }, e: { r: ult, c: 5 } }];
    ws['!cols'] = HDR.map(function (h, ci) { let m = h.length; aoa.forEach(function (row) { m = Math.max(m, String(row[ci] == null ? '' : row[ci]).length); }); return { wch: Math.min(Math.max(m + 2, 12), 44) }; });
    ws['!rows'] = [{ hpt: 30 }];
    for (let ri = 0; ri <= ult; ri++) {
      for (let ci = 0; ci < HDR.length; ci++) {
        const ref = XLSX.utils.encode_cell({ r: ri, c: ci });
        const cell = ws[ref] || (ws[ref] = { t: 's', v: '' });
        if (ri === 0) cell.s = { fill: { fgColor: { rgb: '0A1628' } }, font: { color: { rgb: 'E8E6DE' }, bold: true, sz: 10 }, alignment: centro, border: bordes };
        else if (ri === ult) cell.s = { fill: { fgColor: { rgb: 'F1EEE4' } }, font: { bold: true, sz: 10 }, alignment: centro, border: bordes };
        else cell.s = { font: { sz: 10 }, alignment: centro, border: bordes, fill: COL_CAPTURA[ci] ? { fgColor: { rgb: 'FDF3D8' } } : undefined };
        if (COL_SUMA[ci] && ri > 0) cell.z = '0';
      }
    }
    ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: ult, c: HDR.length - 1 } });
    let nom = ('Res ' + g.res + (anio ? '-' + anio.slice(2) : '')).replace(/[\\\/\?\*\[\]:]/g, '').slice(0, 31), base = nom, i = 2;
    while (usados[nom]) nom = base.slice(0, 28) + ' ' + (i++);
    usados[nom] = 1;
    XLSX.utils.book_append_sheet(wb, ws, nom);
  });
  const archivo = 'Brotación pendiente por resolución ECA ' + _rcHoyISO() + '.xlsx';
  XLSX.writeFile(wb, archivo);
  setS('Excel descargado: ' + grupos.length + ' hoja(s), una por resolución.', 'ok');
  if (!enviar) return;
  const dest = _pendDestino();
  const cuerpo = 'Estimado Eduardo:\n\nJunto con saludar, te envío adjunto el Excel con las variedades en cuarentena que tienen pendiente el registro de brotación (R1 y R2), con una hoja por resolución.\n\n' +
    'Agradeceré completar las fechas de evaluación y la brotación inicial y final por variedad (las sumas al final se calculan solas).\n\n' +
    '[Adjuntar el archivo descargado: ' + archivo + ']\n\nSaludos cordiales,\nEduardo Chávez W.';
  setTimeout(function () {
    window.location.href = 'mailto:' + dest.to + '?subject=' + encodeURIComponent('Brotación pendiente por resolución ECA (' + _pendFmt(_rcHoyISO()) + ')') + dest.cc + '&body=' + encodeURIComponent(cuerpo);
  }, 600);
}

// Destinatarios del correo de pendientes: pestaña CorreosSAG (Configuración › Correos internos SAG); si no responde, los originales.
function _pendDestino() {
  const c = (typeof cmailGet === 'function') ? cmailGet('pendientes') : { para: 'eduardo.ferrada@sag.gob.cl', cc: '' };
  const enc = function (s) { return encodeURIComponent(s).replace(/%40/g, '@').replace(/%2C/g, ','); };
  return { to: enc(c.para), cc: c.cc ? '&cc=' + enc(c.cc) : '' };
}
function pendCorreo() {
  if (typeof cmailPendiente === 'function' && cmailPendiente()) { cmailCargar().then(pendCorreo); return; }
  const dest = _pendDestino();
  const n = { inj: _pendFiltradas('inj').length, r1: _pendFiltradas('r1').length, r2: _pendFiltradas('r2').length };
  const cuerpo = 'Estimado Eduardo:\n\nJunto con saludar, te envío el cuadro de variedades en cuarentena a las que les falta registrar información, para tu revisión:\n\n' +
    '- Sin fecha de injertación: ' + n.inj + ' variedades\n- Sin Brotación 1 (R1): ' + n.r1 + ' variedades\n- Sin Brotación 2 (R2): ' + n.r2 + ' variedades\n\n' +
    'Agradeceré indicar la fecha de injertación, el N° de plantas injertadas por variedad y el cubículo donde quedaron, así como los recuentos de brotación R1 y R2 que correspondan.\n\n' +
    '[Pegar aquí el cuadro copiado, o adjuntar el Excel descargado]\n\nSaludos cordiales,\nEduardo Chávez W.';
  pendCopiar();
  window.location.href = 'mailto:' + dest.to + '?subject=' + encodeURIComponent('Pendientes de registro ECA: injertación y brotación (' + _pendFmt(_rcHoyISO()) + ')') + dest.cc + '&body=' + encodeURIComponent(cuerpo);
}
function pendCambiarCorreo() {
  // El destinatario se edita en Configuración › Correos internos SAG.
  goStage('config');
  setTimeout(function () { const el = document.getElementById('cmail-card'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 200);
  setS('Edite «Pendientes de registro» y presione «Guardar correos».', 'ok');
}

