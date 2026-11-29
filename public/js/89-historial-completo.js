// ══════════════════════════════════════════════════════════════════════
//  HISTORIAL COMPLETO — botón en la ficha de la resolución
//  Línea de tiempo con los hitos principales del expediente, agrupados por
//  fase, y descarga a Excel. Solo lectura: no escribe nada en la planilla.
//  Fuentes: Detalle (gsData), HistorialEventos, Bitacora (tipo Presencia) y
//  CambiosCondicionAmbiental. Las tres pestañas se leen al abrir el panel.
// ══════════════════════════════════════════════════════════════════════
const _HC_GRUPOS = [
  ['tra', 'Trámite', 'Etapas I y II'],
  ['ing', 'Ingreso', 'Etapa III'],
  ['cam', 'Campo', 'Brotación y condición ambiental'],
  ['mue', 'Muestreos y resultados', 'Etapa IV'],
  ['inc', 'Incidencias', ''],
  ['cie', 'Cierre', 'Etapas VI y VII']
];
const _HC_ESTADO_TXT = { ok: 'Registrado', pen: 'Pendiente', est: 'Estimado', inc: 'Incidencia' };

let _hcCtx = null;   // { key, res, yr, sol, rows, ext, soloAlertas }

function _hcE(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function _hcS(v) { return String(v == null ? '' : v).trim(); }
function _hcIso(v) {
  const s = _hcS(v);
  if (!s || /^(si|sí|no|n\/a)$/i.test(s)) return '';
  const f = fmtD(s);
  return /^\d{4}-\d{2}-\d{2}$/.test(f) ? f : '';
}
function _hcDmy(iso) { return iso ? iso.split('-').reverse().join('-') : ''; }
function _hcUnicos(rows, col) { return [...new Set(rows.map(r => _hcS(r[col])).filter(Boolean))]; }
function _hcAfirm(v) { const n = _hcS(v).toLowerCase(); if (!n || n === 'no') return false; return n === 'si' || n === 'sí' || !!_hcIso(v); }

// ¿La fila de HistorialEventos / Bitacora / Cambios pertenece a este expediente?
function _hcPertenece(o, ctx) {
  const rs = _hcS(o['Res.']), ss = _hcS(o['Solicitud']);
  if (ctx.res) {
    if (rs) return rs === ctx.res;
    return !!ss && ss === ctx.sol;
  }
  return !!ss && ss === ctx.sol && !rs;
}

function _hcTabla(vals) {
  if (!vals || vals.length < 2) return [];
  const h = vals[0].map(x => _hcS(x));
  return vals.slice(1).map(f => { const o = {}; h.forEach((c, i) => { o[c] = f[i] == null ? '' : f[i]; }); return o; });
}

async function _hcCargarExternos(ctx) {
  const leer = async (hoja) => { try { return _hcTabla(await fetchSheetRows(hoja)); } catch (e) { return null; } };
  const leerBit = async () => {
    try {
      if (typeof _fetchBitacoraRaw !== 'function') return null;
      return _hcTabla(await _fetchBitacoraRaw());
    } catch (e) { return null; }
  };
  const [eventos, bitacora, cambios] = await Promise.all([
    leer(typeof SHEET_HISTORIAL !== 'undefined' ? SHEET_HISTORIAL : 'HistorialEventos'),
    leerBit(),
    leer(typeof SHEET_CAMBIOS_COND !== 'undefined' ? SHEET_CAMBIOS_COND : 'CambiosCondicionAmbiental')
  ]);
  return {
    cargado: true,
    falla: [eventos, bitacora, cambios].some(x => x === null),
    eventos: (eventos || []).filter(o => _hcPertenece(o, ctx)),
    bitacora: (bitacora || []).filter(o => _hcPertenece(o, ctx)),
    cambios: (cambios || []).filter(o => _hcPertenece(o, ctx))
  };
}

// Construye la lista de hitos: [{g, f (ISO o ''), tit, det, est, tag}]
function _hcHitos(ctx) {
  const rows = ctx.rows, first = rows[0] || {}, ext = ctx.ext || {};
  const out = [];
  const hoy = new Date().toISOString().slice(0, 10);
  const add = (g, f, tit, det, est, tag) => out.push({ g, f: f || '', tit, det: det || '', est: est || 'ok', tag: tag || '' });

  // ── Trámite ──
  const fSol = _hcIso(first['Fecha Recepcion']) || _hcIso(first['Fecha Solicitud']);
  add('tra', fSol, 'Solicitud recibida', 'Solicitud N° ' + (ctx.sol || '—') + (first['Importador'] ? ' · ' + _hcS(first['Importador']) : ''), fSol ? 'ok' : 'pen');
  if (_hcS(first['Sustituye a Sol.']) || _hcS(first['Sustituye a Res.'])) {
    const a = [_hcS(first['Sustituye a Res.']) ? 'Res. ' + _hcS(first['Sustituye a Res.']) : '', _hcS(first['Sustituye a Sol.']) ? 'Sol. ' + _hcS(first['Sustituye a Sol.']) : ''].filter(Boolean).join(' / ');
    add('tra', fSol, 'Sustituye a ' + a, _hcS(first['Motivo Sustitución']), 'ok', 'Sustitución');
  }
  if (_hcS(first['Vínculo Sustitución'])) add('tra', '', 'Vínculo de sustitución', _hcS(first['Vínculo Sustitución']), 'ok', 'Sustitución');
  const fRes = _hcIso(first['Fecha Res.']);
  if (ctx.res) {
    const vig = [_hcIso(first['Vigencia Desde']) ? 'desde ' + _hcDmy(_hcIso(first['Vigencia Desde'])) : '', _hcIso(first['Vigencia Final Hasta']) ? 'hasta ' + _hcDmy(_hcIso(first['Vigencia Final Hasta'])) : ''].filter(Boolean).join(' ');
    add('tra', fRes, 'Resolución de ingreso', 'Res. N° ' + ctx.res + (ctx.yr ? '/' + ctx.yr : '') + (vig ? ' · vigencia ' + vig : ''), fRes ? 'ok' : 'pen', _hcS(first['Estado Res.']) || (fRes ? '' : 'Sin firma'));
  } else {
    add('tra', '', 'Resolución de ingreso', 'Aún sin resolución', 'pen', 'Pendiente');
  }
  if (_hcS(first['Res. Modificacion']) || _hcIso(first['Fec. Mod.'])) {
    add('tra', _hcIso(first['Fec. Mod.']), 'Resolución modificatoria', _hcS(first['Res. Modificacion']) ? 'N° ' + _hcS(first['Res. Modificacion']) : '', 'ok');
  }
  if (_hcS(first['Prórroga']) || _hcIso(first['Vigencia Final Hasta'])) {
    const nv = _hcIso(first['Vigencia Final Hasta']) || _hcIso(first['Prórroga']);
    add('tra', _hcIso(first['Vigencia Final Desde']) || _hcIso(first['Fec. Mod.']), 'Prórroga o nueva vigencia', nv ? 'Nueva vigencia hasta ' + _hcDmy(nv) : '', 'ok');
  }
  // Cambios de estado registrados en HistorialEventos (sin los avisos por correo)
  let ultimoEv = '';
  (ext.eventos || []).forEach(ev => {
    const t = _hcS(ev['Tipo Evento']);
    if (!t || /^correo/i.test(t) || /notificaci[oó]n/i.test(_hcS(ev['Origen']))) return;
    const f = _hcIso(ev['Fecha Hora']);
    const clave = f + '|' + t;
    if (clave === ultimoEv) return;
    ultimoEv = clave;
    const esInc = /destru|elimin|desist|anul|rechaz/i.test(t);
    add(esInc ? 'inc' : 'tra', f, 'Estado: ' + t, _hcS(ev['Origen']) ? 'Origen: ' + _hcS(ev['Origen']) : '', esInc ? 'inc' : 'ok');
  });

  // ── Ingreso ──
  const fIng = _hcIso(first['Fecha de Ingreso']);
  const recibida = _hcS(first['Recibida']).toLowerCase() === 'si' || !!fIng;
  add('ing', fIng, 'Recepción del material', recibida ? (_hcS(first['Estado']) ? 'Estado: ' + _hcS(first['Estado']) : 'Recibido en la ECA') : 'Aún sin ingreso', recibida ? 'ok' : 'pen');
  const cubs = (typeof _cubiculosDeFilas === 'function') ? _cubiculosDeFilas(rows) : _hcUnicos(rows, 'Cubículo');
  if (cubs && cubs.length) add('ing', fIng, 'Cubículo asignado', 'Cubículo ' + cubs.join(', '), 'ok');
  const fInj = _hcIso(first['Fecha Injertación']);
  const estManual = _hcS(first['Estado']).toLowerCase();
  const injOk = !!fInj || estManual === 'injertada' || estManual === 'plantada';
  add('ing', fInj, 'Injertación o plantación', injOk ? (fInj ? '' : 'Marcada en Etapa III') : 'Pendiente', injOk ? 'ok' : 'pen');

  // ── Campo ──
  [['Fecha Recuento 1', 'Brotación 1'], ['Fecha Recuento 2', 'Brotación 2']].forEach(p => {
    const f = _hcIso(first[p[0]]);
    add('cam', f, p[1], f ? 'Registrada' : 'Sin registrar', f ? 'ok' : 'pen');
  });
  const cc = ext.cambios || [];
  cc.forEach(c => {
    const ant = _hcS(c['Condición Anterior']) || '—', nue = _hcS(c['Condición Nueva']) || '—';
    add('cam', _hcIso(c['Fecha Envío']), 'Cambio de condición solicitado', ant + ' → ' + nue + (_hcS(c['Cubículo']) ? ' · cubículo ' + _hcS(c['Cubículo']) : ''), 'ok');
    const fr = _hcIso(c['Fecha Real Cambio']);
    add('cam', fr, 'Cambio de condición efectuado', fr ? (_hcS(c['Confirmado Por']) ? 'Confirmado por ' + _hcS(c['Confirmado Por']) : '') : 'Sin confirmar', fr ? 'ok' : 'pen', fr ? 'Confirmado' : 'Pendiente');
  });
  if (!cc.length && _hcS(first['Cond Ambiental Solicitada'])) add('cam', '', 'Condición ambiental solicitada', _hcS(first['Cond Ambiental Solicitada']), 'est');

  // ── Muestreos y resultados ──
  const filasAn = rows.filter(r => _hcS(r['Análisis']) || _hcS(r['Patógenos']));
  const fTomada = r => _hcIso(r['Fecha muestreo/Indexaje']) || _hcIso(r['Fecha de envío']);
  const porFecha = {};
  filasAn.filter(r => fTomada(r)).forEach(r => { (porFecha[fTomada(r)] = porFecha[fTomada(r)] || []).push(r); });
  Object.keys(porFecha).sort().forEach((f, i) => {
    const an = _hcUnicos(porFecha[f], 'Análisis').join(', ');
    add('mue', f, 'Muestreo ' + (i + 1), (an ? 'Análisis: ' + an + ' · ' : '') + porFecha[f].length + ' análisis', 'ok', 'Tomado');
  });
  const pend = {};
  filasAn.filter(r => !fTomada(r)).forEach(r => { const f = _hcIso(r['Fecha Estimada Muestreo']); (pend[f] = pend[f] || []).push(r); });
  Object.keys(pend).sort().forEach(f => {
    const an = _hcUnicos(pend[f], 'Análisis').join(', ');
    const vencido = f && f < hoy;
    add('mue', f, 'Muestreo pendiente', (an ? 'Análisis: ' + an + ' · ' : '') + pend[f].length + ' análisis', vencido ? 'inc' : 'est', vencido ? 'Vencido' : 'Estimado');
  });
  const porInf = {};
  filasAn.filter(r => _hcIso(r['Fecha Informe Fitosanitario'])).forEach(r => { const f = _hcIso(r['Fecha Informe Fitosanitario']); (porInf[f] = porInf[f] || []).push(r); });
  Object.keys(porInf).sort().forEach(f => {
    const g = porInf[f];
    const pos = g.filter(r => /positiv/i.test(_hcS(r['Resultado']))).length;
    const neg = g.filter(r => /negativ/i.test(_hcS(r['Resultado']))).length;
    add('mue', f, 'Resultados informados', g.length + ' análisis · ' + neg + ' negativos' + (pos ? ' · ' + pos + ' positivos' : ''), pos ? 'inc' : 'ok', pos ? 'Positivos' : 'Negativos');
  });
  if (_hcIso(first['Fecha Postergación Muestreo'])) {
    add('inc', _hcIso(first['Fecha Postergación Muestreo']), 'Muestreo postergado', _hcS(first['Motivo Postergación Muestreo']) + (_hcS(first['N° Postergaciones Muestreo']) ? ' · ' + _hcS(first['N° Postergaciones Muestreo']) + ' postergación(es)' : ''), 'inc', 'Incidencia');
  }

  // ── Incidencias ──
  (ext.bitacora || []).filter(b => /presencia/i.test(_hcS(b['Tipo']))).forEach(b => {
    const det = [_hcS(b['Plaga']), _hcS(b['Especie afectada']), _hcS(b['Variedades afectadas']) ? 'variedades ' + _hcS(b['Variedades afectadas']) : '', _hcS(b['Plantas afectadas']) ? _hcS(b['Plantas afectadas']) + ' plantas' : '', _hcS(b['Severidad'])].filter(Boolean).join(' · ');
    add('inc', _hcIso(b['Fecha']), 'Presencia de plaga', det || _hcS(b['Descripción']), 'inc', 'Incidencia');
  });
  if (_hcS(first['Res. Destrucción/Eliminación'])) {
    add('inc', _hcIso(first['Fecha Res. Destrucción/Eliminación']), 'Destrucción o eliminación', 'Res. ' + _hcS(first['Res. Destrucción/Eliminación']), 'inc', 'Incidencia');
  }

  // ── Cierre ──
  const fLev = _hcIso(first['Fecha aprox. Levant.']);
  const cerrado = _hcAfirm(first['Liberada']) || _hcAfirm(first['Entregada']) || _hcAfirm(first['Terminada']);
  add('cie', fLev, 'Levantamiento', fLev ? (cerrado ? 'Fecha aproximada registrada' : 'Fecha estimada') : 'Sin fecha estimada', fLev ? (cerrado ? 'ok' : 'est') : 'pen', fLev && !cerrado ? 'Estimado' : '');
  const pf = _hcS(first['N° Plantas Finales']);
  add('cie', '', 'Etapa VI · Recuento final', pf ? pf + ' plantas' : 'Pendiente', pf ? 'ok' : 'pen');
  const fTerm = _hcIso(first['Fecha Res.4']);
  const hayTerm = !!_hcS(first['Res. Término']);
  add('cie', fTerm, 'Etapa VII · Resolución de término', hayTerm ? 'Res. ' + _hcS(first['Res. Término']) + (_hcS(first['A Firma Res. Termino']) ? ' · ' + _hcS(first['A Firma Res. Termino']) : '') : 'Pendiente', hayTerm ? 'ok' : 'pen', hayTerm ? '' : 'Pendiente');
  if (_hcAfirm(first['Terminada'])) add('cie', fTerm, 'Cuarentena terminada', '', 'ok');
  if (_hcAfirm(first['Liberada'])) add('cie', '', 'Material liberado', '', 'ok');
  if (_hcAfirm(first['Entregada'])) add('cie', _hcIso(first['Entregada']), 'Material entregado', '', 'ok', 'Entregada');

  // Orden dentro de cada grupo: por fecha; sin fecha al final, en el orden en que se agregaron
  const orden = {}; _HC_GRUPOS.forEach((g, i) => { orden[g[0]] = i; });
  out.forEach((h, i) => { h._i = i; });
  out.sort((a, b) => (orden[a.g] - orden[b.g]) || ((a.f || '9999') < (b.f || '9999') ? -1 : (a.f || '9999') > (b.f || '9999') ? 1 : a._i - b._i));
  return out;
}

function _hcResumen(ctx, hitos) {
  const first = ctx.rows[0] || {};
  let ok = 0, total = 0;
  try {
    calcProgreso(ctx.rows).forEach(it => { if (it.estado === 'na') return; total++; if (it.estado === 'ok') ok++; });
  } catch (e) {}
  const vig = _hcIso(first['Vigencia Final Hasta']) || _hcIso(first['Prórroga']);
  return {
    ok, total,
    vigencia: vig ? _hcDmy(vig) : '—',
    levantamiento: _hcIso(first['Fecha aprox. Levant.']) ? _hcDmy(_hcIso(first['Fecha aprox. Levant.'])) : '—',
    incidencias: hitos.filter(h => h.est === 'inc').length,
    pendientes: hitos.filter(h => h.est === 'pen').length
  };
}

function _hcRotulo(ctx) { return ctx.res ? 'Res. N° ' + ctx.res + (ctx.yr ? ' / ' + ctx.yr : '') : 'Solicitud N° ' + ctx.sol + ' (sin resolución)'; }

function _hcHtmlCuerpo(ctx) {
  const e = _hcE;
  const todos = _hcHitos(ctx);
  const rs = _hcResumen(ctx, todos);
  const vis = ctx.soloAlertas ? todos.filter(h => h.est === 'inc' || h.est === 'pen' || h.est === 'est') : todos;
  const first = ctx.rows[0] || {};
  const pct = rs.total ? Math.round(rs.ok * 100 / rs.total) : 0;
  const nota = !ctx.ext ? '<div class="hc-nota">Cargando eventos, bitácora y condiciones ambientales…</div>'
    : (ctx.ext.falla ? '<div class="hc-nota hc-nota-w">No se pudieron leer todas las pestañas de apoyo; el historial puede estar incompleto.</div>' : '');
  let nav = '', cuerpo = '';
  _HC_GRUPOS.forEach(g => {
    const hs = vis.filter(h => h.g === g[0]);
    nav += `<a data-g="hc-g-${g[0]}" onclick="_hcIr('${g[0]}')">${e(g[1])} <span>${hs.length}</span></a>`;
    if (!hs.length) return;
    cuerpo += `<div class="hc-ph" id="hc-g-${g[0]}"><div class="hc-ph-h">${e(g[1])}${g[2] ? ' <small>' + e(g[2]) + '</small>' : ''}</div><div class="hc-card">` +
      hs.map(h => `<div class="hc-ev"><div class="hc-d">${h.f ? _hcDmy(h.f) : '—'}</div><div><span class="hc-dot ${h.est}"></span></div>` +
        `<div><b>${e(h.tit)}${h.tag ? `<span class="hc-st ${h.est}">${e(h.tag)}</span>` : ''}</b>${h.det ? `<span class="hc-x">${e(h.det)}</span>` : ''}</div></div>`).join('') +
      '</div></div>';
  });
  if (!vis.length) cuerpo = '<div class="hc-vacio">No hay incidencias ni pendientes en este expediente.</div>';
  return `<div class="hc-kp">
      <div><b>Avance del expediente</b><span>${rs.ok} de ${rs.total} controles</span><div class="hc-prog"><i style="width:${pct}%"></i></div></div>
      <div><b>Vigencia final hasta</b><span class="hc-m">${e(rs.vigencia)}</span></div>
      <div><b>Levantamiento estimado</b><span class="hc-m">${e(rs.levantamiento)}</span></div>
      <div><b>Incidencias</b><span class="${rs.incidencias ? 'hc-bad' : ''}">${rs.incidencias ? rs.incidencias + ' registrada' + (rs.incidencias > 1 ? 's' : '') : 'Ninguna'}</span></div>
    </div>
    <div class="hc-sub">Solicitud <span class="hc-m">${e(ctx.sol || '—')}</span>${_hcS(first['Importador']) ? ' · ' + e(_hcS(first['Importador'])) : ''}
      <label class="hc-tg"><input type="checkbox" ${ctx.soloAlertas ? 'checked' : ''} onchange="_hcToggle(this.checked)"> Solo incidencias, pendientes y estimados</label></div>
    ${nota}
    <div class="hc-body"><div class="hc-nav">${nav}</div><div>${cuerpo}</div></div>`;
}

function _hcRender() {
  const box = document.getElementById('hc-root');
  if (!box || !_hcCtx) return;
  const y = box.parentElement ? box.parentElement.scrollTop : 0;
  box.innerHTML = _hcHtmlCuerpo(_hcCtx);
  if (box.parentElement) box.parentElement.scrollTop = y;
}
function _hcToggle(v) { if (_hcCtx) { _hcCtx.soloAlertas = !!v; _hcRender(); } }
function _hcIr(g) {
  const t = document.getElementById('hc-g-' + g);
  document.querySelectorAll('#hc-root .hc-nav a').forEach(a => a.classList.toggle('on', a.dataset.g === 'hc-g-' + g));
  if (t) t.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function abrirHistorialCompleto(res, yr, sol) {
  res = _hcS(res); yr = _hcS(yr); sol = _hcS(sol);
  const key = res ? (res + '|' + yr) : ('|sol:' + sol);
  let rows = getRowsForKey(key);
  if (!rows.length && res) rows = getRowsForKey(res + '|');
  if (!rows.length) { setS('No se encontraron datos de este expediente.', 'warn'); return; }
  const ctx = { key, res, yr, sol: sol || _hcS(rows[0]['Solicitud']), rows, ext: null, soloAlertas: false };
  _hcCtx = ctx;
  const tit = `<span style="display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap">Historial completo · ${_hcE(_hcRotulo(ctx))}</span>`;
  abrirModal(`<div id="hc-root" class="hc" style="max-width:880px">${_hcHtmlCuerpo(ctx)}</div>
    <div class="hc-foot"><button class="btn btn-nv btn-sm" onclick="_hcExcel()"><svg class="ic" aria-hidden="true"><use href="#i-download"/></svg>Descargar Excel</button>
    <button class="btn btn-gh btn-sm" onclick="_hcImprimir()"><svg class="ic" aria-hidden="true"><use href="#i-printer"/></svg>Imprimir</button>
    <button class="btn btn-gh btn-sm" onclick="_hcVolver()">Volver a la ficha</button>
    <button class="btn btn-gh btn-sm" onclick="cerrarModal()">Cerrar</button></div>`,
    { tituloHtml: tit, sub: _hcS(rows[0]['Importador']) });
  try {
    ctx.ext = await _hcCargarExternos(ctx);
  } catch (e) { ctx.ext = { cargado: true, falla: true, eventos: [], bitacora: [], cambios: [] }; }
  if (_hcCtx === ctx) _hcRender();
}

function _hcVolver() {
  if (_hcCtx && _hcCtx.rows[0] && typeof mostrarFichaResumen === 'function') mostrarFichaResumen(_hcCtx.rows[0]);
  else cerrarModal();
}

function _hcExcel() {
  const ctx = _hcCtx;
  if (!ctx) return;
  if (typeof XLSX === 'undefined') { setS('La librería de Excel aún no carga. Intente de nuevo en unos segundos.', 'warn'); return; }
  const hitos = _hcHitos(ctx);
  const nomG = {}; _HC_GRUPOS.forEach(g => { nomG[g[0]] = g[1]; });
  const first = ctx.rows[0] || {};
  const rs = _hcResumen(ctx, hitos);
  const resumen = [
    ['Historial completo del expediente'], [],
    ['Expediente', _hcRotulo(ctx)],
    ['Solicitud', ctx.sol || ''],
    ['Importador', _hcS(first['Importador'])],
    ['RUT', _hcS(first['Rut'])],
    ['Origen', _hcS(first['Origen'])],
    ['Avance del expediente', rs.ok + ' de ' + rs.total + ' controles'],
    ['Vigencia final hasta', rs.vigencia],
    ['Levantamiento estimado', rs.levantamiento],
    ['Incidencias', rs.incidencias],
    ['Generado', fmtDisplay(new Date())]
  ];
  if (ctx.ext && ctx.ext.falla) resumen.push([], ['Aviso', 'No se pudieron leer todas las pestañas de apoyo; el historial puede estar incompleto.']);
  const aoa = [['Fase', 'Fecha', 'Hito', 'Estado', 'Detalle']].concat(hitos.map(h => [nomG[h.g], h.f ? _hcDmy(h.f) : '', h.tit, h.tag || _HC_ESTADO_TXT[h.est], h.det]));
  const wb = XLSX.utils.book_new();
  const ws1 = XLSX.utils.aoa_to_sheet(aoa);
  ws1['!cols'] = [{ wch: 22 }, { wch: 12 }, { wch: 38 }, { wch: 14 }, { wch: 70 }];
  ws1['!freeze'] = { xSplit: 0, ySplit: 1 };
  const ws2 = XLSX.utils.aoa_to_sheet(resumen);
  ws2['!cols'] = [{ wch: 26 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, ws1, 'Historial');
  XLSX.utils.book_append_sheet(wb, ws2, 'Resumen');
  const nom = 'Historial_' + (ctx.res ? 'Res_' + ctx.res + (ctx.yr ? '_' + ctx.yr : '') : 'Sol_' + ctx.sol) + '_' + _hcDmy(new Date().toISOString().slice(0, 10)) + '.xlsx';
  XLSX.writeFile(wb, nom);
}

function _hcImprimir() {
  const ctx = _hcCtx;
  if (!ctx) return;
  const prev = ctx.soloAlertas; ctx.soloAlertas = false;
  const html = _hcHtmlCuerpo(ctx).replace(/<label class="hc-tg">[\s\S]*?<\/label>/, '');
  ctx.soloAlertas = prev;
  const w = window.open('', '_blank');
  if (!w) { setS('El navegador bloqueó la ventana de impresión.', 'warn'); return; }
  w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Historial ' + _hcE(_hcRotulo(ctx)) + '</title>' +
    '<link rel="stylesheet" href="css/historial-completo.css"><style>body{font-family:"IBM Plex Sans",Arial,sans-serif;margin:24px;color:#0F172A}.hc-nav{display:none}.hc-body{display:block}h1{font-size:18px;font-weight:500;margin:0 0 12px}@media print{.hc-card{break-inside:avoid}}</style></head><body>' +
    '<h1>Historial completo · ' + _hcE(_hcRotulo(ctx)) + '</h1><div class="hc">' + html + '</div><script>window.onload=function(){window.print()}<\/script></body></html>');
  w.document.close();
}
