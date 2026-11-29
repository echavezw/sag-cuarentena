// ══════════════════════════════════════════════════════════════════
// SEGUIMIENTO GENERAL — espejo de la pestaña Seguimiento del portal de
// importadores, para todos los importadores. Solo lectura: usa gsData
// (Detalle), _matData (Material) y la pestaña HistorialEventos.
// La lógica de _sggArmarExpediente es copia de _segArmarExpediente del
// backend (Codigo.gs): si se cambia una, cambiar también la otra.
// ══════════════════════════════════════════════════════════════════
const SGG_ANIO_DEFECTO = 2024;
let _sggHist = null, _sggExp = [], _sggSel = null, _sggHit = '';
function _sggKey(x){ return (x.solicitud||'') + '|' + (x.resolucion||''); }

const SGG_TERMINALES = {
  'a destruir':  { etiqueta: 'A destruir',  hito: 'Material en proceso de destrucción' },
  'destruida':   { etiqueta: 'Destruida',   hito: 'Material destruido' },
  'no prosperó': { etiqueta: 'No prosperó', hito: 'Material no prosperó' },
  'no prospero': { etiqueta: 'No prosperó', hito: 'Material no prosperó' },
  'perdida':     { etiqueta: 'Perdida',     hito: 'Material perdido' }
};

const SGG_SOL_CERRADAS = {
  'anulada':   { etiqueta: 'Anulada',   hito: 'Solicitud anulada' },
  'rechazada': { etiqueta: 'Rechazada', hito: 'Solicitud no aprobada' },
  'cancelada': { etiqueta: 'Cancelada', hito: 'Solicitud cancelada' }
};

const SGG_ESTADO_DESTRUIDA_PI = 'no recibida/destruida en punto de ingreso';

function _sggMaterialTexto(rows, mat) {
  const f = rows[0];
  const especies = {}, varPorEsp = {};
  const agregar = function (esp, v) {
    esp = _sggS(esp).replace(/_/g, ' ').replace(/\s+/g, ' ');
    if (!esp) return;
    especies[esp] = true;
    v = _sggS(v);
    if (v) { varPorEsp[esp] = varPorEsp[esp] || {}; varPorEsp[esp][v] = true; }
  };
  rows.forEach(function (r) {
    const e = _sggS(r['Especie']), v = _sggS(r['Variedades']);
    if (e.indexOf(',') >= 0) {
      const le = e.split(',').map(_sggS).filter(Boolean);
      const lv = v.indexOf(',') >= 0 ? v.split(',').map(_sggS).filter(Boolean) : [];
      le.forEach(function (x, i) { agregar(x, lv.length === le.length ? lv[i] : ''); });
    } else agregar(e, v);
  });
  const lista = Object.keys(especies).sort(function (a, b) { return a.localeCompare(b); });
  if (!lista.length) return '';

  const matReg = _sggS(f['Res.']) ? mat.porRes[_sggS(f['Res.'])] : mat.porSol[_sggS(f['Solicitud'])];
  if (matReg) Object.keys(matReg).forEach(function (esp) {
    if (Object.keys(matReg[esp]).length) varPorEsp[esp] = matReg[esp];
  });

  const conteo = {};
  Object.keys(varPorEsp).forEach(function (esp) {
    const vals = Object.keys(varPorEsp[esp]);
    conteo[esp] = vals.length > 1 ? vals.length : (/^\d+$/.test(vals[0]) ? parseInt(vals[0], 10) : 1);
  });

  const porGenero = {};
  lista.forEach(function (esp) { const g = esp.split(' ')[0]; (porGenero[g] = porGenero[g] || []).push(esp); });
  Object.keys(porGenero).forEach(function (g) {
    if (porGenero[g].some(function (e) { return !/\bspp\.?$/i.test(e); }))
      porGenero[g] = porGenero[g].filter(function (e) { return !/\bspp\.?$/i.test(e); });
  });
  const partes = [];
  Object.keys(porGenero).sort(function (a, b) { return a.localeCompare(b); }).forEach(function (g) {
    porGenero[g].forEach(function (esp, i) {
      const suf = conteo[esp] !== undefined ? ' (' + conteo[esp] + ')' : '';
      partes.push(i === 0 ? esp + suf : g[0] + '. ' + esp.slice(g.length).trim() + suf);
    });
  });
  return partes.join('; ');
}

function _sggArmarExpediente(rows, hist, mat) {
  const f   = rows[0];
  const sol = _sggS(f['Solicitud']);
  const res = _sggS(f['Res.']);
  const status = _sggS(f['Status']);
  const statusL = status.toLowerCase();
  const estadoL = _sggS(f['Estado']).toLowerCase();

  // Eventos del expediente: por N° de solicitud; si el evento no la trae, por N° de
  // resolución desde el año de la resolución (los N° de resolución se repiten entre años).
  const anioRes = Number((_sggSoloFecha(f['Fecha Res.']) || '').slice(-4)) || 0;
  const eventos = hist.filter(function (h) {
    const hs = _sggS(h['Solicitud']), hr = _sggS(h['Res.']);
    if (sol && hs) return hs === sol;
    if (!res || hr !== res) return false;
    const anioEv = Number((_sggSoloFecha(h['Fecha Hora']) || '').slice(-4)) || 0;
    return !anioRes || !anioEv || anioEv >= anioRes;
  });

  // Hora desde HistorialEventos: primer evento del mismo día que calce con el patrón
  const conHora = function (fecha, patron) {
    const d = _sggSoloFecha(fecha);
    if (!d) return '';
    if (/\d{1,2}:\d{2}/.test(fecha)) return _sggS(fecha);
    const ev = eventos.find(function (e) {
      return _sggSoloFecha(e['Fecha Hora']) === d && (!patron || patron.test(_sggS(e['Tipo Evento'])));
    });
    return ev ? _sggS(ev['Fecha Hora']) : d;
  };
  const eventoFecha = function (patron) {
    const ev = eventos.filter(function (e) { return patron.test(_sggS(e['Tipo Evento'])); }).pop();
    return ev ? _sggS(ev['Fecha Hora']) : '';
  };

  const filasAn = rows.filter(function (r) { return _sggS(r['Análisis']) || _sggS(r['Patógenos']); });
  const tipos = filasAn.map(function (r) { return _sggS(r['Análisis']); })
    .filter(function (t, i, a) { return t && a.indexOf(t) === i; });

  // Un análisis cuenta como realizado solo con evidencia real: estado "Analizada" o Resultado
  // Negativo/Positivo (los marcadores "N/A" y "-" NO son resultado). "Sin síntomas" es la
  // observación sintomatológica y solo cuenta cuando el material ya está establecido.
  const _estab0 = !!_sggS(f['Fecha Injertación']) || estadoL === 'injertada' || estadoL === 'plantada';
  const esAnalizada = function (r) {
    const e = _sggS(r['Estado Análisis']).toLowerCase();
    const res = _sggS(r['Resultado']).toLowerCase();
    if (e === 'analizada' || /^(negativo|positivo)/.test(res)) return true;
    // "Sin síntomas" es solo una observación sintomatológica: NO se muestra como "Analizada".
    return false;
  };
  // Diagnóstico previo al ingreso a ECA (p. ej. inspección entomológica en el aeropuerto):
  // muestreo o informe con fecha anterior a la Fecha de Ingreso. No reemplaza al análisis final
  // en ECA, que sigue pendiente. Deja de aplicar cuando el expediente ya fue liberado/entregado.
  const _liberadoAn = ['Liberada', 'Terminada', 'Entregada'].some(function (k) {
    const n = _sggS(f[k]).toLowerCase(); return n === 'si' || n === 'sí' || !!_sggSoloFecha(n);
  });
  const esPre = function (r) {
    if (_liberadoAn) return false;
    const ing = _sggOrdenFecha(r['Fecha de Ingreso'] || f['Fecha de Ingreso']);
    if (!ing) return false;
    const inf = _sggOrdenFecha(r['Fecha Informe Fitosanitario']), mu = _sggOrdenFecha(r['Fecha muestreo/Indexaje']);
    return (inf > 0 && inf < ing) || (mu > 0 && mu < ing);
  };
  const _lugarPre = function (r) {
    const p = _sggS(r['Pto Ingreso']).toLowerCase();
    if (/camb|\bamb\b|arturo merino/.test(p)) return 'Aeropuerto AMB';
    if (p.indexOf('aeropuerto') >= 0) return 'Aeropuerto';
    return 'Punto de ingreso';
  };
  const filasAnE = filasAn.filter(function (r) { return !esPre(r); });
  // Tipos con diagnóstico previo pero sin análisis en ECA: el análisis final queda pendiente.
  const tiposSoloPre = tipos.filter(function (t) {
    const rt = filasAn.filter(function (r) { return _sggS(r['Análisis']) === t; });
    return rt.some(esPre) && !rt.some(function (r) { return !esPre(r); });
  });
  const totalAn = filasAnE.length + tiposSoloPre.length;
  const muestreadas = filasAnE.filter(function (r) { return _sggS(r['Fecha muestreo/Indexaje']) || _sggS(r['Fecha de envío']) ; });
  const analizadas  = filasAnE.filter(esAnalizada);
  const analisisCompleto = totalAn > 0 && analizadas.length === totalAn;
  const fechaMuestreo = _sggMinFecha(muestreadas.map(function (r) { return _sggS(r['Fecha muestreo/Indexaje']) || _sggS(r['Fecha de envío']); }));
  const fechaAnalisis = analisisCompleto ? _sggMaxFecha(filasAnE.map(function (r) { return _sggS(r['Fecha Informe Fitosanitario']); })) : '';

  // Estado visible por tipo de análisis — nunca se expone el resultado.
  const estadoFila = function (r) {
    const e = _sggS(r['Estado Análisis']).toLowerCase();
    if (esAnalizada(r)) return 'Analizada';
    if (e.indexOf('análisis') >= 0 || e.indexOf('analisis') >= 0 ||
        _sggS(r['Fecha muestreo/Indexaje']) || _sggS(r['Fecha de envío'])) return 'En análisis';
    return 'Pendiente';
  };
  const _agg = function (est) {
    return est.every(function (x) { return x === 'Analizada'; }) ? 'Analizada'
         : (est.some(function (x) { return x !== 'Pendiente'; }) ? 'En análisis' : 'Pendiente');
  };
  const estadoAnalisis = [];
  tipos.forEach(function (t) {
    const rt = filasAn.filter(function (r) { return _sggS(r['Análisis']) === t; });
    const pre = rt.filter(esPre), eca = rt.filter(function (r) { return !esPre(r); });
    if (pre.length) {
      estadoAnalisis.push({ tipo: t + ' (' + _lugarPre(pre[0]) + ')', estado: _agg(pre.map(estadoFila)) });
      estadoAnalisis.push({ tipo: t + ' (ECA)', estado: eca.length ? _agg(eca.map(estadoFila)) : 'Pendiente' });
    } else {
      estadoAnalisis.push({ tipo: t, estado: _agg(rt.map(estadoFila)) });
    }
  });


  // Afirmativo = 'Si'/'Sí' o una fecha (mismo criterio que isAfirmativo de index_v2)
  const afirm = function (v) { const n = _sggS(v).toLowerCase(); return n === 'si' || n === 'sí' || !!_sggSoloFecha(n); };
  const entregada = afirm(f['Entregada']);
  const liberada  = afirm(f['Liberada']) || afirm(f['Terminada']) || entregada;
  const resDestr  = _sggS(f['Res. Destrucción/Eliminación']);
  const fResDestr = _sggS(f['Fecha Res. Destrucción/Eliminación']);
  const parcial   = _sggS(f['Obs. Entrega Parcial']);

  const inj = _sggS(f['Fecha Injertación']);
  const establecido = !!inj || estadoL === 'injertada' || estadoL === 'plantada';
  const fechaIng = _sggS(f['Fecha de Ingreso']);
  const recibida = !!fechaIng || afirm(f['Recibida']);
  const fechaSol = _sggSoloFecha(f['Fecha Solicitud']) || _sggSoloFecha(f['Fecha Hora Envío']);
  const fechaRes = _sggSoloFecha(f['Fecha Res.']);

  // ── SPS por concepto ──
  // Análisis: con filas de análisis en el expediente (Etapa IV) se muestran los tipos que
  // tienen fila según su SPS y los demás como "No aplica". Sin filas todavía, se muestran
  // todos los tipos habituales como "Sin emitir" (Nematológico solo si el material trae raíz).
  // Estadía: "Sin emitir" hasta que se emita; "No aplica" solo cuando el material ya fue
  // liberado/entregado sin que se haya emitido SPS de estadía.
  // SPS con CORE/Factura = pagado; sin CORE = pendiente.
  const primero = function (lista, campo) {
    for (let i = 0; i < lista.length; i++) { const v = _sggS(lista[i][campo]); if (v) return v; }
    return '';
  };
  // "n/a", "no aplica", "-" en SPS = no se cobra (p. ej. análisis interno): se trata como No aplica.
  const esNA = function (v) { return /^(n\/?a|no aplica|no requerido|destrucci[oó]n|-+|—)$/i.test(_sggS(v)); };
  const numeroValido = function (lista, campo) {
    for (let i = 0; i < lista.length; i++) { const v = _sggS(lista[i][campo]); if (v && !esNA(v)) return v; }
    return '';
  };
  const _sinTilde = function (s) { return _sggS(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  const tiposBase = ['Virologico', 'Micologico', 'Bacteriologico', 'Fitoplasma', 'Entomologico'];
  const conRaiz = rows.some(function (r) { const t = _sinTilde(r['Tipo Material']); return t.indexOf('raiz') >= 0 && t.indexOf('sin raiz') < 0; });
  if (conRaiz) tiposBase.push('Nematologico');
  const _tipoKey = function (t) { return _sinTilde(t).replace(/[^a-z]/g, ''); };
  const tiposKeys = tipos.map(_tipoKey);
  const catalogo = tipos.length
    ? tipos.concat(['Virologico', 'Micologico', 'Bacteriologico', 'Fitoplasma', 'Entomologico', 'Nematologico']
        .filter(function (t) { return tiposKeys.indexOf(_tipoKey(t)) < 0; }))
    : tiposBase;
  const sps = catalogo.map(function (t) {
    const fr = filasAn.filter(function (r) { return _tipoKey(r['Análisis']) === _tipoKey(t); });
    if (!fr.length) {
      return { concepto: 'Análisis ' + t, numero: '', fechaEmision: '', estado: tipos.length ? 'no_aplica' : 'sin_emitir' };
    }
    const n = numeroValido(fr, 'SPS análisis');
    if (!n && fr.some(function (r) { return esNA(r['SPS análisis']); })) {
      return { concepto: 'Análisis ' + t, numero: '', fechaEmision: '', estado: 'no_aplica' };   // SPS "n/a": no se cobra → no se informa
    }
    // Fecha de emisión: real = muestreo/envío (la SPS se emite una vez tomada la muestra);
    // estimada = Fecha Estimada Muestreo (automática o manual). Se toma la más próxima del tipo.
    const fReal = _sggMinFecha(fr.map(function (r) { return _sggS(r['Fecha muestreo/Indexaje']) || _sggS(r['Fecha de envío']); }));
    const fEst  = _sggMinFecha(fr.map(function (r) { return _sggS(r['Fecha Estimada Muestreo']); }));
    return { concepto: 'Análisis ' + t, numero: n, fechaEmision: _sggFmtAviso(primero(fr, 'Fecha Aviso SPS')),
             fechaEmi: fReal || fEst, fechaEmiReal: !!fReal,
             estado: !n ? 'sin_emitir' : (primero(fr, 'CORE/Factura') ? 'pagado' : 'pendiente') };
  });
  const spsEst = numeroValido(rows, 'SPS estadía');
  const _estadiaNA = !spsEst && rows.some(function (r) { return esNA(r['SPS estadía']); });
  const _afirmS = function (v) { const n = _sggS(v).toLowerCase(); return n === 'si' || n === 'sí' || !!_sggSoloFecha(n); };
  const _yaLiberado = _afirmS(f['Liberada']) || _afirmS(f['Terminada']) || _afirmS(f['Entregada']);
  // Estadía: se emite al término de la cuarentena = Fecha Injertación + 12 meses (calculada).
  const _injD = _sggSoloFecha(inj);
  let _fEstadia = '';
  if (_injD) { const q = _injD.split('-'); const dd = new Date(Number(q[2]) + 1, Number(q[1]) - 1, Number(q[0])); _fEstadia = ('0' + dd.getDate()).slice(-2) + '-' + ('0' + (dd.getMonth() + 1)).slice(-2) + '-' + dd.getFullYear(); }
  sps.push({ concepto: 'Estadía', numero: spsEst, fechaEmision: _sggFmtAviso(primero(rows, 'Fecha Aviso SPS Estadía')),
             fechaEmi: _fEstadia, fechaEmiReal: false,
             estado: spsEst ? (primero(rows, 'CORE/Factura3') ? 'pagado' : 'pendiente') : ((_yaLiberado || _estadiaNA) ? 'no_aplica' : 'sin_emitir') });

  const spsPendientes = sps.filter(function (s) { return s.estado === 'pendiente'; }).length;
  // La Estadía sin emitir NO bloquea el pago/liberación (se emite recién al cumplirse el plazo).
  const spsTodoPagado = tipos.length > 0 && sps.every(function (s) {
    return s.estado === 'pagado' || s.estado === 'no_aplica' || (s.concepto === 'Estadía' && s.estado === 'sin_emitir');
  });

  const hitos = [];
  const hito = function (clave, titulo, fecha, hecho, detalle, items) {
    hitos.push({ clave: clave, titulo: titulo, fecha: fecha || '', hecho: !!hecho, detalle: detalle || '', items: items || [] });
  };

  hito('solicitud', 'Solicitud recibida',
    _sggS(f['Fecha Hora Envío']) || conHora(_sggS(f['Fecha Solicitud']), /recibida|pend/i), true);
  const aprob = eventos.find(function (e) { return /^aprobada$/i.test(_sggS(e['Tipo Evento'])); });
  if (aprob || res || /aprobada/.test(statusL)) hito('aprobada', 'Solicitud aprobada', aprob ? _sggS(aprob['Fecha Hora']) : '', true);
  // Vigencia de la Res. de ingreso y, si existe, de su modificatoria (dd-mm-aaaa)
  let detVig = '';
  if (res) {
    const _vd = _sggSoloFecha(f['Vigencia Desde']);
    let _vOrig = '';
    if (_vd) { const p = _vd.split('-'); const d = new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]) + 30);
      _vOrig = ('0' + d.getDate()).slice(-2) + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + d.getFullYear(); }
    const _modRaw = _sggS(f['Res. Modificacion']);
    const _modFec = _sggSoloFecha(f['Fec. Mod.']);
    const _modVig = _sggSoloFecha(f['Vigencia Final Hasta']) || _sggSoloFecha(f['Prórroga']);
    const _modNum = _modRaw ? (/[\/-]\s*\d{4}\s*$/.test(_modRaw) || !_modFec ? _modRaw : _modRaw + '/' + _modFec.slice(-4)) : '';
    const _vfd = _sggSoloFecha(f['Vigencia Final Desde']);
    const _rango = function (d, h) { return d && h ? 'desde ' + d + ' hasta ' + h : (h ? 'hasta ' + h : (d ? 'desde ' + d : '')); };
    if (_modNum || _modVig) {
      const l = [];
      if (_vOrig) l.push('Vigente ' + _rango(_vd, _vOrig));
      l.push((_modNum ? 'Modificada por Res. N° ' + _modNum : 'Prorrogada') + ((_vfd || _modVig) ? ' · vigente ' + _rango(_vfd, _modVig) : ''));
      detVig = l.join('\n');
    } else {
      const _v = _vOrig || _sggPlazoVigencia(f);
      if (_v) detVig = 'Vigente ' + _rango(_vd, _v);
    }
  }
  hito('resolucion', res ? 'Resolución de ingreso N° ' + res + ' emitida' : 'Resolución de ingreso',
    res ? conHora(_sggS(f['Fecha Res.']), /firmada/i) : '', !!res, detVig);
  hito('ingreso', 'Material recibido en ECA', conHora(fechaIng, /recibida/i), recibida);
  hito('establecimiento', 'Injertación / plantación', conHora(inj, /establec|injert|plant|muestrear|análisis/i), establecido);
  // Muestreos reprogramados (pendientes): uno por tipo de análisis con su nueva fecha y motivo
  const _postSeen = {};
  const _postLineas = [];
  rows.forEach(function (r) {
    const mot = _sggS(r['Motivo Postergación Muestreo']);
    if (!mot || _sggS(r['Fecha muestreo/Indexaje'])) return;
    const an = _sggS(r['Análisis']) || 'Análisis';
    if (_postSeen[an]) return; _postSeen[an] = 1;
    const nf = _sggSoloFecha(r['Fecha Estimada Muestreo']);
    _postLineas.push('Muestreo ' + an.toLowerCase() + ' reprogramado' + (nf ? ' al ' + nf : '') + ' · ' + mot);
  });
  hito('muestreo', 'Muestreo', fechaMuestreo, totalAn > 0 && muestreadas.length === totalAn,
    [totalAn ? muestreadas.length + '/' + totalAn + ' muestreados' : ''].concat(_postLineas).filter(Boolean).join('\n'));
  hito('analisis', 'Análisis de laboratorio', fechaAnalisis, analisisCompleto, '', estadoAnalisis);
  hito('pago', 'Pago SPS', '', spsTodoPagado, spsPendientes ? spsPendientes + ' pendiente(s) de pago' : '');
  if (resDestr) hito('eliminacion', 'Resolución de destrucción/eliminación N° ' + resDestr, fResDestr, true,
    'Aplica al material indicado en la resolución');
  hito('liberacion', 'Liberación (Res. de término)', conHora(_sggS(f['Fecha Res.4']), /término|termino|retiro/i), liberada);
  const fechaEntrega = _sggSoloFecha(f['Entregada']) ? _sggS(f['Entregada']) : '';
  if (parcial) {
    hito('entrega_parcial', 'Entrega parcial', fechaEntrega, true, 'Variedades pendientes: ' + parcial);
    hito('entrega', 'Entrega de variedades pendientes', '', false, 'Sujeta a resolución complementaria');
  } else {
    hito('entrega', 'Retiro del material', fechaEntrega, entregada);
  }

  const pasos = ['Solicitud', 'Resolución', 'Ingreso ECA', 'Establecimiento', 'Análisis', 'Pago SPS', 'Liberación'];
  let paso, etiqueta, tono, cierre = null;

  // ── Cierres (prioridad absoluta, igual que index_v2) ──
  const term = SGG_TERMINALES[statusL];
  const solCerrada = !res ? SGG_SOL_CERRADAS[statusL] : null;
  const vencida = res && !recibida && _sggResolucionVencida(f);
  if (term) {
    cierre = (statusL === 'destruida' && estadoL === SGG_ESTADO_DESTRUIDA_PI)
      ? { etiqueta: 'No recibida – destruida en punto de ingreso',
          hito: 'Material destruido en punto de ingreso (no ingresó a ECA)', patron: /destru/i }
      : { etiqueta: term.etiqueta, hito: term.hito, patron: new RegExp(term.etiqueta, 'i') };
  } else if (!recibida && estadoL === SGG_ESTADO_DESTRUIDA_PI) {
    cierre = { etiqueta: 'No recibida – destruida en punto de ingreso',
               hito: 'Material destruido en punto de ingreso (no ingresó a ECA)', patron: /destru/i };
  } else if (solCerrada) {
    cierre = { etiqueta: solCerrada.etiqueta, hito: solCerrada.hito, patron: new RegExp(solCerrada.etiqueta, 'i') };
  } else if (vencida) {
    cierre = { etiqueta: 'Resolución vencida – no ingresó', hito: 'Resolución vencida sin ingreso del material',
               patron: /vencida/i, fecha: _sggPlazoVigencia(f) };
  }

  if (cierre) {
    // Solo quedan los hitos cumplidos + el hito de cierre
    const cumplidos = hitos.filter(function (h) { return h.hecho && h.clave !== 'pago' && !(term && h.clave === 'eliminacion'); });
    hitos.length = 0;
    cumplidos.forEach(function (h) { hitos.push(h); });
    const motAnul = statusL === 'anulada' ? (rows.map(function (x) { return _sggS(x['Motivo Anulación']); }).find(Boolean) || '') : '';
    hito('cierre', cierre.hito, cierre.fecha || (term && resDestr ? fResDestr : '') || eventoFecha(cierre.patron), true,
      motAnul ? 'Motivo: ' + motAnul : '');
    paso = -1; etiqueta = cierre.etiqueta; tono = 'gris';
  } else if (parcial && (entregada || liberada)) {
    paso = 6; etiqueta = 'Entrega parcial'; tono = 'alerta';
  } else if (entregada) {
    paso = 7; etiqueta = 'Entregada'; tono = 'ok';
  } else if (liberada) {
    paso = 6; etiqueta = 'Lista para retiro'; tono = 'ok';
  } else if (!res) {
    paso = 1; tono = 'curso';
    etiqueta = /aprobada|firma/.test(statusL + ' ' + _sggS(f['Estado Res.']).toLowerCase()) ? 'En trámite de resolución' : 'Solicitud en revisión';
  } else if (!recibida) {
    const plazo = _sggPlazoVigencia(f), dias = plazo ? _sggDiasHasta(plazo) : null;
    paso = 2; tono = (dias !== null && dias <= 5) ? 'alerta' : 'curso';
    etiqueta = tono === 'alerta' ? 'Pendiente de ingreso – resolución por vencer' : 'Pendiente de ingreso a ECA';
  } else if (!establecido) {
    paso = 3; etiqueta = 'Recibida en ECA'; tono = 'curso';
  } else if (!analisisCompleto) {
    paso = 4; etiqueta = muestreadas.length ? 'En análisis' : 'En establecimiento'; tono = 'curso';
  } else if (spsPendientes) {
    paso = 5; etiqueta = 'Pendiente pago SPS'; tono = 'alerta';
  } else if (!spsTodoPagado) {
    paso = 5; etiqueta = 'Análisis completo – SPS por emitir'; tono = 'curso';
  } else {
    paso = 6; etiqueta = 'En proceso de liberación'; tono = 'curso';
  }

  return {
    solicitud: sol, resolucion: res,
    fechaSolicitud: fechaSol, fechaResolucion: fechaRes,
    material: _sggMaterialTexto(rows, mat),
    pasos: pasos, paso: paso, etiqueta: etiqueta, tono: tono,
    spsPendientes: spsPendientes, hitos: hitos, sps: (cierre && !tipos.length) ? [] : sps,
    spsProvisorio: !cierre && !_liberadoAn && !entregada && muestreadas.length === 0,
    entregaParcial: parcial,
    motivoAnulacion: statusL === 'anulada' ? (rows.map(function (x) { return _sggS(x['Motivo Anulación']); }).find(Boolean) || '') : '',
    orden: _sggOrdenFecha(fechaRes || fechaSol || fechaIng),
    nSol: Number(sol) || 0,
    nRes: Number(String(res).replace(/\D.*$/, '')) || 0
  };
}

function _sggS(v) { return String(v == null ? '' : v).trim(); }

function _sggSoloFecha(s) {
  const t = _sggS(s);
  let m = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return ('0' + m[3]).slice(-2) + '-' + ('0' + m[2]).slice(-2) + '-' + m[1];
  m = t.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/);
  if (m) return ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2) + '-' + m[3];
  m = t.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2})\b/);
  if (m) return ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2) + '-20' + m[3];
  return '';
}

function _sggOrdenFecha(s) { const d = _sggSoloFecha(s); if (!d) return 0; const p = d.split('-'); return Number(p[2] + p[1] + p[0]); }

function _sggMinFecha(arr) { const f = arr.filter(_sggSoloFecha); return f.length ? f.reduce(function (a, b) { return _sggOrdenFecha(a) <= _sggOrdenFecha(b) ? a : b; }) : ''; }

function _sggMaxFecha(arr) { const f = arr.filter(_sggSoloFecha); return f.length ? f.reduce(function (a, b) { return _sggOrdenFecha(a) >= _sggOrdenFecha(b) ? a : b; }) : ''; }

function _sggAnioExpediente(f) {
  const d = _sggSoloFecha(f['Fecha Solicitud']) || _sggSoloFecha(f['Fecha Hora Envío']) ||
            _sggSoloFecha(f['Fecha Res.']) || _sggSoloFecha(f['Fecha de Ingreso']);
  if (d) return Number(d.slice(-4));
  const a = Number(_sggS(f['Año de Ingreso']) || _sggS(f['Año']));
  return a || 0;
}

function _sggPlazoVigencia(f) {
  const cands = [];
  const desde = _sggSoloFecha(f['Vigencia Desde']);
  if (desde) {
    const p = desde.split('-'); const d = new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]) + 30);
    cands.push(('0' + d.getDate()).slice(-2) + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + d.getFullYear());
  }
  ['Vigencia Final Hasta', 'Prórroga', 'Fec. Mod.'].forEach(function (c) { const x = _sggSoloFecha(f[c]); if (x) cands.push(x); });
  if (!cands.length) return '';
  return cands.reduce(function (a, b) { return _sggOrdenFecha(a) >= _sggOrdenFecha(b) ? a : b; });
}

function _sggDiasHasta(fecha) {
  const p = _sggSoloFecha(fecha).split('-'); if (p.length < 3) return null;
  const d = new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  return Math.round((d - hoy) / 86400000);
}

function _sggResolucionVencida(f) {
  const plazo = _sggPlazoVigencia(f);
  return !!plazo && _sggDiasHasta(plazo) < 0;
}

// Fecha Aviso SPS puede venir como texto ISO (2026-09-22T18:05:00Z)
function _sggFmtAviso(s) {
  const t = _sggS(s); if (!t) return '';
  if (!/T\d/.test(t)) return t;
  const d = new Date(t);
  if (isNaN(d)) return t;
  const p = function (n) { return ('0' + n).slice(-2); };
  return p(d.getDate()) + '-' + p(d.getMonth() + 1) + '-' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}


// Material (una fila por variedad) indexado por Res. o por Solicitud sin Res.
// ── Aislamiento entre importadores (igual que el portal) ──────────────────────
// Los N° de Solicitud/Resolución pueden repetirse entre importadores (ej. Sol. 253): se calcula
// qué RUT usa cada N° y, si es compartido, solo se acepta el registro cuando el nombre coincide.
function _sggRutN(v) { return String(v == null ? '' : v).replace(/[^0-9kK]/g, '').toUpperCase(); }
let _sggNameRut = {};
function _sggNomKey(v) { return String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
// Filas sin Rut: se asignan al RUT que ese mismo nombre de importador usa en el resto de la planilla.
function _sggMapaNombreRut() {
  const c = {};
  (Array.isArray(gsData) ? gsData : []).forEach(function (r) {
    const rut = _sggRutN(r['Rut']), nm = _sggNomKey(r['Importador']);
    if (!rut || !nm) return;
    (c[nm] = c[nm] || {})[rut] = (c[nm][rut] || 0) + 1;
  });
  _sggNameRut = {};
  Object.keys(c).forEach(function (nm) {
    _sggNameRut[nm] = Object.keys(c[nm]).sort(function (a, b) { return c[nm][b] - c[nm][a]; })[0];
  });
}
function _sggRutDe(r) { return _sggRutN(r['Rut']) || _sggNameRut[_sggNomKey(r['Importador'])] || ''; }
function _sggPropietarios() {
  const out = { sol: {}, res: {} };
  (Array.isArray(gsData) ? gsData : []).forEach(function (r) {
    const rut = _sggRutDe(r); if (!rut) return;
    const so = _sggS(r['Solicitud']), re = _sggS(r['Res.']);
    if (so) (out.sol[so] = out.sol[so] || {})[rut] = true;
    if (re) (out.res[re] = out.res[re] || {})[rut] = true;
  });
  return out;
}
function _sggNombreTokens(v) {
  const stop = { sa:1, spa:1, ltda:1, limitada:1, chile:1, de:1, del:1, y:1, la:1, los:1, las:1, vivero:1, viveros:1, eirl:1, agricola:1, agricolas:1 };
  return String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/\s*&\s*/g, '').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(function (x) { return x && !stop[x]; });
}
function _sggMismoImportador(a, b) {
  const ta = _sggNombreTokens(a), tb = _sggNombreTokens(b);
  if (!ta.length || !tb.length) return false;
  let inter = 0; ta.forEach(function (x) { if (tb.indexOf(x) >= 0) inter++; });
  return inter >= 1 && inter / Math.min(ta.length, tb.length) >= 0.5;
}
function _sggPermitido(prop, tipo, num, nombreEv, rutN, nombres) {
  const set = prop[tipo][num];
  if (!set || !set[rutN]) return false;
  if (Object.keys(set).length < 2) return true;
  return nombres.some(function (nm) { return _sggMismoImportador(nombreEv, nm); });
}

function _sggMaterialIndex(primerasFilas, prop, rutN, nombres) {
  const out = { porRes: {}, porSol: {} };
  const res = {}, sol = {};
  primerasFilas.forEach(function (f) {
    if (_sggS(f['Res.'])) res[_sggS(f['Res.'])] = true; else if (_sggS(f['Solicitud'])) sol[_sggS(f['Solicitud'])] = true;
  });
  (typeof _matData !== 'undefined' ? _matData : []).forEach(function (m) {
    const r = _sggS(m['Res.']), s = _sggS(m['Solicitud']);
    const nomMat = _sggS(m['Importador']);
    let destino = null;
    if (r && res[r]) { if (_sggPermitido(prop, 'res', r, nomMat, rutN, nombres)) destino = out.porRes[r] = out.porRes[r] || {}; }
    else if (!r && s && sol[s]) { if (_sggPermitido(prop, 'sol', s, nomMat, rutN, nombres)) destino = out.porSol[s] = out.porSol[s] || {}; }
    if (!destino) return;
    const esp = _sggS(m['Especie']).replace(/_/g, ' ').replace(/\s+/g, ' ');
    if (!esp) return;
    destino[esp] = destino[esp] || {};
    const v = _sggS(m['Variedad']);
    if (v) destino[esp][v] = true;
  });
  return out;
}

async function _sggLeerHistorial() {
  try {
    const vals = await fetchSheetRows(typeof SHEET_HISTORIAL !== 'undefined' ? SHEET_HISTORIAL : 'HistorialEventos');
    if (!vals || vals.length < 2) return [];
    const h = vals[0].map(function (x) { return String(x).trim(); });
    return vals.slice(1).map(function (fila) { const o = {}; h.forEach(function (c, i) { o[c] = fila[i] || ''; }); return o; });
  } catch (e) { console.error('Seguimiento General: no se pudo leer HistorialEventos', e); return []; }
}

// Construye todos los expedientes (todos los importadores); el filtro de años se aplica al renderizar
async function sggCargar(forzar) {
  const box = document.getElementById('sggContenido');
  if (!box) return;
  if (!Array.isArray(gsData) || !gsData.length) {
    box.innerHTML = '<div class="sgg-vacio">Aún no hay datos cargados. Conéctese a la planilla y presione Actualizar.</div>';
    return;
  }
  box.innerHTML = '<div class="sgg-vacio">Cargando seguimiento…</div>';
  if (forzar || !_sggHist) _sggHist = await _sggLeerHistorial();

  // Índice de eventos por Solicitud y por Res. (evita recorrer todo el historial por expediente)
  const evSol = {}, evRes = {};
  _sggHist.forEach(function (h) {
    const s = _sggS(h['Solicitud']), r = _sggS(h['Res.']);
    if (s) (evSol[s] = evSol[s] || []).push(h);
    if (r) (evRes[r] = evRes[r] || []).push(h);
  });

  _sggMapaNombreRut();
  const grupos = {};
  gsData.forEach(function (r) {
    const sol = _sggS(r['Solicitud']), res = _sggS(r['Res.']);
    let k = '';
    const _rk = _sggRutDe(r);   // un mismo N° de Solicitud/Res. puede pertenecer a otro importador
    if (sol) k = 'SOL:' + sol + '|' + _rk;
    else if (res) k = 'RES:' + res + '|' + (_sggSoloFecha(r['Fecha Res.']) || '').slice(-4) + '|' + _rk;
    if (!k) return;
    (grupos[k] = grupos[k] || []).push(r);
  });
  // Una misma solicitud puede tener más de una resolución (p. ej. 1167 y 1168 bajo la Sol. 253):
  // cada resolución es un expediente propio; las filas sin Res. quedan con la primera.
  Object.keys(grupos).forEach(function (k) {
    if (k.indexOf('SOL:') !== 0) return;
    const rs = grupos[k].map(function (r) { return _sggS(r['Res.']); }).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
    if (rs.length < 2) return;
    const filas = grupos[k]; delete grupos[k];
    filas.forEach(function (r) {
      const rr = _sggS(r['Res.']) || rs[0];
      const kk = k + '|RES:' + rr;
      (grupos[kk] = grupos[kk] || []).push(r);
    });
  });
  const claves = Object.keys(grupos).filter(function (k) {
    return !/sol\. en env[ií]o/i.test(_sggS(grupos[k][0]['Status']));
  });
  const prop = _sggPropietarios();
  const claveImp = function (k) { return _sggRutDe(grupos[k][0]) || ('N:' + _sggNomKey(grupos[k][0]['Importador'])); };
  const nombresPorImp = {}, clavesPorImp = {};
  claves.forEach(function (k) {
    const ik = claveImp(k);
    (clavesPorImp[ik] = clavesPorImp[ik] || []).push(k);
    grupos[k].forEach(function (r) { const nm = _sggS(r['Importador']); if (nm) (nombresPorImp[ik] = nombresPorImp[ik] || {})[nm] = true; });
  });
  const matPorImp = {};
  Object.keys(clavesPorImp).forEach(function (ik) {
    matPorImp[ik] = _sggMaterialIndex(clavesPorImp[ik].map(function (k) { return grupos[k][0]; }), prop, ik, Object.keys(nombresPorImp[ik] || {}));
  });

  _sggExp = claves.map(function (k) {
    const rows = grupos[k], f = rows[0];
    const sol = _sggS(f['Solicitud']), res = _sggS(f['Res.']);
    const ik = claveImp(k), nombresImp = Object.keys(nombresPorImp[ik] || {});
    const evBruto = (sol ? (evSol[sol] || []) : []).concat(res ? (evRes[res] || []) : []);
    const ev = evBruto.filter(function (e) {
      const es = _sggS(e['Solicitud']), er = _sggS(e['Res.']);
      if (es) {
        if (_sggPermitido(prop, 'sol', es, e['Importador'], ik, nombresImp)) return true;
        const rs = er && prop.res[er];
        return !!(prop.sol[es] && prop.sol[es][ik] && rs && rs[ik] && Object.keys(rs).length === 1);
      }
      if (er) return _sggPermitido(prop, 'res', er, e['Importador'], ik, nombresImp);
      return false;
    });
    const x = _sggArmarExpediente(rows, ev, matPorImp[ik]);
    x.importador = _sggS(f['Importador']) || _sggS(f['Rut']);
    x.impKey = _sggRutDe(f) || ('N:' + _sggNomKey(x.importador));
    x.anio = _sggAnioExpediente(f);
    return x;
  });
  _sggExp.sort(function (a, b) { return (b.orden - a.orden) || (b.nRes - a.nRes) || (b.nSol - a.nSol); });
  _sggSel = null;
  _sggPoblarAnios();
  _sggPoblarImportadores();
  sggRender();
}

// Selector de importador (solo lectura): filtra la lista y el detalle por RUT.
function _sggPoblarImportadores() {
  const sel = document.getElementById('sgg-imp');
  if (!sel) return;
  const previo = sel.value;
  const cuenta = {}, mapa = {};
  _sggExp.forEach(function (x) {
    if (!x.impKey) return;
    const nm = _sggS(x.importador) || '(Sin importador)';
    (cuenta[x.impKey] = cuenta[x.impKey] || {})[nm] = (cuenta[x.impKey][nm] || 0) + 1;
  });
  Object.keys(cuenta).forEach(function (k) {
    mapa[k] = Object.keys(cuenta[k]).sort(function (a, b) { return cuenta[k][b] - cuenta[k][a]; })[0];
  });
  const claves = Object.keys(mapa).sort(function (a, b) { return mapa[a].localeCompare(mapa[b], 'es'); });
  sel.innerHTML = '<option value="">Todos los importadores</option>' +
    claves.map(function (k) { return '<option value="' + _sggE(k) + '">' + _sggE(mapa[k]) + '</option>'; }).join('');
  sel.value = (previo && mapa[previo]) ? previo : '';
}

function _sggPoblarAnios() {
  const selD = document.getElementById('sgg-desde'), selH = document.getElementById('sgg-hasta');
  const actual = new Date().getFullYear();
  const anios = _sggExp.map(function (x) { return x.anio; }).filter(function (a) { return a >= 2000 && a <= actual + 1; });
  const min = anios.length ? Math.min.apply(null, anios) : SGG_ANIO_DEFECTO;
  const max = Math.max(actual, anios.length ? Math.max.apply(null, anios) : actual);
  let _cfgD = null; try { _cfgD = parseInt(localStorage.getItem('eca_anio_desde')||'', 10) || null; } catch(e) {}
  const d0 = selD.value ? Number(selD.value) : (_cfgD || SGG_ANIO_DEFECTO);
  const h0 = selH.value ? Number(selH.value) : max;
  let opts = '';
  for (let a = max; a >= min; a--) opts += '<option value="' + a + '">' + a + '</option>';
  selD.innerHTML = opts; selH.innerHTML = opts;
  selD.value = String(Math.max(min, Math.min(d0, max)));
  selH.value = String(Math.max(min, Math.min(h0, max)));
}

function _sggE(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

function _sggPagoBadge(x){
  const hayEmitidos = x.sps.some(function(s){ return s.estado === 'pagado' || s.estado === 'pendiente'; });
  if(!hayEmitidos && (x.tono === 'gris' || x.tono === 'ok')) return '<span style="color:#999">—</span>';
  const emit = x.sps.filter(function(s){ return s.estado !== 'no_aplica' && !(s.concepto === 'Estadía' && s.estado === 'sin_emitir'); });
  if(x.spsPendientes) return '<span class="sgg-b alerta">Pendiente pago</span>';
  if(emit.length && emit.every(function(s){ return s.estado === 'pagado'; })) return '<span class="sgg-b ok">Pagado</span>';
  if(emit.some(function(s){ return s.estado === 'pagado'; })) return '<span class="sgg-b curso">Pago parcial</span>';
  return '<span class="sgg-b gris">Sin emitir</span>';
}

function _sggVisibles(){
  let d = Number(document.getElementById('sgg-desde').value) || SGG_ANIO_DEFECTO;
  let h = Number(document.getElementById('sgg-hasta').value) || new Date().getFullYear();
  if (d > h) { const t = d; d = h; h = t; }
  const selI = document.getElementById('sgg-imp');
  const imp = selI ? selI.value : '';
  const q = _sggNomKey((document.getElementById('sgg-q')||{}).value||'');
  if (q) {
    const num = /^\d+$/.test(q), terms = q.split(' ');
    return _sggExp.filter(function (x) {
      if (imp && x.impKey !== imp) return false;
      if (num) return String(x.resolucion) === q || String(x.solicitud) === q;
      const t = _sggNomKey([x.resolucion, x.solicitud, x.importador, x.material, x.etiqueta].join(' '));
      return terms.every(function (w) { return t.indexOf(w) >= 0; });
    });
  }
  return _sggExp.filter(function (x) { return x.anio >= d && x.anio <= h && (!imp || x.impKey === imp); });
}

let _sggQT = null;
function _sggBuscarDiferido(){ clearTimeout(_sggQT); _sggQT = setTimeout(function(){ _sggSel = null; _sggHit = ''; sggRender(); }, 200); }

function sggRender(){
  const box = document.getElementById('sggContenido');
  if (!box) return;
  const ex = _sggVisibles();
  if (_sggSel !== null && !ex[_sggSel]) _sggSel = null;
  const enCurso = ex.filter(function(x){ return x.tono === 'curso' || x.tono === 'alerta'; }).length;
  const porPagar = ex.reduce(function(a, x){ return a + (x.spsPendientes || 0); }, 0);
  const retiro = ex.filter(function(x){ return x.etiqueta === 'Lista para retiro'; }).length;
  const p = function (n) { return ('0' + n).slice(-2); };
  const ahora = new Date();
  const act = p(ahora.getDate()) + '-' + p(ahora.getMonth() + 1) + '-' + ahora.getFullYear() + ' ' + p(ahora.getHours()) + ':' + p(ahora.getMinutes());

  let h = '<div class="sgg-kpis">' +
    '<div class="sgg-kpi"><div class="sgg-l">En curso</div><div class="sgg-v">' + enCurso + '</div></div>' +
    '<div class="sgg-kpi"><div class="sgg-l">SPS por pagar</div><div class="sgg-v" style="color:' + (porPagar ? '#B45309' : 'inherit') + '">' + porPagar + '</div></div>' +
    '<div class="sgg-kpi"><div class="sgg-l">Listas para retiro</div><div class="sgg-v" style="color:' + (retiro ? '#1E7A4C' : 'inherit') + '">' + retiro + '</div></div>' +
    '<div class="sgg-kpi"><div class="sgg-l">Actualizado</div><div style="font-size:14px;font-weight:500;padding-top:6px">' + act +
      '<a class="sgg-link" onclick="sggCargar(true)">Actualizar</a></div></div></div>';

  if(!ex.length){
    box.innerHTML = h + '<div class="sgg-card"><div class="sgg-vacio">' + ((document.getElementById('sgg-q')||{}).value ? 'Sin resultados para la búsqueda.' : 'No hay cuarentenas en el rango de años seleccionado.') + '</div></div>';
    sggActualizarFlecha();
    return;
  }

  h += '<div class="sgg-card" style="padding:0;overflow-x:auto"><table class="sgg-list"><thead><tr>' +
    '<th>Solicitud / Resolución</th><th>Importador</th><th>Material</th><th>Etapa actual</th><th>Pago SPS</th></tr></thead><tbody>';
  ex.forEach(function(x, i){
    const abierta = i === _sggSel;
    h += '<tr class="fila' + (abierta ? ' sel' : '') + (_sggKey(x) === _sggHit ? ' hit' : '') + '" id="sggFila' + i + '" tabindex="0" aria-expanded="' + abierta + '" onclick="sggSel(' + i + ')" onkeydown="if(event.key===\'Enter\')sggSel(' + i + ')">' +
      '<td>' + (x.resolucion
          ? '<strong>Res. ' + _sggE(x.resolucion) + '</strong> <span class="sgg-fecha">' + _sggE(x.fechaResolucion) + '</span>' +
            '<div class="sgg-fecha">Sol. ' + _sggE(x.solicitud) + (x.fechaSolicitud ? ' · ' + _sggE(x.fechaSolicitud) : '') + '</div>'
          : '<strong>Sol. ' + _sggE(x.solicitud) + '</strong> <span class="sgg-fecha">' + _sggE(x.fechaSolicitud) + '</span>') + '</td>' +
      '<td>' + _sggE(x.importador) + '</td>' +
      '<td>' + _sggE(x.material) + '</td>' +
      '<td><span class="sgg-b ' + x.tono + '">' + _sggE(x.etiqueta) + '</span></td>' +
      '<td>' + _sggPagoBadge(x) + '<span class="sgg-chev" aria-hidden="true">' + (abierta ? '▴' : '▾') + '</span></td></tr>';
    if(abierta) h += '<tr class="sgg-det"><td colspan="5">' + sggDetalleHtml(x) + '</td></tr>';
  });
  h += '</tbody></table></div>';
  h += '<div style="font-size:12px;color:#64748B;margin-top:-8px">' + ex.length + ' expediente' + (ex.length === 1 ? '' : 's') + ((document.getElementById('sgg-q')||{}).value ? ' · búsqueda en todos los años' : '') + '</div>';
  box.innerHTML = h;
  sggActualizarFlecha();
}

// Buscador (barra Resolución / Solicitud / Año): localiza la fila, la remarca y baja hasta ella.
function sggBuscar(){
  if(!_sggExp.length){ setS('Seguimiento General aún no tiene datos cargados.','warn'); return; }
  const res=(document.getElementById('abf-res').value||'').trim();
  const sol=(document.getElementById('abf-sol').value||'').trim();
  const yr =(document.getElementById('abf-anio').value||'').trim();
  if(!res && !sol){ setS('Ingrese N° de Resolución o de Solicitud.','warn'); return; }
  let c=_sggExp.filter(function(x){ return res ? String(x.resolucion)===res : String(x.solicitud)===sol; });
  if(!c.length){ setS('Sin registros para '+(res?'Res. '+res:'Solicitud '+sol)+'.','warn'); return; }
  if(c.length>1 && yr){
    const f=c.filter(function(x){
      return String(x.anio)===yr || String(x.fechaResolucion||'').slice(-4)===yr || String(x.fechaSolicitud||'').slice(-4)===yr; });
    if(f.length) c=f;
  }
  if(c.length>1){ setS('Hay '+c.length+' registros con ese número ('+c.map(function(x){return x.anio;}).join(', ')+'). Indique el año.','warn'); document.getElementById('abf-anio').focus(); return; }
  const x=c[0];
  // Ampliar el rango de años si el expediente queda fuera
  const sd=document.getElementById('sgg-desde'), sh=document.getElementById('sgg-hasta');
  if(Number(sd.value)>x.anio) sd.value=String(x.anio);
  if(Number(sh.value)<x.anio) sh.value=String(x.anio);
  const si=document.getElementById('sgg-imp');
  if(si && si.value && si.value!==x.impKey) si.value='';   // el buscador manda: si es de otro importador, quita el filtro
  _sggHit=_sggKey(x); _sggSel=null;
  sggRender();
  const i=_sggVisibles().indexOf(x);
  const fila=document.getElementById('sggFila'+i);
  if(fila){ fila.scrollIntoView({behavior:'smooth',block:'center'}); try{fila.focus({preventScroll:true});}catch(e){} }
  setS((res?'Res. '+res:'Solicitud '+sol)+' localizada.','ok');
}

// Abre la ficha bajo la fila; un segundo clic la cierra. Solo una abierta a la vez.
function sggSel(i){
  _sggHit = '';
  _sggSel = (_sggSel === i) ? null : i;
  sggRender();
  const fila = document.getElementById('sggFila' + i);
  if(fila) fila.scrollIntoView({behavior:'smooth', block:'start'});
}

function sggDetalleHtml(x){
  let h = '<div class="sgg-card"><h2 style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px">' +
    '<span>' + (x.resolucion ? 'Resolución N° ' + _sggE(x.resolucion) + (x.fechaResolucion ? ' del ' + _sggE(x.fechaResolucion) : '')
                             : 'Solicitud N° ' + _sggE(x.solicitud) + (x.fechaSolicitud ? ' del ' + _sggE(x.fechaSolicitud) : '')) + '</span>' +
    '<span style="font-family:var(--font);font-size:12.5px;font-weight:400;color:#5a6a7a">' +
      (x.resolucion ? 'Solicitud N° ' + _sggE(x.solicitud) + (x.fechaSolicitud ? ' del ' + _sggE(x.fechaSolicitud) : '') : '') + '</span></h2>' +
    '<div style="font-size:13.5px;margin:-6px 0 12px;color:#333">' + _sggE(x.material) + '</div>' +
    '<div style="margin:-4px 0 12px"><button type="button" class="btn btn-gh btn-sm" onclick="_rzAbrirRS(\'' + _sggE(x.resolucion||'') + '\',\'' + ((String(x.fechaResolucion||'').match(/(\d{4})/)||['',''])[1]) + '\',\'' + _sggE(x.resolucion ? '' : (x.solicitud||'')) + '\')">Ver resumen del expediente</button></div>';

  const gris = x.tono === 'gris';
  h += '<div class="sgg-steps">' + x.pasos.map(function(_, i){
    const c = gris ? '' : (i < x.paso ? 'h' : (i === x.paso ? 'c' : ''));
    return '<div class="' + c + '"></div>';
  }).join('') + '</div>';
  h += '<div class="sgg-steps-l">' + x.pasos.map(function(p, i){
    return '<span class="' + (!gris && i === x.paso ? 'c' : '') + '">' + _sggE(p) + '</span>';
  }).join('') + '</div>';

  let primeraPend = true;
  h += '<div class="sgg-cols"><div><div class="sgg-sub">Hitos</div>';
  x.hitos.forEach(function(t){
    let cls = 'p', ic = '·';
    if(t.hecho){ cls = 'h'; ic = '✓'; }
    else if(primeraPend && !gris){ cls = 'c'; ic = '●'; primeraPend = false; }
    const tiempo = t.fecha ? _sggE(t.fecha) : (cls === 'c' ? 'en curso' : (t.hecho ? '' : 'pendiente'));
    h += '<div class="sgg-hito"><div class="sgg-ic ' + cls + '">' + ic + '</div>' +
      '<div><div style="color:' + (cls === 'p' ? '#888' : 'inherit') + '">' + _sggE(t.titulo) + '</div>' +
      (t.detalle ? '<div class="sgg-d">' + _sggE(t.detalle) + '</div>' : '') +
      ((t.items && t.items.length) ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:5px">' + t.items.map(function(a){
        const tn = a.estado === 'Analizada' ? 'ok' : (a.estado === 'En análisis' ? 'curso' : 'gris');
        return '<span class="sgg-b ' + tn + '">' + _sggE(a.tipo) + ': ' + _sggE(a.estado) + '</span>';
      }).join('') + '</div>' : '') + '</div>' +
      '<div class="sgg-t" style="color:' + (cls === 'c' ? 'var(--azul)' : '') + '">' + tiempo + '</div></div>';
  });
  h += '</div><div>';
  if(!x.sps.length){ h += '</div></div></div>'; return h; }
  h += '<div class="sgg-sub">Pagos SPS</div>';

  const etq = { pagado:['ok','Pagado'], pendiente:['alerta','Pendiente de pago'], sin_emitir:['gris','Sin emitir'], no_aplica:['gris','No aplica'] };
  x.sps.forEach(function(s){
    const e = etq[s.estado] || ['gris', s.estado];
    let sub = '';
    if(s.numero) sub = 'SPS ' + spsNumHtml(s.numero) + (s.fechaEmision ? ' · notificado ' + _sggE(s.fechaEmision) : '') + ' · Emitido';
    else if(s.estado === 'sin_emitir'){
      if(s.fechaEmi){
        const dd = _sggDiasHasta(s.fechaEmi);
        const est = (dd !== null && dd <= 0) ? 'Por emitir' : 'Pendiente';
        sub = (s.fechaEmiReal ? 'Fecha de emisión ' : 'Fecha estimada de emisión ') + _sggE(s.fechaEmi) + ' · ' + est;
      } else sub = 'Fecha de emisión por definir';
    }
    else if(s.estado === 'no_aplica') sub = s.concepto === 'Estadía' ? 'No se excedió el plazo de cuarentena' : 'No requerido para este material';
    h += '<div class="sgg-sps"><div class="sgg-sps-top"><strong style="font-weight:600">' + _sggE(s.concepto) + '</strong>' +
      '<span class="sgg-b ' + e[0] + '">' + e[1] + '</span></div><div class="sgg-n">' + sub + '</div></div>';
  });
  if(x.spsProvisorio) h += '<div class="sgg-nota" style="color:#6b6b6b;margin-bottom:6px">Los análisis a realizar se confirmarán al iniciar la etapa de análisis y pueden variar.</div>';
  h += '<div class="sgg-nota">La liberación del material requiere todos los SPS pagados.</div></div></div></div>';
  return h;
}

// Botón para volver arriba: visible solo en esta sección y al bajar; se corre a la
// izquierda del panel lateral derecho (línea de tiempo) cuando está abierto.
function sggActualizarFlecha(){
  const b = document.getElementById('sggArriba');
  const st = document.getElementById('stage-seggeneral');
  if(!b || !st) return;
  const y = window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
  const activo = st.classList.contains('active');
  const tl = document.getElementById('timeline');
  const anchoTl = (tl && tl.offsetParent !== null) ? tl.offsetWidth : 0;
  b.style.right = (anchoTl + 22) + 'px';
  b.style.display = (activo && y > 250) ? 'block' : 'none';
}
window.addEventListener('scroll', sggActualizarFlecha, { passive: true });
window.addEventListener('resize', sggActualizarFlecha);
