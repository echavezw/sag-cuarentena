// ── VENCIMIENTO DE RESOLUCIÓN (sin material recibido) ──────────────────────
// Determina si la vigencia de la resolución ya venció, para priorizar el
// badge 'Vencida' por sobre el genérico 'Firmada/No Recibida' cuando el
// material nunca llegó a ingresar a ECA.
// Calcula SIEMPRE desde _plazoVigenciaISO (Vigencia Desde+30 / Vigencia Final
// Hasta / Prórroga / Fec. Mod. — la más tardía manda). Antes confiaba en la
// columna 'Estado Res.' guardada si ya tenía un valor ('Vigente'/'Vencida'),
// pero ese campo es un snapshot que solo se recalcula al reabrir el registro
// en Etapa II — con el tiempo queda obsoleto (bug real detectado 2026-09-14:
// Res. 7474 y 7598 tenían 'Estado Res.'='Vigente' guardado desde antes de
// vencer, y por confiar en ese valor nunca se marcaban como vencidas).
function _resolucionVencidaSinRecibir(r) {
  const vigFin = _plazoVigenciaISO(r);
  if (!vigFin) return false;
  const hoy = new Date().toISOString().substring(0,10);
  return vigFin < hoy;
}

// Estado de vigencia para material aún no recibido: 'vencida' | 'porvencer' |
// 'vigente'. 'porvencer' usa el mismo umbral (≤5 días) que la alerta R9, para
// que el badge y la alerta se disparen en el mismo momento. Reutiliza
// _plazoVigenciaISO (Vigencia Desde+30 como respaldo de Vigencia Final Hasta).
function _estadoVigenciaSinRecibir(r) {
  if (_resolucionVencidaSinRecibir(r)) return 'vencida';
  const vigFin = _plazoVigenciaISO(r);
  if (vigFin) {
    const hoyISO = new Date().toISOString().slice(0,10);
    const d = Math.round((new Date(vigFin+'T00:00:00') - new Date(hoyISO+'T00:00:00')) / 86400000);
    // Resguardo defensivo: 'porvencer' solo con d entre 0 y 5. Nunca debería
    // llegar aquí con d negativo (ya lo capturó _resolucionVencidaSinRecibir
    // arriba), pero se deja explícito para no repetir el bug de 2026-09-14.
    if (d >= 0 && d <= 5) return 'porvencer';
  }
  return 'vigente';
}
// Badge para registros CON resolución pero SIN ninguna fila de Material aún
// (caso no cubierto por calcBadgePriority, que requiere al menos 1 fila).
// Centraliza lo que antes eran 3 literales duplicados e inconsistentes.
function _badgeResolucionSinMaterial(r) {
  const est = _estadoVigenciaSinRecibir(r);
  if (est === 'vencida') return {label:'Vencida/No Recibida', cls:'badge-err',
    pendientes:['Resolución vencida — material nunca ingresó a ECA']};
  if (est === 'porvencer') return {label:'Por Vencer/No Recibida', cls:'badge-warn',
    pendientes:['Resolución vence en 5 días o menos — material aún no ingresado a ECA']};
  return {label:'Firmada/No Recibida', cls:'badge-nv',
    pendientes:['Resolución emitida — material aún no ingresado a ECA']};
}

// ── BADGE DE PRIORIDAD — para el panel de búsqueda y ficha desplegable
// Devuelve {label, cls, pendientes[]} donde pendientes son los ítems bloqueantes
function calcBadgePriority(rows) {
  if (!rows || !rows.length) return {label:'Sin resolución', cls:'badge-nv', pendientes:[]};
  const first = rows[0];
  const norm = s => String(s||'').trim();
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const isAntes = fecha => { const iso=fmtD(fecha); const d=new Date(iso && iso.length>=10 ? iso.slice(0,10)+'T00:00:00' : fecha); return !isNaN(d) && d<=hoy; };
  const isSi = v => { const n=norm(v).toLowerCase(); return n==='si'||n==='sí'; };
  // "Cerrado" solo si el campo tiene un valor AFIRMATIVO: 'Si'/'Sí' o una fecha válida.
  // El texto literal 'NO' NO es cierre (bug previo: norm('NO') era truthy).
  const isAfirmativo = v => {
    const n = norm(v);
    if (!n) return false;
    if (n.toLowerCase()==='no') return false;
    if (isSi(n)) return true;
    const d = new Date(fmtD(n)); if (!isNaN(d)) return true; // fecha = cierre efectivo
    return false;
  };
  const isAnalizada = e => { const n=norm(e).toLowerCase(); return n==='analizada'||n==='sin sintomas'||n==='sin síntomas'; };
  const isPendiente = e => { const n=norm(e).toLowerCase(); return n===''||n==='no analizada'||n==='pendiente'; };
  const isEnAnalisis = e => { const n=norm(e).toLowerCase(); return n==='en analisis'||n==='en análisis'; };

  // ── 0. RECHAZO / DESTRUCCIÓN (override absoluto, decisión manual de SAG) ────
  const statusManual = norm(first['Status']);
  const ESTADOS_RECHAZO = ['A destruir', 'Destruida', 'No Prosperó', 'Perdida'];
  if (ESTADOS_RECHAZO.includes(statusManual)) {
    // Caso especial: 'Destruida' es un Status genérico compartido por dos
    // escenarios distintos — material que llegó a ECA y se destruyó tras
    // resultar positivo, vs. material rechazado en frontera que nunca
    // ingresó (Estado='No Recibida/Destruida en Punto de Ingreso', Etapa
    // III). El badge muestra la etiqueta completa en el segundo caso para
    // no perder esa distinción, sin tocar el valor guardado en Status.
    const label = (statusManual === 'Destruida' && norm(first['Estado']) === 'No Recibida/Destruida en Punto de Ingreso')
      ? 'No Recibida/Destruida en Punto de Ingreso'
      : statusManual;
    return {label, cls:'badge-err', pendientes:[]};
  }

  // Indicador secundario, NO bloqueante: hubo alguna muestra/variedad con resultado
  // positivo o no apta en algún momento del historial (aunque ya se haya eliminado
  // del proceso y el resto continúe con normalidad hacia Liberada).
  const hayPositivo = rows.some(r => {
    const rz = norm(r['Resultado']).toLowerCase();
    return rz === 'positivo' || rz === 'no apta';
  });
  const flagPositivo = hayPositivo
    ? ['🔴 Resultado Positivo/No Apta registrado — variedad eliminada del proceso']
    : [];

  // Muestreo complementario: variedades que quedaron sin muestrear en un tipo de
  // análisis. Se informa aunque la cuarentena esté Terminada/Liberada en forma parcial.
  const _esCompl = r => !!norm(r['Muestreo Complementario']);
  const compPend = rows.filter(r => _esCompl(r) && (norm(r['Análisis']) || norm(r['Patógenos'])) &&
    !isAnalizada(norm(r['Estado Análisis'])));
  const flagCompl = compPend.length ? ['🟠 Análisis complementario pendiente: ' + _complResumenFilas(compPend)] : [];

  // ── 13. TERMINADA ────────────────────────────────────────────────────────────
  if (isAfirmativo(first['Terminada'])) {
    // Entrega Parcial: hay una nota registrada en "Entrega Parcial — Registro de
    // Variedades Pendientes" (Etapa VI/VII, columna 'Obs. Entrega Parcial').
    // Prevalece sobre 'Entregada' aunque esta ya tenga fecha, porque lo entregado
    // no fue el total del material — quedaron variedades con análisis pendiente,
    // a la espera de una resolución complementaria.
    const obsEntregaParcial = norm(first['Obs. Entrega Parcial']);
    if (obsEntregaParcial || compPend.length) {
      return {label:'Terminada/Entrega Parcial', cls:'badge-warn',
        pendientes: [...(obsEntregaParcial ? ['Entrega parcial — variedades pendientes: ' + obsEntregaParcial] : []), ...flagCompl, ...flagPositivo]};
    }
    return isAfirmativo(first['Entregada'])
      ? {label:'Terminada/Entregada', cls:'badge-ok', pendientes: flagPositivo}
      : {label:'Terminada/Sin Entregar', cls:'badge-warn', pendientes: ['Terminada — pendiente registrar fecha/estado de entrega', ...flagPositivo]};
  }

  // ── NO RECIBIDA ──────────────────────────────────────────────────────────────
  const res = norm(first['Res.']);
  const recibida = norm(first['Recibida']);
  const fechaIng = norm(first['Fecha de Ingreso']);
  if (res && !isAfirmativo(recibida) && !fechaIng) {
    const est = _estadoVigenciaSinRecibir(first);
    if (est === 'vencida')
      return {label:'Vencida/No Recibida', cls:'badge-err',
        pendientes:['Resolución vencida — material nunca ingresó a ECA', ...flagPositivo]};
    if (est === 'porvencer')
      return {label:'Por Vencer/No Recibida', cls:'badge-warn',
        pendientes:['Resolución vence en 5 días o menos — material aún no ingresado a ECA', ...flagPositivo]};
    return {label:'Firmada/No Recibida', cls:'badge-nv',
      pendientes:['Resolución emitida — material aún no ingresado a ECA', ...flagPositivo]};
  }

  // ── SIN INJERTAR ─────────────────────────────────────────────────────────────
  // "Injertado/plantado" se confirma con Fecha Injertación/Plantación, PERO si el
  // usuario ya marcó el campo Estado como Injertada/Plantada en Etapa III (aunque
  // todavía no haya cargado la fecha), no corresponde mostrar "Sin injertar".
  const estadoManual = norm(first['Estado']).toLowerCase();
  const injertadoManual = estadoManual==='injertada' || estadoManual==='plantada';
  if (fechaIng && !norm(first['Fecha Injertación']) && !injertadoManual)
    return {label:'Recibida/Sin injertar', cls:'badge-gd',
      pendientes:['Material recibido — pendiente injertación/plantación', ...flagPositivo]};

  // Sin fecha de ingreso y sin res → sin información suficiente
  if (!fechaIng) return {label:'Sin resolución', cls:'badge-nv', pendientes: flagPositivo};

  // ── A partir de aquí: recibido e injertado ──────────────────────────────────
  // Evaluar cada fila de análisis de forma independiente (paralelo)
  const filasAn = rows.filter(r => norm(r['Análisis']) || norm(r['Patógenos']));

  // Colectar todos los pendientes por categoría
  const p_analisisPend = [];   // muestreada=si + estado pendiente
  const p_aMuestrear = [];     // faltan 7 días o menos para la fecha estimada de muestreo (o es hoy) + no muestreada
  const p_muestreoVencido = []; // fecha estimada de muestreo ya pasó + no muestreada
  const p_enAnalisis = [];     // en análisis
  const p_spsCore = [];        // analizada sin SPS/CORE de análisis (por tipo)
  const p_spsCoreVisto = new Set(); // dedupe por tipo análisis

  filasAn.forEach(r => {
    const estado = norm(r['Estado Análisis']);
    // "Muestra tomada" se determina por la FECHA REAL de muestreo, no por la casilla
    // Muestreada? (que no tiene input propio y era poco confiable). Si hay Fecha
    // muestreo/Indexaje o Fecha de envío, la muestra efectivamente se tomó.
    const fechaMuestreoReal = norm(r['Fecha muestreo/Indexaje']) || norm(r['Fecha de envío']);
    const muestreada = !!fechaMuestreoReal;
    const fechaMuestEst = norm(r['Fecha Estimada Muestreo']);
    const tipo = norm(r['Análisis']) || '?';
    const especie = norm(r['Especie']) || '?';
    const pat = norm(r['Patógenos']) || '—';
    const tipoC = tipo + (_esCompl(r) ? ' (complementario)' : '');
    const label = `${tipoC} — ${especie}: ${pat}`;

    if (isAnalizada(estado)) {
      // Verificar SPS/CORE de análisis por tipo (una vez por tipo)
      if (!p_spsCoreVisto.has(tipo)) {
        if (typeof spsEsNoCobro === 'function' && spsEsNoCobro(r['SPS análisis'])) {
          p_spsCoreVisto.add(tipo); // no se cobra (análisis interno / otra oficina): no es pendiente
        } else {
          const faltaSps = !norm(r['SPS análisis']);
          const faltaCore = !norm(r['CORE/Factura']);
          if (faltaSps || faltaCore) {
            const f = [faltaSps?'SPS':'', faltaCore?'CORE':''].filter(Boolean).join(' y ');
            p_spsCore.push(`${tipo} — falta ${f}`);
            p_spsCoreVisto.add(tipo);
          }
        }
      }
    } else if (isEnAnalisis(estado)) {
      p_enAnalisis.push(label);
    } else if (isPendiente(estado)) {
      if (muestreada) {
        // Muestra efectivamente tomada (hay fecha real) pero sin resultado → urgente
        p_analisisPend.push(label);
      } else if (fechaMuestEst) {
        // Sin fecha real de muestreo: a muestrear desde 7 días antes de la estimada;
        // muestreo vencido cuando la fecha estimada ya pasó.
        const _isoE = fmtD(fechaMuestEst);
        const _dE = new Date((_isoE && _isoE.length >= 10 ? _isoE.slice(0,10) : '') + 'T00:00:00');
        if (!isNaN(_dE)) {
          const _dias = Math.round((_dE - hoy) / 86400000);
          if (_dias < 0) p_muestreoVencido.push(`${tipoC} — ${especie} (estimada: ${fechaMuestEst})`);
          else if (_dias <= 7) p_aMuestrear.push(`${tipoC} — ${especie} (estimada: ${fechaMuestEst})`);
        }
      }
      // Sin fecha real ni estimada vencida → En establecimiento (no es pendiente todavía)
    }
  });

  // Badge = el más urgente que exista dentro del ciclo de análisis
  if (p_analisisPend.length)
    return {label:'Análisis pendiente', cls:'badge-err',
      pendientes:[...p_analisisPend.map(p => `🔴 Análisis pendiente: ${p}`), ...flagPositivo]};
  if (p_muestreoVencido.length)
    return {label:'Muestreo vencido', cls:'badge-err',
      pendientes:[...p_muestreoVencido.map(p => `🔴 Muestreo vencido: ${p}`), ...flagPositivo]};
  if (p_aMuestrear.length)
    return {label:'A muestrear', cls:'badge-warn',
      pendientes:[...p_aMuestrear.map(p => `🟠 A muestrear: ${p}`), ...flagPositivo]};
  if (p_enAnalisis.length)
    return {label:'En análisis', cls:'badge-gd',
      pendientes:[...p_enAnalisis.map(p => `🟡 En análisis: ${p}`), ...flagPositivo]};

  // ── EN ESTABLECIMIENTO ────────────────────────────────────────────────────────
  // BUGFIX: no basta con que ninguna fila esté en los 3 buckets urgentes de arriba.
  // Filas con Estado Análisis "No Analizada"/"Pendiente" y SIN ninguna fecha
  // (ni muestreo real, ni estimada vencida) quedaban "invisibles" — no urgentes,
  // pero tampoco analizadas — y el código anterior las trataba como si el análisis
  // ya estuviera completo apenas alguna OTRA fila (ya analizada) tuviera SPS/CORE
  // pendiente. Ahora se exige explícitamente que TODAS las filas de análisis estén
  // en isAnalizada() antes de avanzar al sub-flujo de Liberada.
  const todosAnalizados = filasAn.length > 0 &&
    filasAn.every(r => isAnalizada(norm(r['Estado Análisis'])));
  if (!todosAnalizados) {
    // Análisis principales completos y solo quedan complementarios: no es
    // "En establecimiento" — se informa el pendiente (y si ya se liberó parcial).
    const principalesOk = filasAn.filter(r => !_esCompl(r)).every(r => isAnalizada(norm(r['Estado Análisis'])));
    if (compPend.length && principalesOk)
      return {label: isAfirmativo(first['Liberada']) ? 'Liberada parcial — Análisis complementario pendiente' : 'Análisis complementario pendiente',
        cls:'badge-warn', pendientes:[...flagCompl, ...flagPositivo]};
    return {label:'En establecimiento', cls:'badge-nv',
      pendientes:['Injertado — período de establecimiento previo al muestreo', ...flagCompl, ...flagPositivo]};
  }

  // ── A partir de aquí: TODOS los análisis están completos (Analizada/Sin síntomas) ──

  // Liberada es un veredicto manual de SAG (campo "Liberada"), no se infiere solo
  // de tener los análisis completos — falta el paso de que SAG lo marque.
  // Cobro de estadía en curso (SPS emitida) aunque aún no esté marcada Liberada:
  // sin CORE/Factura3 → pendiente notificar (sin Fecha Aviso) o pendiente pago (notificado).
  const _spsEstIng  = rows.some(r => norm(r['SPS estadía']));
  const _coreEstIng = rows.some(r => norm(r['CORE/Factura3']));
  if (_spsEstIng && !_coreEstIng) {
    if (!norm(first['Fecha Aviso SPS Estadía']))
      return {label:'Pend. Notificar Cobro Estadía', cls:'badge-warn',
        pendientes:['🟠 SPS estadía ingresada — pendiente notificar al importador', ...flagPositivo]};
    return {label:'Pend. Pago SPS Estadía', cls:'badge-warn',
      pendientes:['🟠 Cobro de estadía notificado el ' + new Date(first['Fecha Aviso SPS Estadía']).toLocaleDateString('es-CL') + ' — pendiente pago (CORE/Factura3)', ...flagPositivo]};
  }

  if (!isAfirmativo(first['Liberada']))
    return {label:'Análisis Completo — Pend. Marcar Liberada', cls:'badge-gd',
      pendientes:['🟢 Todos los análisis completos, pendiente marcar Liberada', ...flagPositivo]};

  // ── LIBERADA — sub-flujo de cierre administrativo ────────────────────────────

  // 5. Pend. SPS/CORE de análisis
  if (p_spsCore.length)
    return {label:'Liberada — Pend. SPS/CORE Análisis', cls:'badge-warn',
      pendientes:[...p_spsCore.map(p => `🟡 ${p}`), ...flagPositivo]};

  // 6. Pend. Recuento Final — requisito para poder cursar el cobro de estadía
  if (!norm(first['N° Plantas Finales']))
    return {label:'Liberada — Pend. Recuento Final', cls:'badge-warn',
      pendientes:['🟡 N° Plantas Finales no registrado', ...flagPositivo]};

  // 7 / 8. Pend. SPS/CORE de Estadía (solo si corresponde cobrar estadía)
  const hayEstadiaCampos = rows.some(r => norm(r['SPS estadía']) || norm(r['CORE/Factura3']));
  if (hayEstadiaCampos) {
    const faltaSpsEst = rows.every(r => !norm(r['SPS estadía']));
    if (faltaSpsEst)
      return {label:'Liberada — Pend. SPS Estadía', cls:'badge-warn',
        pendientes:['🟡 SPS estadía no registrado', ...flagPositivo]};
    const faltaCoreEst = rows.every(r => !norm(r['CORE/Factura3']));
    if (faltaCoreEst) {
      if (!norm(first['Fecha Aviso SPS Estadía']))
        return {label:'Liberada — Pend. Notificar Cobro Estadía', cls:'badge-warn',
          pendientes:['🟡 SPS estadía ingresada — pendiente notificar al importador', ...flagPositivo]};
      return {label:'Liberada — Pend. Pago SPS Estadía', cls:'badge-warn',
        pendientes:['🟡 Cobro de estadía notificado — pendiente pago (CORE/Factura3)', ...flagPositivo]};
    }
  }

  // A partir de aquí: análisis + SPS/CORE + recuento + estadía completos.
  const aFirma = norm(first['A Firma Res. Termino']);

  // 9. Lista para enviar a Firma Res. Término
  if (!aFirma || aFirma === 'Pendiente Envío a Firma')
    return {label:'Liberada — Lista para Firma Res. Término', cls:'badge-gd',
      pendientes: flagPositivo};

  // 10. Enviado a Firma
  if (aFirma === 'Enviado a Firma')
    return {label:'Enviado a Firma Res. Término', cls:'badge-gd', pendientes: flagPositivo};

  // 11 / 12. Firmada — según si ya se entregó el material o no
  if (aFirma === 'Firmada') {
    if (!isAfirmativo(first['Entregada']))
      return {label:'Firmada Res. Término — Pend. Retiro', cls:'badge-warn', pendientes: flagPositivo};
    return {label:'Entregada — Pend. Cierre', cls:'badge-warn', pendientes: flagPositivo};
  }

  // Fallback defensivo (no debería alcanzarse en flujo normal)
  return {label:'Liberada — Lista para Firma Res. Término', cls:'badge-gd', pendientes: flagPositivo};
}

// ── PROGRESO DEL EXPEDIENTE — completado vs pendiente por ítem de proceso ──
// Devuelve items[] con {etapa, estado:'ok'|'pend'|'na', detalle}. Se usa en la ficha
// resumen una vez el registro pasó establecimiento. SPS/CORE se desglosa por tipo.
function calcProgreso(rows) {
  if (!rows || !rows.length) return [];
  const norm = s => String(s||'').trim();
  const first = rows[0];
  const filasAn = rows.filter(r => norm(r['Análisis']) || norm(r['Patógenos']));
  const items = [];

  // 1. Recepción
  const recibida = norm(first['Recibida']).toLowerCase()==='si' || norm(first['Fecha de Ingreso']);
  items.push({etapa:'Recepción', estado: recibida?'ok':'pend',
    detalle: recibida ? (norm(first['Fecha de Ingreso'])||'recibida') : 'sin ingreso'});

  // 2. Injertación
  const inj = norm(first['Fecha Injertación']);
  const estadoManualProg = norm(first['Estado']).toLowerCase();
  const injOk = !!inj || estadoManualProg==='injertada' || estadoManualProg==='plantada';
  items.push({etapa:'Injertación', estado: injOk?'ok':'pend', detalle: inj||(injOk?(first['Estado']||'marcado'):'pendiente')});

  // 3. Muestreo — por fila con fecha real vs pendiente
  const conMuestreo = filasAn.filter(r => norm(r['Fecha muestreo/Indexaje'])||norm(r['Fecha de envío']));
  const sinMuestreo = filasAn.filter(r => !norm(r['Fecha muestreo/Indexaje'])&&!norm(r['Fecha de envío']));
  items.push({etapa:'Muestreo',
    estado: sinMuestreo.length===0 && filasAn.length ? 'ok' : (conMuestreo.length?'pend':'pend'),
    detalle: `${conMuestreo.length}/${filasAn.length} análisis muestreados`});

  // 4. Análisis — por estado
  const analizadas = filasAn.filter(r => {
    const e=norm(r['Estado Análisis']).toLowerCase();
    return e==='analizada'||e==='sin sintomas'||e==='sin síntomas';
  });
  items.push({etapa:'Análisis',
    estado: filasAn.length && analizadas.length===filasAn.length ? 'ok':'pend',
    detalle: `${analizadas.length}/${filasAn.length} analizados`});

  // 5. SPS — desglosado por tipo de análisis
  const tipos = [...new Set(filasAn.map(r => norm(r['Análisis'])).filter(Boolean))];
  const spsFalta = tipos.filter(t => filasAn.some(r => norm(r['Análisis'])===t && !norm(r['SPS análisis'])));
  items.push({etapa:'SPS análisis',
    estado: spsFalta.length===0 && tipos.length ? 'ok':'pend',
    detalle: spsFalta.length ? `falta en: ${spsFalta.join(', ')}` : 'completo'});

  // 6. CORE — desglosado por tipo de análisis (valor válido = numérico, no "sin core")
  const coreValido = v => { const n=norm(v).toLowerCase(); return n && n!=='sin core' && n!=='no'; };
  const coreFalta = tipos.filter(t => filasAn.some(r => norm(r['Análisis'])===t && !coreValido(r['CORE/Factura'])));
  items.push({etapa:'CORE/Factura',
    estado: coreFalta.length===0 && tipos.length ? 'ok':'pend',
    detalle: coreFalta.length ? `falta en: ${coreFalta.join(', ')}` : 'completo'});

  // 7. Cobro estadía — solo si aplica
  const hayEstadia = rows.some(r => norm(r['SPS estadía'])||norm(r['CORE/Factura3']));
  if (hayEstadia) {
    const faltaEst = rows.some(r => !norm(r['SPS estadía'])||!norm(r['CORE/Factura3']));
    items.push({etapa:'Cobro estadía', estado: faltaEst?'pend':'ok',
      detalle: faltaEst?'SPS estadía o CORE3 incompleto':'completo'});
  } else {
    items.push({etapa:'Cobro estadía', estado:'na', detalle:'no aplica aún'});
  }

  // 8. Recuento
  const recuento = norm(first['N° Plantas Finales']);
  items.push({etapa:'Recuento final', estado: recuento?'ok':'pend',
    detalle: recuento?`${recuento} plantas`:'pendiente'});

  // 9. Cierre
  const isAfirm = v => { const n=norm(v).toLowerCase(); if(!n||n==='no')return false; if(n==='si'||n==='sí')return true; return !isNaN(new Date(fmtD(norm(v)))); };
  const cerrado = isAfirm(first['Liberada'])||isAfirm(first['Entregada'])||isAfirm(first['Terminada']);
  items.push({etapa:'Cierre', estado: cerrado?'ok':'pend',
    detalle: cerrado?'liberada/entregada/terminada':'sin cierre formal'});

  return items;
}

// Devuelve todas las filas de gsData que pertenecen al mismo registro (por Res. o Solicitud)

function _preservarColumnas(rows, existing){
  if(!existing||!existing.length||!rows||!rows.length) return 0;
  const cols=Object.keys(existing[0]).filter(c=>c&&c!=='#'&&!_DIFF_IGNORAR.has(c));
  const comunes=new Set(cols.filter(c=>new Set(existing.map(r=>String(r[c]||'').trim())).size===1));
  const io=_dIndex(existing); let n=0;
  _dIndex(rows).forEach((r,k)=>{
    const src=io.get(k);
    cols.forEach(c=>{
      if(c in r) return;
      const val = src ? src[c] : (comunes.has(c) ? existing[0][c] : '');
      if(String(val||'').trim()!==''){ r[c]=val; n++; }
    });
  });
  return n;
}
function _filasDelRegistro(r) {
  const res = String(r['Res.'] || '').trim();
  const sol = String(r['Solicitud'] || '').trim();
  if (res) return gsData.filter(x => String(x['Res.']||'').trim() === res);
  return gsData.filter(x => !String(x['Res.']||'').trim() && String(x['Solicitud']||'').trim() === sol);
}

// Agrega un par (especie, variedad) a las estructuras de acumulación,
// manejando el caso de celdas con varias especies separadas por coma
// (solicitudes del portal aún sin procesar por SAG, sin filas de análisis
// todavía — ver BUGFIX abajo). Compartida por _especiesConsolidadas() y por
// renderSeguimientoTabla(), que necesita el mismo agrupamiento pero acotado
// solo a las filas de un grupo Resolución+Análisis, no de todo el registro.
// BUGFIX: solicitudes aún sin procesar por SAG (recién llegadas del portal, sin
// Resolución ni filas de análisis todavía) guardan Especie y Variedades como listas
// separadas por coma EN UNA SOLA CELDA, una entrada por cada especie/variedad
// declarada en el material — no una fila por especie como en registros ya
// procesados. Se detecta por la coma y se empareja posicionalmente.
function _acumularEspecieVariedad_(espRaw, varRaw, especiesSet, variedadesPorEspecie) {
  const agregarPar = (esp, vRaw) => {
    esp = String(esp||'').trim();
    if (!esp) return;
    especiesSet.add(esp);
    vRaw = String(vRaw||'').trim();
    if (vRaw) {
      if (!variedadesPorEspecie[esp]) variedadesPorEspecie[esp] = new Set();
      variedadesPorEspecie[esp].add(vRaw);
    }
  };
  espRaw = String(espRaw||'').trim();
  if (!espRaw) return;
  varRaw = String(varRaw||'').trim();
  if (espRaw.includes(',')) {
    const espList = espRaw.split(',').map(s=>s.trim()).filter(Boolean);
    const varList = varRaw.includes(',') ? varRaw.split(',').map(s=>s.trim()).filter(Boolean) : [];
    const pareable = varList.length === espList.length;
    espList.forEach((esp, idx) => agregarPar(esp, pareable ? varList[idx] : ''));
  } else {
    agregarPar(espRaw, varRaw);
  }
}

// Conteo de variedades por especie desde la pestaña Material (fuente de verdad,
// una fila por variedad real) para un Res./Solicitud dado, o null si no hay
// filas de Material para ese registro. Ver BUGFIX en _especiesConsolidadas.
function _matVariedadesPorEspecie_(res, sol) {
  const matRowsReg = (typeof _matData !== 'undefined' && _matData.length) ? _matData.filter(m => {
    const mRes = String(m['Res.']||'').trim();
    const mSol = String(m['Solicitud']||'').trim();
    if (res) return mRes === res;
    return !mRes && mSol === sol;
  }) : [];
  if (!matRowsReg.length) return null;
  const variedadesPorEspecieMat = {};
  matRowsReg.forEach(row => {
    const esp = String(row['Especie']||'').trim();
    const vari = String(row['Variedad']||'').trim();
    if (!esp) return;
    if (!variedadesPorEspecieMat[esp]) variedadesPorEspecieMat[esp] = new Set();
    if (vari) variedadesPorEspecieMat[esp].add(vari);
  });
  return variedadesPorEspecieMat;
}

// ¿Esta fila de Material llegó? Criterio del resto del sistema: manda Cant. Real
// (el check 'Recibida' pasó a significar "llegó" en oct-2026) y solo si esa celda
// está vacía se mira el check, para no castigar registros antiguos.
function _matVariedadRecibida_(m) {
  const cr = String(m['Cant. Real']==null?'':m['Cant. Real']).trim().replace(',', '.');
  if (cr !== '') return (parseFloat(cr) || 0) > 0;
  const rec = String(m['Recibida']==null?'':m['Recibida']).trim().toUpperCase();
  return rec === '1' || rec === 'SI' || rec === 'SÍ' || rec === 'TRUE' || rec === 'X';
}

// ¿El material de este registro ya ingresó a la ECA? Lo define Detalle, no
// Material: hay solicitudes cuyas filas de Material traen Cant. Real igual a la
// cantidad declarada y Recibida=1 antes de que llegue nada (sol. 277 y 278, aún
// en "Enviada a Firma Res. Ingreso"), así que esas celdas por sí solas no
// prueban recepción. Sin resolución emitida el material no puede haber entrado.
function _registroConIngreso_(res, sol) {
  if (typeof gsData === 'undefined' || !gsData.length) return false;
  const filas = gsData.filter(r => {
    const rRes = String(r['Res.']||'').trim();
    const rSol = String(r['Solicitud']||'').trim();
    if (res) return rRes === String(res).trim();
    return !rRes && rSol === String(sol||'').trim();
  });
  if (!filas.length) return false;
  if (!String(res||'').trim() && !filas.some(r => String(r['Res.']||'').trim())) return false;
  // Fecha de Ingreso es el hito de Etapa III; la injertación sirve de respaldo
  // para registros antiguos cargados sin esa fecha.
  return filas.some(r => String(r['Fecha de Ingreso']||'').trim() || String(r['Fecha Injertación']||'').trim());
}

// Variedades REALMENTE recibidas por especie, desde Material. Devuelve
// { especie: Set(variedades) } o null si el registro no tiene filas de Material
// o si su material todavía no ingresa (ver _registroConIngreso_).
// Una especie sin variedades recibidas queda con Set vacío (no se omite): hace
// falta para mostrar "(0/3)" cuando llegó parte del material del registro.
function _matRecibidasPorEspecie_(res, sol) {
  if (!_registroConIngreso_(res, sol)) return null;
  const matRowsReg = (typeof _matData !== 'undefined' && _matData.length) ? _matData.filter(m => {
    const mRes = String(m['Res.']||'').trim();
    const mSol = String(m['Solicitud']||'').trim();
    if (res) return mRes === res;
    return !mRes && mSol === sol;
  }) : [];
  if (!matRowsReg.length) return null;
  const out = {};
  matRowsReg.forEach(row => {
    const esp = String(row['Especie']||'').trim();
    if (!esp) return;
    if (!out[esp]) out[esp] = new Set();
    const vari = String(row['Variedad']||'').trim();
    if (vari && _matVariedadRecibida_(row)) out[esp].add(vari);
  });
  return out;
}

// Formatea un conjunto de especies + sus variedades en el string consolidado
// por género con conteo de variedades entre paréntesis, agrupando géneros
// repetidos con la inicial + punto. Formato: "Prunus avium (6); P. salicina (3)"
// — primera especie completa por género, el resto abreviado. Ordenado
// alfabéticamente. matVariedadesPorEspecie (opcional): si viene, sus conteos
// reemplazan a los de variedadesPorEspecie por ser la fuente de verdad (Material).
// recibidasPorEspecie (opcional, de _matRecibidasPorEspecie_): si el registro ya
// recibió al menos una variedad, el conteo pasa a "recibidas/declaradas" —
// "Prunus avium (6/8)" — para distinguir lo que efectivamente llegó de lo
// declarado en la solicitud. Mientras no haya llegado nada se muestra solo el
// total declarado, como antes. comoHtml: colorea el número de recibidas (verde
// si llegaron todas, ámbar si faltan); en texto plano sale "(6/8)" sin marcas.
function _formatearEspeciesPorGenero_(especiesSet, variedadesPorEspecie, matVariedadesPorEspecie, recibidasPorEspecie, comoHtml) {
  let especies = [...especiesSet].sort((a,b) => a.localeCompare(b));
  if (!especies.length) return '';

  if (matVariedadesPorEspecie) {
    Object.keys(matVariedadesPorEspecie).forEach(esp => {
      if (matVariedadesPorEspecie[esp].size) variedadesPorEspecie[esp] = matVariedadesPorEspecie[esp];
    });
  }

  // Conteo final por especie: si hay más de un valor distinto → esa es la cantidad de
  // variedades. Si hay exactamente un valor y es puramente numérico → convención antigua,
  // se usa ese número directo. Si hay un solo valor no numérico → 1 sola variedad.
  const conteoVariedades = {};
  Object.keys(variedadesPorEspecie).forEach(esp => {
    const vals = variedadesPorEspecie[esp];
    if (vals.size > 1) { conteoVariedades[esp] = vals.size; return; }
    const unico = [...vals][0];
    conteoVariedades[esp] = /^\d+$/.test(unico) ? parseInt(unico, 10) : 1;
  });

  const porGenero = {};
  especies.forEach(esp => {
    const genero = esp.split(' ')[0];
    if (!porGenero[genero]) porGenero[genero] = [];
    porGenero[genero].push(esp);
  });

  // Si para un género ya hay especies reales conocidas, "Genero spp." es redundante
  // (el género ya está representado) — se omite y solo se muestran las especies reales.
  Object.keys(porGenero).forEach(genero => {
    const lista = porGenero[genero];
    const tieneEspecieReal = lista.some(e => !/\bspp\.?$/i.test(e));
    if (tieneEspecieReal) {
      porGenero[genero] = lista.filter(e => !/\bspp\.?$/i.test(e));
    }
  });

  // Recibidas por especie: solo tiene sentido si el registro ya recibió algo.
  // Si no llegó nada todavía (resolución firmada, material en tránsito) el
  // conteo queda como antes para no llenar la tabla de "(0/n)".
  const recibidas = {};
  let hayRecepcion = false;
  if (recibidasPorEspecie) {
    Object.keys(recibidasPorEspecie).forEach(esp => {
      const n = recibidasPorEspecie[esp] ? recibidasPorEspecie[esp].size : 0;
      recibidas[esp] = n;
      if (n > 0) hayRecepcion = true;
    });
  }
  const escH = v => String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  // "(8)" sin recepción · "(6/8)" con recepción, el 6 coloreado en modo HTML.
  const sufijoDe = esp => {
    const n = conteoVariedades[esp];
    if (n === undefined) return '';
    if (!hayRecepcion || recibidas[esp] === undefined) return ` (${n})`;
    const r = recibidas[esp];
    if (!comoHtml) return ` (${r}/${n})`;
    const color = r >= n ? 'var(--ok)' : 'var(--warn)';
    const tip = r >= n
      ? `${r} de ${n} variedades recibidas (completo)`
      : `${r} de ${n} variedades recibidas · faltan ${n - r}`;
    return ` (<span style="color:${color};font-weight:600" title="${escH(tip)}">${r}</span>/${n})`;
  };

  const generosOrdenados = Object.keys(porGenero).sort((a,b) => a.localeCompare(b));
  const partes = [];
  generosOrdenados.forEach(genero => {
    const especiesDelGenero = porGenero[genero]; // ya viene ordenado alfabéticamente
    especiesDelGenero.forEach((esp, i) => {
      const sufijo = sufijoDe(esp);
      // Híbridos: el género repetido dentro del nombre se abrevia
      // ("Prunus salicina x Prunus armeniaca" → "Prunus salicina x P. armeniaca").
      const abrevHib = s => s.replace(new RegExp('(\\s[x×]\\s+)' + genero + '\\s', 'gi'), `$1${genero[0]}. `);
      if (i === 0) {
        const nom = abrevHib(esp); // primera especie del género: nombre completo
        partes.push((comoHtml ? escH(nom) : nom) + sufijo);
      } else {
        const resto = abrevHib(esp.slice(genero.length).trim()); // lo que sigue al género
        const nom = `${genero[0]}. ${resto}`;
        partes.push((comoHtml ? escH(nom) : nom) + sufijo);
      }
    });
  });
  return partes.join('; ');
}

// Consolida todas las especies únicas de un registro (todas sus filas), agrupadas por género,
// con la cantidad de variedades entre paréntesis.
// BUGFIX: la columna "Variedades" de Detalle NO es un conteo — en registros actuales guarda
// el NOMBRE de la variedad (ej. '12G713'), repetido en cada fila de análisis de esa variedad.
// El conteo real = cantidad de nombres DISTINTOS por especie. Se mantiene un fallback para
// registros históricos viejos donde "Variedades" sí guardaba directamente un número.
// Formato: "Prunus avium (6); P. salicina (3)" — primera especie completa por género,
// el resto abreviado con la inicial del género. Ordenado alfabéticamente.
function _especiesConsolidadas(r, comoHtml) {
  const rows = _filasDelRegistro(r);
  const res = String(r['Res.'] || '').trim();
  const sol = String(r['Solicitud'] || '').trim();
  const especiesSet = new Set();
  const variedadesPorEspecie = {}; // especie → Set de valores distintos de "Variedades"

  rows.forEach(row => {
    _acumularEspecieVariedad_(row['Especie'], row['Variedades'], especiesSet, variedadesPorEspecie);
  });
  // Material es la fuente de verdad de especies y variedades: si el registro tiene filas
  // de Material, solo se muestran sus especies (Detalle puede traer filas de análisis de
  // otra especie o no traer las de alguna: res. 8876 y 8877).
  const _matEsp = _matVariedadesPorEspecie_(res, sol);
  if (_matEsp) {
    especiesSet.clear();
    Object.keys(_matEsp).forEach(esp => especiesSet.add(esp));
    Object.keys(variedadesPorEspecie).forEach(esp => { if (!_matEsp[esp]) delete variedadesPorEspecie[esp]; });
  }
  if (!especiesSet.size) return '';

  // BUGFIX (res. 8173/2025 y otras): en Detalle, "Variedades" guarda una sola variedad
  // representativa repetida en cada fila de análisis (una fila por correlativo/patógeno,
  // no una fila por variedad) — el Set de valores distintos por especie subestima el total
  // real. La pestaña Material es la fuente de verdad (una fila por variedad real), así que
  // si hay filas de Material para este registro, su conteo de "Variedad" distintas por
  // especie reemplaza al derivado de Detalle. Se mantiene el cálculo de Detalle como
  // fallback para especies sin filas en Material.
  const matVariedadesPorEspecie = _matVariedadesPorEspecie_(res, sol);
  return _formatearEspeciesPorGenero_(especiesSet, variedadesPorEspecie, matVariedadesPorEspecie,
                                      _matRecibidasPorEspecie_(res, sol), comoHtml);
}


// ── MODAL GENÉRICO (ventana flotante, arrastrable y redimensionable) ──
// opt: { titulo, sub, tituloHtml }. Sin título explícito se toma el primer encabezado
// del contenido (div con letra de 16–20 px) y la línea de 12 px que lo sigue; la
// última fila de botones del contenido pasa al pie fijo de la ventana.
function abrirModal(html, opt) {
  const overlay = document.getElementById('generic-modal-overlay');
  const win = document.getElementById('generic-modal-window');
  const content = document.getElementById('generic-modal-content');
  if (!overlay || !win || !content) return;
  opt = opt || {};
  content.innerHTML = html;
  _gmEncabezadoYPie(content, opt);
  overlay.style.display = 'block';

  // Ancho: el que pide el contenido (max-width del contenedor) o el guardado; alto
  // según el contenido, con tope en la ventana del navegador. Siempre centrada.
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('eca_modal_geom')||'null'); } catch(e) {}
  const hostW = (()=>{ const f = content.firstElementChild; const m = f && /max-width:\s*(\d+)px/.exec(f.getAttribute('style')||''); return m ? parseInt(m[1],10) + 38 : 0; })();
  const w = Math.min(hostW || opt.ancho || (saved && saved.w) || 800, window.innerWidth - 32);
  win.style.width = w + 'px';
  win.style.height = 'auto';
  win.style.maxHeight = (window.innerHeight - 40) + 'px';
  win.style.left = Math.max(16, (window.innerWidth - w) / 2) + 'px';
  win.style.top = Math.max(20, (window.innerHeight - win.offsetHeight) / 2) + 'px';
}

function cerrarModal() {
  const overlay = document.getElementById('generic-modal-overlay');
  if (overlay) overlay.style.display = 'none';
  const foot = document.getElementById('generic-modal-foot');
  if (foot) { foot.innerHTML = ''; foot.style.display = 'none'; }
}

function _gmEncabezadoYPie(content, opt) {
  const tEl = document.getElementById('generic-modal-title');
  const sEl = document.getElementById('generic-modal-sub');
  const foot = document.getElementById('generic-modal-foot');
  let host = content;
  if (content.children.length === 1 && content.firstElementChild.children.length > 1) host = content.firstElementChild;
  const esCtrl = el => !!el.querySelector('input,select,textarea,table');
  const tamTit = el => /font-size:\s*(1[5-9]|20)px/.test(el.getAttribute('style') || '');
  let titulo = opt.titulo || '', tituloHtml = opt.tituloHtml || '', sub = opt.sub || '';
  if (!titulo && !tituloHtml) {
    const first = host.firstElementChild;
    if (first && tamTit(first) && !esCtrl(first) && first.textContent.trim().length < 160) {
      titulo = first.textContent.replace(/\s+/g, ' ').trim();
      const nx = first.nextElementSibling;
      if (!sub && nx && /font-size:\s*12px/.test(nx.getAttribute('style') || '') && !esCtrl(nx) && !nx.id && nx.textContent.trim().length < 200) {
        sub = nx.textContent.replace(/\s+/g, ' ').trim(); nx.remove();
      }
      first.remove();
    }
  }
  if (tEl) { if (tituloHtml) tEl.innerHTML = tituloHtml; else tEl.textContent = titulo || 'Detalle'; }
  if (sEl) { sEl.textContent = sub; sEl.style.display = sub ? '' : 'none'; }
  if (!foot) return;
  foot.innerHTML = ''; foot.style.display = 'none';
  const last = host.lastElementChild;
  if (last && last !== host.firstElementChild && !last.id && last.querySelector('button') && !esCtrl(last) && last.querySelectorAll('button').length <= 6) {
    const nodos = [...last.children];
    nodos.forEach(n => { if (n.style) { n.style.flex = ''; } });
    nodos.sort((a, b) => {
      const c = n => /^(Cancelar|Cerrar)$/i.test(n.textContent.trim()) ? 0 : (n.tagName === 'A' ? -1 : 1);
      return c(a) - c(b);
    });
    nodos.forEach(n => foot.appendChild(n));
    last.remove();
    foot.style.display = 'flex';
  }
}

function _saveModalGeom() {
  const win = document.getElementById('generic-modal-window');
  if (!win) return;
  const geom = {
    x: parseInt(win.style.left)||0, y: parseInt(win.style.top)||0,
    w: win.offsetWidth, h: win.offsetHeight
  };
  try { localStorage.setItem('eca_modal_geom', JSON.stringify(geom)); } catch(e) {}
}

(function _initModalDragResize() {
  document.addEventListener('DOMContentLoaded', function() {
    const titlebar = document.getElementById('generic-modal-titlebar');
    const win = document.getElementById('generic-modal-window');
    const handle = document.getElementById('generic-modal-resize-handle');
    if (!titlebar || !win || !handle) return;

    // Arrastrar para mover
    let dragging = false, dragOffX = 0, dragOffY = 0;
    titlebar.addEventListener('mousedown', function(e) {
      if (e.target.tagName === 'BUTTON') return; // no arrastrar al hacer clic en cerrar
      dragging = true;
      dragOffX = e.clientX - win.offsetLeft;
      dragOffY = e.clientY - win.offsetTop;
      e.preventDefault();
    });
    document.addEventListener('mousemove', function(e) {
      if (dragging) {
        win.style.left = (e.clientX - dragOffX) + 'px';
        win.style.top = Math.max(0, e.clientY - dragOffY) + 'px';
      }
      if (resizing) {
        const newW = Math.max(340, e.clientX - win.offsetLeft);
        const newH = Math.max(200, e.clientY - win.offsetTop);
        win.style.width = newW + 'px';
        win.style.height = newH + 'px';
      }
    });
    document.addEventListener('mouseup', function() {
      if (dragging) { dragging = false; _saveModalGeom(); }
      if (resizing) { resizing = false; _saveModalGeom(); }
    });

    // Redimensionar desde la esquina
    let resizing = false;
    handle.addEventListener('mousedown', function(e) {
      resizing = true;
      e.preventDefault();
      e.stopPropagation();
    });
  });
})();

// ── FICHA RESUMEN (modal) — al hacer clic en el badge de Status en Búsqueda Rápida ──
function mostrarFichaResumen(r) {
  const rows = _filasDelRegistro(r);
  const res = String(r['Res.']||'').trim();
  const sol = String(r['Solicitud']||'').trim();
  const yr = (fmtD(r['Fecha Res.']||'')).substring(0,4);
  const _beEntrada = badgeEstadoEntrada(r['Status'], res);
  const bp = _beEntrada ? {label:_beEntrada.label, cls:_beEntrada.cls, pendientes:[]} : (res ? (rows.length ? calcBadgePriority(rows) : _badgeResolucionSinMaterial(r)) : {label: r['Estado Res.']||'Sin Firma', cls: r['Estado Res.']==='Enviada a Firma Res. Ingreso' ? 'badge-gd' : 'badge-nv', pendientes:[]});
  const status = bp.label;
  const sc = bp.cls;

  // Variedades por especie, consolidadas desde todas las filas del registro
  const variedadesPorEspecie = {};
  rows.forEach(row => {
    const esp = String(row['Especie']||'').trim();
    const vari = String(row['Variedades']||'').trim();
    if (!esp || /\bspp\.?$/i.test(esp)) return;
    if (!variedadesPorEspecie[esp]) variedadesPorEspecie[esp] = new Set();
    if (vari) variedadesPorEspecie[esp].add(vari);
  });
  const _matFicha = _matVariedadesPorEspecie_(res, sol);
  if (_matFicha) {
    Object.keys(variedadesPorEspecie).forEach(k => delete variedadesPorEspecie[k]);
    Object.keys(_matFicha).forEach(esp => { if (!/\bspp\.?$/i.test(esp)) variedadesPorEspecie[esp] = _matFicha[esp]; });
  }
  const especiesHtml = Object.entries(variedadesPorEspecie).map(([esp, varsSet]) => {
    const vars = [...varsSet].join(', ') || '—';
    return `<div style="margin-bottom:4px"><i>${esc(esp)}</i> <span style="color:var(--g400)">— ${esc(vars)}</span></div>`;
  }).join('') || '<span style="color:var(--g400)">Sin especies registradas</span>';

  // Progreso híbrido — completado vs pendiente por ítem de proceso.
  // Solo se muestra el desglose completo si el registro pasó establecimiento.
  const enEstablecimiento = bp.label === 'En establecimiento' || bp.label === 'Recibida/Sin injertar' ||
                            bp.label === 'Firmada/No Recibida' || bp.label === 'Vencida/No Recibida' ||
                            bp.label === 'Por Vencer/No Recibida' || bp.label === 'Sin resolución';
  const progreso = res ? calcProgreso(rows) : [];
  const icono = {ok:'✓', pend:'○', na:'–'};
  const colorEstado = {ok:'var(--ok)', pend:'var(--err)', na:'var(--g400)'};
  const progresoHtml = enEstablecimiento
    ? `<div style="color:var(--g500);font-size:12px;padding:8px 0">
         Registro en etapa temprana (${esc(bp.label)}). El desglose de avance aparece una vez iniciado el muestreo.
       </div>`
    : (progreso.length
        ? progreso.map(it => `
            <div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid var(--g50);font-size:12px">
              <span style="color:${colorEstado[it.estado]};font-weight:700;flex-shrink:0;width:14px;text-align:center">${icono[it.estado]}</span>
              <span style="color:var(--g700);font-weight:600;min-width:110px">${esc(it.etapa)}</span>
              <span style="color:var(--g500)">${esc(it.detalle)}</span>
            </div>`).join('')
        : '<div style="color:var(--g400);font-size:12px;padding:8px 0">Sin datos de progreso</div>');

  // Pendientes críticos (los del badge, para el bloque superior)
  const pendientesHtml = bp.pendientes.length
    ? bp.pendientes.map(p => `
        <div style="display:flex;align-items:flex-start;gap:8px;padding:5px 0;border-bottom:1px solid var(--g50);font-size:12px">
          <span class="sev-dot ${_sevDe(p)}" style="margin-top:5px"></span>
          <span style="color:var(--g700)">${esc(_sinSev(p))}</span>
        </div>`).join('')
    : `<div style="color:var(--ok);font-size:12px;padding:8px 0">✓ Sin pendientes críticos</div>`;

  const first = rows[0] || r;
  const campo = (label, val) => `
    <div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--g50);font-size:12px">
      <span style="color:var(--g600)">${label}</span>
      <span style="font-weight:600;text-align:right">${val || '—'}</span>
    </div>`;

  // Variedades por especie
  const _varPorEsp = {};
  rows.forEach(row => {
    const esp = String(row['Especie']||'').trim();
    const vari = String(row['Variedades']||'').trim();
    if (!esp || /\bspp\.?$/i.test(esp)) return;
    if (!_varPorEsp[esp]) _varPorEsp[esp] = new Set();
    if (vari) _varPorEsp[esp].add(vari);
  });
  if (_matFicha) {
    Object.keys(_varPorEsp).forEach(k => delete _varPorEsp[k]);
    Object.keys(_matFicha).forEach(esp => { if (!/\bspp\.?$/i.test(esp)) _varPorEsp[esp] = _matFicha[esp]; });
  }
  const especiesHtmlFicha = Object.entries(_varPorEsp).map(([esp, varsSet]) => {
    const vars = [...varsSet].join(', ') || '—';
    return `<div style="margin-bottom:4px"><i>${esc(esp)}</i> <span style="color:var(--g400)">— ${esc(vars)}</span></div>`;
  }).join('') || '<span style="color:var(--g400)">Sin especies registradas</span>';

  // Datos de resolución modificatoria (prórroga / cambio proveedor / otro),
  // si el registro tiene alguno de estos campos cargados.
  const modRes = String(first['Res. Modificacion']||'').trim();
  const modFecha = String(first['Fec. Mod.']||'').trim();
  const nuevaVigencia = String(first['Vigencia Final Hasta']||first['Prórroga']||'').trim();
  const hayModificatoria = modRes || modFecha || nuevaVigencia;

  const _fichaTit = `<span style="display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap">${res ? `Res. N° ${esc(res)}${yr?' / '+esc(yr):''}` : `Solicitud N° ${esc(sol)} (sin resolución)`}<span class="badge ${sc}">${esc(status)}</span></span>`;
  const html = `
    <div>
      ${_esAnulada(r) ? `<div class="anul-motivo-box" style="margin:0 0 16px">
        <div class="anul-motivo-lbl">Anulada · Motivo</div>
        <div class="anul-motivo-txt"${_motivoAnulacion(r)?'':' style="color:var(--err)"'}>${esc(_motivoAnulacion(r)||'Sin motivo registrado.')}</div>
      </div>` : ''}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">
        <div>
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--g400);margin:0 0 4px">Datos Generales</div>
          ${campo('Solicitud', sol)}
          ${campo('Fecha Solicitud', fmtDisplay(first['Fecha Solicitud']||''))}
          ${campo('Importador', (first['Importador']||'').trim())}
          ${campo('RUT', first['Rut']||'')}
          ${campo('Origen', first['Origen']||'')}
          ${campo('Proveedor', (first['Proveedor']||'').trim())}
          ${campo('Cubículo', _cubiculosDeFilas(rows).join(', '))}
          ${hayModificatoria ? `
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--gd);margin:14px 0 4px">Modificatoria</div>
          ${modRes ? campo('N° Res. Modificación', modRes) : ''}
          ${modFecha ? campo('Fecha Modificación', fmtDisplay(modFecha)) : ''}
          ${nuevaVigencia ? campo('Nueva Vigencia', fmtDisplay(nuevaVigencia)) : ''}` : ''}

          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--g400);margin:14px 0 4px">Fechas Clave</div>
          ${campo('Recibida', first['Recibida']||'')}
          ${campo('Fecha de Ingreso', fmtDisplay(first['Fecha de Ingreso']||''))}
          ${campo('Estado (Etapa III)', first['Estado']||'')}
          ${campo('Fecha Injertación / Plantación', fmtDisplay(first['Fecha Injertación']||''))}
          ${campo('Fecha Estimada Muestreo', fmtDisplay(first['Fecha Estimada Muestreo']||''))}
          ${campo('Fecha aprox. Levante', fmtDisplay(first['Fecha aprox. Levant.']||''))}

          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--g400);margin:14px 0 4px">Especies y Variedades</div>
          <div style="font-size:12px">${especiesHtmlFicha}</div>
        </div>

        <div>
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--g400);margin:0 0 8px">
            Pendientes críticos
          </div>
          <div style="max-height:150px;overflow-y:auto;border:1px solid var(--g100);border-radius:6px;padding:10px">
            ${pendientesHtml}
          </div>

          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--g400);margin:14px 0 8px">
            Avance del expediente
          </div>
          <div style="max-height:280px;overflow-y:auto;border:1px solid var(--g100);border-radius:6px;padding:10px">
            ${progresoHtml}
          </div>
        </div>
      </div>

      <div style="margin-top:18px;display:flex;gap:8px">
        <button class="btn btn-nv btn-sm" style="flex:1" onclick="cargarFichaPanel('${res}','${yr}','${sol}');cerrarModal()">Abrir registro completo</button>
        <button class="btn btn-gh btn-sm" onclick="abrirHistorialCompleto('${res}','${yr}','${sol}')"><svg class="ic" aria-hidden="true"><use href="#i-clock"/></svg>Historial completo</button>
        <button class="btn btn-gh btn-sm" onclick="cerrarModal()">Cerrar</button>
      </div>
    </div>`;

  abrirModal(html, { tituloHtml: _fichaTit, sub: String(r['Importador']||'').trim() });
}

function toTitleCase(str) {
  if(!str) return str;
  var keep={'spa':'SpA','s.a.':'S.A.','ltda.':'Ltda.','ltda':'Ltda.',
    'e.i.r.l.':'E.I.R.L.','eirl':'E.I.R.L.','s.a.s.':'S.A.S.'};
  var lower={'y':1,'de':1,'del':1,'la':1,'las':1,'los':1,'el':1,'en':1,'con':1,'para':1,'por':1};
  return str.split(/\s+/).map(function(w,i){
    var wl=w.toLowerCase();
    if(keep[wl]) return keep[wl];
    if(i>0&&lower[wl]) return wl;
    return wl.charAt(0).toUpperCase()+wl.slice(1);
  }).join(' ');
}
// ── FIELD CACHE — preserves manually-edited values across DOM re-renders ──
function cacheField(id) {
  var el=document.getElementById(id);
  if(!el) return;
  if(!window._fieldCache) window._fieldCache={};
  window._fieldCache[id]=el.value;
}
function getCached(id, liveVal) {
  if(window._fieldCache && window._fieldCache[id]!==undefined && window._fieldCache[id]!=='')
    return window._fieldCache[id];
  return liveVal||'';
}
function clearFieldCache() { window._fieldCache={}; }
// Si se ingresa Fecha Entrega, el registro quedó entregado: el desplegable
// "Status Final" (Etapa VII) se marca automáticamente como "Entregada",
// salvo que ya estuviera puesto así manualmente (no hace nada distinto).
// EXCEPCIÓN: si el Status ya es Destruida/Eliminada/Desistida (registrado vía
// el botón global de Destrucción/Eliminación), esa determinación es más
// específica y no debe pisarse solo porque exista una Fecha Entrega antigua
// de antes de la destrucción.
const _ESTADOS_DESTRUCCION = ['Destruida','Eliminada','Desistida'];
function autoStatusPorEntrega() {
  const fent = document.getElementById('f6-fent');
  const stat = document.getElementById('f6-stat');
  if (!fent || !stat) return;
  if (_ESTADOS_DESTRUCCION.includes(stat.value)) return;
  if (fent.value && stat.value !== 'Entregada') {
    stat.value = 'Entregada';
    cacheField('f6-stat');
    if (typeof updateStatusBadge === 'function') updateStatusBadge();
  }
}
