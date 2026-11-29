// ══════════════════════════════════════════════════════════════════════
//  FICHA BITÁCORA TDM (PDF / Word) — una hoja por resolución, para
//  archivar en papel. Solo lectura: arma todo desde gsData (Detalle) con
//  getRowsForKey() y _msEntradas(); no escribe en la planilla.
//  Accesos: Bitácora (expediente buscado), Etapa IV › Muestreo,
//  Etapa VII y Búsqueda › Más (expedientes marcados).
// ══════════════════════════════════════════════════════════════════════
const _TDM_AUTOR = 'Eduardo Chávez Weisser';
const _TDM_MICRO = 'DISEÑO Y DESARROLLO E. CHÁVEZ WEISSER · BD ECA 2025 · ';
const _TDM_HUELLA = 'ECW-BDECA-2025';
const _TDM_ORDEN_AN = ['Virológico','Micológico','Bacteriológico','Fitoplasma','Entomológico','Nematológico'];
const _TDM_OBLIG = ['xylella fastidiosa','plum pox virus','candidatus liberibacter','erwinia amylovora'];
let _tdmKeysPend = [];

function _tdmEsc(v){ return String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function _tdmDMY(v){ const f=_msFecha(v); return f ? f.substring(8,10)+'-'+f.substring(5,7)+'-'+f.substring(0,4) : ''; }
function _tdmPrimero(rows, col){ for(const r of rows){ const v=_msVal(r[col]); if(v) return v; } return ''; }
function _tdmUnicos(rows, col){ const s=[]; rows.forEach(r=>{ String(_msVal(r[col])).split(/\s*[,;\n]\s*/).forEach(v=>{ v=v.trim(); if(v && s.indexOf(v)<0) s.push(v); }); }); return s; }
function _tdmOrdenAn(a){ const i=_TDM_ORDEN_AN.indexOf(a); return i<0 ? 99 : i; }

// Clave de registro a partir de Res./año o Solicitud (mismo formato que _activeRes).
function _tdmKey(res, yr, sol){
  res=String(res||'').trim(); sol=String(sol||'').trim();
  if(res) return res+'|'+String(yr||'').trim();
  return sol ? '|sol:'+sol : '';
}

// Todos los datos de la ficha para una clave de registro.
function _tdmDatos(key){
  const rows = getRowsForKey(key);
  if(!rows.length) return null;
  const {res, yr, sol} = parseRecordKey(key);
  const fres = _tdmPrimero(rows,'Fecha Res.');
  const anio = yr || _msFecha(fres).substring(0,4);
  const d = {
    key, res, anio, sol: _tdmPrimero(rows,'Solicitud') || sol,
    fres: _tdmDMY(fres), fsol: _tdmDMY(_tdmPrimero(rows,'Fecha Solicitud')),
    importador: _tdmPrimero(rows,'Importador'), rut: _tdmPrimero(rows,'Rut'),
    origen: _tdmPrimero(rows,'Origen'),
    especies: _tdmUnicos(rows.filter(r=>!/entomol|nematol/i.test(String(r['Análisis']||''))),'Especie'),
    variedades: _tdmUnicos(rows,'Variedades'),
    // Mismo texto que Búsqueda/Seguimiento: «Prunus avium (5/7); P. salicina (3)».
    especiesTxt: (function(){ try{ return _especiesConsolidadas(rows[0]) || ''; }catch(e){ return ''; } })(),
    cubiculo: [_tdmPrimero(rows,'Cubículo'), _tdmPrimero(rows,'Cubículo2')].filter(Boolean).join(' / '),
    ingreso: _tdmDMY(_tdmPrimero(rows,'Fecha de Ingreso')),
    injertacion: _tdmDMY(_tdmPrimero(rows,'Fecha Injertación')),
    nPlantas: _tdmPrimero(rows,'N° Plantas'),
    plagas: [], muestreos: [], pendientes: []
  };
  // Plagas: una línea por análisis + plaga, con las especies a las que aplica.
  const pg = {};
  rows.forEach(r=>{
    const an = _msAnalisis(r['Análisis']); if(!an || an==='—') return;
    const plaga = _msVal(r['Patógenos']); if(!plaga) return;
    const k = an+'|'+plaga.toLowerCase();
    const esp = _msVal(r['Especie Análisis']) || _msVal(r['Especie']);
    let g = pg[k];
    if(!g) g = pg[k] = { analisis:an, plaga, especies:[], tecnica:'', resultado:'', informe:'', estado:'',
      obligatoria: _TDM_OBLIG.some(o=>plaga.toLowerCase().indexOf(o)>=0) };
    if(esp && g.especies.indexOf(esp)<0) g.especies.push(esp);
    if(!g.tecnica) g.tecnica = _msVal(r['Técnica']);
    if(!g.resultado) g.resultado = _msVal(r['Resultado']);
    if(!g.informe) g.informe = _tdmDMY(r['Fecha Informe Fitosanitario']);
    if(!g.estado) g.estado = _msVal(r['Estado Análisis']);
  });
  d.plagas = Object.values(pg).sort((a,b)=>_tdmOrdenAn(a.analisis)-_tdmOrdenAn(b.analisis) || a.plaga.localeCompare(b.plaga));
  // Muestreos realizados: mismos grupos que la vista Muestreos de la Bitácora.
  const hechas = _msEntradas().hechas.filter(g=> res
    ? (String(g.res)===String(res) && (!anio || !g.anio || g.anio===anio))
    : (!g.res && String(g.sol)===String(d.sol)));
  hechas.sort((a,b)=>(a.fecha||'9999').localeCompare(b.fecha||'9999') || _tdmOrdenAn(a.analisis)-_tdmOrdenAn(b.analisis));
  const fechas = [];
  hechas.forEach(g=>{ const f=g.tdm||g.fecha||''; if(f && fechas.indexOf(f)<0) fechas.push(f); });
  d.muestreos = hechas.map(g=>({
    n: (g.tdm||g.fecha) ? fechas.indexOf(g.tdm||g.fecha)+1 : '',
    tdm: _tdmDMY(g.tdm), analisis: g.analisis, folio: g.folio||'',
    corr: g.corrTxt || '',
    nMuestras: g.nMuestras||'', nAnalisis: g.nAnalisis||'', envio: _tdmDMY(g.envio), especies: g.especies||[]
  }));
  // Análisis sin ninguna toma registrada: salen como pendientes, con la fecha programada.
  const conMuestreo = {}; hechas.forEach(g=>{ conMuestreo[g.analisis]=1; });
  const pend = {};
  rows.forEach(r=>{
    const an = _msAnalisis(r['Análisis']); if(!an || an==='—' || conMuestreo[an]) return;
    const est = _msFecha(r['Fecha Estimada Muestreo']);
    if(!pend[an]) pend[an] = { analisis:an, estim:'' };
    if(est && (!pend[an].estim || est < pend[an].estim)) pend[an].estim = est;
  });
  d.pendientes = Object.values(pend).sort((a,b)=>_tdmOrdenAn(a.analisis)-_tdmOrdenAn(b.analisis))
    .map(p=>({ analisis:p.analisis, estim:_tdmDMY(p.estim) }));
  // Variedades: total de la resolución y recibidas. Se suman los conteos del
  // mismo texto que muestran Búsqueda y Seguimiento («(5/7)» o «(7)» por
  // especie), así la ficha nunca difiere de lo que se ve en pantalla.
  d.varTotal = 0; d.varRecibidas = null;
  String(d.especiesTxt||'').replace(/\((\d+)(?:\/(\d+))?\)/g, (m, x, y)=>{
    if (y !== undefined) { d.varRecibidas = (d.varRecibidas||0) + parseInt(x,10); d.varTotal += parseInt(y,10); }
    else d.varTotal += parseInt(x,10);
    return m;
  });
  if (!d.varTotal) d.varTotal = d.variedades.length;
  // Variedades a muestrear según brotación (misma regla que Etapa III).
  try {
    const bm = _brotMapaRegistro(res, d.sol), nb = _brotResumen([...bm.values()]);
    d.muestrearTxt = nb.recibidas ? nb.muestrearTotal + ' de ' + nb.recibidas + ' recibidas' + (nb.nobroto ? ' (' + nb.nobroto + ' no brotaron)' : '') + (nb.verificar ? ' · ' + nb.verificar + ' sin brotación registrada' : '') : '';
  } catch(e){ d.muestrearTxt = ''; }
  d.varTxt = !d.varTotal ? '' : (d.varRecibidas !== null
    ? d.varRecibidas+'/'+d.varTotal+' recibidas'
    : d.varTotal+' en la resolución · sin recepción');
  if(!d.especiesTxt) d.especiesTxt = d.especies.join(' · ');
  try { d.cond = (typeof _condTextoRegistro==='function') ? _condTextoRegistro(key) : null; } catch(e){ d.cond = null; }
  d.condTxt = d.cond ? (d.cond.actual + (d.cond.desde ? ' (desde ' + _tdmDMY(d.cond.desde) + ')' : '') + ' · corresponde: ' + (d.cond.deberia || d.cond.actual)) : '';
  d.totalMuestras = d.muestreos.reduce((s,m)=>s+(parseInt(m.nMuestras,10)||0),0);
  d.totalAnalisis = d.muestreos.reduce((s,m)=>s+(parseInt(m.nAnalisis,10)||0),0);
  d.nFolios = d.muestreos.filter(m=>m.folio).map(m=>m.folio).filter((v,i,a)=>a.indexOf(v)===i).length;
  d.nTdm = fechas.length;
  // No muestreables registrados (MuestrasSISVEG), con su postergación.
  d.noMuestreables = [];
  try {
    const lst = (_nmCache && _nmCache.get(_nmRegKey(res, res ? '' : d.sol))) || [];
    lst.filter(x=>x.nm && (!res || !anio || !x.anio || x.anio === anio)).sort((a,b)=>a.m-b.m).forEach(x=>{
      const post = (x.nm.tipos||[]).map(k=>{ const p = _nmPostergado(res, d.sol, k, x.variedad); return p ? (_COMPL_NOMBRES[k]||k) + ' postergado al ' + _tdmDMY(p) : ''; }).filter(Boolean).join(', ');
      d.noMuestreables.push(_mFmt(x.m) + ' ' + x.variedad + ' — ' + _nmTexto(x.nm) + (post ? ' · ' + post : ''));
    });
  } catch(e){ d.noMuestreables = []; }
  return d;
}
function _tdmRotulo(d){ return d.res ? ('Res. '+d.res+(d.anio?'/'+d.anio:'')) : ('Sol. '+d.sol); }
function _tdmCodigoArchivo(d){ return 'ECA-TDM-' + (d.res ? d.res+'-'+(d.anio||'') : 'SOL'+d.sol); }
function _tdmAhora(){
  const n=new Date(), p=x=>String(x).padStart(2,'0');
  return p(n.getDate())+'-'+p(n.getMonth()+1)+'-'+n.getFullYear()+' '+p(n.getHours())+':'+p(n.getMinutes());
}

// ── Ventana de opciones ──────────────────────────────────────────────────
function abrirFichaTdm(keys, pre){
  pre = pre || {};
  if(typeof gsData==='undefined' || !gsData || !gsData.length){ setS('Conecte Google Sheets.','warn'); return; }
  if(!keys) keys = _activeRes ? [_activeRes] : [];
  if(!Array.isArray(keys)) keys = [keys];
  keys = keys.filter(Boolean);
  if(!keys.length){ setS('Cargue una resolución (barra superior, Búsqueda o Bitácora) antes de descargar la ficha.','warn'); return; }
  const datos = keys.map(_tdmDatos).filter(Boolean);
  if(!datos.length){ setS('No se encontraron datos de esa resolución en Detalle.','warn'); return; }
  _tdmKeysPend = datos.map(d=>d.key);
  _nmCacheCargar();   // las marcas «No muestreable» se leen mientras se eligen las opciones
  const uno = datos.length===1 ? datos[0] : null;
  const nPend = datos.reduce((s,d)=>s+d.pendientes.length,0);
  const nPlagas = datos.reduce((s,d)=>s+d.plagas.length,0);
  const nMs = datos.reduce((s,d)=>s+d.muestreos.length,0);
  const opt = (id,lbl,chk,extra)=>`<label class="tdm-opt"><input type="checkbox" id="${id}"${chk?' checked':''}> <span>${lbl}</span>${extra?'<span class="tdm-opt-n">'+extra+'</span>':''}</label>`;
  let html = `<div class="tdm-dlg">
    <p style="margin:0 0 12px;color:#475569">${uno ? _tdmEsc(_tdmRotulo(uno))+(uno.sol&&uno.res?' · Sol. '+_tdmEsc(uno.sol):'')+' · '+_tdmEsc(uno.importador||'') : datos.length+' expedientes · una hoja por expediente'}</p>
    <div class="tdm-lbl">Formato</div>
    <div class="tdm-fmt">
      <label><input type="radio" name="tdm-fmt" value="pdf" checked> <strong>PDF</strong><span>listo para imprimir</span></label>
      <label><input type="radio" name="tdm-fmt" value="docx"> <strong>Word (.docx)</strong><span>editable</span></label>
    </div>
    <div class="tdm-lbl">Contenido</div>
    ${opt('tdm-o-plagas','Plagas a analizar por especie',true,nPlagas)}
    ${opt('tdm-o-ms','Muestreos con folio y correlativos SISVEG',true,nMs)}
    ${opt('tdm-o-res','Resultado y fecha de informe',!!pre.resultados,'opcional')}
    ${opt('tdm-o-firmas','Espacio para observaciones y firmas',true,'')}`;
  if(nPend) html += `<div class="tdm-aviso"><svg class="ic" aria-hidden="true"><use href="#i-alert"/></svg><span>${nPend} análisis aún sin muestreo${uno?' ('+_tdmEsc(uno.pendientes.map(p=>p.analisis).join(', '))+')':''}. Saldrán como <strong>Pendiente</strong>, con casillas en blanco para anotar a mano.</span></div>`;
  html += `<p style="margin:10px 0 0;font-size:12px;color:#64748B">PDF: en la ventana de impresión elija «Guardar como PDF». Tamaño Carta.</p></div>`;
  showModalHtml('Ficha bitácora TDM', html, ()=>{
    const fmt = (document.querySelector('input[name="tdm-fmt"]:checked')||{}).value || 'pdf';
    const o = {
      plagas: !!($('tdm-o-plagas')||{}).checked, muestreos: !!($('tdm-o-ms')||{}).checked,
      resultados: !!($('tdm-o-res')||{}).checked, firmas: !!($('tdm-o-firmas')||{}).checked
    };
    closeModal();
    const lista = _tdmKeysPend.map(_tdmDatos).filter(Boolean);
    try {
      if(fmt==='docx') _tdmDocx(lista, o); else _tdmPdf(lista, o);
    } catch(e){ console.error('Ficha TDM:', e); setS('No se pudo generar la ficha: '+e.message,'err'); }
  }, uno ? 'Descargar' : 'Descargar '+datos.length+' fichas', 'btn-gd');
}

// Búsqueda › Más: fichas de los expedientes marcados.
function fichasTdmMarcadas(){
  const checked = [...document.querySelectorAll('.panel-chk:checked')];
  if(!checked.length){ setS('Marque uno o más expedientes en la lista.','warn'); return; }
  const keys = [];
  checked.forEach(c=>{ const k=_tdmKey(c.dataset.res, c.dataset.yr, c.dataset.sol); if(k && keys.indexOf(k)<0) keys.push(k); });
  abrirFichaTdm(keys);
}

