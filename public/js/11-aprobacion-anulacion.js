// ═══════════════════════════════════════════════════════════════
// APROBACIÓN / RECHAZO DE SOLICITUD (Etapa I)
// ═══════════════════════════════════════════════════════════════
// Estados de aprobación reconocidos en la columna Status
const _ST_PEND_APROB = 'Sol. Recibida Pend. Aprobación';
const _ST_APROBADA   = 'Aprobada';
const _ST_RECHAZADA  = 'Rechazada';
const _ST_ANULADA    = 'Anulada';

// Actualiza timbre + visibilidad de botones según el Status del registro cargado
function actualizarTimbreAprob(status) {
  const st = String(status||'').trim();
  const wrap = document.getElementById('f1-timbre-wrap');
  const timbre = document.getElementById('f1-timbre');
  const actions = document.getElementById('f1-aprob-actions');
  const anularWrap = document.getElementById('f1-anular-wrap');
  if(!wrap||!timbre||!actions) return;

  // Reset
  timbre.className = 'timbre-aprob';
  wrap.style.display = 'none';
  actions.style.display = 'none';
  if(anularWrap) anularWrap.style.display = 'none';

  if(st === _ST_PEND_APROB) {
    timbre.classList.add('timbre-gris');
    timbre.textContent = 'Pendiente Aprobación';
    wrap.style.display = '';
    actions.style.display = 'flex';   // botones visibles solo aquí
  } else if(st === _ST_APROBADA) {
    timbre.classList.add('timbre-verde');
    timbre.textContent = 'Aprobada';
    wrap.style.display = '';
  } else if(st === _ST_RECHAZADA) {
    timbre.classList.add('timbre-rojo');
    timbre.textContent = 'Rechazada';
    wrap.style.display = '';
  } else if(st === _ST_ANULADA) {
    timbre.classList.add('timbre-anulada');
    timbre.textContent = 'Anulada';
    wrap.style.display = '';
  }
  // Anular disponible sobre cualquiera de los tres estados de Etapa I ya
  // notificados al importador (pendiente, aprobada o rechazada). Una vez
  // anulada, no se puede volver a anular ni reaprobar desde este botón.
  if(anularWrap && (st===_ST_PEND_APROB || st===_ST_APROBADA || st===_ST_RECHAZADA)) {
    anularWrap.style.display = 'flex';
  }
  _mostrarMotivoAnulacionF1(st);
}

// ═══════════════════════════════════════════════════════════════
// MOTIVO DE ANULACIÓN — columna 'Motivo Anulación' en Detalle
// ═══════════════════════════════════════════════════════════════
const _MOTIVOS_ANULACION = ['Duplicada','Error del importador','Desistimiento del importador','Reemplazada por nueva solicitud','Otro'];

function _mostrarMotivoAnulacionF1(st) {
  const wrap = document.getElementById('f1-anul-motivo-wrap');
  const txt  = document.getElementById('f1-anul-motivo-txt');
  if(!wrap || !txt) return;
  if(String(st||'').trim() !== _ST_ANULADA){ wrap.style.display='none'; return; }
  const m = String((_lastLoadedRow && _lastLoadedRow['Motivo Anulación'])||'').trim();
  txt.textContent = m || 'Sin motivo registrado.';
  txt.style.color = m ? '' : 'var(--err)';
  wrap.style.display = 'flex';
}

// Motivo de anulación de un registro (cualquiera de sus filas en gsData)
function _motivoAnulacion(r) {
  const m = String((r && r['Motivo Anulación'])||'').trim();
  if(m) return m;
  try {
    const rows = _filasDelRegistro(r);
    for(const x of rows){ const v = String(x['Motivo Anulación']||'').trim(); if(v) return v; }
  } catch(e) {}
  return '';
}
function _esAnulada(r) {
  if(String((r && r['Status'])||'').trim() === _ST_ANULADA) return true;
  try { return _filasDelRegistro(r).some(x => String(x['Status']||'').trim() === _ST_ANULADA); } catch(e) { return false; }
}

// Modal para elegir motivo (tipo + detalle). Resuelve con el texto final o null.
function _pedirMotivoAnulacion(actual) {
  return new Promise(resolve => {
    actual = String(actual||'').trim();
    let tipoIni = '', detIni = actual;
    const mm = actual.match(/^([^:]+):\s*(.*)$/s);
    if(mm && _MOTIVOS_ANULACION.includes(mm[1].trim())){ tipoIni = mm[1].trim(); detIni = mm[2]; }
    else if(_MOTIVOS_ANULACION.includes(actual)){ tipoIni = actual; detIni = ''; }
    const opts = ['<option value="">— Seleccione —</option>'].concat(
      _MOTIVOS_ANULACION.map(o => `<option${o===tipoIni?' selected':''}>${esc(o)}</option>`)).join('');
    window._anulMotivoResolve = (ok) => {
      const fn = window._anulMotivoResolve; window._anulMotivoResolve = null;
      if(!fn) return;
      if(!ok){ cerrarModal(); resolve(null); return; }
      const tipo = (document.getElementById('anul-mot-tipo')||{}).value||'';
      const det  = String((document.getElementById('anul-mot-det')||{}).value||'').trim();
      const err  = document.getElementById('anul-mot-err');
      if(!tipo){ if(err) err.textContent='Seleccione el tipo de motivo.'; window._anulMotivoResolve = fn; return; }
      if((tipo==='Otro' || tipo==='Duplicada') && !det){
        if(err) err.textContent = tipo==='Duplicada' ? 'Indique de qué solicitud es duplicado (ej. "Duplicado de Sol. 273").' : 'Describa el motivo.';
        window._anulMotivoResolve = fn; return;
      }
      cerrarModal();
      resolve(det ? `${tipo}: ${det}` : tipo);
    };
    abrirModal(`
      <div style="max-width:520px">
        <div style="font-size:16px;font-weight:700;font-family:var(--serif);color:#5a3a7a;margin-bottom:12px">Motivo de anulación</div>
        <label class="lbl">Tipo de motivo</label>
        <select id="anul-mot-tipo" style="width:100%;margin-bottom:10px">${opts}</select>
        <label class="lbl">Detalle (se muestra en ficha, panel y seguimiento del importador)</label>
        <textarea id="anul-mot-det" rows="3" style="width:100%;resize:vertical" placeholder="Ej.: Duplicado de Sol. 273">${esc(detIni)}</textarea>
        <div id="anul-mot-err" style="color:var(--err);font-size:12px;min-height:16px;margin-top:4px"></div>
        <div style="display:flex;gap:8px;margin-top:10px">
          <button class="btn btn-err btn-sm" style="flex:1" onclick="window._anulMotivoResolve&&window._anulMotivoResolve(true)">Continuar</button>
          <button class="btn btn-gh btn-sm" onclick="window._anulMotivoResolve&&window._anulMotivoResolve(false)">Cancelar</button>
        </div>
      </div>`);
  });
}

function _colLetraIdx(idx){ let n=idx, l=''; do { l=String.fromCharCode(65+(n%26))+l; n=Math.floor(n/26)-1; } while(n>=0); return l; }

// Garantiza que la columna exista en el encabezado de Detalle (la agrega al final)
async function _asegurarColumnaDetalle(nombre) {
  const hdr = await getHeaders();
  if(hdr.includes(nombre)) return hdr;
  const col = _colLetraIdx(hdr.length);
  await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_DETALLE}!${col}1?valueInputOption=USER_ENTERED`,
    {method:'PUT', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
     body:JSON.stringify({values:[[nombre]]})});
  return hdr.concat([nombre]);
}

// Todas las filas (1-based) del registro: por Res.+año si hay resolución; si no, Solicitud sin Res.
async function _filasDetalleRegistro(nSol, nRes) {
  const rows = await fetchAllRows();
  const hdr = rows[0]||[];
  const iSol = hdr.indexOf('Solicitud'), iRes = hdr.indexOf('Res.'), iFRes = hdr.indexOf('Fecha Res.');
  const anio = nRes ? (fmtD((_lastLoadedRow&&_lastLoadedRow['Fecha Res.'])||'').substring(0,4)) : '';
  const out = [];
  for(let i=1;i<rows.length;i++){
    const s = iSol>=0 ? String(rows[i][iSol]||'').trim() : '';
    const r = iRes>=0 ? String(rows[i][iRes]||'').trim() : '';
    if(nRes){
      if(r !== String(nRes).trim()) continue;
      const y = iFRes>=0 ? fmtD(String(rows[i][iFRes]||'')).substring(0,4) : '';
      if(anio && y && y !== anio) continue;
      out.push(i+1);
    } else if(s === String(nSol).trim() && !r) out.push(i+1);
  }
  return out;
}

// Escribe varias columnas en todas las filas indicadas (una sola llamada batchUpdate)
async function _escribirColumnasFilas(filas, valores) {
  let hdr = await getHeaders();
  for(const c of Object.keys(valores)) if(!hdr.includes(c)) hdr = await _asegurarColumnaDetalle(c);
  const data = [];
  filas.forEach(f => Object.entries(valores).forEach(([c,v]) => {
    data.push({range:`${SHEET_DETALLE}!${_colLetraIdx(hdr.indexOf(c))}${f}`, values:[[_cubOut(c, v)]]});
  }));
  if(!data.length) return;
  const resp = await fetch(`${BASE_URL}/${GS.sheetId}/values:batchUpdate`,
    {method:'POST', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
     body:JSON.stringify({valueInputOption:'USER_ENTERED', data})});
  if(!resp.ok) throw new Error((resp.status===401?'401 ':'')+'Error escribiendo en Detalle ('+resp.status+')');
}

// Registrar o corregir el motivo de un registro ya anulado
async function editarMotivoAnulacion() {
  const nSol = (document.getElementById('f1-nsol')?.value||'').trim();
  const nRes = (document.getElementById('f1-nres')?.value||document.getElementById('f2-nres')?.value||'').trim();
  if(!nSol && !nRes){ setS('No hay registro cargado.','warn'); return; }
  const actual = (_lastLoadedRow && _lastLoadedRow['Motivo Anulación']) || '';
  const motivo = await _pedirMotivoAnulacion(actual);
  if(motivo===null) return;
  try {
    await ensureToken();
    const filas = await _filasDetalleRegistro(nSol, nRes);
    if(!filas.length){ setS('No se encontraron filas del registro.','err'); return; }
    await _escribirColumnasFilas(filas, {'Motivo Anulación': motivo});
    await registrarEventoHistorial(nSol, nRes, (_lastLoadedRow&&_lastLoadedRow['Importador'])||'', 'Motivo anulación: '+motivo, 'SAG interno');
    if(_lastLoadedRow) _lastLoadedRow['Motivo Anulación'] = motivo;
    _mostrarMotivoAnulacionF1(_ST_ANULADA);
    setS('Motivo de anulación guardado.','ok');
    recargar();
  } catch(e) {
    if(/401/.test(e.message)){ accessToken=null; setS('Token expirado, intente nuevamente.','err'); }
    else setS('Error al guardar motivo: '+e.message,'err');
  }
}

// Localiza la fila (1-based) en Detalle para el N° Solicitud dado, leyendo fresco
async function _filaDetallePorSolicitud(nSol) {
  const rows = await fetchAllRows();
  const hdr = rows[0]||[];
  const iSol = hdr.indexOf('Solicitud');
  const iRes = hdr.indexOf('Res.');
  if(iSol < 0) return null;
  // Sin resolución: match por Solicitud y Res. vacío (registro de entrada)
  for(let i=1;i<rows.length;i++){
    const s = String(rows[i][iSol]||'').trim();
    const r = iRes>=0 ? String(rows[i][iRes]||'').trim() : '';
    if(s===String(nSol).trim() && !r) return i+1; // 1-based
  }
  // Fallback: primera coincidencia por Solicitud
  for(let i=1;i<rows.length;i++){
    if(String(rows[i][iSol]||'').trim()===String(nSol).trim()) return i+1;
  }
  return null;
}

async function _escribirCeldaDetalle(rowIndex1, colNombre, valor) {
  const colLetter = await getColumnLetter(SHEET_DETALLE, colNombre);
  if(!colLetter) throw new Error('Columna no encontrada: '+colNombre);
  const wr = await sheetsFetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_DETALLE}!${colLetter}${rowIndex1}?valueInputOption=USER_ENTERED`,
    {method:'PUT',
     headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
     body:JSON.stringify({values:[[_cubOut(colNombre, valor)]]})});
  if(!wr.ok) {
    const wt = await wr.text().catch(()=> '');
    throw new Error(`No se pudo escribir "${colNombre}" en la hoja (${wr.status}): ${wt.substring(0,120)}`);
  }
}

// Registra en HistorialEventos el resultado del envío de un correo (no el
// cambio de estado en sí, que ya se registra aparte) — para tener trazabilidad
// separada de si el correo salió o falló. Usado por aprobarSolicitud,
// rechazarSolicitud y notificarEnvioFirma (todos los correos que dispara
// index_v2.html hacia el importador vía Apps Script).
async function _registrarCorreoHistorial(nsol, res, nombre, label, exito) {
  return registrarEventoHistorial(nsol, res||'', nombre||'', `Correo: ${label}${exito?'':' (FALLÓ)'}`, 'Notificación por correo');
}

// ── Correos al importador por Outlook (cuenta SAG) ───────────────────────────
// Reemplaza los correos que enviaba Code.gs desde la cuenta Gmail dueña del
// script: se abre un borrador en el cliente de correo (Outlook, cuenta SAG) con
// el mismo texto; el envío se registra en el historial solo si el usuario lo confirma.
const _CORREO_CC_ECA = 'eduardo.ferrada@sag.gob.cl';
function _firmaCorreoECA() {
  return 'Saludos cordiales,\n\nEduardo Chávez Weisser\nIngeniero Agrónomo | Fitopatólogo | MSc\nEstación de Cuarentena Agrícola (ECA)\n+56223451861\n\n' +
    'Departamento RED SAG de Laboratorios\nServicio Agrícola y Ganadero | Ministerio de Agricultura\nGobierno de Chile';
}
function _folioDisplaySol(n) { n = String(n || '').trim(); return n.indexOf('/') >= 0 ? n : n + '/' + new Date().getFullYear(); }
const _CORREO_LABEL = { aprobada:'Solicitud Aprobada', rechazada:'Solicitud Rechazada', anulada:'Solicitud Anulada', firma:'Enviada a Firma Res. Ingreso' };
function _textoCorreoSolicitud(tipo, folio, nombre, motivo) {
  const f = _folioDisplaySol(folio);
  const base = `Estimado/a ${nombre || 'importador/a'},\n\nLe informamos que su Solicitud de Autorización de Cuarentena Posentrada Absoluta N° ${f}`;
  const mot = motivo ? `--- MOTIVO ---\n${motivo}\n\n` : '';
  const T = {
    aprobada:  [`Solicitud de Cuarentena N° ${f} — Aprobada`,
      `${base} ha sido revisada por SAG-ECA y ha sido APROBADA.\n\nA continuación se procederá a la elaboración de la Resolución de Ingreso correspondiente. Le contactaremos con los siguientes pasos.\n\n`],
    rechazada: [`Solicitud de Cuarentena N° ${f} — No aprobada`,
      `${base} ha sido revisada por SAG-ECA y NO ha sido aprobada en esta instancia.\n\n${mot}Si requiere aclarar esta decisión o presentar una nueva solicitud subsanando las observaciones, contáctese con SAG-ECA.\n\n`],
    anulada:   [`Solicitud de Cuarentena N° ${f} — Anulada`,
      `${base} ha sido ANULADA por SAG-ECA.\n\n${mot}Si corresponde, puede presentar una nueva solicitud a través del portal.\n\n`],
    firma:     [`Solicitud de Cuarentena N° ${f} — En trámite de Resolución de Ingreso`,
      `${base} se encuentra actualmente en elaboración de la Resolución de Ingreso correspondiente.\n\nLe contactaremos con los siguientes pasos.\n\n`]
  };
  const t = T[tipo];
  return { asunto: t[0], cuerpo: t[1] + _firmaCorreoECA() };
}
// Abre el borrador (debe llamarse desde un clic) y luego pregunta si se envió.
function _abrirBorradorOutlook(o) {
  const enc = x => encodeURIComponent(String(x || '')).replace(/%40/g, '@').replace(/%2C/gi, ',');
  const q = [];
  if (o.cc) q.push('cc=' + enc(o.cc));
  q.push('subject=' + encodeURIComponent(o.asunto || ''));
  q.push('body=' + encodeURIComponent(o.cuerpo || ''));
  window.location.href = 'mailto:' + enc(o.to) + '?' + q.join('&');
  if (!o.reg) return;
  const r = o.reg;
  setTimeout(() => {
    showModal('Correo en Outlook',
      `Se abrió el borrador para ${o.to}${o.adjunto ? '. Adjunte «' + o.adjunto + '» antes de enviar' : ''}. ¿Lo envió desde Outlook?`,
      async () => {
        closeModal();
        try { await _registrarCorreoHistorial(r.nsol, r.res || '', r.nombre || '', r.label, true); setS('Envío registrado en el historial: ' + r.label + '.', 'ok'); }
        catch (e) { setS('No se pudo registrar el envío en el historial.', 'warn'); }
      }, 'Sí, registrar envío', 'btn-nv');
  }, 700);
}
// Tras una acción asíncrona (guardar en el Sheet) el navegador puede bloquear el
// mailto: se ofrece un botón para abrirlo con un clic.
function _ofrecerBorradorOutlook(o, titulo, previo) {
  showModal(titulo || 'Correo al importador',
    (previo ? previo + ' ' : '') + `Redactar el correo a ${o.to} desde su cuenta SAG (Outlook).`,
    () => { closeModal(); _abrirBorradorOutlook(o); }, 'Abrir en Outlook', 'btn-nv');
}
function _correoSolicitudOutlook(tipo, nsol, correo, nombre, motivo, previo) {
  if (!correo) {
    _registrarCorreoHistorial(nsol, '', nombre, _CORREO_LABEL[tipo], false).catch(() => {});
    return false;
  }
  const t = _textoCorreoSolicitud(tipo, nsol, nombre, motivo);
  _ofrecerBorradorOutlook({ to: correo, cc: _CORREO_CC_ECA, asunto: t.asunto, cuerpo: t.cuerpo,
    reg: { nsol, nombre, label: _CORREO_LABEL[tipo] } }, _CORREO_LABEL[tipo], previo);
  return true;
}
function _correoTramiteOutlook(t, decision, estado, respuesta, previo) {
  const correo = String(t['Correo'] || '').trim();
  if (!correo) return false;
  const aprobado = decision === 'Aprobado';
  const ref = t['Res.'] ? 'Res. N° ' + t['Res.'] : 'Solicitud N° ' + t['Solicitud'];
  const tipo = String(t['Tipo'] || '');
  let cuerpo = `Estimado/a ${t['Importador'] || 'importador/a'}:\n\nSu trámite de ${tipo.toLowerCase()} (código ${t['ID']}) para la ${ref} fue ${aprobado ? 'APROBADO' : 'RECHAZADO'}.\n\n`;
  if (estado === 'Pendiente Res. Modificatoria') cuerpo += 'Los cambios se formalizarán mediante una resolución modificatoria, que le será notificada.\n\n';
  if (!aprobado && tipo === 'Extensión de plazo') cuerpo += 'Si la resolución vence sin ingreso del material, deberá presentar una nueva solicitud.\n\n';
  if (respuesta) cuerpo += (aprobado ? 'Observaciones: ' : 'Motivo: ') + respuesta + '\n\n';
  cuerpo += 'Puede revisar el estado del trámite en el portal de importadores (Seguimiento).\n\n' + _firmaCorreoECA();
  _ofrecerBorradorOutlook({ to: correo, asunto: `Trámite ${t['ID']} — ${tipo} ${decision.toLowerCase()} · ${ref}`, cuerpo,
    reg: { nsol: t['Solicitud'] || '', res: t['Res.'] || '', nombre: t['Importador'] || '', label: 'Trámite ' + decision.toLowerCase() + ' (' + t['ID'] + ')' } },
    'Trámite ' + decision.toLowerCase(), previo);
  return true;
}

async function aprobarSolicitud() {
  const nSol = (document.getElementById('f1-nsol')?.value||'').trim();
  if(!nSol){ setS('No hay solicitud cargada.','warn'); return; }
  showModal('Aprobar Solicitud',
    `¿Confirma la aprobación de la Solicitud N° ${nSol}? El estado pasará a "Aprobada" y luego se redactará el correo al importador en Outlook.`,
    async ()=>{
      closeModal();
      try{
        await ensureToken();
        const fila = await _filaDetallePorSolicitud(nSol);
        if(!fila){ setS('No se encontró la fila de la solicitud.','err'); return; }
        await _escribirCeldaDetalle(fila, 'Status', _ST_APROBADA);
        await _escribirCeldaDetalle(fila, 'Fecha Último Evento SAG', _nowStrSAG());
        await _escribirCeldaDetalle(fila, 'Tipo Último Evento SAG', _ST_APROBADA);
        await registrarEventoHistorial(nSol, '', (_lastLoadedRow&&_lastLoadedRow['Importador'])||'', _ST_APROBADA, 'SAG interno');
        // Correo al importador vía Apps Script (mismo patrón que rechazarSolicitud)
        const correoAprob = _lastLoadedRow ? (_lastLoadedRow['Email Importacion']||_lastLoadedRow['Correo']||'') : '';
        const nombreAprob = _lastLoadedRow ? (_lastLoadedRow['Importador']||'') : '';
        _correoSolicitudOutlook('aprobada', nSol, correoAprob, nombreAprob, '', `Solicitud N° ${nSol} aprobada.`);
        setS(correoAprob ? `Solicitud N° ${nSol} aprobada. Abra el borrador del correo en Outlook.` : `Solicitud N° ${nSol} aprobada. El importador no tiene correo registrado.`, correoAprob ? 'ok' : 'warn');
        actualizarTimbreAprob(_ST_APROBADA);
        if(_lastLoadedRow) _lastLoadedRow['Status']=_ST_APROBADA;
        recargar();
      }catch(e){
        if(/401/.test(e.message)){ accessToken=null; setS('Token expirado, intente nuevamente.','err'); }
        else setS('Error al aprobar: '+e.message,'err');
      }
    },'Aprobar','btn-ok');
}

async function rechazarSolicitud() {
  const nSol = (document.getElementById('f1-nsol')?.value||'').trim();
  if(!nSol){ setS('No hay solicitud cargada.','warn'); return; }
  const motivo = window.prompt('Motivo del rechazo (se enviará al importador y se guardará en Obs.):','');
  if(motivo===null) return;           // canceló
  const motivoTxt = String(motivo).trim();
  if(!motivoTxt){ setS('Debe indicar un motivo para rechazar.','warn'); return; }

  showModal('Rechazar Solicitud',
    `¿Confirma el RECHAZO de la Solicitud N° ${nSol}? Luego se redactará el correo al importador en Outlook con el motivo indicado.`,
    async ()=>{
      closeModal();
      try{
        await ensureToken();
        const fila = await _filaDetallePorSolicitud(nSol);
        if(!fila){ setS('No se encontró la fila de la solicitud.','err'); return; }
        await _escribirCeldaDetalle(fila, 'Status', _ST_RECHAZADA);
        await _escribirCeldaDetalle(fila, 'Obs.', motivoTxt);
        await _escribirCeldaDetalle(fila, 'Fecha Último Evento SAG', _nowStrSAG());
        await _escribirCeldaDetalle(fila, 'Tipo Último Evento SAG', _ST_RECHAZADA);
        await registrarEventoHistorial(nSol, '', (_lastLoadedRow&&_lastLoadedRow['Importador'])||'', _ST_RECHAZADA, 'SAG interno');
        // Correo al importador vía Apps Script
        const correo = _lastLoadedRow ? (_lastLoadedRow['Email Importacion']||_lastLoadedRow['Correo']||'') : '';
        const nombre = _lastLoadedRow ? (_lastLoadedRow['Importador']||'') : '';
        _correoSolicitudOutlook('rechazada', nSol, correo, nombre, motivoTxt, `Solicitud N° ${nSol} rechazada.`);
        setS(correo ? `Solicitud N° ${nSol} rechazada. Abra el borrador del correo en Outlook.` : `Solicitud N° ${nSol} rechazada. El importador no tiene correo registrado.`, correo ? 'ok' : 'warn');
        actualizarTimbreAprob(_ST_RECHAZADA);
        if(_lastLoadedRow){ _lastLoadedRow['Status']=_ST_RECHAZADA; _lastLoadedRow['Obs.']=motivoTxt; }
        recargar();
      }catch(e){
        if(/401/.test(e.message)){ accessToken=null; setS('Token expirado, intente nuevamente.','err'); }
        else setS('Error al rechazar: '+e.message,'err');
      }
    },'Rechazar','btn-err');
}


// Anula una solicitud ya recibida (pendiente, aprobada o rechazada) — cubre el
// caso de un error detectado días después del envío. No borra el registro ni
// el PDF original en Drive (quedan como respaldo); solo cambia el Status a
// "Anulada", guarda el motivo en Obs. y notifica al importador para que envíe
// una solicitud nueva y corregida si corresponde.
async function anularSolicitud() {
  const nSol = (document.getElementById('f1-nsol')?.value||'').trim();
  if(!nSol){ setS('No hay solicitud cargada.','warn'); return; }
  const stActual = (_lastLoadedRow && _lastLoadedRow['Status']) || '';
  if(String(stActual).trim()===_ST_ANULADA){ setS('Esta solicitud ya está anulada.','warn'); return; }

  const motivoTxt = await _pedirMotivoAnulacion('');
  if(motivoTxt===null) return;        // canceló

  showModal('Anular Solicitud',
    `¿Confirma la ANULACIÓN de la Solicitud N° ${nSol} (estado actual: "${stActual||'—'}")? Motivo: "${motivoTxt}". Luego se redactará el correo al importador en Outlook con el motivo indicado. Esta acción no se puede deshacer desde este botón.`,
    async ()=>{
      closeModal();
      try{
        await ensureToken();
        let filas = await _filasDetalleRegistro(nSol, '');
        if(!filas.length){ const f1 = await _filaDetallePorSolicitud(nSol); if(f1) filas=[f1]; }
        if(!filas.length){ setS('No se encontró la fila de la solicitud.','err'); return; }
        await _escribirColumnasFilas(filas, {
          'Status': _ST_ANULADA,
          'Motivo Anulación': motivoTxt,
          'Fecha Último Evento SAG': _nowStrSAG(),
          'Tipo Último Evento SAG': _ST_ANULADA
        });
        await registrarEventoHistorial(nSol, '', (_lastLoadedRow&&_lastLoadedRow['Importador'])||'', _ST_ANULADA, 'SAG interno');
        // Correo al importador vía Apps Script (mismo patrón que rechazarSolicitud)
        const correo = _lastLoadedRow ? (_lastLoadedRow['Email Importacion']||_lastLoadedRow['Correo']||'') : '';
        const nombre = _lastLoadedRow ? (_lastLoadedRow['Importador']||'') : '';
        _correoSolicitudOutlook('anulada', nSol, correo, nombre, motivoTxt, `Solicitud N° ${nSol} anulada.`);
        setS(correo ? `Solicitud N° ${nSol} anulada. Abra el borrador del correo en Outlook.` : `Solicitud N° ${nSol} anulada. El importador no tiene correo registrado.`, correo ? 'ok' : 'warn');
        if(_lastLoadedRow){ _lastLoadedRow['Status']=_ST_ANULADA; _lastLoadedRow['Motivo Anulación']=motivoTxt; }
        actualizarTimbreAprob(_ST_ANULADA);
        recargar();
      }catch(e){
        if(/401/.test(e.message)){ accessToken=null; setS('Token expirado, intente nuevamente.','err'); }
        else setS('Error al anular: '+e.message,'err');
      }
    },'Anular','btn-err');
}

// ── Anulación directa de registro (sin correo) ───────────────────────────────
// Botón permanente en Etapa I. Solo cambia Status → "Anulada" en Detalle y
// registra en HistorialEventos. No envía correo. Útil para solicitudes que no
// continuaron o fueron reemplazadas, independientemente de su estado actual.
async function anularSolicitudDirecto() {
  const nSol = (document.getElementById('f1-nsol')?.value||'').trim();
  if(!nSol){ setS('No hay solicitud o resolución cargada.','warn'); return; }
  const stActual = (_lastLoadedRow && _lastLoadedRow['Status']) || '';
  if(String(stActual).trim() === _ST_ANULADA){
    setS('Este registro ya está marcado como Anulada.','warn'); return;
  }
  const nRes = (document.getElementById('f1-nres')?.value||document.getElementById('f2-nres')?.value||'').trim();
  const etiqueta = nRes ? `Res. N° ${nRes}` : `Solicitud N° ${nSol}`;
  const motivoTxt = await _pedirMotivoAnulacion('');
  if(motivoTxt===null) return;        // canceló
  showModal('Anular registro',
    `¿Confirma que desea marcar ${etiqueta} como ANULADA en el registro? Motivo: "${motivoTxt}". Sin correo al importador. Esta acción queda en el historial.`,
    async () => {
      closeModal();
      try {
        await ensureToken();
        // Todas las filas del registro: por Res.(+año) o por Solicitud sin Res.
        let filas = await _filasDetalleRegistro(nSol, nRes);
        if(!filas.length){ const f1 = await _filaDetallePorSolicitud(nSol); if(f1) filas=[f1]; }
        if(!filas.length){ setS('No se encontró la fila del registro.','err'); return; }
        await _escribirColumnasFilas(filas, {
          'Status': _ST_ANULADA,
          'Motivo Anulación': motivoTxt,
          'Fecha Último Evento SAG': _nowStrSAG(),
          'Tipo Último Evento SAG': _ST_ANULADA
        });
        const nombre = _lastLoadedRow ? (_lastLoadedRow['Importador']||'') : '';
        await registrarEventoHistorial(nSol, nRes||'', nombre, _ST_ANULADA + ' (registro directo) — ' + motivoTxt, 'SAG interno');
        if(_lastLoadedRow){ _lastLoadedRow['Status'] = _ST_ANULADA; _lastLoadedRow['Motivo Anulación'] = motivoTxt; }
        actualizarTimbreAprob(_ST_ANULADA);
        setS(`${etiqueta} marcada como Anulada en el registro.`,'ok');
        recargar();
      } catch(e) {
        if(/401/.test(e.message)){ accessToken=null; setS('Token expirado, intente nuevamente.','err'); }
        else setS('Error al anular: '+e.message,'err');
      }
    }, 'Anular', 'btn-err');
}

// Notifica al importador que su solicitud fue enviada a firma de la Resolución
// de Ingreso (mismo patrón best-effort que aprobarSolicitud/rechazarSolicitud:
// el cambio de Estado Res. ya quedó guardado en el Sheet vía guardarTodo(),
// esto solo se encarga del correo). No bloquea el guardado si falla.
async function notificarEnvioFirma(nsol, correo, nombre) {
  if(!correo) {
    setS('Guardado OK, pero no se notificó por correo: el importador no tiene Email Importacion registrado.','warn');
    await _registrarCorreoHistorial(nsol, '', nombre, 'Enviada a Firma Res. Ingreso', false);
    return;
  }
  _correoSolicitudOutlook('firma', nsol, correo, nombre, '', 'Guardado OK. La solicitud quedó «Enviada a Firma Res. Ingreso».');
}

// ── Enviar Resolución de Ingreso al importador ───────────────────────────────
// A diferencia de notificarEnvioFirma (que solo avisa que está EN TRÁMITE de
// firma), esto se usa una vez que la Resolución YA está firmada e incorporada
// en la ficha (N° Resolución + Fecha Res. completados): adjunta el documento
// firmado (PDF/Word que Eduardo suba, ya que el generador Word del sistema
// solo produce un BORRADOR, no el documento firmado real) y avisa al
// importador que su material vegetal quedó autorizado para internación.
// ── Vinculación de carpeta local/OneDrive "Resolución de Ingresos" ──────────
// Usa la File System Access API (Chrome/Edge de escritorio) para recordar el
// permiso de lectura sobre una carpeta local — típicamente la carpeta de
// OneDrive sincronizada. El handle se guarda en IndexedDB para no tener que
// re-seleccionar la carpeta cada vez. Solo lectura, nunca escritura, y nunca
// sale de la carpeta que el propio usuario eligió explícitamente.
const _FS_DB_NAME = 'sagFsHandles', _FS_STORE = 'handles';
function _fsDbOpen() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(_FS_DB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(_FS_STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function _fsSaveHandle(key, handle) {
  const db = await _fsDbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(_FS_STORE, 'readwrite');
    tx.objectStore(_FS_STORE).put(handle, key);
    tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
  });
}
async function _fsLoadHandle(key) {
  const db = await _fsDbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(_FS_STORE, 'readonly');
    const req = tx.objectStore(_FS_STORE).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function vincularCarpetaResoluciones() {
  if (!window.showDirectoryPicker) {
    setS('Esta función requiere Chrome o Edge de escritorio (no está disponible en este navegador).','warn');
    return;
  }
  try {
    const handle = await window.showDirectoryPicker({ id: 'resIngresos', mode: 'read' });
    await _fsSaveHandle('resIngresos', handle);
    setS(`Carpeta "${handle.name}" vinculada. Se buscará ahí automáticamente al enviar resoluciones.`,'ok');
  } catch(e) {
    if (e.name !== 'AbortError') setS('No se pudo vincular la carpeta: '+e.message,'warn');
  }
}

// Busca dentro de la carpeta vinculada (opcionalmente entrando primero a la
// subcarpeta del año) archivos cuyo nombre contenga el N° de Resolución o el
// N° de Solicitud. Recorre hasta 2 niveles de subcarpetas. Nunca pide permisos
// nuevos si ya fueron otorgados antes (silencioso); si el permiso se perdió,
// lo vuelve a solicitar UNA vez.
async function _buscarArchivoResolucion(nres, nsol, anio) {
  if (!window.showDirectoryPicker) return { soportado:false, candidatos:[] };
  let root;
  try {
    root = await _fsLoadHandle('resIngresos');
    if (!root) return { soportado:true, vinculado:false, candidatos:[] };
    let perm = await root.queryPermission({ mode:'read' });
    if (perm !== 'granted') perm = await root.requestPermission({ mode:'read' });
    if (perm !== 'granted') return { soportado:true, vinculado:true, sinPermiso:true, candidatos:[] };
  } catch(e) { return { soportado:true, vinculado:false, candidatos:[] }; }

  let carpeta = root;
  if (anio) {
    try { carpeta = await root.getDirectoryHandle(String(anio)); }
    catch(e) { carpeta = root; } // sin subcarpeta del año — busca desde la raíz
  }

  const nresNorm = String(nres||'').replace(/\D/g,'');
  const nsolNorm = String(nsol||'').replace(/\D/g,'');
  const candidatos = [];
  async function walk(dirHandle, depth) {
    for await (const [name, entryHandle] of dirHandle.entries()) {
      if (entryHandle.kind === 'file') {
        const ext = (name.split('.').pop()||'').toLowerCase();
        if (!['pdf','doc','docx'].includes(ext)) continue;
        const digits = name.replace(/\D/g,'');
        const matchRes = !!(nresNorm && digits.includes(nresNorm));
        const matchSol = !!(nsolNorm && digits.includes(nsolNorm));
        if (matchRes || matchSol) candidatos.push({ name, handle: entryHandle, matchRes });
      } else if (depth < 2) {
        try { await walk(entryHandle, depth+1); } catch(e) {}
      }
    }
  }
  try { await walk(carpeta, 0); } catch(e) { console.error('Error buscando archivo de Resolución:', e); }
  candidatos.sort((a,b) => (b.matchRes?1:0) - (a.matchRes?1:0));
  return { soportado:true, vinculado:true, carpetaBuscada: carpeta.name, candidatos };
}

// Texto exacto del correo — debe reflejar lo que Code.gs realmente envía
// (enviarResolucionIngreso_), solo para que el usuario lo revise antes de
// confirmar el envío.
function _textoCorreoResolucion(d, nombreArchivo) {
  const asunto = `Resolución de Ingreso N° ${d.folioDisplay} — Autorización de Internación`;
  const fTxt = /^\d{4}-\d{2}-\d{2}$/.test(d.fres||'') ? d.fres.split('-').reverse().join('-') : (d.fres||'');
  const cuerpo = `Estimado/a ${d.nombre||'importador/a'},\n\n` +
    `Le informamos que se ha emitido la Resolución de Ingreso N° ${d.folioDisplay}` +
    (fTxt ? `, de fecha ${fTxt}` : '') +
    `, que autoriza la internación del material vegetal de propagación individualizado en su ` +
    (d.nsol ? `Solicitud de Autorización de Cuarentena Posentrada Absoluta N° ${d.nsol}` : 'solicitud') +
    `.\n\nSe adjunta copia de la Resolución para sus registros.\n\n` +
    (nombreArchivo !== undefined ? `[Adjunte el archivo${nombreArchivo ? ': ' + nombreArchivo : ' de la Resolución firmada'}]\n\n` : '') +
    _firmaCorreoECA();
  return { asunto, cuerpo };
}

async function abrirEnvioResolucionIngreso() {
  const nres = (v('f2-nres')||'').trim();
  const fres = (v('f2-fres')||'').trim();
  if(!nres || !fres) { setS('Complete N° Resolución y Fecha Res. antes de enviar la notificación.','warn'); return; }
  const nsol = (v('f1-nsol')||'').trim();
  const nombre = v('f1-imp')||_lastLoadedRow['Importador']||'';
  const correo = _lastLoadedRow['Email Importacion']||_lastLoadedRow['Correo']||'';
  const anio = (v('f2-anio-res')||'').trim() || fres.substring(0,4);
  const folioDisplay = anio ? `${nres}/${anio}` : nres;

  window._resIngresoDatos = { nres, fres, anio, folioDisplay, nsol, nombre, correo, fileHandle:null };

  const correoTxt = correo
    ? `<div style="font-size:12px;color:var(--g400);margin-bottom:10px">Borrador en Outlook (cuenta SAG) para: <strong>${correo}</strong> (${nombre}). El documento se descarga para adjuntarlo.</div>`
    : `<div class="win-nota err" style="margin-bottom:10px"><svg class="ic" aria-hidden="true"><use href="#i-alert"/></svg><span>Este importador no tiene «Email Importacion» registrado. Complételo en la Etapa I antes de continuar.</span></div>`;

  const { asunto, cuerpo } = _textoCorreoResolucion(window._resIngresoDatos);
  const previewHtml = `<div style="border:1px solid var(--g200,#ddd);border-radius:6px;padding:10px 12px;margin-bottom:12px;background:#fafafa">
      <div style="font-size:12px;color:var(--g400);margin-bottom:4px">Vista previa del correo</div>
      <div style="font-size:12px;font-weight:700;margin-bottom:6px">${asunto}</div>
      <div style="font-size:12px;white-space:pre-wrap;line-height:1.5">${cuerpo.replace(/</g,'&lt;')}</div>
    </div>`;

  const html = `<div style="font-family:var(--serif);font-size:16px;color:var(--gd);margin-bottom:4px">Enviar Resolución de Ingreso N° ${folioDisplay}</div>
    ${correoTxt}
    ${previewHtml}
    <div id="res-ing-buscando" style="font-size:12px;color:var(--g400);margin-bottom:10px">Buscando el documento en la carpeta vinculada...</div>
    <div id="res-ing-archivo-area" style="display:none;margin-bottom:12px"></div>
    <div id="res-ing-manual-area" class="ff" style="margin-bottom:12px;display:none">
      <label class="lbl">Documento firmado (PDF o Word) — opcional: se descarga una copia para adjuntarla en Outlook</label>
      <input type="file" id="res-ing-file" accept=".pdf,.doc,.docx" style="width:100%">
    </div>
    <div id="res-ing-status" style="font-size:12px;margin-bottom:8px"></div>
    <div style="text-align:right;display:flex;gap:8px;justify-content:flex-end;align-items:center">
      <a href="javascript:void(0)" onclick="vincularCarpetaResoluciones()" style="font-size:12.5px;color:#005691;font-weight:600;margin-right:auto;text-decoration:none">Vincular o cambiar carpeta de Resoluciones</a>
      <button class="btn btn-gh btn-sm" onclick="cerrarModal()">Cancelar</button>
      <button class="btn btn-nv btn-sm" id="res-ing-confirm-btn" onclick="_enviarResolucionIngresoAplicar()">Redactar en Outlook</button>
    </div>`;
  abrirModal(html);

  // Búsqueda automática — corre después de abrir el modal para no bloquear la UI.
  const buscando = $('res-ing-buscando');
  const archivoArea = $('res-ing-archivo-area');
  const manualArea = $('res-ing-manual-area');
  const r = await _buscarArchivoResolucion(nres, nsol, anio);
  if (buscando) buscando.style.display = 'none';

  const mostrarManual = (mensaje) => {
    if (manualArea) manualArea.style.display = '';
    if (mensaje && archivoArea) { archivoArea.style.display=''; archivoArea.innerHTML = `<div style="font-size:12px;color:var(--g400)">${mensaje}</div>`; }
  };

  if (!r.soportado) {
    mostrarManual('Búsqueda automática no disponible en este navegador — use Chrome o Edge de escritorio, o adjunte el archivo manualmente:');
  } else if (!r.vinculado) {
    mostrarManual('Aún no vinculaste tu carpeta de Resoluciones. Use «Vincular o cambiar carpeta de Resoluciones» abajo, o adjunte el archivo manualmente:');
  } else if (r.sinPermiso) {
    mostrarManual('Se perdió el permiso de acceso a la carpeta vinculada — vuelve a vincularla, o adjunta el archivo manualmente:');
  } else if (!r.candidatos.length) {
    mostrarManual(`No se encontró ningún archivo que coincida con Res. ${nres} o Sol. ${nsol} en "${r.carpetaBuscada}". Adjunte manualmente:`);
  } else if (r.candidatos.length === 1) {
    const c = r.candidatos[0];
    window._resIngresoDatos.fileHandle = c.handle;
    if (archivoArea) {
      archivoArea.style.display = '';
      archivoArea.innerHTML = `<div style="font-size:12px;color:#2e7d32;background:#e8f5e9;border:1px solid #a5d6a7;border-radius:6px;padding:8px 10px">
        <svg class="ic" aria-hidden="true"><use href="#i-check"/></svg>Documento detectado automáticamente: <strong>${escA(c.name)}</strong>
        <a href="javascript:void(0)" onclick="this.closest('#res-ing-archivo-area').style.display='none';document.getElementById('res-ing-manual-area').style.display='';window._resIngresoDatos.fileHandle=null;" style="margin-left:8px;font-size:12px">(usar otro archivo)</a>
      </div>`;
    }
  } else {
    // Varias coincidencias: se muestra una lista para elegir.
    if (archivoArea) {
      archivoArea.style.display = '';
      archivoArea.innerHTML = `<div style="font-size:12px;margin-bottom:6px">Se encontraron ${r.candidatos.length} documentos posibles — seleccione uno:</div>` +
        r.candidatos.map((c,i) => `<label style="display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:4px;cursor:pointer">
          <input type="radio" name="res-ing-cand" value="${escA(i)}" ${i===0?'checked':''} onchange="window._resIngresoDatos.fileHandle=window._resIngresoCandidatos[${i}].handle">
          ${escA(c.name)}
        </label>`).join('');
      window._resIngresoCandidatos = r.candidatos;
      window._resIngresoDatos.fileHandle = r.candidatos[0].handle;
    }
  }
}

async function _enviarResolucionIngresoAplicar() {
  const d = window._resIngresoDatos || {};
  const statusEl = $('res-ing-status');
  if(!d.correo) { if(statusEl) statusEl.innerHTML = '<span style="color:var(--err,#c0392b)">El importador no tiene correo registrado. Complete "Email Importacion" en Etapa I primero.</span>'; return; }
  // Nombre del documento sin esperar (el mailto debe abrirse dentro del clic).
  const fileInput = $('res-ing-file');
  const fManual = fileInput && fileInput.files && fileInput.files[0];
  const nombreArchivo = d.fileHandle ? (d.fileHandle.name || '') : (fManual ? fManual.name : '');
  const { asunto, cuerpo } = _textoCorreoResolucion(d, nombreArchivo);
  _abrirBorradorOutlook({ to: d.correo, asunto, cuerpo, adjunto: nombreArchivo || 'la Resolución firmada',
    reg: { nsol: d.nsol, res: d.nres, nombre: d.nombre, label: 'Resolución de Ingreso Enviada' } });
  // Copia del documento en Descargas, para adjuntarlo en Outlook.
  try {
    const file = d.fileHandle ? await d.fileHandle.getFile() : fManual;
    if(file) {
      const url = URL.createObjectURL(file);
      const a = document.createElement('a'); a.href = url; a.download = file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url), 5000);
    }
  } catch(e) { setS('No se pudo descargar la copia del documento: adjúntelo desde su carpeta.','warn'); }
  cerrarModal();
  setS(`Borrador de la Resolución N° ${d.folioDisplay} abierto en Outlook${nombreArchivo ? ' · ' + nombreArchivo + ' descargado' : ''}.`,'ok');
}


// Devuelve null si el Status no es un estado de Etapa I (para caer a la lógica normal).
function badgeEstadoEntrada(status, res) {
  const st = String(status||'').trim();
  const tieneRes = !!String(res||'').trim();
  if(st.indexOf('Sol. Creada')===0)   return {label:'Sol. Creada Pend. Envío PDF', cls:'badge-nv'};
  if(st.indexOf('Sol. En Envío')===0)  return {label:'Envío Incompleto', cls:'badge-err'};
  if(st.indexOf('Sol. Recibida')===0)  return {label:'Sol. Recibida Pend. Aprobación',   cls:'badge-warn'};
  if(st==='Aprobada')                  return {label:'Aprobada',           cls:'badge-ok'};
  // 'Enviada a Firma Res. Ingreso' es un estado PRE-resolución. El campo Status
  // del Sheet no se limpia automáticamente al cargar el N° de Resolución, así
  // que sin este chequeo el badge quedaba pegado acá para siempre aunque el
  // registro ya tuviera Res. asignada (calcBadgePriority ya lo consideraría
  // "No recibida"). Devolver null acá hace que el llamador caiga a esa lógica.
  if(st==='Enviada a Firma Res. Ingreso' && !tieneRes) return {label:'Enviada a Firma Res. Ingreso', cls:'badge-gd'};
  if(st==='Rechazada')                 return {label:'Rechazada',          cls:'badge-err'};
  if(st==='Cancelada')                 return {label:'Cancelada',          cls:'badge-nv'};
  if(st==='Anulada')                   return {label:'Anulada',            cls:'badge-nv'};
  return null;
}

// Los patógenos están asociados a la ESPECIE, no a la variedad — pero Detalle
// puede tener una fila por cada combinación (especie, variedad, patógeno) en
// registros antiguos/masivos. Al cargar la ficha, colapsa a una sola entrada
// por (especie, patógeno) dentro de cada tipo de análisis, fusionando campos
// (folio/resultado/técnica/etc.) por si el avance real quedó repartido entre
// las filas duplicadas — se conserva el primer valor no vacío encontrado.
function _dedupAnByType(anByType) {
  const camposMerge = ['folio','corr_desde','corr_hasta','n_muestras','estado','resultado',
    'tecnica','fecha_inf','obs','via','sps','core','aviso','ccaa_est','ccaa_real','tdm','tdm_est',
    'fem_orig','post_motivo','post_n','post_fecha','var_an'];
  // Campos que identifican una toma/análisis distinto cuando la fila aún no
  // tiene folio (p.ej. una segunda toma de muestra entomológica recién agregada).
  const camposInfo = ['n_muestras','resultado','fecha_inf','obs','sps','core','aviso',
    'ccaa_est','ccaa_real','tdm','tdm_est','var_an','compl'];
  const norm = s => String(s==null?'':s).trim();
  // Firma del análisis: Folio + Corr. Desde + Corr. Hasta. Dos filas con el
  // mismo (especie, patógeno) pero distinta firma son análisis DISTINTOS
  // (p.ej. varios folios/correlativos de PPV) y NO deben fusionarse.
  const firma = r => [norm(r.folio), norm(r.corr_desde), norm(r.corr_hasta)].join('|');
  // Una fila sin firma solo es duplicado de otra si NO aporta ningún dato que
  // la otra no tenga (todos sus campos con valor son iguales en la otra).
  // Si trae una fecha u otro dato propio, es una toma distinta y se conserva.
  const esRedundante = (row, destino) => camposInfo.every(c => !norm(row[c]) || norm(row[c]) === norm(destino[c]));
  Object.keys(anByType).forEach(k => {
    const filas = anByType[k] || [];
    const conservar = new Array(filas.length).fill(false);
    const porFirma = new Map();   // especie||patogeno||firma -> fila conservada
    // 1ª pasada: filas con folio/correlativos
    filas.forEach((row, i) => {
      const f = firma(row); if(f === '||') return;
      const key = norm(row.especie) + '||' + norm(row.patogeno) + '||' + (norm(row.compl) ? 'C' : '') + '||' + f;
      const previo = porFirma.get(key);
      if(!previo) { porFirma.set(key, row); conservar[i] = true; }
      else camposMerge.forEach(c => { if(!previo[c] && row[c]) previo[c] = row[c]; });
    });
    // 2ª pasada: filas sin firma — se descartan solo si son redundantes con
    // alguna fila ya conservada del mismo (especie, patógeno).
    filas.forEach((row, i) => {
      if(firma(row) !== '||') return;
      const key = norm(row.especie) + '||' + norm(row.patogeno) + '||' + (norm(row.compl) ? 'C' : '');
      const dup = filas.some((otra, j) => conservar[j] && j !== i &&
        norm(otra.especie) + '||' + norm(otra.patogeno) + '||' + (norm(otra.compl) ? 'C' : '') === key && esRedundante(row, otra));
      if(!dup) conservar[i] = true;
    });
    anByType[k] = filas.filter((_, i) => conservar[i]);
  });
  return anByType;
}


async function cargarFilaMulti(rows) {
  if(!rows||!rows.length) return;
  limpiarFormSilent();
  const r=rows[0];
  // Store for fallback in buildRows (fields not yet rendered don't overwrite sheet data)
  _lastLoadedRow = r;
  // Pre-invalidate esp key so renderCierreTabs won't use stale data during async load
  const _thisRes=String(r['Res.']||''). trim();
  const _thisSol=String(r['Solicitud']||''). trim();
  window._loadedEspKey = '__loading__'+_thisRes+'|'+_thisSol;
  _estabRows = []; // reset so renderEstablecimientoTable refreshes on next render
  // Etapa I
  selEl('f1-imp', (r['Importador']||'').trim());
  selPaisAuto(r['Origen']||''); onPais();
  sv('f1-fech-rec', fmtD(r['Fecha Recepcion']||r['Fecha Solicitud']||''));
  sv('f1-rut', r['Rut']||'');
  sv('f1-rep', r['Representante']||'');
  sv('f1-prov', r['Proveedor']||'');
  sv('f1-vivero', r['Cod. Registro Vivero']||'');
  sv('f1-nsol', r['Solicitud']||'');
  selEl('f1-uso', r['Uso']||'');
  sv('f1-prov-ciudad', r['Ciudad Proveedor']||'');
  selEl('f1-frio', r['Req Frio']||'');
  sv('f1-horas-frio', r['Horas Frio']||'');
  selEl('f1-pto', r['Pto Ingreso']||'');
  actualizarTimbreAprob(r['Status']||'');
  sv('f1-cda',       r['N° CDA']||'');
  sv('f1-cert-fito', r['N° Cert. Fitosanitario']||'');
  _restoreDocLinks(r);
  sv('f1-fing', fmtD(r['Fecha Ing. Solicitada']||''));
  // Contraparte — load from saved record first; onImp() fills what's still empty
  sv('f1-cp1-nombre', r['Contraparte Importacion']||'');
  sv('f1-cp1-tel',    r['Tel Importacion']||'');
  sv('f1-cp1-email',  r['Email Importacion']||'');
  sv('f1-cp2-nombre', r['Contraparte Territorial']||'');
  sv('f1-cp2-tel',    r['Tel Territorial']||'');
  sv('f1-cp2-email',  r['Email Territorial']||'');
  // Populate field cache from loaded record — protects values if DOM not rendered at save time
  const _cacheIds = [
    // E1
    'f1-prov','f1-vivero','f1-rep','f1-cda','f1-cert-fito',
    'f1-rut','f1-tel','f1-email','f1-dir','f1-ciudad',
    'f1-prov-ciudad','f1-horas-frio','f1-cp1-nombre','f1-cp1-tel','f1-cp1-email',
    'f1-cp2-nombre','f1-cp2-tel','f1-cp2-email',
    // E2
    'f2-nres','f2-anio-res','f2-fres','f2-vigdesde','f2-vighasta',
    'f2-vfin-desde','f2-vfin-hasta','f2-res-mod','f2-fres-mod','f2-prorroga',
    // E3
    'f3-fing','f3-anio','f3-nplan','f3-finj','f3-flev','f3-frc1','f3-frc2','f3-aviso',
    // E6/E7
    'f6-obs','f6-stat','f6-term','f6-lib','f6-nrest','f6-frterm','f6-fent','f6-afirma','f6-var-pend',
  ];
  if(!window._fieldCache) window._fieldCache={};
  _cacheIds.forEach(id=>{
    const el=document.getElementById(id);
    if(el && el.value) window._fieldCache[id]=el.value;
  });
  // Call onImp AFTER loading sheet values — fills any remaining empty contraparte fields
  // setTimeout ensures DOM is settled and refImportadores fully available
  if(refImportadores.length) {
    setTimeout(onImp, 150);
  } else {
    loadRefData().then(()=>{ selEl('f1-imp', (r['Importador']||'').trim()); setTimeout(onImp, 150); });
  }
  // Backfill Ciudad Proveedor desde la pestaña Proveedores (fuente de verdad) cuando
  // el registro guardado no la tiene (ej. registros antiguos) — mismo patrón que onImp arriba.
  if(!v('f1-prov-ciudad')) {
    if(refProveedores.length) {
      setTimeout(onProv, 150);
    } else {
      loadRefData().then(()=>{ setTimeout(onProv, 150); });
    }
  }
  // Etapa II
  sv('f2-nres', r['Res.']||'');
  // Derive año resolución — from Fecha Res., fallback to Fecha Solicitud year, then current year
  const _anioRes = fmtD(r['Fecha Res.']||'').substring(0,4) ||
                   fmtD(r['Fecha Solicitud']||'').substring(0,4) ||
                   String(new Date().getFullYear());
  sv('f2-anio-res', _anioRes);
  sv('f2-fres', fmtD(r['Fecha Res.']||''));
  sv('f2-vigdesde', fmtD(r['Vigencia Desde']||''));
  sv('f2-vfin-desde', fmtD(r['Vigencia Final Desde']||''));
  sv('f2-vfin-hasta', fmtD(r['Vigencia Final Hasta']||''));
  sv('f2-res-mod', r['Res. Modificacion']||'');
  sv('f2-fres-mod', fmtD(r['Fec. Mod.']||''));
  sv('f2-prorroga', fmtD(r['Prórroga']||''));
  calcVigencia();
  autoProceso();
  autoEstadoRes();
  // Stored Estado Res. wins over auto if present
  if(r['Estado Res.']) selEl('f2-estado', r['Estado Res.']);
  selEl('f2-recibida', r['Recibida']||'');
  // Etapa III
  sv('f3-fing', fmtD(r['Fecha de Ingreso']||''));
  const _anioIng = r['Año de Ingreso'] ||
    (fmtD(r['Fecha de Ingreso']||'').substring(0,4)) ||
    (fmtD(r['Fecha Res.']||'').substring(0,4)) ||
    (fmtD(r['Fecha Solicitud']||'').substring(0,4)) || '';
  sv('f3-anio', _anioIng);
  selEl('f3-cub', r['Cubículo']||r['Cubiculo']||'');
  selEl('f3-cub2', r['Cubículo2']||r['Cubiculo2']||'');
  sv('f3-nplan', r['N° Plantas']||'');
  sv('f3-finj', fmtD(r['Fecha Injertación']||r['Fecha Inyertacion']||''));
  sv('f3-flev', fmtD(r['Fecha aprox. Levant.']||''));
  sv('f3-frc1', fmtD(r['Fecha Recuento 1']||''));
  sv('f3-frc2', fmtD(r['Fecha Recuento 2']||''));
  sv('f3-aviso', r['Aviso Recuento']||'');
  selEl('f3-estado', r['Estado']||'');
  sv('f3-resdestr', r['Res. Destrucción/Eliminación']||'');
  sv('f3-fresdestr', fmtD(r['Fecha Res. Destrucción/Eliminación']||''));
  // Etapa VI
  sv('f6-nrest', r['Res. Término']||r['Res. Termino']||'');
  sv('f6-frterm', fmtD(r['Fecha Res.4']||''));
  sv('f6-fent', fmtD(r['Entregada']||''));
  selEl('f6-term', r['Terminada']||'');
  selEl('f6-lib', r['Liberada']||'');
  selEl('f6-stat', r['Status']||'');
  sv('f6-resdestr', r['Res. Destrucción/Eliminación']||'');
  sv('f6-fresdestr', fmtD(r['Fecha Res. Destrucción/Eliminación']||''));
  // Corrige registros históricos: si ya tienen Fecha Entrega pero el Status
  // guardado no quedó como 'Entregada', se corrige al cargar la ficha.
  autoStatusPorEntrega();
  sv('f6-obs', r['Obs.']||'');
  sv('f6-var-pend', r['Obs. Entrega Parcial']||'');
  selEl('f6-afirma', r['A Firma Res. Termino']||r['A firma']||'');
  updateStatusBadge();
  // Build species table — prefer Material sheet (dedicated), fallback to Detalle rows
  const res=String(r['Res.']||'').trim();
  const sol=String(r['Solicitud']||'').trim();
  let espData = [];
  try {
    const matRows = await loadMaterialForRecord(res, sol);
    if(matRows.length) {
      espData = matRows.map(x=>({
        especie:     cleanEspecie(x['Especie']||''),
        variedad:    x['Variedad']||'',
        tipo:        normalizeTipoMaterial(x['Tipo Material']||''),
        cant:        x['Cantidad']||'',
        portainjerto:x['Portainjerto']||'',
        nplan:       x['N° Plantas']||'',
        cantReal:    x['Cant. Real'] !== undefined ? x['Cant. Real'] : (x['Cantidad']||''),
        // Registros guardados antes con el check borrado por diferencia de cantidad: si hay Cant. Real > 0, llegó.
        ok:          (x['Recibida']   !== undefined ? x['Recibida']!=='0' : true) || (parseFloat(x['Cant. Real'])||0) > 0,
        nplanEstab:  x['N° Plantas Establ.']||x['N° Plantas']||'',
        // Guard against old column-shift: if Observaciones contains a number
        // and N° Plantas Brotadas is empty, the data was written before the
        // Brotadas column existed — move the value to nplanBrot, clear obs.
        obs:         (()=>{
          const rawObs  = x['Observaciones']||'';
          const rawBrot = x['N° Plantas Brotadas']||'';
          if(!rawBrot && rawObs !== '' && !isNaN(parseFloat(rawObs)) && isFinite(rawObs)) return '';
          return rawObs;
        })(),
        nplanBrot:   (()=>{
          const rawObs  = x['Observaciones']||'';
          const rawBrot = x['N° Plantas Brotadas']||'';
          if(rawBrot) return rawBrot;
          if(rawObs !== '' && !isNaN(parseFloat(rawObs)) && isFinite(rawObs)) return rawObs;
          return '';
        })(),
        brotR1:      x['Brotadas R1']||'',
        brotR2:      x['Brotadas R2']||'',
        nplanEstadia: x['N° Plantas Estadía']||x['N° Plantas Estadia']||x['N° Plantas']||'',
        nplanFin:     x['N° Plantas Finales']||'',
        entregaFinal: x['Entregada Final']!==undefined ? x['Entregada Final']!=='0' : true,
      }));
    }
  } catch(e) { /* fall through to Detalle-based espData */ }

  if(!espData.length) {
    // Fallback: build from Detalle rows — deduplicate by especie+variedad
    const seenEsp = new Set();
    rows.filter(x => x['Especie']||x['Variedades']||x['Tipo Material'])
      .forEach(x => {
        const key = (x['Especie']||'') + '||' + (x['Variedades']||x['Variedad']||'');
        if(seenEsp.has(key)) return;
        seenEsp.add(key);
        espData.push({
          especie:     cleanEspecie(x['Especie']||''),
          variedad:    x['Variedades']||x['Variedad']||'',
          tipo:        normalizeTipoMaterial(x['Tipo Material']||''),
          cant:        x['Cantidad']||'',
          portainjerto:x['Portainjerto']||'',
          nplan:       x['N° Plantas']||'',
          // Verif defaults when Material sheet unavailable
          cantReal:    x['Cantidad']||'',
          ok:          true,
          nplanEstab:  x['N° Plantas']||'',
          nplanEstadia:x['N° Plantas']||'',
        });
      });
  }

  window._loadedEspData = espData; // store for estadía table
  window._loadedEspKey = res + '|' + sol; // key to validate freshness
  renderEspTable(espData);
  renderVerifTable(espData);
  // Load analysis rows
  const anByType={V:[],H:[],B:[],F:[],E:[],N:[]};
  rows.forEach(x=>{
    const tipo=String(x['Análisis']||x['Analisis']||'').toUpperCase();
    const pat=x['Patógenos']||x['Patogenos']||'';
    if(!tipo&&!pat) return;
    const _f=x['Folio']||'', _cd=x['Corr. Desde']||'', _ch=x['Corr. Hasta']||'';
    const _r=x['Resultado']||'';
    // Show — if no folio/corr and resultado is blank or 'Negativo' (default from old data)
    // Clean resultado: if no folio/corr/informe, always empty (shows — in select)
    const _hasFin  = !!(x['Fecha Informe Fitosanitario']||'').trim();
    // Only strip placeholder/garbage values; preserve all real results (Negativo, N/A, etc.)
    const _badRes  = ['-','—','--'];
    const _resLow  = (_r||'').toString().trim().toLowerCase();
    const _rfix    = (!_f && !_cd && !_ch && !_hasFin) ? _naSinSint(x,_r)
                   : (_badRes.includes(_resLow) ? '' : (_r||''));

    const row={especie:cleanEspecie(x['Especie']||''),patogeno:pat,tipo_an:x['Análisis']||'',
      ccaa_est:fmtD(x['Fecha estimada de CCAA']||''),ccaa_real:fmtD(x['Fecha Real de CCAA']||''),
      tdm_est:fmtD(x['Fecha Estimada Muestreo']||''),tdm:fmtD(x['Fecha muestreo/Indexaje']||''),
      envio:fmtD(x['Fecha de envío']||''),
      folio:_f,corr_desde:_cd,corr_hasta:_ch,
      n_muestras:x['N° Muestras']||'',estado:x['Estado Análisis']||x['Estado Analisis']||'',
      resultado:_rfix,tecnica:x['Técnica']||x['Tecnica']||'',
      fecha_inf:fmtD(x['Fecha Informe Fitosanitario']||''),obs:x['Obs.']||'',
      via:x['Via']||'',
      sps:x['SPS análisis']||x['SPS analisis']||'',core:x['CORE/Factura']||'',
      aviso:x['Fecha Aviso SPS']||'',rec:x['Fecha Recordatorio SPS']||'',recn:x['N° Recordatorios SPS']||'',
      condSolicitada:x['Cond Ambiental Solicitada']||'',
      fem_orig:fmtD(x['Fecha Estimada Muestreo Original']||''),
      post_motivo:x['Motivo Postergación Muestreo']||'',
      post_n:x['N° Postergaciones Muestreo']||'',
      post_fecha:fmtD(x['Fecha Postergación Muestreo']||''),
      var_an:x['Variedades Análisis']||'',
      compl:x['Muestreo Complementario']||''};
    const k=tipo.includes('VIROL')?'V':tipo.includes('MICOL')?'H':tipo.includes('BACTERIOL')?'B':
            tipo.includes('FITOPLASMA')?'F':tipo.includes('ENTOMOL')?'E':tipo.includes('NEMATOL')?'N':'V';
    anByType[k].push(row);
  });
  anRows=_dedupAnByType(anByType);
  // Etapas refs
  updateReadonlyRefs();
  updateResBars();
  // Active record — res/sol already declared above
  const yr=fmtD(r['Fecha Res.']||'').substring(0,4);
  _isEditMode=false;
  buildRecordIndex();
  setActiveRecord(res, yr, rows);
  clearDirty();
  if (typeof _actualizarBadgeCondicionesFicha === 'function') _actualizarBadgeCondicionesFicha(rows);
  if (typeof cargarBitacoraCondiciones === 'function') cargarBitacoraCondiciones(sol);
  // Navigate to Etapa II if has resolution, otherwise Etapa I
  goStage(res ? 2 : 1);
}

function limpiarFormSilent() {
  clearFieldCache();
  if(typeof actualizarTimbreAprob==='function') actualizarTimbreAprob('');
  window._f1DocLink = ''; window._f2DocLink = ''; window._extractedData = null;
  ['f1-doc-view','f2-doc-view','f1-timbre-view'].forEach(id => { const el=document.getElementById(id); if(el) el.style.display='none'; });
  ['f1-extract-result','f2-extract-result'].forEach(id => { const el=document.getElementById(id); if(el) el.innerHTML=''; });
  _lastLoadedRow = {};
  ['f1-fech-rec','f1-rut','f1-rep','f1-tel','f1-dir','f1-ciudad','f1-comuna','f1-reg-imp',
   'f1-email','f1-cp1-nombre','f1-cp1-email','f1-cp1-tel','f1-cp2-nombre','f1-cp2-email','f1-cp2-tel',
   'f1-prov','f1-prov-ciudad','f1-zona-ce','f1-vivero','f1-fing','f1-horas-frio',
   'f2-nres','f2-anio-res','f2-fres','f2-vigdesde','f2-vighasta','f2-prorroga',
   'f2-res-mod','f2-fres-mod','f2-vfin-desde','f2-vfin-hasta',
   'f3-fing','f3-anio','f3-nplan','f3-nvar','f3-finj','f3-flev','f3-frc1','f3-frc2','f3-aviso',
   'f1-cda','f1-cert-fito',
   'f6-nrest','f6-frterm','f6-fent','f6-obs','f6-var-pend','f6-firma-resp','f6-firma-cargo','f6-firma-tel','f6-firma-email'
  ].forEach(id=>{ const e=$(id); if(e) e.value=''; });
  ['f1-imp','f1-pais','f1-uso','f1-frio','f1-pto',
   'f2-estado','f2-recibida','f2-proceso',
   'f3-estado','f3-cub','f3-cub2','f6-term','f6-lib','f6-stat','f6-afirma']
    .forEach(id=>{ const e=$(id); if(e) e.value=''; });
  selEl('f1-proceso','Sin Res.');
  sv('f1-oficina','Red Laboratorios SAG - ECA');
  sv('f1-region','Metropolitana');
  autoProceso();
  autoEstadoRes();
  anRows={V:[],H:[],B:[],F:[],E:[],N:[]}; _anRowsModified=false;
  verifRows=[];
  window._resEspRows=null;
  window._loadedEspData=null;
  window._loadedEspKey=null;
  // Clear all dynamic table bodies immediately — prevents stale data flash when switching records
  // Etapa III — Establecimiento
  const _estabTb=document.getElementById('estab-mat-body');
  if(_estabTb) _estabTb.innerHTML='';
  const _consol=document.getElementById('esp-consolidado');
  if(_consol) _consol.innerHTML='';
  // Etapa IV — Análisis (6 tab panels, each rebuilt by renderAnalisisTabs)
  for(let _i=0;_i<6;_i++){
    const _ab=document.getElementById('an-body-'+_i);
    if(_ab) _ab.innerHTML='';
  }
  // Etapa V — Cobro
  const _cb=document.getElementById('cobro-body');
  if(_cb) _cb.innerHTML='';
  const _ecb=document.getElementById('estimacion-cobro-body');
  if(_ecb) _ecb.innerHTML='';
  // Etapa VI — Recuento
  const _pb=document.getElementById('plantas-body');
  if(_pb) _pb.innerHTML='';
  clearDirty();
  renderEspTable();
  renderVerifTable();
}

function nuevaSolicitud() {
  showModal('Nueva Solicitud',`Se limpiaran todos los campos. La proxima solicitud sera N° ${calcNextSol()}.`,
    ()=>{ closeModal(); limpiarFormSilent(); clearActiveRecord(); sv('f1-nsol',String(calcNextSol())); sv('f1-oficina','Red Laboratorios SAG - ECA'); goStage(1); setS('Listo para nueva Solicitud N° '+calcNextSol(),'ok'); },
    'Continuar','btn-nv');
}

function calcNextSol() {
  const nums=gsData.map(r=>parseInt(r['Solicitud'])||0).filter(n=>n>0);
  return Math.max(263, nums.length?Math.max(...nums):262) + 1;
}

// ── ETAPA I ──
function loadImportadores() {
  const sel=$('f1-imp'); if(!sel) return;
  sel.innerHTML='<option value="">— Seleccionar —</option>';
  const imps=[...new Set(gsData.map(r=>r['Importador']||'').filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
  if(typeof IMP_DATA !== 'undefined') {
    Object.keys(IMP_DATA).sort((a,b)=>a.localeCompare(b,'es')).forEach(n=>{ const o=document.createElement('option'); o.value=n; o.textContent=n; sel.appendChild(o); });
  } else {
    imps.forEach(n=>{ const o=document.createElement('option'); o.value=n; o.textContent=n; sel.appendChild(o); });
  }
}

function onImp() {
  const imp = v('f1-imp');
  if(!imp) return;
  // If ref data not loaded yet, try loading first
  if(!refImportadores.length) {
    if(_refLoading) {
      // Already loading - wait and retry
      setTimeout(()=>onImp(), 800);
      return;
    }
    setS('Cargando datos de importadores...','');
    loadRefData().then(()=>onImp());
    return;
  }

  // Normalize: lowercase, remove trailing dots/spaces
  const norm = s => (s||'').toLowerCase().trim().replace(/\.+$/,'').replace(/\s+/g,' ');
  let found = refImportadores.find(r => norm(r['Nombre']) === norm(imp));
  if(found) {
    // Use flexible key matching - try multiple possible column name variants
    // Named key lookup with positional fallback (col index as string)
    const get = (obj, ...keys) => {
      for(const k of keys){ if(obj[k]) return obj[k]; }
      return '';
    };
    // Positional fallback: if sheet has no named headers, keys are '0','1',...
    // Importadores positional layout: 0=Nombre,1=RUT,2=Tel,3=Email,4=Dir,5=Ciudad,
    //   6=Contraparte Imp,7=Tel Cp Imp,8=Email Cp Imp,9=Contraparte Cuar,10=Tel Cp Cuar,11=Email Cp Cuar
    const gpos = (obj, idx) => obj[String(idx)]||obj[idx]||'';
    const hasNamedKeys = Object.keys(found).some(k=>isNaN(k));
    // Only fill if empty — preserve values already loaded from Sheet record
    if(!v('f1-rut'))    sv('f1-rut',    get(found,'RUT','Rut','rut'));
    if(!v('f1-tel'))    sv('f1-tel',    get(found,'Telefono','Teléfono','Tel','telefono'));
    if(!v('f1-email'))  sv('f1-email',  get(found,'Email','email','Correo'));
    if(!v('f1-dir'))    sv('f1-dir',    get(found,'Direccion','Dirección','direccion'));
    if(!v('f1-ciudad')) sv('f1-ciudad', get(found,'Ciudad','ciudad'));
    if(!v('f1-comuna')) sv('f1-comuna', get(found,'Comuna','comuna'));
    if(!v('f1-reg-imp')) sv('f1-reg-imp', get(found,'Región','Region','region'));
    // Contraparte Importacion — try multiple column name variants that SAG sheets may use
    sv('f1-cp1-nombre', v('f1-cp1-nombre') || get(found,
      'Contraparte Importacion','Contraparte Importación','ContraparteImportacion',
      'Contraparte importacion','cp1','Contraparte 1'));
    sv('f1-cp1-tel',    v('f1-cp1-tel')    || get(found,
      'Tel Contraparte Importacion','Tel Contraparte Importación',
      'Telefono Contraparte Importacion','Teléfono Contraparte Importacion',
      'Tel Contraparte importacion','Tel cp1','Telefono cp1','tel1'));
    sv('f1-cp1-email',  v('f1-cp1-email')  || get(found,
      'Email Contraparte Importacion','Email Contraparte Importación',
      'Email cp1','email1'));
    // Contraparte Territorial/Cuarentena
    sv('f1-cp2-nombre', v('f1-cp2-nombre') || get(found,
      'Contraparte Cuarentena','ContraparteCuarentena','Contraparte Territorial',
      'Contraparte cuarentena','cp2','Contraparte 2'));
    sv('f1-cp2-tel',    v('f1-cp2-tel')    || get(found,
      'Tel Contraparte Cuarentena','Telefono Contraparte Cuarentena',
      'Teléfono Contraparte Cuarentena','Tel Contraparte Territorial',
      'Tel cp2','Telefono cp2','tel2'));
    sv('f1-cp2-email',  v('f1-cp2-email')  || get(found,
      'Email Contraparte Cuarentena','Email Contraparte Territorial',
      'Email cp2','email2'));
    // Positional fallback: if none of the named lookups worked, try column index
    if(!hasNamedKeys || Object.keys(found).every(k=>!isNaN(k))) {
      if(!v('f1-cp1-nombre')) sv('f1-cp1-nombre', gpos(found,6));
      if(!v('f1-cp1-tel'))    sv('f1-cp1-tel',    gpos(found,7));
      if(!v('f1-cp1-email'))  sv('f1-cp1-email',  gpos(found,8));
      if(!v('f1-cp2-nombre')) sv('f1-cp2-nombre', gpos(found,9));
      if(!v('f1-cp2-tel'))    sv('f1-cp2-tel',    gpos(found,10));
      if(!v('f1-cp2-email'))  sv('f1-cp2-email',  gpos(found,11));
    }
    setS('Importador cargado: '+imp,'ok');
  } else if(typeof IMP_DATA!=='undefined' && IMP_DATA[imp]) {
    // Fallback to embedded data
    sv('f1-rut', IMP_DATA[imp].rut||'');
  }
  updateReadonlyRefs();
}

function loadPaises() {
  const sel=$('f1-pais'); if(!sel) return;
  const vistos = new Set();
  gsData.forEach(r => {
    const raw = (r['Origen']||'').trim();
    if(!raw) return;
    const norm = normalizePais(raw)||raw;
    vistos.add(norm);
  });
  ['Alemania','Argentina','Australia','Bélgica','Canadá','CE','China','España',
   'Estados Unidos','Francia','Holanda','Israel','Italia','Japón','México',
   'Nueva Zelanda','Países Bajos','Portugal','República Checa','Sudáfrica'
  ].forEach(p=>vistos.add(p));
  sel.innerHTML='<option value="">— Seleccionar —</option>';
  [...vistos].sort((a,b)=>a.localeCompare(b,'es')).forEach(p=>{
    const o=document.createElement('option'); o.value=p; o.textContent=p; sel.appendChild(o);
  });
}

const CE_PAISES = ["Alemania", "Austria", "Bélgica", "España", "Francia", "Holanda", "Italia", "Países Bajos", "República Checa", "BELGICA", "FRANCIA"];

// Normalización robusta de nombre de proveedor para comparar/matchear contra la pestaña
// Proveedores: quita acentos, apóstrofes/comillas tipográficas y puntuación, colapsa espacios.
// Un simple lowercase+trim no detecta "Zaiger's Genetics" == "ZAIGER GENETICS" y genera
// falsos "proveedor nuevo" (duplicados en el Sheet) o falla el autocompletado de Ciudad.
const normProvNombre = s => String(s||'')
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'') // quitar acentos
  .toLowerCase().trim()
  .replace(/['’`.,]/g,'')  // quitar apóstrofes/comillas y puntos/comas
  .replace(/\s+/g,' ');

function onProv() {
  const prov = v('f1-prov').trim();
  if(!prov || !refProveedores.length) return;
  const found = refProveedores.find(r => normProvNombre(r['Nombre']) === normProvNombre(prov));
  if(found) {
    if(found['Ciudad']) sv('f1-prov-ciudad', found['Ciudad']);
  }
}
// Alias map: normalize country name variants to canonical value in the dropdown
const PAIS_ALIASES = {
  // USA variants
  'usa':            'Estados Unidos',
  'eeuu':           'Estados Unidos',
  'ee.uu.':         'Estados Unidos',
  'ee uu':          'Estados Unidos',
  'estados unidos de america': 'Estados Unidos',
  'united states':  'Estados Unidos',
  'united states of america': 'Estados Unidos',
  'us':             'Estados Unidos',
  // Chile
  'chile':          'Chile',
  // España
  'espana':         'España',
  'spain':          'España',
  // Francia
  'france':         'Francia',
  // Italia
  'italy':          'Italia',
  // Alemania
  'germany':        'Alemania',
  'deutschland':    'Alemania',
  // Países Bajos
  'holanda':        'Países Bajos',
  'netherlands':    'Países Bajos',
  'holland':        'Países Bajos',
  // Bélgica
  'belgica':        'Bélgica',
  'belgium':        'Bélgica',
  // Austria
  'austria':        'Austria',
  // Portugal
  'portugal':       'Portugal',
  // Australia
  'australia':      'Australia',
  // Nueva Zelanda
  'nueva zelanda':  'Nueva Zelanda',
  'new zealand':    'Nueva Zelanda',
  // Sudáfrica
  'sudafrica':      'Sudáfrica',
  'south africa':   'Sudáfrica',
  // Israel
  'israel':         'Israel',
  // Canadá
  'canada':         'Canadá',
  // México
  'mexico':         'México',
  // Argentina
  'argentina':      'Argentina',
  // Brasil
  'brasil':         'Brasil',
  'brazil':         'Brasil',
};

function normalizePais(raw) {
  if(!raw) return raw;
  const key = raw.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g,'')  // strip accents for matching
    .trim();
  if(PAIS_ALIASES[key]) return PAIS_ALIASES[key];
  return raw; // return as-is — may still match dropdown exactly
}

function selPaisAuto(raw) {
  if(!raw) return;
  const normalized = normalizePais(raw);
  const sel = $('f1-pais'); if(!sel) return;
  // Try exact match first
  const opts = [...sel.options];
  let match = opts.find(o => o.value === normalized);
  if(!match) {
    // Case-insensitive fallback
    const lc = normalized.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    match = opts.find(o => o.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'') === lc);
  }
  if(match) { sel.value = match.value; onPais(); }
}

function onPais() {
  const pais = v('f1-pais');
  const isCE = CE_PAISES.includes(pais);
  sv('f1-zona-ce', isCE ? 'Comunidad Europea (CE)' : (pais ? 'Fuera de CE' : ''));
  actualizarBadgeFitosanitario();
}

function loadCubiculos() {
  const cubs=[];
  for(let g=1;g<=7;g++) for(let s=1;s<=10;s++) cubs.push(g+'.'+s);
  ['f3-cub','f3-cub2'].forEach(sid => {
    const sel=$(sid); if(!sel) return;
    const isSecond = sid==='f3-cub2';
    sel.innerHTML = isSecond ? '<option value="">—</option>' : '<option value="">— Seleccionar —</option>';
    cubs.forEach(c=>{ const o=document.createElement('option'); o.value=c; o.textContent=c; sel.appendChild(o); });
  });
}

function loadProveedores() {
  const dl=$('prov-dl'); if(!dl) return;
  const saved=JSON.parse(localStorage.getItem('eca_proveedores')||'[]');
  const fromData=[...new Set(gsData.map(r=>r['Proveedor']||'').filter(Boolean))];
  const all=[...new Set([...saved,...fromData])].sort((a,b)=>a.localeCompare(b,'es'));
  dl.innerHTML=all.map(p=>`<option value="${escA(p.replace(/"/g,'&quot;'))}">`).join('');
}

function autoFillFingAsig(dateStr) {
  // auto-fill if needed
}

// ── TIPO MATERIAL NORMALIZE ──
function normalizeTipoMaterial(raw) {
  if(!raw) return '';
  const lc = raw.toLowerCase().trim();
  if(/ramilla/.test(lc) || /yemera/.test(lc)) return 'Ramillas Yemeras';
  if(/estaca/.test(lc)) return 'Estacas';
  if(/esqueje/.test(lc)) return 'Esquejes';
  if(/in vitro/.test(lc) || /invitro/.test(lc)) return 'In Vitro';
  if(/raiz desnuda/.test(lc) || /raíz desnuda/.test(lc)) return 'Plantas a raiz desnuda';
  if(/semilla/.test(lc)) return 'Semillas';
  return raw; // keep as-is if no match
}

// Fill-down: copy value from row above to all empty rows below in same column
function fillDownCol(colPrefix, startIdx) {
  const srcVal = colPrefix==='et'
    ? (document.getElementById('et-'+startIdx)?.value||'')
    : (document.getElementById(colPrefix+'-'+startIdx)?.value||'');
  if(!srcVal) return;
  const tbody = $('esp-body'); if(!tbody) return;
  const count = tbody.children.length;
  for(let i=startIdx+1; i<count; i++) {
    const el = colPrefix==='et'
      ? document.getElementById('et-'+i)
      : document.getElementById(colPrefix+'-'+i);
    if(el && !el.value) el.value = srcVal;
  }
}

// ── SPECIES TABLE ──
function renderEspTable(data) {
  const tbody=$('esp-body'); if(!tbody) return;
  const rows=data||[{},{},{},{}];
  tbody.innerHTML='';
  rows.forEach((r,i)=>{ tbody.appendChild(makeEspRow(i,r,i>0?rows[i-1]:null)); });
  // Totals footer
  const table=tbody.closest('table');
  let tfoot=table.querySelector('tfoot');
  if(!tfoot){ tfoot=document.createElement('tfoot'); table.appendChild(tfoot); }
  const varCount=rows.filter(r=>r.especie).reduce((s,r)=>
    s+(r.variedad?(r.variedad.split(/[,;\/]/).map(x=>x.trim()).filter(Boolean).length):0),0);
  const nplanTotal=rows.reduce((s,r)=>s+(parseInt(r.nplan)||0),0);
  tfoot.innerHTML=`<tr style="background:var(--gold-bg);border-top:2px solid var(--gd)">
    <td style="padding:6px 8px;font-weight:700;font-size:12px;color:var(--inkv);font-style:italic">Total</td>
    <td style="padding:6px 8px;font-family:var(--mono);font-weight:700;text-align:center;color:var(--inkv)">${varCount||'—'}</td>
    <td></td><td></td><td></td>
    <td style="padding:6px 8px;font-family:var(--mono);font-weight:700;text-align:center;color:var(--inkv)">${nplanTotal||'—'}</td>
    <td></td>
    <td></td>
  </tr>`;
  actualizarBadgeFitosanitario();
}

function makeEspRow(i, r, prevRow) {
  const tr=document.createElement('tr');
  const tiposOpts=['','Estacas','Esquejes','In Vitro','Plantas a raiz desnuda','Ramillas Yemeras','Semillas']
    .map(t=>`<option${t===(r.tipo||'')?' selected':''}>${t}</option>`).join('');
  // Copy button - copies especie, tipo, portainjerto from previous row
  const copyBtn = prevRow
    ? `<button onclick="copiarFila(${i})" title="Copiar especie, tipo y portainjerto de la fila anterior"
        style="background:none;border:1px solid var(--g200);border-radius:6px;cursor:pointer;font-size:12px;
        padding:1px 5px;color:var(--g400);margin-right:3px" tabindex="-1">↓</button>`
    : '';
  // Fill-down button: appears only if row > 0
  const fdBtn = i>0
    ? `<button onclick="fillDownCol('et',${i-1})" title="Rellenar tipo hacia abajo"
        style="background:none;border:1px solid var(--g200);border-radius:6px;cursor:pointer;font-size:11px;
        padding:1px 4px;color:var(--gd);margin-left:2px;flex-shrink:0;vertical-align:middle" tabindex="-1">↓</button>`
    : '';
  const fdCantBtn = i>0
    ? `<button onclick="fillDownCol('ec',${i-1})" title="Rellenar cantidad hacia abajo"
        style="background:none;border:1px solid var(--g200);border-radius:6px;cursor:pointer;font-size:11px;
        padding:1px 4px;color:var(--gd);margin-left:2px;flex-shrink:0;vertical-align:middle" tabindex="-1">↓</button>`
    : '';
  tr.innerHTML=`
    <td style="display:flex;align-items:center;gap:2px">
      ${copyBtn}
      <input id="es-${i}" value="${esc(r.especie||'')}" placeholder="Especie..." 
        list="esp-dl" style="font-style:italic;flex:1;text-align:center" onblur="actualizarBadgeFitosanitario()">
    </td>
    <td><input id="ev-${i}" value="${esc(r.variedad||'')}" placeholder="Variedad(es)..." style="text-align:center"></td>
    <td>
      <select id="et-${i}" style="text-align:center;width:calc(100% - 28px)">${tiposOpts}</select>${fdBtn}
    </td>
    <td>
      <input type="number" id="ec-${i}" value="${escA(r.cant||'')}" min="0" style="font-family:var(--mono);text-align:center;width:calc(100% - 28px)">${fdCantBtn}
    </td>
    <td><input id="ep-${i}" value="${esc(r.portainjerto||'')}" list="pi-dl" placeholder="Portainjerto..." style="text-align:center" oninput="autoFillDownEsp('ep',${i})"></td>
    <td><input type="number" id="en-${i}" value="${escA(r.nplan||'')}" min="0" style="font-family:var(--mono);text-align:center;width:100%" oninput="autoFillDownEsp('en',${i})"></td>
    <td style="text-align:center"><span id="ef-${i}" class="badge badge-nv" style="font-size:11px"></span></td>
    <td><button class="del-btn" onclick="delEspRow(${i})">×</button></td>`;
  return tr;
}

function autoFillDownEsp(prefix, i) {
  // Only auto-fill when editing row 0 — propagate to empty rows below
  if(i !== 0) return;
  const srcEl = document.getElementById(prefix+'-0');
  if(!srcEl) return;
  const val = srcEl.value;
  if(!val) return;
  let j = 1;
  while(true) {
    const el = document.getElementById(prefix+'-'+j);
    if(!el) break; // no more rows
    if(!el.value) el.value = val; // only fill if still empty (manual edits respected)
    j++;
  }
  markDirty();
}

function copiarFila(i) {
  // Copy especie, tipo, portainjerto from row i-1 to row i
  const prevEsp  = document.getElementById(`es-${i-1}`)?.value||'';
  const prevTipo = document.getElementById(`et-${i-1}`)?.value||'';
  const prevPI   = document.getElementById(`ep-${i-1}`)?.value||'';
  const espInp   = document.getElementById(`es-${i}`);
  const tipoSel  = document.getElementById(`et-${i}`);
  const piInp    = document.getElementById(`ep-${i}`);
  if(espInp&&!espInp.value)  espInp.value  = prevEsp;
  if(tipoSel&&!tipoSel.value) tipoSel.value = prevTipo;
  if(piInp&&!piInp.value)   piInp.value   = prevPI;
}

function addEspRow() {
  const tbody=$('esp-body'); if(!tbody) return;
  const idx=tbody.children.length;
  if(idx>=80){ setS('Maximo 80 filas.','warn'); return; }
  const prevData = idx>0 ? {
    especie:  document.getElementById(`es-${idx-1}`)?.value||'',
    variedad: document.getElementById(`ev-${idx-1}`)?.value||'',
    tipo:     document.getElementById(`et-${idx-1}`)?.value||'',
    portainjerto: document.getElementById(`ep-${idx-1}`)?.value||'',
  } : null;
  tbody.appendChild(makeEspRow(idx, {}, prevData));
}

function delEspRow(i) {
  const tbody=$('esp-body'); if(!tbody) return;
  const rows=[...tbody.children];
  const esp=rows.map((_,j)=>({
    especie:v(`es-${j}`),variedad:v(`ev-${j}`),
    tipo:document.getElementById(`et-${j}`)?.value||'',
    cant:v(`ec-${j}`),portainjerto:v(`ep-${j}`),nplan:v(`en-${j}`)
  }));
  esp.splice(i,1);
  renderEspTable(esp);
}

function getEspecies() {
  const tbody=$('esp-body'); if(!tbody) return [];
  return [...tbody.children].map((_,i)=>({
    especie:cleanEspecie(v(`es-${i}`)),variedad:v(`ev-${i}`),
    tipo:document.getElementById(`et-${i}`)?.value||'',
    cant:v(`ec-${i}`),portainjerto:v(`ep-${i}`),nplan:v(`en-${i}`)
  })).filter(r=>r.especie);
}

// ── ETAPA II ──
// Auto-fill Estado Resolucion based on Res. number and vigencia dates
function autoEstadoRes() {
  const res      = v('f2-nres').trim();
  const vighasta = v('f2-vighasta');
  const vfhasta  = v('f2-vfin-hasta');
  const prorroga = v('f2-prorroga');
  const fechas   = [vighasta, vfhasta, prorroga].filter(Boolean);
  const latest   = fechas.length ? [...fechas].sort().pop() : null;
  const today    = hoyLocalISO();
  let estado = '';
  if(!res) {
    estado = 'Sin Firma';
  } else if(latest) {
    estado = latest >= today ? 'Vigente' : 'Vencida';
  }
  // If res exists but no vigencia date: don't auto-fill, leave as-is
  if(estado) selEl('f2-estado', estado);
}

function autoProceso() {
  selEl('f2-proceso', v('f2-nres').trim() ? 'Con Res.' : 'Sin Res.');
}

function onRes() {
  const res=v('f2-nres').trim();
  const yr=v('f2-anio-res').trim();
  autoProceso();
  autoEstadoRes();
  if(!res) return;
  if(gsData.length) {
    const rows=gsData.filter(r=>{
      if(String(r['Res.']||'').trim()!==res) return false;
      if(!yr) return true; // no year constraint — load all rows with this res number
      const rYr = fmtD(r['Fecha Res.']||'').substring(0,4);
      return !rYr || rYr===yr; // if sheet row has no year, include it too
    });
    if(rows.length){ cargarFilaMulti(rows); return; }
    // If still not found, try without year constraint at all
    const rowsNoYr=gsData.filter(r=>String(r['Res.']||'').trim()===res);
    if(rowsNoYr.length){ cargarFilaMulti(rowsNoYr); return; }
  }
  updateResBars();
}

function autoSetVigDesde() {
  const fres = document.getElementById('f2-fres')?.value||'';
  const vigEl = document.getElementById('f2-vigdesde');
  if(!fres||!vigEl) return;
  // Only auto-set if Vigencia Desde is empty OR was previously auto-set (not manually touched)
  if(!vigEl.value || vigEl.dataset.autoSet==='1') {
    vigEl.value = fres;
    vigEl.dataset.autoSet = '1';
    calcVigencia();
  }
}

function onFRes() {
  const d=v('f2-fres');
  if(d&&!v('f2-vigdesde')) sv('f2-vigdesde',d);
  calcVigencia();
  updateResBars();
}

function calcVigencia() {
  const d=v('f2-vigdesde');
  if(d) sv('f2-vighasta', addDays(d,30));
  autoEstadoRes();
}

// Also re-evaluate estado when final vigencia or prorroga dates change
function onVfinHasta() { autoEstadoRes(); }
function onProrroga()  { cacheField('f2-prorroga'); autoEstadoRes(); }

// Calcula la nueva fecha de vigencia (Prórroga) sumando 'dias' a la fecha
// vigente más reciente entre Vigencia Hasta (calculada), Vigencia Final Hasta
// y una Prórroga ya cargada — permite encadenar prórrogas sucesivas sin perder
// la extensión previa. Política SAG-ECA actual: prórroga estándar 30 días;
// se deja +15d disponible para casos puntuales.
function aplicarProrroga(dias) {
  const base = [v('f2-vighasta'), v('f2-vfin-hasta'), v('f2-prorroga')].filter(Boolean).sort().pop();
  if(!base) { alert('Ingrese primero una Fecha de Emisión o Vigencia Desde para calcular la base de la prórroga.'); return; }
  sv('f2-prorroga', addDays(base, dias));
  cacheField('f2-prorroga');
  autoEstadoRes();
}

// Habilita edición manual del campo Proveedor (Etapa II) para registrar un
// cambio de proveedor vía resolución modificatoria. El valor editado se
// sincroniza a 'f1-prov' (Etapa I) para que se guarde por el flujo normal.
function habilitarEdicionProveedor() {
  const el = document.getElementById('r-prov');
  if(!el) return;
  el.readOnly = false;
  el.style.background = '#fff8e6';
  el.focus();
  const hint = document.getElementById('prov-edit-hint');
  if(hint) hint.style.display = 'block';
}

function updateReadonlyRefs() {
  sv('r-nsol',   v('f1-nsol'));
  sv('r-fsol',   v('f1-fech-rec'));
  sv('r-imp',    v('f1-imp'));
  sv('r-rut',    v('f1-rut'));
  sv('r-pais',   v('f1-pais'));
  sv('r-prov',   v('f1-prov'));
  sv('r-uso',    v('f1-uso'));
  sv('r-vivero', v('f1-vivero'));
  sv('r-transito', v('f1-pto'));
  // Rebuild species in tab 2.3
  if(!window._resEspRows) {
    const esp=getEspecies();
    const tbody=$('res-esp-body'); if(!tbody) return;
    tbody.innerHTML='';
    esp.forEach(e=>{
      const tr=document.createElement('tr');
      const opts=['','Estacas','Esquejes','In Vitro','Plantas a raiz desnuda','Ramillas Yemeras','Semillas']
        .map(t=>`<option${t===e.tipo?' selected':''}>${t}</option>`).join('');
      const uso = v('f1-uso')||'';
      tr.innerHTML=`<td><input value="${esc(e.especie)}" style="font-style:italic;text-align:center;width:100%"></td>
        <td><input value="${esc(e.variedad)}" style="text-align:center;width:100%"></td>
        <td><select style="text-align:center;width:100%">${opts}</select></td>
        <td><input type="number" value="${escA(e.cant||'')}" style="text-align:center;width:100%"></td>
        <td><input value="${esc(uso)}" style="text-align:center;width:100%"></td>`;
      tbody.appendChild(tr);
    });
    if(!esp.length) { const tr=document.createElement('tr'); tr.innerHTML='<td colspan="5" style="color:var(--g400);padding:12px;font-size:12px">Complete la tabla de material en la Etapa I.</td>'; tbody.appendChild(tr); }
  }
}

// Las barras .res-bar de las etapas III-VI quedaron ocultas: repetían Resolución,
// Importador y Solicitud, que ahora salen en la ficha bajo el encabezado de la
// etapa (#ctx-etapa). Se siguen rellenando por si se vuelven a mostrar.
function updateResBars() {
  const res=v('f2-nres')||'—', imp=v('f1-imp')||'—', sol=v('f1-nsol')||'—';
  ['3','4','5','6'].forEach(n=>{
    const bar=$(`res-bar-${n}`); if(!bar) return;
    bar.style.display='none';
    const rv=$(`rb${n}-res`), iv=$(`rb${n}-imp`), sv2=$(`rb${n}-sol`);
    if(rv) rv.textContent=res; if(iv) iv.textContent=imp; if(sv2) sv2.textContent='Sol. '+sol;
  });
  try { if (typeof _ctxEtapaRender === 'function') _ctxEtapaRender(); } catch(e) {}
}

// ── ETAPA III ──
function calcAnioIng() { const d=v('f3-fing'); if(d) sv('f3-anio',d.substring(0,4)); }
function calcLev() { const d=v('f3-finj'); if(d) sv('f3-flev',addDays(d,365)); if(typeof evaluarRecuento==='function') evaluarRecuento(); }
function onS3Estado() {
  const est=v('f3-estado');
  if(est==='No Recibida') selEl('f6-stat','No Recibida');
  // "No Recibida/Destruida en Punto de Ingreso": rechazo fitosanitario en
  // frontera (aeropuerto/paso), el material nunca ingresó a ECA y fue
  // destruido/decomisado ahí mismo. Se diferencia de una "No Recibida"
  // simple (aún puede llegar) y de una destrucción posterior a la
  // recepción en ECA (positivo en análisis). Arrastra Status='Destruida'
  // (estado terminal ya reconocido por calcBadgePriority/ESTADOS_RECHAZO,
  // con prioridad absoluta sobre el badge de vigencia). El motivo/detalle
  // se documenta aparte en el campo Observaciones (Etapa VII).
  if(est==='No Recibida/Destruida en Punto de Ingreso') selEl('f6-stat','Destruida');
  if(est==='Recibida'||est==='Injertada'||est==='Plantada') {
    selEl('f2-recibida','Si');
    // Si antes se marcó «No Recibida», el Status de la Etapa VII quedó en
    // «No Recibida»: al confirmar la recepción se limpia.
    const st=$('f6-stat'); if(st && st.value==='No Recibida'){ st.value=''; try{ updateStatusBadge(); cacheField('f6-stat'); }catch(e){} }
  }
  else if(est==='No Recibida'||est==='No Recibida/Destruida en Punto de Ingreso') selEl('f2-recibida','No');
}

// Internal store for the estab-mat table rows (survives re-renders)
let _estabRows = [];

function renderEstablecimientoTable(forceRefresh) {
  const tbody = document.getElementById('estab-mat-body');
  if(!tbody) return;

  // On first call or forced refresh: rebuild from verif-body + getEspecies
  if(forceRefresh || !_estabRows.length) {
    const verifBody = document.getElementById('verif-body');
    const newRows = [];
    if(verifBody && verifBody.children.length) {
      [...verifBody.children].forEach((tr,i) => {
        const esp     = document.getElementById('ve-'+i)?.value||'';
        const vari    = document.getElementById('vv-'+i)?.value||'';
        const cantReal= parseFloat(document.getElementById('vcr-'+i)?.value||'0')||0;
        // N° Plantas Establ. = nplan from getEspecies (not cantReal)
        const espData  = getEspecies().find(e=>e.especie===esp && (e.variedad||'')===(vari||''));
        const nplan    = espData?.nplan || '';
        if(esp) newRows.push({especie:esp, variedad:vari, nplan});
      });
    }
    if(!newRows.length) {
      // Fallback: getEspecies directly
      const seen = new Set();
      getEspecies().filter(e=>e.especie).forEach(e=>{
        const k = e.especie+'|'+(e.variedad||'');
        if(!seen.has(k)){ seen.add(k); newRows.push({especie:e.especie, variedad:e.variedad||'', nplan:e.nplan||''}); }
      });
    }
    // Merge: preserve manually edited nplan if row already exists
    newRows.forEach(nr=>{
      const existing = _estabRows.find(r=>r.especie===nr.especie && r.variedad===nr.variedad);
      nr.nplan = existing?.nplan ?? nr.nplan;
    });
    _estabRows = newRows;
  }

  tbody.innerHTML = '';

  if(!_estabRows.length){
    tbody.innerHTML='<tr><td colspan="5" style="color:var(--g400);padding:12px;text-align:center;font-size:12px">Complete material en Etapa I / Verificación.</td></tr>';
    return;
  }

  _estabRows.forEach((r,i) => {
    const tr = document.createElement('tr');
    tr.innerHTML=`
      <td style="text-align:center;padding:5px 6px;white-space:nowrap">
        <label style="cursor:pointer;display:flex;align-items:center;justify-content:center"
          onclick="toggleEstabChk(${i})">
          <input type="checkbox" id="emchk-${i}" ${r.deleted?'':'checked'} style="display:none">
          <span id="emchk-icon-${i}" style="
            font-size:15px;font-weight:300;font-family:var(--serif);
            color:${r.deleted?'var(--g200)':'var(--ok)'};line-height:1;transition:color .15s;user-select:none">✓</span>
        </label>
      </td>
      <td style="font-style:italic;padding:5px 8px;white-space:nowrap">
        <input id="em-esp-${i}" value="${esc(r.especie)}" list="esp-dl"
          placeholder="Especie..." style="font-style:italic;text-align:center;min-width:120px"
          oninput="_estabRows[${i}].especie=this.value">
      </td>
      <td style="padding:5px 8px;white-space:nowrap">
        <input id="em-var-${i}" value="${esc(r.variedad||'')}"
          placeholder="Variedad..." style="text-align:center;min-width:90px"
          oninput="_estabRows[${i}].variedad=this.value">
      </td>
      <td style="padding:5px 6px;text-align:center">
        <input type="number" id="em-nplan-${i}" value="${esc(r.nplan||'')}" min="0"
          style="font-family:var(--mono);text-align:center;width:70px"
          oninput="_estabRows[${i}].nplan=this.value">
      </td>
      <td style="text-align:center;padding:5px 6px">
        <button onclick="delEstabRow(${i})" title="Eliminar fila"
          style="background:none;border:none;cursor:pointer;color:var(--g400);font-size:14px;
          line-height:1;padding:2px 6px;border-radius:6px"
          onmouseover="this.style.color='var(--err)'" onmouseout="this.style.color='var(--g400)'">×</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

function toggleEstabChk(i) {
  const chk  = document.getElementById('emchk-'+i);
  const icon = document.getElementById('emchk-icon-'+i);
  if(!chk||!icon) return;
  chk.checked = !chk.checked;
  if(_estabRows[i]) _estabRows[i].deleted = !chk.checked;
  icon.style.color = chk.checked ? 'var(--ok)' : 'var(--g200)';
}

function delEstabRow(i) {
  _estabRows.splice(i,1);
  renderEstablecimientoTable();
}



function renderVerifTable(data) {
  const tbody=$('verif-body'); if(!tbody) return;
  // Use provided data or get from species table
  const esp = data||getEspecies();
  // Map to verif row format
  const rows = esp.map(e=>({
    especie:   e.especie||'',
    variedad:  e.variedad||'',
    tipo:      e.tipo||'',
    cant:      e.cant||'',
    cantReal:  (e.cantReal !== undefined && e.cantReal !== '') ? e.cantReal : (e.cant||''),
    nplan:     e.nplanEstab||e.nplan||'',
    nplanBrot: e.nplanBrot||'',
    brotR1:    e.brotR1||'',
    brotR2:    e.brotR2||'',
    obs:       e.obs||'',
    ok:        e.ok !== undefined ? e.ok : true,
  }));
  tbody.innerHTML='';
  rows.forEach((r,i)=>tbody.appendChild(makeVerifRow(i,r)));
  if(!rows.length) addVerifRow();
  setTimeout(()=>{ makeVerifResizable(); renderEstablecimientoTable(); calcNplanEstab(); renderConsolidadoEspecies(); evaluarRecuento(); try{ _vMuestreoActualizar(); }catch(e){} try{ _vbAplicar(); }catch(e){ console.warn('Etapa III orden/búsqueda', e); } }, 50);
}

let _consolidadoEspecies = {}; // { especie → { nVars, nplan } } — shared with fichas alertas

function renderConsolidadoEspecies() {
  const el = document.getElementById('esp-consolidado');
  if (!el) return;

  // Build from verif-body rows currently in DOM
  const verifBody = document.getElementById('verif-body');
  if (!verifBody || !verifBody.children.length) { el.innerHTML = ''; return; }

  // Aggregate by especie
  // N° Total Plantas = N° Variedades recibidas (ticket ✓) × plantas brotadas
  // Fallback: si brotadas vacío → usar N° Plantas Establ.
  const map = {}; // especie → { variedades: Set, np: number }
  [...verifBody.children].forEach((_, i) => {
    const chk  = document.getElementById(`vchk-${i}`);
    if (!chk || !chk.checked) return; // solo variedades recibidas (ticket marcado)
    if (_rcEsCero(document.getElementById(`vbr2-${i}`)?.value)) return; // sin brote en R2: se excluye
    const esp  = document.getElementById(`ve-${i}`)?.value?.trim() || '';
    const vari = document.getElementById(`vv-${i}`)?.value?.trim() || '';
    const brot  = parseFloat(document.getElementById(`vbrot-${i}`)?.value || '') || 0;
    const estab = parseFloat(document.getElementById(`vnplan-${i}`)?.value  || '') || 0;
    const np = brot > 0 ? brot : estab;
    if (!esp) return;
    if (!map[esp]) map[esp] = { variedades: new Set(), totalNplan: 0 };
    const vars = vari ? vari.split(/[,;]/).map(v => v.trim()).filter(Boolean) : ['__unnamed__' + i];
    vars.forEach(v => {
      if (!map[esp].variedades.has(v)) {
        map[esp].variedades.add(v);
        map[esp].totalNplan += np; // suma plantas de cada variedad individual
      }
    });
  });

  const entries = Object.entries(map);
  // Store globally for fichas reference
  _consolidadoEspecies = {};
  entries.forEach(([esp, d]) => {
    const nVars = [...d.variedades].filter(v => !v.startsWith('__unnamed__')).length
                  || [...d.variedades].filter(v => v.startsWith('__unnamed__')).length;
    // Total plantas = suma de brotadas (o establ.) por cada variedad recibida
    d.nplan = d.totalNplan;
    _consolidadoEspecies[esp] = { nVars, nplan: d.nplan };
  });
  if (!entries.length) { el.innerHTML = ''; return; }

  const rows = entries.map(([esp, d]) => {
    // Filter out unnamed placeholders for display
    const realVars = [...d.variedades].filter(v => !v.startsWith('__unnamed__'));
    const nVars = [...d.variedades].filter(v => !v.startsWith('__unnamed__')).length
                  || [...d.variedades].filter(v => v.startsWith('__unnamed__')).length;
    return `<tr>
      <td style="font-style:italic;padding:5px 10px;color:var(--ink)">${esc(esp)}</td>
      <td style="font-family:var(--mono);text-align:center;padding:5px 10px;font-weight:600">${nVars}</td>
      <td style="font-family:var(--mono);text-align:center;padding:5px 10px;font-weight:600">${d.nplan || '—'}</td>
    </tr>`;
  }).join('');

  el.innerHTML = `
    <div style="font-size:12px;font-weight:600;color:var(--inkv);letter-spacing:.4px;text-transform:uppercase;margin-bottom:6px">
      Consolidado por Especie
    </div>
    <div class="tbl-wrap" style="max-width:520px">
    <table class="tbl" style="width:100%">
      <thead><tr>
        <th style="text-align:left;padding:7px 10px">Especie</th>
        <th style="text-align:center;padding:7px 10px;width:130px">N° Total Variedades</th>
        <th style="text-align:center;padding:7px 10px;width:130px">N° Total Plantas</th>
      </tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr style="border-top:2px solid var(--nv)">
        <td style="font-weight:700;padding:6px 10px;color:var(--inkv);font-family:var(--serif);font-size:13px">Total</td>
        <td></td>
        <td style="font-family:var(--mono);text-align:center;padding:6px 10px;font-weight:700;color:var(--inkv)">${Object.values(map).reduce((s,d)=>s+d.nplan,0)||'—'}</td>
      </tr></tfoot>
    </table>
    </div>`;
}

function toggleAllVerifChecks() {
  const tbody = document.getElementById('verif-body'); if(!tbody) return;
  const rows  = tbody.children;
  // Determine if all are checked
  const allChecked = [...rows].every((_,i) => document.getElementById('vchk-'+i)?.checked);
  // Toggle opposite
  const newState = !allChecked;
  [...rows].forEach((_,i) => {
    const chk  = document.getElementById('vchk-'+i);
    const icon = document.getElementById('vchk-icon-'+i);
    if(!chk) return;
    chk.checked = newState;
    if(icon) icon.style.color = newState ? 'var(--ok)' : 'var(--g200)';
    const cantDecl = document.getElementById('vcd-'+i)?.value||'';
    const cantReal = document.getElementById('vcr-'+i);
    if(cantReal) {
      if(newState) {
        cantReal.value = cantDecl;
        cantReal.style.background = 'var(--ok-bg)';
        cantReal.style.color = 'var(--ok)';
      } else {
        cantReal.style.background = '';
        cantReal.style.color = '';
      }
    }
  });
  // Update header icon
  const allIcon = document.getElementById('ok-all-icon');
  if(allIcon) allIcon.style.color = newState ? 'var(--ok)' : 'var(--gd)';
}

function makeVerifResizable() {
  const table = document.getElementById('verif-tbl'); if(!table) return;
  table.querySelectorAll('thead th').forEach(th => {
    if(th._ri) return; th._ri = true;
    const handle = document.createElement('div');
    handle.style.cssText = 'position:absolute;right:0;top:0;height:100%;width:5px;cursor:col-resize;z-index:5;background:rgba(0,108,184,.2)';
    th.style.position = 'relative';
    th.appendChild(handle);
    let startX, startW;
    handle.addEventListener('mousedown', e => {
      startX = e.pageX; startW = th.offsetWidth;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      const onMove = e2 => th.style.width = Math.max(40, startW + e2.pageX - startX) + 'px';
      const onUp   = () => { document.body.style.cursor=''; document.body.style.userSelect=''; document.removeEventListener('mousemove',onMove); document.removeEventListener('mouseup',onUp); };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
      e.preventDefault(); e.stopPropagation();
    });
  });
}

// Returns default value for N° Plantas Brotadas:
// — if nplan (Establ.) is 0 or empty → '0'; otherwise → saved value or '' (shown as placeholder —)
function getBrotDefault(r) {
  // Valor vigente: R2 si existe; si no, R1
  const _b2 = String(r.brotR2==null?'':r.brotR2).trim(), _b1 = String(r.brotR1==null?'':r.brotR1).trim();
  if (_b2 !== '') return _b2;
  if (_b1 !== '') return _b1;
  const nplan = parseFloat(String(r.nplan||'').replace(',','.'));
  if (r.nplanBrot !== undefined && r.nplanBrot !== '') return r.nplanBrot;
  if (!isNaN(nplan) && nplan === 0) return '0';
  return '';
}

function autofillBrotadas() {
  const tbody = document.getElementById('verif-body');
  if (!tbody) return;
  const val = prompt('N° Plantas Brotadas para todas las filas (dejar vacío para no cambiar):');
  if (val === null) return; // cancelled
  [...tbody.children].forEach((_, i) => {
    const inp = document.getElementById('vbrot-' + i);
    if (!inp || inp.readOnly) return;   // las filas con R1/R2 se calculan solas
    const nplan = parseFloat(document.getElementById('vnplan-' + i)?.value || '');
    // Only fill rows that have plantas establecidas > 0 (rows with 0 keep 0)
    if (!isNaN(nplan) && nplan === 0) return;
    inp.value = val;
  });
}

