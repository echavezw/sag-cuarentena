// ══════════════════════════════════════════════════════════════════════════
// SEGUIMIENTO DE ACTIVIDADES — vista transversal de todas las cuarentenas
// activas, una fila por análisis, con estado de CCAA y de muestreo lado a
// lado. Reutiliza los mismos helpers de elegibilidad/exclusión ya definidos
// para el módulo de Cambio de Condiciones (_condCodigoAnalisis,
// _condCondicionRequerida, _condEsFiltro, _condAnioRegistro,
// _condRegistroCerrado, _condActualGuardada) — no duplica esa lógica.
// ══════════════════════════════════════════════════════════════════════════

function _segBadge(label, kind) {
  const map = {
    ok:     ['#EAF3DE','#27500A'],
    warn:   ['#FAEEDA','#854F0B'],
    danger: ['#FCEBEB','#791F1F'],
    done:   ['#F1EFE8','#444441']
  };
  const c = map[kind] || map.done;
  return `<span style="background:${c[0]};color:${c[1]};padding:2px 8px;border-radius:6px;font-size:12px">${label}</span>`;
}

function _segBadgeAnalisis(nombreCanonico, condicion, estadoKindCCAA, estadoKindMuestreo, otraCondicionActiva) {
  const map = {
    'Virus':    ['#E6F1FB','#0C447C'],
    'Hongo':    ['#EEEDFE','#3C3489'],
    'Bacteria': ['#FAECE7','#993C1D'],
    'Normal':   ['#F1EFE8','#444441']
  };
  const c = map[condicion] || map['Normal'];
  let dot = '';
  if (condicion === 'Normal') {
    // Fitoplasma/Entomológico/Nematológico: condición Normal, pero el material
    // solo puede estar en UNA condición a la vez — si otra condición (Virus/
    // Hongo/Bacteria) está vigente en esta misma Resolución, Normal NO está
    // vigente ahora mismo.
    const vigente = !otraCondicionActiva;
    const titulo = vigente ? 'Condición ambiental normal (vigente)' : 'No vigente: hay otro cambio de condición ya efectuado o programado en esta Resolución';
    dot = `<span title="${titulo}" style="display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:5px;` +
          (vigente ? `background:${c[1]}` : `background:transparent;border:1.3px solid ${c[1]}`) +
          `"></span>`;
  } else if (estadoKindMuestreo === 'realizado') {
    // Muestra ya tomada: el análisis quedó cerrado y la condición mostrada ya
    // no es la actual del material — se omite el punto en vez de marcarlo.
    dot = '';
  } else {
    const efectuada = estadoKindCCAA === 'confirmada';
    const titulo = efectuada ? 'Condición ambiental ya efectuada' : 'Condición ambiental aún pendiente';
    dot = `<span title="${titulo}" style="display:inline-block;width:6px;height:6px;border-radius:50%;margin-right:5px;` +
          (efectuada ? `background:${c[1]}` : `background:transparent;border:1.3px solid ${c[1]}`) +
          `"></span>`;
  }
  return `<span style="background:${c[0]};color:${c[1]};padding:2px 8px;border-radius:6px;font-size:12px;display:inline-flex;align-items:center">${dot}${nombreCanonico}</span>`;
}

// { html, checkable, kind, fechaISO } — checkable=false cuando ya hay Fecha
// Real de CCAA (cambio ya confirmado, no tiene sentido volver a solicitarlo).
// kind/fechaISO se usan para los filtros de encabezado (estado y rango de fecha).
function _segEstadoCCAA(r, requerida) {
  const fechaISO = fmtD(r['Fecha estimada de CCAA']||'');
  const real = String(r['Fecha Real de CCAA']||'').trim();
  if (real) return { html: _segBadge('Efectuado el ' + fmtDisplay(real), 'done'), checkable: false, kind: 'confirmada', fechaISO };
  const guardada = _condActualGuardada(r);
  if (guardada && guardada.label === requerida) {
    const diaMes = (guardada.fecha||'').split(' ')[0].split('-').slice(0,2).join('-');
    return { html: _segBadge('Solicitada ' + diaMes, 'ok'), checkable: true, kind: 'solicitada', fechaISO };
  }
  const est = String(r['Fecha estimada de CCAA']||'').trim();
  if (!est) return { html: '<span style="color:var(--g400)">—</span>', checkable: false, kind: 'sinfecha', fechaISO };
  const d = daysDiff(est);
  if (d === null) return { html: '<span style="color:var(--g400)">—</span>', checkable: false, kind: 'sinfecha', fechaISO };
  if (d < 0) return { html: _segBadge('Vencida ' + d + 'd', 'danger'), checkable: true, kind: 'vencida', fechaISO };
  if (d <= 3) return { html: _segBadge('Próxima', 'warn'), checkable: true, kind: 'proxima', fechaISO };
  return { html: _segBadge('Pendiente', 'warn'), checkable: true, kind: 'pendiente', fechaISO };
}

// { html, kind, fechaISO }
// Se usa la FECHA REAL de muestreo, no el campo 'Muestreada?' — mismo criterio
// ya establecido en otra parte del sistema ("Muestra tomada" se determina por
// Fecha muestreo/Indexaje o Fecha de envío, no por la casilla Muestreada?,
// que no tiene input propio y queda desincronizada).
function _segEstadoMuestreo(r) {
  const fechaISO = fmtD(r['Fecha Estimada Muestreo']||'');
  const real = String(r['Fecha muestreo/Indexaje']||'').trim() || String(r['Fecha de envío']||'').trim();
  if (real) return { html: _segBadge('Realizado ' + fmtDisplay(real), 'done'), kind: 'realizado', fechaISO };
  const est = String(r['Fecha Estimada Muestreo']||'').trim();
  if (!est) return { html: '<span style="color:var(--g400)">—</span>', kind: 'sinfecha', fechaISO };
  const d = daysDiff(est);
  if (d === null) return { html: '<span style="color:var(--g400)">—</span>', kind: 'sinfecha', fechaISO };
  if (d < 0) return { html: _segBadge('Vencido ' + Math.abs(d) + 'd', 'danger'), kind: 'vencido', fechaISO };
  return { html: _segBadge('Pendiente', 'warn'), kind: 'pendiente', fechaISO };
}

// Especies de Material que corresponden a un grupo Res.+Análisis: una especie de
// Material corresponde si es igual a alguna especie del grupo, si es un híbrido
// que contiene a esa especie como progenitor, o si el grupo trae "Género spp."
// (entomológico) y la especie es de ese género. null si no hay Material o
// ninguna coincide (en ese caso se usa lo que trae Detalle).
function _segEspeciesMaterialDelGrupo_(especiesSet, matVarPorEsp) {
  if (!matVarPorEsp) return null;
  const n = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const progenitores = esp => {
    const partes = String(esp || '').split(/\s+[x×]\s+/i).map(p => p.trim()).filter(Boolean);
    const gen = (partes[0] || '').split(' ')[0];
    return partes.map(p => n(p.includes(' ') ? p : (gen + ' ' + p)));
  };
  const grupo = [...(especiesSet || [])].map(n);
  const res = new Set();
  Object.keys(matVarPorEsp).forEach(matEsp => {
    const me = n(matEsp);
    const gen = me.split(' ')[0];
    const progs = progenitores(matEsp);
    const coincide = grupo.some(ge => {
      if (ge === me) return true;
      if (progs.indexOf(ge) !== -1) return true;
      const m = ge.match(/^(\S+)\s+spp\.?$/);
      return !!(m && m[1] === gen);
    });
    if (coincide) res.add(matEsp);
  });
  return res.size ? res : null;
}

