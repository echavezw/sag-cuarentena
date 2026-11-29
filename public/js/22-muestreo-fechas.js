// ══════════════════════════════════════════════════════════════════
//  SUGERENCIA DE FECHAS ESTIMADAS DE MUESTREO
//  Calcula FEM para filas vacías según lógica estacional ECA.
//  Solo completa campos vacíos; nunca sobreescribe TDM Est. existente.
// ══════════════════════════════════════════════════════════════════
// ── Autoajuste de FEM al registrar TDM real ──────────────────────────────────
// Se dispara al salir (onblur) del campo TDM real de la fila 0 de cada tipo.
// Recalcula en cascada las FEM de todos los análisis POSTERIORES al que se
// acaba de registrar, tanto las vacías como las que ya tenían fecha estimada
// previa (siempre que no tengan TDM real propio — ese ya es dato confirmado).
// No toca las FEM de análisis anteriores al editado.
// ── Helpers compartidos para FEM y CCAA ──────────────────────────────────────
function _anAddD(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function _anFmtISO(d) {
  return d.getFullYear() + '-' +
    String(d.getMonth()+1).padStart(2,'0') + '-' +
    String(d.getDate()).padStart(2,'0');
}
function _anEnReceso(d) {
  const m = d.getMonth(), dia = d.getDate();
  return (m >= 4 && m <= 7) || (m === 3 && dia >= 16);
}
function _anEvitarReceso(d) {
  if (!_anEnReceso(d)) return d;
  const r = new Date(d); r.setMonth(8); r.setDate(15); return r;
}

// ── Días hábiles (Chile): sin sábados, domingos ni feriados nacionales ──────
// Toda fecha estimada de muestreo (programada, sugerida, en cascada o
// postergada) que cae en un día no hábil pasa al siguiente día hábil.
// Feriados calculados por año (Pascua, traslados de las leyes 19.668, 20.299,
// 20.983, 21.357). Feriados especiales no calculables (ley nueva, elección en
// día hábil, etc.): agregarlos aquí como 'AAAA-MM-DD'.
const _FERIADOS_EXTRA = [];
const _FERIADOS_CACHE = {};
const _HABIL_DIAS = ['dom','lun','mar','mié','jue','vie','sáb'];
function _feriadosCL(an) {
  if (_FERIADOS_CACHE[an]) return _FERIADOS_CACHE[an];
  const m = new Map();
  const iso = (mes, dia) => an + '-' + String(mes).padStart(2,'0') + '-' + String(dia).padStart(2,'0');
  const fecha = (mes, dia) => new Date(an, mes - 1, dia, 12);
  const dow = (mes, dia) => fecha(mes, dia).getDay();
  const add = (k, n) => { if (!m.has(k)) m.set(k, n); };
  add(iso(1,1), 'Año Nuevo');
  if (dow(1,1) === 0) add(iso(1,2), 'Feriado 2 de enero');
  // Domingo de Pascua (algoritmo gregoriano)
  const a = an % 19, b = Math.floor(an / 100), c = an % 100, d = Math.floor(b / 4), e = b % 4,
        f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
        i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, q = Math.floor((a + 11 * h + 22 * l) / 451),
        mesP = Math.floor((h + l - 7 * q + 114) / 31), diaP = ((h + l - 7 * q + 114) % 31) + 1;
  const pascua = fecha(mesP, diaP);
  add(_anFmtISO(_anAddD(pascua, -2)), 'Viernes Santo');
  add(_anFmtISO(_anAddD(pascua, -1)), 'Sábado Santo');
  add(iso(5,1), 'Día del Trabajo');
  add(iso(5,21), 'Día de las Glorias Navales');
  const sol = {2024:20, 2025:20, 2026:21, 2027:21, 2028:20, 2029:20, 2030:21, 2031:21, 2032:20}[an] || 21;
  add(iso(6,sol), 'Día de los Pueblos Indígenas');
  // Traslado al lunes: martes, miércoles o jueves → lunes anterior; viernes → lunes siguiente
  const trasl = (mes, dia, n) => { const w = dow(mes, dia); const desp = (w >= 2 && w <= 4) ? -(w - 1) : (w === 5 ? 3 : 0);
    add(_anFmtISO(_anAddD(fecha(mes, dia), desp)), n); };
  trasl(6, 29, 'San Pedro y San Pablo');
  add(iso(7,16), 'Virgen del Carmen');
  add(iso(8,15), 'Asunción de la Virgen');
  if (dow(9,18) === 2) add(iso(9,17), 'Fiestas Patrias');
  add(iso(9,18), 'Independencia Nacional');
  add(iso(9,19), 'Glorias del Ejército');
  if (dow(9,19) === 4) add(iso(9,20), 'Fiestas Patrias');
  trasl(10, 12, 'Encuentro de Dos Mundos');
  const w31 = dow(10,31);
  add(w31 === 2 ? iso(10,27) : (w31 === 3 ? iso(11,2) : iso(10,31)), 'Día de las Iglesias Evangélicas');
  add(iso(11,1), 'Día de Todos los Santos');
  add(iso(12,8), 'Inmaculada Concepción');
  add(iso(12,25), 'Navidad');
  _FERIADOS_EXTRA.forEach(x => { x = String(x).slice(0, 10); if (x.startsWith(an + '-')) add(x, 'Feriado'); });
  return _FERIADOS_CACHE[an] = m;
}
function _feriadoNombre(d) { return (d && !isNaN(d)) ? (_feriadosCL(d.getFullYear()).get(_anFmtISO(d)) || '') : ''; }
function _esDiaHabil(d) { const w = d.getDay(); return w !== 0 && w !== 6 && !_feriadoNombre(d); }
function _sigDiaHabil(d) { let r = new Date(d); for (let n = 0; n < 20 && !_esDiaHabil(r); n++) r = _anAddD(r, 1); return r; }
function _diaHabilAntes(d) { let r = new Date(d); for (let n = 0; n < 20 && !_esDiaHabil(r); n++) r = _anAddD(r, -1); return r; }
// Siguiente día hábil sin pasar de un tope (fitoplasma: levantamiento − 45 días).
// Si la fecha ya venía después del tope (p. ej. corrida por receso), no se toca el tope.
function _habilConTope(d, max) { const n = _sigDiaHabil(d); return (max && d <= max && n > max) ? _diaHabilAntes(max) : n; }
// Por qué un día no es hábil: 'sábado', 'domingo' o 'feriado (nombre)'.
function _habilNota(d) { const fe = _feriadoNombre(d), w = d.getDay(); return fe ? 'feriado (' + fe + ')' : (w === 6 ? 'sábado' : (w === 0 ? 'domingo' : '')); }
function _habilDDMM(iso) { return iso ? String(iso).split('-').reverse().join('-') : ''; }
// Fecha estimada de muestreo ingresada a mano en Etapa IV.
function _femHabilInput(el, key, i) {
  const v0 = el && el.value; if (!v0) return;
  const d = new Date(v0 + 'T12:00:00'); if (isNaN(d) || _esDiaHabil(d)) return;
  const n = _sigDiaHabil(d), iso = _anFmtISO(n);
  el.value = iso;
  // Réplica al mismo muestreo (30-sisveg.js, listener de input).
  try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
  setS(`Fecha estimada de muestreo ${_habilDDMM(v0)} es ${_habilNota(d)}: se movió al siguiente día hábil, ${_HABIL_DIAS[n.getDay()]} ${_habilDDMM(iso)}.`, 'warn');
}

// Escribe CCAA Est en anRows y DOM para todas las filas de un tipo.
// Solo sobreescribe si no hay CCAA real (ccaa_real) — ese es dato confirmado.
function _setCCAAEst(tipo, fechaISO) {
  const rows = anRows[tipo] || [];
  rows.forEach((row, i) => {
    if (row.ccaa_real || row.compl) return; // no tocar si ya hay CCAA real ni el muestreo complementario (fechas propias)
    row.ccaa_est = fechaISO;
    const el = document.getElementById(`ae-ccaa-est-${tipo}-${i}`);
    if (el) el.value = fechaISO;
  });
}

// Calcula la CCAA Est de cada tipo según las reglas operacionales:
//   V  → FEM_V − 60 días (el material entra a condiciones ambientales 2 meses antes)
//   H  → FEM_V (el cambio a condiciones hongos ocurre al tomar la muestra de virus)
//   B  → FEM_H (o FEM_V si no hay H)
//   F  → FEM_B (o FEM_H si no hay B, o FEM_V si no hay H ni B)
//   E  → FEM_F (si hay F); si no hay F → FEM_B; si no hay B → vacío
//        (entomología comparte condiciones con el análisis anterior)
// Donde FEM_X = TDM real de X si existe, si no FEM estimada de X.
// Solo escribe los campos que estén vacíos de CCAA real.
function _calcularTodasCCAA() {
  const ORDEN = ['V','H','B','F','E','N'];
  const tp = ORDEN.filter(k => (anRows[k]||[]).length > 0);

  // Obtener la fecha efectiva (TDM real > FEM estimada) de cada tipo
  const getFecha = tipo => {
    const rows = anRows[tipo] || [];
    if (!rows.length) return null;
    const s = rows[0].tdm || rows[0].tdm_est || '';
    return s ? new Date(s + 'T12:00:00') : null;
  };

  const fV = getFecha('V');
  const fH = getFecha('H');
  const fB = getFecha('B');
  const fF = getFecha('F');

  // V: CCAA = FEM_V − 60 días, pero nunca antes de injertación + 45 días
  // (las plantas necesitan al menos 1–2 meses para establecerse tras el injerto,
  // incluso en hoja persistente / cítricos donde no hay pausa invernal)
  if (tp.includes('V') && fV) {
    let ccaaV = _anAddD(fV, -60);
    const finjStr = v('f3-finj');
    if (finjStr) {
      const minCCAA = _anAddD(new Date(finjStr + 'T12:00:00'), 45);
      if (ccaaV < minCCAA) ccaaV = minCCAA;
    }
    _setCCAAEst('V', _anFmtISO(ccaaV));
  }

  // H: CCAA = FEM_V (momento en que cambian condiciones al tomar muestra de virus)
  if (tp.includes('H') && fV) {
    _setCCAAEst('H', _anFmtISO(fV));
  }

  // B: CCAA = FEM_H (o FEM_V si no hay H).
  // Si no hay ningún análisis previo: CCAA = FEM_B − 52 días (punto medio 45–60)
  if (tp.includes('B')) {
    const base = fH || fV;
    if (base) {
      _setCCAAEst('B', _anFmtISO(base));
    } else if (fB) {
      _setCCAAEst('B', _anFmtISO(_anAddD(fB, -52)));
    }
  }

  // F: CCAA = FEM_B (o FH, o FV).
  // Si no hay predecesores: CCAA = FEM_F − 52 días
  if (tp.includes('F')) {
    const base = fB || fH || fV;
    if (base) {
      _setCCAAEst('F', _anFmtISO(base));
    } else if (fF) {
      _setCCAAEst('F', _anFmtISO(_anAddD(fF, -52)));
    }
  }

  // E: CCAA = FEM_F si hay F; si no, FEM_B; si no hay ninguno → vacío
  // Entomología no necesita CCAA propio si hubo fitoplasma (comparte condiciones)
  if (tp.includes('E')) {
    if (tp.includes('F') && fF) {
      // No se rellena — comparte condiciones con fitoplasma
    } else {
      const base = fB || fH || fV;
      if (base) _setCCAAEst('E', _anFmtISO(base));
    }
  }
}

function autoAjustarFemSiguientes(tipoEditado, tdmValor) {
  if (!tdmValor) return;

  const flevStr = v('f3-flev');
  const lev = flevStr ? new Date(flevStr + 'T12:00:00') : null;

  const ORDEN = ['V','H','B','F','E','N'];
  const tiposPresentes = ORDEN.filter(k => (anRows[k]||[]).length > 0);
  const idxEditado = tiposPresentes.indexOf(tipoEditado);
  if (idxEditado < 0) return;

  // Sincronizar el valor editado en anRows antes de calcular CCAA
  const rowsEditadas = anRows[tipoEditado] || [];
  rowsEditadas.forEach(row => { row.tdm = tdmValor; });

  // Tipos POSTERIORES al editado
  const tiposSiguientes = tiposPresentes.slice(idxEditado + 1);
  let modificados = 0;
  let baseDate = new Date(tdmValor + 'T12:00:00');

  tiposSiguientes.forEach(tipo => {
    const rows = anRows[tipo] || [];
    const tdmReal = rows.length ? (rows[0].tdm || '') : '';
    if (tdmReal) {
      baseDate = new Date(tdmReal + 'T12:00:00');
      return;
    }

    let nuevaFem;
    if (tipo === 'E') {
      if (!lev) return;
      nuevaFem = _anAddD(lev, -20);
    } else {
      const tieneHongo = tiposPresentes.includes('H');
      const intervalo = (tipo === 'B' && tieneHongo)  ? 15
                      : (tipo === 'B' && !tieneHongo) ? 30
                      : 30;
      nuevaFem = _anEvitarReceso(_anAddD(baseDate, intervalo));
      if (tipo === 'F' && lev) {
        const maxFito = _anAddD(lev, -45);
        if (nuevaFem > maxFito) nuevaFem = _anEvitarReceso(new Date(maxFito));
      }
    }
    nuevaFem = (tipo === 'F' && lev) ? _habilConTope(nuevaFem, _anAddD(lev, -45)) : _sigDiaHabil(nuevaFem);

    const fechaISO = _anFmtISO(nuevaFem);
    rows.forEach((row, i) => {
      row.tdm_est = fechaISO;
      const el = document.getElementById(`ae-tdm-est-${tipo}-${i}`);
      if (el) el.value = fechaISO;
    });
    baseDate = nuevaFem;
    modificados++;
  });

  // Recalcular todas las CCAA Est después de actualizar las FEM
  _calcularTodasCCAA();

  if (modificados > 0 || true) {
    _anRowsModified = true;
    const nombres = {V:'Virológico', H:'Hongos', B:'Bacterias', F:'Fitoplasma', E:'Entomología', N:'Nematológico'};
    setS(`FEM y CCAA ajustadas desde ${nombres[tipoEditado]||tipoEditado} (${modificados} análisis siguientes recalculados).`, 'ok');
  }
}

// ══════════════════════════════════════════════════════════════════
//  POSTERGAR MUESTREO
//  Reprograma la FEM de un análisis aún no muestreado (p.ej. brotación
//  insuficiente). Guarda la FEM original (solo la primera vez), el motivo,
//  el N° de postergaciones y la fecha en que se postergó. Corre en cascada
//  las FEM de los análisis siguientes (mismo desplazamiento, respetando
//  intervalo mínimo, receso invernal y tope de fitoplasma) y recalcula las
//  CCAA estimadas: la FEM/TDM de un análisis es la CCAA del siguiente.
// ══════════════════════════════════════════════════════════════════
const _POST_NOMBRES = {V:'Virológico', H:'Micológico', B:'Bacteriológico', F:'Fitoplasma', E:'Entomológico', N:'Nematológico'};
let _postCtx = null;
// Selección «k» (análisis regular) o «k|c» (complementario: variedades que quedaron sin muestrear).
function _postPendCompl(k) {
  return (anRows[k] || []).filter(r => r.compl && !(r.tdm || '') && (r.tdm_est || '') && !_complEsAnalizada(r.estado))
    .sort((a, b) => String(a.tdm_est).localeCompare(String(b.tdm_est)));
}
function _postSel(t) {
  const k = String(t).split('|')[0], c = /\|c$/.test(String(t));
  const rows = anRows[k] || [];
  const r = c ? (_postPendCompl(k)[0] || {}) : (rows.find(x => !x.compl) || rows[0] || {});
  return { k, c, r };
}
function _postNombre(t) { const x = _postSel(t); return _POST_NOMBRES[x.k] + (x.c ? ' · complementario' : ''); }

function _postHoyISO() { return _anFmtISO(new Date()); }
function _postDDMM(iso) { return iso ? String(iso).split('-').reverse().join('-') : ''; }

function abrirPostergarMuestreo() {
  const id = _sisvegIdRegistro();
  if (!id.res && !id.sol) { setS('Cargue un registro primero.', 'warn'); return; }
  ['V','H','B','F','E','N'].forEach(k => { try { syncAnFromDOM(k); } catch (e) {} });
  const ORDEN = ['V','H','B','F','E','N'];
  const pend = [];
  ORDEN.forEach(k => {
    const rows = anRows[k] || []; if (!rows.length) return;
    const rg = rows.find(x => !x.compl);
    if (rg && !(rg.tdm || '') && (rg.tdm_est || '') && !_complEsAnalizada(rg.estado)) pend.push(k);
    if (_postPendCompl(k).length) pend.push(k + '|c');
  });
  if (!pend.length) { setS('No hay análisis con fecha estimada de muestreo pendiente (sin TDM real).', 'warn'); return; }
  // Por defecto: el pendiente con FEM más próxima
  const def = pend.slice().sort((a, b) => String(_postSel(a).r.tdm_est).localeCompare(String(_postSel(b).r.tdm_est)))[0];
  const femDef = _postSel(def).r.tdm_est;
  const base = femDef > _postHoyISO() ? femDef : _postHoyISO();
  _postCtx = { id, pend, tipo: def, nueva: _anFmtISO(_sigDiaHabil(_anAddD(new Date(base + 'T12:00:00'), 15))), notaHabil: '',
               motivo: 'Brotación insuficiente', obs: '', bitacora: true };
  _postRender();
}

// Calcula, sin aplicar, las nuevas FEM de todos los tipos afectados.
function _postCalcular(tipo, nuevaISO) {
  if (_postSel(tipo).c) return _postCalcularCompl(tipo, nuevaISO);
  const ORDEN = ['V','H','B','F','E','N'];
  const tp = ORDEN.filter(k => (anRows[k]||[]).length > 0);
  const flevStr = v('f3-flev');
  const lev = flevStr ? new Date(flevStr + 'T12:00:00') : null;
  const out = {};
  const femAct = anRows[tipo][0].tdm_est;
  const delta = Math.round((new Date(nuevaISO + 'T12:00:00') - new Date(femAct + 'T12:00:00')) / 86400000);
  out[tipo] = { antes: femAct, despues: nuevaISO };
  let prev = new Date(nuevaISO + 'T12:00:00');
  tp.slice(tp.indexOf(tipo) + 1).forEach(k => {
    const r0 = anRows[k][0];
    if (r0.tdm) { prev = new Date(r0.tdm + 'T12:00:00'); return; }   // ya muestreado: dato real
    const actual = r0.tdm_est ? new Date(r0.tdm_est + 'T12:00:00') : null;
    let nueva;
    if (k === 'E') {
      // Entomológico va ligado al levantamiento; solo se mueve si queda antes del anterior
      nueva = actual || (lev ? _anAddD(lev, -20) : null);
      if (!nueva) return;
      if (nueva <= prev) nueva = _anAddD(prev, 15);
    } else {
      const min = (k === 'B' && tp.includes('H')) ? 15 : 30;
      nueva = actual ? _anAddD(actual, Math.max(delta, 0)) : _anAddD(prev, min);
      if (nueva < _anAddD(prev, min)) nueva = _anAddD(prev, min);
      nueva = _anEvitarReceso(nueva);
      if (k === 'F' && lev) { const maxF = _anAddD(lev, -45); if (nueva > maxF) nueva = maxF; }
    }
    nueva = (k === 'F' && lev) ? _habilConTope(nueva, _anAddD(lev, -45)) : _sigDiaHabil(nueva);
    const iso = _anFmtISO(nueva);
    if (iso !== (r0.tdm_est || '')) out[k] = { antes: r0.tdm_est || '', despues: iso };
    prev = nueva;
  });
  return out;
}

// Complementarios: mueve las filas pendientes de ese análisis y, en cascada, las
// complementarias pendientes de los análisis siguientes (intervalo mínimo y receso).
function _postCalcularCompl(tipo, nuevaISO) {
  const ORDEN = ['V','H','B','F','E','N'];
  const s0 = _postSel(tipo), out = {};
  const femAct = s0.r.tdm_est;
  const delta = Math.round((new Date(nuevaISO + 'T12:00:00') - new Date(femAct + 'T12:00:00')) / 86400000);
  out[tipo] = { antes: femAct, despues: nuevaISO };
  let prev = new Date(nuevaISO + 'T12:00:00');
  ORDEN.slice(ORDEN.indexOf(s0.k) + 1).forEach(k => {
    const pr = _postPendCompl(k); if (!pr.length) return;
    const actISO = pr[0].tdm_est, act = new Date(actISO + 'T12:00:00');
    const min = (k === 'B' && _postPendCompl('H').length) ? 15 : 30;
    let nueva = _anAddD(act, Math.max(delta, 0));
    if (nueva < _anAddD(prev, min)) nueva = _anAddD(prev, min);
    nueva = _sigDiaHabil(_anEvitarReceso(nueva));
    const iso = _anFmtISO(nueva);
    if (iso !== actISO) out[k + '|c'] = { antes: actISO, despues: iso };
    prev = nueva;
  });
  return out;
}

function _postRender() {
  const c = _postCtx; if (!c) return;
  let ov = document.getElementById('post-overlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'post-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
    document.body.appendChild(ov);
  }
  const r0 = _postSel(c.tipo).r;
  const idTxt = c.id.res ? `Res. N° ${_sxEsc(c.id.res)}${c.id.anio ? ' / ' + _sxEsc(c.id.anio) : ''}` : `Solicitud N° ${_sxEsc(c.id.sol)}`;
  const calc = (c.nueva && c.nueva > r0.tdm_est) ? _postCalcular(c.tipo, c.nueva) : null;
  const opts = c.pend.map(k => `<option value="${escA(k)}" ${k === c.tipo ? 'selected' : ''}>${_postNombre(k)} — FEM ${_postDDMM(_postSel(k).r.tdm_est)}${_postSel(k).c ? ' · ' + _sxEsc(_postSel(k).r.var_an || '') : ''}</option>`).join('');
  const motivos = ['Brotación insuficiente', 'Material no apto', 'Otro'].map(m => `<option ${m === c.motivo ? 'selected' : ''}>${m}</option>`).join('');
  const atajo = n => `<button class="btn btn-gh btn-sm" onclick="_postAtajo(${n})">+${n} días</button>`;
  const filas = calc ? Object.entries(calc).map(([k, x]) => `<tr${k === c.tipo ? ' style="font-weight:600"' : ''}>
      <td>${_postNombre(k)}</td><td style="text-align:center">${_postDDMM(x.antes) || '—'}</td>
      <td style="text-align:center;color:var(--nv)">${_postDDMM(x.despues)}</td></tr>`).join('') : '';
  ov.innerHTML = `<div class="win" role="dialog" aria-modal="true" style="max-width:620px">
    <div class="win-h">
      <div><div class="win-t">Postergar muestreo</div>
        <div class="win-s">${idTxt} · ${_sxEsc(c.id.imp)}</div></div>
      <button type="button" class="win-x" onclick="_postCerrar()" aria-label="Cerrar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button>
    </div>
    <div class="win-b" style="display:flex;flex-direction:column;gap:10px;font-size:12px">
      <label>Análisis<br><select onchange="_postCtx.tipo=this.value;_postRender()" style="width:100%">${opts}</select></label>
      ${r0.fem_orig ? `<div style="color:var(--warn)">Ya postergado ${r0.post_n || 1} vez/veces · FEM original ${_postDDMM(r0.fem_orig)}${r0.post_motivo ? ' · ' + _sxEsc(r0.post_motivo) : ''}</div>` : ''}
      <div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap">
        <label>Nueva fecha de muestreo<br><input type="date" value="${escA(c.nueva)}" min="${_anFmtISO(_anAddD(new Date(r0.tdm_est + 'T12:00:00'), 1))}" onchange="_postSetNueva(this.value)"></label>
        ${atajo(7)}${atajo(15)}${atajo(30)}
      </div>
      ${c.notaHabil ? `<div style="color:var(--warn)">${_sxEsc(c.notaHabil)}</div>` : ''}
      <label>Motivo<br><select onchange="_postCtx.motivo=this.value;_postRender()" style="width:100%">${motivos}</select></label>
      <label>Observación${c.motivo === 'Otro' ? ' (obligatoria)' : ''}<br><textarea rows="2" style="width:100%" oninput="_postCtx.obs=this.value">${_sxEsc(c.obs)}</textarea></label>
      <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" ${c.bitacora ? 'checked' : ''} onchange="_postCtx.bitacora=this.checked"> Registrar también en la Bitácora</label>
      ${calc ? `<table class="tbl" style="width:100%"><thead><tr><th>Análisis</th><th style="text-align:center">FEM actual</th><th style="text-align:center">Nueva FEM</th></tr></thead><tbody>${filas}</tbody></table>
        <div style="color:var(--g600)">Las CCAA estimadas se recalculan con las nuevas fechas. Los análisis ya muestreados no se modifican. Las fechas que caen en fin de semana o feriado pasan al siguiente día hábil.</div>`
        : `<div style="color:var(--err)">La nueva fecha debe ser posterior a la FEM actual (${_postDDMM(r0.tdm_est)}).</div>`}
    </div>
    <div class="win-f">
      <button class="btn btn-gh btn-sm" onclick="_postCerrar()">Cancelar</button>
      <button class="btn btn-nv btn-sm" ${calc ? '' : 'disabled'} onclick="aplicarPostergacionMuestreo()">Postergar y guardar</button>
    </div>
  </div>`;
}
function _postAtajo(n) {
  const c = _postCtx; if (!c) return;
  const fem = _postSel(c.tipo).r.tdm_est;
  const base = fem > _postHoyISO() ? fem : _postHoyISO();
  _postSetNueva(_anFmtISO(_anAddD(new Date(base + 'T12:00:00'), n)));
}
// Nueva fecha de postergación: si cae en día no hábil, pasa al siguiente día hábil.
function _postSetNueva(iso) {
  const c = _postCtx; if (!c) return;
  c.notaHabil = '';
  if (iso) {
    const d = new Date(iso + 'T12:00:00');
    if (!isNaN(d) && !_esDiaHabil(d)) {
      const n = _sigDiaHabil(d), nIso = _anFmtISO(n);
      c.notaHabil = `${_postDDMM(iso)} es ${_habilNota(d)}: se movió al siguiente día hábil, ${_HABIL_DIAS[n.getDay()]} ${_postDDMM(nIso)}.`;
      iso = nIso;
    }
  }
  c.nueva = iso;
  _postRender();
}
function _postCerrar() { const ov = document.getElementById('post-overlay'); if (ov) ov.remove(); _postCtx = null; }

async function aplicarPostergacionMuestreo() {
  const c = _postCtx; if (!c) return;
  if (c.motivo === 'Otro' && !c.obs.trim()) { setS('Indique la observación del motivo.', 'warn'); return; }
  const calc = _postCalcular(c.tipo, c.nueva);
  const hoy = _postHoyISO();
  const motivoTxt = c.motivo + (c.obs.trim() ? ': ' + c.obs.trim() : '');
  Object.entries(calc).forEach(([kk, x]) => {
    const sel = _postSel(kk), k = sel.k;
    const mot = kk === c.tipo ? motivoTxt : `Arrastre por postergación ${_postNombre(c.tipo)} (${c.motivo})`;
    (anRows[k] || []).forEach((row, i) => {
      if (row.tdm) return;
      if (sel.c ? (!row.compl || _complEsAnalizada(row.estado)) : row.compl) return;
      if (!row.fem_orig) row.fem_orig = row.tdm_est || x.antes;
      row.tdm_est = x.despues;
      row.post_motivo = mot;
      row.post_n = String((parseInt(row.post_n, 10) || 0) + 1);
      row.post_fecha = hoy;
      const el = document.getElementById(`ae-tdm-est-${k}-${i}`);
      if (el) el.value = x.despues;
    });
  });
  _calcularTodasCCAA();
  _anRowsModified = true;
  markDirty(4);
  try { renderAnalisisTabs(); } catch (e) { console.warn('renderAnalisisTabs', e); }

  const resumen = Object.entries(calc).map(([k, x]) => `${_postNombre(k)} ${_postDDMM(x.antes)} → ${_postDDMM(x.despues)}`).join('; ');
  const desc = `Muestreo ${_postNombre(c.tipo)} postergado. Motivo: ${motivoTxt}. ${resumen}.`;
  const id = c.id, conBit = c.bitacora;
  _postCerrar();
  try {
    await ensureToken();
    const reg = _bitacoraRegistroActivo() || {};
    if (conBit) {
      await _asegurarTabBitacora();
      const usuario = await _obtenerUsuarioActual();
      const d = new Date();
      const fila = [Date.now(), reg.sol || id.sol || '', reg.res || id.res || '', reg.importador || id.imp || '', reg.cubiculo || '',
        hoy, String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'),
        'Muestreo', desc, '', '', 'postergación muestreo', _nowStrSAG(), usuario || ''];
      await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_BITACORA}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
        {method:'POST', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'}, body:JSON.stringify({values:[fila]})});
      try { cargarBitacora(true); } catch (e) {}
    }
    await registrarEventoHistorial(id.sol, id.res, id.imp,
      `Muestreo reprogramado: ${_postNombre(c.tipo)} al ${_postDDMM(c.nueva)} (${c.motivo})`, 'SAG interno');
  } catch (e) { console.error('Postergar muestreo (bitácora/historial):', e); }
  setS(`Muestreo postergado — ${resumen}. Guardando...`, 'ok');
  await guardarTodo();
}

// ═══════════════════════════════════════════════════════════════════════════
// MUESTREO COMPLEMENTARIO — variedades que quedaron sin muestrear en uno o más
// tipos de análisis (p. ej. Res. 587/2025: virus y bacterias de 4 variedades).
// Cada una queda como análisis propio en Detalle (mismas especie y patógeno,
// columna 'Variedades Análisis' con las variedades que cubre y 'Muestreo
// Complementario' con el motivo, solo interno). Tiene sus propias fechas de
// CCAA y TDM, su propio SPS/CORE y se mantiene activa aunque la cuarentena se
// libere o entregue en forma parcial.
// ═══════════════════════════════════════════════════════════════════════════
const _COMPL_ORDEN = ['V','H','B','F','N'];
const _COMPL_NOMBRES = {V:'Virológico', H:'Micológico', B:'Bacteriológico', F:'Fitoplasma', E:'Entomológico', N:'Nematológico'};
let _complCtx = null;

function _complEsAnalizada(estado) {
  const e = String(estado||'').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  return e === 'analizada' || e === 'sin sintomas';
}
// Fila de Detalle (gsData) con análisis complementario aún no analizado.
function _complFilaPendiente(r) {
  return !!String((r && r['Muestreo Complementario']) || '').trim() &&
    !!(String(r['Análisis']||'').trim() || String(r['Patógenos']||'').trim()) &&
    !_complEsAnalizada(r['Estado Análisis']);
}
// Muestra efectivamente tomada. En las filas complementarias solo cuenta la
// fecha real (la casilla 'Muestreada?' se copia del registro y no las representa).
function _alMuestreada(row) {
  if (String(row['Muestreo Complementario']||'').trim())
    return (String(row['Fecha muestreo/Indexaje']||'').trim() || String(row['Fecha de envío']||'').trim()) ? 'si' : '';
  return String(row['Muestreada?'] || '').toLowerCase();
}
// "Virológico (Lapins, Regina); Bacteriológico (Lapins, Regina)" desde filas de Detalle.
function _complResumenFilas(filas) {
  const m = {};
  filas.forEach(r => {
    const t = String(r['Análisis']||'').trim() || 'Análisis';
    m[t] = m[t] || new Set();
    String(r['Variedades Análisis']||'').split(',').map(x => x.trim()).filter(Boolean).forEach(x => m[t].add(x));
  });
  return Object.keys(m).map(t => t + (m[t].size ? ' (' + [...m[t]].join(', ') + ')' : '')).join('; ');
}
// Filas complementarias pendientes del registro abierto (anRows).
function _complPendientes() {
  const out = [];
  Object.keys(anRows||{}).forEach(k => (anRows[k]||[]).forEach((r, i) => {
    if (r.compl && !_complEsAnalizada(r.estado)) out.push({k, i, r});
  }));
  return out;
}
function _complResumenTexto(lista) {
  const m = {};
  lista.forEach(({k, r}) => {
    m[k] = m[k] || new Set();
    String(r.var_an||'').split(',').map(x => x.trim()).filter(Boolean).forEach(x => m[k].add(x));
  });
  return Object.keys(m).map(k => (_COMPL_NOMBRES[k] || k) + ': ' + ([...m[k]].join(', ') || 'variedades sin detalle')).join('\n');
}
// ¿La variedad (de Etapa I) pertenece a la especie de la fila de análisis?
// Considera filas por género ("Prunus spp.") y por progenitor de híbridos.
function _complMatch(espFila, espVar) {
  const k = _sxNormEsp(cleanEspecie(espFila||'')), ek = _sxNormEsp(cleanEspecie(espVar||''));
  if (!k || !ek) return false;
  if (ek === k) return true;
  if (ek.split(/\s+x\s+/).map(x => x.trim()).includes(k)) return true;
  if (/\bspp?\.?$/.test(k)) return ek.split(' ')[0] === k.split(' ')[0];
  return false;
}
// Chip compacto de variedades: muestra solo la cantidad y despliega el listado
// al pasar el cursor o al hacer clic (queda fijo hasta hacer clic fuera; así
// funciona también en pantallas táctiles). El recuadro es único y flotante
// (position:fixed) para no quedar recortado por tablas con desplazamiento.
function _vchipHtml(vars, compl) {
  const lista = String(vars||'').split(',').map(x => x.trim()).filter(Boolean);
  const n = lista.length;
  const txt = compl ? ('Complementario' + (n ? ' · ' + n + ' var.' : '')) : (n + ' var.');
  const col = compl ? 'background:var(--warn-bg);color:#7a5200;border-color:#f0c36a' : 'background:var(--g50,#f3f5f8);color:var(--g600);border-color:var(--g200,#dde3ea)';
  return `<span class="vchip" tabindex="0" role="button" data-v="${_sxEsc(lista.join(', '))}" data-c="${compl ? 1 : 0}"
    onmouseenter="_vchipShow(this)" onmouseleave="_vchipHide(this)" onfocus="_vchipShow(this)" onblur="_vchipHide(this)"
    onclick="_vchipClick(this,event)"
    style="display:inline-flex;align-items:center;gap:3px;font-size:11.5px;font-style:normal;line-height:1.5;padding:0 7px;border:1px solid;border-radius:10px;cursor:pointer;white-space:nowrap;${col}">${txt}</span>`;
}
let _vchipFijo = null;
function _vchipPop() {
  let p = document.getElementById('vchip-pop');
  if (!p) {
    p = document.createElement('div');
    p.id = 'vchip-pop';
    p.style.cssText = 'position:fixed;z-index:10000;display:none;max-width:300px;background:#fff;border:1px solid var(--g200,#dde3ea);border-radius:6px;box-shadow:0 6px 18px rgba(10,22,40,.18);padding:8px 10px;font-size:12.5px;line-height:1.45;color:var(--inkv,#0a1628);white-space:normal';
    document.body.appendChild(p);
    document.addEventListener('click', e => { if (_vchipFijo && !e.target.closest('.vchip')) { _vchipFijo = null; p.style.display = 'none'; } });
    window.addEventListener('scroll', () => { if (!_vchipFijo) p.style.display = 'none'; else _vchipUbicar(_vchipFijo); }, true);
  }
  return p;
}
function _vchipUbicar(el) {
  const p = _vchipPop(), r = el.getBoundingClientRect();
  p.style.display = 'block';
  const w = p.offsetWidth, h = p.offsetHeight;
  let x = r.left, y = r.bottom + 4;
  if (x + w > window.innerWidth - 8) x = Math.max(8, window.innerWidth - w - 8);
  if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 4);
  p.style.left = x + 'px'; p.style.top = y + 'px';
}
function _vchipShow(el) {
  if (_vchipFijo && _vchipFijo !== el) return;
  const p = _vchipPop();
  const lista = String(el.dataset.v||'').split(',').map(x => x.trim()).filter(Boolean);
  const tit = el.dataset.c === '1' ? 'Variedades pendientes de análisis' : 'Variedades muestreadas';
  p.innerHTML = `<div style="font-weight:600;margin-bottom:3px">${tit}</div>` +
    (lista.length ? lista.map(x => _sxEsc(x)).join('<br>') : '<span style="color:var(--g500)">Sin detalle de variedades</span>');
  _vchipUbicar(el);
}
function _vchipHide(el) {
  if (_vchipFijo === el) return;
  const p = document.getElementById('vchip-pop'); if (p && !_vchipFijo) p.style.display = 'none';
}
function _vchipClick(el, e) {
  e.stopPropagation();
  if (_vchipFijo === el) { _vchipFijo = null; _vchipPop().style.display = 'none'; return; }
  _vchipFijo = null; _vchipShow(el); _vchipFijo = el;
}
function _complFechaDDMM(iso) { return (typeof _postDDMM === 'function') ? _postDDMM(iso) : (iso || ''); }

// Franja de aviso en Etapa IV
function _complBanner() {
  const box = document.getElementById('compl-banner'); if (!box) return;
  const p = _complPendientes();
  if (!p.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
  const tipos = [...new Set(p.map(x => x.k))];
  const vars = new Set();
  p.forEach(x => String(x.r.var_an||'').split(',').map(s => s.trim()).filter(Boolean).forEach(v => vars.add(v)));
  const minF = c => p.map(x => x.r[c]).filter(Boolean).sort()[0] || '';
  const tdm = minF('tdm_est'), ccaa = minF('ccaa_est');
  const idxDe = k => (Object.entries(AN_TYPES).find(([, t]) => t.key === k) || [])[0];
  const i0 = idxDe(tipos[0]);
  box.innerHTML = `<div style="display:flex;gap:10px;align-items:flex-start;background:var(--warn-bg);border:1px solid #f0a500;border-radius:6px;padding:10px 14px;font-size:13px;color:#7a5200">
    <span style="font-size:18px;line-height:1"><svg class="ic" aria-hidden="true"><use href="#i-alert"/></svg></span>
    <div style="flex:1"><strong>${vars.size} variedad(es) pendiente(s) de análisis</strong> · ${tipos.map(k => _COMPL_NOMBRES[k] || k).join(', ')}<br>
      <span style="font-size:12.5px">${esc([...vars].join(', '))}${ccaa ? ' · cambio de condiciones ' + _complFechaDDMM(ccaa) : ''}${tdm ? ' · muestreo estimado ' + _complFechaDDMM(tdm) : ' · sin fecha de muestreo'}</span></div>
    ${i0 !== undefined ? `<button class="btn btn-gh btn-sm" onclick="showTab(4,${i0})">Ver pendientes</button>` : ''}
  </div>`;
  box.style.display = 'block';
}

function abrirComplementario() {
  const id = _sisvegIdRegistro();
  if (!id.res && !id.sol) { setS('Cargue un registro primero.', 'warn'); return; }
  try { _cargarDetecciones(id); } catch (e) {}
  Object.values(AN_TYPES).forEach(({key}) => { try { if (key) syncAnFromDOM(key); } catch (e) {} });
  const tipos = _COMPL_ORDEN.filter(k => (anRows[k]||[]).some(r => !r.compl && (r.patogeno || r.especie)));
  if (!tipos.length) { setS('No hay análisis cargados en Etapa IV (virológico, micológico, bacteriológico, fitoplasma o nematológico).', 'warn'); return; }
  const vistos = new Set(), vars = [];
  (typeof getEspecies === 'function' ? getEspecies() : []).forEach(e => {
    const va = String(e.variedad||'').trim(), es = cleanEspecie(e.especie||'');
    if (!va || !es) return;
    const kk = _sxNormEsp(es) + '|' + va.toLowerCase();
    if (vistos.has(kk)) return; vistos.add(kk);
    vars.push({especie: es, variedad: va});
  });
  if (!vars.length) { setS('El registro no tiene variedades en Etapa I.', 'warn'); return; }
  _complCtx = { id, tipos, vars, selT: new Set(), selV: new Set(), fechas: {},
                motivo: 'Sin brotación suficiente al momento del muestreo' };
  // Postergación preparada desde «No muestreable» (mismo registro).
  const pp = window._complPre;
  if (pp && (pp.res ? String(pp.res) === String(id.res || '') : (!id.res && String(pp.sol) === String(id.sol || '')))) {
    (pp.tipos || []).forEach(k => { if (tipos.indexOf(k) >= 0) _complCtx.selT.add(k); });
    (pp.vars || []).forEach(pv => { const j = vars.findIndex(v => _mKey(v.especie, v.variedad) === _mKey(pv.especie, pv.variedad)); if (j >= 0) _complCtx.selV.add(j); });
    if (pp.motivo) _complCtx.motivo = pp.motivo;
    window._complPre = null;
  }
  _complRender();
}

// Fechas por tipo: las del primer tipo marcado (orden V→H→B→F→N) las ingresa el
// usuario; las siguientes se calculan en cascada con las reglas de la estación
// (mismas que «Sugerir fechas» / «Postergar muestreo») salvo que se editen a mano.
//   TDM siguiente = TDM anterior + 30 días (bacterias tras hongos: + 15), fuera de
//   receso; fitoplasma no después de levantamiento − 45 días.
//   CCAA siguiente = TDM del tipo anterior (el cambio ocurre al tomar esa muestra).
function _complFechasCalc() {
  const c = _complCtx; if (!c) return [];
  const orden = _COMPL_ORDEN.filter(k => c.selT.has(k));
  const flevStr = v('f3-flev');
  const lev = flevStr ? new Date(flevStr + 'T12:00:00') : null;
  let prevK = null, prevTdm = '';
  // Si ya hay un complementario pendiente de un tipo anterior (p. ej. virus
  // registrado antes y ahora se agrega bacterias), la cascada parte de él.
  if (orden.length) {
    const antes = _COMPL_ORDEN.slice(0, _COMPL_ORDEN.indexOf(orden[0])).reverse();
    for (const k0 of antes) {
      const t0 = (anRows[k0]||[]).filter(r => r.compl && !_complEsAnalizada(r.estado) && r.tdm_est).map(r => r.tdm_est).sort()[0];
      if (t0) { prevK = k0; prevTdm = t0; break; }
    }
  }
  const sembrado = !!prevTdm;
  return orden.map((k, i) => {
    const f = c.fechas[k] = c.fechas[k] || {ccaa: '', tdm: '', mC: false, mT: false};
    if (i > 0 || sembrado) {
      if (!f.mT) {
        if (prevTdm) {
          let d = _anAddD(new Date(prevTdm + 'T12:00:00'), (k === 'B' && prevK === 'H') ? 15 : 30);
          d = _anEvitarReceso(d);
          if (k === 'F' && lev) { const maxF = _anAddD(lev, -45); if (d > maxF) d = maxF; }
          d = (k === 'F' && lev) ? _habilConTope(d, _anAddD(lev, -45)) : _sigDiaHabil(d);
          f.tdm = _anFmtISO(d);
        } else f.tdm = '';
      }
      if (!f.mC) f.ccaa = prevTdm || '';
    }
    prevK = k; prevTdm = f.tdm || '';
    return {k, f, auto: i > 0 || sembrado};
  });
}
function _complFecha(k, campo, val) {
  const c = _complCtx; if (!c) return;
  const f = c.fechas[k] = c.fechas[k] || {ccaa: '', tdm: '', mC: false, mT: false};
  c.notaHabil = '';
  if (campo === 'tdm' && val) {
    const d = new Date(val + 'T12:00:00');
    if (!isNaN(d) && !_esDiaHabil(d)) {
      const n = _sigDiaHabil(d), nIso = _anFmtISO(n);
      c.notaHabil = `${_COMPL_NOMBRES[k] || k}: ${_habilDDMM(val)} es ${_habilNota(d)}; se movió al siguiente día hábil, ${_HABIL_DIAS[n.getDay()]} ${_habilDDMM(nIso)}.`;
      val = nIso;
    }
  }
  f[campo] = val;
  if (campo === 'ccaa') f.mC = true; else f.mT = true;
  _complRender();
}
function _complRecalcular(k) {
  const c = _complCtx; if (!c || !c.fechas[k]) return;
  c.fechas[k].mC = false; c.fechas[k].mT = false;
  _complRender();
}

// Calcula, sin aplicar, las filas complementarias a crear (una por especie+patógeno).
function _complCalcular() {
  const c = _complCtx, out = [], omitidas = [];
  if (!c) return {out, omitidas};
  c.selT.forEach(k => {
    const vistos = new Set();
    (anRows[k]||[]).forEach(r => {
      if (r.compl || !(r.patogeno || r.especie)) return;
      // Variedades ya registradas como pendientes para esta especie y patógeno
      // (p. ej. al volver a usar la acción): no se duplican.
      const yaPend = new Set();
      (anRows[k]||[]).forEach(x => {
        if (!x.compl || _sxNormEsp(x.especie) !== _sxNormEsp(r.especie) || _sxNormPat(x.patogeno) !== _sxNormPat(r.patogeno)) return;
        String(x.var_an||'').split(',').map(t => t.trim().toLowerCase()).filter(Boolean).forEach(t => yaPend.add(t));
      });
      const pend = c.vars.filter((v, j) => c.selV.has(j) && _complMatch(r.especie, v.especie) && !yaPend.has(v.variedad.toLowerCase()));
      if (!pend.length) return;
      const kk = _sxNormEsp(r.especie) + '|' + _sxNormPat(r.patogeno);
      if (vistos.has(kk)) return; vistos.add(kk);
      const todas = c.vars.filter(v => _complMatch(r.especie, v.especie)).map(v => v.variedad);
      const resto = todas.filter(x => !pend.some(p => p.variedad === x));
      // Todas las variedades de la especie quedaron pendientes y ese análisis
      // aún no se muestreó ni analizó: la misma fila pasa a ser el análisis
      // pendiente (con sus fechas), en vez de crear otra.
      const enLugar = !resto.length && !r.tdm && !r.envio && !_complEsAnalizada(r.estado);
      out.push({k, base: r, pend, resto, enLugar});
    });
  });
  return {out, omitidas};
}

function _complToggle(tipo, val, on) {
  const c = _complCtx; if (!c) return;
  const set = tipo === 'T' ? c.selT : c.selV;
  if (on) set.add(val); else set.delete(val);
  _complRender();
}

function _complRender() {
  const c = _complCtx; if (!c) return;
  let ov = document.getElementById('compl-overlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'compl-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
    document.body.appendChild(ov);
  }
  const idTxt = c.id.res ? `Res. N° ${_sxEsc(c.id.res)}${c.id.anio ? ' / ' + _sxEsc(c.id.anio) : ''}` : `Solicitud N° ${_sxEsc(c.id.sol)}`;
  const {out, omitidas} = _complCalcular();
  const nVar = c.selV.size, nFil = out.length;
  const chkT = c.tipos.map(k => `<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" ${c.selT.has(k) ? 'checked' : ''} onchange="_complToggle('T',${jsq(k)},this.checked)"> ${_COMPL_NOMBRES[k]}</label>`).join('');
  const _ordV = c.vars.map((v, j) => j).sort((a, b) => {
    const da = (typeof _detVar === 'function' && _detVar(c.vars[a].especie, c.vars[a].variedad)) ? 1 : 0;
    const db = (typeof _detVar === 'function' && _detVar(c.vars[b].especie, c.vars[b].variedad)) ? 1 : 0;
    return da - db;
  });
  const chkV = _ordV.map(j => {
    const v = c.vars[j];
    const det = (typeof _detVar === 'function') ? _detVar(v.especie, v.variedad) : null;
    if (det) c.selV.delete(j);
    return `<label title="${det ? 'Detección (resultado positivo): regístrela como No muestreable en «Muestras tomadas», no como complementario' : ''}" style="display:flex;gap:6px;align-items:center${det ? ';color:#b91c1c' : ''}"><input type="checkbox" ${c.selV.has(j) ? 'checked' : ''} ${det ? 'disabled' : ''} onchange="_complToggle('V',${j},this.checked)"> <i>${_sxEsc(v.especie)}</i> ${_sxEsc(v.variedad)}${det ? ` <span style="font-weight:600;font-size:11px;white-space:nowrap">● ${_sxEsc(_detAbbr(det[0]))}+ detección · No muestreable</span>` : ''}</label>`;
  }).join('');
  const resumen = nFil
    ? `Quedarán <strong>${nFil}</strong> análisis pendiente(s) para ${nVar} variedad(es), uno por especie y patógeno, por tipo: ${[...new Set(out.map(x => _COMPL_NOMBRES[x.k]))].join(', ')}. Los análisis ya muestreados quedan con las variedades que sí se muestrearon.`
    : (c.selT.size && nVar ? 'Las variedades marcadas no corresponden a las especies de los análisis elegidos.' : 'Marque los análisis y las variedades que quedaron sin muestrear.');
  const fechas = _complFechasCalc();
  const tiposConFilas = new Set(out.map(x => x.k));
  const ok = nFil > 0 && fechas.every(x => !tiposConFilas.has(x.k) || !!x.f.tdm);
  const filasFechas = fechas.map(({k, f, auto}) => `<tr>
      <td style="padding:4px 6px">${_COMPL_NOMBRES[k]}${auto ? '' : ' <span style="font-size:11.5px;color:var(--g500)">(ingrese)</span>'}</td>
      <td style="padding:4px 6px"><input type="date" value="${escA(f.ccaa || '')}" onchange="_complFecha(${jsq(k)},'ccaa',this.value)" style="width:100%${auto && !f.mC ? ';color:var(--g600)' : ''}"></td>
      <td style="padding:4px 6px"><input type="date" value="${escA(f.tdm || '')}" onchange="_complFecha(${jsq(k)},'tdm',this.value)" style="width:100%${auto && !f.mT ? ';color:var(--g600)' : ''}"></td>
      <td style="padding:4px 6px;text-align:center">${auto && (f.mC || f.mT) ? `<button class="btn btn-gh btn-sm" title="Volver al cálculo automático" onclick="_complRecalcular(${jsq(k)})">↺</button>` : ''}</td>
    </tr>`).join('');
  ov.innerHTML = `<div class="win" role="dialog" aria-modal="true" style="max-width:640px">
    <div class="win-h">
      <div><div class="win-t">Variedades sin muestrear</div>
        <div class="win-s">${idTxt} · ${_sxEsc(c.id.imp)}</div></div>
      <button type="button" class="win-x" onclick="_complCerrar()" aria-label="Cerrar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button>
    </div>
    <div class="win-b" style="display:flex;flex-direction:column;gap:12px;font-size:13px">
      <div><div class="lbl">Análisis afectados</div><div style="display:flex;gap:16px;flex-wrap:wrap">${chkT}</div></div>
      <div><div class="lbl">Variedades que quedaron sin muestrear (Etapa I)</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:4px 14px">${chkV}</div></div>
      ${fechas.length ? `<div><div class="lbl">Fechas estimadas por análisis</div>
        <table class="tbl" style="width:100%"><thead><tr><th>Análisis</th><th style="text-align:center">Cambio de condiciones (CCAA)</th><th style="text-align:center">Muestreo (TDM) *</th><th style="width:36px"></th></tr></thead>
        <tbody>${filasFechas}</tbody></table>
        <div style="color:var(--g600);margin-top:4px">Ingrese las fechas del primer análisis; los siguientes se calculan con las reglas de la estación (CCAA = muestreo del anterior; muestreo + 30 días, bacterias tras hongos + 15, fuera de receso, en día hábil). Puede ajustarlas.</div>${c.notaHabil ? `<div style="color:var(--warn);margin-top:4px">${_sxEsc(c.notaHabil)}</div>` : ''}</div>` : ''}
      <label>Motivo (uso interno, no se muestra al importador)<br><input type="text" value="${_sxEsc(c.motivo)}" oninput="_complCtx.motivo=this.value" style="width:100%"></label>
      <div style="color:var(--g600)">${resumen}</div>
      <div style="color:var(--g600)">Cada análisis complementario lleva su propio SPS y CORE (Etapa V).</div>
    </div>
    <div class="win-f">
      <button class="btn btn-gh btn-sm" onclick="_complCerrar()">Cancelar</button>
      <button class="btn btn-nv btn-sm" ${ok ? '' : 'disabled'} title="${ok ? '' : 'Marque análisis y variedades, e indique la fecha estimada de muestreo'}" onclick="aplicarComplementario()">Registrar y guardar</button>
    </div>
  </div>`;
}
function _complCerrar() { const ov = document.getElementById('compl-overlay'); if (ov) ov.remove(); _complCtx = null; }

async function aplicarComplementario() {
  const c = _complCtx; if (!c) return;
  const {out} = _complCalcular();
  if (!out.length) { setS('Marque los análisis y las variedades que quedaron sin muestrear.', 'warn'); return; }
  const fechas = {};
  _complFechasCalc().forEach(({k, f}) => { fechas[k] = f; });
  if (out.some(x => !(fechas[x.k] && fechas[x.k].tdm))) { setS('Indique la fecha estimada de muestreo de cada análisis.', 'warn'); return; }
  const motivo = String(c.motivo||'').trim() || 'Muestreo complementario';
  out.forEach(({k, base, pend, resto, enLugar}) => {
    if (enLugar) {
      base.compl = motivo;
      base.var_an = pend.map(v => v.variedad).join(', ');
      base.tdm_est = fechas[k].tdm;
      if (fechas[k].ccaa && !base.ccaa_real) base.ccaa_est = fechas[k].ccaa;
      if (!base.estado) base.estado = 'No Analizada';
      base.n_muestras = String(pend.length);
      return;
    }
    if (!base.var_an && resto.length) base.var_an = resto.join(', ');
    anRows[k].push({
      especie: base.especie, patogeno: base.patogeno, tipo_an: base.tipo_an || '', tecnica: base.tecnica || '',
      via: base.via || '', esRaiz: !!base.esRaiz, esExtra: !!base.esExtra,
      estado: 'No Analizada', resultado: '', folio: '', corr_desde: '', corr_hasta: '', n_muestras: String(pend.length),
      ccaa_est: fechas[k].ccaa || '', ccaa_real: '', tdm_est: fechas[k].tdm, tdm: '', envio: '', fecha_inf: '', obs: '',
      sps: '', core: '', aviso: '', var_an: pend.map(v => v.variedad).join(', '), compl: motivo
    });
  });
  _anRowsModified = true;
  markDirty(4);
  try { renderAnalisisTabs(); } catch (e) { console.warn('renderAnalisisTabs', e); }
  const tiposTxt = [...c.selT].map(k => _COMPL_NOMBRES[k] || k).join(', ');
  const varsTxt = [...new Set(out.flatMap(x => x.pend.map(v => v.variedad)))].join(', ');
  const id = c.id;
  _complCerrar();
  try {
    await ensureToken();
    await registrarEventoHistorial(id.sol, id.res, id.imp,
      `Muestreo complementario registrado: ${tiposTxt} — ${varsTxt} (` +
      Object.keys(fechas).filter(k => out.some(x => x.k === k)).map(k => `${_COMPL_NOMBRES[k]}: CCAA ${_complFechaDDMM(fechas[k].ccaa) || '—'}, TDM ${_complFechaDDMM(fechas[k].tdm)}`).join('; ') + ')', 'SAG interno');
  } catch (e) { console.error('Muestreo complementario (historial):', e); }
  setS(`Muestreo complementario registrado: ${tiposTxt} — ${varsTxt}. Guardando...`, 'ok');
  await guardarTodo();
}

// Etapa VI: al marcar Terminada o Liberada con complementarios pendientes,
// advierte y deja registradas las variedades pendientes (entrega parcial).
function _complAvisoLiberacion(sel) {
  if (!sel || String(sel.value||'').toUpperCase() !== 'SI') return;
  Object.values(AN_TYPES).forEach(({key}) => { try { if (key) syncAnFromDOM(key); } catch (e) {} });
  const p = _complPendientes(); if (!p.length) return;
  const txt = _complResumenTexto(p);
  if (!confirm('Quedan análisis complementarios pendientes:\n\n' + txt +
      '\n\n¿Continuar con una liberación/entrega parcial?\nLas variedades pendientes se registrarán en «Entrega Parcial — Variedades Pendientes».')) {
    sel.value = ''; try { cacheField(sel.id); } catch (e) {}
    return;
  }
  const ta = document.getElementById('f6-var-pend');
  if (ta && ta.value.indexOf('Análisis complementario pendiente') < 0) {
    const linea = 'Análisis complementario pendiente — ' + txt.replace(/\n/g, '; ');
    ta.value = ta.value.trim() ? ta.value.trim() + '\n' + linea : linea;
    try { cacheField('f6-var-pend'); } catch (e) {}
  }
}

function sugerirFechasMuestreo() {
  const finjStr = v('f3-finj');
  const flevStr = v('f3-flev');
  if (!finjStr) { alert('Ingrese primero la Fecha de Injertación (Etapa III).'); return; }

  const inj = new Date(finjStr + 'T12:00:00');
  const lev = flevStr ? new Date(flevStr + 'T12:00:00')
                      : new Date(inj.getTime() + 365*24*60*60*1000);

  const especies = (typeof getEspecies === 'function' ? getEspecies() : [])
                    .map(e => (e.especie||'').toLowerCase());
  const esCitrico = especies.some(e => /citrus|fortunella|poncirus|citric/i.test(e));

  const ORDEN = ['V','H','B','F','E','N'];
  const tiposPresentes = ORDEN.filter(k => (anRows[k]||[]).length > 0);
  if (!tiposPresentes.length) {
    alert('No hay análisis cargados. Use "Auto-cargar plagas" primero.'); return;
  }

  const tieneV    = tiposPresentes.includes('V');
  const tieneH    = tiposPresentes.includes('H');
  const tieneFito = tiposPresentes.includes('F');
  const tieneEnto = tiposPresentes.includes('E');

  // ── Helpers ──────────────────────────────────────────────────────
  const addD = _anAddD;
  const fmtISO = _anFmtISO;
  const enReceso = _anEnReceso;
  const evitarReceso = d => {
    if (esCitrico || !enReceso(d)) return d;
    const r = new Date(d); r.setMonth(8); r.setDate(15); return r;
  };

  // Mínimos de condiciones ambientales por tipo (días desde CCAA hasta FEM)
  const MIN_COND = { V:60, H:30, B: tieneH ? 15 : 30, F:30, N:30, E:15 };

  // ── Anclas fijas ─────────────────────────────────────────────────
  const anclaE = addD(lev, -20);

  // Punto de partida de la cadena
  let baseInicio;
  if (tieneV) {
    if (esCitrico) {
      baseInicio = addD(inj, 60);
    } else {
      const mesInj = inj.getMonth();
      let oct = new Date(inj.getFullYear(), 9, 15, 12, 0, 0);
      if (oct < addD(inj, 60)) oct = new Date(inj.getFullYear()+1, 9, 15, 12, 0, 0);
      baseInicio = oct;
    }
  } else {
    // Sin V: inj+60 respetando receso
    baseInicio = evitarReceso(addD(inj, 60));
  }

  // ── Cadena mínima desde baseInicio ───────────────────────────────
  const intermedios = ['H','B','F','N'].filter(k => tiposPresentes.includes(k));
  const secuencia = tieneV ? [['V', new Date(baseInicio)]] : [];
  let base = new Date(baseInicio);
  intermedios.forEach(tipo => {
    const f = evitarReceso(addD(base, MIN_COND[tipo]));
    secuencia.push([tipo, f]);
    base = f;
  });

  // ── Distribuir sobrante en todos los gaps ────────────────────────
  // Sobrante = espacio entre el último análisis mínimo y E (menos MIN_COND['E'])
  const ultimoMin = secuencia.length ? secuencia[secuencia.length-1][1] : base;
  const limiteE = addD(anclaE, -MIN_COND['E']);
  const sobrante = Math.max(0, (limiteE - ultimoMin) / 86400000);
  const nGaps = secuencia.length; // gaps: gap_inicial + uno por cada intermedio
  const extraPorGap = nGaps > 0 ? Math.floor(sobrante / nGaps) : 0;

  // Reconstruir fechas con extra acumulado en cada gap sucesivo
  const fechasCalc = {};
  secuencia.forEach(([tipo, fMin], i) => {
    if (i === 0) {
      fechasCalc[tipo] = new Date(fMin); // ancla fija
    } else {
      let f = addD(fMin, extraPorGap * i);
      if (!esCitrico) f = evitarReceso(f);
      if (tipo === 'F') {
        const maxFito = addD(lev, -45);
        if (f > maxFito) f = esCitrico ? new Date(maxFito) : evitarReceso(new Date(maxFito));
      }
      fechasCalc[tipo] = f;
    }
  });

  if (tieneEnto) fechasCalc['E'] = anclaE;

  // Días hábiles: la FEM que cae en fin de semana o feriado pasa al siguiente
  // día hábil, y el desplazamiento se arrastra a las siguientes para no acortar
  // los intervalos mínimos. Fitoplasma no pasa de levantamiento − 45 días.
  {
    let despl = 0;
    secuencia.forEach(([tipo]) => {
      const o = fechasCalc[tipo]; if (!o) return;
      const n = (tipo === 'F') ? _habilConTope(addD(o, despl), addD(lev, -45)) : _sigDiaHabil(addD(o, despl));
      despl = Math.round((n - o) / 86400000);
      fechasCalc[tipo] = n;
    });
    if (fechasCalc['E']) fechasCalc['E'] = _sigDiaHabil(fechasCalc['E']);
  }

  // ── Aplicar a anRows y DOM (solo campos vacíos) ───────────────────
  let aplicados = 0;
  ORDEN.forEach(tipo => {
    const fecha = fechasCalc[tipo];
    const rows = anRows[tipo] || [];
    if (!rows.length || !fecha) return;
    const fechaISO = fmtISO(fecha);
    rows.forEach((row, i) => {
      if (row.tdm_est || row.compl) return;
      row.tdm_est = fechaISO;
      aplicados++;
      const el = document.getElementById(`ae-tdm-est-${tipo}-${i}`);
      if (el) el.value = fechaISO;
    });
  });

  _calcularTodasCCAA();
  _anRowsModified = true;

  if (aplicados === 0) {
    setS('Todas las fechas estimadas ya estaban completadas. No se modificó nada.', 'ok');
  } else {
    renderAnalisisTabs();
    const nombres = {V:'Virológico', H:'Hongos', B:'Bacterias',
                     F:'Fitoplasma', E:'Entomología', N:'Nematológico'};
    const resumen = ORDEN.filter(k => fechasCalc[k])
      .map(k => `${nombres[k]}: ${fmtISO(fechasCalc[k])}`).join(' | ');
    const notas = [
      esCitrico ? 'Cítrico: sin pausa invernal' : 'Pausa invernal respetada',
      `Sobrante distribuido: +${extraPorGap}d por gap`
    ].join(' · ');
    setS(`Fechas sugeridas (${aplicados} filas). ${notas} — ${resumen}`, 'ok');
  }
}


function renderAnalisisTabs() {
  Object.entries(AN_TYPES).forEach(([idx,{key,label,tecnica}])=>{
    renderAnTable(key,idx,label,tecnica);
  });
  _advertirNematSinRaiz();
  try { _complBanner(); } catch (e) { console.warn('_complBanner', e); }
}

// Muestra (o limpia) una advertencia en Etapa IV cuando hay filas nematológicas
// cargadas pero el tipo de material registrado en Etapa I no tiene raíz.
function _advertirNematSinRaiz() {
  const WARN_ID = 'warn-nemat-sinraiz';
  let warn = document.getElementById(WARN_ID);

  const tieneNematRows = (anRows['N'] || []).length > 0;
  if (!tieneNematRows) { if (warn) warn.remove(); return; }

  const normStr = s => (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  const tipoMat = normStr(v('f1-tipo-mat') || '');
  const sinRaiz = tipoMat && !tipoMat.includes('raiz') && !tipoMat.includes('raíz') && !tipoMat.includes('a raiz');
  if (!sinRaiz) { if (warn) warn.remove(); return; }

  // Si ya existe la advertencia, no duplicar
  if (warn) return;

  // Insertar la advertencia en el encabezado del panel de Nematológico (tab 5)
  const bodyNemat = document.getElementById('an-body-5');
  if (!bodyNemat) return;

  warn = document.createElement('div');
  warn.id = WARN_ID;
  warn.style.cssText = 'background:#fff3cd;border:1.5px solid #f0a500;border-radius:6px;padding:10px 14px;margin-bottom:10px;font-size:13px;color:#7a5200;display:flex;align-items:center;gap:10px';
  warn.innerHTML = '<span style="font-size:18px"><svg class="ic" aria-hidden="true"><use href="#i-alert"/></svg></span><span><strong>Advertencia:</strong> Hay análisis nematológicos cargados, pero el tipo de material registrado en Etapa I (<strong>' +
    (v('f1-tipo-mat')||'no especificado') +
    '</strong>) no corresponde a material con raíz. El análisis nematológico solo aplica a Plantas, Estacas con raíz, Esquejes con raíz, Plantines o Plántulas In Vitro. Verifique y elimine las filas nematológicas si no corresponden.</span>';
  bodyNemat.insertBefore(warn, bodyNemat.firstChild);
}

function renderAnTable(key,idx,label,tecnica) {
  const body=$(`an-body-${idx}`); if(!body) return;
  const rows=anRows[key]||[];
  body.innerHTML=`
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <div style="font-size:12px;color:var(--g600)">Análisis <strong>${label}</strong> — Técnica: ${tecnica}</div>
      <div style="display:flex;gap:6px">
        <button class="btn btn-gh btn-sm" onclick="abrirFolioSISVEG(${jsq(key)})" title="Ingresar Folio y primer correlativo SISVEG y repartirlos por especie">Folio SISVEG</button>
        <button class="btn btn-gh btn-sm" onclick="abrirCorrelativosSISVEG(${jsq(key)})" title="Asignar cada correlativo SISVEG a una variedad e imprimir etiquetas"><svg class="ic" aria-hidden="true"><use href="#i-tag"/></svg>Correlativos SISVEG</button>
        <div class="dd">
          <button type="button" class="btn btn-gh btn-sm" aria-haspopup="menu" aria-expanded="false" onclick="ddToggle(this,event)">Filas<svg class="ic" aria-hidden="true"><use href="#i-chev-d"/></svg></button>
          <div class="dd-menu right" role="menu">
            <button type="button" role="menuitem" onclick="ddClose();copiarAnSeleccionadas(${jsq(key)})">Copiar marcadas</button>
            <button type="button" role="menuitem" onclick="ddClose();pegarAnGuardadas(${jsq(key)})">Pegar filas copiadas</button>
            <hr>
            <button type="button" role="menuitem" class="danger" onclick="ddClose();delAnSelected(${jsq(key)})">Eliminar marcadas</button>
          </div>
        </div>
        <button class="btn btn-gh btn-sm" onclick="addAnRow(${jsq(key)})">+ Agregar</button>
      </div>
    </div>
    <div class="tbl-wrap"><table class="tbl" id="an-tbl-${key}">
      <thead><tr>
        <th style="width:130px;text-align:center">Especie</th>
        <th style="width:160px;text-align:center">Patógeno / Plaga</th>
        <th style="width:90px;text-align:center">CCAA Est.</th>
        <th style="width:90px;text-align:center">CCAA Real</th>
        <th style="width:90px;text-align:center">TDM Est.</th>
        <th style="width:90px;text-align:center">TDM Real</th>
        <th style="width:55px;text-align:center">Folio</th>
        <th style="width:55px;text-align:center">C.Desde</th>
        <th style="width:55px;text-align:center">C.Hasta</th>
        <th style="width:45px;text-align:center">N°M.</th>
        <th style="width:90px;text-align:center">Envío</th>
        <th style="width:105px;text-align:center">Estado</th>
        <th style="width:100px;text-align:center">Resultado</th>
        <th style="width:90px;text-align:center">F. Informe</th>
        <th style="text-align:left;min-width:60px">Observaciones</th>
        <th style="width:28px;text-align:center;padding:5px 4px">
          <label style="cursor:pointer;display:flex;align-items:center;justify-content:center" onclick="toggleAllAnChks(${jsq(key)})">
            <span id="an-all-icon-${key}" style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border:1.5px solid rgba(255,255,255,.6);border-radius:6px;background:rgba(255,255,255,.15);transition:all .15s;font-size:12px;font-family:var(--serif);font-weight:600;color:transparent">&#10003;</span>
          </label>
        </th>
      </tr></thead>
      <tbody id="an-body-rows-${key}"></tbody>
    </table></div>
    <div id="an-rs-${key}"></div>`;
  const tbody=$(`an-body-rows-${key}`); if(!tbody) return;
  _rsInline(key);
  _anTabCount(idx, rows);
  if(!rows.length){ tbody.innerHTML='<tr><td colspan="15" style="color:var(--g400);padding:12px;font-size:12px">Sin análisis registrados. Clic en + Agregar o use Auto-cargar plagas.</td></tr>'; return; }
  rows.forEach((r,i)=>tbody.appendChild(makeAnRow(key,i,r,tecnica)));
  // Auto-fit folio/corr inputs for existing values
  setTimeout(()=>{
    rows.forEach((_,i)=>{
      ['ae-folio-','ae-cd-','ae-ch-'].forEach(pfx=>{
        const el=document.getElementById(pfx+key+'-'+i);
        if(el) autoFitInput(el);
      });
    });
    makeAnResizable(`an-tbl-${key}`);
    _anSticky(`an-tbl-${key}`);
  }, 50);
}

