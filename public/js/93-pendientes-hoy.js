// ══════════════════════════════════════════════════════════════════════
//  PENDIENTES DE HOY — ventana al abrir Inicio (una vez al día)
//  Reúne: SPS sin pago por avisar (>15 días desde el aviso; recordatorio cada
//  7 días hasta que haya CORE), vencidos de cuarentenas vigentes (por llegar
//  o en invernadero) y SPS emitidas sin aviso al importador.
//  Solo lectura sobre gsData/alertas; «Notificar» usa spsRecordar().
// ══════════════════════════════════════════════════════════════════════
let _pthSesionAbierta = false;
function _pthUser() { return String((window._currentUser || {}).user || '').toLowerCase(); }
function _pthKDia() { return 'eca_pend_hoy_dia_' + _pthUser(); }
function _pthKSnooze() { return 'eca_pend_hoy_hasta_' + _pthUser(); }
function _pthHoyISO() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function _pthGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
function _pthSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function _pthE(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function _pthQ(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'"); }

// Cuarentenas vigentes: no cerradas, no filtro (por llegar o en invernadero).
function _pthVigentes() {
  const set = new Set();
  try {
    _capRegistros().forEach(g => { if (!g.cerrado && !g.filtro) set.add(g.res ? 'Res. ' + g.res : '|sol:' + g.sol); });
  } catch (e) {}
  return set;
}
function _pthDatos() {
  const d = { pago: [], venc: [], aviso: [] };
  if (typeof gsData === 'undefined' || !gsData || !gsData.length) return d;
  try { buildAlerts(); } catch (e) {}
  const corte = (typeof _spsAvisoCorte === 'function') ? _spsAvisoCorte() : '';
  d.pago = spsItems().filter(x => x.debeRecordar && (!corte || !x.anio || x.anio >= corte)).sort((a, b) => b.dias - a.dias);
  const vig = _pthVigentes();
  const por = {};
  (_alerts || []).filter(a => a.severity === 'vencido' && a.tag !== 'SPS SIN PAGO' && vig.has(a.reg)).forEach(a => {
    const p = por[a.reg] = por[a.reg] || { reg: a.reg, imp: a.imp, res: a.resolucion, sol: a.solicitud, items: [], dmin: 0, tag: a.tag };
    p.items.push(a);
    const dd = a.days == null ? 0 : a.days;
    if (dd < p.dmin) { p.dmin = dd; p.tag = a.tag; }
  });
  d.venc = Object.values(por).sort((a, b) => a.dmin - b.dmin);
  try {
    _msEntradas().hechas.filter(g => g.sinAviso && (!corte || (/^\d{4}/.test(String(g.ref || '')) && String(g.ref).slice(0, 4) >= corte)))
      .forEach(g => d.aviso.push({ res: g.res, anio: g.anio, sol: g.sol, imp: g.importador, sps: g.sps, tipo: 'Análisis ' + _msAnalisis(g.analisis), stage: 5 }));
    _spsEstadiaSinAviso(corte).forEach(x => d.aviso.push({ res: x.res, anio: x.anio, sol: x.sol, imp: x.importador, sps: x.sps, tipo: 'Estadía', stage: 6 }));
  } catch (e) {}
  return d;
}
function pthTotal() { const d = _pthDatos(); return d.pago.length + d.venc.length + d.aviso.length; }

function _pthRot(res, anio, sol) { return res ? _pthE(res) + (anio ? '/' + _pthE(anio) : '') : 'Sol. ' + _pthE(sol); }
function _pthFila(rot, cuerpo, boton) {
  return '<div class="pth-row"><span class="pth-rot">' + rot + '</span><div>' + cuerpo + '</div><div class="pth-act">' + boton + '</div></div>';
}
function _pthGrupo(ic, color, tit, n, filas) {
  if (!n) return '';
  return '<div class="pth-grp"><div class="pth-gh"><svg class="ic" style="color:' + color + '" aria-hidden="true"><use href="#i-' + ic + '"/></svg>' + tit + '<span class="pth-n">' + n + '</span></div>' + filas + '</div>';
}
function _pthHtml() {
  const d = _pthDatos();
  window._pthPago = {}; d.pago.forEach(x => { window._pthPago[x.k] = x; });
  window._pthVenc = d.venc; window._pthAviso = d.aviso;
  const total = d.pago.length + d.venc.length + d.aviso.length;
  const fecha = new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  const IC = n => '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
  const fPago = d.pago.map(x => _pthFila('<span class="mono">' + _pthRot(x.res, x.anio, x.sol) + '</span>',
    _pthE(x.imp || '—') + '<div class="pth-sub">SPS ' + spsNumHtml(x.sps) + ' · ' + _pthE(x.tipoTxt) + ' · ' + x.dias + ' días desde el aviso' +
      (x.nRec ? ' · <span class="badge badge-warn">' + x.nRec + (x.nRec > 1 ? ' avisos' : ' aviso') + '</span> último hace ' + x.diasRec + ' días' : ' · sin avisos previos') + '</div>',
    '<button class="btn btn-nv btn-sm" onclick="_pthNotificar(\'' + _pthQ(x.k) + '\')">' + IC('mail') + 'Notificar</button>')).join('');
  const fVenc = d.venc.map((p, i) => {
    const tags = []; p.items.forEach(a => { if (tags.indexOf(a.action) < 0) tags.push(a.action); });
    const txt = _pthE(tags.slice(0, 2).join(' · ')) + (tags.length > 2 ? ' · +' + (tags.length - 2) + ' más' : '');
    return _pthFila('<span class="mono">' + _pthE(p.reg.replace(/^\|sol:/, 'Sol. ')) + '</span>', _pthE(p.imp || '—') + '<div class="pth-sub">' + txt + '</div>',
      '<button class="btn btn-gh btn-sm" onclick="_pthAbrirVenc(' + i + ')">Abrir ficha</button>');
  }).join('');
  const fAviso = d.aviso.map((x, i) => _pthFila('<span class="mono">' + _pthRot(x.res, x.anio, x.sol) + '</span>',
    _pthE(x.imp || '—') + '<div class="pth-sub">SPS ' + spsNumHtml(x.sps) + ' · ' + _pthE(x.tipo) + ' · cupón por enviar</div>',
    '<button class="btn btn-nv btn-sm" onclick="_pthAbrirAviso(' + i + ')">' + IC('mail') + 'Avisar</button>')).join('');
  const cuerpo = total
    ? _pthGrupo('mail', 'var(--rd)', 'SPS sin pago por avisar', d.pago.length, fPago) +
      _pthGrupo('clock', 'var(--rd)', 'Vencidos de cuarentenas vigentes', d.venc.length, fVenc) +
      _pthGrupo('bell', '#b45309', 'SPS emitidas sin aviso al importador', d.aviso.length, fAviso)
    : '<div class="al-vacio">Sin pendientes por hoy.</div>';
  return '<div class="win pth-win" role="dialog" aria-modal="true" aria-label="Pendientes de hoy">' +
    '<div class="win-h"><div><div class="win-t">Pendientes de hoy</div><div class="pth-sub" style="text-transform:capitalize">' + _pthE(fecha) + '</div>' +
      '<div class="pth-sub">' + total + (total === 1 ? ' acción requiere' : ' acciones requieren') + ' su atención</div></div>' +
      '<button type="button" class="win-x" onclick="pthCerrar()" aria-label="Cerrar">' + IC('x') + '</button></div>' +
    '<div class="win-b pth-body">' + cuerpo + '</div>' +
    '<div class="win-f pth-foot"><span style="flex:1"></span>' +
      '<button class="btn btn-gh btn-sm" onclick="pthPosponer()">Posponer 7 días</button>' +
      '<button class="btn btn-nv btn-sm" onclick="pthIrAlertas()">Ir a Alertas</button></div></div>';
}
function pthAbrir(auto) {
  let ov = document.getElementById('pth-overlay');
  if (!ov) { ov = document.createElement('div'); ov.id = 'pth-overlay'; ov.className = 'pth-overlay'; document.body.appendChild(ov); }
  ov.innerHTML = _pthHtml();
  ov.style.display = 'flex';
  _pthSet(_pthKDia(), _pthHoyISO());
}
function pthCerrar() {
  const ov = document.getElementById('pth-overlay'); if (ov) ov.style.display = 'none';
  try { _ihHoyRender(); } catch (e) {}
}
function _pthRefrescar() {
  const ov = document.getElementById('pth-overlay');
  if (ov && ov.style.display !== 'none') ov.innerHTML = _pthHtml();
}
function pthPosponer() {
  const d = new Date(); d.setDate(d.getDate() + 7);
  _pthSet(_pthKSnooze(), d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'));
  setS('La ventana no se abrirá sola hasta dentro de 7 días. Los pendientes siguen en Alertas.', 'ok');
  pthCerrar();
}
function pthIrAlertas() { pthCerrar(); try { abrirDesdeInicio('alerts'); } catch (e) {} }
function _pthNotificar(k) { const x = (window._pthPago || {})[k]; if (x) spsRecordar(x.res, x.anio, x.sol, x.tk, x.sps); }
function _pthAbrirVenc(i) {
  const p = (window._pthVenc || [])[i]; if (!p) return;
  const st = (typeof ALERT_TAG_STAGE !== 'undefined' && ALERT_TAG_STAGE[p.tag]) || undefined;
  pthCerrar(); _ihAbrir(p.res, p.sol, st);
}
function _pthAbrirAviso(i) {
  const x = (window._pthAviso || [])[i]; if (!x) return;
  pthCerrar(); _ihAbrirClave(_tdmKey(x.res, x.anio, x.sol), x.stage);
}
// Se llama al terminar de dibujar «Hoy en la estación»: abre sola una vez al día.
function _pthAuto() {
  try {
    if (_pthSesionAbierta) return;
    const ih = document.getElementById('inicio-home');
    if (!ih || !ih.classList.contains('on')) return;
    if (!_pthUser()) return;
    const hoy = _pthHoyISO();
    if (_pthGet(_pthKDia()) === hoy) { _pthSesionAbierta = true; return; }
    const sn = _pthGet(_pthKSnooze());
    if (sn && sn >= hoy) { _pthSesionAbierta = true; return; }
    _pthSesionAbierta = true;
    if (pthTotal() > 0) pthAbrir(true);
  } catch (e) { console.warn('Pendientes de hoy:', e); }
}
