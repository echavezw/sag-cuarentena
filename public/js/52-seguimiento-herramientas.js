// ── PLAN DE MUESTREO (Excel por prioridad / correo) ─────────────────────────
// Lo genera el proyecto Apps Script "ECA Plan de muestreo" (PlanMuestreo.gs),
// el mismo que envía el correo automático el día 1 de cada mes, para que el
// Excel manual y el automático sean siempre idénticos.
const PLAN_MUESTREO_ENDPOINT = CFG_ENTORNO.planMuestreoEndpoint;   // ver ENTORNO en js/00-config-seguridad.js

function abrirPlanMuestreo() {
  let ov = document.getElementById('pm-overlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'pm-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.addEventListener('click', e => { if (e.target === ov) ov.style.display = 'none'; });
    document.body.appendChild(ov);
  }
  const hoy = new Date();
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ini = iso(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const fin = iso(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0));
  const inp = 'padding:7px 9px;border-radius:6px;border:1.5px solid var(--bd);font-size:12px;width:100%';
  ov.innerHTML = `
    <div class="win" role="dialog" aria-modal="true" style="max-width:460px">
      <div class="win-h">
        <div><div class="win-t">Plan de muestreo</div>
        <div class="win-s">Ordenado por prioridad: levantamiento más próximo y mayor N° de análisis</div></div>
        <button type="button" class="win-x" onclick="document.getElementById('pm-overlay').style.display='none'" aria-label="Cerrar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button>
      </div>
      <div class="win-b" style="display:grid;gap:12px;font-size:12.5px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label>Desde<input type="date" id="pm-desde" value="${escA(ini)}" style="${inp}"></label>
          <label>Hasta<input type="date" id="pm-hasta" value="${escA(fin)}" style="${inp}"></label>
        </div>
        <label style="display:flex;gap:7px;align-items:center;cursor:pointer">
          <input type="checkbox" id="pm-vencidos" checked> Incluir vencidos sin muestrear de períodos anteriores
        </label>
        <label>Enviar a<input type="email" id="pm-correo" value="eduardo.chavez@sag.gob.cl" style="${inp}"></label>
        <div id="pm-status" style="min-height:16px;font-size:12px;color:var(--g600)"></div>
      </div>
        <div class="win-f">
          <button class="btn btn-gh btn-sm" onclick="document.getElementById('pm-overlay').style.display='none'">Cerrar</button>
          <button class="btn btn-gh btn-sm" id="pm-btn-xlsx" onclick="planMuestreoAccion('excel')"><svg class="ic" aria-hidden="true"><use href="#i-download"/></svg>Descargar Excel</button>
          <button class="btn btn-nv btn-sm" id="pm-btn-mail" onclick="planMuestreoAccion('correo')"><svg class="ic" aria-hidden="true"><use href="#i-mail"/></svg>Enviar correo</button>
        </div>
    </div>`;
  ov.style.display = 'flex';
}

async function planMuestreoAccion(modo) {
  const st = document.getElementById('pm-status');
  const desde = document.getElementById('pm-desde').value;
  const hasta = document.getElementById('pm-hasta').value;
  const correo = (document.getElementById('pm-correo').value || '').trim();
  const incluirVencidos = document.getElementById('pm-vencidos').checked;
  if (!desde || !hasta || desde > hasta) { st.innerHTML = '<span style="color:var(--err)">Revise el rango de fechas.</span>'; return; }
  if (modo === 'correo' && !correo) { st.innerHTML = '<span style="color:var(--err)">Ingrese un destinatario.</span>'; return; }
  if (!/^https:\/\/script\.google\.com\//.test(PLAN_MUESTREO_ENDPOINT)) {
    st.innerHTML = '<span style="color:var(--err)">Falta configurar la URL del proyecto "ECA Plan de muestreo".</span>'; return;
  }
  const btns = ['pm-btn-xlsx', 'pm-btn-mail'].map(id => document.getElementById(id));
  btns.forEach(b => b && (b.disabled = true));
  st.textContent = modo === 'correo' ? 'Generando y enviando…' : 'Generando Excel…';
  try {
    const resp = await fetch(PLAN_MUESTREO_ENDPOINT, { method: 'POST', body: JSON.stringify({
      action: 'planMuestreo', adminToken: _ADMIN_TOKEN, modo, desde, hasta, incluirVencidos, correo
    })});
    const d = await resp.json();
    if (!d.ok) throw new Error(d.error || 'Error al generar.');
    if (modo === 'excel') {
      const bin = atob(d.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const a = document.createElement('a'); a.href = url; a.download = d.nombre || 'Plan_Muestreo_ECA.xlsx';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      st.innerHTML = `<span style="color:var(--ok)">Excel descargado: ${d.resoluciones} resolución(es), ${d.analisis} análisis.</span>`;
    } else {
      st.innerHTML = `<span style="color:var(--ok)">Correo enviado a ${correo}: ${d.resoluciones} resolución(es), ${d.analisis} análisis.</span>`;
    }
  } catch (e) {
    st.innerHTML = '<span style="color:var(--err)">' + (e.message || e) + '</span>';
  } finally {
    btns.forEach(b => b && (b.disabled = false));
  }
}

// ── SELECTOR DE COLUMNAS (Seguimiento de Actividades) ──────────────────────
// Permite ocultar columnas fijas y agregar cualquier columna de la hoja
// Detalle. La selección se guarda en localStorage (por navegador) y se
// mantiene al recargar. Columnas agregadas: valores distintos del grupo
// Res.+Análisis unidos con " / "; las de fecha se muestran dd-mm-aaaa.
const _SEG_COLPREFS_KEY = 'eca_seg_col_prefs';
const _SEG_COLS_BASE = [
  ['res','Res./Sol.'],['imp','Importador'],['cub','Cubículo'],['esp','Especie'],['an','Análisis'],
  ['ccaaest','CCAA est.'],['estccaa','Estado CCAA'],['muestreoest','Muestreo est.'],['estmuestreo','Estado muestreo']
];
const _SEG_COLS_BASE_TITULO = Object.fromEntries(_SEG_COLS_BASE);
// Encabezados de Detalle que ya están representados por una columna fija
const _SEG_HEADERS_YA_INCLUIDOS = new Set(['Res.','Solicitud','Importador','Cubículo','Especie','Variedades','Análisis',
  'Fecha estimada de CCAA','Fecha Estimada Muestreo']);

function _segColPrefs() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(_SEG_COLPREFS_KEY) || 'null'); } catch (e) { p = null; }
  if (!p || typeof p !== 'object') p = {};
  if (!Array.isArray(p.hidden)) p.hidden = [];
  if (!Array.isArray(p.extra)) p.extra = [];
  return p;
}
function _segGuardarColPrefs(p) {
  try { localStorage.setItem(_SEG_COLPREFS_KEY, JSON.stringify(p)); } catch (e) {}
}
function _segEscHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function _segAttr(s) { return _segEscHtml(s); }
function _segHeadersDetalle() {
  const set = new Set();
  (gsData || []).slice(0, 50).forEach(r => Object.keys(r || {}).forEach(k => { if (k && String(k).trim()) set.add(k); }));
  return Array.from(set);
}
function _segValorExtra(rows, h) {
  const vistos = [];
  (rows || []).forEach(r => {
    let v = String((r && r[h]) == null ? '' : r[h]).trim();
    if (!v) return;
    if (/fecha|fec\.|vigencia/i.test(h)) v = fmtDisplay(v) || v;
    if (vistos.indexOf(v) === -1) vistos.push(v);
  });
  return vistos.join(' / ');
}

// Crea/elimina los <th> de las columnas agregadas y aplica la visibilidad.
function _segSyncExtraHeaders() {
  const row = document.getElementById('seg-thead-row');
  if (!row) return;
  const p = _segColPrefs();
  row.querySelectorAll('th[data-segextra]').forEach(th => {
    if (p.extra.indexOf(th.dataset.segtitle) === -1) th.remove();
  });
  p.extra.forEach(h => {
    const key = 'x:' + h;
    let th = Array.from(row.querySelectorAll('th[data-segextra]')).find(t => t.dataset.segtitle === h);
    if (!th) {
      th = document.createElement('th');
      th.dataset.segcol = key;
      th.dataset.segextra = '1';
      th.dataset.segtitle = h;
      th.style.textAlign = 'center';
      th.title = 'Columna agregada desde Detalle';
      th.innerHTML = _segEscHtml(h) + `<span class="cobro-col-resize" data-col="${_segAttr(key)}"></span>`;
    }
    row.appendChild(th); // mantiene el orden de la selección
  });
  _segAplicarVisibilidad();
  _applySegColWidths();
  _initSegColResize();
}

function _segAplicarVisibilidad() {
  const p = _segColPrefs();
  let st = document.getElementById('seg-colvis-style');
  if (!st) { st = document.createElement('style'); st.id = 'seg-colvis-style'; document.head.appendChild(st); }
  st.textContent = p.hidden.map(k => `#seg-tabla [data-segcol="${CSS.escape(k)}"]{display:none}`).join('\n');
  const btn = document.getElementById('seg-colpick-btn');
  if (btn) {
    const n = p.hidden.length + p.extra.length;
    btn.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-sliders"/></svg> Columnas' + (n ? ' •' : '');
  }
}

// Al ocultar una columna fija con filtro en su encabezado, se limpia el filtro
// para que no siga filtrando filas sin que se vea.
function _segLimpiarFiltrosColumna(key) {
  const th = document.querySelector('#seg-thead-row th[data-segcol="' + key + '"]');
  if (!th) return;
  th.querySelectorAll('input,select').forEach(el => { if (el.type !== 'checkbox') el.value = ''; });
}

function toggleSegColPicker(forzarCerrar) {
  const box = document.getElementById('seg-colpick');
  if (!box) return;
  if (forzarCerrar || box.style.display !== 'none') { box.style.display = 'none'; return; }
  _segRenderColPicker();
  box.style.display = 'block';
}

function _segRenderColPicker(filtroTxt) {
  const box = document.getElementById('seg-colpick');
  if (!box) return;
  const p = _segColPrefs();
  const q = String(filtroTxt || '').trim().toLowerCase();
  const base = _SEG_COLS_BASE.map(([k, t]) =>
    `<label><input type="checkbox" ${p.hidden.indexOf(k) === -1 ? 'checked' : ''} onchange="_segToggleBase(${jsq(k)}, this.checked)">${_segEscHtml(t)}</label>`).join('');
  const disponibles = _segHeadersDetalle().filter(h => !_SEG_HEADERS_YA_INCLUIDOS.has(h));
  // Primero las ya agregadas (en su orden), luego el resto en orden de la hoja
  const orden = p.extra.filter(h => disponibles.indexOf(h) !== -1)
    .concat(disponibles.filter(h => p.extra.indexOf(h) === -1));
  const extras = orden.filter(h => !q || h.toLowerCase().indexOf(q) !== -1).map((h, i) =>
    `<label><input type="checkbox" data-h="${_segAttr(h)}" ${p.extra.indexOf(h) !== -1 ? 'checked' : ''} onchange="_segToggleExtra(this.dataset.h, this.checked)">${_segEscHtml(h)}</label>`).join('')
    || '<div style="color:var(--g400);padding:4px">Sin coincidencias.</div>';
  box.innerHTML =
    '<h4>Columnas fijas</h4>' + base +
    '<h4>Agregar columnas de Detalle</h4>' +
    `<input type="search" id="seg-colpick-q" placeholder="Buscar columna…" value="${escA(_segAttr(filtroTxt || ''))}" oninput="_segRenderColPicker(this.value);var e=document.getElementById('seg-colpick-q');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length)}">` +
    `<div class="seg-colpick-lista">${extras}</div>` +
    '<div class="seg-colpick-pie">' +
      '<span style="color:var(--g400);font-size:12px">Se guarda en este navegador.</span>' +
      '<span style="display:flex;gap:6px">' +
        '<button class="btn btn-gh btn-sm" onclick="_segRestablecerColumnas()">Restablecer</button>' +
        '<button class="btn btn-nv btn-sm" onclick="toggleSegColPicker(true)">Cerrar</button>' +
      '</span>' +
    '</div>';
}

function _segToggleBase(k, visible) {
  const p = _segColPrefs();
  p.hidden = p.hidden.filter(x => x !== k);
  if (!visible) { p.hidden.push(k); _segLimpiarFiltrosColumna(k); }
  _segGuardarColPrefs(p);
  renderSeguimientoTabla();
}
function _segToggleExtra(h, visible) {
  const p = _segColPrefs();
  p.extra = p.extra.filter(x => x !== h);
  p.hidden = p.hidden.filter(x => x !== 'x:' + h);
  if (visible) p.extra.push(h);
  _segGuardarColPrefs(p);
  renderSeguimientoTabla();
}
function _segRestablecerColumnas() {
  _segGuardarColPrefs({ hidden: [], extra: [] });
  renderSeguimientoTabla();
  const q = document.getElementById('seg-colpick-q');
  _segRenderColPicker(q ? q.value : '');
}
document.addEventListener('click', function () { toggleSegColPicker(true); });

function renderSeguimientoTabla() {
  _segAniosOpciones();
  const tb = document.getElementById('seg-tbody');
  if (!tb) return;
  const buscar = (document.getElementById('seg-buscar')?.value || '').trim().toLowerCase();
  const anioMin = parseInt(document.getElementById('seg-anio')?.value || '2023', 10) || 0;
  const analisisFiltro = document.getElementById('seg-analisis')?.value || '';
  const ocultarCerradas = document.getElementById('seg-ocultar-cerradas')?.checked;
  const fEstadoCCAA = document.getElementById('seg-f-estado-ccaa')?.value || '';
  const fEstadoMuestreo = document.getElementById('seg-f-estado-muestreo')?.value || '';
  const fCCAADesde = document.getElementById('seg-f-ccaa-desde')?.value || '';
  const fCCAAHasta = document.getElementById('seg-f-ccaa-hasta')?.value || '';
  const fMuestreoDesde = document.getElementById('seg-f-muestreo-desde')?.value || '';
  const fMuestreoHasta = document.getElementById('seg-f-muestreo-hasta')?.value || '';

  // Agrupar por Resolución(o Solicitud)+Análisis: Detalle tiene una fila por
  // especie dentro de cada análisis, pero la fecha de CCAA/muestreo es una
  // sola por Resolución+Análisis — mostrar una fila por especie duplicaba
  // innecesariamente. Se combinan las especies y se toma la primera fecha
  // no vacía encontrada entre las filas del grupo (algunas quedan con el
  // campo vacío por carga incompleta, no por fechas realmente distintas).
  const grupos = {};
  (gsData||[]).forEach((r, idx) => {
    const codigo = _condCodigoAnalisis(r);
    const requerida = _condCondicionRequerida(codigo);
    if (!requerida) return;
    if (_condEsFiltro(r)) return;
    const anio = _condAnioRegistro(r);
    if (anioMin && anio && anio < anioMin) return;
    const _cpl = _complFilaPendiente(r);
    const cerrado = _condRegistroCerrado(r) && !_cpl;
    if (ocultarCerradas && cerrado) return;
    if (analisisFiltro && requerida !== analisisFiltro) return;
    const nsol = String(r['Solicitud']||'').trim();
    if (!nsol) return;
    const res = String(r['Res.']||'').trim();
    const analisisCanonico = _condAnalisisCanonico(codigo);
    const _esCpl = !!String(r['Muestreo Complementario']||'').trim();
    const key = (res || ('sol:'+nsol)) + '|' + analisisCanonico + (_esCpl ? '|C' : '');
    if (!grupos[key]) {
      grupos[key] = {
        nsol, res,
        anioRes: fmtD(r['Fecha Res.']||'').substring(0,4),
        importador: toTitleCase(String(r['Importador']||'').trim()),
        cubiculo: String(r['Cubículo']||r['Cubiculo']||'').trim(),
        especiesSet: new Set(), variedadesPorEspecie: {},
        requerida, analisisCanonico,
        ccaaEstRaw: '', muestreoEstRaw: '',
        fechaMuestreoReal: '', fechaEnvio: '',
        fechaRealCCAA: '', condAmbientalSolicitada: '',
        sortKey: parseInt(nsol, 10) || 999999,
        filas: [], // N° de fila real en Detalle (1-based) de cada registro del grupo
        rows: []   // filas de Detalle del grupo (para columnas adicionales)
      };
    }
    const g = grupos[key];
    if (_esCpl) {
      g.compl = true; g.varAn = g.varAn || new Set();
      String(r['Variedades Análisis']||'').split(',').map(x => x.trim()).filter(Boolean).forEach(x => g.varAn.add(x));
    }
    g.filas.push(idx + 2); // gsData[idx] = fila (idx+2) del Sheet
    g.rows.push(r);
    _acumularEspecieVariedad_(r['Especie'], r['Variedades'], g.especiesSet, g.variedadesPorEspecie);
    if (!g.ccaaEstRaw && r['Fecha estimada de CCAA']) g.ccaaEstRaw = r['Fecha estimada de CCAA'];
    if (!g.muestreoEstRaw && r['Fecha Estimada Muestreo']) g.muestreoEstRaw = r['Fecha Estimada Muestreo'];
    if (!g.fechaRealCCAA && r['Fecha Real de CCAA']) g.fechaRealCCAA = r['Fecha Real de CCAA'];
    if (!g.condAmbientalSolicitada && r['Cond Ambiental Solicitada']) g.condAmbientalSolicitada = r['Cond Ambiental Solicitada'];
    if (!g.fechaMuestreoReal && r['Fecha muestreo/Indexaje']) g.fechaMuestreoReal = r['Fecha muestreo/Indexaje'];
    if (!g.fechaEnvio && r['Fecha de envío']) g.fechaEnvio = r['Fecha de envío'];
  });

  // Pre-cálculo: estado CCAA/Muestreo de cada grupo, y qué Resoluciones tienen
  // AHORA una condición no-Normal vigente (CCAA confirmada y muestreo aún no
  // realizado). El material solo puede estar en UNA condición ambiental a la
  // vez, así que si Virus/Hongo/Bacteria está vigente en una Resolución,
  // Fitoplasma/Entomológico (condición 'Normal') no puede mostrarse vigente
  // al mismo tiempo para esa misma Resolución. Se calcula sobre TODOS los
  // grupos (sin aplicar filtros de búsqueda) para que el resultado no dependa
  // de qué filas queden visibles.
  const activoPorRes = {};
  Object.values(grupos).forEach(g => {
    const rSint = {
      'Fecha estimada de CCAA': g.ccaaEstRaw,
      'Fecha Real de CCAA': g.fechaRealCCAA,
      'Cond Ambiental Solicitada': g.condAmbientalSolicitada,
      'Fecha Estimada Muestreo': g.muestreoEstRaw,
      'Fecha muestreo/Indexaje': g.fechaMuestreoReal,
      'Fecha de envío': g.fechaEnvio
    };
    g.estCCAA = _segEstadoCCAA(rSint, g.requerida);
    g.estMuestreo = _segEstadoMuestreo(rSint);
    // "Activa" incluye tanto el cambio YA efectuado (confirmada) como uno
    // programado/solicitado para más adelante (pendiente, próxima, vencida,
    // solicitada) — mientras exista una fecha de referencia (kind !=
    // 'sinfecha') y el análisis no esté cerrado, esa condición reserva el
    // lugar y Normal no puede mostrarse vigente en paralelo.
    if (g.requerida !== 'Normal' && g.estCCAA.kind !== 'sinfecha' && g.estMuestreo.kind !== 'realizado') {
      activoPorRes[g.res || ('sol:' + g.nsol)] = true;
    }
  });

  const filas = [];
  Object.values(grupos).forEach(g => {
    if (buscar) {
      const hay = [g.res, g.nsol, g.importador, [...g.especiesSet].join(' ')].join(' ').toLowerCase();
      if (hay.indexOf(buscar) === -1) return;
    }
    const estCCAA = g.estCCAA;
    const estMuestreo = g.estMuestreo;
    if (fEstadoCCAA && estCCAA.kind !== fEstadoCCAA) return;
    if (fEstadoMuestreo && estMuestreo.kind !== fEstadoMuestreo) return;
    if (fCCAADesde && (!estCCAA.fechaISO || estCCAA.fechaISO < fCCAADesde)) return;
    if (fCCAAHasta && (!estCCAA.fechaISO || estCCAA.fechaISO > fCCAAHasta)) return;
    if (fMuestreoDesde && (!estMuestreo.fechaISO || estMuestreo.fechaISO < fMuestreoDesde)) return;
    if (fMuestreoHasta && (!estMuestreo.fechaISO || estMuestreo.fechaISO > fMuestreoHasta)) return;
    if (_segR === 'compl' && !g.compl) return;
    if (!_segPasaRapido(estCCAA, estMuestreo)) return;
    const disp = g.res ? ('Res. ' + g.res + (g.anioRes ? ('/' + g.anioRes) : '')) : ('Sol. ' + g.nsol + ' (sin res.)');
    // Mismo formato por género + conteo de variedades entre paréntesis que usa
    // _especiesConsolidadas() en Búsqueda/Búsqueda Rápida (ej. "Prunus avium (6);
    // P. salicina (3)"), acotado a las filas de este grupo Resolución+Análisis.
    const matVarPorEsp = _matVariedadesPorEspecie_(g.res, g.nsol);
    // Material es la fuente de verdad: las filas de análisis de un híbrido se
    // generan por progenitor (P. salicina / P. armeniaca) y el entomológico por
    // género (Prunus spp.), así que se muestran las especies de Material que
    // corresponden a este análisis, con todas sus variedades.
    const espMatGrupo = _segEspeciesMaterialDelGrupo_(g.especiesSet, matVarPorEsp);
    // Conteo recibidas/declaradas igual que en Búsqueda Rápida (ver
    // _matRecibidasPorEspecie_): el número coloreado dice cuántas llegaron.
    const matRecPorEsp = _matRecibidasPorEspecie_(g.res, g.nsol);
    const especieFmt = espMatGrupo
      ? _formatearEspeciesPorGenero_(espMatGrupo, {}, matVarPorEsp, matRecPorEsp, true)
      : _formatearEspeciesPorGenero_(g.especiesSet, g.variedadesPorEspecie, matVarPorEsp, matRecPorEsp, true);
    const especieTxt = espMatGrupo
      ? _formatearEspeciesPorGenero_(espMatGrupo, {}, matVarPorEsp, matRecPorEsp)
      : _formatearEspeciesPorGenero_(g.especiesSet, g.variedadesPorEspecie, matVarPorEsp, matRecPorEsp);
    const otraCondicionActiva = g.requerida === 'Normal' && !!activoPorRes[g.res || ('sol:' + g.nsol)];
    filas.push({
      nsol: g.nsol, res: g.res, anioRes: g.anioRes||'', importador: g.importador, cubiculo: g.cubiculo,
      especie: especieFmt, especieTxt: especieTxt, requerida: g.requerida, analisisCanonico: g.analisisCanonico,
      disp, sortKey: g.sortKey,
      ccaaEst: fmtDisplay(g.ccaaEstRaw) || '—',
      muestreoEst: fmtDisplay(g.muestreoEstRaw) || '—',
      estCCAAHtml: estCCAA.html,
      estCCAAKind: estCCAA.kind,
      checkable: estCCAA.checkable,
      estMuestreoHtml: estMuestreo.html,
      estMuestreoKind: estMuestreo.kind,
      otraCondicionActiva,
      complHtml: g.compl ? `<div style="font-style:normal;margin-top:3px">${_vchipHtml([...(g.varAn||[])].join(', '), true)}</div>` : '',
      filasSheet: g.filas,
      rows: g.rows
    });
  });

  // Orden inicial estable: por N° de Solicitud (no se muestra como columna
  // propia, solo determina el orden) — así las cuarentenas activas aparecen
  // agrupadas de forma predecible sin depender de que el usuario ordene.
  filas.sort((a, b) => a.sortKey - b.sortKey);

  if (!filas.length) {
    _segSyncExtraHeaders();
    tb.innerHTML = '<tr><td colspan="99" style="text-align:center;padding:20px;color:var(--g400)">No hay registros que coincidan con los filtros.</td></tr>';
    const cEl = document.getElementById('seg-count'); if (cEl) cEl.textContent = '';
    return;
  }

  // Caché global: filasSheet por fila renderizada, en el mismo orden — lo
  // usan los botones de confirmación masiva (✓ Cambio Efectuado / ✓ Muestra
  // Tomada) para saber qué filas reales de Detalle actualizar.
  window._segFilasCache = filas.map(f => f.filasSheet);
  const _segChkAllEl = document.getElementById('seg-chk-all');
  if (_segChkAllEl) _segChkAllEl.checked = false;

  _segSyncExtraHeaders();
  const _extras = _segColPrefs().extra;
  tb.innerHTML = filas.map((f, i) => {
    // El checkbox ya no se deshabilita cuando el cambio de condiciones está
    // confirmado — sirve también para seleccionar filas hacia los botones de
    // confirmación masiva, que aplican independientemente del estado CCAA.
    const chk = `<input type="checkbox" class="seg-chk" data-idx="${i}" data-res="${(f.res||('sol:'+f.nsol))}" data-cond="${f.requerida}" data-c="${f.complHtml ? 1 : 0}" data-an="${f.analisisCanonico}">`;
    const extraTds = _extras.map(h =>
      `<td data-segcol="${_segAttr('x:' + h)}" style="text-align:center">${_segEscHtml(_segValorExtra(f.rows, h)) || '—'}</td>`).join('');
    return `<tr>
      <td data-segcol="chk">${chk}</td>
      <td data-segcol="res" style="font-family:var(--mono)"><a href="#" class="lnk-reg" title="Abrir ficha" onclick="event.preventDefault();_rzAbrirRS(${jsq(f.res||'')},${jsq(f.anioRes||'')},${jsq(f.nsol||'')})">${f.disp}</a></td>
      <td data-segcol="imp">${escA(f.importador)||'—'}</td>
      <td data-segcol="cub" style="text-align:center">${escA(f.cubiculo)||'—'}</td>
      <td data-segcol="esp" style="font-style:italic" title="${escA(f.especieTxt)}">${f.especie||'—'}${f.complHtml||''}</td>
      <td data-segcol="an" style="text-align:center">${_segBadgeAnalisis(f.analisisCanonico, f.requerida, f.estCCAAKind, f.estMuestreoKind, f.otraCondicionActiva)}</td>
      <td data-segcol="ccaaest" style="text-align:center">${f.ccaaEst}</td>
      <td data-segcol="estccaa" style="text-align:center">${f.estCCAAHtml}</td>
      <td data-segcol="muestreoest" style="text-align:center">${f.muestreoEst}</td>
      <td data-segcol="estmuestreo" style="text-align:center">${f.estMuestreoHtml}</td>${extraTds}
    </tr>`;
  }).join('');
  const cEl = document.getElementById('seg-count');
  if (cEl) cEl.textContent = `Mostrando ${filas.length} fila(s).`;
  _segSelSync();
  _applySegColWidths();
  _initSegColResize();
}

// ── REDIMENSIONAR COLUMNAS seg-tabla — mismo patrón que cobro-tbl, clave propia ──
const _SEG_COL_STORAGE = 'eca_seg_col_widths';
(function _restoreSegColWidths() {
  try { window._segColWidths = JSON.parse(localStorage.getItem(_SEG_COL_STORAGE)||'null')||{}; }
  catch(e) { window._segColWidths = {}; }
})();

function _applySegColWidths() {
  const row = document.getElementById('seg-thead-row');
  if(!row) return;
  const saved = window._segColWidths||{};
  row.querySelectorAll('th[data-segcol]').forEach(th => {
    const col = th.dataset.segcol;
    if(saved[col]) th.style.width = saved[col]+'px';
  });
}

function _initSegColResize() {
  const row = document.getElementById('seg-thead-row');
  if(!row) return;
  row.querySelectorAll('.cobro-col-resize').forEach(handle => {
    if (handle.dataset.resizeInit) return;
    handle.dataset.resizeInit = '1';
    handle.addEventListener('mousedown', function(e) {
      e.preventDefault(); e.stopPropagation();
      const th = handle.closest('th');
      const col = handle.dataset.col;
      const startX = e.clientX;
      const startW = th.offsetWidth;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      function onMove(ev) {
        const w = Math.max(40, startW + ev.clientX - startX);
        th.style.width = w + 'px';
      }
      function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        if(!window._segColWidths) window._segColWidths = {};
        window._segColWidths[col] = th.offsetWidth;
        try { localStorage.setItem(_SEG_COL_STORAGE, JSON.stringify(window._segColWidths)); } catch(err) {}
      }
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  });
}

// Junta las filas marcadas (Resolución+Condición) y abre el mismo cuadro de
// confirmación que usa el resto del módulo de Cambio de Condiciones.
function enviarCambioCondicionesSeguimiento() {
  const marcadas = Array.from(document.querySelectorAll('.seg-chk:checked'));
  if (!marcadas.length) { setS('Marque al menos una fila para solicitar el cambio.', 'warn'); return; }
  const claves = marcadas
    .map(cb => (cb.dataset.res && cb.dataset.cond) ? (cb.dataset.res + '|' + cb.dataset.cond + (cb.dataset.c === '1' ? '|C' : '')) : null)
    .filter(Boolean);
  if (!claves.length) { setS('No se pudo determinar la condición de las filas marcadas.', 'warn'); return; }
  abrirModalCondiciones(Array.from(new Set(claves)));
}

// ── CONFIRMACIÓN MASIVA (Cambio Condiciones / Toma de Muestra) ──────────────
// A diferencia de "Cambio Condiciones" (que solo ENVÍA el correo de solicitud
// y guarda 'Cond Ambiental Solicitada'), estos botones marcan directamente que
// la actividad YA SE HIZO, con la fecha real que indique el usuario, escrita
// de una sola vez en todas las filas de Detalle de las cuarentenas marcadas.
// tipo: 'ccaa' → columna 'Fecha Real de CCAA' · 'muestreo' → columna
// 'Fecha muestreo/Indexaje' (misma columna que usa _segEstadoMuestreo).
// Checkbox maestro del encabezado (junto a Res./Sol.): marca/desmarca todas
// las filas visibles (ya filtradas) de un solo clic.
function toggleSegChkAll(master) {
  document.querySelectorAll('#seg-tbody .seg-chk').forEach(cb => { cb.checked = master.checked; });
}

function confirmarSeguimientoBulk(tipo) {
  const marcadas = Array.from(document.querySelectorAll('.seg-chk:checked'));
  if (!marcadas.length) { setS('Marque al menos una fila.', 'warn'); return; }
  const filasCache = window._segFilasCache || [];
  const filasTotales = [];
  marcadas.forEach(cb => {
    const idx = parseInt(cb.dataset.idx, 10);
    if (!isNaN(idx) && filasCache[idx]) filasTotales.push(...filasCache[idx]);
  });
  const filasUnicas = Array.from(new Set(filasTotales));
  if (!filasUnicas.length) { setS('No se pudo determinar las filas del Sheet para la selección.', 'warn'); return; }

  window._segBulkTipo = tipo;
  window._segBulkFilas = filasUnicas;
  const etiqueta = tipo === 'ccaa' ? 'Cambio de Condiciones Ambientales' : 'Toma de Muestra';
  // Si la extracción automática sugirió una fecha (_segBulkFechaSugerida), se
  // precarga aquí; si no, la fecha de hoy como antes. Se consume una sola vez.
  const fechaSugerida = window._segBulkFechaSugerida || hoyLocalISO();
  window._segBulkFechaSugerida = null;
  const html = `<div style="font-family:var(--serif);font-size:16px;color:var(--gd);margin-bottom:4px">Confirmar ${etiqueta}</div>
    <div style="font-size:12px;color:var(--g400);margin-bottom:14px">${marcadas.length} cuarentena(s) seleccionada(s) — ${filasUnicas.length} fila(s) de Detalle</div>
    <div class="ff" style="margin-bottom:16px"><label class="lbl">Fecha en que se efectuó</label>
      <input type="date" id="seg-bulk-fecha" value="${escA(fechaSugerida)}" style="width:100%"></div>
    <div id="seg-bulk-status" style="font-size:12px;margin-bottom:8px"></div>
    <div style="text-align:right;display:flex;gap:8px;justify-content:flex-end">
      <button class="btn btn-gh btn-sm" onclick="cerrarModal()">Cancelar</button>
      <button class="btn btn-nv btn-sm" id="seg-bulk-confirm-btn" onclick="_confirmarSeguimientoBulkAplicar()">Confirmar</button>
    </div>`;
  abrirModal(html);
}

// Extracción masiva para Seguimiento: sube o pega el correo de confirmación,
// Claude devuelve la lista de identificadores mencionados (Resolución,
// Solicitud o Cubículo) más la fecha del cambio. Se marcan automáticamente los
// checkboxes de las filas VISIBLES (ya filtradas) que coincidan, y se abre el
// mismo modal de "✓ Cambio Efectuado" con la fecha ya precargada — Eduardo
// revisa qué quedó marcado y confirma él mismo, no se guarda solo.
const PROMPT_CCAA_MASIVO=`Extrae de este correo de confirmación de cambio de condición ambiental (cuarentena vegetal SAG) la lista de identificadores de cuarentena mencionados (números de Resolución, de Solicitud, y/o de Cubículo) y la fecha en que se efectuó el cambio. Responde SOLO JSON válido, sin texto adicional, sin backticks:
{"fecha_cambio":"YYYY-MM-DD","identificadores":["1168","271","6.1"]}`;

async function subirDocSeguimientoCCAA() {
  const inp=document.createElement('input'); inp.type='file';
  inp.accept='.pdf,.docx,.doc,.txt,.eml,.jpg,.jpeg,.png,.webp';
  inp.onchange=()=>{ if(inp.files[0]) procesarDocumentoSeguimientoCCAA(inp); };
  inp.click();
}

async function procesarDocumentoSeguimientoCCAA(input) {
  const file=input.files[0]; if(!file) return;
  const apiKey=GS.anthropicKey||localStorage.getItem('anthropic_key')||'';
  if(!apiKey){ setS('Configure la Anthropic API Key en Configuracion.','warn'); goStage('config'); return; }
  setS(`Leyendo ${file.name}...`,'');
  try {
    const b64=await fileToB64(file); const ext=file.name.split('.').pop().toLowerCase();
    let messages;
    if(['jpg','jpeg','png','webp'].includes(ext)){
      const mm={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
      messages=[{role:'user',content:[{type:'image',source:{type:'base64',media_type:mm[ext],data:b64}},{type:'text',text:PROMPT_CCAA_MASIVO}]}];
    } else if(ext==='pdf'){
      messages=[{role:'user',content:[{type:'document',source:{type:'base64',media_type:'application/pdf',data:b64}},{type:'text',text:PROMPT_CCAA_MASIVO}]}];
    } else {
      let txt='';
      if(ext==='docx'&&typeof mammoth!=='undefined'){ const arr=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)); txt=(await mammoth.extractRawText({arrayBuffer:arr.buffer})).value.substring(0,15000); }
      else { try{ txt=decodeURIComponent(escape(atob(b64))).substring(0,15000); }catch(e){ txt=atob(b64).substring(0,15000); } }
      messages=[{role:'user',content:`${PROMPT_CCAA_MASIVO}\n\nCONTENIDO:\n${txt}`}];
    }
    setS('Claude analizando documento...','');
    const resp=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-haiku-4-5-20251001',max_tokens:1500,messages})});
    if(!resp.ok) throw new Error(`API error ${resp.status}`);
    const data=await resp.json();
    const txt2=data.content?.filter(b=>b.type==='text').map(b=>b.text).join('');
    let extracted; try{ extracted=JSON.parse(txt2.replace(/[\s\S]*?(\{[\s\S]*\})[\s\S]*/,'$1')); }catch(e){ throw new Error('No se pudo parsear la respuesta'); }
    const ids = (extracted.identificadores||[]).map(x=>String(x).trim().toLowerCase()).filter(Boolean);
    if(!ids.length){ setS('No se identificaron cuarentenas en el documento.','warn'); return; }

    let marcadas = 0;
    document.querySelectorAll('#seg-tbody tr').forEach(tr => {
      const cb = tr.querySelector('.seg-chk'); if(!cb) return;
      const resRaw = String(cb.dataset.res||'').toLowerCase();
      const resNum = resRaw.replace(/^sol:/,'');
      const cubTxt = (tr.children[3]?.textContent||'').trim().toLowerCase();
      const coincide = ids.some(id => id===resNum || id===resRaw || (cubTxt && id===cubTxt));
      if(coincide){ cb.checked = true; marcadas++; }
    });

    if(!marcadas){ setS('No se encontraron filas visibles que coincidan con lo extraído — revisa filtros/año en Seguimiento.','warn'); return; }
    if(extracted.fecha_cambio) window._segBulkFechaSugerida = fmtD(extracted.fecha_cambio);
    setS(`${marcadas} fila(s) marcada(s) automáticamente desde "${file.name}". Revisa y confirma.`,'ok');
    confirmarSeguimientoBulk('ccaa');
  } catch(e){ setS('Error: '+e.message,'err'); }
}

async function _confirmarSeguimientoBulkAplicar() {
  const tipo = window._segBulkTipo;
  const filas = window._segBulkFilas || [];
  const fechaInput = $('seg-bulk-fecha');
  const statusEl = $('seg-bulk-status');
  const fechaISO = fechaInput ? fechaInput.value : '';
  if (!fechaISO) { if (statusEl) statusEl.innerHTML = '<span style="color:var(--err,#c0392b)">Ingrese una fecha.</span>'; return; }
  const fechaDisplay = fmtDisplay(fechaISO);
  const btn = $('seg-bulk-confirm-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Guardando...'; }
  try {
    await ensureToken();
    const nombreCol = tipo === 'ccaa' ? 'Fecha Real de CCAA' : 'Fecha muestreo/Indexaje';
    const colLetter = await getColumnLetter(SHEET_DETALLE, nombreCol);
    const data = filas.map(fila => ({ range: `${SHEET_DETALLE}!${colLetter}${fila}`, values: [[fechaDisplay]] }));
    // Se trocea de a 200 rangos por llamada para no exceder límites de la API.
    const LOTE = 200;
    for (let i = 0; i < data.length; i += LOTE) {
      const parte = data.slice(i, i + LOTE);
      await fetch(`${BASE_URL}/${GS.sheetId}/values:batchUpdate`,
        { method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ valueInputOption: 'USER_ENTERED', data: parte }) });
    }
    // Refleja en memoria (gsData) para que la tabla se actualice sin recargar todo.
    filas.forEach(fila => {
      const idxGs = fila - 2;
      if (gsData[idxGs]) gsData[idxGs][nombreCol] = fechaDisplay;
    });
    cerrarModal();
    setS(`${tipo === 'ccaa' ? 'Cambio de condiciones' : 'Toma de muestra'} marcado como efectuado en ${filas.length} fila(s).`, 'ok');
    renderSeguimientoTabla();
    try{ if($('seg-panel-prog') && $('seg-panel-prog').style.display!=='none') progRender(); }catch(e){}
    if (tipo !== 'ccaa') setTimeout(()=>{ try{ _ccaaAvisoDesdeFilas(filas); }catch(e){ console.warn('Aviso CCAA', e); } }, 300);
  } catch (e) {
    if (statusEl) statusEl.innerHTML = `<span style="color:var(--err,#c0392b)">Error: ${e.message}</span>`;
    if (btn) { btn.disabled = false; btn.textContent = 'Confirmar'; }
  }
}

// Exporta la tabla visible (ya filtrada) a Excel, mismo patrón que el resto
// del sistema (SheetJS ya cargado globalmente como XLSX).
// Se genera CSV en vez de .xlsx: SheetJS (XLSX) nunca se carga en esta página
// (verificado — no hay <script src> que la traiga), así que depender de ella
// fallaba en silencio. CSV lo abre Excel sin problema y no requiere librerías.
function descargarExcelSeguimiento() {
  // Exporta solo las columnas visibles (incluidas las agregadas desde Detalle), en el orden en pantalla.
  const ocultas = new Set(_segColPrefs().hidden);
  const ths = Array.from(document.querySelectorAll('#seg-thead-row th[data-segcol]'))
    .filter(th => th.dataset.segcol !== 'chk' && !ocultas.has(th.dataset.segcol));
  const claves = ths.map(th => th.dataset.segcol);
  const columnas = ths.map(th => th.dataset.segtitle || _SEG_COLS_BASE_TITULO[th.dataset.segcol] || th.dataset.segcol);
  const filas = Array.from(document.querySelectorAll('#seg-tbody tr')).map(tr => {
    if (!tr.querySelector('td[data-segcol="res"]')) return null;
    return claves.map(k => {
      const td = Array.from(tr.children).find(c => c.dataset.segcol === k);
      return td ? td.textContent.trim() : '';
    });
  }).filter(Boolean);
  if (!filas.length) { setS('No hay filas para exportar.', 'warn'); return; }
  try {
    const esc = v => '"' + String(v||'').replace(/"/g,'""') + '"';
    const lineas = [columnas.map(esc).join(';')].concat(filas.map(f => f.map(esc).join(';')));
    const csv = '\uFEFF' + lineas.join('\r\n'); // BOM para que Excel detecte UTF-8 correctamente
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Seguimiento_Actividades_' + fmtDisplay(new Date()) + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('descargarExcelSeguimiento error:', err);
    setS('No se pudo generar el archivo.', 'err');
  }
}

const _SEV_MAP = {'🔴':'r','🟠':'o','🟡':'y','🟢':'g'};
function _sevDe(p){ const k=String(p||'').slice(0,2); return _SEV_MAP[k]||'r'; }
function _sinSev(p){ const t=String(p||''); return _SEV_MAP[t.slice(0,2)] ? t.slice(2).trim() : t; }

// ── Entrega 2b: menús desplegables, franja de avance I–VII, columnas fijas ──
function ddClose(){ document.querySelectorAll('.dd.open').forEach(d=>{ d.classList.remove('open'); const b=d.querySelector('[aria-expanded]'); if(b) b.setAttribute('aria-expanded','false'); }); }
function ddToggle(btn,ev){ if(ev) ev.stopPropagation(); const d=btn.closest('.dd'); const abierto=d.classList.contains('open'); ddClose(); if(!abierto){ d.classList.add('open'); btn.setAttribute('aria-expanded','true'); } }
document.addEventListener('click',e=>{ if(!e.target.closest('.dd')) ddClose(); });
document.addEventListener('keydown',e=>{ if(e.key==='Escape') ddClose(); });
const _ROM=['','I','II','III','IV','V','VI','VII'];
const _ETAPA_NOM=['','Solicitud','Resolución','Ingreso ECA','Análisis','Cobro','Recuento','Término'];
function _limpiarEtapaActual(){
  const n=(typeof currentStage!=='undefined')?currentStage:null;
  if(typeof n==='number' && n>=1 && n<=7) limpiarEtapa(n);
  else setS('Abra una etapa (I–VII) para limpiarla.','warn');
}
function _unsavedTxt(){
  const el=document.getElementById('unsaved-txt'); if(!el) return;
  const et=[..._dirtyStages].filter(n=>typeof n==='number').sort((a,b)=>a-b).map(n=>_ROM[n]);
  el.textContent='Cambios sin guardar'+(et.length?' · '+et.join(', '):'');
}
function renderEtapasBar(){
  const bar=document.getElementById('etapas-bar'); if(!bar) return;
  const st=(typeof currentStage!=='undefined')?currentStage:null;
  const on=typeof st==='number' && st>=1 && st<=7;
  bar.classList.toggle('on',on);
  const li=document.getElementById('dd-limpiar'); if(li) li.disabled=!on;
  if(!on) return;
  const txt={ok:'Completa',warn:'Incompleta',empty:'Sin datos',dirty:'Cambios sin guardar'};
  let h='';
  for(let n=1;n<=7;n++){
    const d=document.getElementById('dot-'+n);
    const cls=d?String(d.className).replace('sb-dot','').trim():'empty';
    const k=cls.includes('dirty')?'dirty':cls.includes('ok')?'ok':cls.includes('warn')?'warn':'empty';
    const tip=(d&&d.title)||txt[k];
    h+=`<button type="button" class="eb-i ${k}${n===st?' cur':''}" onclick="goStage(${n})" title="${String(tip).replace(/"/g,'&quot;')}"${n===st?' aria-current="step"':''}>`
      +`<span class="eb-n">${_ROM[n]} · ${_ETAPA_NOM[n]}</span><span class="eb-s"><span class="eb-d"></span>${txt[k]}</span></button>`;
  }
  bar.innerHTML=h;
}
function _anTabCount(idx, rows){
  const tab=document.querySelectorAll('#tabs-4 .tab')[idx]; if(!tab) return;
  if(!tab.dataset.base) tab.dataset.base=tab.textContent.trim();
  const r=(rows||[]).filter(a=>a.patogeno||a.especie);
  const con=r.filter(a=>String(a.resultado||'').trim()).length;
  tab.innerHTML=tab.dataset.base+(r.length?` <span class="tab-n${con===r.length?' done':''}">${con}/${r.length}</span>`:'');
}
function _anSticky(tblId){
  const t=document.getElementById(tblId); if(!t) return;
  const apply=()=>{
    const th1=t.querySelector('thead th'); if(!th1) return;
    const w=th1.getBoundingClientRect().width;
    t.querySelectorAll('tr').forEach(tr=>{
      const c=tr.children; if(c.length<2) return;
      c[0].classList.add('stk'); c[0].style.left='0px';
      c[1].classList.add('stk','stk2'); c[1].style.left=w+'px';
    });
  };
  apply();
  if(window.ResizeObserver && !t._stkRO){ t._stkRO=new ResizeObserver(apply); const th1=t.querySelector('thead th'); if(th1) t._stkRO.observe(th1); }
  const tb=t.tBodies[0]; if(tb && window.MutationObserver && !t._stkMO){ t._stkMO=new MutationObserver(apply); t._stkMO.observe(tb,{childList:true}); }
}

// ── Entrega 2c: revisión de cambios antes de guardar e historial campo a campo ──
// Compara (1) lo que hay HOY en la hoja Detalle con lo que se va a escribir, y
// (2) lo que había al cargar el registro con lo que hay hoy (cambios hechos
// por otra persona o por la bitácora de voz mientras se editaba).
// Los cambios aplicados se registran en la pestaña «HistorialCambios»
// (una fila por campo). No usa HistorialEventos porque esa pestaña alimenta
// el Seguimiento del portal de importadores.
const SHEET_CAMBIOS = 'HistorialCambios';
const CAMBIOS_HEADERS = ['Fecha Hora','Solicitud','Res.','Importador','Fila','Campo','Antes','Después','Usuario','Motivo'];
const _DIFF_IGNORAR = new Set(['Fecha Último Evento SAG','Tipo Último Evento SAG','#']);
function _dNorm(v){
  let t=String(v==null?'':v).trim().replace(/^'/,'').replace(/\s+/g,' ');
  let m=t.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/); if(m) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;
  m=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if(m) return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  if(/^\d{1,3}(\.\d{3})+$/.test(t)) t=t.replace(/\./g,'');
  if(/^(true|false)$/i.test(t)) t=t.toUpperCase();
  return t;
}
function _dKey(r){ return [_dNorm(r['Análisis']),_dNorm(r['Especie Análisis']||r['Especie']),_dNorm(r['Patógenos'])].join(' · ').replace(/^( · )+|( · )+$/g,'') || 'Registro'; }
function _dIndex(rows){
  const out=new Map(), cnt={};
  (rows||[]).forEach(r=>{ const k=_dKey(r); cnt[k]=(cnt[k]||0)+1; out.set(cnt[k]>1?`${k} (${cnt[k]})`:k, r); });
  return out;
}
// Devuelve [{fila, campo, antes, despues}] — fila '' = dato común del registro
function _diffRegistro(oldRows, newRows, cols){
  oldRows=oldRows||[]; newRows=newRows||[];
  const campos=(cols&&cols.length?cols:[...new Set([...oldRows,...newRows].flatMap(r=>Object.keys(r)))]).filter(c=>c&&!_DIFF_IGNORAR.has(c));
  const out=[], comunes=new Set();
  if(oldRows.length && newRows.length){
    campos.forEach(c=>{
      const o=new Set(oldRows.map(r=>_dNorm(r[c]))), n=new Set(newRows.map(r=>_dNorm(r[c])));
      if(o.size===1 && n.size===1){ comunes.add(c); const a=[...o][0], b=[...n][0]; if(a!==b) out.push({fila:'',campo:c,antes:a,despues:b}); }
    });
  }
  const io=_dIndex(oldRows), inn=_dIndex(newRows);
  inn.forEach((r,k)=>{
    const o=io.get(k);
    if(!o){ if(oldRows.length) out.push({fila:k,campo:'(fila agregada)',antes:'',despues:''}); return; }
    campos.forEach(c=>{ if(comunes.has(c)) return; const a=_dNorm(o[c]), b=_dNorm(r[c]); if(a!==b) out.push({fila:k,campo:c,antes:a,despues:b}); });
  });
  io.forEach((r,k)=>{ if(!inn.has(k) && newRows.length) out.push({fila:k,campo:'(fila eliminada)',antes:'',despues:''}); });
  return out;
}
function _filasHojaRegistro(all, res, nsol, saveYear){
  const hdr=(all[0]||[]).map(h=>String(h).trim());
  const iRes=hdr.indexOf('Res.'), iSol=hdr.indexOf('Solicitud'), iFRes=hdr.indexOf('Fecha Res.');
  const yr=x=>{ const m=String(x||'').trim().match(/(\d{4})\s*$/)||String(x||'').match(/^(\d{4})-/); return m?m[1]:''; };
  const out=[];
  all.slice(1).forEach(row=>{
    const rRes=String(row[iRes]||'').trim(), rSol=String(row[iSol]||'').trim(), rYear=yr(row[iFRes]);
    const ok = res ? ((rRes===res && (!saveYear||!rYear||rYear===saveYear)) || (!rRes && rSol===String(nsol)))
                   : (rSol===String(nsol) && !rRes);
    if(ok){ const o={}; hdr.forEach((h,i)=>{ o[h]=row[i]==null?'':(_ESP_COLS.has(h)?_espNorm(row[i]):row[i]); }); out.push(o); }
  });
  return {hdr, rows:out};
}
function _escD(t){ return String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function _dVer(t){ const m=String(t||'').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m?`${m[3]}-${m[2]}-${m[1]}`:String(t||''); }
function _tablaCambios(lista, max){
  const celda=(t,fila)=> t ? _escD(_dVer(t)) : (fila ? '—' : '<span class="dif-v">vacío</span>');
  const filas=lista.slice(0,max).map(d=>{ const f=/^\(fila/.test(d.campo);
    return `<tr><td>${_escD(d.fila||'Registro')}</td><td>${_escD(d.campo)}</td>`+
    `<td class="dif-a">${celda(d.antes,f)}</td><td class="dif-b">${celda(d.despues,f)}</td></tr>`; }).join('');
  const mas=lista.length>max?`<div class="dif-mas">y ${lista.length-max} cambio(s) más</div>`:'';
  return `<div class="dif-wrap"><table class="dif"><thead><tr><th>Fila</th><th>Campo</th><th>Antes</th><th>Después</th></tr></thead><tbody>${filas}</tbody></table></div>${mas}`;
}
function showModalHtml(t,html,fn,lbl,cls){
  $('m-t').textContent=t; $('m-b').innerHTML=html;
  const btn=$('m-ok'); btn.style.display=''; btn.textContent=lbl||'OK'; btn.className='btn '+(cls||'btn-nv'); btn.disabled=false;
  btn.onclick=fn; const m=$('modal'); try { _modalFlotante(false); } catch(e){} m.classList.add('open','wide');
}
async function _revisarCambiosAntesDeGuardar(existing, rows, res, nsol, imp, guardar){
  const reg=res?('Res. '+res):('Solicitud '+nsol);
  let actuales=existing, externos=[], leida=false, hdr=[];
  try{
    setS('Comparando con la planilla…','');
    const all=await fetchAllRows();
    const yr=(String(rows[0]?.['Fecha Res.']||'').match(/(\d{4})\s*$/)||[])[1]||'';
    const f=_filasHojaRegistro(all,res,nsol,yr); hdr=f.hdr;
    if(f.rows.length){ actuales=f.rows; leida=true; externos=_diffRegistro(existing, actuales, hdr); }
  }catch(e){ console.warn('No se pudo releer la planilla para comparar:', e); }
  const cambios=_diffRegistro(actuales, rows, hdr.length?hdr:null);
  let html=`<p style="margin:0 0 10px">Se actualizará <strong>${_escD(reg)}</strong>.</p>`;
  if(externos.length){
    html+=`<div class="dif-alerta"><strong>El registro cambió en la planilla desde que lo abrió.</strong> Otra persona o la bitácora por voz modificó ${externos.length} dato(s). Si guarda ahora, se reemplazan por lo que muestra el formulario:</div>`+_tablaCambios(externos,15);
    html+=`<p style="margin:10px 0 4px;font-weight:600;color:#0F172A">Cambios que se aplicarán</p>`;
  }
  if(cambios.length) html+=_tablaCambios(cambios,60);
  else html+=`<p style="color:var(--g600)">No hay diferencias con lo guardado en la planilla.</p>`;
  if(!leida) html+=`<p class="dif-mas">No se pudo releer la planilla; la comparación usa los datos cargados al abrir el registro.</p>`;
  html+=`<label class="dif-mot">Motivo del cambio <span>(opcional, queda en el historial)</span><input id="dif-motivo" type="text" maxlength="200"></label>`;
  setS('','');
  showModalHtml('Revisar cambios antes de guardar', html, async()=>{
    const motivo=(document.getElementById('dif-motivo')||{}).value||'';
    closeModal();
    await guardar();
    _registrarCambios(nsol,res,imp,cambios,motivo);
  }, externos.length?'Guardar de todas formas':'Guardar', externos.length?'btn-danger':'btn-nv');
}
let _cambiosTabOk=false;
async function _registrarCambios(nsol,res,imp,cambios,motivo){
  if(!cambios||!cambios.length) return;
  try{
    if(!_cambiosTabOk){
      const meta=await (await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`)).json();
      if(!(meta.sheets||[]).some(x=>x.properties?.title===SHEET_CAMBIOS)){
        await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,{method:'POST',headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
          body:JSON.stringify({requests:[{addSheet:{properties:{title:SHEET_CAMBIOS}}}]})});
        await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_CAMBIOS}!A1?valueInputOption=RAW`,{method:'PUT',headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
          body:JSON.stringify({values:[CAMBIOS_HEADERS]})});
      }
      _cambiosTabOk=true;
    }
    const usuario=await _obtenerUsuarioActual(); const ts=_nowStrSAG();
    const vals=cambios.slice(0,400).map(d=>[ts,String(nsol||''),res||'',imp||'',d.fila||'Registro',d.campo,_dVer(d.antes).slice(0,500),_dVer(d.despues).slice(0,500),usuario||'',motivo||'']);
    await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_CAMBIOS}!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {method:'POST',headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},body:JSON.stringify({values:vals})});
  }catch(e){ console.warn('No se pudo registrar en HistorialCambios:', e); }
}

// Filas sin folio/correlativo/informe: el Resultado se limpia, salvo «N/A» con Estado «Sin síntomas»
function _naSinSint(x, r){
  const e=String(x['Estado Análisis']||x['Estado Analisis']||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  return (String(r||'').trim()==='N/A' && e==='sin sintomas') ? 'N/A' : '';
}

// ── Entrega 3b: Búsqueda (Expedientes / Filas de análisis / Informes) ──
let _pbQ = '', _pbTimer = null, _histPage = 0;
const _HIST_PAG = 200;
let _pbTxtCache = null, _pbTxtSrc = null;
function _pbNorm(t){ return String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); }
function _pbTextoIdx(){
  if(_pbTxtCache && _pbTxtSrc===gsData) return _pbTxtCache;
  const m=new Map();
  (gsData||[]).forEach(x=>{
    const res=String(x['Res.']||'').trim(), sol=String(x['Solicitud']||'').trim();
    const k=res||('__sinres__'+sol);
    const t=[x['Importador'],x['Especie'],x['Variedades'],x['Origen'],x['Status'],x['Proveedor'],x['Cubículo'],x['Cubículo2'],x['Patógenos']].join(' ');
    m.set(k,(m.get(k)||'')+' '+t);
  });
  m.forEach((v,k)=>m.set(k,_pbNorm(v)));
  _pbTxtCache=m; _pbTxtSrc=gsData; return m;
}
function _pbFiltrarTexto(arr){
  const q=_pbQ; if(!q) return arr;
  const idx=_pbTextoIdx();
  const terms=_pbNorm(q).split(/\s+/).filter(Boolean);
  return arr.filter(r=>{
    const res=String(r['Res.']||'').trim(), sol=String(r['Solicitud']||'').trim();
    if(/^\d+$/.test(q)) return res===q || sol===q;
    const t=(idx.get(res||('__sinres__'+sol))||'')+' '+_pbNorm(res+' '+sol+' '+r['Importador']+' '+r['Especie']);
    return terms.every(w=>t.includes(w));
  });
}
function _pbBuscarYa(){ clearTimeout(_pbTimer); _pbQ=String(($('pb-q')||{}).value||'').trim(); buscarPanelDefault(); }
function _pbBuscarDiferido(){ clearTimeout(_pbTimer); _pbTimer=setTimeout(_pbBuscarYa, 220); }
function _pbDesde(v){ _panelYearFilter = (v==='' ? null : parseInt(v,10)); buscarPanelDefault(); }
function _pbDesdeOpciones(){
  const sel=$('pb-desde'); if(!sel || !Array.isArray(gsData) || !gsData.length) return;
  const ys=new Set(); gsData.forEach(r=>{ const m=String(r['Fecha Res.']||r['Fecha Solicitud']||'').match(/(\d{4})/); if(m) ys.add(+m[1]); });
  const lista=[...ys].filter(y=>y>2000).sort((a,b)=>a-b); if(!lista.length) return;
  const act=_panelYearFilter!=null ? _panelYearFilter : _anioDesde();
  const html=lista.map(y=>`<option value="${escA(y)}">Desde ${y}</option>`).join('')+'<option value="0">Todos los años</option>';
  if(sel.dataset.h!==html){ sel.innerHTML=html; sel.dataset.h=html; }
  sel.value = act===0 ? '0' : String(lista.includes(act) ? act : (lista.find(y=>y>=act)||0));
}
function _pbInfo(nExp, nFilas, minYear){
  const el=$('pb-info'); if(!el) return;
  const f=n=>Number(n).toLocaleString('es-CL');
  let t=`<b>${f(nExp)}</b> expediente${nExp===1?'':'s'}`;
  if(nFilas!=null) t+=` · <b>${f(nFilas)}</b> filas de análisis en la hoja`;
  if(_pbQ) t+=' · búsqueda en todos los años';
  else if(minYear) t+=` · desde ${minYear}`;
  const nf=Object.values(window._panelColFilters||{}).filter(v=>v&&v.length).length;
  if(nf) t+=` · ${nf} filtro${nf>1?'s':''} de columna`;
  el.innerHTML=t;
}
function _pbAvToggle(){ const p=$('pb-av'), b=$('pb-av-btn'); if(!p) return; p.hidden=!p.hidden; if(b) b.setAttribute('aria-expanded', String(!p.hidden)); }
function _histIr(d){ _histPage=Math.max(0,_histPage+d); renderHist(_histAllRows); const w=$('hist-table-wrap'); if(w) w.scrollTop=0; }
function _segTab(k){
  if(!$('seg-panel-act')||!$('seg-panel-pend')) return;
  ['act','pend','prog'].forEach(x=>{ const el=$('seg-panel-'+x); if(el) el.style.display = x===k ? '' : 'none'; $('seg-tab-'+x)?.classList.toggle('active', x===k); });
  const acc=document.querySelector('#stage-seguimiento .sec-actions'); if(acc) acc.style.visibility = k==='act' ? '' : 'hidden';
  if(k==='pend') initPendientes();
  if(k==='prog') progRender();
}
function _xlsxDescargar(cols, filas, hoja, archivo){
  if(typeof XLSX==='undefined'){ setS('No se pudo cargar el generador de Excel.','err'); return; }
  const ws=XLSX.utils.aoa_to_sheet([cols, ...filas.map(f=>f.map(v=>v==null?'':v))]);
  ws['!cols']=cols.map((c,i)=>({wch:Math.min(40,Math.max(String(c).length, ...filas.slice(0,300).map(f=>String(f[i]==null?'':f[i]).length))+2)}));
  ws['!autofilter']={ref:ws['!ref']};
  const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, hoja.slice(0,31));
  XLSX.writeFile(wb, archivo+'.xlsx');
}

// ── Entrega 3a: Seguimiento, Alertas y año por defecto ──
let _segR = '', _alTipo = '', _alSev = '';
function _anioDesde(){ try{ const v=parseInt(localStorage.getItem('eca_anio_desde')||'',10); return v>2000?v:2023; }catch(e){ return 2023; } }
function _segRapido(btn){ _segR=btn.dataset.r||''; document.querySelectorAll('.seg-rapido .chip-f').forEach(b=>b.classList.toggle('on',b===btn)); renderSeguimientoTabla(); }
function _segPasaRapido(c, m){
  if(!_segR) return true;
  const hoy=new Date(); const iso=d=>d.toISOString().slice(0,10);
  const h=iso(hoy), h7=iso(new Date(hoy.getTime()+7*864e5)), mes=h.slice(0,7);
  const abierto=x=>x && !/confirm|realiz/i.test(String(x.kind||''));
  const venc=(c&&c.kind==='vencida')||(m&&m.kind==='vencido');
  if(_segR==='venc') return venc;
  const enRango=(x,a,b)=>abierto(x)&&x.fechaISO&&x.fechaISO>=a&&x.fechaISO<=b;
  if(_segR==='prox7') return enRango(c,h,h7)||enRango(m,h,h7);
  if(_segR==='mes') return venc||(abierto(c)&&String(c.fechaISO||'').slice(0,7)===mes)||(abierto(m)&&String(m.fechaISO||'').slice(0,7)===mes);
  return true;
}
function _segAniosOpciones(){
  const sel=document.getElementById('seg-anio'); if(!sel || sel.dataset.ok || !Array.isArray(gsData) || !gsData.length) return;
  const ys=new Set(); gsData.forEach(r=>{ const m=String(r['Fecha Res.']||r['Fecha Solicitud']||'').match(/(\d{4})/); if(m) ys.add(+m[1]); });
  const lista=[...ys].filter(y=>y>2000).sort((a,b)=>a-b); if(!lista.length) return;
  const def=_anioDesde();
  sel.innerHTML=lista.map(y=>`<option value="${escA(y)}"${y===def?' selected':''}>Desde ${y}</option>`).join('')+'<option value="0">Todos los años</option>';
  if(!lista.includes(def)) sel.value=String(lista.find(y=>y>=def)||0);
  sel.dataset.ok='1';
}
function _segSelSync(){
  const n=document.querySelectorAll('.seg-chk:checked').length;
  const bar=document.getElementById('seg-sel-bar'); if(bar) bar.classList.toggle('on',n>0);
  const t=document.getElementById('seg-sel-n'); if(t) t.textContent=n+(n===1?' fila marcada':' filas marcadas');
}
document.addEventListener('change',e=>{ if(e.target && (e.target.classList?.contains('seg-chk') || e.target.id==='seg-chk-all')) setTimeout(_segSelSync,0); });
async function _abrirRegistro(res, anio, sol){
  const r=document.getElementById('abf-res'), s2=document.getElementById('abf-sol'), y=document.getElementById('abf-anio');
  if(!r||!s2||!y) return;
  r.value=res||''; s2.value=res?'':(sol||''); y.value=anio||'';
  goStage(1);
  try{ await cargarDesdeBarra(); }catch(e){ setS('No se pudo abrir el registro.','warn'); }
}
function _alSetTipo(t){ _alTipo=t; renderAlertsStage(); }
function _alSetSev(k){ _alSev=(_alSev===k?'':k); renderAlertsStage(); }
function _alSelSync(){
  const n=document.querySelectorAll('.al-ccaa-chk:checked').length;
  const b=document.getElementById('al-ccaa-btn'); if(b) b.disabled=!n;
  const t=document.getElementById('al-sel-n'); if(t) t.textContent=n?(n+' CCAA marcada(s)'):'Marque filas CCAA para solicitar el cambio';
}
function _alAbrir(i){
  const a=(window._alListaCache||[])[i]; if(!a) return;
  let anio='';
  if(a.resolucion){ const r=gsData.find(x=>String(x['Res.']||'').trim()===String(a.resolucion).trim() && (!a.solicitud || String(x['Solicitud']||'').trim()===String(a.solicitud).trim()));
    const m=String(r?.['Fecha Res.']||'').match(/(\d{4})\s*$/); anio=m?m[1]:''; }
  _rzAbrirAlerta(a, anio);
}
function _alDescartar(i, dias){
  const a=(window._alListaCache||[])[i]; if(!a) return;
  const k=_alertDiscardKey(a);
  if(!dias && !confirm('¿Descartar esta alerta? Podrá restaurarla desde «Descartadas».')) return;
  descartarAlerta(k, dias||undefined);
}
// Año por defecto (Configuración) aplicado a los filtros que parten en 2023
function _aplicarAnioDesde(){
  const y=String(_anioDesde());
  ['al-year-filter','cap-anio','pb-year-filter'].forEach(id=>{ const e=document.getElementById(id); if(e && (!e.value || e.value==='2023')) e.value=y; });
  const cfg=document.getElementById('cfg-anio-desde'); if(cfg) cfg.value=y;
}
function guardarAnioDesde(){
  const v=parseInt((document.getElementById('cfg-anio-desde')||{}).value||'',10);
  if(!(v>2000)){ setS('Ingrese un año válido.','warn'); return; }
  try{ localStorage.setItem('eca_anio_desde',String(v)); }catch(e){}
  ['al-year-filter','cap-anio','pb-year-filter'].forEach(id=>{ const e=document.getElementById(id); if(e) e.value=String(v); });
  const sel=document.getElementById('seg-anio'); if(sel){ delete sel.dataset.ok; }
  setS('Año por defecto guardado: '+v+'.','ok');
}
document.addEventListener('DOMContentLoaded',_aplicarAnioDesde);
function renderAlertsStage() {
  const fa   = filteredAlerts();
  const venc = fa.filter(a => a.severity === 'vencido');
  const prox = fa.filter(a => a.severity === 'proximo');
  const pend = fa.filter(a => a.severity === 'pendiente');
  const all  = [...venc, ...prox, ...pend];

  renderCondPendientesLista(all);

  const cc = document.getElementById('al-cards-container');
  if (!cc) return;

  // Grilla por cubículo (una sola vez; antes se dibujaba dos veces)
  renderInvernaderoGrid();
  if (!all.length) {
    renderIncoming();
    return;
  }

  renderIncoming();
}

// Lista plana y visible de TODAS las actividades pendientes (CCAA, Muestreo,
// Envío Lab, etc., cualquier tag activo), con checkbox solo en las filas CCAA
// (única acción con correo automático por ahora). Se muestra al tope del stage
// de Alertas, siempre visible, sin depender de abrir ningún modal.
function _condPendMarcarTodas(marcar) {
  document.querySelectorAll('.cond-pend-chk').forEach(c => { c.checked = !!marcar; });
}

// Texto de actividad explícito por fila:
// - CCAA: indica a qué condición hay que cambiar (Virus/Hongo/Bacteria/Normal),
//   no solo "CCAA vencida/próxima" — es el dato que realmente hace falta ver
//   de un vistazo para decidir el correo.
// - Otros tags: agrega tipo de análisis y especie como contexto, cuando existan.
function _spsAccionHtml(a) {
  const it = a.spsItem;
  const rec = it.rec ? ` · ${it.nRec} recordatorio${it.nRec>1?'s':''} enviado${it.nRec>1?'s':''}, último ${_msDDMMYYYY(it.rec)}` : ' · sin recordatorios enviados';
  return `SPS N° ${spsNumHtml(it.sps)} sin pago — <b>${it.dias} días</b> desde el aviso (${_msDDMMYYYY(it.aviso)})` +
    `<div class="al-sub">${esc(it.tipoTxt)}${rec}</div>`;
}
function _condPendActionText(a) {
  if (a.tag === 'CCAA') {
    const condReq = _condCondicionRequerida(a.analysis) || '';
    if (condReq) {
      const verbo = a.severity === 'vencido' ? 'Cambio vencido a' : 'Próximo cambio a';
      return `${verbo} Condiciones de ${condReq}` + (a.analysis ? ` (${a.analysis})` : '');
    }
  }
  const ctx = [a.analysis, a.esp].filter(Boolean).join(' · ');
  return a.action + (ctx ? ` — ${ctx}` : '');
}

function renderCondPendientesLista(all) {
  const el = document.getElementById('cond-pendientes-container');
  if (!el) return;
  if (!all || !all.length) { el.innerHTML = '<div class="al-vacio">Sin alertas activas.</div>'; return; }
  const tipos = {}; all.forEach(a => { tipos[a.tag] = (tipos[a.tag]||0) + 1; });
  if (_alTipo && !tipos[_alTipo]) _alTipo = '';
  const sevN = { vencido:0, proximo:0, pendiente:0 }; all.forEach(a => { if (sevN[a.severity]!=null) sevN[a.severity]++; });
  const items = all.filter(a => (!_alTipo || a.tag === _alTipo) && (!_alSev || a.severity === _alSev)).sort((a, b) => {
    const rank = s => s === 'vencido' ? 0 : s === 'proximo' ? 1 : 2;
    if (rank(a.severity) !== rank(b.severity)) return rank(a.severity) - rank(b.severity);
    const da = a.days === null ? 999 : a.days, db = b.days === null ? 999 : b.days;
    return da - db;
  });
  const sevLabel = { vencido: 'Vencida', proximo: 'Próxima', pendiente: 'Revisar' };
  const IC = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  window._alListaCache = items;
  const rows = items.map((a, i) => {
    const daysTxt = a.monthsLeft != null ? `faltan ${a.monthsLeft} mes(es)`
      : a.days === null ? '' : a.days <= 0 ? `hace ${Math.abs(a.days)} día(s)` : `en ${a.days} día(s)`;
    const condReqAlerta = a.tag === 'CCAA' ? (_condCondicionRequerida(a.analysis) || '') : '';
    const chk = (a.tag === 'CCAA' && a.solicitud && condReqAlerta)
      ? `<input type="checkbox" class="al-ccaa-chk cond-pend-chk" aria-label="Incluir en correo de cambio de condiciones" data-sol="${String(a.solicitud).replace(/"/g,'&quot;')}" data-res="${String(a.resolucion||'').replace(/"/g,'&quot;')}" data-cond="${condReqAlerta}" onchange="_alSelSync()">`
      : '';
    return `<tr>
      <td style="text-align:center">${chk}</td>
      <td style="white-space:nowrap;font-family:var(--mono);font-size:12px;color:var(--g600)">${a.tag}</td>
      <td>${a.spsItem ? _spsAccionHtml(a) : _condPendActionText(a)}</td>
      <td><a href="#" class="lnk-reg" onclick="event.preventDefault();_alAbrir(${i})">${escA(a.reg)}</a><div class="al-sub">${escA(a.imp)}</div></td>
      <td style="white-space:nowrap"><span class="sev-txt ${a.severity}">${sevLabel[a.severity]||a.severity}</span><div class="al-sub">${daysTxt}</div></td>
      <td style="white-space:nowrap;text-align:right">
        ${a.spsItem ? `<button class="btn btn-nv btn-sm" title="Redactar recordatorio de pago (Outlook)" onclick="_spsAlRecordar(${i})">${IC('mail')}Notificar</button> ` : ''}
        <button class="btn-ic" title="Posponer 7 días" aria-label="Posponer 7 días" onclick="_alDescartar(${i},7)">${IC('clock')}</button>
        <button class="btn-ic" title="Descartar" aria-label="Descartar" onclick="_alDescartar(${i},0)">${IC('x')}</button>
      </td>
    </tr>`;
  }).join('');
  const chipTipo = Object.keys(tipos).sort().map(t => `<button type="button" class="chip-f${_alTipo===t?' on':''}" onclick="_alSetTipo(${jsq(t)})">${escA(t)} <span>${tipos[t]}</span></button>`).join('');
  const kpi = (k, lbl) => `<button type="button" class="al-kpi ${k}${_alSev===k?' on':''}" onclick="_alSetSev(${jsq(k)})"><span>${lbl}</span><b>${sevN[k]}</b></button>`;
  el.innerHTML = `
    <div class="al-kpis">${kpi('vencido','Vencidas')}${kpi('proximo','Próximas')}${kpi('pendiente','Revisar')}</div>
    <div class="al-lista">
      <div class="al-lista-h">
        <div class="al-chips"><button type="button" class="chip-f${!_alTipo?' on':''}" onclick="_alSetTipo('')">Todos <span>${all.length}</span></button>${chipTipo}</div>
        <div class="al-acc">
          <span id="al-sel-n" class="al-sub"></span>
          <button class="btn btn-nv btn-sm" id="al-ccaa-btn" onclick="enviarCorreoCCAAAlertas()" disabled>${IC('mail')}Solicitar cambio de condiciones</button>
        </div>
      </div>
      <div class="al-scroll">
        <table class="tbl">
          <thead><tr>
            <th style="width:36px;text-align:center"><input type="checkbox" aria-label="Marcar todas las CCAA" onchange="_condPendMarcarTodas(this.checked);_alSelSync()"></th>
            <th>Tipo</th><th>Actividad</th><th>Expediente</th><th>Plazo</th><th style="width:150px"></th>
          </tr></thead>
          <tbody>${rows || '<tr><td colspan="6" class="al-vacio">Sin alertas para este filtro.</td></tr>'}</tbody>
        </table>
      </div>
    </div>`;
  _alSelSync();
}

// ── Panel oscuro navy/gold — resumen ejecutivo de alertas ──
// Habilita/actualiza el botón de envío según cuántas alertas CCAA estén
// marcadas en el panel de Vigilancia Activa.
function actualizarBotonEnvioCondiciones() {
  const n = document.querySelectorAll('.al-ccaa-chk:checked').length;
  const btn = document.getElementById('btn-enviar-condiciones-alertas');
  if (!btn) return;
  btn.disabled = n === 0;
  btn.style.opacity = n === 0 ? '.4' : '1';
  btn.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-mail"/></svg> ' + (n === 0 ? 'Enviar cambio de condiciones' : `Enviar cambio de condiciones (${n})`);
}

// Construye _condItems SOLO a partir de las alertas CCAA marcadas en
// Vigilancia Activa (en vez de escanear todo gsData como abrirModalCondiciones)
// y abre el mismo modal/flujo ya existente — reutiliza _renderCondTabla,
// enviarCambioCondiciones y el backend 'solicitarCambioCondiciones' sin
// duplicar lógica.
function abrirModalCondicionesDesdeAlertas() {
  const keys = Array.from(document.querySelectorAll('.al-ccaa-chk:checked')).map(cb => cb.dataset.key);
  if (!keys.length) { setS('Seleccione al menos una alerta CCAA.', 'warn'); return; }

  const grupos = {};
  keys.forEach(key => {
    let rows;
    if (key.startsWith('|sol:')) {
      const sol = key.replace('|sol:', '');
      rows = gsData.filter(r => String(r['Solicitud'] || '').trim() === sol);
    } else {
      const resNum = key.replace('Res.', '').split('/')[0].trim();
      rows = gsData.filter(r => String(r['Res.'] || '').trim() === resNum);
    }
    rows.forEach((r, idx0) => {
      const codigo = _condCodigoAnalisis(r);
      const requerida = _condCondicionRequerida(codigo);
      if (!requerida) return;
      const nsol = String(r['Solicitud']||'').trim();
      if (!nsol) return;
      const idx = gsData.indexOf(r);
      const guardada = _condActualGuardada(r);
      const actualLabel = _condActualRegistro(String(r['Res.']||'').trim(), String(r['Solicitud']||'').trim());
      const especie = String(r['Especie']||'').trim();
      const gkey = nsol + '|' + requerida;
      if (!grupos[gkey]) {
        grupos[gkey] = {
          filas: [], solicitud: nsol,
          resolucion: String(r['Res.']||'').trim(),
          anioRes: fmtD(r['Fecha Res.']||'').substring(0,4),
          cubiculo: String(r['Cubículo']||r['Cubiculo']||'').trim(),
          especies: [], condicionActual: actualLabel, condicionRequerida: requerida,
          fija: !COND_AMBIENTAL_EDITABLES.includes(requerida), yaCumplida: true
        };
      }
      const g = grupos[gkey];
      g.filas.push(idx + 2);
      if (especie && g.especies.indexOf(especie) === -1) g.especies.push(especie);
      if (actualLabel !== requerida) g.yaCumplida = false;
    });
  });

  _condItems = Object.values(grupos);
  if (!_condItems.length) { setS('Las alertas seleccionadas no tienen análisis elegibles para cambio de condiciones.', 'warn'); return; }
  _renderCondTabla();
  $('modal-cond').classList.add('open');
}


function toggleInv(n) {
  const rows   = document.getElementById('inv-rows-' + n);
  const toggle = document.querySelector('#inv-section-' + n + ' .inv-toggle');
  if (!rows) return;
  const isCollapsed = rows.classList.contains('collapsed');
  rows.classList.toggle('collapsed', !isCollapsed);
  if (toggle) toggle.classList.toggle('collapsed', !isCollapsed);
}

function renderIncoming() {
  const ic = document.getElementById('al-incoming-container');
  if (!ic) return;

  const today = new Date(); today.setHours(0,0,0,0);
  const limit = new Date(today); limit.setDate(limit.getDate() + 14);

  // Deduplicate by registration key
  const seen = new Set();
  const incoming = [];

  gsData.forEach(row => {
    const fechaAsig = String(row['Fecha Ing. Asignada'] || '').trim();
    if (!fechaAsig) return;
    const d = parseDate(fechaAsig);
    if (!d || d < today || d > limit) return;

    const key = regLabel(row);
    if (seen.has(key)) return;
    seen.add(key);

    const cub = String(row['Cubículo'] || row['Cubiculo'] || '').trim();
    const imp = String(row['Importador'] || '').trim();
    const esp = String(row['Especie'] || '').trim();
    const rec = String(row['Fecha Recepcion'] || '').trim();

    // Collect analysis types for this reg
    const anTypes = new Set();
    gsData.filter(r => regLabel(r) === key).forEach(r => {
      const t = String(r['Análisis'] || r['Analisis'] || '').toUpperCase().trim();
      if (AN_TYPE_LABEL[t]) anTypes.add(AN_TYPE_LABEL[t]);
    });

    const dateFormatted = d.toLocaleDateString('es-CL', { day:'numeric', month:'short' });

    incoming.push({ key, reg: key, imp, cub, esp, date: dateFormatted, anTypes: [...anTypes], recepcionada: !!rec });
  });

  if (!incoming.length) { ic.innerHTML = ''; return; }

  const cards = incoming.map(r => `
    <div class="al-inc-card" onclick="goStageFromAlert(${jsq(r.key)})">
      <div class="al-inc-top">
        <span class="al-inc-reg">${escA(r.reg)}</span>
        <span class="al-inc-date">Ing. ${r.date}</span>
      </div>
      <div class="al-inc-imp">${escA(r.imp) || '—'}</div>
      <div class="al-inc-esp">${escA(r.esp) || '—'}</div>
      <div class="al-inc-footer">
        ${r.cub ? `<span class="al-inc-pill">Cub. ${escA(r.cub)}</span>` : '<span class="al-inc-pill-g">Sin cubículo</span>'}
        ${r.anTypes.map(t => `<span class="al-inc-pill-g">${t}</span>`).join('')}
      </div>
    </div>`).join('');

  ic.innerHTML = `
    <div class="al-incoming">
      <div class="al-incoming-header">
        <span class="al-incoming-title">Por ingresar — próximas 2 semanas</span>
        <span class="al-inc-badge">${incoming.length} solicitud${incoming.length !== 1 ? 'es' : ''}</span>
      </div>
      <div class="al-incoming-grid">${cards}</div>
    </div>`;
}


// Tag → target stage mapping
const ALERT_TAG_STAGE = {
  'MUESTREO':    4,
  'COMPLEMENTARIO': 4,
  'CCAA':        4,
  'ENVÍO LAB':   4,
  'INFORME':     4,
  'SPS ANÁLISIS':5,
  'SPS SIN PAGO':5,
  'CORE':        5,
  'SPS ESTADÍA': 5,
  'CORE ESTADÍA':5,
  'CORE BLOQ':   5,
  'VIGENCIA':    7,
  'RES. TÉRMINO':7,
  'RECEPCIÓN':   3,
  'INJERTACIÓN': 3,
  'LIBERACIÓN':  6,
  'ENTREGA':     6,
  'RECUENTO':    6,
  'BROTACIÓN': 3,
  'CUARENTENA 12M': 6,
  'FIRMA RES. INGRESO': 2,
  'FIRMA RES. TÉRMINO': 7,
};

function goStageFromAlert(key, tag) {
  if (!gsData.length) return;

  // Find rows for this registration key
  let rows;
  if (key.startsWith('|sol:')) {
    const sol = key.replace('|sol:', '');
    rows = gsData.filter(r => String(r['Solicitud'] || '').trim() === sol);
  } else {
    // key format: "Res. NNN / YYYY" — extract just the res number
    const resNum = key.replace('Res.', '').split('/')[0].trim();
    rows = gsData.filter(r => String(r['Res.'] || '').trim() === resNum);
  }
  if (!rows.length) return;

  // Determine target stage
  const targetStage = (tag && ALERT_TAG_STAGE[tag]) || 2;

  // Load record then navigate to target stage
  cargarFilaMulti(rows).then(() => {
    setTimeout(() => goStage(targetStage), 120);
  }).catch(() => goStage(targetStage));
}
