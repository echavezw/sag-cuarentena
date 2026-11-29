// ══════════════════════════════════════════════
// ── REPORTES PMG (Medios de Verificación Calidad de Servicio) ──
// Un registro único por Solicitud (agrupa filas de Detalle que se repiten
// por plaga/análisis). Columnas obligatorias exigidas por PMG + columnas
// opcionales seleccionables desde CANONICAL_HEADERS.
// ══════════════════════════════════════════════
const RPT_REQUIRED = [
  {key:'Fecha Solicitud', label:'Fecha Solicitud'},
  {key:'Solicitud',       label:'N° Solicitud'},
  {key:'Res.',             label:'N° Res. Autorización'},
  {key:'Fecha Res.',       label:'Fecha Res. Autorización'},
  {key:'Importador',       label:'Importador'},
  {key:'Rut',               label:'Rut Importador'},
  {key:'Especie',           label:'Especies a Importar'},
  {key:'Origen',            label:'País de Origen'},
  {key:'Res. Término',      label:'N° Res. Término'},
  {key:'Fecha Res.4',       label:'Fecha Res. Término'},
  {key:'Fecha de Ingreso',  label:'Fecha de Ingreso'},
  {key:'Status',            label:'Status'},
];
const RPT_REQ_KEYS = RPT_REQUIRED.map(c=>c.key);
const RPT_LABELS   = Object.fromEntries(RPT_REQUIRED.map(c=>[c.key,c.label]));
const RPT_OPTIONAL = CANONICAL_HEADERS.filter(h=>!RPT_REQ_KEYS.includes(h));
const RPT_DATE_COLS = new Set(['Fecha Solicitud','Fecha Res.','Fecha Res.4','Fecha de Ingreso']);

// Estatus para Reporte PMG: reutiliza el MISMO cálculo de badge real que usa
// el resto del sistema (Búsqueda Rápida / Todos los Registros — funciones
// badgeEstadoEntrada + calcBadgePriority), no una lógica inventada aparte.
// Esto asegura que el reporte diga exactamente lo mismo que ya se ve en el
// panel para ese registro. Luego se agrupa la etiqueta real (que tiene ~20
// variantes internas) en las 4 categorías que exige el reporte PMG:
//   - Entregada    : el material ya fue entregado (Terminada/Entregada,
//                    Entregada — Pend. Cierre, o Fecha Entrega ya registrada)
//   - No Recibida  : resolución firmada pero material nunca llegó a ECA,
//                    vencida sin recibir, o envío del portal quedó incompleto
//   - Anulada      : Rechazada, Cancelada o Anulada — la solicitud no sigue
//   - En Proceso   : cualquier otro estado intermedio (recibida, injertada,
//                    en análisis, liberada pendiente de cierre, etc.)
function _pmgEstatus(row) {
  const entregadaFecha = String(row['Entregada']||'').trim();
  if (entregadaFecha) return 'Entregada';

  const res = String(row['Res.']||'').trim();
  const rows = _filasDelRegistro(row);
  const beEntrada = badgeEstadoEntrada(row['Status'], res);
  const bp = beEntrada
    ? {label: beEntrada.label}
    : (res
        ? (rows.length ? calcBadgePriority(rows) : _badgeResolucionSinMaterial(row))
        : {label: row['Estado Res.']||'Sin Firma'});
  const label = String(bp.label||'').trim();

  if (/Entregada/.test(label)) return 'Entregada';
  if (label==='Rechazada' || label==='Cancelada' || label==='Anulada') return 'Anulada';
  if (/No Recibida/.test(label) || label==='Envío Incompleto') return 'No Recibida';
  return 'En Proceso';
}

let _rptSelectedCols = new Set(); // columnas opcionales activas (las obligatorias siempre van)
let _rptRows = []; // último resultado generado (deduplicado por Solicitud)

function _rptOrderedCols() {
  const opt = CANONICAL_HEADERS.filter(h=>!RPT_REQ_KEYS.includes(h) && _rptSelectedCols.has(h));
  return [...RPT_REQ_KEYS, ...opt];
}

function initReportePMG() {
  if($('rpt-desde') && !$('rpt-desde').value) $('rpt-desde').value='2025-07-01';
  if($('rpt-hasta') && !$('rpt-hasta').value) $('rpt-hasta').value='2026-06-30';
  _buildRptColToggle();
  generarReportePMG();
}

function _buildRptColToggle() {
  const wrap=$('rpt-col-toggle-wrap'); if(!wrap) return;
  wrap.innerHTML='';
  RPT_REQUIRED.forEach(c=>{
    const b=document.createElement('span');
    b.textContent=c.label;
    b.title='Columna obligatoria (PMG)';
    b.style.cssText='font-size:12px;padding:3px 7px;border-radius:6px;background:var(--gold-bg,#f5ecd8);color:var(--inkv,#333);border:1px solid var(--g200);opacity:.85';
    wrap.appendChild(b);
  });
  RPT_OPTIONAL.forEach(key=>{
    const active=_rptSelectedCols.has(key);
    const b=document.createElement('button');
    b.type='button';
    b.textContent=key;
    b.style.cssText='font-size:12px;padding:3px 7px;border-radius:6px;cursor:pointer;border:1px solid var(--g200);'
      +(active?'background:var(--nv);color:#fff':'background:var(--wh);color:var(--g400)');
    b.onclick=()=>{
      if(_rptSelectedCols.has(key)) _rptSelectedCols.delete(key); else _rptSelectedCols.add(key);
      _buildRptColToggle();
      _renderReportePMG(_rptRows);
    };
    wrap.appendChild(b);
  });
}

function limpiarReportePMG() {
  if($('rpt-desde')) $('rpt-desde').value='2025-07-01';
  if($('rpt-hasta')) $('rpt-hasta').value='2026-06-30';
  _rptSelectedCols = new Set();
  _buildRptColToggle();
  generarReportePMG();
}

function generarReportePMG() {
  if(!gsData.length) { setS('Sin datos cargados.','warn'); return; }
  const desde=$('rpt-desde')?$('rpt-desde').value:'';
  const hasta=$('rpt-hasta')?$('rpt-hasta').value:'';
  const inRange = v => { const d=fmtD(v||''); return !!d && (!desde||d>=desde) && (!hasta||d<=hasta); };
  // Filas cuya Fecha Solicitud, Fecha Res. (autorización) o Fecha Res.4 (término) caen en el período
  const matchRows = gsData.filter(r =>
    inRange(r['Fecha Solicitud']) || inRange(r['Fecha Res.']) || inRange(r['Fecha Res.4'])
  );
  // Agrupar por N° de Solicitud (fallback Res. si no hay Solicitud) para evitar
  // filas repetidas por plaga/análisis — un registro por solicitud.
  const groups = {};
  matchRows.forEach(r=>{
    const sol=String(r['Solicitud']||'').trim();
    const res=String(r['Res.']||'').trim();
    const key = sol || (res?('__res__'+res):'');
    if(!key) return;
    (groups[key]=groups[key]||[]).push(r);
  });
  const out = Object.values(groups).map(rows=>{
    // Coalescer campo por campo: cada columna toma el primer valor no vacío
    // entre TODAS las filas del grupo (una fila puede tener Origen lleno y
    // otra Res. Término lleno — elegir "la mejor fila completa" perdía datos).
    const merged = {};
    CANONICAL_HEADERS.forEach(k=>{
      if(k==='Especie') return;
      let v='';
      for(const r of rows){ const rv=r[k]; if(rv!==undefined && String(rv).trim()!==''){ v=rv; break; } }
      merged[k]=v;
    });
    let especies=[...new Set(rows.map(r=>String(r['Especie']||'').trim()).filter(Boolean))];
    // El análisis Entomológico se registra a nivel de género (ej. "Prunus spp."),
    // no de especie real. Si la solicitud ya tiene especies específicas en otros
    // análisis, se descarta el genérico "spp." para no duplicar/confundir.
    const especiesReales = especies.filter(e => !/\bspp\.?\s*$/i.test(e));
    if(especiesReales.length) especies = especiesReales;
    merged['Especie']=especies.join('; ');
    return merged;
  });
  out.sort((a,b)=>String(fmtD(a['Fecha Solicitud'])||'').localeCompare(String(fmtD(b['Fecha Solicitud'])||'')));
  _rptRows = out;
  _renderReportePMG(out);
  setS(`${out.length} solicitudes únicas en el período (${desde||'—'} a ${hasta||'—'}).`,'ok');
}

function _renderReportePMG(rows) {
  const thead=$('rpt-thead'), tbody=$('rpt-tbody'), info=$('rpt-info');
  if(!thead||!tbody) return;
  const cols=_rptOrderedCols();
  if(info) info.textContent=`${rows.length} registros · ${cols.length} columnas`;
  thead.innerHTML='<tr>'+cols.map(c=>`<th>${RPT_LABELS[c]||c}</th>`).join('')+'</tr>';
  if(!rows.length){ tbody.innerHTML=`<tr><td colspan="${cols.length||1}" style="text-align:center;padding:20px;color:var(--g400)">Sin resultados en el período seleccionado.</td></tr>`; return; }
  tbody.innerHTML = rows.map(r=>'<tr>'+cols.map(c=>{
    let v=r[c]||'';
    if(c==='Status') v=_pmgEstatus(r);
    else if(RPT_DATE_COLS.has(c)) v=fmtDisplay(v);
    return `<td>${v}</td>`;
  }).join('')+'</tr>').join('');
}

function descargarExcelReportePMG() {
  if(!_rptRows.length){ setS('Genere el reporte primero.','warn'); return; }
  const cols=_rptOrderedCols();
  const cellVal=(r,c)=>{
    let v=r[c]||'';
    if(c==='Status') v=_pmgEstatus(r);
    else if(RPT_DATE_COLS.has(c)) v=fmtDisplay(v);
    return v;
  };
  // Delimitador ";" — con "," Excel en configuración regional Chile/Español no
  // reconoce el separador (usa ";" como separador de listas por defecto) y
  // vuelca todo en una sola columna, desalineando filas.
  const esc2=v=>{ const s=String(v||''); return s.includes(';')||s.includes(',')||s.includes('"')||s.includes('\n')?'"'+s.replace(/"/g,'""')+'"':s; };
  const csv='\uFEFF'+cols.map(c=>RPT_LABELS[c]||c).join(';')+'\n'+_rptRows.map(r=>cols.map(c=>esc2(cellVal(r,c))).join(';')).join('\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));
  a.download='ECA_Reporte_PMG_'+new Date().toISOString().slice(0,10)+'.csv';
  a.click();
  setS('Reporte PMG descargado.','ok');
}

// ══════════════════════════════════════════════════════════════════════════
// INFORME MENSUAL DE CUARENTENAS (ECA) — F-IIT-IMP-PA-018
// Cumulativo por Res.+Fecha Res. <= fin del mes/año seleccionado. Un registro
// único por Resolución (agrupa filas de Detalle repetidas por plaga/análisis),
// igual patrón de deduplicación que Reportes PMG (_filasDelRegistro / merge).
// ══════════════════════════════════════════════════════════════════════════
const SHEET_INFORMES = 'InformesMensuales';
const INFORMES_HEADERS = ['Mes','Año','Nombre Informe','Fecha Generación','Generado Por','Cant. Registros','Datos JSON','Enviado','Fecha Envío','Destinatario'];
let _informesTabAsegurada = false;
const MESES_NOMBRES = ['','Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

const INF_COLS = [
  {key:'resAnio',   label:'N° Resolución/año'},
  {key:'estado',    label:'Estado Cuarentena'},
  {key:'tipoCuar',  label:'Tipo de Cuarentena'},
  {key:'tipoEC',    label:'Tipo Estación Cuarentenaria'},
  {key:'importador',label:'Importador'},
  {key:'especie',   label:'Especie(s)', align:'left'},
  {key:'origen',    label:'País de origen'},
  {key:'fechaRecep',label:'Fecha Recepción material vegetal'},
  {key:'fechaEstab',label:'Fecha Establecimiento'},
  {key:'cda',       label:'N° CDA / Aviso llegada'},
  {key:'resTermino',label:'N° y Fecha Res. Término'},
  {key:'resDestr',  label:'N° y Fecha Res. Destrucción/Eliminación'},
  {key:'obs',       label:'Actividades/Observaciones', align:'left'}
];
function _infColAlign(key) {
  const c = INF_COLS.find(x=>x.key===key);
  return (c && c.align) ? c.align : 'center';
}

let _infRows = []; // último informe generado en memoria (antes de guardar)
let _infGuardados = []; // filas leídas de InformesMensuales

function initInformeMensual() {
  const hoy = new Date();
  const selMes = $('inf-mes'), inpAnio = $('inf-anio');
  if(selMes && !selMes.dataset.init) { selMes.value = String(hoy.getMonth()+1); selMes.dataset.init='1'; }
  if(inpAnio && !inpAnio.value) inpAnio.value = String(hoy.getFullYear());
  cargarInformesGuardados();
}

// Regla de Estado Cuarentena — 7 casos definidos con Eduardo (ver hilo de diseño).
// El resultado queda pre-cargado en un <select> editable por fila en la vista previa.
function _estadoCuarentena(r) {
  const resDestr = String(r['Res. Destrucción/Eliminación']||'').trim();
  const statusRaw = String(r['Status']||'').trim();
  const estado3 = String(r['Estado']||'').trim(); // Etapa III: Injertada/Plantada/Recibida/No Recibida/No Recibida-Destruida en Punto de Ingreso
  // Se reconoce tanto por la columna dedicada (N° Res. Destrucción/Eliminación,
  // cargada desde Etapa III/VII) como por el Status literal, y también si el
  // material fue destruido directamente en el punto de ingreso (Etapa III) —
  // cubre registros marcados antes de que existieran los campos de resolución
  // dedicados, para que el informe no los pierda.
  if(resDestr || ['Destruida','Eliminada','Desistida'].includes(statusRaw) || estado3==='No Recibida/Destruida en Punto de Ingreso') {
    if(statusRaw==='Desistida') return 'Desistida';
    if(statusRaw==='Eliminada') return 'Eliminada';
    return 'Destruida';
  }
  const terminada = String(r['Terminada']||'').trim();
  const liberada = String(r['Liberada']||'').trim();
  if(/^s[ií]$/i.test(terminada) || /^s[ií]$/i.test(liberada)) return 'Terminada';

  // 'Estado Res.' es un subestado administrativo interno de Etapa II (Sin
  // Firma / Enviada a Firma Res. Ingreso / Vencida / Vigente / vacío) — NO es
  // directamente uno de los 7 estados del informe oficial. Para el informe,
  // lo único que importa es: ¿venció el plazo sin que entrara el material?, y
  // si no, ¿ya entró y se estableció el material o sigue sin ingresar?
  // "Sin Firma"/"Enviada a Firma" NO implican que la cuarentena no esté
  // vigente — solo describen el trámite documental de la resolución.
  //
  // IMPORTANTE: 'Fecha Recepcion' registra cuándo SAG recibió la SOLICITUD
  // (trámite electrónico del portal de importadores), NO cuándo llegó el
  // material vegetal físicamente — usarla como señal de recepción física
  // producía falsos "Vigente" en resoluciones vencidas sin material recibido
  // (bug detectado en la 3814/2026). La señal correcta es el campo 'Estado'
  // de Etapa III, que es donde SAG registra si el material efectivamente
  // llegó y se estableció (Injertada/Plantada/Recibida).
  // IMPORTANTE: 'Fecha Recepcion' registra cuándo SAG recibió la SOLICITUD
  // (trámite electrónico del portal de importadores), NO cuándo llegó el
  // material vegetal físicamente — usarla como señal de recepción física
  // producía falsos "Vigente" en resoluciones vencidas sin material recibido
  // (bug detectado en la 3814/2026). La señal correcta es 'Fecha de Ingreso'
  // (fecha real en que el material llega desde el aeropuerto a ECA), el mismo
  // campo que usa el resto del sistema como fuente de verdad de "recibida"
  // (ver items.push 'Recepción' en la ficha resumen). Se respalda con el
  // flag 'Recibida' y, en su defecto, el Estado de Etapa III / Fecha
  // Injertación por si el dato quedó incompleto.
  const estadoRes = String(r['Estado Res.']||'').trim();
  const fechaIngreso = String(r['Fecha de Ingreso']||'').trim();
  const fechaInjert = String(r['Fecha Injertación']||'').trim();
  const recibidaFlag = String(r['Recibida']||'').trim().toLowerCase()==='si';
  const recibido = recibidaFlag || !!fechaIngreso || ['Injertada','Plantada','Recibida'].includes(estado3) || !!fechaInjert;

  const vigHasta = _plazoVigenciaISO(r);
  const hoyISO = new Date().toISOString().slice(0,10);
  const vencidaPorFecha = !!(vigHasta && vigHasta < hoyISO);
  const vencidaPorEstado = /^vencida$/i.test(estadoRes);
  if((vencidaPorFecha || vencidaPorEstado) && !recibido) return 'Caducada';

  return recibido ? 'Vigente' : 'Pendiente';
}

// Replica exactamente la regla de autoEstadoRes() (Etapa II): el plazo real
// de vigencia es Vigencia Desde + 30 días ('Vigencia Hasta', que se calcula
// en pantalla pero NO se guarda como columna propia en el Sheet — por eso
// hay que recalcularlo aquí), salvo que exista una 'Vigencia Final Hasta'
// posterior (extensión/modificación de resolución), en cuyo caso manda esa.
// BUG previo: se usaba 'Vigencia Desde' directamente como si fuera la fecha
// de término cuando 'Vigencia Final Hasta' estaba vacía, marcando como
// caducadas resoluciones que recién estaban empezando su plazo.
function _plazoVigenciaISO(r) {
  const vigDesde = fmtD(r['Vigencia Desde']||'');
  const vfHasta  = fmtD(r['Vigencia Final Hasta']||'');
  const prorroga = fmtD(r['Prórroga']||'');
  // La Res. Modificación suele SER la prórroga (se emite justamente para
  // extender el plazo), así que su fecha también entra como candidata.
  const fecMod   = fmtD(r['Fec. Mod.']||'');
  const candidatos = [];
  if(vigDesde) {
    const d = new Date(vigDesde+'T00:00:00');
    if(!isNaN(d)) { d.setDate(d.getDate()+30); candidatos.push(d.toISOString().slice(0,10)); }
  }
  if(vfHasta) candidatos.push(vfHasta);
  if(prorroga) candidatos.push(prorroga);
  if(fecMod) candidatos.push(fecMod);
  if(!candidatos.length) return '';
  return candidatos.sort().pop(); // la más tardía manda, igual que autoEstadoRes()
}

const TERMINAL_STATES = ['Terminada','Caducada','Destruida','Desistida','Eliminada'];

// Construye el set de N° Resolución/año que ya aparecieron con estado terminal
// en algún informe guardado de un período ANTERIOR al seleccionado. Una vez que
// un caso se reportó como cerrado, no vuelve a aparecer en informes siguientes
// — el objetivo del informe es seguimiento de lo activo, no un archivo histórico
// acumulativo. Se recalcula desde InformesMensuales (nunca desde memoria vieja)
// para que sea correcto aunque se generen informes fuera de orden.
function _construirSetCerradosAnteriores(mes, anio) {
  const set = new Set();
  const periodoActual = anio*100+mes;
  _infGuardados.forEach(g=>{
    const gMes = parseInt(g['Mes'],10), gAnio = parseInt(g['Año'],10);
    if(!gMes || !gAnio) return;
    if(gAnio*100+gMes >= periodoActual) return; // solo períodos estrictamente anteriores
    let rows = [];
    try { rows = JSON.parse(g['Datos JSON']||'[]'); } catch(e) { return; }
    rows.forEach(r=>{
      if(TERMINAL_STATES.includes(r.estado) && r.resAnio) set.add(r.resAnio);
    });
  });
  return set;
}

async function generarInformeMensual() {
  if(!gsData.length) { setS('Sin datos cargados.','warn'); return; }
  const mes = parseInt($('inf-mes').value,10);
  const anio = parseInt($('inf-anio').value,10);
  if(!mes || !anio) { setS('Seleccione mes y año.','warn'); return; }
  const finMesISO = new Date(anio, mes, 0).toISOString().slice(0,10); // último día del mes
  // Ventana de 24 meses: si se pide agosto 2026, solo se considera desde
  // agosto 2024 en adelante. Evita arrastrar cuarentenas antiguas (2017,
  // 2018...) que ya perdieron relevancia práctica para el seguimiento mensual.
  const desdeISO = new Date(anio-2, mes-1, 1).toISOString().slice(0,10);
  const incluirCerradas = !!($('inf-incluir-cerradas') && $('inf-incluir-cerradas').checked);

  try { await cargarInformesGuardados(); } catch(e) { /* si falla, sigue con lo que haya en memoria */ }
  const cerradosAnteriores = incluirCerradas ? new Set() : _construirSetCerradosAnteriores(mes, anio);

  const matchRows = gsData.filter(r=>{
    const res = String(r['Res.']||'').trim();
    if(!res) return false;
    const fres = fmtD(r['Fecha Res.']||'');
    if(!fres || fres > finMesISO) return false;
    return fres >= desdeISO;
  });

  const groups = {};
  matchRows.forEach(r=>{
    const res = String(r['Res.']||'').trim();
    const anioRes = fmtD(r['Fecha Res.']||'').substring(0,4);
    const key = res+'|'+anioRes;
    (groups[key]=groups[key]||[]).push(r);
  });

  const totalGrupos = Object.keys(groups).length;
  const out = Object.values(groups).map(rows=>{
    const merged = {};
    CANONICAL_HEADERS.forEach(k=>{
      if(k==='Especie') return;
      let v='';
      for(const r of rows){ const rv=r[k]; if(rv!==undefined && String(rv).trim()!==''){ v=rv; break; } }
      merged[k]=v;
    });
    let especies=[...new Set(rows.map(r=>String(r['Especie']||'').trim()).filter(Boolean))];
    const especiesReales = especies.filter(e => !/\bspp\.?\s*$/i.test(e));
    if(especiesReales.length) especies = especiesReales;
    merged['Especie']=especies.join('; ');

    const anioRes = fmtD(merged['Fecha Res.']||'').substring(0,4) || String(new Date(merged['Fecha Res.']||'').getFullYear()||'');
    const resTermTxt = merged['Res. Término'] ? (merged['Res. Término']+(merged['Fecha Res.4']?(' / '+fmtDisplay(merged['Fecha Res.4'])):'')) : '';
    const resDestrTxt = merged['Res. Destrucción/Eliminación'] ? (merged['Res. Destrucción/Eliminación']+(merged['Fecha Res. Destrucción/Eliminación']?(' / '+fmtDisplay(merged['Fecha Res. Destrucción/Eliminación'])):'')) : '';

    return {
      resAnio:   merged['Res.'] + (anioRes?('/'+anioRes):''),
      estado:    _estadoCuarentena(merged),
      tipoCuar:  'Absoluta',
      tipoEC:    '1',
      importador: merged['Importador']||'',
      especie:   merged['Especie']||'',
      origen:    merged['Origen']||'',
      // 'Fecha de Ingreso' = fecha real de llegada del material desde el
      // aeropuerto a ECA (Etapa III) — es la fecha correcta para este campo
      // del informe oficial, NO 'Fecha Recepcion' (que es la fecha en que
      // SAG recibió la solicitud/trámite del portal, un concepto distinto).
      fechaRecep: merged['Fecha de Ingreso'] ? fmtDisplay(merged['Fecha de Ingreso']) : '',
      fechaEstab: merged['Fecha Injertación'] ? fmtDisplay(merged['Fecha Injertación']) : '',
      cda:       merged['N° CDA']||'',
      resTermino: resTermTxt,
      resDestr:  resDestrTxt,
      obs:       merged['Obs.']||'',
      _importador: merged['Importador']||'',
      _fechaResISO: fmtD(merged['Fecha Res.']||'')
    };
  }).filter(r => !cerradosAnteriores.has(r.resAnio));

  const omitidos = totalGrupos - out.length;

  out.sort((a,b)=>String(a._fechaResISO||'').localeCompare(String(b._fechaResISO||'')));
  _infRows = out;
  _renderInformeMensual(out);
  const resumen = $('inf-resumen');
  if(resumen) {
    const cont = {}; out.forEach(r=>{ cont[r.estado]=(cont[r.estado]||0)+1; });
    const badges = Object.keys(cont).map(k=>
      `<span style="display:inline-block;margin:0 8px 6px 0;padding:4px 10px;border-radius:10px;font-size:12px;font-weight:600;border:1px solid;${_infEstadoStyle(k)}">${k}: <b>${cont[k]}</b></span>`
    ).join('');
    const diag = `<div style="font-size:12px;color:var(--g400);font-family:var(--mono);margin-top:2px">
      ${_infGuardados.length} informe(s) previo(s) encontrado(s) en InformesMensuales · ${omitidos} resolución(es) excluida(s) por cierre ya reportado · ventana: ${fmtDisplay(desdeISO)} a ${fmtDisplay(finMesISO)}
      </div>`;
    resumen.innerHTML = badges + diag;
  }
  setS(`${out.length} cuarentenas listadas a ${MESES_NOMBRES[mes]} ${anio}.`+(omitidos?` (${omitidos} cerradas en meses anteriores omitidas — marque "Incluir cerradas" para verlas).`:''),'ok');
}

// Colores de badge por Estado Cuarentena — según definición SAG:
// rojo = cerrado con problema (Caducada/Destruida/Desistida/Eliminada/Terminada
// también en rojo aquí, por convención del cuadro entregado), amarillo =
// Pendiente, verde = Vigente.
const INF_ESTADO_COLOR = {
  'Caducada':  {bg:'#fdecea', fg:'#c0392b', border:'#e6a29c'},
  'Destruida': {bg:'#fdecea', fg:'#c0392b', border:'#e6a29c'},
  'Desistida': {bg:'#fdecea', fg:'#c0392b', border:'#e6a29c'},
  'Eliminada': {bg:'#fdecea', fg:'#c0392b', border:'#e6a29c'},
  'Terminada': {bg:'#fdecea', fg:'#c0392b', border:'#e6a29c'},
  'Pendiente': {bg:'#fdf3d8', fg:'#8a6d1a', border:'#e8d18a'},
  'Vigente':   {bg:'#e6f6ec', fg:'#1a7a3c', border:'#a3d9b8'}
};
function _infEstadoStyle(estado) {
  const c = INF_ESTADO_COLOR[estado] || {bg:'#f0f0f0', fg:'#555', border:'#ccc'};
  return `background:${c.bg};color:${c.fg};border-color:${c.border}`;
}

function _renderInformeMensual(rows) {
  const thead=$('inf-thead'), tbody=$('inf-tbody'), info=$('inf-info');
  if(!thead||!tbody) return;
  if(info) info.textContent = `${rows.length} registros`;
  thead.innerHTML = '<tr>'+INF_COLS.map(c=>`<th style="text-align:${_infColAlign(c.key)}">${c.label}</th>`).join('')+'</tr>';
  if(!rows.length){ tbody.innerHTML = `<tr><td colspan="${INF_COLS.length}" style="text-align:center;padding:20px;color:var(--g400)">Sin cuarentenas en el período seleccionado.</td></tr>`; return; }
  const estadosOpts = ['Vigente','Pendiente','Caducada','Destruida','Desistida','Eliminada','Terminada'];
  tbody.innerHTML = rows.map((r,i)=>'<tr>'+INF_COLS.map(c=>{
    if(c.key==='estado') {
      return `<td style="text-align:center"><select onchange="_infRows[${i}].estado=this.value;this.style.cssText='font-size:12px;padding:2px 6px;border-radius:10px;border:1px solid;font-weight:600;text-align:center;text-align-last:center;'+_infEstadoStyle(this.value)" style="font-size:12px;padding:2px 6px;border-radius:10px;border:1px solid;font-weight:600;text-align:center;text-align-last:center;${_infEstadoStyle(r.estado)}">${
        estadosOpts.map(o=>`<option value="${o}" ${o===r.estado?'selected':''}>${o}</option>`).join('')
      }</select></td>`;
    }
    return `<td style="text-align:${_infColAlign(c.key)}">${r[c.key]||''}</td>`;
  }).join('')+'</tr>').join('');
}

// Colores de fondo para .xlsx (mismos códigos hex que INF_ESTADO_COLOR, sin
// '#', formato que espera xlsx-js-style). fg = texto, bg = fondo de celda.
const INF_ESTADO_COLOR_XLSX = {
  'Caducada':  {bg:'FDECEA', fg:'C0392B'},
  'Destruida': {bg:'FDECEA', fg:'C0392B'},
  'Desistida': {bg:'FDECEA', fg:'C0392B'},
  'Eliminada': {bg:'FDECEA', fg:'C0392B'},
  'Terminada': {bg:'FDECEA', fg:'C0392B'},
  'Pendiente': {bg:'FDF3D8', fg:'8A6D1A'},
  'Vigente':   {bg:'E6F6EC', fg:'1A7A3C'}
};

function descargarExcelInformeMensual() {
  if(!_infRows.length){ setS('Genere el informe primero.','warn'); return; }
  if(typeof XLSX === 'undefined') { setS('La librería de Excel aún está cargando, intente en unos segundos.','warn'); return; }
  const mes = parseInt($('inf-mes').value,10), anio = parseInt($('inf-anio').value,10);
  const nombre = `Informe Mensual de Cuarentenas (ECA) ${MESES_NOMBRES[mes]} ${anio}`;

  // Encabezado
  const aoa = [INF_COLS.map(c=>c.label)];
  _infRows.forEach(r=> aoa.push(INF_COLS.map(c=>r[c.key]||'')));

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Ancho de columna: según el contenido más largo de esa columna (incluido
  // el encabezado), con un tope para Especie/Observaciones (columnas de
  // texto libre) equivalente a ~2-3 celdas estándar, para que no se disparen.
  const ANCHO_TOPE_LIBRE = 42; // ~2-3 celdas estándar
  ws['!cols'] = INF_COLS.map(c=>{
    let maxLen = c.label.length;
    _infRows.forEach(r=>{ const v=String(r[c.key]||''); if(v.length>maxLen) maxLen=v.length; });
    let wch = maxLen + 2;
    if(c.align==='left') wch = Math.min(wch, ANCHO_TOPE_LIBRE); // Especie / Obs
    return {wch: Math.max(wch, 8)};
  });

  // Encabezado: fondo navy, texto claro, negrita, centrado
  const range = XLSX.utils.decode_range(ws['!ref']);
  for(let c=range.s.c; c<=range.e.c; c++){
    const cellRef = XLSX.utils.encode_cell({r:0, c});
    if(!ws[cellRef]) continue;
    ws[cellRef].s = {
      fill:{fgColor:{rgb:'0A1628'}},
      font:{color:{rgb:'E8E6DE'}, bold:true, sz:10},
      alignment:{horizontal:'center', vertical:'center', wrapText:true}
    };
  }

  // Filas de datos: alineación por columna (izquierda solo en
  // Especie/Observaciones, centrado en el resto) y color de fondo/texto en
  // la columna Estado Cuarentena según el código de badges (rojo/amarillo/verde).
  const iEstado = INF_COLS.findIndex(c=>c.key==='estado');
  _infRows.forEach((r,ri)=>{
    INF_COLS.forEach((c,ci)=>{
      const cellRef = XLSX.utils.encode_cell({r:ri+1, c:ci});
      if(!ws[cellRef]) return;
      const align = c.align==='left' ? 'left' : 'center';
      const style = { alignment:{horizontal:align, vertical:'center', wrapText: c.align==='left'} };
      if(ci===iEstado) {
        const col = INF_ESTADO_COLOR_XLSX[r.estado] || {bg:'F0F0F0', fg:'555555'};
        style.fill = {fgColor:{rgb:col.bg}};
        style.font = {color:{rgb:col.fg}, bold:true};
      }
      ws[cellRef].s = style;
    });
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Informe Mensual');
  XLSX.writeFile(wb, nombre+'.xlsx');
  setS('Informe descargado.','ok');
}

// Descarga/imprime en PDF el informe recién generado (aún no guardado): abre
// el HTML en una ventana nueva y dispara el diálogo de impresión, donde el
// usuario elige "Guardar como PDF". Mismo mecanismo que el PDF de informes
// ya guardados, sin depender de que se haya guardado antes.
function descargarPdfInformePrevia() {
  if(!_infRows.length){ setS('Genere el informe primero.','warn'); return; }
  const mes = parseInt($('inf-mes').value,10), anio = parseInt($('inf-anio').value,10);
  const html = _construirHTMLInformeMensual(mes, anio, _infRows);
  const w = window.open('', '_blank');
  if(!w) { setS('El navegador bloqueó la ventana emergente. Habilite pop-ups para este sitio.','warn'); return; }
  w.document.write(html);
  w.document.close();
  setTimeout(()=>{ try{ w.print(); }catch(e){} }, 400);
}

// Construye el HTML del informe (mismo estilo navy/gold del sistema) — se usa
// tanto para la vista previa antes de enviar como para convertir a PDF en
// Code.gs (reutiliza htmlBase64ToPdfBlob_, igual que el timbre de recepción).
function _construirHTMLInformeMensual(mes, anio, rows) {
  const filas = rows.map(r=>{
    return '<tr>'+INF_COLS.map(c=>{
      const align = _infColAlign(c.key);
      if(c.key==='estado') {
        const col = INF_ESTADO_COLOR[r.estado] || {bg:'#f0f0f0', fg:'#555', border:'#ccc'};
        const badge = `<span style="display:inline-block;padding:2px 8px;border-radius:9px;font-weight:bold;text-align:center;background:${col.bg};color:${col.fg};border:1px solid ${col.border}">${r.estado||''}</span>`;
        return `<td style="text-align:center">${badge}</td>`;
      }
      return `<td style="text-align:${align}">${r[c.key]||''}</td>`;
    }).join('')+'</tr>';
  }).join('');
  return `<html><head><meta charset="utf-8"><style>
    body{font-family:Arial,Helvetica,sans-serif;margin:0;padding:26px;color:#0F172A;font-size:11px}
    h1{font-size:16px;color:#0F172A;border-bottom:2px solid #006cb8;padding-bottom:8px;margin:0 0 4px}
    .sub{font-size:11px;color:#556;margin-bottom:16px}
    table{border-collapse:collapse;width:100%}
    th{background:#005691;color:#fff;font-size:9.5px;padding:6px 5px}
    td{border:1px solid #ccc;padding:5px;font-size:9.5px;vertical-align:top}
    tr:nth-child(even) td{background:#f7f6f2}
    .pie{margin-top:16px;font-size:9px;color:#667}
  </style></head><body>
  <h1>Informe Mensual de Cuarentenas (ECA)</h1>
  <div class="sub">SAG — Estación de Cuarentena Agrícola (ECA), Región Metropolitana &nbsp;·&nbsp; Período: ${MESES_NOMBRES[mes]} ${anio} &nbsp;·&nbsp; ${rows.length} cuarentenas</div>
  <table><thead><tr>${INF_COLS.map(c=>`<th style="text-align:${_infColAlign(c.key)}">${c.label}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table>
  <div class="pie">Generado automáticamente por el sistema SAG Cuarentena Vegetal — F-IIT-IMP-PA-018.</div>
  </body></html>`;
}

async function _asegurarTabInformes() {
  if(_informesTabAsegurada) return;
  const sheetMeta = await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
  const sheetMetaJson = await sheetMeta.json();
  if(!sheetMeta.ok) throw new Error('No se pudo leer la estructura del Sheet: '+(sheetMetaJson.error?.message||sheetMeta.status));
  const tab = (sheetMetaJson.sheets||[]).find(s=>s.properties?.title===SHEET_INFORMES);
  if(!tab) {
    const rAdd = await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({requests:[{addSheet:{properties:{title:SHEET_INFORMES}}}]})});
    if(!rAdd.ok) { const j=await rAdd.json().catch(()=>({})); throw new Error('No se pudo crear la pestaña InformesMensuales: '+(j.error?.message||rAdd.status)); }
    const rHdr = await fetch(
      `${BASE_URL}/${GS.sheetId}/values/${SHEET_INFORMES}!A1?valueInputOption=USER_ENTERED`,
      {method:'PUT',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[INFORMES_HEADERS]})});
    if(!rHdr.ok) { const j=await rHdr.json().catch(()=>({})); throw new Error('No se pudo escribir el encabezado de InformesMensuales: '+(j.error?.message||rHdr.status)); }
  }
  _informesTabAsegurada = true;
}

async function cargarInformesGuardados() {
  const tbody = $('inf-guardados-tbody');
  if(!tbody) return;
  try {
    await ensureToken();
    await _asegurarTabInformes();
    const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_INFORMES}?key=${GS.apiKey}`,
      {headers:{Authorization:`Bearer ${accessToken}`}});
    const d = await r.json();
    if(!r.ok) throw new Error(d.error?.message || ('HTTP '+r.status));
    const vals = d.values||[];
    if(vals.length<2) { tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:14px;color:var(--g400)">Sin informes guardados.</td></tr>`; _infGuardados=[]; return; }
    const hdr = vals[0];
    _infGuardados = vals.slice(1).map(row=>{ const o={}; hdr.forEach((h,i)=>o[h]=row[i]||''); return o; }).reverse();
    tbody.innerHTML = _infGuardados.map((g,i)=>`<tr>
      <td>${MESES_NOMBRES[parseInt(g['Mes'],10)]||g['Mes']} ${g['Año']}</td>
      <td>${g['Fecha Generación']}</td>
      <td>${g['Cant. Registros']}</td>
      <td>${/^s[ií]$/i.test(g['Enviado']||'')?'Sí — '+(g['Fecha Envío']||''):'No'}</td>
      <td><button class="btn btn-gh btn-sm" onclick="verInformeGuardado(${i})">Ver</button> <button class="btn btn-gh btn-sm" onclick="descargarPdfInformeGuardado(${i})" title="Descargar/Imprimir PDF">PDF</button> <button class="btn btn-err btn-sm" onclick="eliminarInformeGuardado(${i})" title="Eliminar este informe"><svg class="ic" aria-hidden="true"><use href="#i-trash"/></svg></button></td>
    </tr>`).join('');
  } catch(e) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:14px;color:var(--g400)">Error al cargar: ${e.message}</td></tr>`;
  }
}

// Descarga/imprime en PDF un informe ya guardado: abre el HTML ya construido
// en una ventana nueva y dispara el diálogo de impresión del navegador (el
// usuario elige "Guardar como PDF"). No requiere librerías adicionales.
function descargarPdfInformeGuardado(i) {
  const g = _infGuardados[i]; if(!g) return;
  let rows = [];
  try { rows = JSON.parse(g['Datos JSON']||'[]'); } catch(e) {}
  const mes = parseInt(g['Mes'],10), anio = parseInt(g['Año'],10);
  const html = _construirHTMLInformeMensual(mes, anio, rows);
  const w = window.open('', '_blank');
  if(!w) { setS('El navegador bloqueó la ventana emergente. Habilite pop-ups para este sitio.','warn'); return; }
  w.document.write(html);
  w.document.close();
  setTimeout(()=>{ try{ w.print(); }catch(e){} }, 400);
}

// Elimina definitivamente un informe guardado — localiza la fila real en
// InformesMensuales (por Fecha Generación + Nombre Informe, combinación
// única) y la borra con deleteDimension, mismo patrón que eliminarRegistrosCompletos.
async function eliminarInformeGuardado(i) {
  const g = _infGuardados[i]; if(!g) return;
  if(!confirm('¿Eliminar definitivamente el informe "'+(g['Nombre Informe']||'')+'"? Esta acción no se puede deshacer.')) return;
  try {
    await ensureToken();
    const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_INFORMES}?key=${GS.apiKey}`,
      {headers:{Authorization:`Bearer ${accessToken}`}});
    const d = await r.json();
    if(!r.ok) throw new Error(d.error?.message || ('HTTP '+r.status));
    const vals = d.values||[];
    const hdr = vals[0]||[];
    const iFecha = hdr.indexOf('Fecha Generación'), iNombre = hdr.indexOf('Nombre Informe');
    let rowIdx = null; // índice 0-based dentro de vals
    for(let idx=1; idx<vals.length; idx++){
      if(vals[idx][iFecha]===g['Fecha Generación'] && vals[idx][iNombre]===g['Nombre Informe']){ rowIdx = idx; break; }
    }
    if(rowIdx===null) throw new Error('No se encontró la fila en la hoja (puede que ya se haya eliminado).');

    const sheetMeta = await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
    const sheetMetaJson = await sheetMeta.json();
    if(!sheetMeta.ok) throw new Error(sheetMetaJson.error?.message || ('HTTP '+sheetMeta.status));
    const tab = (sheetMetaJson.sheets||[]).find(s=>s.properties?.title===SHEET_INFORMES);
    const gridId = tab?.properties?.sheetId ?? null;
    if(gridId===null) throw new Error('No se encontró la pestaña InformesMensuales.');

    const rDel = await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({requests:[{deleteDimension:{range:{sheetId:gridId, dimension:'ROWS', startIndex:rowIdx, endIndex:rowIdx+1}}}]})});
    if(!rDel.ok) { const j=await rDel.json().catch(()=>({})); throw new Error(j.error?.message || rDel.status); }

    setS('Informe eliminado.','ok');
    cargarInformesGuardados();
  } catch(e) {
    setS('Error al eliminar: '+e.message,'err');
  }
}

function verInformeGuardado(i) {
  const g = _infGuardados[i]; if(!g) return;
  let rows = [];
  try { rows = JSON.parse(g['Datos JSON']||'[]'); } catch(e) {}
  const html = `<div style="font-family:var(--serif);font-size:16px;color:var(--gd);margin-bottom:10px">
      ${g['Nombre Informe']||('Informe '+g['Mes']+'/'+g['Año'])}</div>
    <div style="overflow:auto;max-height:60vh;border:1px solid var(--g200);border-radius:var(--rs)">
      <table class="tbl"><thead><tr>${INF_COLS.map(c=>`<th style="text-align:${_infColAlign(c.key)}">${c.label}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r=>'<tr>'+INF_COLS.map(c=>{
        if(c.key==='estado') return `<td style="text-align:center"><span style="display:inline-block;padding:2px 8px;border-radius:9px;font-weight:600;font-size:12px;text-align:center;border:1px solid;${_infEstadoStyle(r.estado)}">${r.estado||''}</span></td>`;
        return `<td style="text-align:${_infColAlign(c.key)}">${r[c.key]||''}</td>`;
      }).join('')+'</tr>').join('')}</tbody></table>
    </div>
    <div style="margin-top:12px;text-align:right"><button class="btn btn-gh btn-sm" onclick="cerrarModal()">Cerrar</button></div>`;
  abrirModal(html);
}

// Abre la ventana de confirmación de envío — nada se manda hasta que el
// usuario haga clic en "Enviar correo" dentro de esta ventana.
function _abrirModalEnvioInforme(mes, anio, rows) {
  const nombreInforme = `Informe Mensual de Cuarentenas (ECA) ${MESES_NOMBRES[mes]} ${anio}`;
  const html = `<div style="font-family:var(--serif);font-size:16px;color:var(--gd);margin-bottom:4px">${nombreInforme}</div>
    <div style="font-size:12px;color:var(--g400);margin-bottom:16px">${rows.length} cuarentenas listadas</div>
    <div class="ff" style="margin-bottom:10px"><label class="lbl">Para</label>
      <input id="inf-mail-to" type="email" placeholder="nivelcentral@sag.gob.cl" style="width:100%"></div>
    <div class="ff" style="margin-bottom:10px"><label class="lbl">Asunto</label>
      <input id="inf-mail-subject" value="${nombreInforme}" style="width:100%"></div>
    <div class="ff" style="margin-bottom:16px"><label class="lbl">Adjunto</label>
      <div style="font-size:12px;padding:8px 10px;border:1px solid var(--g200);border-radius:var(--rs);background:var(--g50,#f8f8f6)"><svg class="ic" aria-hidden="true"><use href="#i-file"/></svg>${nombreInforme}.pdf</div></div>
    <div id="inf-mail-status" style="font-size:12px;margin-bottom:10px"></div>
    <div style="text-align:right;display:flex;gap:8px;justify-content:flex-end">
      <button class="btn btn-gh btn-sm" onclick="cerrarModal()">Cancelar</button>
      <button class="btn btn-nv btn-sm" id="inf-mail-send-btn" onclick="_confirmarEnvioInforme(${mes},${anio})">Enviar correo</button>
    </div>`;
  abrirModal(html);
}

async function _confirmarEnvioInforme(mes, anio) {
  const to = ($('inf-mail-to')?.value||'').trim();
  const subject = ($('inf-mail-subject')?.value||'').trim();
  const statusEl = $('inf-mail-status');
  if(!to) { if(statusEl) statusEl.innerHTML='<span style="color:var(--err,#c0392b)">Ingrese un destinatario.</span>'; return; }
  const btn = $('inf-mail-send-btn'); if(btn) { btn.disabled=true; btn.textContent='Enviando...'; }
  try {
    const htmlInforme = _construirHTMLInformeMensual(mes, anio, _infRows);
    const htmlBase64 = btoa(unescape(encodeURIComponent(htmlInforme)));
    const nombreArchivo = `Informe Mensual de Cuarentenas (ECA) ${MESES_NOMBRES[mes]} ${anio}.pdf`;
    const resp = await fetch(_PORTAL_ENDPOINT, {method:'POST', body: JSON.stringify({
      action:'enviarInformeMensual', adminToken:_ADMIN_TOKEN,
      correo:to, asunto:subject||nombreArchivo, nombreArchivo, htmlBase64
    })});
    const data = await resp.json();
    if(data.ok) {
      await _guardarInformeMensualEnSheet(mes, anio, _infRows, true, to);
      if(statusEl) statusEl.innerHTML='<span style="color:var(--ok,#1a7a3c)">Correo enviado.</span>';
      setS('Informe enviado y guardado.','ok');
      setTimeout(cerrarModal, 900);
      cargarInformesGuardados();
    } else {
      if(statusEl) statusEl.innerHTML='<span style="color:var(--err,#c0392b)">'+(data.error||'Error al enviar.')+'</span>';
      if(btn) { btn.disabled=false; btn.textContent='Enviar correo'; }
    }
  } catch(e) {
    if(statusEl) statusEl.innerHTML='<span style="color:var(--err,#c0392b)">Error de conexión: '+e.message+'</span>';
    if(btn) { btn.disabled=false; btn.textContent='Enviar correo'; }
  }
}

async function _guardarInformeMensualEnSheet(mes, anio, rows, enviado, destinatario) {
  await ensureToken();
  await _asegurarTabInformes();
  const nombreInforme = `Informe Mensual de Cuarentenas (ECA) ${MESES_NOMBRES[mes]} ${anio}`;
  const rowsLimpias = rows.map(r=>{ const o={}; Object.keys(r).forEach(k=>{ if(!k.startsWith('_')) o[k]=r[k]; }); return o; });
  const fila = [
    String(mes), String(anio), nombreInforme, _nowStrSAG(),
    (_currentUserEmail || (typeof _obtenerUsuarioActual==='function' ? await _obtenerUsuarioActual() : '')),
    String(rows.length), JSON.stringify(rowsLimpias),
    enviado ? 'SI' : 'NO', enviado ? _nowStrSAG() : '', destinatario || ''
  ];
  const rApp = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_INFORMES}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {method:'POST',
     headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
     body:JSON.stringify({values:[fila]})});
  if(!rApp.ok) { const j=await rApp.json().catch(()=>({})); throw new Error('No se pudo guardar el informe en la hoja: '+(j.error?.message||rApp.status)); }
  _informesTabAsegurada = true; // ya confirmado que la pestaña existe y acepta escritura
}

async function guardarInformeMensual() {
  if(!_infRows.length) { setS('Genere el informe primero.','warn'); return; }
  const mes = parseInt($('inf-mes').value,10), anio = parseInt($('inf-anio').value,10);
  const enviarCheck = $('inf-enviar-check');
  if(enviarCheck && enviarCheck.checked) {
    _abrirModalEnvioInforme(mes, anio, _infRows);
    return;
  }
  try {
    await _guardarInformeMensualEnSheet(mes, anio, _infRows, false, '');
    setS('Informe guardado.','ok');
    cargarInformesGuardados();
  } catch(e) {
    setS('Error al guardar: '+e.message,'err');
  }
}

// ══════════════════════════════════════════════════════════════════════════
// INFORMES POR PERÍODO — un único panel para 3 tipos de informe (elegidos con
// el selector "Tipo de Informe"), cada uno con su propio criterio de fecha:
//   - levantadas:    Res. Término presente + Fecha Res. Término en el período
//   - recibidas:     Fecha de Ingreso (llegada física del material a ECA) en el período
//   - resoluciones:  Res. presente + Fecha Res. (autorización de ingreso) en el período
// En los 3, lista N° Resolución/Año + fecha del criterio + Importador, con
// total al final. Cada cuarentena ya contabilizada en un informe guardado
// anteriormente DEL MISMO TIPO se excluye automáticamente, para no repetir
// el conteo al generar el siguiente período (ej. cada 2 meses) — los 3 tipos
// llevan su propio historial de deduplicación, ya que son 3 hitos distintos
// de la misma cuarentena y cada uno se cuenta una sola vez en su propia
// línea de tiempo. Persistencia en una sola pestaña Sheet (InformesLevantadas,
// con columna 'Tipo' para distinguir cada informe guardado) para que quede
// como historial consultable entre sesiones.
// ══════════════════════════════════════════════════════════════════════════
const SHEET_INFORMES_LEV = 'InformesLevantadas';
const INFORMES_LEV_HEADERS = ['Mes Desde','Año Desde','Mes Hasta','Año Hasta','Nombre Informe','Fecha Generación','Generado Por','Cantidad Levantadas','Datos JSON','Tipo'];
let _levTabAsegurada = false;
let _levResultado = null; // último cálculo en memoria (antes de guardar): {tipo,mesDesde,anioDesde,mesHasta,anioHasta,items}
let _levGuardados = [];   // TODAS las filas leídas de InformesLevantadas (los 3 tipos mezclados)

const LEV_TIPOS = {
  levantadas: {
    label: 'Cuarentenas Levantadas',
    nombreInforme: 'Cuarentenas Levantadas',
    columnaFecha: 'Fecha Res. Término',
    campoFecha: 'Fecha Res.4',
    requiereCampo: 'Res. Término',
    sustantivo: 'cuarentena(s) levantada(s)',
    descripcion: 'Cuarentenas con Resolución de Término (levantadas) en el período definido, según la Fecha de Resolución de Término.'
  },
  recibidas: {
    label: 'Cuarentenas Recibidas',
    nombreInforme: 'Cuarentenas Recibidas',
    columnaFecha: 'Fecha de Ingreso',
    campoFecha: 'Fecha de Ingreso',
    requiereCampo: null,
    sustantivo: 'cuarentena(s) recibida(s)',
    descripcion: 'Cuarentenas cuyo material vegetal ingresó físicamente a ECA en el período definido, según la Fecha de Ingreso.'
  },
  resoluciones: {
    label: 'Resoluciones de Ingreso Emitidas',
    nombreInforme: 'Resoluciones de Ingreso Emitidas',
    columnaFecha: 'Fecha Res.',
    campoFecha: 'Fecha Res.',
    requiereCampo: 'Res.',
    sustantivo: 'resolución(es) de ingreso emitida(s)',
    descripcion: 'Cuarentenas cuya Resolución de autorización de ingreso fue emitida en el período definido, según la Fecha de Resolución.'
  }
};

function initInformeLevantadas() {
  const selMD = $('lev-mes-desde'), selAD = $('lev-anio-desde'), selMH = $('lev-mes-hasta'), selAH = $('lev-anio-hasta');
  if(selMD && !selMD.dataset.init) {
    const hoy = new Date();
    // Por defecto: período de 2 meses terminando en el mes actual (mes
    // anterior + mes actual), el uso habitual descrito por Eduardo.
    const desde = new Date(hoy.getFullYear(), hoy.getMonth()-1, 1);
    selMD.value = String(desde.getMonth()+1);
    selAD.value = String(desde.getFullYear());
    selMH.value = String(hoy.getMonth()+1);
    selAH.value = String(hoy.getFullYear());
    selMD.dataset.init = '1';
  }
  _actualizarInfoBoxTipoInforme();
  cargarInformesLevantadasGuardados();
}

function _actualizarInfoBoxTipoInforme() {
  const infoBox = $('lev-info-box');
  if(!infoBox) return;
  const tipo = $('lev-tipo') ? $('lev-tipo').value : 'levantadas';
  const cfg = LEV_TIPOS[tipo];
  infoBox.textContent = cfg.descripcion+' Un registro único por Resolución (no se repite por plaga/análisis). Las ya contabilizadas en un informe guardado anteriormente de este mismo tipo no se vuelven a contar. Cada vez que se guarda, queda registrado en el historial de abajo.';
}

// Al cambiar el tipo de informe: actualiza el texto explicativo, limpia el
// resultado en pantalla (pertenecía al tipo anterior) y filtra el historial
// de abajo para mostrar solo los informes guardados de este tipo.
function _onCambioTipoInforme() {
  _actualizarInfoBoxTipoInforme();
  _levResultado = null;
  _levSort = { key: null, dir: 1 };
  const resEl = $('lev-resultado');
  if(resEl) resEl.innerHTML = 'Seleccione el período y presione "Generar".';
  _renderLevGuardadosTabla();
}

// Filas Detalle que cumplen el criterio de fecha/campo del tipo de informe
// dentro de [desdeISO, hastaISO], agrupadas por N° Resolución/Año (misma
// clave 'resAnio' que usa Informe Mensual) para no repetir por plaga/análisis,
// devolviendo {resAnio, fecha, importador} por cuarentena única.
function _calcularInformePeriodo(tipo, desdeISO, hastaISO) {
  const cfg = LEV_TIPOS[tipo];
  const matchRows = gsData.filter(r=>{
    if(cfg.requiereCampo && !String(r[cfg.requiereCampo]||'').trim()) return false;
    const f = fmtD(r[cfg.campoFecha]||'');
    if(!f) return false;
    return f>=desdeISO && f<=hastaISO;
  });
  const groups = {};
  matchRows.forEach(r=>{
    const res = String(r['Res.']||'').trim();
    const anioRes = fmtD(r['Fecha Res.']||'').substring(0,4);
    const key = res ? (res+'|'+anioRes) : ('__sol__'+String(r['Solicitud']||'').trim());
    if(key==='|' || key==='__sol__') return;
    (groups[key]=groups[key]||[]).push(r);
  });
  const items = Object.values(groups).map(rows=>{
    let importador=''; for(const r of rows){ if(String(r['Importador']||'').trim()){ importador=r['Importador']; break; } }
    let res=''; let anioRes=''; for(const r of rows){ if(String(r['Res.']||'').trim()){ res=r['Res.']; anioRes=fmtD(r['Fecha Res.']||'').substring(0,4); break; } }
    let fecha=''; for(const r of rows){ if(String(r[cfg.campoFecha]||'').trim()){ fecha=r[cfg.campoFecha]; break; } }
    const resAnio = res ? (res+(anioRes?('/'+anioRes):'')) : '(sin N° Res.)';
    return { resAnio, fecha, importador };
  });
  items.sort((a,b)=>String(a.resAnio).localeCompare(String(b.resAnio)));
  return items;
}

// Set de 'resAnio' que ya aparecen en algún informe guardado anteriormente
// DEL MISMO TIPO (cualquier período previo, no solo el inmediatamente
// anterior) — evita contar de nuevo una cuarentena ya reportada en un
// informe pasado de este tipo, aunque su fecha también caiga dentro del
// nuevo rango seleccionado. No mezcla tipos: una misma resolución puede
// aparecer una vez como "recibida" y otra vez como "levantada" sin pisarse.
function _construirSetLevantadasAnteriores(tipo) {
  const set = new Set();
  _levGuardados.forEach(g=>{
    if((g['Tipo']||'levantadas') !== tipo) return;
    let items = [];
    try { items = JSON.parse(g['Datos JSON']||'[]'); } catch(e) { return; }
    items.forEach(it=>{ if(it && it.resAnio) set.add(it.resAnio); });
  });
  return set;
}

function generarInformeLevantadas() {
  if(!gsData.length) { setS('Sin datos cargados.','warn'); return; }
  const tipo = $('lev-tipo') ? $('lev-tipo').value : 'levantadas';
  const cfg = LEV_TIPOS[tipo];
  const mesDesde = parseInt($('lev-mes-desde').value,10);
  const anioDesde = parseInt($('lev-anio-desde').value,10);
  const mesHasta = parseInt($('lev-mes-hasta').value,10);
  const anioHasta = parseInt($('lev-anio-hasta').value,10);
  if(!mesDesde || !anioDesde || !mesHasta || !anioHasta) { setS('Seleccione mes y año en ambos extremos del período.','warn'); return; }
  const desdeISO = new Date(anioDesde, mesDesde-1, 1).toISOString().slice(0,10);
  const hastaISO = new Date(anioHasta, mesHasta, 0).toISOString().slice(0,10); // último día del mes Hasta
  if(desdeISO > hastaISO) { setS('El período "Desde" no puede ser posterior a "Hasta".','warn'); return; }

  const todosItems = _calcularInformePeriodo(tipo, desdeISO, hastaISO);
  const yaContabilizadas = _construirSetLevantadasAnteriores(tipo);
  const items = todosItems.filter(it => !yaContabilizadas.has(it.resAnio));
  const omitidas = todosItems.length - items.length;

  _levResultado = { tipo, mesDesde, anioDesde, mesHasta, anioHasta, items };
  _levSort = { key: null, dir: 1 }; // reinicia orden al generar un informe nuevo
  _renderInformeLevantadas(items, omitidas, tipo);
  setS(`${items.length} ${cfg.sustantivo} en el período.`+(omitidas?` (${omitidas} ya contabilizada(s) en informes anteriores de este tipo, excluida(s)).`:''),'ok');
}

// ── Ordenamiento por encabezado (flecha ▲/▼) — compartido entre la tabla de
// resultado recién generado y la tabla del modal "Ver" de un informe guardado.
// Cada tabla tiene su propio estado de orden (_levSort / _levModalSort) para
// no interferir entre sí. Las columnas se arman según el tipo (la 2ª columna
// cambia de nombre: Fecha Res. Término / Fecha de Ingreso / Fecha Res.).
function _levColsFor(tipo) {
  return [
    {key:'resAnio', label:'N° Resolución/Año'},
    {key:'fecha',   label:LEV_TIPOS[tipo].columnaFecha},
    {key:'importador', label:'Importador'}
  ];
}
// Compatibilidad con informes guardados antes de este cambio, cuyo campo de
// fecha se llamaba 'fechaTermino' en vez de 'fecha'.
function _levFechaCompat(it) { return (it && it.fecha!==undefined && it.fecha!==null && it.fecha!=='') ? it.fecha : ((it&&it.fechaTermino)||''); }

function _ordenarLevItems(items, sortState) {
  if(!sortState.key) return items;
  const key = sortState.key, dir = sortState.dir;
  const copia = items.slice();
  copia.sort((a,b)=>{
    let va, vb;
    if(key==='fecha') { va = fmtD(_levFechaCompat(a))||''; vb = fmtD(_levFechaCompat(b))||''; }
    else { va = String(a[key]||'').toLowerCase(); vb = String(b[key]||'').toLowerCase(); }
    if(va < vb) return -1*dir;
    if(va > vb) return 1*dir;
    return 0;
  });
  return copia;
}
function _levTheadHTML(sortState, toggleFnName, tipo) {
  const celdas = _levColsFor(tipo).map(c=>{
    const active = sortState.key===c.key;
    const arrow = active ? (sortState.dir===1?' ▲':' ▼') : '';
    return `<th style="text-align:center;cursor:pointer;user-select:none" onclick="${toggleFnName}('${c.key}')" title="Ordenar">${c.label}${arrow}</th>`;
  }).join('');
  return `<tr><th style="text-align:center">#</th>${celdas}</tr>`;
}
function _levFilasHTML(items) {
  return items.map((it,i)=>`<tr><td style="text-align:center;color:var(--g400);font-family:var(--mono)">${i+1}</td><td style="text-align:center;font-family:var(--mono)">${it.resAnio}</td><td style="text-align:center;font-family:var(--mono)">${fmtDisplay(_levFechaCompat(it))}</td><td style="text-align:center">${it.importador||''}</td></tr>`).join('');
}

let _levSort = { key: null, dir: 1 }; // orden activo de la tabla de resultado
let _levUltimaOmitidas = 0;

function toggleLevSort(key) {
  if(_levSort.key === key) _levSort.dir *= -1; else { _levSort = { key, dir: 1 }; }
  if(_levResultado && _levResultado.items) _renderInformeLevantadas(_levResultado.items, _levUltimaOmitidas, _levResultado.tipo);
}

function _renderInformeLevantadas(items, omitidas, tipo) {
  const resEl = $('lev-resultado');
  if(!resEl) return;
  _levUltimaOmitidas = omitidas;
  const cfg = LEV_TIPOS[tipo];
  if(!items.length) {
    resEl.innerHTML = `<div style="text-align:center;padding:20px;color:var(--g400)">Sin ${cfg.sustantivo} nuevas en el período seleccionado.${omitidas?(' ('+omitidas+' ya contabilizada(s) en informes anteriores.)'):''}</div>`;
    return;
  }
  const ordenados = _ordenarLevItems(items, _levSort);
  resEl.innerHTML = `<div style="overflow:auto;max-height:400px;border:1px solid var(--g200);border-radius:var(--rs)">
    <table class="tbl"><thead>${_levTheadHTML(_levSort,'toggleLevSort',tipo)}</thead>
    <tbody>${_levFilasHTML(ordenados)}</tbody></table></div>
    <div style="margin-top:10px;font-size:14px;font-weight:700;text-align:right">Total: ${items.length} ${cfg.sustantivo}</div>
    ${omitidas?('<div style="font-size:12px;color:var(--g400);margin-top:4px;text-align:right">'+omitidas+' ya contabilizada(s) en informes anteriores — excluida(s).</div>'):''}`;
}

// Verifica que la pestaña InformesLevantadas exista y que su encabezado
// tenga todas las columnas actuales de INFORMES_LEV_HEADERS. Si la pestaña
// ya existía de antes (ej. de cuando este informe solo tenía el tipo
// "levantadas", sin columna 'Tipo'), completa al final las columnas que
// falten sin tocar las existentes — así no se desalinean los datos ya
// guardados.
async function _asegurarTabInformesLev() {
  if(_levTabAsegurada) return;
  const sheetMeta = await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
  const sheetMetaJson = await sheetMeta.json();
  if(!sheetMeta.ok) throw new Error('No se pudo leer la estructura del Sheet: '+(sheetMetaJson.error?.message||sheetMeta.status));
  const tab = (sheetMetaJson.sheets||[]).find(s=>s.properties?.title===SHEET_INFORMES_LEV);
  if(!tab) {
    const rAdd = await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({requests:[{addSheet:{properties:{title:SHEET_INFORMES_LEV}}}]})});
    if(!rAdd.ok) { const j=await rAdd.json().catch(()=>({})); throw new Error('No se pudo crear la pestaña InformesLevantadas: '+(j.error?.message||rAdd.status)); }
    const rHdr = await fetch(
      `${BASE_URL}/${GS.sheetId}/values/${SHEET_INFORMES_LEV}!A1?valueInputOption=USER_ENTERED`,
      {method:'PUT',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[INFORMES_LEV_HEADERS]})});
    if(!rHdr.ok) { const j=await rHdr.json().catch(()=>({})); throw new Error('No se pudo escribir el encabezado de InformesLevantadas: '+(j.error?.message||rHdr.status)); }
  } else {
    const rHdrGet = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_INFORMES_LEV}!1:1?key=${GS.apiKey}`,
      {headers:{Authorization:`Bearer ${accessToken}`}});
    const hdrJson = await rHdrGet.json();
    if(!rHdrGet.ok) throw new Error(hdrJson.error?.message || ('HTTP '+rHdrGet.status));
    const hdrActual = (hdrJson.values && hdrJson.values[0]) || [];
    const faltantes = INFORMES_LEV_HEADERS.filter(h=>!hdrActual.includes(h));
    if(faltantes.length) {
      const hdrCompleto = hdrActual.length ? hdrActual.concat(faltantes) : INFORMES_LEV_HEADERS.slice();
      const rHdrPut = await fetch(
        `${BASE_URL}/${GS.sheetId}/values/${SHEET_INFORMES_LEV}!A1?valueInputOption=USER_ENTERED`,
        {method:'PUT',
         headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
         body:JSON.stringify({values:[hdrCompleto]})});
      if(!rHdrPut.ok) { const j=await rHdrPut.json().catch(()=>({})); throw new Error('No se pudo actualizar el encabezado de InformesLevantadas: '+(j.error?.message||rHdrPut.status)); }
    }
  }
  _levTabAsegurada = true;
}

async function cargarInformesLevantadasGuardados() {
  try {
    await ensureToken();
    await _asegurarTabInformesLev();
    const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_INFORMES_LEV}?key=${GS.apiKey}`,
      {headers:{Authorization:`Bearer ${accessToken}`}});
    const d = await r.json();
    if(!r.ok) throw new Error(d.error?.message || ('HTTP '+r.status));
    const vals = d.values||[];
    if(vals.length<2) { _levGuardados=[]; }
    else {
      const hdr = vals[0];
      _levGuardados = vals.slice(1).map(row=>{
        const o={}; hdr.forEach((h,i)=>o[h]=row[i]||'');
        if(!o['Tipo']) o['Tipo']='levantadas'; // informes guardados antes de existir el selector de tipo
        return o;
      }).reverse();
    }
    _renderLevGuardadosTabla();
  } catch(e) {
    const tbody = $('lev-guardados-tbody');
    if(tbody) tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:14px;color:var(--g400)">Error al cargar: ${e.message}</td></tr>`;
  }
}

// Muestra en la tabla de historial solo los informes guardados del tipo
// actualmente seleccionado — el índice usado por Ver/Eliminar sigue siendo
// el índice real dentro de _levGuardados (que mezcla los 3 tipos), no la
// posición dentro de la lista filtrada.
function _renderLevGuardadosTabla() {
  const tbody = $('lev-guardados-tbody');
  if(!tbody) return;
  const tipo = $('lev-tipo') ? $('lev-tipo').value : 'levantadas';
  const filtrados = _levGuardados.filter(g => (g['Tipo']||'levantadas') === tipo);
  if(!filtrados.length) { tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:14px;color:var(--g400)">Sin informes guardados de este tipo.</td></tr>`; return; }
  tbody.innerHTML = filtrados.map(g=>{
    const i = _levGuardados.indexOf(g);
    return `<tr>
      <td style="text-align:center">${MESES_NOMBRES[parseInt(g['Mes Desde'],10)]||g['Mes Desde']} ${g['Año Desde']} — ${MESES_NOMBRES[parseInt(g['Mes Hasta'],10)]||g['Mes Hasta']} ${g['Año Hasta']}</td>
      <td style="text-align:center">${g['Fecha Generación']}</td>
      <td style="text-align:center;font-weight:700">${g['Cantidad Levantadas']}</td>
      <td style="text-align:center"><button class="btn btn-gh btn-sm" onclick="verInformeLevantadoGuardado(${i})">Ver</button> <button class="btn btn-err btn-sm" onclick="eliminarInformeLevantadoGuardado(${i})" title="Eliminar este informe"><svg class="ic" aria-hidden="true"><use href="#i-trash"/></svg></button></td>
    </tr>`;
  }).join('');
}

let _levModalItems = [];
let _levModalTipo = 'levantadas';
let _levModalSort = { key: null, dir: 1 }; // orden activo de la tabla del modal "Ver"

function toggleLevModalSort(key) {
  if(_levModalSort.key === key) _levModalSort.dir *= -1; else { _levModalSort = { key, dir: 1 }; }
  _renderLevModalTabla();
}

function _renderLevModalTabla() {
  const wrap = $('lev-modal-tabla-wrap');
  if(!wrap) return;
  const ordenados = _ordenarLevItems(_levModalItems, _levModalSort);
  wrap.innerHTML = `<table class="tbl"><thead>${_levTheadHTML(_levModalSort,'toggleLevModalSort',_levModalTipo)}</thead>
    <tbody>${_levModalItems.length ? _levFilasHTML(ordenados) : '<tr><td colspan="4" style="text-align:center;padding:14px;color:var(--g400)">Sin registros.</td></tr>'}</tbody></table>`;
}

function verInformeLevantadoGuardado(i) {
  const g = _levGuardados[i]; if(!g) return;
  let items = [];
  try { items = JSON.parse(g['Datos JSON']||'[]'); } catch(e) {}
  _levModalItems = items;
  _levModalTipo = g['Tipo']||'levantadas';
  _levModalSort = { key: null, dir: 1 };
  const html = `<div style="font-family:var(--serif);font-size:16px;color:var(--gd);margin-bottom:10px">${g['Nombre Informe']||''}</div>
    <div id="lev-modal-tabla-wrap" style="overflow:auto;max-height:60vh;border:1px solid var(--g200);border-radius:var(--rs)"></div>
    <div style="margin-top:10px;font-size:14px;font-weight:700;text-align:right">Total: ${items.length} cuarentena(s)</div>
    <div style="margin-top:12px;text-align:right"><button class="btn btn-gh btn-sm" onclick="cerrarModal()">Cerrar</button></div>`;
  abrirModal(html);
  _renderLevModalTabla();
}

async function guardarInformeLevantadas() {
  if(!_levResultado) { setS('Genere el informe primero.','warn'); return; }
  try {
    await ensureToken();
    await _asegurarTabInformesLev();
    const { tipo, mesDesde, anioDesde, mesHasta, anioHasta, items } = _levResultado;
    const cfg = LEV_TIPOS[tipo];
    const nombreInforme = `Informe ${cfg.nombreInforme} ${MESES_NOMBRES[mesDesde]} ${anioDesde} a ${MESES_NOMBRES[mesHasta]} ${anioHasta}`;
    const datosPorHeader = {
      'Mes Desde': String(mesDesde), 'Año Desde': String(anioDesde),
      'Mes Hasta': String(mesHasta), 'Año Hasta': String(anioHasta),
      'Nombre Informe': nombreInforme, 'Fecha Generación': _nowStrSAG(),
      'Generado Por': (_currentUserEmail || (typeof _obtenerUsuarioActual==='function' ? await _obtenerUsuarioActual() : '')),
      'Cantidad Levantadas': String(items.length), 'Datos JSON': JSON.stringify(items),
      'Tipo': tipo
    };
    const fila = INFORMES_LEV_HEADERS.map(h => datosPorHeader[h] !== undefined ? datosPorHeader[h] : '');
    const rApp = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_INFORMES_LEV}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[fila]})});
    if(!rApp.ok) { const j=await rApp.json().catch(()=>({})); throw new Error('No se pudo guardar el informe en la hoja: '+(j.error?.message||rApp.status)); }
    _levTabAsegurada = true;
    setS('Informe guardado.','ok');
    cargarInformesLevantadasGuardados();
  } catch(e) {
    setS('Error al guardar: '+e.message,'err');
  }
}

// Elimina definitivamente un informe guardado — localiza la fila real en
// InformesLevantadas (por Fecha Generación + Nombre Informe, combinación
// única entre los 3 tipos porque el nombre incluye el tipo) y la borra con
// deleteDimension, mismo patrón que Informe Mensual.
async function eliminarInformeLevantadoGuardado(i) {
  const g = _levGuardados[i]; if(!g) return;
  if(!confirm('¿Eliminar definitivamente el informe "'+(g['Nombre Informe']||'')+'"? Esta acción no se puede deshacer.')) return;
  try {
    await ensureToken();
    const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_INFORMES_LEV}?key=${GS.apiKey}`,
      {headers:{Authorization:`Bearer ${accessToken}`}});
    const d = await r.json();
    if(!r.ok) throw new Error(d.error?.message || ('HTTP '+r.status));
    const vals = d.values||[];
    const hdr = vals[0]||[];
    const iFecha = hdr.indexOf('Fecha Generación'), iNombre = hdr.indexOf('Nombre Informe');
    let rowIdx = null;
    for(let idx=1; idx<vals.length; idx++){
      if(vals[idx][iFecha]===g['Fecha Generación'] && vals[idx][iNombre]===g['Nombre Informe']){ rowIdx = idx; break; }
    }
    if(rowIdx===null) throw new Error('No se encontró la fila en la hoja (puede que ya se haya eliminado).');

    const sheetMeta = await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
    const sheetMetaJson = await sheetMeta.json();
    if(!sheetMeta.ok) throw new Error(sheetMetaJson.error?.message || ('HTTP '+sheetMeta.status));
    const tab = (sheetMetaJson.sheets||[]).find(s=>s.properties?.title===SHEET_INFORMES_LEV);
    const gridId = tab?.properties?.sheetId ?? null;
    if(gridId===null) throw new Error('No se encontró la pestaña InformesLevantadas.');

    const rDel = await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({requests:[{deleteDimension:{range:{sheetId:gridId, dimension:'ROWS', startIndex:rowIdx, endIndex:rowIdx+1}}}]})});
    if(!rDel.ok) { const j=await rDel.json().catch(()=>({})); throw new Error(j.error?.message || rDel.status); }

    setS('Informe eliminado.','ok');
    cargarInformesLevantadasGuardados();
  } catch(e) {
    setS('Error al eliminar: '+e.message,'err');
  }
}

