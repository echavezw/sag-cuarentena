// ══════════════════════════════════════════════════════════════════════════
// SINCRONIZACIÓN CON GOOGLE CALENDAR — crea/actualiza/borra eventos en el
// calendario personal de Eduardo para las Fechas Estimadas de Muestreo (FEM)
// y de Condición Ambiental (CCAA) de cada análisis. Se ejecuta automáticamente
// después de un Guardar exitoso; nunca revierte ni bloquea el guardado del
// Sheet si falla — try/catch propio, solo deja aviso en el status bar.
// Cada evento se etiqueta con extendedProperties.private para poder
// encontrarlo de nuevo sin depender de una columna nueva en el Sheet:
//   sagSolicitud: N° de Solicitud (ancla estable — no cambia aunque más tarde
//                 se asigne un N° de Resolución, a diferencia de existKey)
//   sagEcaKey:    Solicitud|Especie|TipoAnálisis|Campo(FEM/CCAA)
// ══════════════════════════════════════════════════════════════════════════
const CALENDAR_BASE_URL = 'https://www.googleapis.com/calendar/v3';
const CALENDAR_NOMBRE_DEDICADO = CFG_ENTORNO.calendario;   // ver ENTORNO en js/00-config-seguridad.js
const CALENDAR_STORAGE_KEY = 'sag_eca_calendar_id';

// Devuelve el ID del calendario secundario dedicado a estos eventos, creándolo
// la primera vez si no existe. Así quedan separados del calendario personal
// de Eduardo y se pueden prender/apagar solos en la barra lateral de Calendar.
// El ID se cachea en localStorage para no listar calendarios en cada guardado.
async function _calGetOrCreateCalendarId() {
  const cacheado = localStorage.getItem(CALENDAR_STORAGE_KEY);
  if (cacheado) return cacheado;

  const rList = await fetch(`${CALENDAR_BASE_URL}/users/me/calendarList?minAccessRole=owner`,
    { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!rList.ok) throw new Error('No se pudo listar calendarios (HTTP '+rList.status+')');
  const dList = await rList.json();
  const existente = (dList.items||[]).find(c => c.summary === CALENDAR_NOMBRE_DEDICADO);
  if (existente) {
    localStorage.setItem(CALENDAR_STORAGE_KEY, existente.id);
    return existente.id;
  }

  const rCrear = await fetch(`${CALENDAR_BASE_URL}/calendars`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ summary: CALENDAR_NOMBRE_DEDICADO, description: 'Fechas Estimadas de Muestreo y CCAA generadas automáticamente por SAG Cuarentena.', timeZone: 'America/Santiago' })
  });
  if (!rCrear.ok) throw new Error('No se pudo crear el calendario dedicado (HTTP '+rCrear.status+')');
  const dCrear = await rCrear.json();
  localStorage.setItem(CALENDAR_STORAGE_KEY, dCrear.id);
  return dCrear.id;
}

function _calNormEspecie(s) { return String(s||'').trim().toLowerCase(); }

function _calTipoCode(tipoAnalisis) {
  const t = String(tipoAnalisis||'').toUpperCase();
  if (t.includes('VIROL'))      return 'V';
  if (t.includes('MICOL'))      return 'H';
  if (t.includes('BACTERIOL'))  return 'B';
  if (t.includes('FITOPLASMA')) return 'F';
  if (t.includes('ENTOMOL'))    return 'E';
  if (t.includes('NEMATOL'))    return 'N';
  return '';
}

// Construye el estado deseado de eventos a partir de las filas recién
// guardadas. Devuelve Map<sagEcaKey, {fecha,tipoLabel,especie,campo,patogenos:Set}>.
// Varias filas (distintos patógenos) de la misma Especie+Tipo comparten FEM/CCAA
// — se deduplican en un solo evento, listando los patógenos en la descripción.
function _calEstadoDeseado(rows, nsol) {
  const nombres = {V:'Virológico',H:'Micológico',B:'Bacteriológico',F:'Fitoplasma',E:'Entomológico',N:'Nematológico'};
  const mapa = new Map();
  rows.forEach(r => {
    const especie = r['Especie']||'';
    const tipoCode = _calTipoCode(r['Análisis']||'');
    if (!tipoCode) return;
    [['FEM', r['Fecha Estimada Muestreo']||''], ['CCAA', r['Fecha estimada de CCAA']||'']].forEach(([campo, fecha]) => {
      if (!fecha) return;
      const key = `${nsol}|${_calNormEspecie(especie)}|${tipoCode}|${campo}`;
      if (!mapa.has(key)) mapa.set(key, { fecha, tipoLabel: nombres[tipoCode]||tipoCode, especie, campo, patogenos: new Set() });
      if (r['Patógenos']) mapa.get(key).patogenos.add(r['Patógenos']);
    });
  });
  return mapa;
}

// Trae del Calendar todos los eventos ya etiquetados para esta Solicitud
// (una sola llamada, filtrando por la propiedad privada sagSolicitud).
async function _calEventosExistentes(nsol, calendarId) {
  const url = `${CALENDAR_BASE_URL}/calendars/${encodeURIComponent(calendarId)}/events`
    + `?privateExtendedProperty=${encodeURIComponent('sagSolicitud='+nsol)}`
    + `&maxResults=250&showDeleted=false`;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!r.ok) throw new Error('No se pudo leer Calendar (HTTP '+r.status+')');
  const d = await r.json();
  const mapa = new Map();
  (d.items||[]).forEach(ev => {
    const key = ev.extendedProperties && ev.extendedProperties.private && ev.extendedProperties.private.sagEcaKey;
    if (key) mapa.set(key, ev);
  });
  return mapa;
}

async function _calCrearEvento(calendarId, nsol, key, info, res, importador) {
  const titulo = (info.campo==='FEM' ? 'Muestreo' : 'CCAA') + ' ' + info.tipoLabel + ' — ' + info.especie
    + (res ? ` (Res. ${res})` : ` (Sol. ${nsol})`);
  const descLineas = [
    `Solicitud N° ${nsol}` + (res ? ` / Resolución N° ${res}` : ''),
    importador ? `Importador: ${importador}` : '',
    `Especie: ${info.especie}`,
    `Tipo de análisis: ${info.tipoLabel}`,
    info.patogenos.size ? `Patógeno(s): ${[...info.patogenos].join(', ')}` : '',
    info.campo==='CCAA' ? 'Fecha de cambio de Condición Ambiental estimada.' : 'Fecha estimada de toma de muestra.'
  ].filter(Boolean);
  const body = {
    summary: titulo,
    description: descLineas.join('\n'),
    start: { date: info.fecha },
    end:   { date: info.fecha },
    extendedProperties: { private: { sagSolicitud: String(nsol), sagEcaKey: key } },
    reminders: { useDefault: true }
  };
  const r = await fetch(`${CALENDAR_BASE_URL}/calendars/${encodeURIComponent(calendarId)}/events`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error('No se pudo crear evento en Calendar (HTTP '+r.status+')');
}

async function _calActualizarEvento(calendarId, eventoExistente, info) {
  const r = await fetch(`${CALENDAR_BASE_URL}/calendars/${encodeURIComponent(calendarId)}/events/${eventoExistente.id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ start: { date: info.fecha }, end: { date: info.fecha } })
  });
  if (!r.ok) throw new Error('No se pudo actualizar evento en Calendar (HTTP '+r.status+')');
}

async function _calBorrarEvento(calendarId, eventoExistente) {
  const r = await fetch(`${CALENDAR_BASE_URL}/calendars/${encodeURIComponent(calendarId)}/events/${eventoExistente.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!r.ok && r.status !== 410 && r.status !== 404) throw new Error('No se pudo borrar evento en Calendar (HTTP '+r.status+')');
}

// Punto de entrada: se llama después de un guardarTodo() exitoso.
// Nunca lanza hacia afuera — cualquier error queda solo como aviso en el
// status bar, para no revertir ni bloquear el guardado ya confirmado en el Sheet.
async function sincronizarCalendarMuestreo(rows, nsol, res, importador) {
  try {
    const deseado = _calEstadoDeseado(rows, nsol);
    const calendarId = await _calGetOrCreateCalendarId();
    const existentes = await _calEventosExistentes(nsol, calendarId);
    if (!deseado.size && !existentes.size) return;

    let creados=0, actualizados=0, borrados=0;

    for (const [key, info] of deseado) {
      const ev = existentes.get(key);
      if (!ev) { await _calCrearEvento(calendarId, nsol, key, info, res, importador); creados++; }
      else if ((ev.start&&ev.start.date) !== info.fecha) { await _calActualizarEvento(calendarId, ev, info); actualizados++; }
    }
    for (const [key, ev] of existentes) {
      if (!deseado.has(key)) { await _calBorrarEvento(calendarId, ev); borrados++; }
    }

    if (creados||actualizados||borrados) {
      const partes=[];
      if(creados) partes.push(`${creados} creado(s)`);
      if(actualizados) partes.push(`${actualizados} actualizado(s)`);
      if(borrados) partes.push(`${borrados} eliminado(s)`);
      setS(`Guardado. Calendar: ${partes.join(', ')}.`, 'ok');
    }
  } catch(e) {
    console.error('sincronizarCalendarMuestreo error: '+e);
    setS('Guardado en el Sheet, pero no se pudo sincronizar Calendar: '+e.message, 'warn');
  }
}

async function guardarTodo() {
  if(window._saving){setS('Guardado en curso, espere...','warn');return;}
  if(!GS.sheetId){setS('Configure la conexion a Google Sheets.','warn');goStage('config');return;}
  const nsol=parseInt(v('f1-nsol'))||calcNextSol();
  const imp=v('f1-imp');
  if(!imp){setS('El importador es obligatorio.','warn');goStage(1);return;}
  window._saving=true;
  const saveBtn=document.querySelector('.sb-save');
  if(saveBtn){saveBtn.disabled=true;saveBtn.textContent='Guardando…';}
  setS('Guardando...','');
  try {
    setS('Autenticando con Google...','');
    await ensureToken();
    setS('Preparando datos...','');
    // Snapshot anRows before building rows — safety net for data loss
    window._anRowsSnapshot = JSON.parse(JSON.stringify(anRows));
    const _prevEstadoRes = _lastLoadedRow['Estado Res.']||'';
    const rows=buildRows(nsol,imp);
    const res=v('f2-nres').trim();
    let existing=[];
    let existKey='';
    if(res) {
      const saveYear2 = fmtD(v('f2-fres')).substring(0,4);
      existing=gsData.filter(r=>{
        const rRes=String(r['Res.']||'').trim();
        const rYear=fmtD(r['Fecha Res.']||'').substring(0,4);
        return rRes===res && (!saveYear2||!rYear||rYear===saveYear2);
      });
      // Fallback: primera vez que se ingresa el N° de Resolución para este
      // registro — todavía no hay fila indexada por Res., sino por Solicitud
      // sin Res. Sin esto, existing.length queda en 0, isUpdate se manda en
      // false, y la fila antigua nunca se borra (queda duplicada con el
      // badge desactualizado "Enviada a Firma Res. Ingreso").
      if(!existing.length) {
        existing=gsData.filter(r=>String(r['Solicitud']||'').trim()===String(nsol)&&!String(r['Res.']||'').trim());
      }
      existKey=res;
    } else {
      existing=gsData.filter(r=>String(r['Solicitud']||'').trim()===String(nsol)&&!String(r['Res.']||'').trim());
      existKey='Sol.'+nsol;
    }
    // Columnas de la hoja que el formulario no maneja (p. ej. «Tipo Cuarentena»):
    // se conservan del registro actual en vez de quedar en blanco al guardar.
    _preservarColumnas(rows, existing);
    // ── Registro de "Último Evento SAG": compara el badge ANTES (existing, tal
    // como está hoy en el Sheet) contra el badge DESPUÉS (rows, lo que se va a
    // guardar). El cálculo del label replica exactamente la lógica de
    // Búsqueda Rápida: si el registro tiene N° de Resolución, el badge sale
    // de calcBadgePriority(); si NO tiene Res., el badge sale directo del
    // campo "Estado Res." (calcBadgePriority no aplica en ese caso — bug
    // corregido: antes se usaba calcBadgePriority siempre, así que cambiar
    // "Estado Res." en registros sin Res. nunca quedaba registrado). Si el
    // label cambió, timbra fecha/hora + nuevo label; si no, preserva el
    // timbre anterior (mismo patrón que las columnas exclusivas del portal).
    const _oldTieneRes = existing.length && String(existing[0]['Res.']||'').trim();
    const _oldBadgeLabel = !existing.length ? null :
      (_oldTieneRes ? calcBadgePriority(existing).label : (existing[0]['Estado Res.']||'Sin Firma'));
    const _newBadgeLabel = res ?
      (rows.length ? calcBadgePriority(rows).label : (v('f2-estado').trim().toLowerCase()==='vencida' ? 'Vencida/No Recibida' : 'Firmada/No Recibida')) : (rows[0]?.['Estado Res.']||'Sin Firma');
    let _eventoSAG = null;
    if(_oldBadgeLabel !== _newBadgeLabel) {
      const _stamp = _nowStrSAG();
      rows.forEach(r=>{ r['Fecha Último Evento SAG']=_stamp; r['Tipo Último Evento SAG']=_newBadgeLabel; });
      _eventoSAG = { tipo:_newBadgeLabel, origen:'SAG interno' };
    } else {
      const _prevFecha = _lastLoadedRow['Fecha Último Evento SAG']||'';
      const _prevTipo  = _lastLoadedRow['Tipo Último Evento SAG']||'';
      rows.forEach(r=>{ r['Fecha Último Evento SAG']=_prevFecha; r['Tipo Último Evento SAG']=_prevTipo; });
    }
    // Estado Res. recién marcado 'Enviada a Firma Res. Ingreso' en este guardado
    // (no lo estaba antes) — dispara el correo al importador, igual que aprobarSolicitud.
    const _newEstadoRes = rows[0]?.['Estado Res.']||'';
    // Compara contra el Estado Res. guardado HOY en el Sheet (existing), igual que
    // HistorialEventos — no contra _lastLoadedRow, que puede quedar desactualizado.
    const _prevEstadoResSheet = existing.length ? (existing.find(r=>String(r['Estado Res.']||'').trim())?.['Estado Res.']||'') : '';
    const _notificarFirma = _prevEstadoResSheet!=='Enviada a Firma Res. Ingreso' && _newEstadoRes==='Enviada a Firma Res. Ingreso';
    const _correoFirma = rows[0]?.['Email Importacion']||_lastLoadedRow['Email Importacion']||_lastLoadedRow['Correo']||'';
    const _nombreFirma = rows[0]?.['Importador']||imp;

    // Guarda (con o sin modal de sobrescritura previo) y, si corresponde, notifica por correo.
    // Análisis con toma de muestra recién registrada → aviso de cambio de condición.
    let _nuevasTomas = [];
    try { _nuevasTomas = _ccaaNuevasTomas(existing, rows); } catch(e) {}
    const _guardarYNotificar = async (isUpdate) => {
      await doSave(rows,isUpdate,res,nsol,_eventoSAG);
      if(_nuevasTomas.length) setTimeout(()=>{ try{ _ccaaAviso([{ rows, analisis:_nuevasTomas }]); }catch(e){ console.warn('Aviso CCAA', e); } }, 600);
      if(typeof tramAlGuardar==='function') { try { await tramAlGuardar(res, nsol); } catch(e){ console.warn('tramAlGuardar', e); } }
      await sincronizarCalendarMuestreo(rows, nsol, res, imp);
      if(_notificarFirma) await notificarEnvioFirma(nsol,_correoFirma,_nombreFirma);
    };

    if(_notificarFirma) {
      const destinoTxt = _correoFirma ? `Después de guardar se redactará el correo en Outlook (cuenta SAG) para ${_correoFirma} (${_nombreFirma}).` : `El importador no tiene correo registrado — no se podrá notificar.`;
      showModal('Confirmar envío a firma',
        `Está marcando esta solicitud como "Enviada a Firma Res. Ingreso". ${destinoTxt} ¿Continuar?`,
        async()=>{
          closeModal();
          if(existing.length) {
            await _revisarCambiosAntesDeGuardar(existing, rows, res, nsol, imp, ()=>_guardarYNotificar(true)); return;
          }
          await _guardarYNotificar(false);
        },'Continuar','btn-nv');
      return;
    }

    if(existing.length) {
      await _revisarCambiosAntesDeGuardar(existing, rows, res, nsol, imp, ()=>_guardarYNotificar(true)); return;
    }
    await _guardarYNotificar(false);
  } catch(e){
    // If error is a 401 (expired token), retry once with a fresh token
    if(/401/.test(e.message) && !window._retriedAfter401) {
      window._retriedAfter401 = true;
      accessToken = null; // force fresh token
      setS('Token expirado, reautenticando...','warn');
      try {
        await ensureToken();
        window._retriedAfter401 = false;
        window._saving = false; // si no, el reintento responde "Guardado en curso" y no hace nada
        return guardarTodo(); // retry the whole save
      } catch(e2) {
        window._retriedAfter401 = false;
        setS('Error guardando: '+e2.message,'err');
      }
    } else {
      window._retriedAfter401 = false;
      setS('Error guardando: '+e.message,'err');
    }
  }
  finally {
    window._saving=false;
    const _sb=document.querySelector('.sb-save');
    if(_sb){_sb.disabled=false;_sb.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-save"/></svg> Guardar';}
  }
}

function buildRows(nsol,imp) {
  const esp=getEspecies(); const base={
    'Solicitud':       String(nsol),
    'Fecha Solicitud': (d=>d?("'"+d):'')(fmtDisplay(_lastLoadedRow['Fecha Solicitud']||'')),
    'Res.':            v('f2-nres')||_lastLoadedRow['Res.']||'',
    'Fecha Res.':      fmtDisplay(v('f2-fres'))||_lastLoadedRow['Fecha Res.']||'',
    'Importador':      imp,
    'Rut':             v('f1-rut')||_lastLoadedRow['Rut']||'',
    'Origen':          v('f1-pais')||_lastLoadedRow['Origen']||'',
    'Cubículo':        v('f3-cub'),
    'Cubículo2':       v('f3-cub2'),
    'Fecha de Ingreso':fmtDisplay(v('f3-fing')),
    'Año de Ingreso':  (()=>{
      const _a = v('f3-anio') ||
        _lastLoadedRow['Año de Ingreso'] ||
        fmtD(_lastLoadedRow['Fecha de Ingreso']||'').substring(0,4) ||
        fmtD(_lastLoadedRow['Fecha Res.']||'').substring(0,4) ||
        fmtD(_lastLoadedRow['Fecha Ing. Solicitada']||'').substring(0,4) ||
        fmtD(_lastLoadedRow['Fecha Solicitud']||'').substring(0,4) || '';
      return _a;
    })(),
    'Fecha Injertación':fmtDisplay(v('f3-finj')),
    'N° Plantas':      v('f3-nplan')||_lastLoadedRow['N° Plantas']||'',
    'Fecha aprox. Levant.':fmtDisplay(v('f3-flev')),
    'Fecha Recuento 1':fmtDisplay(v('f3-frc1')),
    'Fecha Recuento 2':fmtDisplay(v('f3-frc2')),
    'Aviso Recuento':v('f3-aviso')||'',
    'Estado':          v('f3-estado')||_lastLoadedRow['Estado']||'Sin muestrear',
    'Muestreada?':     _lastLoadedRow['Muestreada?']||'',
    'SPS estadía':     (()=>{ const el=document.getElementById('est-sps-0'); return el ? (el.value||'') : (_lastLoadedRow['SPS estadía']||_lastLoadedRow['SPS estadia']||''); })(),
    'CORE/Factura3':   (()=>{ const el=document.getElementById('est-core-0'); return el ? (el.value||'') : (_lastLoadedRow['CORE/Factura3']||''); })(),
    'Fecha Recordatorio SPS Estadía': _lastLoadedRow['Fecha Recordatorio SPS Estadía']||'',
    'N° Recordatorios SPS Estadía': _lastLoadedRow['N° Recordatorios SPS Estadía']||'',
    'Fecha Aviso SPS Estadía': (()=>{ const el=document.getElementById('est-aviso-0'); return el ? (el.value||'') : (_lastLoadedRow['Fecha Aviso SPS Estadía']||''); })(),
    'Terminada':       getCached('f6-term',v('f6-term'))||_lastLoadedRow['Terminada']||'',
    'Res. Término':    getCached('f6-nrest',v('f6-nrest'))||_lastLoadedRow['Res. Término']||'',
    'Fecha Res.4':     fmtDisplay(getCached('f6-frterm',v('f6-frterm')))||_lastLoadedRow['Fecha Res.4']||'',
    'Liberada':        getCached('f6-lib',v('f6-lib'))||_lastLoadedRow['Liberada']||'',
    'Entregada':       fmtDisplay(getCached('f6-fent',v('f6-fent')))||_lastLoadedRow['Entregada']||'',
    'Obs.':            getCached('f6-obs',v('f6-obs'))||_lastLoadedRow['Obs.']||'',
    'Obs. Entrega Parcial': getCached('f6-var-pend',v('f6-var-pend'))||_lastLoadedRow['Obs. Entrega Parcial']||'',
    'Res. Destrucción/Eliminación': getCached('f6-resdestr',v('f6-resdestr'))||getCached('f3-resdestr',v('f3-resdestr'))||_lastLoadedRow['Res. Destrucción/Eliminación']||'',
    'Fecha Res. Destrucción/Eliminación': fmtDisplay(getCached('f6-fresdestr',v('f6-fresdestr'))||getCached('f3-fresdestr',v('f3-fresdestr')))||_lastLoadedRow['Fecha Res. Destrucción/Eliminación']||'',
    'Status':          (function(){
      // Los estados de destrucción/eliminación/desistimiento son determinaciones
      // administrativas específicas (registradas manualmente por SAG) y no deben
      // ser pisadas por la regla automática de "Fecha Entrega ⇒ Entregada" — bug
      // corregido: antes, guardar cualquier cambio en un registro ya marcado
      // Destruida con una Fecha Entrega antigua lo revertía silenciosamente a
      // 'Entregada' en el Sheet.
      const _statPrimero = getCached('f6-stat',v('f6-stat'));
      if(_ESTADOS_DESTRUCCION.includes(_statPrimero)) return _statPrimero;
      if(_ESTADOS_DESTRUCCION.includes(_lastLoadedRow['Status']) && !_statPrimero) return _lastLoadedRow['Status'];
      // Fecha Entrega manda: si está presente, el registro quedó entregado.
      const _fechaEntrega = getCached('f6-fent',v('f6-fent'));
      if(_fechaEntrega) return 'Entregada';
      const _cached = getCached('f6-stat',v('f6-stat'));
      if(_cached) return _cached;
      const _prevStatus = _lastLoadedRow['Status']||'';
      // 'Aprobada' es un estado transicional (recién aprobado en Etapa I, sin
      // trabajar aún la resolución). En cuanto SAG guarda con un Estado Res.
      // definido en Etapa II, el badge pasa a ser controlado por Estado
      // Res./calcBadgePriority en vez de quedar fijo en 'Aprobada' para siempre.
      if(_prevStatus==='Aprobada' && v('f2-estado').trim()) return '';
      // Mismo criterio para 'Enviada a Firma Res. Ingreso': una vez que se
      // carga el N° de Resolución, ese Status queda obsoleto (el badge ya lo
      // ignora vía badgeEstadoEntrada, pero el campo crudo en el Sheet seguía
      // mostrando el texto viejo para siempre — bug corregido 06-ago-2026).
      if(_prevStatus==='Enviada a Firma Res. Ingreso' && v('f2-nres').trim()) return '';
      return _prevStatus;
    })(),
    'A Firma Res. Termino': getCached('f6-afirma',v('f6-afirma'))||_lastLoadedRow['A Firma Res. Termino']||'',
    'Proveedor':       getCached('f1-prov',v('f1-prov'))||_lastLoadedRow['Proveedor']||'',
    'Representante':   v('f1-rep'),
    'Tipo Material':   '',
    'Fecha Ing. Solicitada': fmtDisplay(v('f1-fing')),
    'Fecha Recepcion': fmtDisplay(v('f1-fech-rec')),
    'Proceso':         v('f2-proceso')||_lastLoadedRow['Proceso']||'',
    'Vigencia Desde':  fmtDisplay(v('f2-vigdesde'))||_lastLoadedRow['Vigencia Desde']||'',
    'Vigencia Final Desde': fmtDisplay(v('f2-vfin-desde'))||_lastLoadedRow['Vigencia Final Desde']||'',
    'Vigencia Final Hasta': fmtDisplay(v('f2-vfin-hasta'))||_lastLoadedRow['Vigencia Final Hasta']||'',
    'Estado Res.':     v('f2-estado')||_lastLoadedRow['Estado Res.']||'',
    'Recibida':        v('f2-recibida')||_lastLoadedRow['Recibida']||'',
    'Uso':             v('f1-uso')||_lastLoadedRow['Uso']||'',
    'Cod. Registro Vivero': v('f1-vivero'),
    'N° CDA':            getCached('f1-cda',v('f1-cda'))||_lastLoadedRow['N° CDA']||'',
    'N° Cert. Fitosanitario': getCached('f1-cert-fito',v('f1-cert-fito'))||_lastLoadedRow['N° Cert. Fitosanitario']||'',
    'Link Solicitud PDF': v('f1-doc-link-hidden')||window._f1DocLink||_lastLoadedRow['Link Solicitud PDF']||'',
    'Link Resolucion PDF': v('f2-doc-link-hidden')||window._f2DocLink||_lastLoadedRow['Link Resolucion PDF']||'',
    'Contraparte Importacion': v('f1-cp1-nombre')||_lastLoadedRow['Contraparte Importacion']||'',
    'Tel Importacion': v('f1-cp1-tel')||_lastLoadedRow['Tel Importacion']||'',
    'Email Importacion': v('f1-cp1-email')||_lastLoadedRow['Email Importacion']||'',
    'Contraparte Territorial': v('f1-cp2-nombre')||_lastLoadedRow['Contraparte Territorial']||'',
    'Tel Territorial': v('f1-cp2-tel')||_lastLoadedRow['Tel Territorial']||'',
    'Email Territorial': v('f1-cp2-email')||_lastLoadedRow['Email Territorial']||'',
    'Ciudad Proveedor': v('f1-prov-ciudad')||_lastLoadedRow['Ciudad Proveedor']||'',
    'Req Frio':        v('f1-frio')||_lastLoadedRow['Req Frio']||'',
    'Horas Frio':      v('f1-horas-frio')||_lastLoadedRow['Horas Frio']||'',
    'Pto Ingreso':     v('f1-pto')||_lastLoadedRow['Pto Ingreso']||'',
    'Res. Modificacion': v('f2-res-mod')||_lastLoadedRow['Res. Modificacion']||'',
    'Fec. Mod.':       fmtDisplay(v('f2-fres-mod')),
    'Prórroga':        fmtDisplay(v('f2-prorroga'))||_lastLoadedRow['Prórroga']||'',
    'N° Plantas Finales': (()=>{
      // Prefer live DOM sum; fallback to _loadedEspData sum; then f6-total-fin
      // Excluye filas marcadas como "no entregar" (checkbox pf-inc-{i} desmarcado)
      let _tot=0; let _hasInput=false;
      document.querySelectorAll('[id^="pf-"]').forEach(inp=>{
        if(inp.id==='pf-total'||inp.id.startsWith('pf-obs')||inp.id.startsWith('pf-inc')) return;
        const _i = inp.id.replace('pf-','');
        const _chk = document.getElementById('pf-inc-'+_i);
        if(_chk && !_chk.checked) return;
        _hasInput=true; _tot+=parseInt(inp.value)||0;
      });
      if(_hasInput) return _tot>0?String(_tot):'';
      const _espD=window._loadedEspData||[];
      const _espTot=_espD.reduce((s,e)=>s+((e.entregaFinal!==false)?(parseInt(e.nplanFin)||0):0),0);
      return _espTot>0?String(_espTot):(v('f6-total-fin')||_lastLoadedRow['N° Plantas Finales']||'');
    })(),
    'Meses ECA':       '',
    // Campos exclusivos del portal de importadores — index_v2 no tiene UI para
    // editarlos, así que se preservan del valor ya cargado para que doSave
    // (delete+append) no los sobrescriba en blanco en cada Guardar/Aprobar.
    'Fecha Reserva':          _lastLoadedRow['Fecha Reserva']||'',
    'Fecha Hora Envío':       _lastLoadedRow['Fecha Hora Envío']||'',
    'Fecha Hora Cancelación': _lastLoadedRow['Fecha Hora Cancelación']||'',
    'Nombre Representante':   _lastLoadedRow['Nombre Representante']||'',
    'RUT Representante':      _lastLoadedRow['RUT Representante']||'',
    'Link Timbre Recepcion':  _lastLoadedRow['Link Timbre Recepcion']||'',
    // Motivo de anulación: se escribe solo desde anularSolicitud /
    // anularSolicitudDirecto / editarMotivoAnulacion — se preserva al guardar.
    'Motivo Anulación':       _lastLoadedRow['Motivo Anulación']||'',
  };
  const rows=[];
  // Sync all analysis from DOM
  Object.values(AN_TYPES).forEach(({key})=>{ if(key) syncAnFromDOM(key); });
  syncCobroFromDOM(); // read SPS/CORE from cobro DOM back into anRows
  let allAn=Object.values(anRows).flat().filter(a=>a.patogeno||a.especie);

  // Safety net: if anRows produced no analysis but gsData has analysis rows
  // for this record, reload them rather than overwrite with blank
  if(!allAn.length && !_anRowsModified) {
    const res = v('f2-nres').trim();
    const resYear = fmtD(v('f2-fres')||_lastLoadedRow['Fecha Res.']||'').substring(0,4);
    const existingWithAn = gsData.filter(r => {
      const rRes  = String(r['Res.']||'').trim();
      const rYear = fmtD(r['Fecha Res.']||'').substring(0,4);
      const matchRes = res
        ? (rRes===res && (!resYear||!rYear||rYear===resYear))
        : (String(r['Solicitud']||'').trim()===String(nsol) && !rRes);
      return matchRes && (r['Análisis']||r['Patógenos']||r['Estado Análisis']);
    });
    if(existingWithAn.length) {
      // Re-populate anRows from gsData rows and retry
      const anByType={V:[],H:[],B:[],F:[],E:[],N:[]};
      existingWithAn.forEach(x => {
        const tipo=String(x['Análisis']||x['Analisis']||'').toUpperCase();
        const k=tipo.includes('VIROL')?'V':tipo.includes('MICOL')?'H':tipo.includes('BACTERIOL')?'B':
                tipo.includes('FITOPLASMA')?'F':tipo.includes('ENTOMOL')?'E':tipo.includes('NEMATOL')?'N':'V';
        const _f=x['Folio']||'', _cd=x['Corr. Desde']||'', _ch=x['Corr. Hasta']||'';
        const _r=x['Resultado']||'';
        const _badRes=['-','—','--'];
        const _hasFin=!!(x['Fecha Informe Fitosanitario']||'').trim();
        const _rfix=(!_f&&!_cd&&!_ch&&!_hasFin)?_naSinSint(x,_r):(_badRes.includes((_r||'').toLowerCase().trim())?'':(_r||''));
        anByType[k].push({
          tipo_an:x['Análisis']||x['Analisis']||'',
          especie:cleanEspecie(x['Especie']||''),patogeno:x['Patógenos']||x['Patogenos']||'',
          estado:x['Estado Análisis']||x['Estado Analisis']||'',resultado:_rfix,
          tecnica:x['Técnica']||x['Tecnica']||'',folio:_f,corr_desde:_cd,corr_hasta:_ch,
          n_muestras:x['N° Muestras']||'',obs:x['Obs.']||'',
          sps:x['SPS análisis']||'',core:x['CORE/Factura']||'',
          aviso:x['Fecha Aviso SPS']||'',rec:x['Fecha Recordatorio SPS']||'',recn:x['N° Recordatorios SPS']||'',
          ccaa_est:x['Fecha estimada de CCAA']||'',ccaa_real:x['Fecha Real de CCAA']||'',
          tdm:x['Fecha muestreo/Indexaje']||'',tdm_est:x['Fecha Estimada Muestreo']||'',
          envio:x['Fecha de envío']||'',
          fecha_inf:x['Fecha Informe Fitosanitario']||'',
          condSolicitada:x['Cond Ambiental Solicitada']||'',
          fem_orig:x['Fecha Estimada Muestreo Original']||'',
          post_motivo:x['Motivo Postergación Muestreo']||'',
          post_n:x['N° Postergaciones Muestreo']||'',
          post_fecha:x['Fecha Postergación Muestreo']||'',
          var_an:x['Variedades Análisis']||'',
          compl:x['Muestreo Complementario']||'',
        });
      });
      Object.assign(anRows, _dedupAnByType(anByType));
      allAn = Object.values(anRows).flat().filter(a=>a.patogeno||a.especie);
    }
  }

  if(allAn.length) {
    allAn.forEach(a=>rows.push({...base,
      'Especie':a.especie||esp[0]?.especie||'',
      'Variedades':esp.find(e=>e.especie===a.especie)?.variedad||'',
      'Portainjerto':esp.find(e=>e.especie===a.especie)?.portainjerto||'',
      'Análisis':a.tipo_an||(Object.entries(AN_TYPES).find(([,v])=>(anRows[v.key]||[]).some(r=>r===a))||[])[1]?.label||'',
      'Patógenos':a.patogeno||'','Estado Análisis':a.estado||'',
      'Resultado':a.resultado||'','Técnica':a.tecnica||'',
      'Folio':a.folio||'','Corr. Desde':a.corr_desde||'','Corr. Hasta':a.corr_hasta||'',
      'N° Muestras':(()=>{
        const cd=parseInt(a.corr_desde)||0, ch=parseInt(a.corr_hasta)||0;
        return (cd>0 && ch>=cd) ? String(ch-cd+1) : (a.n_muestras||'');
      })(),
      'Fecha estimada de CCAA':a.ccaa_est||'','Fecha Real de CCAA':a.ccaa_real||'',
      'Fecha muestreo/Indexaje':a.tdm||'','Fecha Estimada Muestreo':a.tdm_est||'',
      'Fecha de envío':a.envio||'',
      'Fecha Informe Fitosanitario':a.fecha_inf||'',
      // Preserva la marca de 'cambio de condiciones solicitado' — este campo
      // nunca se edita desde ningún formulario de index_v2, así que si no se
      // transporta aquí, cada Guardar la borra silenciosamente (bug real:
      // Res. 7544 volvió a verse como vencida el día siguiente de solicitarse
      // el cambio). Se limpia sola una vez que el cambio queda efectuado
      // (Fecha Real de CCAA con valor), ya que en ese punto pierde sentido.
      'Cond Ambiental Solicitada': a.ccaa_real ? '' : (a.condSolicitada||''),
      'Obs.':a.obs||_lastLoadedRow['Obs.']||'',
      'SPS análisis':a.sps||'','CORE/Factura':a.core||'','Fecha Aviso SPS':a.aviso||'','Fecha Recordatorio SPS':a.rec||'','N° Recordatorios SPS':a.recn||'',
      'Fecha Estimada Muestreo Original':a.fem_orig||'',
      'Motivo Postergación Muestreo':a.post_motivo||'',
      'N° Postergaciones Muestreo':a.post_n||'',
      'Fecha Postergación Muestreo':a.post_fecha||'',
      'Variedades Análisis':a.var_an||'',
      'Muestreo Complementario':a.compl||'',
    }));
  } else {
    esp.forEach(e=>rows.push({...base,'Especie':cleanEspecie(e.especie),'Variedades':e.variedad,'Tipo Material':e.tipo,'Cantidad':e.cant||'','Portainjerto':e.portainjerto||''}));
    if(!esp.length) rows.push({...base});
  }
  return rows;
}

// ── CANONICAL COLUMN ORDER (matches Detalle sheet header row exactly) ──
const CANONICAL_HEADERS = [
  'Solicitud','Fecha Solicitud','Res.','Fecha Res.','Importador','Rut','Origen',
  'Especie','Variedades','Cubículo','Cubículo2','Fecha de Ingreso','Año de Ingreso',
  'Fecha Injertación','N° Plantas','Fecha aprox. Levant.','Estado','Análisis',
  'Fecha Estimada Muestreo','TDM','Muestreada?','Mes Muestreo','Año',
  'Fecha estimada de CCAA','Fecha Real de CCAA','Fecha muestreo/Indexaje',
  'Fecha de envío','Folio','Corr. Desde','Corr. Hasta','N° Muestras',
  'SPS análisis','CORE/Factura','SPS estadía','CORE/Factura3',
  'Patógenos','Estado Análisis','Resultado','Técnica',
  'Fecha Informe Fitosanitario','Terminada','Res. Término','Fecha Res.4',
  'Liberada','Entregada','Obs.','Status','Proveedor','Representante',
  'Tipo Material','Fecha Ing. Solicitada','Quincena Solicitada',
  'Fecha Ing. Asignada','Quincena Asignada','Proceso','Vigencia Desde',
  'Especie Análisis','Fecha Estimada Muestreo 2','Uso','Cod. Registro Vivero',
  'Fecha Recepcion','Contraparte Importacion','Tel Importacion','Email Importacion',
  'Contraparte Territorial','Tel Territorial','Email Territorial',
  'Ciudad Proveedor','Req Frio','Horas Frio','Pto Ingreso',
  'Res. Modificacion','Fec. Mod.','Vigencia Final Desde','Vigencia Final Hasta',
  'Estado Res.','Recibida','A Firma Res. Termino','N° Plantas Finales',
  'Meses ECA','Cantidad','Portainjerto',
  'N° CDA','N° Cert. Fitosanitario','Link Solicitud PDF','Link Resolucion PDF',
  'Link Timbre Recepcion','Fecha Aviso SPS','Fecha Aviso SPS Estadía',
  'Fecha Reserva','Fecha Hora Envío','Fecha Hora Cancelación','Obs. Entrega Parcial',
  'Fecha Último Evento SAG','Tipo Último Evento SAG',
  'Res. Destrucción/Eliminación','Fecha Res. Destrucción/Eliminación',
  'Prórroga','Motivo Anulación',
  'Fecha Recuento 1','Fecha Recuento 2','Aviso Recuento',
  'Fecha Estimada Muestreo Original','Motivo Postergación Muestreo',
  'N° Postergaciones Muestreo','Fecha Postergación Muestreo',
  'Variedades Análisis','Muestreo Complementario',
  'Tipo Solicitud','Sustituye a Sol.','Sustituye a Res.','Motivo Sustitución','Vínculo Sustitución',
  'Tipo Cuarentena','Nombre Representante','RUT Representante','Cond Ambiental Solicitada',
  'Fecha Recordatorio SPS','Fecha Recordatorio SPS Estadía',
  'N° Recordatorios SPS','N° Recordatorios SPS Estadía'
];

