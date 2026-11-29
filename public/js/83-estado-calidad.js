// ══════════════════════════════════════════════════════════════════════
//  ESTADO ÚNICO · RESUMEN DE EXPEDIENTE · CALIDAD DE DATOS  (02-11-2026)
//  - estadoCuarentena(rows): un solo estado por expediente, con color fijo.
//  - _rzAbrir(key): resumen de solo lectura (A mixta / C / D simplificadas),
//    el mismo desde Inicio, Búsqueda, Seguimiento, Alertas, Capacidad y
//    Seguimiento General. Las etapas quedan para editar.
//  - Búsqueda › Calidad de datos: problemas por expediente con «Corregir».
// ══════════════════════════════════════════════════════════════════════
const _EQ_DEF = {
  sol:{ l:'Solicitud en proceso',        c:'s-sol' },
  vig:{ l:'Res. vigente · por ingresar', c:'s-vig' },
  ven:{ l:'Res. vencida',                c:'s-ven' },
  rec:{ l:'Recibida',                    c:'s-rec' },
  mue:{ l:'En muestreo',                 c:'s-mue' },
  ana:{ l:'En análisis',                 c:'s-ana' },
  ter:{ l:'Por terminar',                c:'s-ter' },
  lib:{ l:'A liberar',                   c:'s-lib' },
  ent:{ l:'A entregar',                  c:'s-ent' },
  cer:{ l:'Cerrada',                     c:'s-cer' }
};
function _eqN(s){ return String(s||'').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,''); }
function _eqF(rows, c){ for(const r of rows){ const v = String((r && r[c]) || '').trim(); if(v) return v; } return ''; }
function _eqTry(fn, dflt){ try { return fn(); } catch(e){ return dflt; } }
// Estado de la cuarentena a partir de sus filas de Detalle.
// Devuelve { k, label, cls, motivo, filtro } o null.
function estadoCuarentena(rows){
  rows = (rows || []).filter(Boolean);
  if(!rows.length) return null;
  const f = c => _eqF(rows, c);
  const stRaw = f('Status'), st = _eqN(stRaw), e3 = _eqN(f('Estado'));
  const filtro = rows.some(r => _eqTry(()=>_condEsFiltro(r), false));
  const out = (k, motivo) => ({ k, label:_EQ_DEF[k].l + (motivo ? ' · ' + motivo : ''), cls:_EQ_DEF[k].c, motivo:motivo || '', filtro });
  const act = c => rows.some(r => _eqTry(()=>_condCampoActivo(r[c]), false));
  const complPend = rows.some(r => _eqTry(()=>_complFilaPendiente(r), false));
  const ing = f('Fecha de Ingreso');
  const llego = !!ing || /^(recibida|injertada|plantada|muestreada|sin muestrear|indexada)$/.test(e3);
  if(rows.some(r => _eqTry(()=>_esAnulada(r), false)) || st === 'anulada') return out('cer', 'Anulada');
  if(['rechazada','cancelada','desistida'].includes(st)) return out('cer', stRaw);
  if(f('Res. Destrucción/Eliminación') || ['destruida','eliminada','a destruir','no prospero','perdida'].includes(st) || e3.indexOf('destruida en punto') >= 0)
    return out('cer', ['eliminada','a destruir','no prospero','perdida'].includes(st) ? stRaw : 'Destruida');
  if(!llego && (e3.indexOf('no recibida') === 0 || st === 'no recibida')) return out('cer', 'No recibida');
  if(!complPend){
    if(act('Entregada') || st === 'entregada') return out('cer', 'Entregada');
    if(act('Liberada') || st === 'liberada') return out('ent');
    if(act('Terminada') || st === 'terminada') return out('lib');
  }
  if(!f('Res.')) return out('sol');
  // Recepción: manda la Fecha de Ingreso (el Estado de la Etapa III puede adelantarse)
  if(!ing) return out(/vencid/.test(_eqN(f('Estado Res.'))) ? 'ven' : 'vig');
  const an = rows.filter(r => String(r['Análisis']||'').trim() || String(r['Patógenos']||'').trim());
  if(!an.length) return out('rec');
  const tomada = r => String(r['Fecha muestreo/Indexaje']||'').trim() || String(r['Fecha de envío']||'').trim();
  const lista = r => _eqTry(()=>_complEsAnalizada(r['Estado Análisis']), false);
  if(!an.some(r => tomada(r) || lista(r))) return out('rec');
  if(complPend || an.some(r => _eqTry(()=>_progFilaPendiente(r), false))) return out('mue');
  if(an.some(r => tomada(r) && !lista(r))) return out('ana');
  if(an.some(r => !tomada(r) && !lista(r))) return out('mue');
  return out('ter');
}
function _eqChip(e){
  if(!e) return '';
  return '<span class="eqc ' + e.cls + '">' + _ihEsc(e.label) + '</span>' + (e.filtro ? ' <span class="eqc s-fil" title="Cuarentena de filtro: ocupa cubículo, sin alertas ni condición ambiental">Filtro</span>' : '');
}

// ── Utilidades del resumen ──
function _rzHoy(){ const d = new Date(); d.setHours(0,0,0,0); return d; }
function _rzD(v){ return v ? _eqTry(()=>fmtDisplay(v), String(v)) : ''; }
function _rzDias(a, b){ return Math.round((b - a) / 864e5); }
function _rzClaveDeFilas(rows){
  const r0 = rows[0] || {};
  const res = String(r0['Res.']||'').trim(), sol = String(r0['Solicitud']||'').trim();
  return res ? res + '|' + _ihYr(r0['Fecha Res.']) : (sol ? '|sol:' + sol : '');
}
function _rzEsps(rows){
  const s = new Set();
  rows.forEach(r => { const e = String(r['Especie']||'').trim(); if(e && !/\bspp\.?$/i.test(e)) s.add(e); });
  if(!s.size) rows.forEach(r => { const e = String(r['Especie']||'').trim(); if(e) s.add(e); });
  return [...s];
}
function _rzMaterial(res, sol){
  const m = (typeof _matData !== 'undefined' && _matData.length) ? _matData.filter(x => {
    const mRes = String(x['Res.']||'').trim(), mSol = String(x['Solicitud']||'').trim();
    return res ? mRes === res : (!mRes && mSol === sol);
  }) : [];
  return m;
}
function _rzPlantas(rows, mat){
  let pl = parseFloat(String(_eqF(rows, 'N° Plantas')).replace(',', '.'));
  if(!(pl > 0)) pl = mat.reduce((a, x) => a + (parseFloat(String(x['Cantidad']||'').replace(',', '.')) || 0), 0);
  return pl > 0 ? Math.round(pl) : 0;
}
// Análisis del expediente, una línea por plaga y tipo, ordenadas por urgencia.
function _rzAnalisis(rows){
  const hoy = _rzHoy(), mapa = new Map();
  rows.forEach(r => {
    const tipoRaw = String(r['Análisis']||'').trim(), pat = String(r['Patógenos']||'').trim();
    if(!tipoRaw && !pat) return;
    const tipo = _eqTry(()=>_condAnalisisCanonico(tipoRaw), tipoRaw) || '—';
    const plaga = pat || tipo;
    const tom = String(r['Fecha muestreo/Indexaje']||'').trim() || String(r['Fecha de envío']||'').trim();
    const lista = _eqTry(()=>_complEsAnalizada(r['Estado Análisis']), false);
    const pend = _eqTry(()=>_progFilaPendiente(r), false);
    const fe = toSafeDate(r['Fecha Estimada Muestreo']);
    let est, cls, ord, prox = '';
    if(pend && fe && fe < hoy){ est = 'Vencido'; cls = 'r'; ord = 0; prox = _rzD(r['Fecha Estimada Muestreo']); }
    else if(pend && fe){ const d = _rzDias(hoy, fe); est = d <= 14 ? 'Próximo' : 'Programado'; cls = d <= 14 ? 'a' : 'b'; ord = d <= 14 ? 1 : 2; prox = _rzD(r['Fecha Estimada Muestreo']); }
    else if(tom && !lista){ est = 'En análisis'; cls = 'b'; ord = 3; }
    else if(lista){ const res = String(r['Resultado']||'').trim(); est = res || (_eqN(r['Estado Análisis']) === 'sin sintomas' ? 'Sin síntomas' : 'Analizada'); cls = /positiv/i.test(res) ? 'r' : (/n\/?a/i.test(res) ? 'n' : 'g'); ord = /positiv/i.test(res) ? 0 : 5; }
    else { est = 'Sin programar'; cls = 'n'; ord = 4; }
    const k = _eqN(plaga) + '|' + tipo;
    const prev = mapa.get(k);
    const item = { plaga, tipo, ult: tom ? _rzD(tom) : '', prox, est, cls, ord, fe, venc: est === 'Vencido' ? _rzDias(fe, hoy) : 0 };
    if(!prev || item.ord < prev.ord) mapa.set(k, item);
  });
  return [...mapa.values()].sort((a, b) => a.ord - b.ord || ((a.fe ? a.fe.getTime() : 9e15) - (b.fe ? b.fe.getTime() : 9e15)) || a.plaga.localeCompare(b.plaga));
}
// Levantamiento: si ya pasó y quedan muestreos pendientes, el último pendiente.
function _rzLevante(rows){
  const hoy = _rzHoy();
  let lev = toSafeDate(_eqF(rows, 'Fecha aprox. Levant.'));
  const pend = rows.filter(r => _eqTry(()=>_progFilaPendiente(r), false) || _eqTry(()=>_complFilaPendiente(r), false))
    .map(r => toSafeDate(r['Fecha Estimada Muestreo'])).filter(Boolean).sort((a, b) => b - a)[0];
  if(lev && lev < hoy && pend && pend > lev) lev = pend;
  return lev;
}
function _rzHistorial(rows){
  const ev = [];
  const add = (v, t) => { const d = toSafeDate(v); if(d) ev.push({ d, t }); };
  const f = c => _eqF(rows, c);
  add(f('Fecha Solicitud'), 'Solicitud ingresada');
  add(f('Fecha Res.'), 'Resolución de ingreso');
  add(f('Fecha de Ingreso'), 'Recepción en la ECA');
  add(f('Fecha Injertación'), 'Injertación / plantación');
  const vistos = new Set();
  rows.forEach(r => {
    const tom = String(r['Fecha muestreo/Indexaje']||'').trim() || String(r['Fecha de envío']||'').trim();
    const tipo = _eqTry(()=>_condAnalisisCanonico(r['Análisis']), '') || '';
    if(tom && tipo && !vistos.has(tom + tipo)){ vistos.add(tom + tipo); add(tom, 'Muestreo ' + tipo.toLowerCase() + (String(r['Folio']||'').trim() ? ' · folio ' + String(r['Folio']).trim() : '')); }
    const cc = String(r['Fecha Real de CCAA']||'').trim();
    if(cc && !vistos.has('cc' + cc)){ vistos.add('cc' + cc); add(cc, 'Cambio de condición ambiental'); }
    const inf = String(r['Fecha Informe Fitosanitario']||'').trim();
    if(inf && !vistos.has('in' + inf)){ vistos.add('in' + inf); add(inf, 'Informe fitosanitario'); }
  });
  add(f('Fecha Res.4'), 'Resolución de término');
  const sag = f('Fecha Último Evento SAG'); if(sag) add(sag, f('Tipo Último Evento SAG') || 'Actualización SAG');
  return ev.sort((a, b) => b.d - a.d);
}
function _rzDatos(rows, key){
  rows = rows || [];
  const f = c => _eqF(rows, c);
  const res = f('Res.'), sol = f('Solicitud');
  key = key || _rzClaveDeFilas(rows);
  const mat = _rzMaterial(res, sol);
  const hoy = _rzHoy();
  const d = { key, res, sol, anio: res ? _ihYr(f('Fecha Res.')) : '', rows, mat };
  d.estado = estadoCuarentena(rows);
  d.imp = f('Importador'); d.origen = f('Origen'); d.prov = f('Proveedor');
  d.esps = _rzEsps(rows);
  const vpe = _eqTry(()=>_matVariedadesPorEspecie_(res, sol), null);
  const vars = new Set();
  if(vpe) Object.values(vpe).forEach(s => s.forEach(v => vars.add(v)));
  else rows.forEach(r => String(r['Variedades']||'').split(',').map(x => x.trim()).filter(Boolean).forEach(v => vars.add(v)));
  d.vars = [...vars];
  d.plantas = _rzPlantas(rows, mat);
  d.cubs = _eqTry(()=>_cubiculosDeFilas(rows), []);
  d.ing = toSafeDate(f('Fecha de Ingreso'));
  d.lev = _rzLevante(rows);
  d.dia = d.ing ? Math.max(0, _rzDias(d.ing, hoy)) : null;
  d.total = (d.ing && d.lev) ? Math.max(0, _rzDias(d.ing, d.lev)) : null;
  d.fRes = _rzD(f('Fecha Res.')); d.fIng = _rzD(f('Fecha de Ingreso')); d.fInj = _rzD(f('Fecha Injertación'));
  d.fIngSol = _rzD(f('Fecha Ing. Asignada') || f('Fecha Ing. Solicitada'));
  d.cond = _eqTry(()=>_condTextoRegistro(key), null);
  d.an = _rzAnalisis(rows);
  d.hist = _rzHistorial(rows);
  d.problemas = (d.estado && d.estado.k === 'cer') ? [] : _eqTry(()=>_cqProblemasGrupo(rows, key), []);
  // Avisos, del más urgente al menos urgente
  d.externo = !!d.res && _eqTry(()=>_muestreoExterno(rows, key), false);
  const av = [];
  if(!d.externo) d.an.filter(a => a.est === 'Vencido').forEach(a => av.push({ s:'r', h:'<b>Muestreo ' + _ihEsc(a.tipo.toLowerCase()) + ' vencido</b> hace ' + a.venc + ' día' + (a.venc === 1 ? '' : 's') + ' · <i>' + _ihEsc(a.plaga) + '</i> · ' + _ihEsc(a.prox) }));
  if(d.an.some(a => a.est === 'Positivo' || /positiv/i.test(a.est))) av.push({ s:'r', h:'<b>Resultado positivo</b> en ' + d.an.filter(a => /positiv/i.test(a.est)).map(a => '<i>' + _ihEsc(a.plaga) + '</i>').join(', ') });
  if(d.estado && d.estado.k === 'ven') av.push({ s:'r', h:'<b>Plazo de ingreso vencido</b> sin recepción del material' });
  if(d.estado && d.estado.k === 'vig'){ const fi = toSafeDate(f('Fecha Ing. Asignada') || f('Fecha Ing. Solicitada')); if(fi && fi < hoy) av.push({ s:'a', h:'<b>Recepción atrasada</b> · ingreso previsto ' + _ihEsc(_rzD(f('Fecha Ing. Asignada') || f('Fecha Ing. Solicitada'))) }); }
  if(d.cond && d.cond.deberia && d.cond.deberia !== d.cond.actual && !(d.estado && d.estado.filtro)) av.push({ s:'a', h:'<b>Condición ambiental</b> · está en ' + _ihEsc(d.cond.actual) + ', debe estar en ' + _ihEsc(d.cond.deberia) });
  if(d.problemas.length) av.push({ s:'a', h:'<b>Datos incompletos (' + d.problemas.length + ')</b> · ' + d.problemas.slice(0, 3).map(p => _ihEsc(p.campo)).join(', ') + (d.problemas.length > 3 ? '…' : '') + ' · <a href="#" onclick="event.preventDefault();_rzCalidad()">Ver en Calidad de datos</a>' });
  d.avisos = av;
  d.proximo = d.an.filter(a => a.prox && a.est !== 'Vencido')[0] || null;
  return d;
}

// ── Ventana ──
let _rzCtx = null;
function _rzOv(){
  let ov = document.getElementById('rz-ov');
  if(!ov){
    ov = document.createElement('div'); ov.id = 'rz-ov';
    ov.addEventListener('mousedown', e => { if(e.target === ov) _rzCerrar(); });
    document.body.appendChild(ov);
  }
  return ov;
}
function _rzOrigen(){
  const ih = document.getElementById('inicio-home');
  if(ih && ih.classList.contains('on')) return 'Inicio';
  const m = { hist:'Búsqueda', seguimiento:'Seguimiento de muestreo', seggeneral:'Seguimiento General', alerts:'Alertas', capacidad:'Capacidad',
    importadores:'Importadores', bitacora:'Bitácora', tramites:'Trámites', config:'Configuración', usuarios:'Usuarios', voz:'Propuestas de voz' };
  const s = (typeof currentStage !== 'undefined') ? currentStage : '';
  if(m[s]) return m[s];
  if(/^[1-7]$/.test(String(s))) return 'Etapa ' + _IH_ROM[+s];
  return '';
}
function _rzKeyDown(e){
  if(!_rzCtx) return;
  if(e.key === 'Escape'){ e.preventDefault(); const mn = document.querySelector('#rz-ov .rz-menu.on'); if(mn){ mn.classList.remove('on'); return; } _rzCerrar(); return; }
  if(_rzCtx.modo === 'lista'){
    if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); _rzSel(_rzCtx.sel + (e.key === 'ArrowDown' ? 1 : -1)); return; }
    if(e.key === 'Enter'){ e.preventDefault(); _rzElegido(); return; }
    return;
  }
  if(e.key === 'Enter'){
    const t = e.target;
    if(t && (t.tagName === 'BUTTON' || t.tagName === 'SUMMARY' || t.tagName === 'A' || t.tagName === 'INPUT')) return;
    e.preventDefault(); _rzExpediente();
  }
}
function _rzMostrar(html, sol){
  const ov = _rzOv();
  ov.className = 'on' + (sol ? ' rz-sol' : '');
  ov.innerHTML = html;
  if(sol){
    const s = document.querySelector('#inicio-home.on .ih-srch');
    const w = ov.querySelector('.rz-w');
    if(s && w){ const r = s.getBoundingClientRect(); ov.style.paddingTop = Math.round(r.bottom + 10) + 'px'; ov.style.paddingLeft = Math.max(16, Math.round(r.left)) + 'px'; }
    else { ov.style.paddingTop = ''; ov.style.paddingLeft = ''; }
  } else { ov.style.paddingTop = ''; ov.style.paddingLeft = ''; }
  document.removeEventListener('keydown', _rzKeyDown, true);
  document.addEventListener('keydown', _rzKeyDown, true);
  const w = ov.querySelector('.rz-w'); if(w) setTimeout(() => { try { w.focus({ preventScroll:true }); } catch(e){} }, 0);
}
function _rzCerrar(){
  const ov = document.getElementById('rz-ov');
  if(ov){ ov.className = ''; ov.innerHTML = ''; }
  _rzCtx = null;
  document.removeEventListener('keydown', _rzKeyDown, true);
}
function _rzIco(id){ return '<svg class="ic" aria-hidden="true"><use href="#i-' + id + '"/></svg>'; }
function _rzXBtn(){ return '<button type="button" class="rz-x" onclick="_rzCerrar()" aria-label="Cerrar"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>'; }
function _rzToggleMenu(ev){
  ev.stopPropagation();
  const m = document.getElementById('rz-menu'); if(!m) return;
  m.classList.toggle('on');
  if(m.classList.contains('on')){ const b = m.querySelector('button:not([disabled])'); if(b) b.focus(); }
}

// Abre el resumen por clave (res|año o |sol:N).
function _rzAbrir(key, origen){
  if(typeof gsData === 'undefined' || !gsData || !gsData.length){ setS('Conecte Google Sheets.', 'warn'); return; }
  const rows = getRowsForKey(key);
  if(!rows.length){ setS('No se encontró el registro.', 'warn'); return; }
  _rzAbrirFilas(rows, origen, key);
}
// Abre el resumen desde una Res./año o una Sol. (módulos de consulta).
function _rzAbrirRS(res, anio, sol, origen){
  res = String(res||'').trim(); sol = String(sol||'').trim(); anio = String(anio||'').trim();
  let key = '';
  if(res) key = anio ? res + '|' + anio : _ihClaveDe(res, '');
  else if(sol) key = '|sol:' + sol;
  if(!key) return;
  let rows = getRowsForKey(key);
  if(!rows.length && res){ key = _ihClaveDe(res, ''); rows = getRowsForKey(key); }
  if(!rows.length){ setS('No se encontró el registro.', 'warn'); return; }
  _rzAbrirFilas(rows, origen, key);
}
function _rzAbrirFilas(rows, origen, key){
  rows = (rows || []).filter(Boolean);
  if(!rows.length) return;
  key = key || _rzClaveDeFilas(rows);
  const o = origen === undefined ? _rzOrigen() : origen;
  const d = _rzDatos(rows, key);
  _rzCtx = { modo:'uno', key, d, origen:o };
  _rzMostrar(d.res ? _rzHtmlRes(d, o) : _rzHtmlSol(d, o), !d.res && o === 'Inicio');
  if(d.res) _rzMvCargar(_rzCtx);
  _rzDocCargar(_rzCtx);
}
function _rzEncabezado(d, o){
  const e = _ihEsc;
  const tit = d.res
    ? 'Res. <span class="m">' + e(d.res) + (d.anio ? '/' + e(d.anio) : '') + '</span>' + (d.sol ? '<span class="m2">Sol. ' + e(d.sol) + '</span>' : '')
    : 'Sol. <span class="m">' + e(d.sol) + '</span>';
  const sub = [e(d.imp || '—'), d.esps.length ? d.esps.map(x => '<i>' + e(x) + '</i>').join(', ') : '', e(d.origen || '')].filter(Boolean).join(' · ');
  return '<header class="rz-hd"><div>' +
    (o && o !== 'Inicio' ? '<div class="rz-orig">Abierto desde <b>' + e(o) + '</b> · solo lectura</div>' : '') +
    '<h2>' + tit + _eqChip(d.estado) + (d.externo ? ' <span class="eqc s-fil" title="No se programa ni genera avisos de muestreo">Muestreo externo</span>' : '') + '</h2>' +
    '<div class="rz-sub">' + sub + '</div></div>' + _rzXBtn() + '</header>';
}
function _rzAvisosHtml(d){
  const av = d.avisos;
  if(!av.length){
    const p = d.proximo;
    return '<div class="rz-att ok"><span><b>Al día</b>' + (p ? ' · próximo muestreo ' + _ihEsc(p.prox) + ' · <i>' + _ihEsc(p.plaga) + '</i>' : '') + '</span></div>';
  }
  const resto = av.slice(1);
  return '<div class="rz-att ' + av[0].s + '"><span>' + av[0].h + '</span>' +
    (resto.length ? '<button type="button" onclick="document.getElementById(\'rz-mas\').classList.toggle(\'on\')">+' + resto.length + ' aviso' + (resto.length === 1 ? '' : 's') + '</button>' : '') + '</div>' +
    (resto.length ? '<div class="rz-mas" id="rz-mas">' + resto.map(a => '<div class="rz-att ' + a.s + '"><span>' + a.h + '</span></div>').join('') + '</div>' : '');
}
function _rzPie(d){
  const ok = (typeof window._ihAllowed === 'function') ? window._ihAllowed : () => true;
  const et = _eqTry(()=>_ihEtapaReg(d.rows).n, 1);
  const items = [];
  if(d.res && et !== 4 && ok(4)) items.push('<button type="button" onclick="_rzExpediente(4)">' + _rzIco('pencil') + 'Editar en Etapa IV · Muestreo</button>');
  if(d.res && et !== 3 && ok(3)) items.push('<button type="button" onclick="_rzExpediente(3)">Editar en Etapa III · Recepción</button>');
  if(ok('bitacora')) items.push('<button type="button" onclick="_rzBitacora()">' + _rzIco('file') + 'Bitácora de esta cuarentena</button>');
  if(d.res) items.push('<button type="button" onclick="_rzTdm()">' + _rzIco('download') + 'Ficha TDM</button>');
  if(d.res) items.push(d.externo
    ? '<button type="button" onclick="_mmMarcarDesdeResumen(\'ECA\')">' + _rzIco('calendar') + 'Programar muestreo en la ECA</button>'
    : '<button type="button" onclick="_mmMarcarDesdeResumen(\'Externo\')">' + _rzIco('eye-off') + 'Marcar muestreo externo (no programar)</button>');
  items.push('<hr>');
  items.push('<button type="button" onclick="_rzCopiar()">' + _rzIco('copy') + 'Copiar resumen</button>');
  items.push('<button type="button" onclick="_rzCopiarEnlace()">' + _rzIco('clip') + 'Copiar enlace</button>');
  const volver = _rzCtx && _rzCtx.origen && _rzCtx.origen !== 'Inicio' ? '<button type="button" class="rz-btn" onclick="_rzCerrar()">← Volver a ' + _ihEsc(_rzCtx.origen) + '</button>' : '';
  return '<footer class="rz-ft"><div class="l">' + volver +
    '<button type="button" class="rz-btn p" onclick="_rzExpediente()">' + (d.res ? 'Abrir expediente' : 'Abrir solicitud') + ' · Etapa ' + _IH_ROM[et] + '</button>' +
    '<div class="rz-dd"><button type="button" class="rz-btn" onclick="_rzToggleMenu(event)" aria-haspopup="true">Más ▾</button><div class="rz-menu" id="rz-menu" onclick="event.stopPropagation()">' + items.join('') + '</div></div>' +
    '</div><span class="rz-kh"><kbd>Enter</kbd> abrir · <kbd>Esc</kbd> cerrar</span></footer>';
}
function _rzHtmlRes(d, o){
  const e = _ihEsc;
  const figs = [];
  if(d.plantas) figs.push('<span><b>' + d.plantas + '</b> plantas</span>');
  figs.push('<span>Cub. <b>' + (d.cubs.length ? e(d.cubs.join(' / ')) : '—') + '</b></span>');
  if(d.dia !== null) figs.push('<span>Día <b>' + d.dia + '</b>' + (d.total ? ' de ' + d.total : '') + '</span>');
  else if(d.fIngSol) figs.push('<span>Ingreso previsto <b>' + e(d.fIngSol) + '</b></span>');
  if(d.lev) figs.push('<span>Levanta <b>' + e(_rzD(_progIso(d.lev))) + '</b></span>');
  const cond = d.cond ? (d.cond.deberia && d.cond.deberia !== d.cond.actual
    ? e(d.cond.actual) + ' · <span class="rz-ko">debe ' + e(d.cond.deberia) + '</span>' : e(d.cond.actual)) : '—';
  const kd = [
    ['Variedades', d.vars.length ? (d.vars.length > 8 ? d.vars.length + ' · ' + e(d.vars.slice(0, 6).join(', ')) + ' y ' + (d.vars.length - 6) + ' más' : e(d.vars.join(', '))) : '—', ''],
    ['Fecha de resolución', e(d.fRes || '—'), 'mono'],
    ['Recepción', e(d.fIng || (d.fIngSol ? 'prevista ' + d.fIngSol : '—')), 'mono'],
    ['Injertación', e(d.fInj || '—'), 'mono'],
    ['Condición ambiental', cond, ''],
    ['Proveedor', e(d.prov || '—'), '']
  ].map(x => '<div><dt>' + x[0] + '</dt><dd' + (x[2] ? ' class="' + x[2] + '"' : '') + '>' + x[1] + '</dd></div>').join('');
  const nPend = d.an.filter(a => a.ord <= 2).length, nRes = d.an.filter(a => a.ord === 5).length;
  const anRes = d.an.length ? [nPend ? nPend + ' pendiente' + (nPend === 1 ? '' : 's') : '', nRes ? nRes + ' con resultado' : ''].filter(Boolean).join(' · ') || d.an.length + ' plaga' + (d.an.length === 1 ? '' : 's') : 'sin plagas cargadas';
  const anHtml = d.an.length ? '<div class="rz-tb"><table><thead><tr><th>Plaga</th><th>Tipo</th><th>Último</th><th>Próximo</th><th>Estado</th></tr></thead><tbody>' +
    d.an.map(a => '<tr' + (a.ord >= 5 ? ' class="g"' : '') + '><td><i>' + e(a.plaga) + '</i></td><td>' + e(a.tipo) + '</td><td class="m">' + e(a.ult || '—') + '</td><td class="m' + (a.est === 'Vencido' ? ' rz-ko' : '') + '">' + e(a.prox || '—') + '</td><td><span class="rz-b ' + a.cls + '">' + e(a.est) + '</span></td></tr>').join('') +
    '</tbody></table></div>' : '<div class="rz-vacio" style="padding:0">Aún no hay plagas cargadas en la Etapa IV.</div>';
  const matHtml = _rzMatHtml(d);
  const hist = d.hist;
  const histHtml = hist.length ? '<div class="rz-tl">' + hist.slice(0, 12).map(h => '<div><span class="d">' + e(_rzD(_progIso(h.d))) + '</span><span>' + e(h.t) + '</span></div>').join('') + '</div>' : '<div class="rz-vacio" style="padding:0">Sin eventos registrados.</div>';
  return '<section class="rz-w" role="dialog" aria-modal="true" aria-label="Resumen Res. ' + e(d.res) + '" tabindex="-1">' +
    _rzEncabezado(d, o) + _rzAvisosHtml(d) +
    '<div class="rz-figs">' + figs.join('') + '</div>' +
    '<dl class="rz-kd">' + kd + '</dl>' +
    '<div class="rz-acc">' +
      '<details><summary><b>Análisis</b><span>' + e(anRes) + '</span></summary><div class="rz-in">' + anHtml + '</div></details>' +
      '<details open id="rz-mv-det"><summary><b>Muestras por variedad</b><span id="rz-mv-sum">cargando…</span></summary><div class="rz-in" id="rz-mv-in"><div class="rz-vacio" style="padding:0">Cargando muestras…</div></div></details>' +
      '<details><summary><b>Material</b><span>' + e(_rzMatResumen(d)) + '</span></summary><div class="rz-in">' + matHtml + '</div></details>' +
      '<details><summary><b>Historial</b><span>' + (hist.length ? 'último: ' + e(_rzD(_progIso(hist[0].d))) : 'sin eventos') + '</span></summary><div class="rz-in">' + histHtml + '</div></details>' +
      '<details id="rz-doc-det"><summary><b>Documentos</b><span id="rz-doc-sum">…</span></summary><div class="rz-in" id="rz-doc-in"></div></details>' +
    '</div>' + _rzPie(d) + '</section>';
}
function _rzMatResumen(d){
  if(d.mat.length){
    const n = d.mat.length;
    return n + ' variedad' + (n === 1 ? '' : 'es') + (d.plantas ? ' · ' + d.plantas + ' plantas' : '');
  }
  return d.vars.length ? d.vars.length + ' variedad' + (d.vars.length === 1 ? '' : 'es') : 'sin material';
}
function _rzMatHtml(d){
  const e = _ihEsc;
  if(!d.mat.length) return '<div class="rz-vacio" style="padding:0">' + (d.vars.length ? e(d.vars.join(', ')) : 'Sin material registrado.') + '</div>';
  return '<div class="rz-tb"><table><thead><tr><th>Especie</th><th>Variedad</th><th>Portainjerto</th><th class="n">Plantas</th></tr></thead><tbody>' +
    d.mat.map(m => '<tr><td><i>' + e(m['Especie'] || '') + '</i></td><td>' + e(m['Variedad'] || '—') + '</td><td>' + e(m['Portainjerto'] || '—') + '</td><td class="n">' + e(m['Cantidad'] || '—') + '</td></tr>').join('') +
    '</tbody></table></div>';
}
function _rzHtmlSol(d, o){
  const e = _ihEsc;
  const falta = [];
  d.problemas.forEach(p => falta.push(p.campo.toLowerCase()));
  if(!d.fIngSol) falta.push('fecha de ingreso solicitada');
  const att = falta.length
    ? '<div class="rz-att a"><span><b>Falta para emitir:</b> ' + e([...new Set(falta)].join(' · ')) + '</span></div>'
    : '<div class="rz-att a"><span><b>Pendiente:</b> emitir la resolución de ingreso</span></div>';
  const figs = [];
  if(d.plantas) figs.push('<span><b>' + d.plantas + '</b> plantas</span>');
  figs.push('<span><b>' + d.esps.length + '</b> especie' + (d.esps.length === 1 ? '' : 's') + ' · <b>' + d.vars.length + '</b> variedad' + (d.vars.length === 1 ? '' : 'es') + '</span>');
  if(d.fIngSol) figs.push('<span>Ingreso previsto <b>' + e(d.fIngSol) + '</b></span>');
  const vpe = _eqTry(()=>_matVariedadesPorEspecie_('', d.sol), null);
  const matTxt = vpe ? Object.keys(vpe).map(k => '<i>' + e(k) + '</i>' + (vpe[k].size ? ' (' + e([...vpe[k]].join(', ')) + ')' : '')).join(' · ') : (d.esps.map(x => '<i>' + e(x) + '</i>').join(', ') || '—');
  const pl = [...new Set(d.rows.map(r => String(r['Patógenos']||'').trim()).filter(Boolean))];
  return '<section class="rz-w" role="dialog" aria-modal="true" aria-label="Resumen Sol. ' + e(d.sol) + '" tabindex="-1">' +
    _rzEncabezado(d, o) + att +
    '<div class="rz-figs">' + figs.join('') + '</div>' +
    '<dl class="rz-kd"><div><dt>Material</dt><dd>' + matTxt + '</dd></div><div><dt>Plagas</dt><dd>' + (pl.length ? pl.map(x => '<i>' + e(x) + '</i>').join(', ') : 'Se cargan con la resolución') + '</dd></div>' +
    '<div><dt>Solicitud</dt><dd class="mono">' + e(_rzD(_eqF(d.rows, 'Fecha Solicitud')) || '—') + '</dd></div><div><dt>Proveedor</dt><dd>' + e(d.prov || '—') + '</dd></div></dl>' +
    '<div class="rz-acc"><details id="rz-doc-det"><summary><b>Documentos</b><span id="rz-doc-sum">…</span></summary><div class="rz-in" id="rz-doc-in"></div></details></div>' +
    _rzPie(d) + '</section>';
}

// ── Varias coincidencias (D simplificada) ──
function _rzElegir(ops, origen){
  const o = origen === undefined ? _rzOrigen() : origen;
  const items = ops.map(op => {
    const d = _rzDatos(op.rows, op.key);
    return { op, d };
  });
  _rzCtx = { modo:'lista', items, sel:0, origen:o, num: ops[0] ? ops[0].num : '' };
  _rzPintarLista();
}
function _rzPintarLista(){
  const c = _rzCtx; if(!c) return;
  const e = _ihEsc;
  const html = '<section class="rz-w" role="dialog" aria-modal="true" aria-label="Coincidencias" tabindex="-1" style="width:min(640px,100%)">' +
    '<header class="rz-hd"><div><h2>' + c.items.length + ' coincidencias para <span class="m">' + e(c.num) + '</span></h2><div class="rz-sub">Elija cuál ver</div></div>' + _rzXBtn() + '</header>' +
    '<div class="rz-lst">' + c.items.map((it, i) => {
      const d = it.d, sel = i === c.sel;
      const tit = d.res ? 'Res. <span class="rz-mono">' + e(d.res) + (d.anio ? '/' + e(d.anio) : '') + '</span>' : 'Sol. <span class="rz-mono">' + e(d.sol) + '</span>';
      const sub = [d.esps.map(x => '<i>' + e(x) + '</i>').join(', '), e(d.origen || ''), d.plantas ? d.plantas + ' plantas' : '', d.res && d.sol ? 'Sol. ' + e(d.sol) : ''].filter(Boolean).join(' · ');
      const av = d.avisos[0];
      return '<button type="button" class="' + (sel ? 'sel' : '') + '" onclick="_rzSel(' + i + ',true)"><span class="m"><b>' + tit + '</b> · ' + e(d.imp || '—') + '<small>' + sub + '</small></span>' + _eqChip(d.estado) + '</button>' +
        (sel && av ? '<div class="rz-att ' + av.s + '"><span>' + av.h + '</span></div>' : '');
    }).join('') + '</div>' +
    '<footer class="rz-ft"><div class="l"><button type="button" class="rz-btn p" onclick="_rzElegido()">Ver resumen</button></div><span class="rz-kh"><kbd>↑</kbd> <kbd>↓</kbd> elegir · <kbd>Enter</kbd> ver · <kbd>Esc</kbd> cerrar</span></footer></section>';
  _rzMostrar(html, false);
}
function _rzSel(i, abrir){
  const c = _rzCtx; if(!c || c.modo !== 'lista') return;
  if(abrir && i === c.sel){ _rzElegido(); return; }
  c.sel = Math.max(0, Math.min(c.items.length - 1, i));
  _rzPintarLista();
}
function _rzElegido(){
  const c = _rzCtx; if(!c || c.modo !== 'lista') return;
  const it = c.items[c.sel]; if(!it) return;
  _rzAbrirFilas(it.op.rows, c.origen, it.op.key);
}

// Alertas: algunas traen solo el rótulo («Res. 61 / 2025», «Sol. 280»).
function _rzAbrirAlerta(a, anio){
  let res = String(a.resolucion||'').trim(), sol = String(a.solicitud||'').trim();
  if(!res && !sol){
    const t = String(a.reg || a.key || '');
    const m = t.match(/Res\.?\s*(\d+)\s*(?:\/\s*(\d{4}))?/i), n = t.match(/Sol\.?\s*(\d+)/i) || t.match(/\|sol:(\d+)/i);
    if(m){ res = m[1]; anio = anio || m[2] || ''; } else if(n) sol = n[1];
  }
  if(!res && !sol){ setS('La alerta no indica la resolución o solicitud.', 'warn'); return; }
  _rzAbrirRS(res, anio, res ? '' : sol);
}

// ── Acciones ──
function _rzExpediente(stage){
  const c = _rzCtx; if(!c || !c.key) return;
  const key = c.key;
  _rzCerrar();
  _ihAbrirClave(key, stage);
}
async function _rzBitacora(){
  const c = _rzCtx; if(!c) return;
  const rows = c.d.rows;
  _rzCerrar();
  try { ocultarInicio(); } catch(e){}
  try {
    await cargarFilaMulti(rows);
    _bitacoraAlcance = 'registro';
    try { _bitSyncChipsAlcance(); } catch(e){}
    goStage('bitacora');
  } catch(e){ setS('No se pudo abrir la bitácora.', 'warn'); }
}
function _rzTdm(){
  const c = _rzCtx; if(!c) return;
  const key = c.key;
  _rzCerrar();
  try { abrirFichaTdm([key]); } catch(e){ setS('No se pudo abrir la ficha TDM.', 'warn'); }
}
function _rzTexto(d){
  const L = [];
  L.push(d.res ? 'Res. ' + d.res + (d.anio ? '/' + d.anio : '') + (d.sol ? ' · Sol. ' + d.sol : '') : 'Sol. ' + d.sol);
  L.push([d.imp, d.esps.join(', '), d.origen].filter(Boolean).join(' · '));
  if(d.estado) L.push('Estado: ' + d.estado.label + (d.estado.filtro ? ' (filtro)' : ''));
  d.avisos.forEach(a => L.push('Aviso: ' + a.h.replace(/<[^>]+>/g, '').replace(/ · Ver en Calidad de datos$/, '')));
  const fig = [];
  if(d.plantas) fig.push(d.plantas + ' plantas');
  if(d.cubs.length) fig.push('Cub. ' + d.cubs.join(' / '));
  if(d.dia !== null) fig.push('día ' + d.dia + (d.total ? ' de ' + d.total : ''));
  if(d.lev) fig.push('levanta ' + _rzD(_progIso(d.lev)));
  if(fig.length) L.push(fig.join(' · '));
  if(d.vars.length) L.push('Variedades: ' + d.vars.join(', '));
  if(d.fRes) L.push('Fecha de resolución: ' + d.fRes + (d.fIng ? ' · Recepción: ' + d.fIng : '') + (d.fInj ? ' · Injertación: ' + d.fInj : ''));
  if(d.an.length){ L.push('Análisis:'); d.an.forEach(a => L.push('  - ' + a.plaga + ' (' + a.tipo + '): ' + a.est + (a.prox ? ' · ' + a.prox : (a.ult ? ' · ' + a.ult : '')))); }
  return L.join('\n');
}
function _rzCopiarTxt(t, ok){
  const fin = () => setS(ok, 'ok');
  try {
    if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(t).then(fin, () => { _rzCopiarAlt(t); fin(); }); return; }
  } catch(e){}
  _rzCopiarAlt(t); fin();
}
function _rzCopiarAlt(t){
  const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
  document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch(e){} ta.remove();
}
function _rzCopiar(){ const c = _rzCtx; if(!c || !c.d) return; _rzCopiarTxt(_rzTexto(c.d), 'Resumen copiado.'); const m = document.getElementById('rz-menu'); if(m) m.classList.remove('on'); }
function _rzEnlace(d){
  const base = location.origin + location.pathname;
  return base + (d.res ? '#res=' + encodeURIComponent(d.res + (d.anio ? '-' + d.anio : '')) : '#sol=' + encodeURIComponent(d.sol));
}
function _rzCopiarEnlace(){ const c = _rzCtx; if(!c || !c.d) return; _rzCopiarTxt(_rzEnlace(c.d), 'Enlace copiado: al abrirlo se muestra este resumen.'); const m = document.getElementById('rz-menu'); if(m) m.classList.remove('on'); }
// Enlace directo: #res=1842-2026 o #sol=412 abre el resumen al cargar los datos.
function _rzDesdeHash(){
  const h = decodeURIComponent(String(location.hash || ''));
  const m = h.match(/^#(res|sol)=(\d{1,6})(?:-(\d{4}))?$/i);
  if(!m) return false;
  if(typeof gsData === 'undefined' || !gsData || !gsData.length) return null;
  try { history.replaceState(null, '', location.pathname + location.search); } catch(e){}
  if(m[1].toLowerCase() === 'res') _rzAbrirRS(m[2], m[3] || '', '', 'Enlace');
  else _rzAbrirRS('', '', m[2], 'Enlace');
  return true;
}
(function(){
  let n = 0;
  const t = setInterval(() => { n++; const r = _eqTry(_rzDesdeHash, false); if(r !== null || n > 120) clearInterval(t); }, 1000);
  window.addEventListener('hashchange', () => { _eqTry(_rzDesdeHash, false); });
})();
document.addEventListener('click', e => { const m = document.getElementById('rz-menu'); if(m && m.classList.contains('on') && !e.target.closest('.rz-dd')) m.classList.remove('on'); });

// ══ Calidad de datos ══
const _CQ_CAT = { fechas:'Fechas incoherentes', folio:'Muestreo sin folio o correlativo', oblig:'Campos obligatorios vacíos', cierre:'Cierre incompleto', formato:'Formato' };
let _cqFiltro = '', _cqCerradas = false, _cqLista = [];
// Problemas de un expediente (sus filas de Detalle). [{sev, cat, problema, campo, valor, etapa}]
function _cqProblemasGrupo(rows, key){
  rows = rows || []; const out = [];
  const f = c => _eqF(rows, c);
  const add = (sev, cat, problema, campo, valor, etapa) => out.push({ sev, cat, problema, campo, valor:valor || '—', etapa });
  const res = f('Res.'), est = estadoCuarentena(rows), k = est ? est.k : '';
  const cerrada = k === 'cer';
  const llego = !!f('Fecha de Ingreso');
  // Obligatorios
  if(!f('Origen')) add('r', 'oblig', 'Campo obligatorio vacío', 'País de origen', '', 1);
  if(!f('Importador')) add('r', 'oblig', 'Campo obligatorio vacío', 'Importador', '', 1);
  if(!_rzEsps(rows).length) add('r', 'oblig', 'Campo obligatorio vacío', 'Especie', '', 1);
  if(!f('Proveedor')) add('a', 'oblig', 'Campo obligatorio vacío', 'Proveedor', '', 1);
  const vpe = _eqTry(()=>_matVariedadesPorEspecie_(res, f('Solicitud')), null);
  const hayVar = (vpe && Object.values(vpe).some(s => s.size)) || rows.some(r => String(r['Variedades']||'').trim());
  if(!hayVar) add('a', 'oblig', 'Campo obligatorio vacío', 'Variedad', '', 1);
  if(res && llego && !cerrada && !_eqTry(()=>_cubiculosDeFilas(rows), []).length) add('a', 'oblig', 'Recibida sin cubículo asignado', 'Cubículo', '', 3);
  if(res && llego && ['mue','ana','ter','lib','ent'].includes(k) && !f('Fecha Injertación')) add('a', 'oblig', 'Sin fecha de injertación o plantación', 'Fecha injertación', '', 3);
  // Fechas
  const dRes = toSafeDate(f('Fecha Res.')), dIng = toSafeDate(f('Fecha de Ingreso'));
  if(dRes && dIng && dIng < dRes) add('r', 'fechas', 'Recepción anterior a la resolución', 'Fecha de recepción', _rzD(f('Fecha de Ingreso')) + ' < ' + _rzD(f('Fecha Res.')), 3);
  const tomas = rows.map(r => String(r['Fecha muestreo/Indexaje']||'').trim()).filter(Boolean);
  if(dIng){ const ant = tomas.map(t => toSafeDate(t)).filter(x => x && x < dIng).sort((a, b) => a - b)[0]; if(ant) add('r', 'fechas', 'Muestreo anterior a la recepción', 'Fecha muestreo', _rzD(_progIso(ant)) + ' < ' + _rzD(f('Fecha de Ingreso')), 4); }
  const dInj = toSafeDate(f('Fecha Injertación'));
  if(dInj && dIng && dInj < dIng) add('a', 'fechas', 'Injertación anterior a la recepción', 'Fecha injertación', _rzD(f('Fecha Injertación')) + ' < ' + _rzD(f('Fecha de Ingreso')), 3);
  // Folio y correlativo SISVEG en muestras tomadas
  const sinFolio = new Set(), sinCorr = new Set();
  rows.forEach(r => {
    const tom = String(r['Fecha muestreo/Indexaje']||'').trim() || String(r['Fecha de envío']||'').trim();
    if(!tom || !(String(r['Análisis']||'').trim() || String(r['Patógenos']||'').trim())) return;
    const tipo = _eqTry(()=>_condAnalisisCanonico(r['Análisis']), '') || String(r['Análisis']||'').trim() || 'análisis';
    if(_eqN(tipo) === 'entomologico' && /no aplica|n\/a/i.test(String(r['Folio']||''))) return;
    if(!String(r['Folio']||'').trim()) sinFolio.add(tipo);
    else if(!String(r['Corr. Desde']||'').trim()) sinCorr.add(tipo);
  });
  const ext = _eqTry(()=>_muestreoExterno(rows, key), false);
  if(sinFolio.size && !ext) add('r', 'folio', 'Muestra tomada sin folio SISVEG', 'Folio · ' + [...sinFolio].join(', '), '', 4);
  if(sinCorr.size && !ext) add('a', 'folio', 'Muestra con folio y sin correlativo', 'Correlativo · ' + [...sinCorr].join(', '), '', 4);
  // Cierre
  if(['lib','ent'].includes(k) || (k === 'cer' && est.motivo === 'Entregada')){
    if(!f('N° Plantas Finales')) add('a', 'cierre', 'Terminada sin plantas finales', 'N° plantas finales', '', 6);
    if(!f('Res. Término') && !f('Fecha Res.4')) add('b', 'cierre', 'Terminada sin resolución de término', 'Res. término', '', 7);
  }
  // Formato
  const esp = _rzEsps(rows).find(x => !/spp\.?$/i.test(x) && !/^[A-Z][a-z]+ (x |× )?[a-z]/.test(x));
  if(esp) add('b', 'formato', 'Especie sin nomenclatura científica', 'Especie', esp, 1);
  return out;
}
function _cqCalcular(){
  const anio = _eqTry(_anioDesde, 2023);
  const grupos = new Map();
  (gsData || []).forEach(r => {
    const res = String(r['Res.']||'').trim(), sol = String(r['Solicitud']||'').trim();
    const k = res ? res + '|' + _ihYr(r['Fecha Res.']) : (sol ? '|sol:' + sol : '');
    if(!k) return;
    (grupos.get(k) || grupos.set(k, []).get(k)).push(r);
  });
  const lista = [];
  grupos.forEach((rows, key) => {
    const f = c => _eqF(rows, c);
    const y = parseInt(_ihYr(f('Fecha Res.') || f('Fecha Solicitud')), 10);
    if(!y || y < anio) return;
    const est = estadoCuarentena(rows);
    if(!_cqCerradas && est && est.k === 'cer') return;
    _cqProblemasGrupo(rows, key).forEach(p => lista.push({ ...p, key, est, res:f('Res.'), sol:f('Solicitud'), anioRes: f('Res.') ? _ihYr(f('Fecha Res.')) : '', imp:f('Importador') }));
  });
  const ord = { r:0, a:1, b:2 };
  lista.sort((a, b) => ord[a.sev] - ord[b.sev] || a.cat.localeCompare(b.cat) || ((+b.res || 0) - (+a.res || 0)) || ((+b.sol || 0) - (+a.sol || 0)));
  return lista;
}
function _cqRender(){
  const box = document.getElementById('cq-box'); if(!box) return;
  if(typeof gsData === 'undefined' || !gsData || !gsData.length){ box.innerHTML = '<div class="rz-vacio">Conecte Google Sheets para revisar los datos.</div>'; return; }
  _cqLista = _cqCalcular();
  const e = _ihEsc, cnt = { '':_cqLista.length };
  Object.keys(_CQ_CAT).forEach(k => cnt[k] = _cqLista.filter(x => x.cat === k).length);
  const exps = new Set(_cqLista.map(x => x.key)).size;
  const cn = (k, l, cls) => '<button type="button" class="cq-cn' + (_cqFiltro === k ? ' on' : '') + '" onclick="_cqSetFiltro(\'' + k + '\')"><span>' + l + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + cnt[k] + '</b></button>';
  const vis = _cqLista.filter(x => !_cqFiltro || x.cat === _cqFiltro);
  const sevTxt = { r:'Alta', a:'Media', b:'Baja' };
  box.innerHTML =
    '<div class="cq-cnt">' + cn('', 'Todos', '') + cn('fechas', _CQ_CAT.fechas, 'r') + cn('folio', _CQ_CAT.folio, 'r') + cn('oblig', _CQ_CAT.oblig, 'a') + cn('cierre', _CQ_CAT.cierre, 'a') + cn('formato', _CQ_CAT.formato, '') + '</div>' +
    '<div class="cq-bar"><span><b>' + _cqLista.length + '</b> problema' + (_cqLista.length === 1 ? '' : 's') + ' en <b>' + exps + '</b> expediente' + (exps === 1 ? '' : 's') + ' · desde ' + _eqTry(_anioDesde, 2023) + '</span>' +
    '<label><input type="checkbox" ' + (_cqCerradas ? 'checked ' : '') + 'onchange="_cqCerradas=this.checked;_cqRender()"> Incluir cerradas</label>' +
    '<span style="flex:1"></span><button type="button" class="btn btn-gh btn-sm" onclick="_cqExportar()">' + _rzIco('download') + 'Exportar Excel</button>' +
    '<button type="button" class="btn btn-gh btn-sm" onclick="_cqRender()">' + _rzIco('refresh') + 'Revisar de nuevo</button></div>' +
    '<div class="tbl-wrap" style="max-height:62vh;overflow:auto"><table class="tbl" id="cq-tbl"><thead><tr><th>Gravedad</th><th>Res. / Sol.</th><th>Estado</th><th>Importador</th><th>Problema</th><th>Campo</th><th>Valor actual</th><th></th></tr></thead><tbody>' +
    (vis.length ? vis.slice(0, 600).map((x, i) => {
      const id = x.res ? 'Res. ' + x.res + (x.anioRes ? '/' + x.anioRes : '') : 'Sol. ' + x.sol;
      const idx = _cqLista.indexOf(x);
      return '<tr><td><span class="cq-sev ' + x.sev + '"></span>' + sevTxt[x.sev] + '</td>' +
        '<td style="font-family:var(--mono)"><a href="#" class="lnk-reg" onclick="event.preventDefault();_rzAbrir(\'' + e(x.key) + '\',\'Calidad de datos\')">' + e(id) + '</a></td>' +
        '<td>' + _eqChip(x.est) + '</td><td class="w">' + e(x.imp || '—') + '</td><td class="w">' + e(x.problema) + '</td><td class="w">' + e(x.campo) + '</td>' +
        '<td style="font-family:var(--mono)">' + e(x.valor) + '</td>' +
        '<td><button type="button" class="btn btn-gh btn-sm" onclick="_cqCorregir(' + idx + ')">Corregir · Etapa ' + _IH_ROM[x.etapa] + '</button></td></tr>';
    }).join('') : '<tr><td colspan="8" style="padding:18px;text-align:center;color:#15803D">Sin problemas en este grupo.</td></tr>') +
    '</tbody></table></div>' +
    (vis.length > 600 ? '<div style="font-size:12px;color:#64748B;margin-top:6px">Se muestran 600 de ' + vis.length + '. Exporte a Excel para ver todos.</div>' : '');
}
function _cqSetFiltro(k){ _cqFiltro = k; _cqRender(); }
function _cqCorregir(i){
  const x = _cqLista[i]; if(!x) return;
  _ihAbrirClave(x.key, x.etapa);
  setTimeout(() => { try { setS('Corregir: ' + x.campo + ' — ' + x.problema + '.', 'warn'); } catch(e){} }, 400);
}
function _cqExportar(){
  const sevTxt = { r:'Alta', a:'Media', b:'Baja' };
  const vis = _cqLista.filter(x => !_cqFiltro || x.cat === _cqFiltro);
  const cols = ['Gravedad','Res.','Año Res.','Solicitud','Estado','Importador','Problema','Campo','Valor actual','Etapa'];
  const filas = vis.map(x => [sevTxt[x.sev], x.res, x.anioRes, x.sol, x.est ? x.est.label : '', x.imp, x.problema, x.campo, x.valor, _IH_ROM[x.etapa]]);
  try { _xlsxDescargar(cols, filas, 'Calidad de datos', 'ECA calidad de datos ' + new Date().toISOString().slice(0, 10)); }
  catch(e){ setS('No se pudo exportar.', 'warn'); }
}
function _rzCalidad(){
  _rzCerrar();
  try { abrirDesdeInicio('hist'); } catch(e){ try { goStage('hist'); } catch(e2){} }
  setTimeout(() => { try { showPanelTab(6); } catch(e){} }, 150);
}

// ══ Resumen › Muestras por variedad (solo lectura) ══
// Fuente: pestaña MuestrasSISVEG (N° M, tomada, no muestreable) + Material
// (recepción y brotación R1/R2). Se marca en Etapa IV › Muestreo › Marcar muestras tomadas.
let _rzMvCache = { t:0, filas:null, p:null }, _rzMvFiltro = '';
const _RZ_NM_TIPO = { V:'Virológico', VIR:'Virológico', H:'Micológico', MIC:'Micológico', B:'Bacteriológico', BAC:'Bacteriológico', F:'Fitoplasma', FIT:'Fitoplasma', E:'Entomológico', ENT:'Entomológico', N:'Nematológico', NEM:'Nematológico' };
async function _rzMvLeerHoja(){
  if(_rzMvCache.filas && Date.now() - _rzMvCache.t < 60000) return _rzMvCache.filas;
  if(_rzMvCache.p) return _rzMvCache.p;
  _rzMvCache.p = (async () => {
    const tok = (typeof accessToken !== 'undefined' && accessToken) ? accessToken : '';
    const url = BASE_URL + '/' + GS.sheetId + '/values/' + encodeURIComponent(SHEET_MUESTRAS) + (tok ? '' : '?key=' + GS.apiKey);
    const r = await fetch(url, tok ? { headers:{ Authorization:'Bearer ' + tok } } : {});
    const j = await r.json().catch(() => ({}));
    if(!r.ok) throw new Error((j.error && j.error.message) || ('HTTP ' + r.status));
    const vals = j.values || [], hdr = vals[0] || MUESTRAS_HEADERS;
    const filas = vals.slice(1).map(row => { const o = {}; hdr.forEach((h, i) => o[h] = row[i] || ''); return o; });
    _rzMvCache = { t:Date.now(), filas, p:null };
    return filas;
  })();
  try { return await _rzMvCache.p; } catch(e){ _rzMvCache.p = null; throw e; }
}
async function _rzMvCargar(ctx){
  const d = ctx && ctx.d; if(!d) return;
  let filas = [];
  try { filas = await _rzMvLeerHoja(); }
  catch(e){ if(_rzCtx === ctx){ const b = document.getElementById('rz-mv-in'), s = document.getElementById('rz-mv-sum'); if(s) s.textContent = 'no disponible'; if(b) b.innerHTML = '<div class="rz-vacio" style="padding:0">No se pudo leer MuestrasSISVEG (' + _ihEsc(e.message) + '). Se ve en Etapa IV › Muestreo › Marcar muestras tomadas.</div>'; } return; }
  if(_rzCtx !== ctx) return;
  ctx.mv = _rzMvDatos(d, filas);
  _rzMvFiltro = '';
  _rzMvPintar();
}
function _rzMvDatos(d, filas){
  const id = { res:d.res, anio:d.anio, sol:d.sol };
  const ms = _eqTry(() => _mDedup(filas.filter(o => _mEsDelRegistro(o, id)).map(_mObj)), []);
  const porK = new Map(ms.map(x => [_mKey(x.especie, x.variedad), x]));
  const rec = new Set(_eqTry(() => _etqVariedades(d.res, d.sol, null, true), []).map(v => _mKey(v.especie, v.variedad)));
  const matK = new Map(d.mat.map(m => [_mKey(m['Especie'], m['Variedad']), m]));
  const items = [], vistos = new Set();
  const add = (esp, va) => { const k = _mKey(esp, va); if(!va || vistos.has(k)) return; vistos.add(k); items.push({ esp, va, k }); };
  _eqTry(() => _mVariedadesOrdenadas(d.res, d.sol), []).forEach(v => add(v.especie, v.variedad));
  ms.forEach(x => add(x.especie, x.variedad));
  let ultima = '';
  items.forEach(it => {
    const x = porK.get(it.k) || null, mat = matK.get(it.k) || null;
    it.m = x ? x.m : 0;
    it.rec = matK.size ? rec.has(it.k) : true;
    const b = mat ? _eqTry(() => _brotDeMaterial(mat), null) : null;
    const r1 = mat ? _rcNum(mat['Brotadas R1']) : null, r2 = mat ? _rcNum(mat['Brotadas R2']) : null;
    if(!it.rec) it.brot = { t:'No recibida', c:'no' };
    else if(b && b.estado === 'nobroto') it.brot = { t:'No brotó', c:'no' };
    else if(r2 !== null) it.brot = { t:'R2 · ' + r2 + ' pl.', c:'' };
    else if(r1 !== null) it.brot = { t:'R1 · ' + r1 + ' pl.', c:'v', r1:true };
    else it.brot = { t:'Sin registro', c:'v' };
    if(!it.rec){ it.est = 'No recibida'; it.cls = 'n'; it.x = true; it.det = ''; }
    else if(x && x.tomada){ it.est = 'Tomada'; it.cls = 'g'; it.fecha = x.fechaToma; it.det = it.brot.r1 ? 'Sin R2: se usó R1' : ''; const iso = _eqTry(() => fmtD(x.fechaToma), ''); if(iso > ultima) ultima = iso; }
    else if(b && b.estado === 'nobroto'){ it.est = 'No se muestrea'; it.cls = 'n'; it.x = true; it.det = 'No brotó (R1' + (r2 !== null ? ' y R2' : '') + ' sin brotes)'; }
    else if(x && x.nm){ it.est = 'No muestreable'; it.cls = 'a'; it.det = [x.nm.motivo, (x.nm.tipos || []).map(t => _RZ_NM_TIPO[String(t).toUpperCase()] || t).join(', '), x.nm.obs].filter(Boolean).join(' · '); }
    else { it.est = 'Pendiente'; it.cls = 'b'; it.det = b && b.estado === 'verificar' ? 'Verificar brote' : (it.m ? '' : 'Sin N° M asignado'); }
  });
  const ordEsp = []; items.forEach(it => { if(ordEsp.indexOf(it.esp) < 0) ordEsp.push(it.esp); });
  items.sort((a, b) => ordEsp.indexOf(a.esp) - ordEsp.indexOf(b.esp) || (a.m || 9999) - (b.m || 9999) || a.va.localeCompare(b.va));
  const n = k => items.filter(it => it.est === k).length;
  return { items, ultima, tomadas:n('Tomada'), nm:n('No muestreable'), nb:n('No se muestrea'), nr:n('No recibida'), pend:n('Pendiente') };
}
function _rzMvSetFiltro(f){ _rzMvFiltro = f; _rzMvPintar(); }
function _rzMvPintar(){
  const c = _rzCtx; if(!c || !c.mv) return;
  const box = document.getElementById('rz-mv-in'), sum = document.getElementById('rz-mv-sum'); if(!box) return;
  const e = _ihEsc, mv = c.mv, tot = mv.items.length;
  if(sum) sum.textContent = (mv.ultima ? 'último muestreo ' + _rzD(mv.ultima) + ' · ' : '') + mv.tomadas + ' de ' + tot + ' tomadas';
  if(!tot){ box.innerHTML = '<div class="rz-vacio" style="padding:0">Sin variedades en Material para este registro.</div>'; return; }
  const noTom = tot - mv.tomadas;
  const vis = mv.items.filter(it => !_rzMvFiltro || (_rzMvFiltro === 't' ? it.est === 'Tomada' : it.est !== 'Tomada'));
  const fb = (k, l) => '<button type="button" class="' + (_rzMvFiltro === k ? 'on' : '') + '" onclick="_rzMvSetFiltro(\'' + k + '\')">' + l + '</button>';
  let h = '<div class="rz-mv-res"><span><b>' + mv.tomadas + '</b> tomadas</span>' + (mv.pend ? '<span><b>' + mv.pend + '</b> pendientes</span>' : '') +
    '<span><b>' + mv.nm + '</b> no muestreables</span><span><b>' + mv.nb + '</b> no brotaron</span><span><b>' + mv.nr + '</b> no recibidas</span></div>' +
    '<div class="rz-mv-fil" role="group" aria-label="Filtrar variedades">' + fb('', 'Todas (' + tot + ')') + fb('t', 'Tomadas (' + mv.tomadas + ')') + fb('n', 'No tomadas (' + noTom + ')') + '</div>';
  h += '<div class="rz-tb" style="max-height:420px;overflow:auto"><table><thead><tr><th>M</th><th>Variedad</th><th>Brotación</th><th>Muestra</th><th>Fecha toma</th><th>Detalle</th></tr></thead><tbody>';
  let esp = null;
  vis.forEach(it => {
    if(it.esp !== esp){
      esp = it.esp;
      const g = mv.items.filter(x => x.esp === esp);
      h += '<tr class="rz-mv-g"><td colspan="6"><i>' + e(esp) + '</i> · ' + g.length + ' variedad' + (g.length === 1 ? '' : 'es') + ' · ' + g.filter(x => x.est === 'Tomada').length + ' tomadas</td></tr>';
    }
    h += '<tr' + (it.x ? ' class="rz-mv-x"' : '') + '><td class="m">' + e(_mFmt(it.m) || '—') + '</td><td>' + (it.est === 'No se muestrea' ? '<s>' + e(it.va) + '</s>' : e(it.va)) + '</td>' +
      '<td><span class="rz-brot ' + it.brot.c + '">' + e(it.brot.t) + '</span></td><td><span class="rz-b ' + it.cls + '">' + e(it.est) + '</span></td>' +
      '<td class="m">' + e(it.fecha ? _rzD(it.fecha) : '—') + '</td><td style="white-space:normal">' + e(it.det || '—') + '</td></tr>';
  });
  if(!vis.length) h += '<tr><td colspan="6" style="text-align:center;color:#64748B">Sin variedades en este filtro.</td></tr>';
  h += '</tbody></table></div><div class="rz-mv-nota">Solo lectura. Se marca en Etapa IV › Muestreo › Marcar muestras tomadas. Muestra el último muestreo marcado por variedad.</div>';
  box.innerHTML = h;
}

// ══ Muestreo externo: cuarentenas que no se programan ni generan avisos de muestreo ══
// Por defecto, las de Tipo Cuarentena = FILTRO son de muestreo externo. Cada
// registro puede cambiarse desde el resumen (menú «Más»): «Externo» o «ECA».
// Se guarda como registro histórico (solo agrega filas) en la pestaña MarcasMuestreo;
// manda la última marca de cada expediente.
const SHEET_MARCAS_MUESTREO = 'MarcasMuestreo';
const MARCAS_MUESTREO_HEADERS = ['Clave','Res.','Año','Solicitud','Muestreo','Usuario','Fecha'];
let _mmMarcas = null, _mmCargando = null;
async function _mmCargar(){
  if(_mmCargando) return _mmCargando;
  _mmCargando = (async () => {
    const m = new Map();
    try {
      const r = await fetch(BASE_URL + '/' + GS.sheetId + '/values/' + encodeURIComponent(SHEET_MARCAS_MUESTREO) + '?key=' + GS.apiKey);
      const j = await r.json().catch(() => ({}));
      if(r.ok){
        const vals = j.values || [], h = vals[0] || MARCAS_MUESTREO_HEADERS;
        const ic = h.indexOf('Clave'), iv = h.indexOf('Muestreo');
        vals.slice(1).forEach(row => { const k = String(row[ic] || '').trim(), v = String(row[iv] || '').trim(); if(k) m.set(k, v); });
      }
    } catch(e){}
    _mmMarcas = m; _mmCargando = null;
    return m;
  })();
  return _mmCargando;
}
function _muestreoExterno(rows, key){
  rows = rows || [];
  key = key || _rzClaveDeFilas(rows);
  const v = _mmMarcas ? (_mmMarcas.get(key) || '') : '';
  if(v === 'Externo') return true;
  if(v === 'ECA') return false;
  return rows.some(r => _eqTry(() => _condEsFiltro(r), false));
}
async function _mmMarcar(key, valor){
  const rows = getRowsForKey(key); if(!rows.length) return false;
  const f = c => _eqF(rows, c);
  await ensureToken();
  await _sisvegAsegurarTab(SHEET_MARCAS_MUESTREO, MARCAS_MUESTREO_HEADERS);
  let usuario = ''; try { usuario = await _obtenerUsuarioActual(); } catch(e){}
  const fila = [key, f('Res.'), f('Res.') ? _ihYr(f('Fecha Res.')) : '', f('Solicitud'), valor, usuario || '', _eqTry(_nowStrSAG, new Date().toLocaleString('es-CL'))];
  const r = await fetch(BASE_URL + '/' + GS.sheetId + '/values/' + encodeURIComponent(SHEET_MARCAS_MUESTREO) + '!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS',
    { method:'POST', headers:{ Authorization:'Bearer ' + accessToken, 'Content-Type':'application/json' }, body:JSON.stringify({ values:[fila] }) });
  if(!r.ok){ const j = await r.json().catch(() => ({})); throw new Error((j.error && j.error.message) || ('HTTP ' + r.status)); }
  if(!_mmMarcas) _mmMarcas = new Map();
  _mmMarcas.set(key, valor);
  return true;
}
async function _mmMarcarDesdeResumen(valor){
  const c = _rzCtx; if(!c || !c.key) return;
  const key = c.key, origen = c.origen;
  const id = c.d.res ? 'Res. ' + c.d.res + (c.d.anio ? '/' + c.d.anio : '') : 'Sol. ' + c.d.sol;
  const txt = valor === 'Externo'
    ? '¿Marcar ' + id + ' como muestreo externo?\n\nDejará de aparecer en Programación de muestreo, en «Qué hacer hoy», en los muestreos de la semana y en los avisos de muestreo vencido. Sigue ocupando su cubículo en Capacidad.'
    : '¿Programar el muestreo de ' + id + ' en la ECA?\n\nVolverá a aparecer en Programación de muestreo y en los avisos, aunque sea de filtro.';
  if(!confirm(txt)) return;
  try {
    setS('Guardando marca de muestreo…', '');
    await _mmMarcar(key, valor);
    setS(valor === 'Externo' ? id + ': marcada como muestreo externo.' : id + ': muestreo programado en la ECA.', 'ok');
    _mmRefrescar();
    _rzAbrir(key, origen);
  } catch(e){ setS('No se pudo guardar la marca: ' + e.message, 'err'); }
}
function _mmRefrescar(){
  try { const ih = document.getElementById('inicio-home'); if(ih && ih.classList.contains('on')) _ihHoyRender(); } catch(e){}
  try { const pp = document.getElementById('seg-panel-prog'); if(pp && pp.style.display !== 'none') progRender(); } catch(e){}
}
(function(){
  let n = 0;
  const t = setInterval(() => {
    n++;
    if(typeof gsData !== 'undefined' && gsData && gsData.length && typeof GS !== 'undefined' && GS.sheetId && GS.apiKey){
      clearInterval(t);
      _mmCargar().then(m => { if(m && m.size) _mmRefrescar(); });
    } else if(n > 180) clearInterval(t);
  }, 1000);
})();

// ══ Resumen › Documentos: carpetas del PC (OneDrive), vinculadas en el navegador ══
// Dos carpetas raíz, cada una elegida una vez por PC (Chrome/Edge):
//  - «1 RES. INGRESO»: una carpeta por expediente «Res. N_AAAA … Sol. N».
//  - «3 SOLICITUDES INGRESO»: archivos «Solicitud_281_…», «Solicitud autorización 280 …» por año.
// El navegador recuerda el vínculo y pide confirmar el acceso con un clic en cada sesión.
// Solo lectura: los archivos no se suben ni se modifican.
const _DOC_DB = 'eca-docs', _DOC_ST = 'h';
const _DOC_RAICES = { res:{ k:'raiz', ej:'1 RES. INGRESO' }, sol:{ k:'sol', ej:'3 SOLICITUDES INGRESO' } };
const _DOC_TIPOS = [['ing','Resolución de ingreso'],['mod','Modificatorias'],['ter','Término'],['sol','Solicitud'],['inf','Informes de análisis'],['sps','Cobros SPS'],['cor','Correos'],['otr','Otros']];
const _docH = { res:null, sol:null }, _docIdxs = { res:null, sol:null }, _docIdxP = { res:null, sol:null };
function _docSoportado(){ return typeof window.showDirectoryPicker === 'function'; }
function _docIdb(){
  return new Promise((res, rej) => {
    const r = indexedDB.open(_DOC_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(_DOC_ST);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function _docGuardarRaiz(tipo, h){
  const db = await _docIdb();
  await new Promise((res, rej) => { const t = db.transaction(_DOC_ST, 'readwrite'); t.objectStore(_DOC_ST).put(h, _DOC_RAICES[tipo].k); t.oncomplete = res; t.onerror = () => rej(t.error); });
}
async function _docLeerRaiz(tipo){
  if(_docH[tipo]) return _docH[tipo];
  try {
    const db = await _docIdb();
    const h = await new Promise(res => { const q = db.transaction(_DOC_ST, 'readonly').objectStore(_DOC_ST).get(_DOC_RAICES[tipo].k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); });
    if(h) _docH[tipo] = h;
    return h;
  } catch(e){ return null; }
}
async function _docVincular(tipo){
  tipo = tipo || 'res';
  if(!_docSoportado()){ setS('Este navegador no permite vincular carpetas. Use Chrome o Edge en un PC con OneDrive.', 'warn'); return; }
  try {
    const h = await window.showDirectoryPicker({ id:'eca-' + tipo, mode:'read' });
    _docH[tipo] = h; _docIdxs[tipo] = null;
    try { await _docGuardarRaiz(tipo, h); } catch(e){}
    setS('Carpeta vinculada: ' + h.name, 'ok');
    if(_rzCtx) _rzDocCargar(_rzCtx);
  } catch(e){ if(!e || e.name !== 'AbortError') setS('No se pudo vincular la carpeta: ' + (e && e.message), 'warn'); }
}
async function _docPermiso(h){ try { return await h.queryPermission({ mode:'read' }); } catch(e){ return 'prompt'; } }
async function _docPermitir(){
  for(const tipo of ['res','sol']){
    const h = await _docLeerRaiz(tipo); if(!h) continue;
    if(await _docPermiso(h) === 'granted') continue;
    try { await h.requestPermission({ mode:'read' }); } catch(e){ setS('No se pudo acceder a «' + h.name + '»: ' + e.message, 'warn'); }
  }
  if(_rzCtx) _rzDocCargar(_rzCtx);
}
function _docSolBase(s){ return String(s || '').trim().split('.')[0]; }
function _docParse(nombre){
  const m = nombre.match(/Res\.?\s*(\d{1,6})\s*[_\-\/ ]\s*(\d{4})/i);
  const s = nombre.match(/Sol\.?\s*(\d{1,6}(?:\.\d+)?)/i);
  return { res: m ? m[1] : '', anio: m ? m[2] : '', sol: s ? s[1] : '' };
}
// N° de solicitud en el nombre de un archivo de «3 SOLICITUDES INGRESO»:
// «Solicitud_281_…», «Solicitud 277 …», «Solicitud autorización 280 CPE …», «Solicitud-autorizacio 253-CPE…».
function _docSolDeArchivo(nombre){
  const t = _eqN(nombre).replace(/[_\-]+/g, ' ');
  const m = t.match(/^solicitud\s+(?:final\s+)?(?:(?:de\s+)?autorizacio?n?\s+)?(\d{1,4})(?:\.(\d+))?(?!\d)/);
  return m ? m[1] : '';
}
async function _docIndexar(tipo, raiz){
  if(_docIdxs[tipo]) return _docIdxs[tipo];
  if(_docIdxP[tipo]) return _docIdxP[tipo];
  _docIdxP[tipo] = (async () => {
    const lista = [];
    const visitar = async (dir, ruta, nivel, anioDir) => {
      for await (const [nombre, h] of dir.entries()){
        if(tipo === 'res'){
          if(h.kind !== 'directory') continue;
          const p = _docParse(nombre);
          if(p.res || p.sol) lista.push(Object.assign({ nombre, ruta: ruta + ' › ' + nombre, h }, p));
          else if(nivel < 2) await visitar(h, ruta + ' › ' + nombre, nivel + 1, '');
        } else {
          if(h.kind === 'directory'){ if(nivel < 2) await visitar(h, ruta + ' › ' + nombre, nivel + 1, /^\d{4}$/.test(nombre) ? nombre : anioDir); continue; }
          if(/^~\$|^\./.test(nombre)) continue;
          const sol = _docSolDeArchivo(nombre);
          if(sol) lista.push({ nombre, ruta, h, sol, anio: anioDir });
        }
      }
    };
    await visitar(raiz, raiz.name, 0, '');
    _docIdxs[tipo] = lista; _docIdxP[tipo] = null;
    return lista;
  })();
  try { return await _docIdxP[tipo]; } catch(e){ _docIdxP[tipo] = null; throw e; }
}
function _docBuscarCarpeta(lista, d){
  const porRes = lista.filter(x => d.res && x.res === d.res);
  const exacta = porRes.filter(x => x.anio === d.anio);
  if(exacta.length) return { c: exacta[0], aviso: '' };
  const sol = _docSolBase(d.sol);
  if(sol){
    const s = lista.filter(x => x.sol && _docSolBase(x.sol) === sol && (!x.res || x.res === d.res));
    if(s.length) return { c: s[0], aviso: s[0].res && s[0].anio !== d.anio ? 'El nombre de la carpeta dice ' + s[0].res + '_' + s[0].anio + ' y la planilla Res. ' + d.res + '/' + d.anio + '.' : '' };
  }
  if(porRes.length === 1) return { c: porRes[0], aviso: 'El nombre de la carpeta dice el año ' + porRes[0].anio + ' y la planilla ' + d.anio + '.' };
  return null;
}
// Archivos de solicitud: mismo N°; primero los de la carpeta del año de la solicitud.
function _docBuscarSol(lista, d){
  const sol = _docSolBase(d.sol); if(!sol) return [];
  const anioSol = _ihYr(_eqF(d.rows, 'Fecha Solicitud') || _eqF(d.rows, 'Fecha Res.'));
  const todos = lista.filter(x => x.sol === sol);
  const delAnio = todos.filter(x => x.anio && x.anio === anioSol);
  return delAnio.length ? delAnio : todos.filter(x => !x.anio || Math.abs((+x.anio || 0) - (+anioSol || 0)) <= 1);
}
function _docTipo(n){
  const t = _eqN(n);
  if(/termino/.test(t) && (/^res/.test(t) || /^informe/.test(t))) return 'ter';
  if(/modific/.test(t) && /^res/.test(t)) return 'mod';
  if(/^res\.?\s*\d/.test(t)) return 'ing';
  if(/correo/.test(t)) return 'cor';
  if(/cupon|\bsps\b|prestacion de servicios/.test(t)) return 'sps';
  if(/fitosanitari|informe/.test(t)) return 'inf';
  if(/solicitud/.test(t)) return 'sol';
  return 'otr';
}
async function _docArchivos(dirH){
  const out = [];
  for await (const [nombre, h] of dirH.entries()){
    if(h.kind === 'file'){ if(!/^~\$|^\./.test(nombre)) out.push({ nombre, h, tipo:_docTipo(nombre) }); }
    else for await (const [n2, h2] of h.entries()) if(h2.kind === 'file' && !/^~\$|^\./.test(n2)) out.push({ nombre: nombre + ' › ' + n2, h:h2, tipo:_docTipo(n2) });
  }
  return out.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric:true }));
}
function _docPintar(ctx, html, resumen){
  if(_rzCtx !== ctx) return;
  const b = document.getElementById('rz-doc-in'), s = document.getElementById('rz-doc-sum');
  if(s) s.textContent = resumen;
  if(b) b.innerHTML = html;
}
async function _rzDocCargar(ctx){
  const d = ctx && ctx.d; if(!d) return;
  const e = _ihEsc;
  if(!_docSoportado()){ _docPintar(ctx, '<div class="rz-vacio" style="padding:0">Disponible en Chrome o Edge de un PC con la carpeta de OneDrive.</div>', 'no disponible en este navegador'); return; }
  const usa = d.res ? ['res','sol'] : ['sol'];
  const hs = {}, faltaVinc = [], faltaPerm = [];
  for(const t of usa){
    const h = await _docLeerRaiz(t);
    if(!h){ faltaVinc.push(t); continue; }
    if(await _docPermiso(h) !== 'granted'){ faltaPerm.push(h.name); continue; }
    hs[t] = h;
  }
  if(_rzCtx !== ctx) return;
  const btnVinc = t => '<button type="button" class="rz-btn" onclick="_docVincular(\'' + t + '\')">Vincular «' + _DOC_RAICES[t].ej + '»…</button>';
  let pie = '';
  if(faltaPerm.length) pie += '<div style="margin:0 0 8px"><button type="button" class="rz-btn p" onclick="_docPermitir()">Permitir acceso a ' + faltaPerm.map(n => '«' + e(n) + '»').join(' y ') + '</button></div>';
  if(faltaVinc.length) pie += '<div class="rz-vacio" style="padding:0;margin:0 0 6px">Elija una vez la carpeta en OneDrive › SAG › ECA › CUARENTENAS:</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">' + faltaVinc.map(btnVinc).join('') + '</div>';
  if(!Object.keys(hs).length){ _docPintar(ctx, pie, faltaPerm.length ? 'falta permitir acceso' : 'carpeta no vinculada'); return; }
  _docPintar(ctx, '<div class="rz-vacio" style="padding:0">Buscando documentos…</div>', 'buscando…');
  try {
    let files = [], ruta = '', aviso = '', sinCarpeta = '';
    if(hs.res){
      const m = _docBuscarCarpeta(await _docIndexar('res', hs.res), d);
      if(m){ files = await _docArchivos(m.c.h); ruta = m.c.ruta; aviso = m.aviso; }
      else sinCarpeta = 'No hay carpeta «Res. ' + e(d.res) + '_' + e(d.anio) + '…» en «' + e(hs.res.name) + '».';
    }
    if(hs.sol){
      const ss = _docBuscarSol(await _docIndexar('sol', hs.sol), d);
      ss.forEach(x => { if(!files.some(f => f.nombre === x.nombre)) files.push({ nombre: x.nombre, h: x.h, tipo:'sol', desde: x.ruta }); });
    }
    if(_rzCtx !== ctx) return;
    ctx.docs = { files };
    const grupos = _DOC_TIPOS.map(([k, l]) => [l, files.map((f, i) => ({ f, i })).filter(x => x.f.tipo === k)]).filter(g => g[1].length);
    const html = (aviso ? '<div class="rz-att a" style="margin:0 0 10px"><span><b>Revisar nombre de carpeta:</b> ' + e(aviso) + '</span></div>' : '') +
      (sinCarpeta ? '<div class="rz-vacio" style="padding:0;margin-bottom:8px">' + sinCarpeta + '</div>' : '') +
      (ruta ? '<div class="rz-mv-nota" style="margin:0 0 8px">' + e(ruta) + '</div>' : '') +
      (grupos.length ? grupos.map(([l, xs]) => '<div style="margin-bottom:8px"><div style="font-size:11px;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:#005691;margin-bottom:4px">' + e(l) + ' · ' + xs.length + '</div>' +
        xs.map(x => '<button type="button" class="rz-doc-f" onclick="_docAbrir(' + x.i + ')" title="' + e(x.f.desde ? x.f.desde + ' › ' + x.f.nombre : x.f.nombre) + '">' + e(x.f.nombre) + '</button>').join('') + '</div>').join('')
        : '<div class="rz-vacio" style="padding:0">No se encontraron documentos.</div>') +
      pie +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button type="button" class="rz-btn" style="height:28px;font-size:12px" onclick="_docIdxs.res=null;_docIdxs.sol=null;_rzDocCargar(_rzCtx)">Buscar de nuevo</button>' +
      usa.filter(t => hs[t]).map(t => '<button type="button" class="rz-btn" style="height:28px;font-size:12px" onclick="_docVincular(\'' + t + '\')">Cambiar «' + e(hs[t].name) + '»</button>').join('') + '</div>' +
      '<div class="rz-mv-nota">Solo lectura. Los archivos siguen en su carpeta del PC; nada se sube.</div>';
    const tipos = ['sol','ing','mod','ter'].filter(k => files.some(f => f.tipo === k)).map(k => ({ sol:'solicitud', ing:'ingreso', mod:'modificatoria', ter:'término' })[k]);
    _docPintar(ctx, html, files.length ? files.length + ' archivo' + (files.length === 1 ? '' : 's') + (tipos.length ? ' · ' + tipos.join(', ') : '') + (aviso ? ' · revisar nombre' : '') : (sinCarpeta ? 'sin carpeta' : 'sin documentos'));
  } catch(err){ _docPintar(ctx, '<div class="rz-vacio" style="padding:0">No se pudo leer la carpeta: ' + e(err.message) + '</div>' + pie, 'error'); }
}
async function _docAbrir(i){
  const c = _rzCtx; const f = c && c.docs && c.docs.files[i]; if(!f) return;
  const w = window.open('', '_blank');
  try {
    const file = await f.h.getFile();
    const url = URL.createObjectURL(file);
    if(w && /\.pdf$/i.test(file.name)) w.location.href = url;
    else { if(w) w.close(); const a = document.createElement('a'); a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); }
    setTimeout(() => URL.revokeObjectURL(url), 600000);
  } catch(e){ if(w) w.close(); setS('No se pudo abrir el archivo: ' + e.message, 'warn'); }
}

// Arranque de la aplicación (antes en medio del primer bloque <script>). Va al
// final para que todos los módulos y el HTML de Inicio ya estén cargados cuando
// showApp() se ejecute tras la sesión. La parte síncrona de init() solo usa
// funciones de 00–43, así que correrla aquí no cambia el resultado.
init();
