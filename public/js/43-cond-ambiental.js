// ══════════════════════════════════════════════════════════════════════════
// CAMBIO DE CONDICIONES AMBIENTALES — bloque aditivo e independiente.
// No reutiliza #modal/#m-t/#m-b/#m-ok ni modifica showPanelTab, HIST_COLS,
// renderHist ni ninguna función existente. Lee gsData (ya cargado en memoria)
// y escribe/lee solo la columna 'Cond Ambiental Solicitada' de Detalle, que
// Code.gs actualiza server-side al confirmar el envío.
// ══════════════════════════════════════════════════════════════════════════

// Códigos de Análisis elegibles y su condición ambiental correspondiente.
// V=Virologico, H=Micologico(Hongo), B=Bacteriologico → condición editable.
// F=Fitoplasma, E=Entomologico, N=Nematologico → siempre "Normal", fija.
// NOTA: la columna 'Análisis' en Detalle guarda el LABEL completo (ej.
// "Virologico"), no la letra — se normaliza por palabra clave, mismo criterio
// usado en el resto del sistema (virus/virol→V, hong/micol/fungo→H, bacter→B,
// fitop/micopl→F, entom→E, nemat→N).
const COND_AMBIENTAL_EDITABLES = ['Virus','Hongo','Bacteria'];
function _condCondicionRequerida(codigoLabel) {
  const t = String(codigoLabel||'').toLowerCase();
  if (!t) return null;
  if (t.indexOf('virus')>=0 || t.indexOf('virol')>=0 || t.indexOf('indexaje')>=0) return 'Virus';
  if (t.indexOf('hong')>=0 || t.indexOf('micol')>=0 || t.indexOf('fungo')>=0) return 'Hongo';
  if (t.indexOf('bacter')>=0) return 'Bacteria';
  if (t.indexOf('fitop')>=0 || t.indexOf('micopl')>=0) return 'Normal';
  if (t.indexOf('entom')>=0) return 'Normal';
  if (t.indexOf('nemat')>=0) return 'Normal';
  return null;
}
// Nombre real del tipo de análisis (para mostrar en pantalla) — distinto de
// la condición ambiental requerida: Entomológico/Fitoplasma/Nematológico
// todos requieren condición "Normal", pero son análisis distintos y no deben
// mostrarse todos como "Normal" en una columna de tipo de análisis.
function _condAnalisisCanonico(codigoLabel) {
  const t = String(codigoLabel||'').toLowerCase();
  if (t.indexOf('virus')>=0 || t.indexOf('virol')>=0 || t.indexOf('indexaje')>=0) return 'Virológico';
  if (t.indexOf('hong')>=0 || t.indexOf('micol')>=0 || t.indexOf('fungo')>=0) return 'Micológico';
  if (t.indexOf('bacter')>=0) return 'Bacteriológico';
  if (t.indexOf('fitop')>=0 || t.indexOf('micopl')>=0) return 'Fitoplasma';
  if (t.indexOf('entom')>=0) return 'Entomológico';
  if (t.indexOf('nemat')>=0) return 'Nematológico';
  return codigoLabel || '—';
}
let _condItems = []; // {filas:[], solicitud, resolucion, anioRes, cubiculo, especies:[], condicionActual, condicionRequerida, fija, yaCumplida}

function _condCodigoAnalisis(r) {
  return String(r['Análisis']||r['Analisis']||'').trim();
}

// Devuelve {label, fecha} ya guardados en 'Cond Ambiental Solicitada', o null.
// Condición ambiental en que se encuentra HOY el material de una cuarentena:
// la del último cambio efectuado (fila con 'Fecha Real de CCAA' más reciente,
// de cualquier análisis de esa Res./Solicitud). Si nunca se ha cambiado, está
// en condición Normal. Antes se mostraba solo la solicitud guardada del mismo
// análisis, que además se borra al confirmarse el cambio → salía "—".
function _condActualRegistro(res, nsol) {
  let mejor = null;
  (gsData || []).forEach(r => {
    const rRes = String(r['Res.'] || '').trim(), rSol = String(r['Solicitud'] || '').trim();
    if (res ? rRes !== res : (rRes || rSol !== nsol)) return;
    const iso = fmtD(r['Fecha Real de CCAA'] || '');
    if (!iso) return;
    const cond = _condCondicionRequerida(_condCodigoAnalisis(r));
    if (!cond) return;
    if (!mejor || iso > mejor.iso) mejor = { iso, cond };
  });
  return mejor ? (mejor.cond + ' (desde ' + fmtDisplay(mejor.iso) + ')') : 'Normal';
}

// 'Bacteria (desde 12-10-2026)' → 'Bacteria'. _condActualRegistro agrega el
// sufijo para mostrarlo en pantalla; toda comparación contra una condición
// canónica (Virus/Hongo/Bacteria/Normal) debe hacerse sin él.
function _condSoloCondicion(label) {
  return String(label||'').replace(/\s*\(desde[^)]*\)\s*$/i, '').trim();
}

// 'DD-MM-YYYY' o 'DD-MM-YYYY HH:MM' (formato en que se guarda la fecha de la
// solicitud dentro de 'Cond Ambiental Solicitada') → 'YYYY-MM-DD', para poder
// ordenar cronológicamente. Devuelve '' si no se reconoce el formato.
function _condIsoDeFecha(s) {
  const str = String(s||'').trim();
  if (!str) return '';
  const dmy = str.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/);
  if (dmy) return dmy[3] + '-' + ('0'+dmy[2]).slice(-2) + '-' + ('0'+dmy[1]).slice(-2);
  const iso = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return iso ? iso[0] : '';
}

function _condActualGuardada(r) {
  const raw = String(r['Cond Ambiental Solicitada']||'').trim();
  if (!raw) return null;
  const partes = raw.split('|').map(s=>s.trim());
  const fecha = partes[1]||'';
  return { label: partes[0]||'', fecha, iso: _condIsoDeFecha(fecha) };
}

// Filas que pertenecen a UNA sola cuarentena física. El mismo N° de Solicitud
// puede repetirse en varias Resoluciones distintas, así que si hay resolución
// se filtra por ella (la cargada en la ficha, o la de las propias filas) y
// solo en su ausencia se usan las filas sin Res.
function _condFilasDelRegistro(rows) {
  const arr = (rows||[]).filter(Boolean);
  if (!arr.length) return [];
  const resForm = String((document.getElementById('f2-nres')||{}).value||'').trim();
  if (resForm) {
    const f = arr.filter(r => String(r['Res.']||'').trim() === resForm);
    if (f.length) return f;
  }
  const conRes = arr.find(r => String(r['Res.']||'').trim());
  if (conRes) {
    const res = String(conRes['Res.']).trim();
    return arr.filter(r => String(r['Res.']||'').trim() === res);
  }
  return arr.filter(r => !String(r['Res.']||'').trim());
}

// Badge de condiciones ambientales de la ficha (Etapa IV): muestra en qué
// condición está hoy el material y, si hay un cambio solicitado todavía sin
// efectuar, el tránsito pendiente — «Virus → Bacteria · Pendiente».
// Antes tomaba la ÚLTIMA fila del arreglo en vez de la solicitud más reciente
// por fecha, y como 'Cond Ambiental Solicitada' solo se escribe en las filas
// del análisis solicitado, las filas de otro análisis conservaban su valor
// antiguo y el badge mostraba una condición que ya no correspondía (Res. 1054:
// decía «Virus» habiéndose solicitado el cambio a Bacteria).
function _actualizarBadgeCondicionesFicha(rows) {
  const el = document.getElementById('cond-badge-ficha');
  if (!el) return;
  const ocultar = () => { el.style.display = 'none'; el.textContent = ''; el.removeAttribute('title'); };
  const filas = _condFilasDelRegistro(rows);
  if (!filas.length) { ocultar(); return; }

  // Solicitud más reciente por fecha guardada, no por posición en el arreglo.
  let sol = null;
  filas.forEach(r => {
    const g = _condActualGuardada(r);
    if (!g || !g.label) return;
    if (!sol || (g.iso||'') >= (sol.iso||'')) sol = g;
  });

  const res  = String(filas[0]['Res.']||'').trim();
  const nsol = String(filas[0]['Solicitud']||'').trim();
  const vigenteLabel = _condActualRegistro(res, nsol);
  const vigente = _condSoloCondicion(vigenteLabel);

  // Pendiente = hay solicitud guardada y el material todavía no está en esa
  // condición (la fecha real del cambio aún no se registra en Detalle).
  const pendiente = !!(sol && sol.label && sol.label !== vigente);
  if (!pendiente && vigente === 'Normal') { ocultar(); return; }

  const c = pendiente ? ['#FAEEDA','#854F0B'] : ['#F1EFE8','#444441'];
  el.textContent = pendiente ? (vigente + ' → ' + sol.label + ' · Pendiente') : vigenteLabel;
  el.title = pendiente
    ? ('Cambio solicitado el ' + (sol.fecha || '—') + '. Falta registrar la fecha real del cambio.')
    : 'Condición ambiental vigente del material.';
  el.className = 'badge';
  el.style.cssText = 'display:inline-flex;align-items:center;font-size:12px;padding:2px 8px;' +
    'border-radius:6px;border:none;background:' + c[0] + ';color:' + c[1];
}

// filtroSolicitud: opcional —
// - string: una Solicitud completa, TODAS sus condiciones (caso individual
//   desde la ficha de Etapa IV).
// - array de "NNNN" (solo N° Solicitud): esas Solicitudes completas.
// - array de "NNNN|Condicion" (p.ej. "253|Virus"): Solicitud + condición
//   específica solamente — caso alertas CCAA marcadas una por una, para no
//   traer Hongo/Bacteria de la misma cuarentena si no se marcaron.
// - vacío/omitido: todas las cuarentenas elegibles (masivo desde panel general).
// Año mínimo para el módulo de Cambio de Condiciones Ambientales — excluye
// cuarentenas antiguas ya cerradas en la práctica aunque el Sheet no las
// tenga marcadas formalmente como terminadas/entregadas (dato histórico
// incompleto). Aplica a los 3 puntos de entrada: masivo, individual y alertas CCAA.
const COND_AMBIENTAL_ANIO_MINIMO = 2023;

// Año de referencia del registro: Año de Ingreso si existe y es válido,
// si no se intenta extraer de Fecha de Ingreso / Fecha Solicitud / Fecha Res.
function _condAnioRegistro(r) {
  const directo = parseInt(String(r['Año de Ingreso'] || r['Año'] || '').trim(), 10);
  if (directo > 2000) return directo;
  const fechas = [r['Fecha de Ingreso'], r['Fecha Ing. Asignada'], r['Fecha Solicitud'], r['Fecha Res.']];
  for (let i = 0; i < fechas.length; i++) {
    const iso = fmtD(fechas[i] || '');
    if (iso) { const y = parseInt(iso.substring(0,4), 10); if (y > 2000) return y; }
  }
  return 0;
}

// true si el campo tiene un valor que indica que SÍ ocurrió (fecha, 'SI', '1'),
// false si está vacío o es explícitamente 'NO' (convención del Sheet para
// campos booleanos: 'NO' = todavía no, no significa "sin dato").
function _condCampoActivo(v) {
  const s = String(v||'').trim();
  if (!s) return false;
  const norm = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  return norm !== 'no';
}

// Valores de la columna 'Status' que indican que la cuarentena ya no está
// activa en la práctica: cerrada normalmente (Entregada/Terminada) o con
// desenlace negativo (vencida sin recibir, destruida, anulada, perdida, etc).
const STATUS_CIERRE = [
  'a destruir', 'destruida', 'no prospero', 'perdida',
  'no recibida', 'anulada', 'entregada', 'terminada'
];
function _statusIndicaCierre(status) {
  const norm = String(status||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  return STATUS_CIERRE.includes(norm);
}

// true si la cuarentena ya está cerrada en la práctica (entregada, liberada,
// terminada, o Status indica un desenlace de cierre/negativo — destruida,
// anulada, perdida, no recibida, etc.), aunque otros campos no lo reflejen.
function _condRegistroCerrado(r) {
  if (_condCampoActivo(r['Entregada'])) return true;
  if (_condCampoActivo(r['Liberada'])) return true;
  if (_condCampoActivo(r['Terminada'])) return true;
  const estado3 = String(r['Estado']||'').trim();
  // Status «No Recibida» que quedó arrastrado de un Estado anterior: si la
  // Etapa III ya dice que el material llegó (o hay Fecha de Ingreso), manda
  // la Etapa III y la cuarentena sigue activa (caso Res. 6119/2026).
  const stNorm = String(r['Status']||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const llego = /^(recibida|injertada|plantada|muestreada|sin muestrear|indexada)$/i.test(estado3) || !!String(r['Fecha de Ingreso']||'').trim();
  if (_statusIndicaCierre(r['Status']) && !(stNorm === 'no recibida' && llego)) return true;
  // Material nunca llegó a ECA (Etapa III, campo 'Estado') — no hay nada
  // físico que requiera cambio de condiciones ambientales ni toma de muestra.
  if (estado3 === 'No Recibida' || estado3 === 'No Recibida/Destruida en Punto de Ingreso') return true;
  return false;
}

// true si la cuarentena está marcada como 'Filtro' (columna 'Tipo Cuarentena')
// — cuarentenas de filtro se manejan aparte, no entran al módulo de Cambio
// de Condiciones Ambientales. Vacío o cualquier otro valor = Absoluta (normal).
function _condEsFiltro(r) {
  const t = String(r['Tipo Cuarentena']||'').trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  return t === 'filtro';
}

function abrirModalCondiciones(filtroSolicitud) {
  try {
    const filtroArr = Array.isArray(filtroSolicitud)
      ? filtroSolicitud.map(s => String(s).trim()).filter(Boolean)
      : (String(filtroSolicitud||'').trim() ? [String(filtroSolicitud).trim()] : null);
    const grupos = {};
    (gsData||[]).forEach((r, idx) => {
      const codigo = _condCodigoAnalisis(r);
      const requerida = _condCondicionRequerida(codigo);
      if (!requerida) return; // código no elegible (sin análisis, u otro)
      const nsol = String(r['Solicitud']||'').trim();
      if (!nsol) return;
      if (_condEsFiltro(r)) return; // cuarentena de filtro — se maneja aparte
      const anio = _condAnioRegistro(r);
      if (anio && anio < COND_AMBIENTAL_ANIO_MINIMO) return; // cuarentena demasiado antigua
      // Un complementario pendiente mantiene activa la cuarentena aunque esté terminada.
      const esCompl = !!String(r['Muestreo Complementario']||'').trim();
      const complPend = esCompl && typeof _complFilaPendiente === 'function' && _complFilaPendiente(r);
      if (_condRegistroCerrado(r) && !complPend) return; // ya entregada/liberada/terminada
      const muestreada = !!(String(r['Fecha muestreo/Indexaje']||'').trim() || String(r['Fecha de envío']||'').trim());
      if (esCompl && (!complPend || muestreada)) return; // complementario ya tomado o analizado
      // Agrupar por Resolución (no por Solicitud): el mismo N° de Solicitud
      // puede repetirse en varias Resoluciones distintas (cuarentenas físicas
      // distintas) — agrupar solo por Solicitud las mezclaba en un mismo envío.
      const resRow = String(r['Res.']||'').trim();
      const idReg = resRow || ('sol:' + nsol);
      const keyBase = idReg + '|' + requerida;
      // El complementario va en su propia fila (otro muestreo, otras fechas).
      const key = keyBase + (esCompl ? '|C' : '');
      if (filtroArr) {
        const matchSolicitudCompleta = filtroArr.indexOf(nsol) !== -1;
        const matchCompuesto = filtroArr.indexOf(keyBase) !== -1 || filtroArr.indexOf(key) !== -1;
        if (!matchSolicitudCompleta && !matchCompuesto) return;
      }
      const guardada = _condActualGuardada(r);
      const actualLabel = _condActualRegistro(String(r['Res.']||'').trim(), String(r['Solicitud']||'').trim());
      const especie = String(r['Especie']||'').trim();
      if (!grupos[key]) {
        grupos[key] = {
          filas: [],
          solicitud: nsol,
          resolucion: resRow,
          anioRes: fmtD(r['Fecha Res.']||'').substring(0,4),
          cubiculo: String(r['Cubículo']||r['Cubiculo']||'').trim(),
          especies: [],
          condicionActual: actualLabel,
          condicionRequerida: requerida,
          fija: !COND_AMBIENTAL_EDITABLES.includes(requerida),
          yaCumplida: true,
          keyBase, compl: esCompl, varAn: [], todasMuestreadas: true
        };
      }
      const g = grupos[key];
      if (!muestreada) g.todasMuestreadas = false;
      if (esCompl) String(r['Variedades Análisis']||'').split(',').map(x => x.trim()).filter(Boolean)
        .forEach(x => { if (g.varAn.indexOf(x) === -1) g.varAn.push(x); });
      g.filas.push(idx + 2); // gsData[idx] = fila (idx+2) del Sheet
      if (especie && g.especies.indexOf(especie) === -1) g.especies.push(especie);
      // Comparar sin el sufijo ' (desde DD-MM-YYYY)' que agrega
      // _condActualRegistro: con el sufijo la igualdad nunca se cumplía y una
      // cuarentena ya puesta en la condición requerida se seguía ofreciendo.
      if (_condSoloCondicion(actualLabel) !== requerida) g.yaCumplida = false; // basta 1 fila desactualizada
    });
    // Si hay un complementario pendiente, el muestreo principal ya tomado de esa
    // misma Res. y condición no se ofrece: lo que corresponde es el complementario.
    const conCompl = new Set(Object.values(grupos).filter(g => g.compl).map(g => g.keyBase));
    _condItems = Object.values(grupos).filter(g => g.compl || !(conCompl.has(g.keyBase) && g.todasMuestreadas));
    _condItems.sort((a, b) => (a.keyBase === b.keyBase ? (a.compl ? 1 : 0) - (b.compl ? 1 : 0) : 0));
    _renderCondTabla();
    const modalEl = $('modal-cond');
    if (!modalEl) { setS('No se encontró el cuadro de Cambio de Condiciones en la página. Recarga y vuelve a intentar.', 'err'); return; }
    modalEl.classList.add('open');
  } catch (err) {
    console.error('abrirModalCondiciones error:', err);
    setS('Error al preparar el cambio de condiciones: ' + (err && err.message ? err.message : err), 'err');
  }
}

function cerrarModalCondiciones() { $('modal-cond').classList.remove('open'); }

// Entrada desde el stage de Alertas. Si hay tarjetas CCAA marcadas con su
// checkbox, usa solo esas (Resolución + condición específica marcada — no
// Solicitud, porque el mismo N° de Solicitud puede repetirse en más de una
// Resolución/cuarentena física distinta, y agrupar solo por Solicitud las
// mezclaría). Si no se marcó ninguna, usa todas las cuarentenas con alerta
// CCAA activa hoy.
function enviarCorreoCCAAAlertas() {
  try {
    const marcados = Array.from(document.querySelectorAll('.al-ccaa-chk:checked'));
    let claves;
    if (marcados.length) {
      claves = marcados
        .map(cb => {
          const idReg = cb.dataset.res || (cb.dataset.sol ? ('sol:' + cb.dataset.sol) : '');
          return (idReg && cb.dataset.cond) ? (idReg + '|' + cb.dataset.cond) : null;
        })
        .filter(Boolean);
    } else {
      setS('Marque las filas de cambio de condiciones (CCAA) que quiere incluir en el correo.', 'warn');
      return;
    }
    if (!claves.length) {
      setS('No se pudo determinar la condición requerida para las alertas seleccionadas.', 'warn');
      return;
    }
    abrirModalCondiciones(Array.from(new Set(claves)));
  } catch (err) {
    console.error('enviarCorreoCCAAAlertas error:', err);
    setS('Error al abrir el cambio de condiciones: ' + (err && err.message ? err.message : err), 'err');
  }
}

function _renderCondTabla() {
  const tb = $('cond-tbody');
  if (!tb) return;
  if (!_condItems.length) {
    tb.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:16px;color:var(--g400)">No hay registros con análisis Virológico, Micológico, Bacteriológico, Fitoplasma, Entomológico o Nematológico.</td></tr>';
    $('cond-count').textContent = '';
    return;
  }
  tb.innerHTML = _condItems.map((it, i) => {
    const disp = it.resolucion
      ? ('Res. ' + it.resolucion + (it.anioRes ? ('/' + it.anioRes) : ''))
      : ('Sol. ' + it.solicitud + ' (sin resolución)');
    const opciones = COND_AMBIENTAL_EDITABLES.map(c =>
      `<option value="${escA(c)}"${c===it.condicionRequerida?' selected':''}>${c}</option>`).join('');
    const selectorCond = it.fija
      ? `<span style="font-weight:600">Normal</span>`
      : `<select id="cond-req-${i}" style="font-size:12px;padding:2px 4px" ${it.yaCumplida?'disabled':''}>${opciones}</select>`;
    const tdChkClick = it.yaCumplida
      ? ` style="padding:5px 8px;text-align:center"`
      : ` onclick="const c=this.querySelector('input.cond-chk'); if(c) c.checked=!c.checked;" style="padding:5px 8px;text-align:center;cursor:pointer"`;
    return `<tr style="${it.yaCumplida?'opacity:.5':''}">
      <td${tdChkClick}><input type="checkbox" class="cond-chk" data-i="${i}" ${it.yaCumplida?'disabled':''} onclick="event.stopPropagation()"></td>
      <td style="padding:5px 8px;font-family:var(--mono)">${disp}</td>
      <td style="padding:5px 8px;text-align:center">${escA(it.cubiculo)||'—'}</td>
      <td style="padding:5px 8px"><i>${it.especies.join(', ')||'—'}</i>${it.compl ? `<div style="font-size:11.5px;color:#7a5200;margin-top:2px">Complementario${it.varAn.length ? ': ' + it.varAn.join(', ') : ''}</div>` : ''}</td>
      <td style="padding:5px 8px">${it.condicionActual}${it.yaCumplida?' <span class="badge badge-gd" style="font-size:11px">Ya en esta condición</span>':''}</td>
      <td style="padding:5px 8px">${selectorCond}</td>
    </tr>`;
  }).join('');
  const elegibles = _condItems.filter(it=>!it.yaCumplida).length;
  $('cond-count').textContent = `${elegibles} elegible(s) de ${_condItems.length} cuarentena(s) con análisis.`;
}

function _condToggleAll(checked) {
  document.querySelectorAll('.cond-chk').forEach(cb => { if (!cb.disabled) cb.checked = checked; });
}

let _condItemsParaEnvio = [];

// Construye la tabla HTML del correo — una FILA por cuarentena (no por
// plaga/análisis), así nunca se parte en dos líneas visuales como pasaba
// con el texto plano largo. Se usa tanto en la vista previa como, si el
// backend la recibe, para el envío real (mismo contenido exacto).
function _construirHTMLCambioCondiciones(items) {
  const filas = items.map(it => {
    const disp = it.resolucion
      ? ('Res. ' + it.resolucion + (it.anioRes ? ('/' + it.anioRes) : ''))
      : ('Sol. ' + it.solicitud + ' (sin resolución)');
    return `<tr>
      <td style="padding:5px 8px;border:1px solid #ccc;font-family:monospace;white-space:nowrap">${disp}</td>
      <td style="padding:5px 8px;border:1px solid #ccc;text-align:center;white-space:nowrap">${escA(it.cubiculo)||'—'}</td>
      <td style="padding:5px 8px;border:1px solid #ccc;font-style:italic">${it.especies||'—'}</td>
      <td style="padding:5px 8px;border:1px solid #ccc;text-align:center;white-space:nowrap">${it.condicionActual||'—'}</td>
      <td style="padding:5px 8px;border:1px solid #ccc;text-align:center;white-space:nowrap;font-weight:bold;color:#0F172A">${it.condicionRequerida}</td>
    </tr>`;
  }).join('');
  return `<table style="border-collapse:collapse;width:100%;font-size:12px">
    <thead><tr style="background:#005691;color:#fff">
      <th style="padding:6px 8px;text-align:left">Resolución/Solicitud</th>
      <th style="padding:6px 8px">Cubículo</th>
      <th style="padding:6px 8px;text-align:left">Especie(s)</th>
      <th style="padding:6px 8px">Condición actual</th>
      <th style="padding:6px 8px">Cambiar a</th>
    </tr></thead>
    <tbody>${filas}</tbody>
  </table>`;
}

// Reemplaza el envío directo: junta los ítems marcados, arma el borrador
// del correo (destinatario/asunto/tabla editables) y lo muestra en una
// ventana de confirmación — nada se envía hasta que el usuario haga clic
// en "Enviar correo" ahí dentro.
function previsualizarCambioCondiciones() {
  const marcados = Array.from(document.querySelectorAll('.cond-chk:checked'));
  if (!marcados.length) { setS('Seleccione al menos una cuarentena.', 'warn'); return; }

  const items = marcados.map(cb => {
    const i = Number(cb.dataset.i);
    const it = _condItems[i];
    const sel = document.getElementById('cond-req-' + i);
    const condicionRequerida = it.fija ? 'Normal' : (sel ? sel.value : it.condicionRequerida);
    return {
      filas: it.filas,
      solicitud: it.solicitud,
      resolucion: it.resolucion,
      anioRes: it.anioRes,
      cubiculo: it.cubiculo,
      especies: it.especies.join(', ') + (it.compl ? ' — complementario' + (it.varAn.length ? ': ' + it.varAn.join(', ') : '') : ''),
      condicionActual: it.condicionActual,
      condicionRequerida: condicionRequerida
    };
  });
  _condItemsParaEnvio = items;

  const htmlTabla = _construirHTMLCambioCondiciones(items);
  cerrarModalCondiciones();

  const _cm = (typeof cmailGet==='function') ? cmailGet('cond_ambiental') : { para:'eduardo.ferrada@sag.gob.cl', cc:'eduardo.chavez@sag.gob.cl' };
  const previewHtml = `<div style="font-family:var(--serif);font-size:16px;color:var(--gd);margin-bottom:4px">Solicitud de Cambio de Condiciones Ambientales</div>
    <div style="font-size:12px;color:var(--g400);margin-bottom:14px">${items.length} cuarentena(s) seleccionada(s)</div>
    <div class="ff" style="margin-bottom:10px"><label class="lbl">Para</label>
      <input id="cond-mail-to" value="${escA(_cm.para)}" style="width:100%"></div>
    <div class="ff" style="margin-bottom:10px"><label class="lbl">CC</label>
      <input id="cond-mail-cc" value="${escA(_cm.cc)}" style="width:100%" readonly></div>
    <div class="ff" style="margin-bottom:14px"><label class="lbl">Asunto</label>
      <input id="cond-mail-subject" value="Solicitud de cambio de condiciones ambientales — ${items.length} cuarentena(s)" style="width:100%"></div>
    <div style="border:1px solid var(--g200);border-radius:var(--rs);padding:2px;max-height:300px;overflow:auto;margin-bottom:14px">${htmlTabla}</div>
    <div id="cond-mail-status" style="font-size:12px;margin-bottom:8px"></div>
    <div style="text-align:right;display:flex;gap:8px;justify-content:flex-end">
      <button class="btn btn-gh btn-sm" onclick="cerrarModal()">Cancelar</button>
      <button class="btn btn-nv btn-sm" id="cond-mail-send-btn" onclick="_confirmarEnvioCondiciones()">Enviar correo</button>
    </div>`;
  abrirModal(previewHtml);
}

// Envío real, disparado solo desde el botón "Enviar correo" de la vista previa.
async function _confirmarEnvioCondiciones() {
  const items = _condItemsParaEnvio;
  const to = ($('cond-mail-to')?.value||'').trim();
  const subject = ($('cond-mail-subject')?.value||'').trim();
  const statusEl = $('cond-mail-status');
  if (!to) { if(statusEl) statusEl.innerHTML='<span style="color:var(--err,#c0392b)">Ingrese un destinatario.</span>'; return; }
  const btn = $('cond-mail-send-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Enviando...'; }
  try {
    const htmlBody = _construirHTMLCambioCondiciones(items);
    // Se envía por el proyecto Apps Script "ECA Plan de muestreo" (mismo que el
    // plan de muestreo): el Code.gs del portal no tiene esta acción.
    const resp = await fetch(PLAN_MUESTREO_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ action: 'solicitarCambioCondiciones', adminToken: _ADMIN_TOKEN, items, correoTo: to, correoCc: (($('cond-mail-cc')||{}).value||'').trim(), asunto: subject, htmlBody })
    });
    const data = await resp.json();
    if (data.ok) {
      // Refleja en memoria (gsData) todas las filas del grupo, para que los
      // badges se actualicen sin recargar todo el panel.
      const hoy = (typeof _nowStrSAG === 'function' ? _nowStrSAG() : new Date().toLocaleDateString('es-CL'));
      items.forEach(it => {
        (it.filas||[]).forEach(filaSheet => {
          const idxGs = filaSheet - 2;
          if (gsData[idxGs]) gsData[idxGs]['Cond Ambiental Solicitada'] = it.condicionRequerida + ' | ' + hoy;
        });
      });
      const nsolActual = (document.getElementById('f1-nsol')?.value||'').trim();
      if (nsolActual && items.some(it => it.solicitud === nsolActual)) {
        const rowsActuales = gsData.filter(r => String(r['Solicitud']||'').trim() === nsolActual);
        _actualizarBadgeCondicionesFicha(rowsActuales);
      }
      await _registrarBitacoraCambiosCond(items, to);
      if (nsolActual && items.some(it => it.solicitud === nsolActual) && typeof cargarBitacoraCondiciones === 'function') {
        cargarBitacoraCondiciones(nsolActual);
      }
      if (statusEl) statusEl.innerHTML = '<span style="color:var(--ok,#1a7a3c)">Correo enviado.</span>';
      setS(`Solicitud de cambio de condiciones enviada (${items.length} cuarentena(s)).`, 'ok');
      setTimeout(cerrarModal, 900);
    } else {
      if (statusEl) statusEl.innerHTML = '<span style="color:var(--err,#c0392b)">'+(data.error||'Error al enviar.')+'</span>';
      if (btn) { btn.disabled = false; btn.textContent = 'Enviar correo'; }
    }
  } catch (err) {
    console.error('Error enviando cambio de condiciones:', err);
    if (statusEl) statusEl.innerHTML = '<span style="color:var(--err,#c0392b)">Error de conexión: '+err.message+'</span>';
    if (btn) { btn.disabled = false; btn.textContent = 'Enviar correo'; }
  }
}

// ── AGREGAR NUEVO REGISTRO A SHEETS ──
const NUEVO_FORMS = {
  importador: {
    sheet: 'Importadores',
    title: 'Nuevo Importador',
    fields: [
      {id:'n-imp-nombre', label:'Nombre', req:true, span:2},
      {id:'n-imp-rut',    label:'RUT'},
      {id:'n-imp-tel',    label:'Telefono'},
      {id:'n-imp-email',  label:'Email', type:'email'},
      {id:'n-imp-dir',    label:'Direccion', span:2},
      {id:'n-imp-comuna', label:'Comuna'},
      {id:'n-imp-ciudad', label:'Ciudad'},
      {id:'n-imp-region', label:'Región', span:2},
      {id:'n-imp-cp1',    label:'Contraparte Importacion', span:2},
      {id:'n-imp-cp1tel', label:'Tel Contraparte Imp.'},
      {id:'n-imp-cp1em',  label:'Email Contraparte Imp.', type:'email'},
      {id:'n-imp-cp2',    label:'Contraparte Cuarentena', span:2},
      {id:'n-imp-cp2tel', label:'Tel Contraparte Cuar.'},
      {id:'n-imp-cp2em',  label:'Email Contraparte Cuar.', type:'email'},
    ],
    buildRow: () => [
      v('n-imp-nombre'),v('n-imp-rut'),v('n-imp-tel'),v('n-imp-email'),
      v('n-imp-dir'),v('n-imp-comuna'),v('n-imp-ciudad'),v('n-imp-region'),
      v('n-imp-cp1'),v('n-imp-cp1tel'),v('n-imp-cp1em'),
      v('n-imp-cp2'),v('n-imp-cp2tel'),v('n-imp-cp2em'),
    ],
    afterSave: () => { _refLoaded = false; Promise.resolve(loadRefData()).then(()=>{ selEl('f1-imp', v('n-imp-nombre')); onImp(); }).catch(()=>{}); }
  },
  proveedor: {
    sheet: 'Proveedores',
    title: 'Nuevo Proveedor',
    fields: [
      {id:'n-prov-nombre', label:'Nombre', req:true, span:2},
      {id:'n-prov-ciudad', label:'Ciudad'},
      {id:'n-prov-pais',   label:'Pais'},
    ],
    buildRow: () => [v('n-prov-nombre'), v('n-prov-ciudad'), v('n-prov-pais')],
    afterSave: () => { loadRefData(); const e=$('f1-prov'); if(e) e.value=v('n-prov-nombre'); }
  },
  portainjerto: {
    sheet: 'Portainjertos',
    title: 'Nuevo Portainjerto',
    fields: [{id:'n-pi-nombre', label:'Nombre', req:true, span:2}],
    buildRow: () => [v('n-pi-nombre')],
    afterSave: () => { loadRefData(); }
  },
};

function agregarNuevo(type) {
  const cfg = NUEVO_FORMS[type]; if(!cfg) return;
  // Build modal content
  const fieldsHtml = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px">` +
    cfg.fields.map(f => `
      <div class="ff" style="grid-column:span ${f.span||1}">
        <label class="lbl">${f.label}${f.req?' <span class="req">*</span>':''}</label>
        <input id="${f.id}" type="${f.type||'text'}" placeholder="${f.label}...">
      </div>`).join('') + `</div>`;
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay open';
  overlay.id = 'nuevo-modal';
  overlay.innerHTML = `<div class="modal" style="max-width:520px">
    <div class="modal-title">${cfg.title}</div>
    ${fieldsHtml}
    <div id="nuevo-modal-err" style="display:none;color:var(--err);font-size:12px;margin-bottom:8px"></div>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button class="btn btn-gh btn-sm" onclick="document.getElementById('nuevo-modal').remove()">Cancelar</button>
      <button class="btn btn-nv btn-sm" onclick="guardarNuevo(${jsq(type)})">Guardar</button>
    </div>
  </div>`;
  overlay.addEventListener('click', e=>{ if(e.target===overlay) overlay.remove(); });
  document.body.appendChild(overlay);
  // Focus first field
  setTimeout(()=>document.getElementById(cfg.fields[0].id)?.focus(), 100);
}

async function guardarNuevo(type) {
  const cfg = NUEVO_FORMS[type]; if(!cfg) return;
  const errEl = document.getElementById('nuevo-modal-err');
  // Validate required
  const req = cfg.fields.filter(f=>f.req);
  for(const f of req) {
    if(!v(f.id)) {
      if(errEl) { errEl.textContent=`El campo "${f.label}" es obligatorio.`; errEl.style.display='block'; }
      return;
    }
  }
  // Validar duplicados para proveedor
  if(type === 'proveedor') {
    const nombreNuevo = v('n-prov-nombre')||'';
    const yaExiste = refProveedores.some(r => normProvNombre(r['Nombre']) === normProvNombre(nombreNuevo));
    if(yaExiste) {
      if(errEl) { errEl.textContent='Este proveedor ya existe en el listado.'; errEl.style.display='block'; }
      return;
    }
  }
  try {
    await ensureToken();
    const row = cfg.buildRow();
    const resp = await fetch(
      `${BASE_URL}/${GS.sheetId}/values/${cfg.sheet}!A:Z:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      { method:'POST',
        headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
        body: JSON.stringify({values:[row]}) });
    if(!resp.ok) throw new Error(`Error ${resp.status}`);
    document.getElementById('nuevo-modal')?.remove();
    setS(`${cfg.title} guardado correctamente.`,'ok');
    if(cfg.afterSave) cfg.afterSave();
  } catch(e) {
    if(errEl) { errEl.textContent='Error guardando: '+e.message; errEl.style.display='block'; }
  }
}

// ── JSON PASTE ──
function mostrarPegarJSON(stage) {
  _jsonPasteStage=stage;
  const area=$('json-paste-area'), err=$('json-paste-error');
  if(area) area.value=''; if(err){ err.style.display='none'; err.textContent=''; }
  document.querySelectorAll('.modal-overlay')[1]?.classList.add('open');
  setTimeout(()=>area?.focus(),100);
}
function cerrarJsonModal(){ document.querySelectorAll('.modal-overlay')[1]?.classList.remove('open'); }
function aplicarJSON(){
  const raw=$('json-paste-area')?.value?.trim()||'';
  const errEl=$('json-paste-error');
  let data; try{ data=JSON.parse(raw.replace(/^```[a-z]*\n?/,'').replace(/\n?```$/,'').trim()); }
  catch(e){ if(errEl){errEl.textContent='JSON invalido.'; errEl.style.display='block';} return; }
  cerrarJsonModal();
  if(_jsonPasteStage===1) aplicarDatosSolicitud(data);
  else aplicarDatosResolucion(data);
  const matCount = Array.isArray(data.material)?data.material.filter(x=>x.especie).length:0;
  const fieldCount = Object.keys(data).filter(k=>data[k]&&k!=='material').length;
  setS(`${fieldCount} campos y ${matCount} especie(s) completadas desde JSON.`,'ok');
}

function _parseMaterialFromJSON(d) {
  // Prefer explicit material array
  if(Array.isArray(d.material) && d.material.length) {
    return d.material
      .filter(x => x.especie)
      .map(x => ({
        especie:      x.especie||'',
        variedad:     x.variedad||'',
        tipo:         normalizeTipoMaterial(x.tipo_material||d.tipo_material||''),
        cant:         x.cantidad||'',
        portainjerto: x.portainjerto||'',
        nplan:        x.n_plantas||'',
      }));
  }
  // Fallback: legacy especie_1..N fields
  const rows = [];
  for(let i=1; i<=150; i++) {
    const e = d['especie_'+i];
    if(!e) break;
    rows.push({
      especie:      e,
      variedad:     d['variedad_'+i]||'',
      tipo:         normalizeTipoMaterial(d['tipo_material_'+i]||d.tipo_material||''),
      cant:         d['cantidad_'+i]||'',
      portainjerto: d['portainjerto_'+i]||'',
      nplan:        d['n_plantas_'+i]||'',
    });
  }
  return rows;
}

function aplicarDatosSolicitud(d) {
  if(d.n_solicitud){ const e=$('f1-nsol'); if(e){ e.removeAttribute('readonly'); e.value=d.n_solicitud; }}
  if(d.fecha_solicitud) sv('f1-fech-rec', fmtD(d.fecha_solicitud));
  if(d.importador){ selEl('f1-imp',d.importador); onImp(); }
  if(d.rut) sv('f1-rut',d.rut);
  if(d.representante) sv('f1-rep',d.representante);
  if(d.proveedor){ const e=$('f1-prov'); if(e) e.value=d.proveedor; }
  if(d.ciudad_proveedor||d.ciudad) sv('f1-prov-ciudad', d.ciudad_proveedor||d.ciudad||'');
  if(d.pais_origen){ selPaisAuto(d.pais_origen); }
  if(d.tipo_material) selEl('f1-tipo-mat',d.tipo_material);
  if(d.uso) selEl('f1-uso',d.uso);
  if(d.cod_vivero) sv('f1-vivero',d.cod_vivero);
  if(d.fecha_ing_solicitada) sv('f1-fing', fmtD(d.fecha_ing_solicitada));
  if(d.req_frio) selEl('f1-frio', d.req_frio);
  if(d.horas_frio) sv('f1-horas-frio', d.horas_frio);
  if(d.pto_ingreso) selEl('f1-pto', d.pto_ingreso);
  const mat = _parseMaterialFromJSON(d);
  if(mat.length) renderEspTable(mat);
}

function aplicarDatosResolucion(d) {
  if(d.n_resolucion) sv('f2-nres',d.n_resolucion);
  if(d.fecha_resolucion){ sv('f2-fres', fmtD(d.fecha_resolucion)); onFRes(); }
  if(d.vigencia_desde) sv('f2-vigdesde', fmtD(d.vigencia_desde));
  if(d.vigencia_hasta) sv('f2-vighasta', fmtD(d.vigencia_hasta));
  if(d.n_solicitud&&!v('f1-nsol')){ const e=$('f1-nsol'); if(e){ e.removeAttribute('readonly'); e.value=d.n_solicitud; }}
  if(d.importador&&!v('f1-imp')){ selEl('f1-imp',d.importador); onImp(); }
  if(d.rut&&!v('f1-rut')) sv('f1-rut',d.rut);
  if(d.representante&&!v('f1-rep')) sv('f1-rep',d.representante);
  if(d.proveedor){ const e=$('f1-prov'); if(e&&!e.value) e.value=d.proveedor; }
  if(d.pais_origen&&!v('f1-pais')){ selPaisAuto(d.pais_origen); }
  if(d.tipo_material) selEl('f1-tipo-mat',d.tipo_material);
  if(d.res_modificacion) sv('f2-res-mod',d.res_modificacion);
  if(d.vigencia_final_desde) sv('f2-vfin-desde', fmtD(d.vigencia_final_desde));
  if(d.vigencia_final_hasta) sv('f2-vfin-hasta', fmtD(d.vigencia_final_hasta));
  autoEstadoRes(); autoProceso();
  const mat = _parseMaterialFromJSON(d);
  if(mat.length && !$('es-0')?.value) renderEspTable(mat);
  updateResBars(); updateReadonlyRefs();
}

// Etapa VII — Resolución de Término. Acepta como fuente tanto la resolución de
// término firmada como el informe de término (F-IIT-IMP-PA-016); el prompt
// pide los mismos campos en ambos casos y deja vacío lo que el documento no
// tenga. 'terminada'/'liberada' y 'status_final' usan selEl(), que ya hace
// match difuso contra las opciones del <select> y no rompe si no encuentra
// coincidencia — mismo criterio que el resto de los aplicarDatos*.
function aplicarDatosTermino(d) {
  if(d.n_res_termino) sv('f6-nrest', d.n_res_termino);
  if(d.fecha_res_termino) sv('f6-frterm', fmtD(d.fecha_res_termino));
  if(d.terminada) selEl('f6-term', d.terminada);
  if(d.liberada) selEl('f6-lib', d.liberada);
  if(d.fecha_entrega) sv('f6-fent', fmtD(d.fecha_entrega));
  if(d.status_final) selEl('f6-stat', d.status_final);
  if(d.n_res_destruccion) sv('f6-resdestr', d.n_res_destruccion);
  if(d.fecha_res_destruccion) sv('f6-fresdestr', fmtD(d.fecha_res_destruccion));
  if(d.observaciones && !v('f6-obs')) sv('f6-obs', d.observaciones);
  if(d.firma_responsable) sv('f6-firma-resp', d.firma_responsable);
  if(d.firma_cargo) sv('f6-firma-cargo', d.firma_cargo);
  if(d.firma_email) sv('f6-firma-email', d.firma_email);
  if(typeof updateStatusBadge==='function') updateStatusBadge();
  if(typeof autoStatusPorEntrega==='function' && d.fecha_entrega) autoStatusPorEntrega();
}

// ── SUBIR DOCUMENTO ──
function subirDoc(stage) {
  const inp=document.createElement('input'); inp.type='file';
  inp.accept='.pdf,.docx,.doc,.xlsx,.xls,.jpg,.jpeg,.png,.webp';
  inp.onchange=()=>{ if(inp.files[0]) procesarDocumento(stage,inp); };
  inp.click();
}

async function procesarDocumento(stage,input) {
  const file=input.files[0]; if(!file) return;
  const apiKey=GS.anthropicKey||localStorage.getItem('anthropic_key')||'';
  if(!apiKey){ setS('Configure la Anthropic API Key en Configuracion.','warn'); goStage('config'); return; }
  setS(`Leyendo ${file.name}...`,'');
  try {
    const b64=await fileToB64(file); const ext=file.name.split('.').pop().toLowerCase();
    const STAGE_MAP = { 1: PROMPT_SOL, 2: PROMPT_RES, 3: PROMPT_TERM };
    const prompt=STAGE_MAP[stage]||PROMPT_RES;
    let messages;
    if(['jpg','jpeg','png','webp'].includes(ext)){
      const mm={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
      messages=[{role:'user',content:[{type:'image',source:{type:'base64',media_type:mm[ext],data:b64}},{type:'text',text:prompt}]}];
    } else if(ext==='pdf'){
      messages=[{role:'user',content:[{type:'document',source:{type:'base64',media_type:'application/pdf',data:b64}},{type:'text',text:prompt}]}];
    } else {
      let txt=''; if(ext==='docx'&&typeof mammoth!=='undefined'){ const arr=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)); txt=(await mammoth.extractRawText({arrayBuffer:arr.buffer})).value.substring(0,15000); }
      else if(['xlsx','xls'].includes(ext)&&typeof XLSX!=='undefined'){ const arr=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)); const wb=XLSX.read(arr,{type:'array'}); txt=wb.SheetNames.slice(0,3).map(n=>XLSX.utils.sheet_to_csv(wb.Sheets[n]).substring(0,15000)).join('\n'); }
      messages=[{role:'user',content:`${prompt}\n\nCONTENIDO:\n${txt.substring(0,15000)}`}];
    }
    setS('Claude analizando documento...','');
    const resp=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-haiku-4-5-20251001',max_tokens:8000,messages})});
    if(!resp.ok) throw new Error(`API error ${resp.status}`);
    const data=await resp.json();
    const txt2=data.content?.filter(b=>b.type==='text').map(b=>b.text).join('');
    let extracted; try{ extracted=JSON.parse(txt2.replace(/[\s\S]*?(\{[\s\S]*\})[\s\S]*/,'$1')); }catch(e){ throw new Error('No se pudo parsear la respuesta'); }
    const APLICAR_MAP = { 1: aplicarDatosSolicitud, 2: aplicarDatosResolucion, 3: aplicarDatosTermino };
    (APLICAR_MAP[stage]||aplicarDatosResolucion)(extracted);
    setS(`${Object.keys(extracted).filter(k=>extracted[k]).length} campos completados desde "${file.name}".`,'ok');
  } catch(e){ setS('Error: '+e.message,'err'); }
}

const PROMPT_SOL=`Extrae datos de esta solicitud de ingreso a cuarentena vegetal SAG. Responde SOLO JSON valido, sin texto adicional, sin markdown backticks:
{"n_solicitud":"","fecha_solicitud":"YYYY-MM-DD","importador":"","rut":"","representante":"","proveedor":"","ciudad_proveedor":"","pais_origen":"","tipo_material":"","uso":"","cod_vivero":"","fecha_ing_solicitada":"YYYY-MM-DD","req_frio":"","horas_frio":"","pto_ingreso":"","material":[{"especie":"","variedad":"","tipo_material":"","cantidad":"","portainjerto":"","n_plantas":""}]}`;
const PROMPT_RES=`Extrae datos de esta resolucion de internacion SAG. Responde SOLO JSON valido, sin texto adicional, sin markdown backticks:
{"n_resolucion":"","fecha_resolucion":"YYYY-MM-DD","vigencia_desde":"YYYY-MM-DD","vigencia_hasta":"YYYY-MM-DD","n_solicitud":"","importador":"","rut":"","representante":"","proveedor":"","pais_origen":"","tipo_material":"","res_modificacion":"","vigencia_final_desde":"YYYY-MM-DD","vigencia_final_hasta":"YYYY-MM-DD","material":[{"especie":"","variedad":"","tipo_material":"","cantidad":"","portainjerto":"","n_plantas":""}]}`;
const PROMPT_TERM=`Extrae datos de este documento de cierre de cuarentena vegetal SAG. Puede ser la Resolución de Término firmada, o el Informe de Término (F-IIT-IMP-PA-016) — usa el que corresponda y deja vacío lo que el documento no indique. Responde SOLO JSON valido, sin texto adicional, sin markdown backticks:
{"n_res_termino":"","fecha_res_termino":"YYYY-MM-DD","n_solicitud":"","terminada":"SI o NO","liberada":"SI o NO","fecha_entrega":"YYYY-MM-DD","status_final":"una de: A destruir, Destruida, Eliminada, Desistida, Entregada, Liberada, No Recibida, No Prosperó, Terminada","n_res_destruccion":"","fecha_res_destruccion":"YYYY-MM-DD","observaciones":"","firma_responsable":"nombre del funcionario SAG que firma","firma_cargo":"","firma_email":""}`;

async function fileToB64(file){ return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result.split(',')[1]); r.onerror=rej; r.readAsDataURL(file); }); }

// ── PROVEEDOR ──
function saveProveedorIfNew(prov) {
  if(!prov?.trim()) return;
  // Verificar contra refProveedores (fuente de verdad = Sheet), no solo localStorage
  const existeEnSheet = refProveedores.some(r => normProvNombre(r['Nombre']) === normProvNombre(prov));
  if(existeEnSheet) return; // ya existe en el Sheet — no duplicar
  // No existe en Sheet — es proveedor nuevo: guardar en localStorage y escribir al Sheet
  const saved=JSON.parse(localStorage.getItem('eca_proveedores')||'[]');
  if(!saved.includes(prov.trim())){
    saved.push(prov.trim()); saved.sort();
    localStorage.setItem('eca_proveedores',JSON.stringify(saved));
    loadProveedores();
  }
  if(accessToken && GS.sheetId) {
    const ciudad = v('f1-prov-ciudad')||'';
    const rowData = [prov.trim(), ciudad];
    // Actualizar refProveedores optimísticamente para evitar race conditions en duplicados
    refProveedores.push({'Nombre': prov.trim(), 'Ciudad': ciudad});
    fetch(`${BASE_URL}/${GS.sheetId}/values/Proveedores!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[rowData]})})
      .catch(e=>console.warn('saveProveedorIfNew sheet error:',e));
  }
}
// ── LIMPIAR ETAPA ──
function limpiarEtapa(n) {
  if(!confirm(`Limpiar datos de la Etapa ${n}?`)) return;
  if(n===1){ ['f1-fech-rec','f1-rut','f1-rep','f1-tel','f1-dir','f1-ciudad','f1-comuna','f1-reg-imp','f1-email','f1-cp1-nombre','f1-cp1-email','f1-cp1-tel','f1-cp2-nombre','f1-cp2-email','f1-cp2-tel','f1-prov','f1-prov-ciudad','f1-zona-ce','f1-vivero','f1-fing','f1-horas-frio'].forEach(id=>{const e=$(id);if(e)e.value='';}); ['f1-imp','f1-pais','f1-uso','f1-frio','f1-pto'].forEach(id=>{const e=$(id);if(e)e.value='';}); renderEspTable(); }
  if(n===2){ ['f2-nres','f2-anio-res','f2-fres','f2-vigdesde','f2-vighasta','f2-prorroga','f2-res-mod','f2-fres-mod','f2-vfin-desde','f2-vfin-hasta'].forEach(id=>{const e=$(id);if(e)e.value='';}); }
  if(n===3){ ['f3-fing','f3-anio','f3-nplan','f3-nvar','f3-finj','f3-flev','f3-frc1','f3-frc2','f3-aviso'].forEach(id=>{const e=$(id);if(e)e.value='';}); selEl('f3-cub',''); selEl('f3-estado',''); }
  if(n===4){ if(!Object.values(anRows).some(a=>a.length)) initAnRows(); renderAnalisisTabs(); }
  if(n===5){ /* tables will re-render */ }
  if(n===6){ ['f6-nrest','f6-frterm','f6-fent','f6-obs','f6-var-pend','f6-firma-resp','f6-firma-cargo','f6-firma-tel','f6-firma-email'].forEach(id=>{const e=$(id);if(e)e.value='';}); ['f6-term','f6-lib','f6-stat','f6-afirma'].forEach(id=>{const e=$(id);if(e)e.value='';}); updateStatusBadge(); const _pv=document.getElementById('pend-var-list'); if(_pv) _pv.textContent='Sin variedades pendientes.'; }
  setS(`Etapa ${n} limpiada.`,'ok');
}

// init(); → se movió al final de js/83-estado-calidad.js (división en archivos, 05-11-2026): con archivos
// separados, los módulos 44–83 y el HTML de Inicio todavía no existirían al ejecutarse.

