// ══════════════════════════════════════════════════════════════════════
//  SPS SIN PAGO — recordatorio al importador + números copiables
//  · SPS (análisis o estadía) avisada al importador hace más de 15 días y sin
//    CORE: se genera una alerta y se puede redactar un recordatorio (Outlook).
//  · El plazo se cuenta desde «Fecha Aviso SPS» / «Fecha Aviso SPS Estadía».
//  · El envío del recordatorio se guarda en «Fecha Recordatorio SPS» /
//    «Fecha Recordatorio SPS Estadía» (columnas al final del Sheet); la alerta
//    se silencia y reaparece cada 7 días hasta que haya CORE; «N° Recordatorios
//    SPS» lleva la cuenta de envíos y cada uno queda en HistorialEventos.
//  · spsNumHtml(): N° de SPS/CORE que se puede seleccionar y copiar sin abrir
//    la ficha (para consultarlo en portalpagos).
// ══════════════════════════════════════════════════════════════════════
const SPS_PLAZO_DIAS = 15;
const SPS_COL_REC = 'Fecha Recordatorio SPS';
const SPS_COL_REC_EST = 'Fecha Recordatorio SPS Estadía';
const SPS_COL_N = 'N° Recordatorios SPS';
const SPS_COL_N_EST = 'N° Recordatorios SPS Estadía';
const SPS_REC_INTERVALO = 7;   // días entre recordatorios hasta que haya CORE
let _spsMapaCache = null;

function _spsDiasDesde(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const d = new Date(iso.substring(0, 10) + 'T00:00:00');
  if (isNaN(d.getTime())) return null;
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  return Math.floor((hoy - d) / 86400000);
}
function _spsMapaInvalidar() { _spsMapaCache = null; }

// Una entrada por expediente + tipo (análisis / estadía) + N° SPS.
function _spsMapa() {
  if (typeof gsData === 'undefined' || !gsData) return {};
  if (_spsMapaCache && _spsMapaCache.ref === gsData && _spsMapaCache.len === gsData.length) return _spsMapaCache.mapa;
  const mapa = {};
  const v = x => (typeof _msVal === 'function' ? _msVal(x) : String(x || '').trim());
  const f = x => (typeof _msFecha === 'function' ? _msFecha(x) : '');
  gsData.forEach(r => {
    try {
      if (typeof isActive === 'function' && !isActive(r)) return;
      const ent = String(r['Entregada'] || '').trim();
      if (ent && toSafeDate(ent)) return;
      const res = v(r['Res.']), sol = v(r['Solicitud']);
      const anio = f(r['Fecha Res.']).substring(0, 4);
      const base = res ? res + '|' + anio : 'sol:' + sol;
      [
        { tk: 'AN', sps: r['SPS análisis'], core: r['CORE/Factura'], av: r['Fecha Aviso SPS'], rc: r[SPS_COL_REC], n: r[SPS_COL_N] },
        { tk: 'EST', sps: r['SPS estadía'], core: r['CORE/Factura3'], av: r['Fecha Aviso SPS Estadía'], rc: r[SPS_COL_REC_EST], n: r[SPS_COL_N_EST] }
      ].forEach(t => {
        const sps = v(t.sps);
        if (!/\d/.test(sps) || spsEsNoCobro(sps)) return;
        const core = v(t.core);
        if (core && (coreEsValido(core) || coreEsSinCore(core))) return;
        const k = base + '|' + t.tk + '|' + sps;
        let it = mapa[k];
        if (!it) {
          it = mapa[k] = { k, tk: t.tk, sps, res, anio, sol, imp: v(r['Importador']), rut: v(r['Rut']),
            aviso: '', rec: '', nRec: 0, analisis: {}, fila: r };
        }
        const av = f(t.av), rc = f(t.rc);
        if (av && (!it.aviso || av < it.aviso)) it.aviso = av;
        if (rc && rc > it.rec) it.rec = rc;
        const nn = parseInt(String(t.n || '').trim(), 10);
        if (nn > it.nRec) it.nRec = nn;
        if (t.tk === 'AN') {
          const a = (typeof _msAnalisis === 'function') ? _msAnalisis(r['Análisis']) : String(r['Análisis'] || '');
          if (a) it.analisis[a] = 1;
        }
      });
    } catch (e) {}
  });
  Object.keys(mapa).forEach(k => {
    const it = mapa[k];
    it.dias = _spsDiasDesde(it.aviso);
    it.diasRec = _spsDiasDesde(it.rec);
    it.sinPago = it.dias !== null && it.dias > SPS_PLAZO_DIAS;
    if (it.rec && !it.nRec) it.nRec = 1;
    it.debeRecordar = it.sinPago && (it.diasRec === null || it.diasRec >= SPS_REC_INTERVALO);
    it.tipoTxt = it.tk === 'EST' ? 'Estadía' : ('Análisis ' + Object.keys(it.analisis).join(' / ')).trim();
  });
  _spsMapaCache = { ref: gsData, len: gsData.length, mapa };
  return mapa;
}
function _spsClave(res, anio, sol, tk, sps) {
  return (res ? res + '|' + anio : 'sol:' + sol) + '|' + tk + '|' + sps;
}
function spsItemDe(res, anio, sol, tk, sps) {
  return _spsMapa()[_spsClave(res || '', anio || '', sol || '', tk, sps || '')] || null;
}
function spsItems() { const m = _spsMapa(); return Object.keys(m).map(k => m[k]); }
function spsConteoSinPago() {
  const corte = (typeof _spsAvisoCorte === 'function') ? _spsAvisoCorte() : '';
  return spsItems().filter(x => x.debeRecordar && (!corte || !x.anio || x.anio >= corte)).length;
}

// ── Alertas (se llama al final de buildAlerts) ──
function _spsAlertasSinPago() {
  const corte = (typeof _spsAvisoCorte === 'function') ? _spsAvisoCorte() : '';
  spsItems().forEach(it => {
    if (!it.debeRecordar) return;
    if (corte && it.anio && it.anio < corte) return;
    const reg = (typeof regLabel === 'function') ? regLabel(it.fila) : (it.res ? 'Res. ' + it.res : '|sol:' + it.sol);
    const antes = _alerts.length;
    pushAlert('vencido', reg, it.imp, '', '', it.tipoTxt + ' · SPS ' + it.sps,
      'SPS N°' + it.sps + ' sin pago: ' + it.dias + ' días desde el aviso' + (it.nRec ? ' (' + it.nRec + ' recordatorio' + (it.nRec > 1 ? 's' : '') + ' enviado' + (it.nRec > 1 ? 's' : '') + ')' : ''),
      'SPS SIN PAGO', SPS_PLAZO_DIAS - it.dias, reg, '', it.sol, it.res);
    if (_alerts.length > antes) _alerts[_alerts.length - 1].spsItem = it;
  });
}

// ── Correo de recordatorio ──
function _spsFechaCL(iso) { return (typeof _msDDMMYYYY === 'function') ? _msDDMMYYYY(iso) : iso; }
function spsRecordar(res, anio, sol, tk, sps) {
  if (typeof cmailPagoPendiente === 'function' && cmailPagoPendiente()) {
    setS('Leyendo correos de importadores…', 'warn');
    cmailCargarPago().then(() => spsRecordar(res, anio, sol, tk, sps));
    return;
  }
  const it = spsItemDe(res, anio, sol, tk, sps);
  if (!it) { setS('No se encontró la SPS pendiente (puede que ya tenga CORE).', 'warn'); return; }
  const r = it.fila;
  const correo = ((typeof cmailPagoDe === 'function') ? cmailPagoDe(it.imp, it.rut) : '') ||
    String(r['Email Importacion'] || '').trim();
  if (!correo) { setS('No hay correo de pago SPS del importador ni de Contraparte Importación.', 'warn'); return; }
  const cc = (typeof cmailSpsCc === 'function') ? cmailSpsCc(it.imp, it.rut, correo) : '';
  const refCPE = it.res ? 'Res. ' + it.res : 'Solicitud ' + it.sol;
  const anioTxt = it.anio || (typeof fmtD === 'function' ? fmtD(r['Fecha Solicitud'] || '').substring(0, 4) : '') || new Date().getFullYear();
  const concepto = it.tk === 'EST' ? 'ESTADÍA EN ECA' : ('ANÁLISIS ' + Object.keys(it.analisis).join(' / ').toUpperCase()).trim();
  const consecuencia = it.tk === 'EST'
    ? 'Mientras la SPS no se encuentre pagada, no es posible continuar con el cierre de la cuarentena ni con la entrega del material.'
    : 'Mientras la SPS no se encuentre pagada, la Estación de Cuarentena Agrícola no puede continuar con el resto del proceso de la cuarentena, es decir, con la realización de los análisis pendientes.';
  const asunto = 'RECORDATORIO · SPS N°' + it.sps + ' pendiente de pago · ' + concepto + ' de CPE ' + refCPE + ' del año ' + anioTxt;
  const cuerpo =
'Estimado/a Importador/a,\n\n' +
'Junto con saludar, le recordamos que la SPS N°' + it.sps + ', correspondiente al cobro por ' + concepto + ' de CPE ' + refCPE + ' del año ' + anioTxt +
', le fue informada el ' + _spsFechaCL(it.aviso) + ' y, a la fecha (' + it.dias + ' días), no registramos su pago.\n\n' +
consecuencia + '\n\n' +
'Le solicitamos regularizar el pago a la brevedad. Si ya lo realizó, le agradeceremos enviarnos el comprobante o el N° de CORE para registrarlo.\n\n' +
'- El pago se debe efectuar solamente a través de la página web del portal pagos (https://portalpagos.sag.gob.cl/Account/Login.aspx)\n' +
'- Consultas con respecto a problemas con el uso del portal deberán ser dirigidas al correo de Portal Pagos SAG portalpagos@sag.gob.cl\n\n' +
'Si se tienen consultas respecto a facturas u otro documento, favor dirigirlas al correo de Tesorería Lo Aguirre tesoreria.loaguirre@sag.gob.cl.\n\n' +
'Recuerde revisar la vigencia del valor al momento de efectuar el pago del cupón, ya que los valores pueden variar según los servicios y la fecha de emisión de su SPS.\n\n' +
'Saludos cordiales,\n\n' +
'Eduardo Chávez Weisser\n' +
'Ingeniero Agrónomo | Fitopatólogo | MSc\n' +
'Estación de Cuarentena Agrícola (ECA)\n' +
'+56223451861\n\n' +
'Departamento RED SAG de Laboratorios\n' +
'Servicio Agrícola y Ganadero | Ministerio de Agricultura\n' +
'Gobierno de Chile';
  window.location.href = 'mailto:' + correo + '?subject=' + encodeURIComponent(asunto) +
    ((typeof cmailParamCc === 'function') ? cmailParamCc(cc) : '') + '&body=' + encodeURIComponent(cuerpo);
  _spsGuardarRecordatorio(it);
}

// Escribe la fecha del recordatorio en todas las filas del Detalle de esa SPS.
async function _spsGuardarRecordatorio(it) {
  const colName = it.tk === 'EST' ? SPS_COL_REC_EST : SPS_COL_REC;
  const colN = it.tk === 'EST' ? SPS_COL_N_EST : SPS_COL_N;
  const nuevoN = (it.nRec || 0) + 1;
  const ahora = new Date().toISOString();
  try {
    await ensureToken();
    const rows = await fetchAllRows();
    const hdr = rows[0] || [];
    let col = hdr.indexOf(colName), colNn = hdr.indexOf(colN);
    const data = [];
    let nuevas = hdr.length;
    if (col < 0) { col = nuevas++; data.push({ range: SHEET_DETALLE + '!' + _colLetter(col) + '1', values: [[colName]] }); }
    if (colNn < 0) { colNn = nuevas++; data.push({ range: SHEET_DETALLE + '!' + _colLetter(colNn) + '1', values: [[colN]] }); }
    const cRes = hdr.indexOf('Res.'), cSol = hdr.indexOf('Solicitud');
    const cSps = hdr.indexOf(it.tk === 'EST' ? 'SPS estadía' : 'SPS análisis');
    if (cSps < 0) throw new Error('No se encontró la columna de SPS');
    const L = _colLetter(col), LN = _colLetter(colNn);
    for (let i = 1; i < rows.length; i++) {
      const rw = rows[i];
      if (String(rw[cSps] || '').trim() !== it.sps) continue;
      const okExp = it.res ? String(rw[cRes] || '').trim() === it.res : String(rw[cSol] || '').trim() === it.sol;
      if (!okExp) continue;
      data.push({ range: SHEET_DETALLE + '!' + L + (i + 1), values: [[ahora]] });
      data.push({ range: SHEET_DETALLE + '!' + LN + (i + 1), values: [[nuevoN]] });
    }
    if (!data.length) throw new Error('No se encontraron filas de esa SPS');
    const resp = await fetch(BASE_URL + '/' + GS.sheetId + '/values:batchUpdate', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ valueInputOption: 'RAW', data })
    });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    gsData.forEach(r => {
      const mismo = it.res ? String(r['Res.'] || '').trim() === it.res : String(r['Solicitud'] || '').trim() === it.sol;
      const sp = String(r[it.tk === 'EST' ? 'SPS estadía' : 'SPS análisis'] || '').trim();
      if (mismo && sp === it.sps) { r[colName] = ahora; r[colN] = String(nuevoN); }
    });
    try { if (_lastLoadedRow && String(_lastLoadedRow['Solicitud'] || '').trim() === it.sol) { _lastLoadedRow[colName] = ahora; _lastLoadedRow[colN] = String(nuevoN); } } catch (e) {}
    try { registrarEventoHistorial(it.sol, it.res, it.imp, 'Recordatorio de pago ' + nuevoN + ' · SPS ' + (it.tk === 'EST' ? 'estadía' : 'análisis') + ' N°' + it.sps, 'Aviso de no pago'); } catch (e) {}
    _spsMapaInvalidar();
    setS('Recordatorio N°' + nuevoN + ' de SPS N°' + it.sps + ' registrado (' + _spsFechaCL(ahora.substring(0, 10)) + '). Próximo aviso en ' + SPS_REC_INTERVALO + ' días si no hay CORE.', 'ok');
    try { if (typeof _pthRefrescar === 'function') _pthRefrescar(); } catch (e) {}
    try { buildAlerts(); if (typeof renderAlertsStage === 'function') renderAlertsStage(); } catch (e) {}
    try { if (typeof _bitVista !== 'undefined' && _bitVista === 'muestreos') renderMuestreosVista(); } catch (e) {}
  } catch (e) {
    setS('El correo se abrió, pero no se pudo registrar el recordatorio: ' + e.message, 'err');
  }
}

function _spsAlRecordar(i) {
  const a = (window._alListaCache || [])[i]; if (!a || !a.spsItem) return;
  const it = a.spsItem;
  spsRecordar(it.res, it.anio, it.sol, it.tk, it.sps);
}

// ── Números copiables (no abren la ficha) ──
function spsNumHtml(n, extraCls) {
  const s = String(n == null ? '' : n).trim();
  if (!s || s === '—') return '—';
  const e = (typeof esc === 'function') ? esc(s) : s;
  return '<span class="num-cp' + (extraCls ? ' ' + extraCls : '') + '" onclick="event.stopPropagation()" ondblclick="event.stopPropagation()" title="Doble clic para seleccionar · botón para copiar">' +
    '<span class="num-cp-t">' + e + '</span>' +
    '<button type="button" class="num-cp-b" aria-label="Copiar ' + e + '" onclick="spsCopiar(event,this)">' +
    '<svg class="ic" aria-hidden="true"><use href="#i-copy"/></svg></button></span>';
}
function spsCopiar(ev, btn) {
  if (ev) { ev.stopPropagation(); ev.preventDefault(); }
  const t = btn.parentNode.querySelector('.num-cp-t');
  const txt = t ? t.textContent.trim() : '';
  const ok = () => { btn.classList.add('ok'); setTimeout(() => btn.classList.remove('ok'), 1200); setS('Copiado: ' + txt, 'ok'); };
  const fallback = () => {
    const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); ok(); } catch (e) {}
    ta.remove();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, fallback);
  else fallback();
}

// ── Etapa V / VI: días sin pago y botón de recordatorio en la ficha abierta ──
function _spsCobroBadge(r, tk) {
  const sps = String(r.sps || '').trim();
  if (!/\d/.test(sps) || spsEsNoCobro(sps)) return '';
  const core = String(r.core || '').trim();
  if (core && (coreEsValido(core) || coreEsSinCore(core))) return '';
  const av = (typeof _msFecha === 'function') ? _msFecha(r.aviso) : '';
  const dias = _spsDiasDesde(av);
  if (dias === null) return '';
  const rc = (typeof _msFecha === 'function') ? _msFecha(r.rec) : '';
  const diasRec = _spsDiasDesde(rc);
  const nRec = parseInt(String(r.recn || '').trim(), 10) || (rc ? 1 : 0);
  if (dias <= SPS_PLAZO_DIAS) return '<div class="al-sub" style="margin-top:3px" title="Plazo de pago: ' + SPS_PLAZO_DIAS + ' días desde el aviso">' + dias + ' d sin pago</div>';
  const puedeRec = diasRec === null || diasRec >= SPS_REC_INTERVALO;
  const tip = 'Más de ' + SPS_PLAZO_DIAS + ' días desde el aviso (' + _spsFechaCL(av) + ')' + (rc ? ' · ' + nRec + ' recordatorio(s) enviado(s), último el ' + _spsFechaCL(rc) : '');
  return '<div style="margin-top:3px;display:flex;align-items:center;justify-content:center;gap:4px">' +
    '<span class="badge badge-err" title="' + tip + '">' + dias + ' d sin pago</span>' +
    (nRec ? '<span class="badge badge-warn" title="' + tip + '">' + nRec + (nRec > 1 ? ' avisos' : ' aviso') + '</span>' : '') +
    (puedeRec ? '<button type="button" class="btn-ic" title="Redactar recordatorio de pago (Outlook)" aria-label="Redactar recordatorio de pago" onclick="spsRecordarFicha(\'' + tk + '\',\'' + sps.replace(/'/g, "\\'") + '\')"><svg class="ic" aria-hidden="true"><use href="#i-mail"/></svg></button>' : '') +
    '</div>';
}
function spsRecordarFicha(tk, sps) {
  const ctx = _contextoCorreoSPS();
  const lr = _lastLoadedRow || {};
  const res = String(lr['Res.'] || '').trim() || (typeof v === 'function' ? String(v('f2-nres') || '').trim() : '');
  const sol = String(lr['Solicitud'] || '').trim() || (typeof v === 'function' ? String(v('f1-nsol') || '').trim() : '');
  const anio = res ? String(ctx.anio || '') : '';
  spsRecordar(res, anio, sol, tk, sps);
}
