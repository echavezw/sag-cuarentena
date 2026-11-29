// ═══════════════════════════════════════════════════════════════════════
// RECUENTOS DE BROTACIÓN
//  R1: entre los 30 y 45 días después de la injertación.
//  R2: antes de la primera fecha estimada de toma de muestra.
// Sirven para detectar reinjertos hechos sin aviso (más plantas o variedades que
// "no habían brotado" al momento de muestrear). El valor vigente de "N° Plantas
// Brotadas" es R2 si existe; si no, R1. Una variedad con R2 = 0 se excluye del
// muestreo y de las estimaciones.
// ═══════════════════════════════════════════════════════════════════════
const RC_R1_DESDE = 30, RC_R1_HASTA = 45;
function _rcNum(x) { const t = String(x==null?'':x).trim().replace(',','.'); if (t==='') return null; const n = parseFloat(t); return isNaN(n) ? null : n; }
function _rcEsCero(x) { const n = _rcNum(x); return n !== null && n === 0; }
function _rcISO(d) { return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function _rcHoyISO() { return _rcISO(new Date()); }
function _rcDias(isoA, isoB) { if (!isoA || !isoB) return null; return Math.round((new Date(isoB+'T12:00:00') - new Date(isoA+'T12:00:00')) / 86400000); }
function _rcSumar(iso, n) { const d = new Date(iso+'T12:00:00'); d.setDate(d.getDate()+n); return _rcISO(d); }
// Primera fecha estimada de toma de muestra entre los análisis del registro; ya_muestreado = alguna toma realizada
function _rcMuestreo() {
  let min = '', ya = false;
  Object.values(anRows || {}).forEach(arr => (arr||[]).forEach(a => {
    const f = fmtD(a.tdm_est || '');
    if (f && /^\d{4}-\d{2}-\d{2}$/.test(f) && (!min || f < min)) min = f;
    if (String(a.tdm||'').trim() !== '') ya = true;
  }));
  return { min, ya };
}
function _variedadSinBrote(especie, variedad) {
  const tb = document.getElementById('verif-body');
  if (tb && tb.children.length) {
    for (let i = 0; i < tb.children.length; i++) {
      const e = document.getElementById('ve-'+i)?.value || '', vv = document.getElementById('vv-'+i)?.value || '';
      if (e === (especie||'') && vv === (variedad||'')) return _rcEsCero(document.getElementById('vbr2-'+i)?.value);
    }
  }
  const d = (window._loadedEspData || []).find(x => (x.especie||'') === (especie||'') && (x.variedad||'') === (variedad||''));
  return d ? _rcEsCero(d.brotR2) : false;
}
function onRecuentoInput(i) {
  const a = document.getElementById('vbr1-'+i)?.value.trim() || '';
  const b = document.getElementById('vbr2-'+i)?.value.trim() || '';
  const vig = document.getElementById('vbrot-'+i);
  if (vig) {
    if (b !== '') vig.value = b; else if (a !== '') vig.value = a;
    const bloquea = (a !== '' || b !== '');
    vig.readOnly = bloquea;
    vig.style.background = bloquea ? 'var(--g100)' : 'var(--gold-bg)';
    vig.title = bloquea ? 'Calculado desde R1/R2' : '';
  }
  evaluarRecuento();
  if (typeof renderConsolidadoEspecies === 'function') renderConsolidadoEspecies();
  if (typeof markDirty === 'function') markDirty();
}
function evaluarRecuento() {
  const el = document.getElementById('recuento-estado');
  const avisoEl = document.getElementById('f3-aviso');
  if (!el) return;
  const finj = v('f3-finj'), f1 = v('f3-frc1'), f2 = v('f3-frc2');
  const hoy = _rcHoyISO();
  const chip = (txt, tono) => {
    const c = {ok:['var(--ok-bg)','var(--ok)'], warn:['var(--warn-bg)','var(--warn)'], err:['var(--err-bg,#fdecea)','var(--err,#b3261e)'], info:['var(--g50)','var(--g700)']}[tono||'info'];
    return `<span style="display:inline-block;background:${c[0]};color:${c[1]};border-radius:6px;padding:4px 9px;font-size:12px;font-weight:600;margin:0 6px 6px 0">${txt}</span>`;
  };
  const chips = [];
  if (!finj) {
    chips.push(chip('Ingrese la fecha de injertación para calcular los plazos de brotación', 'info'));
  } else {
    const ini = _rcSumar(finj, RC_R1_DESDE), fin = _rcSumar(finj, RC_R1_HASTA);
    if (f1) {
      const d = _rcDias(finj, f1);
      chips.push(d >= RC_R1_DESDE && d <= RC_R1_HASTA ? chip(`R1 registrado el ${fmtDisplay(f1)} (día ${d}) ✓`, 'ok')
                                                        : chip(`R1 registrado el ${fmtDisplay(f1)} (día ${d}): fuera del plazo ${RC_R1_DESDE}–${RC_R1_HASTA}`, 'warn'));
    } else {
      const d = _rcDias(finj, hoy);
      if (d < RC_R1_DESDE) chips.push(chip(`R1 desde el ${fmtDisplay(ini)} hasta el ${fmtDisplay(fin)} (faltan ${RC_R1_DESDE - d} día(s))`, 'info'));
      else if (d <= RC_R1_HASTA) chips.push(chip(`R1 en plazo hasta el ${fmtDisplay(fin)} (quedan ${RC_R1_HASTA - d} día(s))`, 'warn'));
      else chips.push(chip(`R1 vencido hace ${d - RC_R1_HASTA} día(s) (plazo ${fmtDisplay(fin)})`, 'err'));
    }
  }
  const m = _rcMuestreo();
  if (f2) {
    if (m.min && f2 > m.min) chips.push(chip(`R2 registrado el ${fmtDisplay(f2)}: posterior a la fecha estimada de muestreo (${fmtDisplay(m.min)})`, 'warn'));
    else chips.push(chip(`R2 registrado el ${fmtDisplay(f2)} ✓`, 'ok'));
  } else if (m.ya) {
    chips.push(chip('R2 sin registrar y ya hay toma de muestra', 'err'));
  } else if (m.min) {
    const d = _rcDias(hoy, m.min);
    chips.push(d < 0 ? chip(`R2 sin registrar: el muestreo estimado (${fmtDisplay(m.min)}) ya pasó`, 'err')
                     : chip(`R2 antes del ${fmtDisplay(m.min)} (primer muestreo estimado, faltan ${d} día(s))`, d <= 15 ? 'warn' : 'info'));
  } else {
    chips.push(chip('R2: aún no hay fecha estimada de muestreo (Etapa IV)', 'info'));
  }
  // Comparación R1 vs R2 por variedad
  const reinjertos = [], bajas = [];
  const tb = document.getElementById('verif-body');
  if (tb) {
    [...tb.children].forEach((_, i) => {
      const r1 = _rcNum(document.getElementById('vbr1-'+i)?.value), r2 = _rcNum(document.getElementById('vbr2-'+i)?.value);
      const inp2 = document.getElementById('vbr2-'+i);
      const vari = (document.getElementById('vv-'+i)?.value || document.getElementById('ve-'+i)?.value || ('fila '+(i+1))).trim();
      let marca = '';
      if (r1 !== null && r2 !== null) {
        if (r1 === 0 && r2 > 0) { reinjertos.push(`${vari}: sin brote en R1, ahora ${r2} planta(s)`); marca = 'var(--warn-bg)'; }
        else if (r2 > r1) { reinjertos.push(`${vari}: aumentó de ${r1} a ${r2}`); marca = 'var(--warn-bg)'; }
        else if (r2 < r1) { bajas.push(`${vari}: bajó de ${r1} a ${r2}`); }
      }
      if (inp2) inp2.style.background = marca || 'var(--gold-bg)';
    });
  }
  if (avisoEl) avisoEl.value = reinjertos.join(' | ');
  let aviso = '';
  if (reinjertos.length) aviso += `<div style="background:var(--warn-bg);border:1px solid var(--warn-bd,#e0b44c);color:var(--warn);border-radius:6px;padding:8px 12px;font-size:12px;margin-top:4px"><b><svg class="ic" aria-hidden="true"><use href="#i-alert"/></svg>Posible reinjerto:</b> ${reinjertos.map(esc).join(' · ')}. Verifique con el importador antes del muestreo.</div>`;
  if (bajas.length) aviso += `<div style="background:var(--g50);color:var(--g700);border-radius:6px;padding:6px 12px;font-size:12px;margin-top:4px">Disminuyeron entre R1 y R2: ${bajas.map(esc).join(' · ')}</div>`;
  el.innerHTML = `<div style="font-size:12px;font-weight:600;color:var(--inkv);letter-spacing:.4px;text-transform:uppercase;margin-bottom:6px">Brotación 1 y 2</div>${chips.join('')}${aviso}`;
}


