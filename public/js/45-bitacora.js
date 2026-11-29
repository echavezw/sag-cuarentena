// ══════════════════════════════════════════════════════════════════════
//  BITÁCORA — VISTA MUESTREOS
//  Vista cronológica SOLO LECTURA derivada de gsData (pestaña Detalle).
//  No escribe nada ni agrega columnas: todos los datos ya existen como
//  campos del registro (TDM, Folio, Corr., N° Muestras, SPS, CORE, etc.).
//  Reemplaza el cuaderno de anotaciones de toma de muestra.
// ══════════════════════════════════════════════════════════════════════
let _bitVista   = 'manejo';
let _msEstado   = 'pend';
let _msOrdenDesc = true;
let _msAnioMin  = '2025';   // corte por defecto: no arrastrar cuarentenas viejas
let _msRows     = [];

// Llena el selector de año una sola vez, con los años presentes en los datos.
function _msLlenarAnios(entradas) {
  const sel = $('ms-f-anio');
  if (!sel || sel.options.length) return;
  // «Mostrar desde año» de Configuración manda sobre el corte por defecto.
  try { const v = parseInt(localStorage.getItem('eca_anio_desde')||'', 10); if (v > 2000) _msAnioMin = String(v); } catch(e) {}
  const anios = {};
  entradas.forEach(g=>{ const a = (g.ref||g.estim||'').substring(0,4); if (/^\d{4}$/.test(a)) anios[a]=1; });
  const lista = Object.keys(anios).sort().reverse();
  const actual = String(new Date().getFullYear());
  if (lista.indexOf(actual) < 0) lista.unshift(actual);
  let html = '';
  lista.forEach(a=>{ html += '<option value="'+a+'"'+(a===_msAnioMin?' selected':'')+'>'+a+'</option>'; });
  html += '<option value="">Todos</option>';
  sel.innerHTML = html;
  // Si 2025 no existe en los datos, cae al año más antiguo disponible.
  if (lista.indexOf(_msAnioMin) < 0 && lista.length) {
    _msAnioMin = lista[lista.length-1];
    sel.value = _msAnioMin;
  }
}

// Cada bloque de la vista Manejo con su display original (no usar '' porque
// los estilos vienen inline y se perdería el grid/flex).
const _MS_BLOQUES_MANEJO = {
  'bit-stats':'grid', 'bit-alcance':'flex', 'bit-filtros-av':'flex',
  'bit-filtros':'flex', 'bit-timeline':'block'
};

function bitSetVista(el) {
  const v = (el && el.dataset.vista) || 'manejo';
  _bitVista = v;
  document.querySelectorAll('#bit-vista .bit-chip').forEach(c=>{
    c.classList.toggle('sel', c.dataset.vista === v);
  });
  const esMs = (v === 'muestreos');
  Object.keys(_MS_BLOQUES_MANEJO).forEach(id=>{
    const n = $(id); if (n) n.style.display = esMs ? 'none' : _MS_BLOQUES_MANEJO[id];
  });
  const w = $('bit-ms-wrap'); if (w) w.style.display = esMs ? 'block' : 'none';
  const sa = document.querySelector('#stage-bitacora .sec-actions');
  if (sa) sa.style.display = esMs ? 'none' : '';
  if (esMs) renderMuestreosVista(); else renderBitacoraVista();
}

function _msNorm(v){ return String(v==null?'':v).trim(); }

// Las filas migradas del Excel traen marcadores de texto ("n/a", "s/i", "-")
// en columnas de fecha y de número. Hay que tratarlos como vacío: fmtD
// devuelve el texto tal cual cuando no lo puede parsear, y comparar "n/a"
// con una fecha ISO da resultados falsos ("n/a" > "2026-10-16" es true).
const _MS_VACIOS = ['-','–','—','.','..','n/a','n.a.','na','#n/a','s/i','s/d',
  'sin','sin dato','sin datos','sin core','no','ninguno','null','undefined'];
function _msVal(v) {
  const s = _msNorm(v);
  return _MS_VACIOS.indexOf(s.toLowerCase()) >= 0 ? '' : s;
}
// Fecha estricta: solo ISO válido, cualquier otra cosa es vacío.
function _msFecha(v) {
  const f = fmtD(_msVal(v));
  return /^\d{4}-\d{2}-\d{2}$/.test(f) ? f : '';
}

// El Sheet trae 'Análisis' con grafías mezcladas: las filas migradas del Excel
// vienen en VIROLOGICO y las que escribe la app en Virologico, porque
// AN_TYPES guarda las etiquetas sin tilde (y ese valor es el que va al Sheet
// en doSave). Acá se normaliza SOLO PARA MOSTRAR, con la ortografía correcta.
// El dato almacenado no se toca: cambiar AN_TYPES agregaría una tercera
// grafía al histórico.
const _MS_AN_DISPLAY = {
  'virologico':    'Virológico',
  'micologico':    'Micológico',
  'bacteriologico':'Bacteriológico',
  'entomologico':  'Entomológico',
  'nematologico':  'Nematológico',
  'fitoplasma':    'Fitoplasma'
};
function _msAnalisis(raw) {
  const s = _msNorm(raw);
  if (!s) return '—';
  const k = s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  if (_MS_AN_DISPLAY[k]) return _MS_AN_DISPLAY[k];
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}
function _msCoreValido(v){ return !!_msVal(v); }
function _msDDMM(iso){
  const f = fmtD(iso||'');
  return /^\d{4}-\d{2}-\d{2}$/.test(f) ? f.substring(8,10)+'-'+f.substring(5,7) : '';
}
function _msDDMMYYYY(iso){
  const f = fmtD(iso||'');
  return /^\d{4}-\d{2}-\d{2}$/.test(f) ? f.substring(8,10)+'-'+f.substring(5,7)+'-'+f.substring(0,4) : '';
}

// Rótulo del separador de día: "Jueves 16 de octubre" (con año si no es el
// actual) y aviso cuando la fecha viene del envío porque no hay TDM.
function _msRotuloDia(iso, hayTdm) {
  if (!iso) return 'Sin fecha de TDM';
  let txt = _msDDMMYYYY(iso);
  try {
    const d = new Date(iso + 'T12:00:00');
    if (!isNaN(d.getTime())) {
      const opts = { weekday:'long', day:'numeric', month:'long' };
      if (iso.substring(0,4) !== String(new Date().getFullYear())) opts.year = 'numeric';
      txt = d.toLocaleDateString('es-CL', opts);
      txt = txt.charAt(0).toUpperCase() + txt.slice(1);
    }
  } catch(e) { /* se queda el dd-mm-yyyy */ }
  return txt + (hayTdm ? '' : ' · sin TDM registrada');
}

// Texto de correlativos de un muestreo: une rangos contiguos
// (94443–94447 + 94448–94452 → 94443–94452) y separa con coma los que no lo son.
function _msCorrTexto(lotes){
  const num = lotes.filter(l=>!isNaN(l.nd) || !isNaN(l.nh))
    .map(l=>({ a: isNaN(l.nd)?l.nh:l.nd, b: isNaN(l.nh)?l.nd:l.nh })).sort((x,y)=>x.a-y.a);
  const unidos = [];
  num.forEach(x=>{ const u = unidos[unidos.length-1]; if(u && x.a <= u.b + 1){ if(x.b > u.b) u.b = x.b; } else unidos.push({a:x.a, b:x.b}); });
  const txt = unidos.map(u=>u.a===u.b ? String(u.a) : u.a+' – '+u.b);
  lotes.filter(l=>isNaN(l.nd) && isNaN(l.nh)).forEach(l=>{ const t=[l.d,l.h].filter(Boolean).join(' – '); if(t && txt.indexOf(t)<0) txt.push(t); });
  return txt.join(', ');
}

// Agrupa Detalle en eventos de muestreo: una entrada por
// cuarentena + tipo de análisis + folio + TDM. El folio, los correlativos,
// el N° de muestras y la SPS son los mismos para todo un tipo de análisis,
// así que no se repite por patógeno ni por variedad.
function _msFilaConMuestra(r) {
  const n = v => String(v == null ? '' : v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const est = n(r['Estado Análisis']), res = n(r['Resultado']);
  const corr = _msVal(r['Corr. Desde']) || _msVal(r['Corr. Hasta']);
  if (est === 'analizada' || /^(negativo|positivo|reservado|no apta)/.test(res)) return true;
  if (est.startsWith('sin sintoma') || res === 'n/a') return false;
  if (String(r['Patógenos'] || '').indexOf('(S)') >= 0) return !!corr;
  return true;
}
function _msEntradas() {
  const out = { hechas: [] };
  if (typeof gsData === 'undefined' || !gsData || !gsData.length) return out;
  const grupos = {};

  gsData.forEach(r=>{
    // Se agrupa por la etiqueta normalizada: si una misma resolución tiene
    // VIROLOGICO en una fila y Virologico en otra, debe ser una sola entrada.
    const an = _msAnalisis(r['Análisis']);
    if (!an || an === '—') return;
    const res   = _msVal(r['Res.']);
    const sol   = _msVal(r['Solicitud']);
    const anio  = _msFecha(r['Fecha Res.']).substring(0,4);
    // TDM Real = 'Fecha muestreo/Indexaje' y TDM Est. = 'Fecha Estimada
    // Muestreo', igual que la tabla de la Etapa IV y getAllCobroRows().
    // La columna 'TDM' NO es la fecha real de toma de muestra.
    const tdm   = _msFecha(r['Fecha muestreo/Indexaje']);
    const estim = _msFecha(r['Fecha Estimada Muestreo']);
    const envio = _msFecha(r['Fecha de envío']);
    const folio = _msVal(r['Folio']);
    const esp   = _msVal(r['Especie Análisis']) || _msVal(r['Especie']);
    const idBase = (res ? res+'|'+anio : 'sol:'+sol) + '|' + an;
    // Fecha del evento para ordenar y agrupar: TDM real, o el envío como
    // respaldo cuando la TDM no quedó registrada.
    const fecha = tdm || envio;

    if (tdm || folio || envio) {
      const k = idBase + '|' + folio + '|' + fecha;
      let g = grupos[k];
      if (!g) {
        g = grupos[k] = { res, anio, sol, analisis:an, tdm, fecha, folio, estim,
          importador:_msVal(r['Importador']), especies:[], estados:[],
          envio:'', aviso:'', sps:'', core:'', corrD:'', corrH:'', nMuestras:0,
          _lotes:{}, nAnalisis:0, conMuestra:false };
      }
      // ¿Se tomó muestra en esta fila? Las plagas que se analizan solo con síntomas «(S)»
      // y las filas «Sin síntomas» / Resultado N/A no generan muestra ni SPS, salvo que
      // tengan correlativos o un resultado real.
      if (!g.conMuestra && _msFilaConMuestra(r)) g.conMuestra = true;
      if (esp && g.especies.indexOf(esp) < 0) g.especies.push(esp);
      g.estados.push(_msVal(r['Estado Análisis']).toLowerCase());
      // Cada especie trae su propio rango de correlativos (p. ej. nectarín
      // 94443–94447 y ciruelo 94448–94452 en el mismo folio). Se guarda cada
      // rango una vez para sumar muestras, y cada fila (patógeno) suma sus
      // análisis: N° de correlativos del rango × 1 patógeno.
      const nm = parseInt(_msVal(r['N° Muestras']), 10);
      const cd = _msVal(r['Corr. Desde']), ch = _msVal(r['Corr. Hasta']);
      const nd = parseInt(cd, 10), nh = parseInt(ch, 10);
      // Rango invertido o desproporcionado (error de digitación, p. ej.
      // 14689 – 146690) → se usa N° Muestras.
      const nRango = (!isNaN(nd) && !isNaN(nh)) ? (nh >= nd && nh - nd < 300 ? nh - nd + 1 : 0) : (!isNaN(nd) || !isNaN(nh) ? 1 : 0);
      const nFila = nRango || (!isNaN(nm) ? nm : 0);
      const lk = (cd || ch) ? 'c:' + cd + '|' + ch : 'e:' + esp;
      if (!g._lotes[lk]) g._lotes[lk] = { d: cd, h: ch, nd, nh, n: nFila };
      else if (nFila > g._lotes[lk].n) g._lotes[lk].n = nFila;
      g.nAnalisis += nFila;
      if (!g.envio) g.envio = _msFecha(r['Fecha de envío']);
      if (!g.aviso) g.aviso = _msFecha(r['Fecha Aviso SPS']);
      if (!g.sps)   g.sps   = _msVal(r['SPS análisis']);
      if (!g.core)  g.core  = _msVal(r['CORE/Factura']);
    }
  });
  // Filas del mismo tipo y la misma fecha de toma que quedaron sin folio (p. ej.
  // una especie sin muestras tomadas) se juntan con el muestreo que sí tiene folio:
  // es el mismo evento y no debe aparecer como un muestreo aparte.
  Object.keys(grupos).forEach(k=>{
    const p = k.split('|'), fecha = p.pop(), folio = p.pop(), base = p.join('|');
    if (folio || !fecha) return;
    const destino = Object.keys(grupos).find(k2=>{ if (k2 === k) return false; const q = k2.split('|'), f2 = q.pop(), fo2 = q.pop(); return fo2 && f2 === fecha && q.join('|') === base; });
    if (!destino) return;
    const g = grupos[k], d = grupos[destino];
    g.especies.forEach(e=>{ if (d.especies.indexOf(e) < 0) d.especies.push(e); });
    d.estados.push(...g.estados);
    if (g.conMuestra) d.conMuestra = true;
    if (!d.envio) d.envio = g.envio; if (!d.sps) d.sps = g.sps; if (!d.core) d.core = g.core; if (!d.aviso) d.aviso = g.aviso;
    delete grupos[k];
  });
  Object.keys(grupos).forEach(k=>{
    const g = grupos[k], lotes = Object.values(g._lotes);
    g.nMuestras = lotes.reduce((a,l)=>a + (l.n||0), 0);
    const conCorr = lotes.filter(l=>l.d || l.h);
    g.corrD = conCorr.length ? String(conCorr.reduce((m,l)=>{ const v=isNaN(l.nd)?l.nh:l.nd; return isNaN(m)||v<m?v:m; }, NaN)) : '';
    g.corrH = conCorr.length ? String(conCorr.reduce((m,l)=>{ const v=isNaN(l.nh)?l.nd:l.nh; return isNaN(m)||v>m?v:m; }, NaN)) : '';
    if (g.corrD === 'NaN') g.corrD = conCorr[0].d || '';
    if (g.corrH === 'NaN') g.corrH = conCorr[0].h || '';
    g.corrTxt = _msCorrTexto(conCorr);
    delete g._lotes;
  });

  out.hechas = Object.keys(grupos).map(k=>{
    const g = grupos[k];
    g.k = k;
    const analizada = g.estados.length &&
      g.estados.every(e=>/analizada|sin s[ií]ntoma/.test(e));
    g.estadoMuestra = !g.envio ? 'sin-enviar' : (analizada ? 'analizada' : 'analisis');
    g.estadoSps = !g.sps ? 'sin-sps' : (spsEsNoCobro(g.sps) ? 'no-aplica' : (_msCoreValido(g.core) ? 'pagada' : 'pendiente'));
    // SPS emitida (N° real) sin «Fecha Aviso SPS» ni CORE: el correo con el cupón quedó pendiente.
    g.sinAviso = /\d/.test(g.sps) && !g.aviso && !_msCoreValido(g.core);
    // Sin muestra tomada (solo plagas por síntomas, sin síntomas): no hay SPS que generar ni envío.
    g.sinMuestra = !g.conMuestra;
    if (g.sinMuestra && !g.sps) { g.estadoSps = 'no-aplica'; if (g.estadoMuestra === 'sin-enviar') g.estadoMuestra = 'analizada'; }
    g.pendiente = (g.estadoSps !== 'pagada' && g.estadoSps !== 'no-aplica') || (g.estadoMuestra !== 'analizada');
    // Fecha de referencia para el corte por año.
    if (!g.fecha) g.fecha = g.envio || '';
    g.ref = g.fecha || g.aviso || (g.anio ? g.anio + '-01-01' : '');
    return g;
  });
  return out;
}

// SPS de estadía emitidas sin aviso al importador ni CORE (una por expediente y N° SPS).
function _spsEstadiaSinAviso(corte) {
  const out = [], vistos = new Set();
  if (typeof gsData === 'undefined' || !gsData) return out;
  gsData.forEach(r=>{
    const sps = _msVal(r['SPS estadía']);
    if (!/\d/.test(sps)) return;
    if (_msVal(r['Fecha Aviso SPS Estadía']) || _msCoreValido(r['CORE/Factura3'])) return;
    const res = _msVal(r['Res.']), sol = _msVal(r['Solicitud']), anio = _msFecha(r['Fecha Res.']).substring(0,4);
    const k = (res ? res + '|' + anio : 'sol:' + sol) + '|' + sps;
    if (vistos.has(k)) return; vistos.add(k);
    if (corte && !(/^\d{4}$/.test(anio) && anio >= corte)) return;
    out.push({ res, anio, sol, sps, importador: _msVal(r['Importador']) });
  });
  return out;
}
function _spsAvisoCorte() {
  let corte = (typeof _msAnioMin !== 'undefined' && _msAnioMin) || '';
  try { const v = parseInt(localStorage.getItem('eca_anio_desde')||'', 10); if (v > 2000) corte = String(v); } catch(e) {}
  return corte;
}
function _spsSinAvisoConteo() {
  const corte = _spsAvisoCorte();
  const an = _msEntradas().hechas.filter(g=>g.sinAviso &&
    (!corte || (/^\d{4}/.test(String(g.ref||'')) && String(g.ref).slice(0,4) >= corte))).length;
  return { an, est: _spsEstadiaSinAviso(corte).length };
}

function msSetEstado(el) {
  _msEstado = (el && el.dataset.estado) || 'pend';
  document.querySelectorAll('#ms-estado .bit-chip[data-estado]').forEach(c=>{
    c.classList.toggle('sel', c.dataset.estado === _msEstado);
  });
  renderMuestreosVista();
}

function msToggleOrden() {
  _msOrdenDesc = !_msOrdenDesc;
  const b = $('ms-orden');
  if (b) b.textContent = _msOrdenDesc ? '↓ Recientes primero' : '↑ Antiguos primero';
  renderMuestreosVista();
}

// Limpia las fechas y el texto, pero conserva el corte por año: es el que
// evita que vuelvan a aparecer cuarentenas antiguas.
function msLimpiarFiltros() {
  ['ms-f-desde','ms-f-hasta','ms-f-texto'].forEach(id=>{ const n=$(id); if(n) n.value=''; });
  renderMuestreosVista();
}

// Abre la ficha de la cuarentena y salta a la Etapa IV, que es donde se
// editan folio, correlativos y estado del análisis.
async function msAbrir(i) {
  try {
    const g = _msRows[i]; if (!g) return;
    if (!gsData.length) { setS('Conecte Google Sheets.', 'warn'); return; }
    let filas = [];
    if (g.res) filas = gsData.filter(r=>String(r['Res.']||'').trim()===String(g.res).trim());
    if (!filas.length && g.sol) filas = gsData.filter(r=>
      String(r['Solicitud']||'').trim()===String(g.sol).trim() && !String(r['Res.']||'').trim());
    if (!filas.length) { setS('No se encontró esa cuarentena en Detalle.', 'warn'); return; }
    await cargarFilaMulti(filas);
    goStage(4);
  } catch(e) {
    console.error('msAbrir:', e);
    setS('No se pudo abrir la ficha.', 'warn');
  }
}


// Ítem de SPS de análisis sin pago (más de 15 días desde el aviso) de un grupo de la bitácora.
function _spsGrupoItem(g) {
  if (!g || !/\d/.test(g.sps||'') || spsEsNoCobro(g.sps) || _msCoreValido(g.core)) return null;
  return spsItemDe(g.res, g.anio, g.sol, 'AN', g.sps);
}
function _spsGrupoSinPago(g) { const it = _spsGrupoItem(g); return !!(it && it.sinPago); }
function _msAvisoCelda(g) {
  if (!g.aviso) return '—';
  const it = _spsGrupoItem(g);
  const d = _msDDMM(g.aviso);
  if (!it || it.dias === null) return d;
  const tip = 'Avisada el ' + _msDDMMYYYY(g.aviso) + ' · ' + it.dias + ' días sin pago';
  return '<span title="' + tip + '">' + d + '</span>' + (it.sinPago ? ' <span class="ms-dias err">' + it.dias + ' d</span>' : ' <span class="ms-dias">' + it.dias + ' d</span>');
}
function _msSinPagoHtml(g) {
  const it = _spsGrupoItem(g);
  if (!it || !it.sinPago) return '';
  const rec = it.rec ? ' · ' + it.nRec + ' recordatorio(s), último ' + _msDDMM(it.rec) : '';
  const btn = it.debeRecordar
    ? ' <button type="button" class="btn-ic ms-rec" title="Redactar recordatorio de pago (Outlook)" aria-label="Redactar recordatorio de pago" onclick="event.stopPropagation();spsRecordar(' + jsq(it.res) + ',' + jsq(it.anio) + ',' + jsq(it.sol) + ',\'AN\',' + jsq(it.sps) + ')"><svg class="ic" aria-hidden="true"><use href="#i-mail"/></svg></button>'
    : '';
  return ' <span class="badge badge-err" title="Más de 15 días desde el aviso al importador' + rec + '">+15 días</span>' + (it.nRec ? ' <span class="badge badge-warn" title="' + rec.replace(' · ','') + '">' + it.nRec + (it.nRec > 1 ? ' avisos' : ' aviso') + '</span>' : '') + btn;
}

function renderMuestreosVista() {
  const lista = $('ms-lista'); if (!lista) return;
  const esc = v => String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const subt = $('bit-subt');

  if (typeof gsData === 'undefined' || !gsData || !gsData.length) {
    lista.innerHTML = '<div class="ms-vacio">Conecte Google Sheets para ver los muestreos.</div>';
    const s = $('ms-stats');    if (s) s.innerHTML = '';
    return;
  }
  _bitRenderExpediente();
  const _fk = _bitFiltroRegistro();
  ['ms-stats','ms-estado'].forEach(id=>{ const n=$(id); if(n) n.style.display = _fk ? 'none' : (id==='ms-stats'?'grid':'flex'); });

  const todo = _msEntradas();
  const hoy = hoyLocalISO();
  const mes = hoy.substring(0,7);

  _msLlenarAnios(todo.hechas);
  const selA = $('ms-f-anio');
  if (selA) _msAnioMin = selA.value || '';

  // Corte por año. Exige un año de 4 dígitos: si la fecha es basura no debe
  // pasar el filtro por comparación de texto ("n/a" >= "2025" daba true).
  const sobreCorte = (f) => {
    if (!_msAnioMin) return true;
    const a = String(f||'').substring(0,4);
    return /^\d{4}$/.test(a) && a >= _msAnioMin;
  };
  let hechas = todo.hechas.filter(g=>sobreCorte(g.ref));
  // Expediente buscado: todo su historial, sin corte por año ni por estado.
  if (_fk) {
    const _p = parseRecordKey(_fk), _sol = (_bitacoraRegistroActivo()||{}).sol;
    hechas = todo.hechas.filter(g=> _p.res
      ? (String(g.res)===String(_p.res) && (!_p.yr || !g.anio || g.anio===_p.yr))
      : (!g.res && String(g.sol)===String(_sol)));
  }

  const desde = ($('ms-f-desde')||{}).value || '';
  const hasta = ($('ms-f-hasta')||{}).value || '';
  const texto = (($('ms-f-texto')||{}).value || '').trim().toLowerCase();
  const coincide = (g, extra) => {
    if (!texto) return true;
    const blob = [g.res,g.sol,g.importador,g.analisis,(g.especies||[]).join(' '),extra||'']
      .join(' ').toLowerCase();
    return blob.indexOf(texto) >= 0;
  };

  // ── Panel de control: siempre sobre toda la base, no sobre el filtro ──
  const delMes   = hechas.filter(g=>g.fecha && g.fecha.substring(0,7) === mes);
  const porPagar = hechas.filter(g=>g.estadoSps === 'pendiente');
  const sinRes   = hechas.filter(g=>g.estadoMuestra !== 'analizada');
  const nMes     = delMes.reduce((a,g)=>a+(g.nMuestras||0), 0);
  const st = $('ms-stats');
  if (st) {
    const card = (l,v,s,cls)=>'<div class="bit-card"><div class="lbl2">'+l+'</div>'+
      '<div class="val"'+(cls?' style="color:'+cls+'"':'')+'>'+v+'</div><div class="sub">'+s+'</div></div>';
    st.style.gridTemplateColumns = 'repeat(4,1fr)';
    st.innerHTML =
      card('TDM del mes', delMes.length, 'tomas de muestra') +
      card('Muestras del mes', nMes, 'unidades enviadas') +
      card('SPS por pagar', porPagar.length, 'sin CORE, todas las fechas',
           porPagar.length ? 'var(--err)' : '') +
      card('Sin resultado', sinRes.length, 'enviadas o por enviar',
           sinRes.length ? 'var(--warn)' : '');
  }

  // ── Cronología: de la fecha más reciente hacia atrás ──
  _msRows = hechas.filter(g=>{
    if (desde && (!g.fecha || g.fecha < desde)) return false;
    if (hasta && (!g.fecha || g.fecha > hasta)) return false;
    if (!_fk && _msEstado === 'pend' && !g.pendiente) return false;
    if (!_fk && _msEstado === 'mes' && (!g.fecha || g.fecha.substring(0,7) !== mes)) return false;
    if (!_fk && _msEstado === 'sps' && g.estadoSps !== 'pendiente') return false;
    if (!_fk && _msEstado === 'aviso' && !g.sinAviso) return false;
    if (!_fk && _msEstado === 'sinpago' && !_spsGrupoSinPago(g)) return false;
    return coincide(g, [g.folio,g.sps,g.core,g.corrD,g.corrH].join(' '));
  });
  // Sin fecha al final en ambos sentidos: nunca deben encabezar la bitácora.
  _msRows.sort((a,b)=>{
    const fa = a.fecha || '', fb = b.fecha || '';
    if (!fa && !fb) return 0;
    if (!fa) return 1;
    if (!fb) return -1;
    return _msOrdenDesc ? fb.localeCompare(fa) : fa.localeCompare(fb);
  });

  const cont = $('ms-conteo');
  if (cont) cont.textContent = _msRows.length + ' de ' + hechas.length + ' muestreos';
  const _estAv = _spsEstadiaSinAviso(_msAnioMin);
  const _nAv = $('ms-aviso-n');
  if (_nAv) { const n = hechas.filter(g=>g.sinAviso).length + _estAv.length; _nAv.textContent = n ? '· ' + n : ''; }
  const _nSp = $('ms-sinpago-n');
  if (_nSp) { const n = hechas.filter(g=>_spsGrupoSinPago(g)).length + spsItems().filter(x=>x.tk==='EST' && x.sinPago && (!_msAnioMin || !x.anio || x.anio >= _msAnioMin)).length; _nSp.textContent = n ? '· ' + n : ''; }
  let _avisoEstHtml = '';
  if (!_fk && _msEstado === 'aviso' && _estAv.length) {
    _avisoEstHtml = '<div class="tbl-wrap" style="margin:0 0 12px"><table class="tbl ms-tbl"><thead><tr>' +
      '<th style="width:88px">Resolución</th><th>Importador</th><th style="width:120px">Concepto</th><th style="width:90px">SPS</th><th style="width:150px">Estado</th></tr></thead><tbody>' +
      _estAv.map(x=>'<tr class="ms-r" onclick="_ihAbrirClave(' + jsq(_tdmKey(x.res, x.anio, x.sol)) + ',6)" title="Abrir ficha en Etapa VI">' +
        '<td class="mono" style="font-weight:600">' + (x.res ? esc(x.res) + (x.anio ? '/' + esc(x.anio) : '') : 'Sol. ' + esc(x.sol)) + '</td>' +
        '<td class="imp">' + esc(x.importador||'—') + '</td><td>Estadía</td><td class="mono">' + spsNumHtml(x.sps) + '</td>' +
        '<td><span class="badge badge-warn">Sin aviso</span></td></tr>').join('') + '</tbody></table></div>';
  }
  if (subt) subt.textContent = _fk ? ('Muestreos · historial completo del expediente') : ('Muestreos · ' +
    ({pend:'pendientes', mes:'mes en curso', sps:'SPS sin CORE', aviso:'SPS sin aviso enviado', sinpago:'SPS con más de 15 días sin pago', todo:'todo el historial'}[_msEstado] || '') +
    (_msAnioMin ? ' · desde ' + _msAnioMin : ''));

  if (!_msRows.length) {
    lista.innerHTML = (_fk ? _bitHtmlPendientes(_fk) : '') + _avisoEstHtml + '<div class="ms-vacio">' +
      (_fk ? 'Este expediente aún no tiene muestreos registrados en la Etapa IV.' : _msEstado === 'aviso'
        ? (_avisoEstHtml ? 'Sin SPS de análisis pendientes de aviso.' : 'Todas las SPS emitidas tienen el aviso enviado.') : _msEstado === 'pend'
        ? 'Sin muestreos pendientes' + (_msAnioMin ? ' desde ' + _msAnioMin : '') +
          '. Todo tiene SPS pagada y resultado.'
        : 'No hay muestreos con esos filtros.') + '</div>';
    return;
  }

  const bSps = { 'no-aplica':'<span class="badge badge-nv" title="Solo plagas por síntomas, sin muestra tomada">Sin muestra</span>', pagada:'<span class="badge badge-ok">Pagada</span>',
    pendiente:'<span class="badge badge-err">Pendiente</span>',
    'sin-sps':'<span class="badge badge-warn">Sin SPS</span>' };
  const bMue = { analizada:'<span class="badge badge-ok">Analizada</span>',
    analisis:'<span class="badge badge-warn">En análisis</span>',
    'sin-enviar':'<span class="badge badge-gd">Sin enviar</span>' };

  // Totales por día para el separador (se calculan una vez, no por fila).
  const porDia = {};
  _msRows.forEach(g=>{
    const k = g.fecha || '';
    if (!porDia[k]) porDia[k] = { n:0, m:0 };
    porDia[k].n++; porDia[k].m += (g.nMuestras||0);
  });

  let filas = '', diaPrev = null;
  _msRows.forEach((g,i)=>{
    if (g.fecha !== diaPrev) {
      diaPrev = g.fecha;
      const d = porDia[g.fecha||''] || {n:0,m:0};
      filas += '<tr class="ms-sep"><td colspan="12">' +
        esc(_msRotuloDia(g.fecha, !!g.tdm)) +
        (g.fecha && g.fecha > hoy ? ' &nbsp;·&nbsp; programada' : '') +
        ' &nbsp;·&nbsp; ' + d.n + (d.n===1?' muestreo':' muestreos') +
        ' &nbsp;·&nbsp; ' + d.m + (d.m===1?' muestra':' muestras') + '</td></tr>';
    }
    const corr = g.corrTxt ? esc(g.corrTxt) : '—';
    const rot = g.res ? (esc(g.res) + (g.anio ? '/'+esc(g.anio) : '')) : ('Sol. '+esc(g.sol));
    const esp = g.especies.length
      ? '<div class="ms-esp">' + esc(g.especies.join(' / ')) + '</div>' : '';
    const _ed = (_msEditK && g.k === _msEditK);
    const _inp = 'height:26px;width:100%;box-sizing:border-box;font-size:12px;padding:0 5px;font-family:var(--mono,\'IBM Plex Mono\',monospace)';
    const _cSps = _ed ? '<input type="text" id="ms-e-sps" style="' + _inp + '" value="' + esc(g.sps||'') + '" aria-label="N° SPS" onclick="event.stopPropagation()" onkeydown="_msEditKey(event,' + i + ')">' : spsNumHtml(g.sps);
    const _cAv = _ed ? '<input type="date" id="ms-e-av" style="' + _inp + '" value="' + esc(g.aviso||'') + '" aria-label="Fecha de aviso" onclick="event.stopPropagation()" onkeydown="_msEditKey(event,' + i + ')">' : _msAvisoCelda(g);
    const _cCo = _ed ? '<input type="text" id="ms-e-core" style="' + _inp + '" value="' + esc(_msCoreValido(g.core) ? g.core : '') + '" aria-label="N° CORE" onclick="event.stopPropagation()" onkeydown="_msEditKey(event,' + i + ')">' : spsNumHtml(_msCoreValido(g.core) ? g.core : '');
    const _cEs = _ed
      ? '<button type="button" class="btn btn-sm" style="background:#005691;color:#fff;border-color:#005691" onclick="event.stopPropagation();msEditarGuardar(' + i + ')">Guardar</button> <button type="button" class="btn btn-gh btn-sm" onclick="event.stopPropagation();msEditarCancelar()">Cancelar</button>'
      : (bSps[g.estadoSps]||'') + ' ' + (bMue[g.estadoMuestra]||'') +
        (g.sinAviso ? ' <span class="badge badge-warn" title="SPS emitida sin aviso al importador (cupón por enviar)">Sin aviso</span>' : '') +
        _msSinPagoHtml(g);
    filas += '<tr class="ms-r"' + (_ed ? ' style="background:#eaf2fa"' : ' onclick="msAbrir(' + i + ')" title="Abrir ficha en Etapa IV"') + '>' +
      '<td class="mono" style="font-weight:600">' + rot + '</td>' +
      '<td class="imp">' + esc(g.importador||'—') + esp + '</td>' +
      '<td>' + esc(_msAnalisis(g.analisis)) + '</td>' +
      '<td class="mono">' + esc(g.folio||'—') + '</td>' +
      '<td class="mono">' + corr + '</td>' +
      '<td class="mono" style="text-align:center">' + (g.nMuestras||0) + '</td>' +
      '<td class="mono">' + (_msDDMM(g.envio)||'—') + '</td>' +
      '<td class="mono">' + _cSps + '</td>' +
      '<td class="mono">' + _cAv + '</td>' +
      '<td class="mono">' + _cCo + '</td>' +
      '<td>' + _cEs + '</td>' +
      '<td style="text-align:center">' + (_ed ? '' : '<button type="button" class="btn-ic" title="Editar SPS, aviso y CORE" aria-label="Editar cobro" onclick="event.stopPropagation();msEditar(' + i + ')"><svg class="ic" aria-hidden="true"><use href="#i-pencil"/></svg></button>') + '</td>' +
      '</tr>';
  });

  lista.innerHTML = (_fk ? _bitHtmlPendientes(_fk) : '') + _avisoEstHtml + '<div class="tbl-wrap" style="margin-top:0"><table class="tbl ms-tbl">' +
    '<thead><tr>' +
      '<th style="width:88px">Resolución</th>' +
      '<th style="min-width:150px">Importador</th>' +
      '<th style="width:106px">Análisis</th>' +
      '<th style="width:66px">Folio</th>' +
      '<th style="width:114px">Correlativos</th>' +
      '<th style="width:42px;text-align:center">N°M</th>' +
      '<th style="width:62px">Envío</th>' +
      '<th style="width:96px">SPS</th>' +
      '<th style="width:74px">Aviso</th>' +
      '<th style="width:96px">CORE</th>' +
      '<th style="width:172px">Estado</th>' +
      '<th style="width:30px"></th>' +
    '</tr></thead><tbody>' + filas + '</tbody></table></div>';
}

// ── Ingreso de SPS / aviso / CORE desde Bitácora › Muestreos ──
// Escribe solo esas tres celdas en todas las filas de Detalle del muestreo
// (mismo expediente + tipo de análisis + folio + fecha) y actualiza gsData y,
// si ese expediente está abierto en el formulario, anRows y _lastLoadedRow,
// para que Etapa V lo muestre y un Guardar posterior no lo pise.
let _msEditK = '';
function _msBaseExp(o) {
  const res = _msVal(o['Res.']), sol = _msVal(o['Solicitud']);
  return res ? res + '|' + _msFecha(o['Fecha Res.']).substring(0,4) : 'sol:' + sol;
}
function _msBaseGrupo(g) { return g.res ? g.res + '|' + g.anio : 'sol:' + g.sol; }
function _msFilaEnGrupo(o, g) {
  if (_msBaseExp(o) !== _msBaseGrupo(g)) return false;
  if (_msAnalisis(o['Análisis']) !== g.analisis) return false;
  const fecha = _msFecha(o['Fecha muestreo/Indexaje']) || _msFecha(o['Fecha de envío']);
  const folio = _msVal(o['Folio']);
  if (fecha !== g.fecha) return false;
  if (folio === g.folio) return !!(folio || fecha);
  return !folio && !!g.folio && !!fecha;
}
function _msColLetra(n) { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
function msEditar(i) { const g = _msRows[i]; if (!g) return; _msEditK = g.k; renderMuestreosVista(); setTimeout(()=>{ const e = $('ms-e-sps'); if (e) e.focus(); }, 30); }
function msEditarCancelar() { _msEditK = ''; renderMuestreosVista(); }
function _msEditKey(ev, i) {
  if (ev.key === 'Enter') { ev.preventDefault(); msEditarGuardar(i); }
  else if (ev.key === 'Escape') { ev.preventDefault(); msEditarCancelar(); }
}
async function msEditarGuardar(i) {
  const g = _msRows[i]; if (!g) return;
  const sps = String(($('ms-e-sps')||{}).value || '').trim();
  const aviso = String(($('ms-e-av')||{}).value || '').trim();
  const core = String(($('ms-e-core')||{}).value || '').trim();
  if ((aviso || core) && !sps) { setS('Ingrese el N° de SPS antes del aviso o el CORE.', 'warn'); return; }
  if (aviso && !/^\d{4}-\d{2}-\d{2}$/.test(aviso)) { setS('La fecha de aviso no es válida.', 'warn'); return; }
  if (sps && /\d/.test(sps) && !spsEsNoCobro(sps) && !/^\d{3,}$/.test(sps)) { setS('El N° de SPS debe ser numérico.', 'warn'); return; }
  if (window._saving) { setS('Guardado en curso, espere...', 'warn'); return; }
  window._saving = true;
  setS('Guardando cobro…', '');
  try {
    if (!GS.sheetId) throw new Error('Configure la conexión a Google Sheets.');
    await ensureToken();
    const rows = await fetchAllRows();
    const hdr = rows[0] || [];
    const ix = n => hdr.indexOf(n);
    const cS = ix('SPS análisis'), cA = ix('Fecha Aviso SPS'), cC = ix('CORE/Factura');
    if (cS < 0 || cA < 0 || cC < 0) throw new Error('Faltan columnas de cobro en Detalle.');
    const nombres = ['Res.','Solicitud','Fecha Res.','Análisis','Folio','Fecha muestreo/Indexaje','Fecha de envío'];
    const pos = nombres.map(ix);
    const data = [];
    for (let r = 1; r < rows.length; r++) {
      const o = {}; nombres.forEach((n, k)=>{ o[n] = pos[k] >= 0 ? (rows[r][pos[k]] || '') : ''; });
      if (!_msFilaEnGrupo(o, g)) continue;
      data.push({ range: SHEET_DETALLE + '!' + _msColLetra(cS) + (r + 1), values: [[sps]] });
      data.push({ range: SHEET_DETALLE + '!' + _msColLetra(cA) + (r + 1), values: [[aviso]] });
      data.push({ range: SHEET_DETALLE + '!' + _msColLetra(cC) + (r + 1), values: [[core]] });
    }
    if (!data.length) throw new Error('No se encontraron las filas de este muestreo en Detalle.');
    const resp = await fetch(BASE_URL + '/' + GS.sheetId + '/values:batchUpdate', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ valueInputOption: 'RAW', data })
    });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const n = data.length / 3;
    const _cambios = [['SPS análisis', g.sps, sps], ['Fecha Aviso SPS', g.aviso, aviso], ['CORE/Factura', g.core, core]]
      .filter(c => String(c[1] || '') !== String(c[2] || ''))
      .map(c => ({ fila: 'Muestreo ' + _msAnalisis(g.analisis) + (g.folio ? ' · folio ' + g.folio : '') + ' · ' + n + ' fila' + (n === 1 ? '' : 's'), campo: c[0], antes: c[1] || '', despues: c[2] || '' }));
    gsData.forEach(r=>{ if (_msFilaEnGrupo(r, g)) { r['SPS análisis'] = sps; r['Fecha Aviso SPS'] = aviso; r['CORE/Factura'] = core; } });
    try {
      const lr = _lastLoadedRow;
      if (lr && Object.keys(lr).length && _msBaseExp(lr) === _msBaseGrupo(g)) {
        if (_msFilaEnGrupo(lr, g)) { lr['SPS análisis'] = sps; lr['Fecha Aviso SPS'] = aviso; lr['CORE/Factura'] = core; }
        if (typeof anRows === 'object' && anRows) Object.keys(anRows).forEach(k=>(anRows[k]||[]).forEach(a=>{
          const f = _msFecha(a.tdm) || _msFecha(a.envio), fo = _msVal(a.folio);
          if (_msAnalisis(a.tipo_an) === g.analisis && f === g.fecha && (fo === g.folio || (!fo && g.folio && f))) { a.sps = sps; a.aviso = aviso; a.core = core; }
        }));
      }
    } catch (e) {}
    _msEditK = '';
    try { if (typeof _registrarCambios === 'function') _registrarCambios(g.sol, g.res, g.importador, _cambios, 'Edición desde Bitácora › Muestreos'); } catch (e) {}
    try { _spsMapaInvalidar(); } catch (e) {}
    setS('Cobro guardado en ' + n + ' fila' + (n === 1 ? '' : 's') + ' de Detalle.', 'ok');
    try { buildAlerts(); if (typeof renderAlertsStage === 'function') renderAlertsStage(); } catch (e) {}
    try { if (typeof _pthRefrescar === 'function') _pthRefrescar(); } catch (e) {}
    renderMuestreosVista();
  } catch (e) {
    setS('No se pudo guardar el cobro: ' + e.message, 'err');
  } finally { window._saving = false; }
}

function renderBitacoraStats() {
  const el = $('bit-stats');
  if (!el) return;
  const total = _bitacoraRows.length;
  const hace7 = new Date(); hace7.setDate(hace7.getDate()-7);
  const enSemana = r=>{ const f=fmtD(r['Fecha']||''); return f ? new Date(f) >= hace7 : false; };
  const semana = _bitacoraRows.filter(enSemana).length;
  const ordenDesc = (a,b)=>(fmtD(b['Fecha']||'')+(b['Hora']||'')).localeCompare(fmtD(a['Fecha']||'')+(a['Hora']||''));
  const card = (label,val,sub)=>`<div class="bit-card"><div class="lbl2">${label}</div><div class="val">${val}</div><div class="sub">${(sub||'').replace(/</g,'&lt;')}</div></div>`;

  if (_bitacoraAlcance === 'todas') {
    // Resumen transversal: cuántas cuarentenas tienen actividad y cuál es la última.
    const cuarentenas = {};
    _bitacoraRows.forEach(r=>{ cuarentenas[_bitKeyCuarentena(r)] = true; });
    const nVoz = _bitacoraRows.filter(r=>/voz/i.test(String(r['Etiquetas']||'')+' '+String(r['Usuario']||''))).length;
    const ultima = _bitacoraRows.slice().sort(ordenDesc)[0];
    el.innerHTML =
      card('Actividades', total, 'con los filtros aplicados') +
      card('Esta Semana', semana, 'últimos 7 días') +
      card('Cuarentenas', Object.keys(cuarentenas).length, 'con actividad registrada') +
      card('Última Actividad', ultima?(ultima['Fecha']||'—'):'—',
           ultima?(_bitRotuloCuarentena(ultima)+' · '+(ultima['Tipo']||'')):'') +
      (nVoz ? card('Por Voz', nVoz, 'dictadas desde el teléfono') : '');
    el.style.gridTemplateColumns = 'repeat(' + (nVoz ? 5 : 4) + ',1fr)';
    return;
  }

  const ultimoRiego = _bitacoraRows.filter(r=>r['Tipo']==='Riego').sort(ordenDesc)[0];
  const ultimoPest  = _bitacoraRows.filter(r=>r['Tipo']==='Pesticida'||r['Tipo']==='Fumigación').sort(ordenDesc)[0];
  const ultimaPres = _bitacoraRows.filter(r=>r['Tipo']==='Presencia').sort(ordenDesc)[0];
  const nPres = _bitacoraRows.filter(r=>r['Tipo']==='Presencia').length;
  el.style.gridTemplateColumns = 'repeat(' + (nPres ? 5 : 4) + ',1fr)';
  el.innerHTML =
    card('Total Registros', total, 'desde ingreso') +
    card('Esta Semana', semana, 'actividades') +
    card('Último Riego', ultimoRiego?ultimoRiego['Fecha']:'—', ultimoRiego?(ultimoRiego['Hora']||'')+' hrs':'') +
    card('Último Pesticida', ultimoPest?ultimoPest['Fecha']:'—', ultimoPest?(ultimoPest['Producto']||ultimoPest['Descripción']||'').substring(0,28):'') +
    (nPres ? card('Presencias', nPres, ultimaPres ? (ultimaPres['Fecha']||'') + ' · ' + String(ultimaPres['Plaga']||'').split(' — ').pop().substring(0,26) : '') : '');
}

// Incluye los tipos que puede traer la bitácora por voz, además de los del formulario.
const BIT_DOT_COLOR = {Riego:'#3b9bd9',Pesticida:'#ef3f44',Fumigación:'#ef3f44',Injertación:'#15803D',
  Muestreo:'#16a34a',Observación:'#7a5fd9',Traslado:'#b45309',Poda:'#0f766e',Inspección:'#2563eb',
  Fertilización:'#65a30d',Desbrote:'#0f766e','Control Fitosanitario':'#c2410c',
  'Cambio Condición Ambiental':'#7a5fd9',Limpieza:'#64748b',Presencia:'var(--warn)'};

function renderBitacoraTimeline() {
  const el = $('bit-timeline');
  if (!el) return;
  const esc = v => String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let rows = _bitacoraRows.slice();
  if (_bitacoraFiltroTipo) {
    rows = rows.filter(r=>{
      const t = String(r['Tipo']||'').trim();
      return _bitacoraFiltroTipo === 'Sin tipo' ? !t : t === _bitacoraFiltroTipo;
    });
  }
  // Orden por fecha normalizada: la columna Fecha del Sheet llega en dd-mm-aaaa.
  rows.sort((a,b)=>(fmtD(b['Fecha']||'')+(b['Hora']||'')).localeCompare(fmtD(a['Fecha']||'')+(a['Hora']||'')));
  const _fkT = _bitFiltroRegistro();
  const _pendHtml = (_fkT && (!_bitacoraFiltroTipo || _bitacoraFiltroTipo === 'Muestreo')) ? _bitHtmlPendientes(_fkT) : '';
  if (!rows.length) {
    el.innerHTML = _pendHtml + ((_bitacoraAlcance === 'registro' && !_bitacoraRegistroActivo())
      ? '<div style="padding:20px;text-align:center;color:var(--g400)">Sin cuarentena seleccionada. Use «Todas las cuarentenas» o cargue una por N° de Resolución.</div>'
      : '<div style="padding:20px;text-align:center;color:var(--g400)">Sin actividades para los filtros aplicados.</div>');
    return;
  }

  const porDia = {};
  rows.forEach(r=>{ const k = fmtD(r['Fecha']||'') || (r['Fecha']||'—'); (porDia[k]=porDia[k]||[]).push(r); });

  let html = _pendHtml;
  window._bitTlFilas = rows;   // la recomendación se abre por índice (no se insertan valores de la hoja en onclick)
  Object.keys(porDia).sort((a,b)=>b.localeCompare(a)).forEach(dia=>{
    const diaTxt = /^\d{4}-\d{2}-\d{2}$/.test(dia) ? (dia.substring(8,10)+'-'+dia.substring(5,7)+'-'+dia.substring(0,4)) : dia;
    html += `<div style="font-size:12px;color:var(--g400);letter-spacing:.06em;text-transform:uppercase;margin:14px 0 8px">${esc(diaTxt)}</div>`;
    porDia[dia].forEach(r=>{
      const dot = BIT_DOT_COLOR[r['Tipo']]||'#999';
      const esVoz = /voz/i.test(String(r['Etiquetas']||'')+' '+String(r['Usuario']||''));
      // En el resumen general cada entrada dice de qué cuarentena es y permite abrirla.
      const cab = (_bitacoraAlcance === 'todas')
        ? `<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
             <span style="font-size:12px;font-weight:600;color:var(--gd)">${esc(_bitRotuloCuarentena(r))}</span>
             ${r['Importador']?`<span style="font-size:12px;color:var(--g600)">${esc(r['Importador'])}</span>`:''}
             ${r['Cubículo']?`<span style="font-size:12px;color:var(--g400)">Cub. ${esc(r['Cubículo'])}</span>`:''}
             <span style="flex:1"></span>
             <span style="font-size:12px;color:var(--gd);cursor:pointer;text-decoration:underline"
                   onclick="bitAbrirCuarentena(${jsq((String(r['Res.']||'').trim()))},${jsq((String(r['Solicitud']||'').trim()))})">Abrir ficha</span>
           </div>`
        : '';
      html += `<div class="bit-entry">
        <div class="bit-dot" style="background:${dot}"></div>
        <div style="flex:1">
          ${cab}
          <div style="display:flex;justify-content:space-between;gap:8px"><span style="font-size:13px;font-weight:600">${esc(r['Tipo']||'Sin tipo')}${esVoz?' <span style="font-size:12px;font-weight:400;color:var(--g400)"><svg class="ic" aria-hidden="true"><use href="#i-mic"/></svg>voz</span>':''}</span><span style="font-size:12px;color:var(--g400)">${esc(r['Hora']||'')}${r['Duración (min)']?' · '+esc(r['Duración (min)'])+' min':''}</span></div>
          <div style="font-size:12px;color:var(--g600);margin-top:3px">${esc(r['Descripción']||'')}</div>
          ${r['Tipo']==='Presencia' && r['Plaga'] ? `<div class="bit-pres-det"><i>${esc(r['Plaga'])}</i>${r['Especie afectada']?' en <i>'+esc(r['Especie afectada'])+'</i>':''}${r['Variedades afectadas']?' · '+esc(r['Variedades afectadas']):''}${r['Plantas afectadas']?' · '+esc(r['Plantas afectadas'])+' plantas':''}${r['Severidad']?' · '+esc(r['Severidad']):''}
            <button class="btn btn-gh btn-sm" onclick="bitVerRecomendacion(${rows.indexOf(r)})">Recomendación</button></div>` : ''}
          ${r['Producto'] ? `<div class="bit-pres-det">Producto: <b>${esc(r['Producto'])}</b>${r['Dosis']?' · '+esc(r['Dosis']):''}${r['Grupo modo de acción']?' · <span class="rec-mono">'+esc(r['Grupo modo de acción'])+'</span>':''}</div>` : ''}
          ${r['Etiquetas']?`<div style="font-size:12px;color:var(--g400);margin-top:3px">${esc(r['Etiquetas'])}</div>`:''}
          <div style="font-size:12px;color:var(--gd);margin-top:5px">${esc(r['Responsable']||'')}</div>
          ${r._msDet ? `<div class="bit-ms-det">Etapa IV: ${esc(r._msDet)}</div>` : ''}
          ${r._ms ? '<div class="bit-ms-src">Desde Etapa IV · Detalle</div>' : `<div style="font-size:11px;color:var(--g400);margin-top:4px;font-style:italic">Registrado por ${esc(r['Usuario']||'—')} · ${esc(r['Fecha Hora Registro']||'')}</div>`}
        </div></div>`;
    });
  });
  el.innerHTML = html;
}

// Carga la ficha de la cuarentena de una entrada del resumen y pasa al alcance
// de ese registro, sin salir de la pestaña Bitácora.
async function bitAbrirCuarentena(res, sol) {
  try {
    if (!gsData.length) { setS('Conecte Google Sheets.', 'warn'); return; }
    let filas = [];
    if (res) filas = gsData.filter(r=>String(r['Res.']||'').trim()===String(res).trim());
    if (!filas.length && sol) filas = gsData.filter(r=>String(r['Solicitud']||'').trim()===String(sol).trim() && !String(r['Res.']||'').trim());
    if (!filas.length) { setS('No se encontró esa cuarentena en Detalle.', 'warn'); return; }
    await cargarFilaMulti(filas);
    _bitacoraAlcance = 'registro';
    _bitSyncChipsAlcance();
    renderBitacoraVista();
  } catch(e) {
    console.error('bitAbrirCuarentena:', e);
    setS('No se pudo abrir la ficha.', 'warn');
  }
}

function filtrarBitacora(el) {
  document.querySelectorAll('#bit-filtros .bit-chip').forEach(c=>c.classList.remove('sel'));
  el.classList.add('sel');
  _bitacoraFiltroTipo = el.dataset.tipo || '';
  renderBitacoraTimeline();
}

function renderBitacoraStage() {
  if (_bitVista === 'muestreos') { renderMuestreosVista(); return; }
  cargarBitacora(false);
}

// Ventana flotante: arrastrable desde la cabecera, redimensionable desde la
// esquina (resize:both nativo del navegador en #bit-drawer). Al abrir se
// resetea a la posición/tamaño por defecto (top 12%, centrada, 780x600) para
// que no aparezca fuera de pantalla si quedó movida de una sesión anterior.
let _bitDrag = null;
function _bitDragStart(ev) {
  if (ev.target.id === 'bit-drawer-close') return;
  const el = $('bit-drawer');
  const rect = el.getBoundingClientRect();
  // Al iniciar el arrastre se fija con left/top absolutos (se abandona el
  // transform:translateX(-50%) usado solo para el posicionamiento inicial).
  el.style.left = rect.left + 'px';
  el.style.top = rect.top + 'px';
  el.style.transform = 'none';
  _bitDrag = { startX: ev.clientX, startY: ev.clientY, origLeft: rect.left, origTop: rect.top };
  document.addEventListener('mousemove', _bitDragMove);
  document.addEventListener('mouseup', _bitDragEnd);
  ev.preventDefault();
}
function _bitDragMove(ev) {
  if (!_bitDrag) return;
  const el = $('bit-drawer');
  const dx = ev.clientX - _bitDrag.startX, dy = ev.clientY - _bitDrag.startY;
  let left = _bitDrag.origLeft + dx, top = _bitDrag.origTop + dy;
  left = Math.max(0, Math.min(left, window.innerWidth - 80));
  top = Math.max(0, Math.min(top, window.innerHeight - 40));
  el.style.left = left + 'px';
  el.style.top = top + 'px';
}
function _bitDragEnd() {
  _bitDrag = null;
  document.removeEventListener('mousemove', _bitDragMove);
  document.removeEventListener('mouseup', _bitDragEnd);
}

function abrirDrawerBitacora() {
  const reg = _bitacoraRegistroActivo();
  if (!reg) { setS('Seleccione una cuarentena activa antes de registrar una actividad.', 'warn'); return; }
  $('bit-drawer-title').textContent = `Registrar Actividad — ${reg.res?'Res. '+reg.res:'Sol. '+reg.sol}`;
  const hoy = new Date();
  $('bit-fecha').value = hoy.toISOString().split('T')[0];
  $('bit-hora').value = `${String(hoy.getHours()).padStart(2,'0')}:${String(hoy.getMinutes()).padStart(2,'0')}`;
  $('bit-resp').value = ''; $('bit-dur').value = ''; $('bit-desc').value = ''; $('bit-tags').value = '';
  document.querySelectorAll('.bit-tipo-btn').forEach(b=>b.classList.remove('sel'));
  document.querySelector('.bit-tipo-btn[data-tipo="Riego"]').classList.add('sel');
  _bitPresReset(reg);
  const el = $('bit-drawer');
  el.style.top = '12%'; el.style.left = '50%'; el.style.transform = 'translateX(-50%)';
  el.style.width = '780px'; el.style.height = '600px';
  $('bit-drawer-overlay').style.display = 'block';
}
function cerrarDrawerBitacora() { $('bit-drawer-overlay').style.display = 'none'; }
function selectBitTipo(el) {
  document.querySelectorAll('.bit-tipo-btn').forEach(b=>b.classList.remove('sel'));
  el.classList.add('sel');
  _bitPresToggle();
}

// ── Presencia / Pesticida: campos extra del formulario individual ──
// Especies y variedades de la cuarentena activa (Material), igual criterio que Plagas por variedad.
function _bitMaterialReg(reg) {
  const out = {};
  (typeof _matData !== 'undefined' ? _matData : []).forEach(m=>{
    const mRes = String(m['Res.']||'').trim(), mSol = String(m['Solicitud']||'').trim();
    if (reg.res ? mRes !== String(reg.res) : (mRes || mSol !== String(reg.sol))) return;
    const esp = String(m['Especie']||'').trim(); if (!esp) return;
    (out[esp] = out[esp] || new Set()).add(String(m['Variedad']||'').trim());
  });
  return out;
}
function _bitPresReset(reg) {
  ['bit-pl','bit-vars','bit-plantas','bit-prod','bit-dosis'].forEach(id=>{ const e=$(id); if (e) e.value=''; });
  if ($('bit-sev')) $('bit-sev').value = '';
  if ($('bit-rec')) $('bit-rec').innerHTML = '';
  if ($('bit-prod-info')) $('bit-prod-info').innerHTML = '';
  _bitProdTodos = false;
  const mat = _bitMaterialReg(reg), esp = Object.keys(mat);
  if (!esp.length && reg.especie) esp.push(reg.especie);
  window._bitMat = mat; window._bitEsps = esp;
  $('bit-esp').innerHTML = esp.map(e=>`<option>${String(e).replace(/[&<>"]/g,'')}</option>`).join('') || '<option value="">(sin especie)</option>';
  _bitPresToggle();
}
function _bitTipoSel() { const b = document.querySelector('#bit-tipo-grid .bit-tipo-btn.sel'); return b ? b.dataset.tipo : ''; }
function _bitPresToggle() {
  const t = _bitTipoSel(), pres = t === 'Presencia', pest = t === 'Pesticida';
  $('bit-pres-box').hidden = !(pres || pest);
  document.querySelectorAll('#bit-pres-box .bit-solo-pres').forEach(e=>e.hidden = !pres);
  document.querySelectorAll('#bit-pres-box .bit-solo-pest').forEach(e=>e.hidden = !pest);
  $('bit-lbl-pl').textContent = pest ? 'Plaga objetivo (opcional)' : 'Plaga observada';
  if (pres || pest) _bitLlenarListasPlag();
}
// Hospedero (especies de la cuarentena), selector de plaga por niveles, variedades y
// lista de productos (js/78-pesticidas.js).
async function _bitLlenarListasPlag() {
  try {
    const PL = await cargarDatosPlaguicidas();
    const esps = window._bitEsps || [], espSel = $('bit-esp').value;
    $('bit-esp-chips').innerHTML = esps.length ? esps.map((e,i)=>`<button type="button" class="pt-chip${e===espSel?' sel':''}" onclick="_bitEspElegir(${i})"><i>${String(e).replace(/[&<>"]/g,'')}</i><small>${((window._bitMat||{})[e]||new Set()).size} var.</small></button>`).join('')
      : '<span class="pt-nota">Sin especies en Material.</span>';
    const cult = cultivoDeEspecie(espSel);
    const hosts = esps.map(e=>({ esp:e, cult:cultivoDeEspecie(e) })).filter(h=>h.cult);
    ptSelMontar('bit', 'bit-pl-sel', { cults: cult ? [cult] : [], hosts, valor: $('bit-pl').value,
      aviso: cult ? '' : 'Hospedero sin datos en la base de plaguicidas: se muestran las plagas de todos los cultivos.',
      onChange: v=>{ $('bit-pl').value = v; _bitPlCambio(); } });
    _bitVarsRender();
    ptCombo('bit-prod', { items:_bitProdItems, onPick:_bitProdElegir, header:_bitProdHeader });
    _bitProdInfo();
    _bitAplHist();
  } catch(e) { console.warn('Base de plaguicidas no disponible:', e.message); }
}
async function bitPresRecomendar() {
  const reg = _bitacoraRegistroActivo(); if (!reg) return;
  const plaga = $('bit-pl').value.trim();
  if (!plaga) { setS('Indique la plaga observada.','warn'); return; }
  $('bit-rec').innerHTML = '<div class="rec-vacio">Calculando…</div>';
  try {
    const r = await recomendarPesticidas({ especie:$('bit-esp').value, plaga, res:reg.res, sol:reg.sol, soloEca:$('bit-solo-eca').checked });
    $('bit-rec').innerHTML = recHtml(r);
  } catch(e) { console.error(e); $('bit-rec').innerHTML = '<div class="rec-bloq">No se pudo cargar la base de plaguicidas.</div>'; }
}

// opts.mantenerAbierto: guarda sin cerrar el formulario (Presencia → Registrar aplicación).
// Devuelve true si se guardó.
async function guardarActividadBitacora(opts) {
  opts = opts || {};
  const reg = _bitacoraRegistroActivo();
  if (!reg) { setS('Sin cuarentena activa.', 'warn'); return false; }
  const tipoBtn = document.querySelector('.bit-tipo-btn.sel');
  const tipo = tipoBtn ? tipoBtn.dataset.tipo : 'Observación';
  const fecha = $('bit-fecha').value, hora = $('bit-hora').value;
  let desc = $('bit-desc').value.trim();
  const esPres = tipo === 'Presencia';
  const conProd = tipo === 'Pesticida' && !!$('bit-prod').value.trim();
  if (esPres) {
    if (!$('bit-pl').value.trim()) { setS('Indique la plaga observada.', 'warn'); return false; }
    if (!desc) desc = 'Presencia de ' + $('bit-pl').value.trim() + ($('bit-vars').value.trim() ? ' en ' + $('bit-vars').value.trim() : '') +
      ($('bit-plantas').value ? ' (' + $('bit-plantas').value + ' plantas' + ($('bit-sev').value ? ', ' + $('bit-sev').value.toLowerCase() : '') + ')' : ($('bit-sev').value ? ' (' + $('bit-sev').value.toLowerCase() + ')' : '')) + '.';
  }
  if (!fecha || !desc) { setS('Fecha y descripción son obligatorias.', 'warn'); return false; }

  const btn = $('bit-btn-guardar');
  if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }
  try {
    await ensureToken();
    await _asegurarTabBitacora();
    const usuario = (typeof _obtenerUsuarioActual === 'function') ? await _obtenerUsuarioActual() : '';
    const id = Date.now();
    if (esPres || conProd) {
      // Presencia o aplicación con producto: se escribe por nombre de columna,
      // incluidas las columnas nuevas del final (se crean si faltan).
      let grupo = '';
      if (conProd && window.PLAG) {
        const p = window.PLAG.P.find(x=>window.PLAG.nrm(x.n) === window.PLAG.nrm($('bit-prod').value));
        if (p) grupo = p.sys + ' ' + p.g.join('+');
      }
      await _agregarFilaBitacoraPorNombre({
        'ID':id, 'Solicitud':reg.sol||'', 'Res.':reg.res||'', 'Importador':reg.importador||'', 'Cubículo':reg.cubiculo||'',
        'Fecha':fecha, 'Hora':hora||'', 'Tipo':tipo, 'Descripción':desc, 'Responsable':$('bit-resp').value.trim(),
        'Duración (min)':$('bit-dur').value||'', 'Etiquetas':$('bit-tags').value.trim(),
        'Fecha Hora Registro':_nowStrSAG(), 'Usuario':usuario||'',
        'Especie afectada':$('bit-esp').value||'', 'Plaga':$('bit-pl').value.trim(),
        'Variedades afectadas':esPres ? $('bit-vars').value.trim() : '', 'Plantas afectadas':esPres ? ($('bit-plantas').value||'') : '',
        'Severidad':esPres ? $('bit-sev').value : '',
        'Producto':conProd ? $('bit-prod').value.trim() : '', 'Dosis':conProd ? $('bit-dosis').value.trim() : '', 'Grupo modo de acción':grupo
      });
      setS(esPres ? 'Presencia registrada en la Bitácora.' : 'Aplicación registrada en la Bitácora.', 'ok');
      if (!opts.mantenerAbierto) cerrarDrawerBitacora();
      await cargarBitacora(true);
      return true;
    }
    const fila = [
      id, reg.sol||'', reg.res||'', reg.importador||'', reg.cubiculo||'',
      fecha, hora||'', tipo, desc, $('bit-resp').value.trim(),
      $('bit-dur').value||'', $('bit-tags').value.trim(),
      _nowStrSAG(), usuario||''
    ];
    await fetch(
      `${BASE_URL}/${GS.sheetId}/values/${SHEET_BITACORA}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[fila]})});
    setS('Actividad registrada en la Bitácora.', 'ok');
    cerrarDrawerBitacora();
    cargarBitacora(true);
    return true;
  } catch(e) {
    console.error('No se pudo guardar la actividad de Bitácora:', e);
    setS('No se pudo guardar la actividad. Intente nuevamente.', 'err');
    return false;
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Guardar actividad'; }
  }
}

// ── Propuestas de Voz — pestaña PropuestasVoz, generada por bitacora_voz.html ──
// Cada fila es un cambio estructurado dictado por voz, pendiente de aprobación
// manual. Aprobar escribe UNA celda puntual en Detalle o Material (nunca pasa
// por doSave/buildRows) y marca la propuesta como Aprobada; Rechazar solo
// cambia el Estado. 'Fecha Injertación' se escribe solo en la primera fila del
// bloque de la Res./Solicitud (igual que Importador); 'Fecha de Ingreso' se
// replica en todas las filas del bloque (igual que el resto del sistema).
const SHEET_PROPUESTAS_VOZ = 'PropuestasVoz';
const CAMPOS_VOZ_SCOPE = { 'Fecha de Ingreso': 'todas', 'Fecha Injertación': 'primera' };
let _propuestasVozRows = [];

async function cargarPropuestasVoz(force) {
  const cont = $('voz-lista');
  try {
    const rows = await fetchRawSheet(SHEET_PROPUESTAS_VOZ);
    if (rows && rows.length >= 2) {
      const hdr = rows[0];
      _propuestasVozRows = rows.slice(1).map((r,i)=>{
        const o={}; hdr.forEach((h,j)=>o[h]=r[j]||''); o._fila = i+2; return o;
      }).filter(o=>String(o['Estado']||'').trim()==='Pendiente');
    } else {
      _propuestasVozRows = [];
    }
  } catch(e) {
    console.error('No se pudo cargar PropuestasVoz:', e);
    _propuestasVozRows = [];
  }
  renderPropuestasVoz();
  actualizarDotVoz();
}

function renderPropuestasVoz() {
  const el = $('voz-lista');
  if (!el) return;
  if (!_propuestasVozRows.length) {
    el.innerHTML = '<div style="padding:20px;text-align:center;color:var(--g400)">Sin propuestas pendientes.</div>';
    return;
  }
  const porRegistro = {};
  _propuestasVozRows.forEach(r=>{
    const key = r['Res.'] ? ('Res. '+r['Res.']) : ('Sol. '+r['Solicitud']);
    (porRegistro[key]=porRegistro[key]||[]).push(r);
  });
  let html = '';
  Object.keys(porRegistro).forEach(key=>{
    const grupo = porRegistro[key];
    html += `<div style="font-size:12px;color:var(--g400);letter-spacing:.06em;text-transform:uppercase;margin:14px 0 8px">${esc(key)} — ${esc(grupo[0]['Importador']||'')}</div>`;
    grupo.forEach(r=>{
      const variedadTxt = r['Variedad'] ? ` · Variedad ${esc(r['Variedad'])}` : ' · Todas las variedades';
      html += `<div class="bit-entry">
        <div class="bit-dot" style="background:var(--gd)"></div>
        <div style="flex:1">
          <div style="display:flex;justify-content:space-between"><span style="font-size:13px;font-weight:600">${esc(r['Campo'])}${r['Hoja']==='Material'?variedadTxt:''}</span></div>
          <div style="font-size:14px;color:var(--g600);margin-top:3px">Valor propuesto: <b>${esc(r['Valor Propuesto']||'')}</b></div>
          <div style="font-size:12px;color:var(--g400);margin-top:4px;font-style:italic">"${esc(r['Texto Original']||'')}"</div>
          <div style="margin-top:8px;display:flex;gap:8px">
            <button class="btn btn-gd btn-sm" onclick="resolverPropuestaVoz(${Number(r._fila)},'Aprobado')">Aprobar</button>
            <button class="btn btn-gh btn-sm" onclick="resolverPropuestaVoz(${Number(r._fila)},'Rechazado')">Rechazar</button>
          </div>
        </div></div>`;
    });
  });
  el.innerHTML = html;
}

async function actualizarDotVoz() {
  try {
    const rows = await fetchRawSheet(SHEET_PROPUESTAS_VOZ);
    const dot = $('dot-voz');
    if (!dot) return;
    if (!rows || rows.length < 2) { dot.className = 'sb-dot empty'; return; }
    const hdr = rows[0];
    const iEstado = hdr.indexOf('Estado');
    const pendientes = rows.slice(1).filter(r=>String(r[iEstado]||'').trim()==='Pendiente').length;
    dot.className = 'sb-dot ' + (pendientes ? 'warn' : 'empty');
  } catch(e) { /* no bloquea el resto de la app */ }
}

// Ubica todas las filas de un Res./Solicitud en Detalle. Devuelve índices
// 1-based (fila real del Sheet) junto con si cada una es la "primera" del
// bloque (donde vive Importador, igual que el resto del sistema la usa).
async function _filasDetallePorFolio(res, sol) {
  const allRows = await fetchAllRows();
  const hdr = allRows[0]||[];
  const iRes = hdr.indexOf('Res.'), iSol = hdr.indexOf('Solicitud'), iImp = hdr.indexOf('Importador');
  const filas = [];
  allRows.slice(1).forEach((row,i)=>{
    const rRes = iRes>=0 ? String(row[iRes]||'').trim() : '';
    const rSol = iSol>=0 ? String(row[iSol]||'').trim() : '';
    const match = res ? rRes===String(res).trim() : (!rRes && rSol===String(sol).trim());
    if (match) filas.push({ fila: i+2, esPrimera: !!(iImp>=0 && String(row[iImp]||'').trim()) });
  });
  return filas;
}

// Valor propuesto por voz: texto externo. Evita que una celda se interprete como fórmula.
function _pvValor(v) {
  const s = String(v == null ? '' : v);
  return /^[=+@]/.test(s.trim()) ? "'" + s : s;
}
async function _pvFetch(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error('Sheets respondió ' + r.status);
  return r;
}

async function resolverPropuestaVoz(filaSheet, accion) {
  const item = _propuestasVozRows.find(r=>r._fila===filaSheet);
  if (!item) return;
  try {
    await ensureToken();
    if (accion === 'Aprobado') {
      if (item['Hoja'] === 'Detalle') {
        const scope = CAMPOS_VOZ_SCOPE[item['Campo']] || 'primera';
        const filas = await _filasDetallePorFolio(item['Res.'], item['Solicitud']);
        const letra = await getColumnLetter(SHEET_DETALLE, item['Campo']);
        const objetivo = scope === 'todas' ? filas : filas.filter(f=>f.esPrimera);
        for (const f of objetivo) {
          await _pvFetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_DETALLE}!${letra}${f.fila}?valueInputOption=USER_ENTERED`,
            {method:'PUT', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
             body:JSON.stringify({values:[[_pvValor(item['Valor Propuesto'])]]})});
        }
      } else if (item['Hoja'] === 'Material') {
        const matRows = await fetchSheetRows(SHEET_MATERIAL);
        const hdr = matRows[0]||[];
        const iRes = hdr.indexOf('Res.'), iSol = hdr.indexOf('Solicitud'), iVar = hdr.indexOf('Variedad'), iCant = hdr.indexOf('Cantidad');
        const letraCampo = await getColumnLetter(SHEET_MATERIAL, item['Campo']);
        const variedadFiltro = String(item['Variedad']||'').trim();
        for (let i=1; i<matRows.length; i++) {
          const row = matRows[i];
          const rRes = iRes>=0 ? String(row[iRes]||'').trim() : '';
          const rSol = iSol>=0 ? String(row[iSol]||'').trim() : '';
          const match = item['Res.'] ? rRes===String(item['Res.']).trim() : (!rRes && rSol===String(item['Solicitud']).trim());
          if (!match) continue;
          if (variedadFiltro && String(row[iVar]||'').trim() !== variedadFiltro) continue;
          const filaSheetMat = i+1;
          await _pvFetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_MATERIAL}!${letraCampo}${filaSheetMat}?valueInputOption=USER_ENTERED`,
            {method:'PUT', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
             body:JSON.stringify({values:[[_pvValor(item['Valor Propuesto'])]]})});
          // Al marcar Recibida, copia Cantidad → Cant. Real si aún está vacía —
          // "llegaron con las cantidades indicadas" implica recibido = esperado.
          if (item['Campo'] === 'Recibida') {
            const iCantReal = hdr.indexOf('Cant. Real');
            const yaTiene = iCantReal>=0 ? String(row[iCantReal]||'').trim() : '';
            if (!yaTiene && iCant>=0 && row[iCant]) {
              const letraCR = await getColumnLetter(SHEET_MATERIAL, 'Cant. Real');
              await _pvFetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_MATERIAL}!${letraCR}${filaSheetMat}?valueInputOption=USER_ENTERED`,
                {method:'PUT', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
                 body:JSON.stringify({values:[[row[iCant]]]})});
            }
          }
        }
      }
    }

    const letraEstado = await getColumnLetter(SHEET_PROPUESTAS_VOZ, 'Estado');
    const letraUsuario = await getColumnLetter(SHEET_PROPUESTAS_VOZ, 'Usuario Resolución');
    const letraFechaRes = await getColumnLetter(SHEET_PROPUESTAS_VOZ, 'Fecha Hora Resolución');
    const usuario = await _obtenerUsuarioActual();
    await _pvFetch(`${BASE_URL}/${GS.sheetId}/values:batchUpdate`,
      {method:'POST', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({valueInputOption:'USER_ENTERED', data:[
         {range:`${SHEET_PROPUESTAS_VOZ}!${letraEstado}${filaSheet}`, values:[[accion]]},
         {range:`${SHEET_PROPUESTAS_VOZ}!${letraUsuario}${filaSheet}`, values:[[usuario||'']]},
         {range:`${SHEET_PROPUESTAS_VOZ}!${letraFechaRes}${filaSheet}`, values:[[_nowStrSAG()]]}
       ]})});

    registrarEventoHistorial(item['Solicitud']||'', item['Res.']||'', item['Importador']||'', `Propuesta de Voz: ${item['Campo']} ${accion}`, 'index_v2');
    setS(accion === 'Aprobado' ? 'Cambio aplicado.' : 'Propuesta rechazada.', 'ok');
    cargarPropuestasVoz(true);
  } catch(e) {
    console.error('No se pudo resolver la propuesta de voz:', e);
    setS('No se pudo aplicar el cambio. Intente nuevamente.', 'err');
  }
}

// ── Alertas descartadas — persisten en el Sheet (pestaña AlertasDescartadas) ─
// La clave de descarte es: key||tag||analysis (identifica una alerta concreta).
// localStorage['sag_alertas_descartadas'] se mantiene solo como caché local
// instantánea (descartes permanentes, legado) para que la UI responda sin
// esperar la ida y vuelta a la API; la fuente de verdad real y lo que hace
// que un descarte sobreviva a cambiar de navegador/dispositivo/URL (GitHub
// Pages vs Cloudflare) es la pestaña del Sheet, sincronizada para todos.
//
// Cada fila en AlertasDescartadas: DiscardKey | FechaDescarte | SnoozeHasta | Usuario
// SnoozeHasta vacío = descarte permanente. Con fecha (DD-MM-YYYY, como texto
// forzado con apóstrofe para no repetir el bug de auto-conversión a serial) =
// la alerta reaparece automáticamente cuando esa fecha ya pasó.
const _ALERTS_LS_KEY = 'sag_alertas_descartadas';
const SHEET_ALERTAS_DESC = 'AlertasDescartadas';
const ALERTAS_DESC_HEADERS = ['DiscardKey','FechaDescarte','SnoozeHasta','Usuario'];
let _alertasDescTabAsegurada = false;
let _alertasDescSheetCache = null; // Map: discardKey -> snoozeHasta ('' = permanente)

function _getDescartadas() {
  try { return JSON.parse(localStorage.getItem(_ALERTS_LS_KEY) || '[]'); }
  catch(e) { return []; }
}
function _setDescartadas(arr) {
  try { localStorage.setItem(_ALERTS_LS_KEY, JSON.stringify(arr)); } catch(e) {}
}
function _alertDiscardKey(a) {
  return (a.key||'') + '||' + (a.tag||'') + '||' + (a.analysis||'');
}
function _addDiasDDMMYYYY(dias) {
  const d = new Date(); d.setDate(d.getDate()+dias);
  return `${String(d.getDate()).padStart(2,'0')}-${String(d.getMonth()+1).padStart(2,'0')}-${d.getFullYear()}`;
}
// true mientras el snooze siga vigente (hoy <= SnoozeHasta); si SnoozeHasta
// está vacío el descarte es permanente y esta función no se usa para eso.
function _snoozeVigente(snoozeHastaStr) {
  if (!snoozeHastaStr) return false;
  const iso = fmtD(snoozeHastaStr);
  if (!iso) return false;
  return iso >= new Date().toISOString().split('T')[0];
}

async function _asegurarTabAlertasDescartadas() {
  if (_alertasDescTabAsegurada) return;
  try {
    const meta = await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
    const metaJson = await meta.json();
    const existe = (metaJson.sheets||[]).some(s=>s.properties?.title===SHEET_ALERTAS_DESC);
    if (!existe) {
      await ensureToken();
      await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
        {method:'POST',
         headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
         body:JSON.stringify({requests:[{addSheet:{properties:{title:SHEET_ALERTAS_DESC}}}]})});
      await fetch(
        `${BASE_URL}/${GS.sheetId}/values/${SHEET_ALERTAS_DESC}!A1?valueInputOption=USER_ENTERED`,
        {method:'PUT',
         headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
         body:JSON.stringify({values:[ALERTAS_DESC_HEADERS]})});
    }
    _alertasDescTabAsegurada = true;
  } catch(e) { console.error('No se pudo asegurar la pestaña AlertasDescartadas:', e); }
}

// Carga (con caché de 5 min) los descartes guardados en el Sheet. Se llama
// desde recargar() antes de buildAlerts() para que el filtrado sea síncrono.
async function _cargarAlertasDescartadasSheet(force) {
  if (_alertasDescSheetCache && !force) return _alertasDescSheetCache;
  const mapa = new Map();
  try {
    await _asegurarTabAlertasDescartadas();
    let rows = null;
    try { const rr = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_ALERTAS_DESC}!A1:D10000?key=${GS.apiKey}`); if (rr.ok) rows = (await rr.json()).values || null; } catch(e) {}
    if (!rows) rows = await fetchRawSheet(SHEET_ALERTAS_DESC);
    if (rows && rows.length >= 2) {
      const hdr = rows[0];
      const iKey = hdr.indexOf('DiscardKey'), iSnooze = hdr.indexOf('SnoozeHasta');
      // last-write-wins: si el mismo DiscardKey se descartó más de una vez
      // (ej. primero permanente y luego con snooze), manda la fila más reciente.
      rows.slice(1).forEach(r => {
        const k = (r[iKey]||'').trim();
        if (k) mapa.set(k, iSnooze>=0 ? (r[iSnooze]||'') : '');
      });
    }
  } catch(e) { console.error('No se pudo cargar AlertasDescartadas del Sheet:', e); }
  _alertasDescSheetCache = mapa;
  return mapa;
}

function _alertaEstaOculta(discardKey) {
  // localStorage: descartes permanentes legado / respaldo instantáneo
  if (_getDescartadas().includes(discardKey)) return true;
  // Sheet: fuente de verdad compartida entre dispositivos/navegadores/URLs
  const mapa = _alertasDescSheetCache;
  if (mapa && mapa.has(discardKey)) {
    const snoozeHasta = mapa.get(discardKey);
    if (!snoozeHasta) return true;           // descarte permanente
    return _snoozeVigente(snoozeHasta);       // oculto solo mientras dure el snooze
  }
  return false;
}

// dias=0 (o ausente) → descarte permanente. dias>0 → snooze (reaparece sola
// cuando pasen esos días). Actualiza la UI de inmediato con la caché en
// memoria y persiste en el Sheet en segundo plano.
async function descartarAlerta(discardKey, dias) {
  dias = dias || 0;
  const snoozeHasta = dias > 0 ? _addDiasDDMMYYYY(dias) : '';

  if (!dias) {
    const arr = _getDescartadas();
    if (!arr.includes(discardKey)) { arr.push(discardKey); _setDescartadas(arr); }
  }
  _alertasDescSheetCache = _alertasDescSheetCache || new Map();
  _alertasDescSheetCache.set(discardKey, snoozeHasta);
  buildAlerts();
  renderAlertsStage();

  try {
    await ensureToken();
    await _asegurarTabAlertasDescartadas();
    const usuario = (typeof _obtenerUsuarioActual === 'function') ? await _obtenerUsuarioActual() : '';
    const fila = [discardKey, _nowStrSAG(), snoozeHasta ? ("'"+snoozeHasta) : '', usuario||''];
    await fetch(
      `${BASE_URL}/${GS.sheetId}/values/${SHEET_ALERTAS_DESC}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[fila]})});
  } catch(e) { console.error('No se pudo persistir el descarte de alerta en el Sheet:', e); }
}

async function restaurarAlertas() {
  _setDescartadas([]);
  _alertasDescSheetCache = new Map();
  buildAlerts();
  renderAlertsStage();
  setS('Todas las alertas descartadas han sido restauradas.', 'ok');
  try {
    await ensureToken();
    await _asegurarTabAlertasDescartadas();
    await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_ALERTAS_DESC}!A2:D10000:clear`,
      {method:'POST', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'}});
  } catch(e) { console.error('No se pudo limpiar AlertasDescartadas en el Sheet:', e); }
}

function pushAlert(severity, reg, imp, cub, esp, analysis, action, tag, days, key, cub2, solicitud, resolucion) {
  const a = { severity, reg, imp, cub, cub2: cub2||'', esp, analysis, action, tag, days, key, solicitud: solicitud||'', resolucion: resolucion||'' };
  if (_alertaEstaOculta(_alertDiscardKey(a))) return;
  _alerts.push(a);
}

function buildAlerts() {
  _alerts = [];
  if (!gsData || !gsData.length) return;

  // Deduplicate rows by registration key — only one alert per reg per rule
  const seen = {};

  // Recuentos de brotación: primera fecha estimada de muestreo y si ya hubo toma, por registro
  const _rcMinMuestreo = {}, _rcYaMuestreado = {};
  gsData.forEach(r0 => {
    try {
      if (!isActive(r0)) return;
      const k0 = regLabel(r0);
      const f0 = toSafeDate(String(r0['Fecha Estimada Muestreo'] || ''));
      if (f0 && (!_rcMinMuestreo[k0] || f0 < _rcMinMuestreo[k0])) _rcMinMuestreo[k0] = f0;
      const mu = String(r0['Muestreada?'] || '').toLowerCase();
      if (mu === 'si' || mu === 'sí' || String(r0['Fecha muestreo/Indexaje'] || '').trim() !== '') _rcYaMuestreado[k0] = true;
    } catch(e) {}
  });

  gsData.forEach(row => {
    try {
    // Registro liberado/entregado en forma parcial: sus filas de análisis
    // complementario pendiente siguen generando alertas de muestreo, CCAA,
    // envío, SPS y CORE (no las de cierre administrativo del registro).
    const _soloCompl = !isActive(row) && _complFilaPendiente(row) && !_statusIndicaCierre(row['Status']);
    if (!isActive(row) && !_soloCompl) return;
    // Skip alert generation for delivered records (grace period only — show card, no alerts)
    const entStr = String(row['Entregada'] || '').trim();
    if (entStr && toSafeDate(entStr) && !_complFilaPendiente(row)) return;

    const reg      = regLabel(row);
    const imp      = String(row['Importador'] || '').trim();
    const cub      = String(row['Cubículo'] || row['Cubiculo'] || '').trim();
    const cub2     = String(row['Cubículo2'] || row['Cubiculo2'] || '').trim();
    const esp      = String(row['Especie'] || '').trim();
    const analysis = getAnalysisLabel(row);
    const key      = reg; // unique per registration

    // Helper to add once per rule per reg
    function once(ruleKey, fn) {
      const k = key + '|' + ruleKey;
      if (!seen[k]) { seen[k] = true; fn(); }
    }

    // Clean value: treat '""', "''", whitespace-only as empty
    function clean(v) {
      const s = String(v || '').trim();
      if (s === '""' || s === "''" || s === '-' || s === '—') return '';
      return s;
    }

    // ── R1: Muestreo — 7 días antes / 1 día vencido ──
    once('muestreo|'+analysis+(_complFilaPendiente(row) ? '|C' : ''), () => {
      const fechaMuest = String(row['Fecha Estimada Muestreo'] || '').trim();
      const muestreada = _alMuestreada(row);
      if (fechaMuest && muestreada !== 'si' && muestreada !== 'sí') {
        const d = daysDiff(fechaMuest);
        if (d !== null) {
          if (d < 0 && Math.abs(d) >= 1) {
            pushAlert('vencido', reg, imp, cub, esp, analysis, 'Muestreo no realizado', 'MUESTREO', d, key, cub2);
          } else if (d >= 0 && d <= 7) {
            pushAlert('proximo', reg, imp, cub, esp, analysis, 'Muestreo estimado próximo', 'MUESTREO', d, key, cub2);
          }
        }
      }
    });

    // ── R2: CCAA — 3 días antes / 1 día vencido ──
    // Deduplicado por registro + tipo de análisis (no solo por registro): una
    // misma Res./Solicitud puede tener Virus, Hongo y Bacteria con fechas de
    // CCAA distintas — si solo se revisara la primera fila del registro, las
    // demás quedaban sin evaluar aunque estuvieran vencidas.
    once('ccaa|'+analysis+(_complFilaPendiente(row) ? '|C' : ''), () => {
      const fechaCCAA    = String(row['Fecha estimada de CCAA'] || '').trim();
      const fechaCCAArea = String(row['Fecha Real de CCAA'] || '').trim();
      const solCCAA      = String(row['Solicitud'] || '').trim();
      const resCCAA      = String(row['Res.'] || '').trim();
      if (fechaCCAA && !fechaCCAArea) {
        const d = daysDiff(fechaCCAA);
        if (d !== null) {
          if (d < 0 && Math.abs(d) >= 1) {
            pushAlert('vencido', reg, imp, cub, esp, analysis, 'CCAA vencida sin registrar', 'CCAA', d, key, cub2, solCCAA, resCCAA);
          } else if (d >= 0 && d <= 3) {
            pushAlert('proximo', reg, imp, cub, esp, analysis, 'Fecha estimada CCAA próxima', 'CCAA', d, key, cub2, solCCAA, resCCAA);
          }
        }
      }
    });

    // ── R2b: Análisis complementario pendiente (variedades sin muestrear) ──
    if (_complFilaPendiente(row)) once('compl|'+analysis, () => {
      const vars = String(row['Variedades Análisis'] || '').trim();
      pushAlert('pendiente', reg, imp, cub, esp, analysis,
        'Análisis complementario pendiente' + (vars ? ' — ' + vars : ''), 'COMPLEMENTARIO', null, key, cub2,
        String(row['Solicitud'] || '').trim(), String(row['Res.'] || '').trim());
    });

    // ── R3: Envío a laboratorio — 0 días desde TDM ──
    once('envio|'+analysis, () => {
      const tdm   = String(row['TDM'] || '').trim();
      const envio = String(row['Fecha de envío'] || '').trim();
      if (tdm && !envio) {
        pushAlert('pendiente', reg, imp, cub, esp, analysis, 'Envío a laboratorio sin registrar', 'ENVÍO LAB', null, key, cub2);
      }
    });

    // ── R4: SPS análisis — 0 días desde muestreo ──
    once('sps-analisis|'+analysis+(String(row['Muestreo Complementario']||'').trim() ? '|C' : ''), () => {
      const muestreada = _alMuestreada(row);
      const sps        = clean(row['SPS análisis']);
      if ((muestreada === 'si' || muestreada === 'sí') && !sps) {
        pushAlert('pendiente', reg, imp, cub, esp, analysis, 'SPS análisis sin número', 'SPS ANÁLISIS', null, key, cub2);
      }
    });

    // ── R5: CORE análisis — 7 días desde muestreo con SPS registrado ──
    once('core-analisis|'+analysis, () => {
      const sps     = clean(row['SPS análisis']);
      const core    = clean(row['CORE/Factura']);
      const fechaRef = String(row['Fecha muestreo/Indexaje'] || row['Fecha Estimada Muestreo'] || row['TDM'] || '').trim();
      if (spsEsNoCobro(sps)) { /* no se cobra: sin alerta de CORE */ }
      else if (sps && !core && fechaRef) {
        const d = daysDiff(safeAddDays(fechaRef, 7));
        if (d === null) return;
        if (d <= 0) {
          pushAlert('vencido', reg, imp, cub, esp, analysis, 'CORE análisis sin registrar', 'CORE', d, key, cub2);
        } else if (d <= 3) {
          pushAlert('proximo', reg, imp, cub, esp, analysis, `CORE análisis — faltan ${d} día(s)`, 'CORE', d, key, cub2);
        }
      } else if (sps && !core && !fechaRef) {
        // SPS registrado pero sin fecha de muestreo — alerta pendiente directa
        pushAlert('pendiente', reg, imp, cub, esp, analysis, 'CORE análisis sin registrar', 'CORE', null, key, cub2);
      }
    });

    if (_soloCompl) return;

    // ── R6: SPS estadía — 355 días desde Fecha Injertación ──
    once('sps-estadia', () => {
      const fechaInj = String(row['Fecha Injertación'] || '').trim();
      const spsEst   = clean(row['SPS estadía']);
      if (fechaInj && !spsEst) {
        const d = daysDiff(safeAddDays(fechaInj, 355));
        if (d !== null) {
          if (d <= 0) {
            pushAlert('vencido', reg, imp, cub, esp, analysis, 'SPS estadía sin emitir (365 días post-injertación)', 'SPS ESTADÍA', d, key, cub2);
          } else if (d <= 10) {
            pushAlert('proximo', reg, imp, cub, esp, analysis, `SPS estadía — faltan ${d} día(s)`, 'SPS ESTADÍA', d, key, cub2);
          }
        }
      }
    });

    // ── R7: CORE estadía — 5 días desde ingreso SPS estadía ──
    once('core-estadia', () => {
      const spsEst  = clean(row['SPS estadía']);
      const coreEst = clean(row['CORE/Factura3']);
      // Use Fecha Ing. Asignada as proxy date for when SPS estadía was triggered
      const fechaRef = String(row['Fecha Ing. Asignada'] || '').trim();
      if (spsEst && !coreEst) {
        const d = fechaRef ? daysDiff(safeAddDays(fechaRef, 5)) : null;
        if (d === null || d <= 0) {
          pushAlert('vencido', reg, imp, cub, esp, analysis, 'CORE estadía sin registrar', 'CORE ESTADÍA', d, key, cub2);
        } else if (d <= 3) {
          pushAlert('proximo', reg, imp, cub, esp, analysis, `CORE estadía — faltan ${d} día(s)`, 'CORE ESTADÍA', d, key, cub2);
        }
      }
    });

    // ── R8: Informe fitosanitario — 25 días desde envío a laboratorio ──
    once('informe|'+analysis, () => {
      const envio   = String(row['Fecha de envío'] || '').trim();
      const informe = String(row['Fecha Informe Fitosanitario'] || '').trim();
      if (envio && !informe) {
        const d = daysDiff(safeAddDays(envio, 25));
        if (d !== null) {
          if (d <= 0) {
            pushAlert('vencido', reg, imp, cub, esp, analysis, 'Informe fitosanitario vencido', 'INFORME', d, key, cub2);
          } else if (d <= 7) {
            pushAlert('proximo', reg, imp, cub, esp, analysis, `Informe fitosanitario — faltan ${d} día(s)`, 'INFORME', d, key, cub2);
          }
        }
      }
    });

    // ── R9: Vigencia resolución — 5 días antes de vencer ──
    // Usa _plazoVigenciaISO (misma función que autoEstadoRes()/badge de búsqueda
    // rápida): Vigencia Desde + 30 días como respaldo cuando no hay Vigencia
    // Final Hasta/Prórroga/Fec. Mod. cargada — antes esta regla solo miraba
    // 'Vigencia Final Hasta' y por eso nunca alertaba en resoluciones sin
    // prórroga. Se omite si el material ya ingresó (Fecha de Ingreso): una vez
    // recibido, el plazo de vigencia ya cumplió su propósito. Tampoco alerta
    // si lleva más de 30 días vencida — a esa altura ya no es un caso
    // accionable por esta vía (queda visible igual como badge 'Vencida/No
    // Recibida' en búsqueda rápida, solo deja de generar alerta diaria).
    once('vigencia', () => {
      const fechaIng = String(row['Fecha de Ingreso'] || '').trim();
      if (fechaIng) return;
      const vigFin = _plazoVigenciaISO(row);
      if (vigFin) {
        const d = daysDiff(vigFin);
        if (d !== null) {
          if (d < 0) {
            if (d >= -30) {
              pushAlert('vencido', reg, imp, cub, esp, analysis, 'Vigencia resolución vencida', 'VIGENCIA', d, key, cub2);
            }
          } else if (d <= 5) {
            pushAlert('proximo', reg, imp, cub, esp, analysis, `Vigencia resolución — faltan ${d} día(s)`, 'VIGENCIA', d, key, cub2);
          }
        }
      }
    });

    // ── R10: Resolución de término — 1 día desde Terminada ──
    once('res-termino', () => {
      const term    = String(row['Terminada'] || '').toLowerCase();
      const resT    = String(row['Res. Término'] || '').trim();
      if ((term === 'si' || term === 'sí') && !resT) {
        pushAlert('pendiente', reg, imp, cub, esp, analysis, 'Resolución de término pendiente', 'RES. TÉRMINO', null, key, cub2);
      }
    });

    // ── R11: Recepción material — 5 días antes de Fecha Ing. Asignada ──
    once('recepcion', () => {
      const fechaAsig = String(row['Fecha Ing. Asignada'] || '').trim();
      const recep     = String(row['Fecha Recepcion'] || '').trim();
      if (fechaAsig && !recep) {
        const d = daysDiff(fechaAsig);
        if (d !== null) {
          if (d < 0) {
            pushAlert('vencido', reg, imp, cub, esp, analysis, 'Material no recepcionado (fecha de ingreso pasó)', 'RECEPCIÓN', d, key, cub2);
          } else if (d <= 5) {
            pushAlert('proximo', reg, imp, cub, esp, analysis, `Recepción material — faltan ${d} día(s)`, 'RECEPCIÓN', d, key, cub2);
          }
        }
      }
    });

    // ── R12: Injertación — 1 día desde ingreso ECA ──
    once('injertacion', () => {
      const tipoMat   = String(row['Tipo Material'] || '').toLowerCase();
      const fechaInj  = String(row['Fecha Injertación'] || '').trim();
      const fechaIng  = String(row['Fecha de Ingreso'] || '').trim();
      const needsGraft = tipoMat.includes('yema') || tipoMat.includes('estaca') || tipoMat.includes('injert');
      if (needsGraft && !fechaInj && fechaIng) {
        const d = daysDiff(safeAddDays(fechaIng, 1));
        if (d !== null && d <= 0) {
          pushAlert('vencido', reg, imp, cub, esp, analysis, 'Fecha injertación no registrada', 'INJERTACIÓN', d, key, cub2);
        }
      }
    });

    // ── R13: Liberación programada — 355 días desde Fecha Injertación ──
    once('liberacion', () => {
      const fechaInj = String(row['Fecha Injertación'] || '').trim();
      const liberada = String(row['Liberada'] || '').toLowerCase();
      if (fechaInj && liberada !== 'si' && liberada !== 'sí') {
        const d = daysDiff(safeAddDays(fechaInj, 355));
        if (d !== null) {
          if (d <= 0) {
            pushAlert('vencido', reg, imp, cub, esp, analysis, 'Liberación programada vencida (365 días post-injertación)', 'LIBERACIÓN', d, key, cub2);
          } else if (d <= 10) {
            pushAlert('proximo', reg, imp, cub, esp, analysis, `Liberación programada — faltan ${d} día(s)`, 'LIBERACIÓN', d, key, cub2);
          }
        }
      }
    });

    // ── R14: Entrega post-liberación — 15 días desde Liberada ──
    once('entrega', () => {
      const liberada  = String(row['Liberada'] || '').toLowerCase();
      const entregada = String(row['Entregada'] || '').toLowerCase();
      const fechaRef  = String(row['Fecha Res.4'] || '').trim(); // proxy: fecha res. término
      if ((liberada === 'si' || liberada === 'sí') &&
          entregada !== 'si' && entregada !== 'sí') {
        const d = fechaRef ? daysDiff(safeAddDays(fechaRef, 15)) : null;
        if (d === null || d <= 0) {
          pushAlert('vencido', reg, imp, cub, esp, analysis, 'Entrega post-liberación pendiente', 'ENTREGA', d, key, cub2);
        } else if (d <= 5) {
          pushAlert('proximo', reg, imp, cub, esp, analysis, `Entrega post-liberación — faltan ${d} día(s)`, 'ENTREGA', d, key, cub2);
        }
      }
    });

    // ── R17: Resolución de Ingreso enviada a firma, sin firmar ──
    once('firma-res-ingreso', () => {
      const estadoRes = String(row['Estado Res.'] || '').trim();
      const nres      = String(row['Res.'] || '').trim();
      if (estadoRes === 'Enviada a Firma Res. Ingreso' && !nres) {
        pushAlert('pendiente', reg, imp, cub, esp, analysis, 'Enviada a firma — Resolución de Ingreso sin firmar', 'FIRMA RES. INGRESO', null, key, cub2);
      }
    });

    // ── R18: Resolución de Término enviada a firma, sin firmar ──
    once('firma-res-termino', () => {
      const norm3 = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
      const aFirma = norm3(row['A Firma Res. Termino'] || '');
      const resT   = String(row['Res. Término'] || '').trim();
      if (aFirma === 'enviado a firma' && !resT) {
        pushAlert('pendiente', reg, imp, cub, esp, analysis, 'Enviada a firma — Resolución de Término sin firmar', 'FIRMA RES. TÉRMINO', null, key, cub2);
      }
    });

    // ── R15: Recuento final ──
    once('recuento', () => {
      const liberada    = String(row['Liberada'] || '').toLowerCase();
      const plantasFin  = String(row['N° Plantas Finales'] || '').trim();
      if ((liberada === 'si' || liberada === 'sí') && !plantasFin) {
        pushAlert('pendiente', reg, imp, cub, esp, analysis, 'N° Plantas Finales sin registrar', 'RECUENTO', null, key, cub2);
      }
    });

    // ── R16: Cuarentena — cumplimiento 12 meses desde Fecha Injertación ──
    // Cuenta regresiva: en meses mientras faltan más de 2 meses (antes del mes 10),
    // y en días exactos desde que se cumplen 10 meses de injertada.
    once('cuarentena12m', () => {
      const fechaInj = String(row['Fecha Injertación'] || '').trim();
      const liberada = String(row['Liberada'] || '').toLowerCase();
      if (fechaInj && liberada !== 'si' && liberada !== 'sí') {
        const fechaObjetivo = safeAddMonths(fechaInj, 12);
        const d = daysDiff(fechaObjetivo);
        const mElapsed = monthsElapsed(fechaInj);
        if (d !== null && mElapsed !== null) {
          if (d < 0) {
            pushAlert('vencido', reg, imp, cub, esp, analysis,
              `Cuarentena vencida — cumplió 12 meses hace ${Math.abs(d)} día(s)`, 'CUARENTENA 12M', d, key, cub2);
          } else if (mElapsed >= 10) {
            pushAlert('proximo', reg, imp, cub, esp, analysis,
              `Cuarentena cumple 12 meses — faltan ${d} día(s)`, 'CUARENTENA 12M', d, key, cub2);
          } else {
            const mFaltan = 12 - mElapsed;
            pushAlert('pendiente', reg, imp, cub, esp, analysis,
              `Cuarentena en curso — faltan ${mFaltan} mes(es) para cumplir 12 meses`, 'CUARENTENA 12M', d, key, cub2);
            _alerts[_alerts.length - 1].monthsLeft = mFaltan;
          }
        }
      }
    });

    // ── Recuentos de brotación: R1 día 30–45 tras injertar · R2 antes del primer muestreo · aviso de reinjerto ──
    once('recuento-brot', () => {
      const finj = toSafeDate(String(row['Fecha Injertación'] || ''));
      if (!finj) return;
      const hoy0 = new Date(); hoy0.setHours(0,0,0,0);
      const dias = Math.round((hoy0 - new Date(finj.getFullYear(), finj.getMonth(), finj.getDate())) / 86400000);
      const rc1 = clean(row['Fecha Recuento 1']), rc2 = clean(row['Fecha Recuento 2']);
      const avisoRc = clean(row['Aviso Recuento']);
      const TAG = 'BROTACIÓN';
      if (!rc1) {
        if (dias > 45) pushAlert('vencido', reg, imp, cub, esp, analysis, `Brotación 1 vencida (día ${dias}; plazo 30–45)`, TAG, 45 - dias, key, cub2);
        else if (dias >= 30) pushAlert('proximo', reg, imp, cub, esp, analysis, `Brotación 1 en plazo (día ${dias}; vence el día 45)`, TAG, 45 - dias, key, cub2);
      } else if (!rc2 && !_rcYaMuestreado[key]) {
        const ref = _rcMinMuestreo[key];
        if (ref) {
          const d2 = Math.round((new Date(ref.getFullYear(), ref.getMonth(), ref.getDate()) - hoy0) / 86400000);
          if (d2 < 0) pushAlert('vencido', reg, imp, cub, esp, analysis, 'Brotación 2 sin registrar: el muestreo estimado ya pasó', TAG, d2, key, cub2);
          else if (d2 <= 15) pushAlert('proximo', reg, imp, cub, esp, analysis, `Brotación 2 antes del muestreo (faltan ${d2} día(s))`, TAG, d2, key, cub2);
        }
      }
      if (avisoRc) pushAlert('proximo', reg, imp, cub, esp, analysis, 'Posible reinjerto: ' + avisoRc, TAG, 0, key, cub2);
    });

    } catch(e) { console.warn('buildAlerts row error:', e, row); }
  }); // end gsData.forEach

  // SPS avisadas hace más de 15 días sin CORE (js/92-sps-sin-pago.js)
  try { if (typeof _spsAlertasSinPago === 'function') _spsAlertasSinPago(); } catch(e) { console.warn('SPS sin pago:', e); }

  // Update sidebar chips
  const nr = _alerts.filter(a => a.severity === 'vencido').length;
  const no = _alerts.filter(a => a.severity === 'proximo').length;
  const nb = _alerts.filter(a => a.severity === 'pendiente').length;
  const total = nr + no + nb;

  const elR = document.getElementById('al-count-r'); if(elR) elR.textContent = nr;
  const elO = document.getElementById('al-count-o'); if(elO) elO.textContent = no;
  const elB = document.getElementById('al-count-b'); if(elB) elB.textContent = nb;

  const badge = document.getElementById('sb-alerts-badge');
  if(badge) { badge.textContent = total; badge.classList.toggle('hidden', total === 0); }

  const topBadge = document.getElementById('top-alert-badge');
  if(topBadge) { topBadge.textContent = total > 99 ? '99+' : total; topBadge.classList.toggle('hidden', total === 0); }

  const lbl = document.getElementById('sb-alerts-count-label');
  if(lbl) lbl.textContent = total > 0 ? `Vigilancia (${total})` : 'Vigilancia';
}

function applyYearFilter() {
  const el = document.getElementById('al-year-filter');
  _alertYearFilter = el ? (parseInt(el.value) || 0) : 2023;
  buildAlerts();
  renderAlertsStage();
}


function filteredAlerts() {
  return _alerts; // no type filter — show all
}

// ── SIDEBAR render ──
function renderAlertsSidebar() {
  return; // sidebar now shows chips only — cards removed
  const body = document.getElementById('sb-alerts-body');
  if (!body) return;
  const venc = _alerts.filter(a => a.severity === 'vencido');
  const prox = _alerts.filter(a => a.severity === 'proximo');
  const pend = _alerts.filter(a => a.severity === 'pendiente');

  let html = '';

  function group(items, cls, lcls, linecls, emoji, label) {
    if (!items.length) return '';
    let g = `<div class="al-group">
      <div class="al-group-label ${lcls}">${emoji} ${label}
        <span class="alg-line ${linecls}"></span>
      </div>`;
    items.forEach(a => {
      const daysStr = a.days !== null ? (a.days <= 0 ? `${a.days} días` : `+${a.days} días`) : '—';
      const dcls    = cls === 'al-r' ? 'ald-r' : cls === 'al-o' ? 'ald-o' : 'ald-b';
      const tcls    = cls === 'al-r' ? 'alt-r' : cls === 'al-o' ? 'alt-o' : 'alt-b';
      const emailT  = (a.emailTerr||'').replace(/'/g,"\'");
      const bLabel  = (a.blockerLabel||a.analysis||'').replace(/'/g,"\'");
      const bPat    = (a.blockerPat||'').replace(/'/g,"\'");
      const aReg    = (a.reg||'').replace(/'/g,"\'");
      const aImp    = (a.imp||'').replace(/'/g,"\'");
      const aDiscardKey = encodeURIComponent((a.key||'') + '||' + (a.tag||'') + '||' + (a.analysis||''));
      g += `<div class="al-card ${cls}" onclick="goStageFromAlert(${jsq(a.key)})">
        <div class="al-row1">
          <span class="al-reg">${a.reg}</span>
          <span class="al-days ${dcls}">${daysStr}</span>
          <button class="al-discard-btn" title="Ocultar 7 días" onclick="event.stopPropagation();descartarAlerta(decodeURIComponent(${jsq(aDiscardKey)}),7)" style="margin-right:2px"><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg></button>
          <button class="al-discard-btn" title="Descartar permanentemente" onclick="event.stopPropagation();descartarAlerta(decodeURIComponent(${jsq(aDiscardKey)}))"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button>
        </div>
        <div class="al-analysis">${a.analysis}</div>
        <div class="al-action">${a.action}</div>
        <div class="al-meta">
          <span class="al-tag ${tcls}">${a.tag}</span>
          ${a.cub ? `<span class="al-cub">${escA(a.cub)}</span>` : ''}
          ${a.imp ? `<span class="al-sub">${escA(a.imp)}</span>` : ''}
        </div>
        <div class="al-meta" style="margin-top:2px">
          ${a.esp ? `<span class="al-esp">${escA(a.esp)}</span>` : ''}
        </div>
        ${a.tag === 'CORE BLOQ' ? `<button class="al-send-btn" onclick="event.stopPropagation();sendCoreAviso(${jsq(emailT)},${jsq(aReg)},${jsq(aImp)},${jsq(bLabel)},${jsq(bPat)})"><svg class="ic" aria-hidden="true"><use href="#i-mail"/></svg>Enviar aviso a Contraparte Territorial</button>` : ''}
      </div>`;
    });
    g += '</div>';
    return g;
  }

  html += group(venc, 'al-r', 'alg-r', 'algl-r', '<span class="sev-dot r"></span>', 'Vencidos');
  html += group(prox, 'al-o', 'alg-o', 'algl-o', '<span class="sev-dot o"></span>', 'Próximos');
  html += group(pend, 'al-b', 'alg-b', 'algl-b', '<span class="sev-dot b"></span>', 'Pendientes');

  if (!html) html = '<div class="al-empty">Sin alertas activas ✓</div>';
  body.innerHTML = html;
}

// ── MAIN STAGE render ──
