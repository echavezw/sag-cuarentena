// ══════════════════════════════════════════════════════════════════════
//  CONSULTAS RÁPIDAS — panel con consultas fijas (liberaciones, capacidad,
//  muestreo, registros, trámites), un selector de período y descarga a Excel
//  o impresión. Reutiliza las funciones de cada módulo (Capacidad, Seguimiento,
//  Resumen) para que las cifras coincidan con las de allá.
// ══════════════════════════════════════════════════════════════════════
(function(){
'use strict';
const S = x => String(x == null ? '' : x).trim();
const E = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm = x => S(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const p2 = n => String(n).padStart(2, '0');
const fD = d => d ? p2(d.getDate()) + '-' + p2(d.getMonth() + 1) + '-' + d.getFullYear() : '';
const dia = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sumD = (d, n) => { const x = dia(d); x.setDate(x.getDate() + n); return x; };
const DATE = v => { try { const d = toSafeDate(S(v)); return d && !isNaN(d) && d.getFullYear() > 1990 ? dia(d) : null; } catch(e){ return null; } };

const GRUPOS = [
 ['A. Liberaciones y plazos', [['lib','Cuarentenas por liberar'],['rpv','Resoluciones por vencer'],['atr','Cuarentenas atrasadas'],['ext','Levantamientos extendidos'],['ent','Cuarentenas por entregar'],['rvs','Resoluciones vencidas sin recepción']]],
 ['B. Llegadas y capacidad', [['esp','Cubículos disponibles'],['lle','Cuarentenas por llegar'],['ocu','Ocupación por invernadero'],['des','Cubículos que se desocupan'],['cub','Contenido de un cubículo']]],
 ['C. Muestreo y análisis', [['mue','Muestreos programados'],['mat','Muestreos atrasados'],['pre','Pendientes de registro'],['env','Muestras enviadas'],['rp','Resultados pendientes'],['pos','Resultados positivos'],['cond','Condición ambiental pendiente']]],
 ['D. Registros e importadores', [['est','Estado de una resolución'],['imp','Resoluciones de un importador'],['his','Historial completo'],['act','Cuarentenas activas por etapa'],['sin','Solicitudes sin resolución'],['ori','Cuarentenas por origen, especie o plaga']]],
 ['E. Trámites y plantas', [['tra','Trámites pendientes'],['sps','SPS por avisar o cobrar'],['fir','Resoluciones de término por firmar'],['pla','Plantas en cuarentena']]]
];
const DESC = {}; GRUPOS.forEach(g => g[1].forEach(x => DESC[x[0]] = x[1]));
const REL = {
 lib:['esp','atr','ent'], rpv:['rvs','lle','sin'], atr:['mat','ext','lib'], ext:['atr','lib','mat'], ent:['des','esp','lib'], rvs:['rpv','sin','imp'],
 esp:['lle','lib','ocu'], lle:['esp','rpv','sin'], ocu:['esp','des','cub'], des:['esp','ent','lib'], cub:['ocu','des','est'],
 mue:['mat','env','rp'], mat:['mue','atr','pre'], pre:['mue','mat','act'], env:['rp','pos','mue'], rp:['pos','env','mue'], pos:['rp','env','ori'],
 cond:['pre','mue','act'], est:['his','imp','act'], imp:['his','est','act'], his:['est','imp','act'], act:['atr','lib','pla'], sin:['rpv','lle','act'], ori:['act','pla','imp'],
 sps:['tra','lle','mat'], tra:['sps','est','imp'], fir:['ent','lib','est'], pla:['act','ocu','ori']
};
const PERIODOS = [['hoy','Hoy'],['sem','Esta semana'],['sig','Próxima semana'],['mes','Este mes'],['pro','Próximo mes'],['d30','30 días'],['d60','60 días'],['d90','90 días'],['per','Personalizado']];
let _per = 'mes', _q = 'lib', _filtro = '', _res = null, _par = {}, _tramCargado = false, _tramListo = false;

function hoy(){ return dia(new Date()); }
function rango(){
  const h = hoy(), a = h.getFullYear(), m = h.getMonth();
  switch(_per){
    case 'hoy': return [h, h, 'hoy'];
    case 'sem': { const lun = sumD(h, -((h.getDay() + 6) % 7)); return [lun, sumD(lun, 6), 'esta semana']; }
    case 'sig': { const lun = sumD(h, 7 - ((h.getDay() + 6) % 7)); return [lun, sumD(lun, 6), 'próxima semana']; }
    case 'mes': return [new Date(a, m, 1), new Date(a, m + 1, 0), 'este mes'];
    case 'pro': return [new Date(a, m + 1, 1), new Date(a, m + 2, 0), 'próximo mes'];
    case 'd30': return [h, sumD(h, 30), 'próximos 30 días'];
    case 'd60': return [h, sumD(h, 60), 'próximos 60 días'];
    case 'd90': return [h, sumD(h, 90), 'próximos 90 días'];
    default: {
      const d = DATE((document.getElementById('cr-d1') || {}).value && document.getElementById('cr-d1').value.replace(/\//g, '-').split('-').reverse().join('-')) || h;
      const e = DATE((document.getElementById('cr-d2') || {}).value && document.getElementById('cr-d2').value.replace(/\//g, '-').split('-').reverse().join('-')) || sumD(h, 30);
      return [d, e, 'período personalizado'];
    }
  }
}
function enRango(d, r){ return !!d && d >= r[0] && d <= r[1]; }
const yrOf = g => { const v = typeof fmtD === 'function' ? fmtD(g.filas[0]['Fecha Res.'] || '') : ''; return v ? v.slice(0, 4) : ''; };
const rot = g => g.res ? 'Res. ' + g.res + (yrOf(g) ? '/' + yrOf(g) : '') : 'Sol. ' + g.sol;
const keyOf = g => ({ res: g.res, yr: yrOf(g), sol: g.sol });
const first = (g, c) => { for(const r of g.filas){ const v = S(r[c]); if(v) return v; } return ''; };
const esp = g => Array.from(new Set(g.filas.map(r => S(r['Especie'])).filter(Boolean))).join(', ');
const cubs = g => (g.cubs || []).join(', ');
function etapaDe(g){
  try { const it = calcProgreso(g.filas).find(x => x.estado !== 'ok'); return it ? it.etapa : 'Completa'; } catch(e){ return ''; }
}
function tag(t, c){ return { t, c }; }
function regs(){ return _capRegistros(); }
function anioMin(){ const v = parseInt((document.getElementById('cap-anio') || {}).value, 10); return v > 2000 ? v : (typeof _anioDesde === 'function' ? _anioDesde() : 2023); }
const anioOk = g => !!g.ing && g.ing.getFullYear() >= anioMin();
const esActiva = g => anioOk(g) && !g.cerrado;
const esTerm = g => g.term && anioOk(g);
const filaAnio = x => { const d = DATE(x['Fecha muestreo/Indexaje']) || DATE(x['Fecha de envío']) || DATE(x['Fecha Estimada Muestreo']) || DATE(x['Fecha de Ingreso']); return d ? d.getFullYear() : 0; };
const filaOk = x => filaAnio(x) >= anioMin();
function calc(){ try { return _capCalcular(); } catch(e){ console.warn('Consultas: capacidad', e); return null; } }

// ── Consultas: cada una devuelve {nota, kpis, cols, filas:[{c:[...], k}], extra} ──
const C = {};
C.lib = r => {
  const l = regs().filter(g => esActiva(g) && g.lev && enRango(g.lev, r)).sort((a, b) => a.lev - b.lev);
  const nc = l.reduce((a, g) => a + (g.cubs || []).length, 0);
  const h0 = hoy(), nAtr = regs().filter(g => esActiva(g) && g.lev && g.lev.getFullYear() > 2000 && g.lev < h0).length, nEnt = regs().filter(esTerm).length;
  return { kpis:[['Cuarentenas', l.length],['Cubículos que se liberan', nc]], cols:['Resolución','Importador','Cubículos','Fecha de liberación'],
    filas:l.map(g => ({ c:[rot(g), g.imp, cubs(g), fD(g.lev) + (g.levExt ? ' (ext.)' : '')], k:keyOf(g) })), nota:'Fecha aprox. de levantamiento. «ext.»: extendida hasta el último muestreo pendiente. No incluye ' + nAtr + ' atrasada(s) ni ' + nEnt + ' terminada(s) por entregar (ver esas consultas); la proyección de cubículos las considera liberadas el mes siguiente.' };
};
C.rpv = r => {
  const l = regs().filter(g => g.res && !g.cerrado && !g.ing && !g.resVencida && g.vigFin && enRango(DATE(g.vigFin), r)).sort((a, b) => a.vigFin.localeCompare(b.vigFin));
  return { kpis:[['Resoluciones', l.length]], cols:['Resolución','Importador','Origen','Vence la vigencia'],
    filas:l.map(g => ({ c:[rot(g), g.imp, g.origen, fD(DATE(g.vigFin))], k:keyOf(g) })), nota:'Resoluciones sin recepción cuya vigencia vence en el período.' };
};
C.atr = () => {
  const h = hoy();
  const l = regs().filter(g => esActiva(g) && g.lev && g.lev.getFullYear() > 2000 && g.lev < h).sort((a, b) => a.lev - b.lev);
  const conF = l.filter(g => g.levExt).length;
  return { kpis:[['Atrasadas', l.length, 'r'],['Con levantamiento extendido', conF]], cols:['Resolución','Importador','Etapa pendiente','Liberación'],
    filas:l.map(g => ({ c:[rot(g), g.imp, tag(etapaDe(g), 'tr'), g.levExt ? fD(g.lev) + ' (ext.)' : 'Sin fecha (vencida: ' + fD(g.lev) + ')'], k:keyOf(g) })),
    nota:'Atrasada: ya pasó la fecha de levantamiento. Si quedan muestreos pendientes, la liberación se extiende hasta el último.', sinPeriodo:true };
};
C.ext = () => {
  const l = regs().filter(g => esActiva(g) && g.levExt).sort((a, b) => a.lev - b.lev);
  return { kpis:[['Extendidos', l.length]], cols:['Resolución','Importador','Etapa','Liberación extendida'],
    filas:l.map(g => ({ c:[rot(g), g.imp, etapaDe(g), fD(g.lev)], k:keyOf(g) })), sinPeriodo:true };
};
C.ent = () => {
  const l = regs().filter(esTerm).sort((a, b) => (a.liberada - b.liberada));
  return { kpis:[['Por entregar', l.length],['A liberar', l.filter(g => !g.liberada).length]], cols:['Resolución','Importador','Cubículos','Situación'],
    filas:l.map(g => ({ c:[rot(g), g.imp, cubs(g), tag(g.liberada ? 'A entregar' : 'A liberar', g.liberada ? '' : 'tr')], k:keyOf(g) })), nota:'Terminadas o liberadas que siguen ocupando su cubículo.', sinPeriodo:true };
};
C.rvs = () => {
  const l = regs().filter(g => g.res && g.resVencida && !g.ing && !g.cerrado).sort((a, b) => String(a.vigFin).localeCompare(String(b.vigFin)));
  return { kpis:[['Vencidas sin recepción', l.length, 'r']], cols:['Resolución','Importador','Origen','Venció'],
    filas:l.map(g => ({ c:[rot(g), g.imp, g.origen, g.vigFin ? fD(DATE(g.vigFin)) : '—'], k:keyOf(g) })), sinPeriodo:true };
};
C.esp = r => {
  const c = calc(); if(!c) return { error:'No se pudo calcular la capacidad.' };
  const mFin = Math.min(Math.max(_capYM(r[1]), c.m0), c.m0 + c.meses.length - 1);
  const fin = c.meses.find(x => x.m === mFin) || c.meses[0];
  const mn = c.minM;
  return { kpis:[['Disponibles hoy', c.libresHoy + ' / ' + c.cap],['Disponibles en ' + _capLblM(mFin) + ' (aprox.)', fin.libre, fin.libre < 0 ? 'r' : (fin.libre <= c.umb ? 'a' : '')],['Mínimo proyectado', mn.libre + ' en ' + _capLblM(mn.m), mn.libre <= c.umb ? 'a' : '']],
    cols:['Mes','Ocupados (descontando liberaciones)','Por llegar (estimado)','Disponibles'],
    filas:c.meses.map(x => ({ c:[_capLblM(x.m), x.occ, x.com, tag(x.libre, x.libre < 0 ? 'tr' : (x.libre <= c.umb ? '' : 'ok'))] })),
    nota:'Disponibles = cubículos totales − ocupados que no se han liberado − llegadas programadas (con cuarentenas que comparten cubículo según Capacidad). Es una estimación; los parámetros se ajustan en Capacidad.', sinPeriodo:false };
};
C.lle = r => {
  const c = calc(); if(!c) return { error:'No se pudo calcular la capacidad.' };
  const h = hoy();
  const l = c.pend.filter(g => (g.fIng && enRango(g.fIng, r)) || (g.atras && r[0] <= h));
  const sinF = c.pend.filter(g => !g.fIng).length;
  return { kpis:[['Por llegar', l.length],['Atrasadas', l.filter(g => g.atras).length, 'r'],['Sin fecha de ingreso', sinF]], cols:['Registro','Importador','Origen','Ingreso previsto','Plantas'],
    filas:l.sort((a, b) => (a.fIng || 0) - (b.fIng || 0)).map(g => ({ c:[rot(g), g.imp, g.origen, g.fIng ? fD(g.fIng) + (g.atras ? ' (atrasada)' : '') : 'Sin fecha', g.plantas || ''], k:keyOf(g) })),
    nota:'Solicitudes y resoluciones sin ingreso, con fecha de ingreso asignada o solicitada dentro del período.' };
};
C.ocu = () => {
  const c = calc(); if(!c) return { error:'No se pudo calcular la capacidad.' };
  const f = c.inv.map(n => {
    const oc = c.lista.filter(x => parseInt(String(x.c).split('.')[0], 10) === n);
    const te = oc.filter(x => x.soloTerm).length;
    return { c:['Invernadero ' + n, oc.length, 10 - oc.length, te], inv:n };
  });
  return { kpis:[['Ocupados', c.lista.length],['Disponibles', c.libresHoy],['Capacidad', c.cap]], cols:['Invernadero','Ocupados','Libres','Por entregar'], filas:f, sinPeriodo:true };
};
C.des = r => {
  const c = calc(); if(!c) return { error:'No se pudo calcular la capacidad.' };
  const l = c.lista.filter(x => x.soloTerm || (x.lev && enRango(x.lev, r))).sort((a, b) => (a.lev || 0) - (b.lev || 0));
  return { kpis:[['Cubículos que se desocupan', l.length]], cols:['Cubículo','Cuarentena','Importador','Se desocupa'],
    filas:l.map(x => ({ c:[x.c, x.occ.map(rot).join(', '), x.occ.map(g => g.imp).filter((v, i, a) => a.indexOf(v) === i).join(', '), x.soloTerm ? 'Por entregar' : fD(x.lev)], k:x.occ[0] ? keyOf(x.occ[0]) : null })),
    nota:'Incluye cubículos con cuarentena terminada o liberada que aún no se entrega.' };
};
C.cub = () => {
  const q = S(_par.cub).replace(',', '.').replace(/^'/, '');
  const c = calc(); if(!c) return { error:'No se pudo calcular la capacidad.' };
  const x = q ? c.lista.find(y => String(y.c).replace(/^'/, '') === q) : null;
  return { par:[{ id:'cub', et:'Cubículo', ph:'Ej.: 6.10', val:_par.cub || '' }], kpis:q ? [['Cubículo', q],['Estado', x ? 'Ocupado' : 'Libre']] : [], cols:['Cuarentena','Importador','Ingreso','Liberación'],
    filas:x ? x.occ.map(g => ({ c:[rot(g), g.imp, fD(g.ing), g.lev ? fD(g.lev) : 'Sin fecha'], k:keyOf(g) })) : [],
    nota:q ? (x ? '' : 'No hay cuarentenas en ese cubículo (o el número no existe).') : 'Escriba el N° del cubículo (invernadero.cubículo, ej. 6.10) y presione Enter.', sinPeriodo:true };
};
let _cerr = null;
function cerradoDe(x){
  if(!_cerr){ _cerr = {}; regs().forEach(g => { _cerr[g.res ? 'R' + g.res : 'S' + g.sol] = g.cerrado && !g.term; }); }
  const res = S(x['Res.']), sol = S(x['Solicitud']);
  return !!_cerr[res ? 'R' + res : 'S' + sol];
}
function filasMuestreo(){ return (gsData || []).filter(x => _progFilaPendiente(x) && filaOk(x) && !cerradoDe(x)); }
C.mue = r => {
  const l = filasMuestreo().filter(x => enRango(DATE(x['Fecha Estimada Muestreo']), r)).sort((a, b) => DATE(a['Fecha Estimada Muestreo']) - DATE(b['Fecha Estimada Muestreo']));
  const nreg = new Set(l.map(x => S(x['Res.']) || 's' + S(x['Solicitud']))).size;
  return { kpis:[['Muestreos', l.length],['Registros', nreg]], cols:['Fecha','Registro','Importador','Cubículo','Análisis'],
    filas:l.map(x => { const res = S(x['Res.']), yr = (fmtD(x['Fecha Res.']) || '').slice(0, 4); return { c:[fD(DATE(x['Fecha Estimada Muestreo'])), res ? 'Res. ' + res + (yr ? '/' + yr : '') : 'Sol. ' + S(x['Solicitud']), S(x['Importador']), S(x['Cubículo']), S(x['Análisis']) + (S(x['Patógenos']) ? ' · ' + S(x['Patógenos']) : '')], k:{ res, yr, sol:S(x['Solicitud']) } }; }) };
};
C.mat = () => {
  const h = hoy();
  const l = filasMuestreo().filter(x => { const d = DATE(x['Fecha Estimada Muestreo']); return d && d < h; }).sort((a, b) => DATE(a['Fecha Estimada Muestreo']) - DATE(b['Fecha Estimada Muestreo']));
  return { kpis:[['Muestreos atrasados', l.length, 'r']], cols:['Fecha prevista','Días de atraso','Registro','Importador','Análisis'],
    filas:l.map(x => { const res = S(x['Res.']), yr = (fmtD(x['Fecha Res.']) || '').slice(0, 4), d = DATE(x['Fecha Estimada Muestreo']); return { c:[fD(d), Math.round((h - d) / 864e5), res ? 'Res. ' + res + (yr ? '/' + yr : '') : 'Sol. ' + S(x['Solicitud']), S(x['Importador']), S(x['Análisis'])], k:{ res, yr, sol:S(x['Solicitud']) } }; }), sinPeriodo:true };
};
C.pre = () => {
  try { _pendConstruir(); } catch(e){ console.warn('Consultas: pendientes', e); return { error:'No se pudo calcular.' }; }
  const o = _pendData || { inj:[], r1:[], r2:[] };
  const mk = (t, a) => a.map(x => ({ c:[t, x.clave, x.importador, [x.especie, x.variedad].filter(Boolean).join(' · '), x.cub, x.plazo ? (x.venc ? tag(x.plazo, 'tr') : x.plazo) : ''], k:null, res:x.clave }));
  const f = mk('Injertación', o.inj).concat(mk('Brotación 1', o.r1), mk('Brotación 2', o.r2));
  return { kpis:[['Injertación', o.inj.length],['Brotación 1', o.r1.length],['Brotación 2', o.r2.length]], cols:['Pendiente','Res./Sol.','Importador','Especie · variedad','Cubículo','Plazo'], filas:f,
    abrir:{ t:'Abrir Pendientes de registro', f:"abrirDesdeInicio('seguimiento');setTimeout(function(){_segTab('pend')},150)" },
    nota:'Mismas cifras del módulo Seguimiento de muestreo › Pendientes de registro. Para registrar cada caso use el botón.', sinPeriodo:true };
};
C.env = r => {
  const l = (gsData || []).filter(x => enRango(DATE(x['Fecha de envío']), r));
  const nm = l.reduce((a, x) => a + (parseInt(S(x['N° Muestras']), 10) || 0), 0);
  const ord = l.slice().sort((a, b) => DATE(a['Fecha de envío']) - DATE(b['Fecha de envío']));
  return { kpis:[['Análisis enviados', l.length],['Muestras', nm]], cols:['Envío','Registro','Importador','Análisis','Muestras'],
    filas:ord.map(x => { const res = S(x['Res.']), yr = (fmtD(x['Fecha Res.']) || '').slice(0, 4); return { c:[fD(DATE(x['Fecha de envío'])), res ? 'Res. ' + res + (yr ? '/' + yr : '') : 'Sol. ' + S(x['Solicitud']), S(x['Importador']), S(x['Análisis']), S(x['N° Muestras'])], k:{ res, yr, sol:S(x['Solicitud']) } }; }) };
};
C.rp = () => {
  const l = (gsData || []).filter(x => (S(x['Fecha muestreo/Indexaje']) || S(x['Fecha de envío'])) && !_complEsAnalizada(x['Estado Análisis']) && S(x['Análisis']) && filaOk(x) && !cerradoDe(x));
  return { kpis:[['Análisis esperando resultado', l.length]], cols:['Registro','Importador','Análisis','Muestreo / envío','Estado'],
    filas:l.map(x => { const res = S(x['Res.']), yr = (fmtD(x['Fecha Res.']) || '').slice(0, 4); return { c:[res ? 'Res. ' + res + (yr ? '/' + yr : '') : 'Sol. ' + S(x['Solicitud']), S(x['Importador']), S(x['Análisis']), fD(DATE(x['Fecha de envío'])) || fD(DATE(x['Fecha muestreo/Indexaje'])), S(x['Estado Análisis']) || 'Pendiente'], k:{ res, yr, sol:S(x['Solicitud']) } }; }), nota:'Muestra tomada (con fecha de muestreo o envío) y sin resultado.', sinPeriodo:true };
};
C.pos = () => {
  const l = (gsData || []).filter(x => /^positivo/i.test(S(x['Resultado'])));
  return { kpis:[['Resultados positivos', l.length, l.length ? 'r' : '']], cols:['Registro','Importador','Análisis','Patógeno','Informe'],
    filas:l.map(x => { const res = S(x['Res.']), yr = (fmtD(x['Fecha Res.']) || '').slice(0, 4); return { c:[res ? 'Res. ' + res + (yr ? '/' + yr : '') : 'Sol. ' + S(x['Solicitud']), S(x['Importador']), S(x['Análisis']), S(x['Patógenos']), fD(DATE(x['Fecha Informe Fitosanitario']))], k:{ res, yr, sol:S(x['Solicitud']) } }; }), nota:'Todos los resultados positivos de la base.', sinPeriodo:true };
};
C.cond = () => ({ kpis:[], cols:[], filas:[], abrir:{ t:'Abrir Condición ambiental', f:"goStage('capacidad');setTimeout(function(){try{capTab('cond')}catch(e){}},200)" }, nota:'La condición ambiental pendiente se gestiona en Capacidad › Condición ambiental, con su propia lógica por tipo de cuarentena.', sinPeriodo:true });
C.est = () => ({ par:[{ id:'est', et:'N° de resolución', ph:'Ej.: 1165', val:_par.est || '' }], kpis:[], cols:[], filas:[], nota:'Escriba el N° y presione Enter para abrir el resumen del registro (Etapas, análisis, material e historial).', sinPeriodo:true });
C.imp = () => {
  const todos = {}; regs().forEach(g => { if(g.imp) (todos[g.imp] = todos[g.imp] || []).push(g); });
  const nombres = Object.keys(todos).sort((a, b) => a.localeCompare(b, 'es'));
  const sel = _par.imp || '';
  const l = (todos[sel] || []).sort((a, b) => String(rot(b)).localeCompare(rot(a), 'es', { numeric:true }));
  return { sel:{ id:'imp', et:'Importador', op:nombres, val:sel }, kpis:sel ? [['Registros', l.length],['Activos', l.filter(esActiva).length]] : [], cols:['Registro','Solicitud','Estado','Ingreso','Liberación'],
    filas:l.map(g => ({ c:[rot(g), g.sol, g.cerrado ? 'Cerrada' : (esActiva(g) ? 'Activa' : (g.ing ? 'Sin cierre (antigua)' : 'Sin ingreso')), fD(g.ing), g.lev ? fD(g.lev) : ''], k:keyOf(g) })), nota:sel ? 'Cada fila abre el resumen del registro.' : 'Elija un importador de la lista.', sinPeriodo:true };
};
C.his = () => ({ kpis:[], cols:[], filas:[], abrir:{ t:'Abrir buscador de Historial completo', f:'abrirBuscadorHistorial()' }, nota:'Busque por resolución, solicitud o importador, y descargue el historial a Excel o imprímalo.', sinPeriodo:true });
C.act = () => {
  const l = regs().filter(g => esActiva(g) || esTerm(g));
  const m = {}; l.forEach(g => { const e = g.term ? 'Terminada (por entregar)' : etapaDe(g); (m[e] = m[e] || []).push(g); });
  const f = Object.keys(m).sort().map(e => ({ c:[e, m[e].length, m[e].reduce((a, g) => a + (g.plantas || 0), 0)] }));
  return { kpis:[['Cuarentenas activas', l.length]], cols:['Etapa pendiente','Cuarentenas','Plantas'], filas:f, sinPeriodo:true, nota:'Etapa = primera etapa que aún no está completa.' };
};
C.sin = () => {
  const l = regs().filter(g => !g.res && !g.cerrado).sort((a, b) => (b.fSolicitud || 0) - (a.fSolicitud || 0));
  return { kpis:[['Solicitudes sin resolución', l.length]], cols:['Solicitud','Importador','Origen','Fecha solicitud','Ingreso previsto'],
    filas:l.map(g => ({ c:['Sol. ' + g.sol, g.imp, g.origen, fD(g.fSolicitud), fD(g.fIng)], k:keyOf(g) })), sinPeriodo:true };
};
C.ori = () => {
  const tipo = _par.oritipo || 'origen', val = _par.oriv || '';
  const l = regs().filter(g => esActiva(g) || esTerm(g));
  const get = g => tipo === 'origen' ? [g.origen] : (tipo === 'especie' ? esp(g).split(', ') : Array.from(new Set(g.filas.map(r => S(r['Patógenos'])).filter(Boolean))));
  const set = new Set(); l.forEach(g => get(g).forEach(v => { if(v) set.add(v); }));
  const op = Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  const res = val ? l.filter(g => get(g).indexOf(val) >= 0) : [];
  return { sel2:{ tipos:[['origen','Origen'],['especie','Especie'],['plaga','Plaga']], tipo, op, val }, kpis:val ? [['Cuarentenas', res.length]] : [], cols:['Registro','Importador','Origen','Especie'],
    filas:res.map(g => ({ c:[rot(g), g.imp, g.origen, esp(g)], k:keyOf(g) })), nota:val ? '' : 'Elija el tipo y el valor.', sinPeriodo:true };
};
C.tra = () => {
  const l = (typeof _tramData !== 'undefined' ? _tramData : []).filter(t => /^pendiente/i.test(S(t['Estado'])));
  return { kpis:[['Trámites pendientes', l.length]], cols:['ID','Tipo','Solicitud / Res.','Importador','Estado'],
    filas:l.map(t => ({ c:[S(t['ID']), S(t['Tipo']), S(t['Res.']) ? 'Res. ' + S(t['Res.']) : 'Sol. ' + S(t['Solicitud']), S(t['Importador']), S(t['Estado'])] })), abrir:{ t:'Abrir Trámites', f:"abrirDesdeInicio('tramites')" }, sinPeriodo:true,
    nota:_tramListo ? '' : 'Cargando trámites…' };
};
C.fir = () => {
  const l = regs().filter(g => g.filas.some(r => /^enviado/i.test(S(r['A Firma Res. Termino']))) && !g.filas.some(r => S(r['Res. Término'])));
  return { kpis:[['Por firmar', l.length]], cols:['Resolución','Importador','Cubículos'], filas:l.map(g => ({ c:[rot(g), g.imp, cubs(g)], k:keyOf(g) })), sinPeriodo:true, nota:'Resoluciones de término enviadas a firma que aún no tienen N° de término.' };
};
C.pla = () => {
  const l = regs().filter(g => esActiva(g) || esTerm(g));
  const tot = l.reduce((a, g) => a + (g.plantas || 0), 0);
  const m = {}; l.forEach(g => { m[g.imp || '—'] = (m[g.imp || '—'] || 0) + (g.plantas || 0); });
  return { kpis:[['Plantas en cuarentena', tot.toLocaleString('es-CL')],['Cuarentenas', l.length]], cols:['Importador','Plantas'], filas:Object.keys(m).sort((a, b) => m[b] - m[a]).map(k => ({ c:[k, m[k]] })), sinPeriodo:true };
};

// ── SPS por avisar o cobrar ──
// Por emitir: fecha de emisión (muestreo o injertación + 12 meses) cumplida y sin N° SPS.
// Por avisar: SPS emitida sin «Fecha Aviso SPS» y sin CORE/Factura.
// Por cobrar: SPS avisada y sin CORE/Factura.
const spsNA = v => /^(n\/?a|no aplica|no requerido|destrucci[oó]n|-+|—)$/i.test(S(v));
const spsNum = v => { const t = S(v); return t && !spsNA(t) && /\d/.test(t) ? t : ''; };
const minF = a => a.filter(Boolean).sort((x, y) => x - y)[0] || null;
const afirm = v => { const n = norm(v); return n === 'si' || !!DATE(v); };
C.sps = r => {
  const h = hoy(), grp = {};
  (gsData || []).forEach(x => {
    if(!filaOk(x)) return;
    const res = S(x['Res.']), sol = S(x['Solicitud']), yr = (fmtD(x['Fecha Res.']) || '').slice(0, 4);
    const k = res ? res + '|' + yr : 'sol:' + sol;
    (grp[k] = grp[k] || { res, yr, sol, filas:[] }).filas.push(x);
  });
  const out = [], nAn = {};
  Object.keys(grp).forEach(k => {
    const g = grp[k], fr = g.filas, cerr = cerradoDe(fr[0]);
    const imp = S(fr[0]['Importador']), reg = g.res ? 'Res. ' + g.res + (g.yr ? '/' + g.yr : '') : 'Sol. ' + g.sol;
    const kk = { res:g.res, yr:g.yr, sol:g.sol };
    // SPS de análisis: una por tipo de análisis
    const tipos = {};
    fr.forEach(x => { const t = _msAnalisis(x['Análisis']); if(t && t !== '—') (tipos[t] = tipos[t] || []).push(x); });
    Object.keys(tipos).forEach(t => {
      const f = tipos[t];
      const num = f.map(x => spsNum(x['SPS análisis'])).find(Boolean) || '';
      if(!num && f.some(x => spsNA(x['SPS análisis']))) return;
      const core = f.some(x => _msCoreValido(x['CORE/Factura']));
      const dAv = minF(f.map(x => DATE(x['Fecha Aviso SPS'])));
      const real = minF(f.map(x => DATE(x['Fecha muestreo/Indexaje']) || DATE(x['Fecha de envío'])));
      const est = minF(f.map(x => DATE(x['Fecha Estimada Muestreo'])));
      const fem = real || est;
      if(num){
        if(core) return;
        out.push({ e: dAv ? 'cobrar' : 'avisar', tipo:'Análisis', t, reg, imp, num, fem, dAv, core:'', ref: dAv || fem, kk });
      } else if(!cerr && fem && fem <= h && f.some(_msFilaConMuestra)){
        out.push({ e:'emitir', tipo:'Análisis', t, reg, imp, num:'', fem, dAv:null, core:'', ref: fem, kk });
      }
    });
    // SPS de estadía: una por expediente
    const nE = fr.map(x => spsNum(x['SPS estadía'])).find(Boolean) || '';
    if(nE){
      if(fr.some(x => _msCoreValido(x['CORE/Factura3']))) return;
      const dAv = minF(fr.map(x => DATE(x['Fecha Aviso SPS Estadía'])));
      const inj = minF(fr.map(x => DATE(x['Fecha Injertación'])));
      const fem = inj ? new Date(inj.getFullYear() + 1, inj.getMonth(), inj.getDate()) : null;
      out.push({ e: dAv ? 'cobrar' : 'avisar', tipo:'Estadía', t:'Estadía', reg, imp, num:nE, fem, dAv, ref: dAv || fem, kk });
    } else if(!cerr && !fr.some(x => spsNA(x['SPS estadía'])) && !fr.some(x => afirm(x['Liberada']) || afirm(x['Terminada']) || afirm(x['Entregada']))){
      const inj = minF(fr.map(x => DATE(x['Fecha Injertación'])));
      const fem = inj ? new Date(inj.getFullYear() + 1, inj.getMonth(), inj.getDate()) : null;
      if(fem && fem <= h) out.push({ e:'emitir', tipo:'Estadía', t:'Estadía', reg, imp, num:'', fem, dAv:null, ref: fem, kk });
    }
  });
  const tipoSel = _par.spsTipo || '', impSel = _par.spsImp || '', estSel = _par.spsEst || '', alc = _par.spsAlc || 'act';
  const activas = new Set(regs().filter(g => esActiva(g) || esTerm(g)).map(g => g.res ? g.res + '|' + yrOf(g) : 'sol:' + g.sol));
  const esAct = o => activas.has(o.kk.res ? o.kk.res + '|' + o.kk.yr : 'sol:' + o.kk.sol);
  const base = out.filter(o => o.ref && o.ref <= r[1] && (!tipoSel || o.tipo === tipoSel) && (!impSel || o.imp === impSel) && (alc === 'todas' || esAct(o)));
  const cnt = e => base.filter(o => o.e === e).length;
  const l = base.filter(o => !estSel || o.e === estSel).sort((a, b) => a.ref - b.ref);
  const imps = Array.from(new Set(out.map(o => o.imp).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es'));
  const ET = { emitir:['Por emitir', ''], avisar:['Por avisar', ''], cobrar:['Por cobrar', 'tr'] };
  return { filtros:[
      { id:'spsAlc', et:'Mostrar', val:alc, op:[['act', 'Solo activas (en cubículo)'],['todas', 'Todas, incluso antiguas']] },
      { id:'spsTipo', et:'Tipo', val:tipoSel, op:[['', 'Todos'],['Análisis', 'Análisis'],['Estadía', 'Estadía']] },
      { id:'spsImp', et:'Importador', val:impSel, op:[['', 'Todos']].concat(imps.map(i => [i, i])) }],
    kpis:[['Todas', base.length + (estSel ? 0 : 0), '', ''],['Por emitir', cnt('emitir'), '', 'emitir'],['Por avisar', cnt('avisar'), cnt('avisar') ? 'a' : '', 'avisar'],['Por cobrar', cnt('cobrar'), cnt('cobrar') ? 'r' : '', 'cobrar']],
    kpiSel:{ id:'spsEst', val:estSel },
    cols:['Estado','Tipo','Res. / Sol.','Importador','N° SPS','Emisión','Aviso','Días'],
    filas:l.map(o => ({ c:[tag(ET[o.e][0], ET[o.e][1]), o.t, o.reg, o.imp, { n: o.num || '' }, o.fem ? fD(o.fem) : '—', o.dAv ? fD(o.dAv) : '—', Math.max(0, Math.round((h - o.ref) / 864e5))], k:o.kk })),
    nota:'Se muestra lo pendiente con fecha hasta el fin del período. Emisión: fecha real de muestreo o envío; si falta, la estimada (estadía: injertación + 12 meses). Días: desde el aviso (por cobrar) o desde la emisión (por avisar y por emitir). Por cobrar: avisada y sin CORE/Factura. No incluye SPS «n/a» ni destrucción. «Solo activas» considera las cuarentenas que ocupan cubículo (incluye terminadas por entregar).' };
};

// ── Render ──
function celda(v){ if(v && typeof v === 'object' && v.n !== undefined) return '<td class="m">' + (typeof spsNumHtml === 'function' ? spsNumHtml(v.n) : E(v.n || '—')) + '</td>'; return (v && typeof v === 'object') ? '<td class="m"><span class="cr-tg ' + E(v.c || '') + '">' + E(v.t) + '</span></td>' : '<td class="m">' + E(v) + '</td>'; }
function txt(v){ return (v && typeof v === 'object') ? (v.n !== undefined ? v.n : v.t) : v; }
function html(){
  const r = rango();
  let res;
  try { res = C[_q](r); } catch(e){ console.warn('Consultas', _q, e); res = { error:'No se pudo calcular esta consulta.' }; }
  _res = res;
  const sub = res.sinPeriodo ? 'Situación actual' : (_per === 'per' ? 'Del ' + fD(r[0]) + ' al ' + fD(r[1]) : r[2].charAt(0).toUpperCase() + r[2].slice(1) + ' · ' + fD(r[0]) + ' al ' + fD(r[1]));
  let h = '<div class="cr-ah"><b>' + E(DESC[_q]) + '</b><span>' + E(sub) + '</span></div>';
  if(res.error) return h + '<div class="cr-nota">' + E(res.error) + '</div>';
  if(res.par) h += '<div class="cr-par">' + res.par.map(p => E(p.et) + ' <input id="cr-p-' + p.id + '" value="' + E(p.val) + '" placeholder="' + E(p.ph) + '" onkeydown="if(event.key===\'Enter\')_crPar(\'' + p.id + '\',this.value)"><button class="btn btn-gh btn-sm" onclick="_crPar(\'' + p.id + '\',document.getElementById(\'cr-p-' + p.id + '\').value)">Consultar</button>').join('') + '</div>';
  if(res.sel) h += '<div class="cr-par">' + E(res.sel.et) + ' <select onchange="_crPar(\'' + res.sel.id + '\',this.value)"><option value="">Elija…</option>' + res.sel.op.map(o => '<option' + (o === res.sel.val ? ' selected' : '') + '>' + E(o) + '</option>').join('') + '</select></div>';
  if(res.sel2) h += '<div class="cr-par"><select onchange="_crPar(\'oritipo\',this.value);_crPar(\'oriv\',\'\')">' + res.sel2.tipos.map(t => '<option value="' + t[0] + '"' + (t[0] === res.sel2.tipo ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select><select onchange="_crPar(\'oriv\',this.value)"><option value="">Elija…</option>' + res.sel2.op.map(o => '<option' + (o === res.sel2.val ? ' selected' : '') + '>' + E(o) + '</option>').join('') + '</select></div>';
  if(res.filtros) h += '<div class="cr-par">' + res.filtros.map(f => E(f.et) + ' <select onchange="_crPar(\'' + f.id + '\',this.value)">' + f.op.map(o => '<option value="' + E(o[0]) + '"' + (o[0] === f.val ? ' selected' : '') + '>' + E(o[1]) + '</option>').join('') + '</select>').join(' ') + '</div>';
  if(res.kpis && res.kpis.length) h += '<div class="cr-kp">' + res.kpis.map(k => res.kpiSel ? '<div class="cr-k ' + (k[2] || '') + (k[3] !== undefined && (res.kpiSel.val || '') === k[3] ? ' cr-ksel' : '') + '" style="cursor:pointer" onclick="_crPar(\'' + res.kpiSel.id + '\',\'' + (k[3] || '') + '\')"><small>' + E(k[0]) + '</small><b>' + E(k[1]) + '</b></div>' : '<div class="cr-k ' + (k[2] || '') + '"><small>' + E(k[0]) + '</small><b>' + E(k[1]) + '</b></div>').join('') + '</div>';
  if(res.cols && res.cols.length){
    if(res.filas.length){
      h += '<div class="cr-tb"><table><thead><tr>' + res.cols.map(c => '<th>' + E(c) + '</th>').join('') + '</tr></thead><tbody>' +
        res.filas.map((f, i) => '<tr' + (f.k ? ' class="cr-clic" onclick="_crAbrir(' + i + ')"' : '') + '>' + f.c.map(celda).join('') + '</tr>').join('') + '</tbody></table></div>';
    } else if(!res.par && !res.sel && !res.sel2) h += '<div class="cr-nota">No hay registros para este período.</div>';
  }
  if(res.nota) h += '<div class="cr-nota">' + E(res.nota) + '</div>';
  const acts = [];
  if(res.abrir) acts.push('<button class="btn btn-nv btn-sm" onclick="' + res.abrir.f + '">' + E(res.abrir.t) + '</button>');
  if(res.filas && res.filas.length) acts.push('<button class="btn btn-gh btn-sm" onclick="_crExcel()"><svg class="ic" aria-hidden="true"><use href="#i-download"/></svg>Descargar Excel</button><button class="btn btn-gh btn-sm" onclick="_crImprimir()"><svg class="ic" aria-hidden="true"><use href="#i-printer"/></svg>Imprimir</button>');
  if(acts.length) h += '<div class="cr-acts">' + acts.join('') + '</div>';
  const rel = REL[_q] || [];
  if(rel.length) h += '<div class="cr-rel"><span>Ver también</span>' + rel.map(x => '<button class="cr-chip" onclick="_crQ(\'' + x + '\')">' + E(DESC[x]) + '</button>').join('') + '</div>';
  return h;
}
function lista(){
  const f = norm(_filtro); let h = '';
  GRUPOS.forEach(g => {
    const it = g[1].filter(x => !f || norm(x[1]).indexOf(f) >= 0); if(!it.length) return;
    h += '<div class="cr-g">' + E(g[0]) + '</div>' + it.map(x => '<button class="cr-it' + (x[0] === _q ? ' on' : '') + '" onclick="_crQ(\'' + x[0] + '\')">' + E(x[1]) + '</button>').join('');
  });
  return h || '<div class="cr-nota">Sin coincidencias.</div>';
}
function periodos(){
  return '<b>Período</b>' + PERIODOS.map(p => '<button class="cr-chip' + (p[0] === _per ? ' on' : '') + '" onclick="_crP(\'' + p[0] + '\')">' + p[1] + '</button>').join('') +
    (_per === 'per' ? '<span class="cr-dt">Desde <input id="cr-d1" class="m" value="' + E((window._crD1 || fD(hoy()))) + '" onchange="window._crD1=this.value;_crRender(1)"> hasta <input id="cr-d2" class="m" value="' + E((window._crD2 || fD(sumD(hoy(), 30)))) + '" onchange="window._crD2=this.value;_crRender(1)"></span>' : '');
}
function render(soloRes){
  _cerr = null;
  const st = document.getElementById('stage-consultas'); if(!st) return;
  if(!soloRes || !document.getElementById('cr-ans')){
    st.innerHTML = '<div class="sec-h"><div class="sec-n">Q</div><div><div class="sec-t">Consultas rápidas</div><div class="sec-s">Liberaciones, espacio, muestreo y registros, por período</div></div></div>' +
      '<div class="tab-body" style="border-radius:0 0 var(--r) var(--r);padding:14px"><div class="cr" id="cr-root"><div class="cr-bar" id="cr-per"></div><div class="cr-grid"><div class="cr-box"><input id="cr-s" class="cr-srch" placeholder="Filtrar consultas: ej. liberar" autocomplete="off" aria-label="Filtrar consultas"><div id="cr-lst"></div></div><div class="cr-box" id="cr-ans"></div></div></div></div>';
    document.getElementById('cr-s').addEventListener('input', function(){ _filtro = this.value; document.getElementById('cr-lst').innerHTML = lista(); });
    document.getElementById('cr-s').value = _filtro;
  }
  document.getElementById('cr-per').innerHTML = periodos();
  document.getElementById('cr-lst').innerHTML = lista();
  document.getElementById('cr-ans').innerHTML = html();
}
window._crRender = render;
window._crP = function(p){ _per = p; render(1); };
window._crQ = function(q){ _q = q; render(1); };
window._crPar = function(id, v){ _par[id] = S(v); render(1); if(id === 'est' && S(v)){ const m = S(v).split('/'); try { _rzAbrirRS(m[0], m[1] || '', '', 'Inicio'); } catch(e){ setS('No se pudo abrir el registro.', 'warn'); } } };
window._crAbrir = function(i){
  const f = _res && _res.filas[i]; if(!f || !f.k) return;
  try { _rzAbrirRS(f.k.res, f.k.yr, f.k.sol, 'Inicio'); } catch(e){ setS('No se pudo abrir el registro.', 'warn'); }
};
window._crExcel = function(){
  if(!_res || !_res.filas.length) return;
  _xlsxDescargar(_res.cols, _res.filas.map(f => f.c.map(txt)), DESC[_q], 'Consulta_' + DESC[_q].replace(/[^\wáéíóúñ]+/gi, '_') + '_' + fD(hoy()));
};
window._crImprimir = function(){
  if(!_res || !_res.filas.length) return;
  const w = window.open('', '_blank'); if(!w){ setS('El navegador bloqueó la ventana de impresión.', 'warn'); return; }
  const r = rango(), sub = _res.sinPeriodo ? 'Situación al ' + fD(hoy()) : r[2] + ' (' + fD(r[0]) + ' al ' + fD(r[1]) + ')';
  w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>' + E(DESC[_q]) + '</title><style>body{font-family:"IBM Plex Sans",Arial,sans-serif;margin:24px;color:#0F172A;font-size:12px}h1{font-size:18px;font-weight:500;margin:0 0 2px}p{margin:0 0 10px;color:#64748B}.k{display:inline-block;margin:0 14px 10px 0}.k b{font-size:18px;font-family:"IBM Plex Mono",monospace;font-weight:500;display:block}table{width:100%;border-collapse:collapse}th{text-align:left;border-bottom:1.5px solid #005691;padding:5px 6px;font-weight:500}td{padding:5px 6px;border-bottom:1px solid #E2E8F0}.m{font-family:"IBM Plex Mono",monospace}</style></head><body><h1>' + E(DESC[_q]) + '</h1><p>' + E(sub) + '</p>' +
    (_res.kpis || []).map(k => '<div class="k"><small>' + E(k[0]) + '</small><b>' + E(k[1]) + '</b></div>').join('') +
    '<table><thead><tr>' + _res.cols.map(c => '<th>' + E(c) + '</th>').join('') + '</tr></thead><tbody>' + _res.filas.map(f => '<tr>' + f.c.map(v => '<td class="m">' + E(txt(v)) + '</td>').join('') + '</tr>').join('') + '</tbody></table><script>window.onload=function(){window.print()}<\/script></body></html>');
  w.document.close();
};
window.abrirConsultas = function(){
  if(typeof ocultarInicio === 'function') try { ocultarInicio(); } catch(e){}
  goStage('consultas'); render(0);
  if(!_tramCargado && typeof tramContarPendientes === 'function'){ _tramCargado = true; tramContarPendientes().then(function(){ _tramListo = true; if(_q === 'tra') render(1); }).catch(function(){}); }
};
const _ori = window.abrirDesdeInicio;
window.abrirDesdeInicio = function(s){ if(s === 'consultas'){ window.abrirConsultas(); return; } return _ori.apply(this, arguments); };
})();
