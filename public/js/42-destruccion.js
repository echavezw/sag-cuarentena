// ══════════════════════════════════════════════════════════════════════════
// DESTRUCCIÓN / ELIMINACIÓN — acción global, disponible en cualquier etapa
// (la destrucción u orden de eliminación de una cuarentena puede resolverse
// en cualquier momento del proceso, no solo al término en Etapa VII).
// Requiere que 'Res. Destrucción/Eliminación' y 'Fecha Res. Destrucción/
// Eliminación' existan como columnas en Detalle (agregadas manualmente por
// Eduardo — ver instrucciones de despliegue).
// ══════════════════════════════════════════════════════════════════════════
function abrirModalDestruccion() {
  const html = `<div style="font-family:var(--serif);font-size:16px;color:var(--gd);margin-bottom:14px">Registrar Destrucción / Eliminación</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px">
      <div class="ff"><label class="lbl">N° Resolución</label><input id="dx-res" placeholder="ej. 1590" style="font-family:var(--mono)"></div>
      <div class="ff"><label class="lbl">Año Resolución</label><input id="dx-anio" placeholder="2025" style="font-family:var(--mono)"></div>
    </div>
    <div style="font-size:12px;color:var(--g400);margin-bottom:10px">O, si aún no tiene resolución:</div>
    <div class="ff" style="margin-bottom:14px"><label class="lbl">N° Solicitud</label><input id="dx-sol" placeholder="ej. 263" style="font-family:var(--mono)"></div>
    <button class="btn btn-gh btn-sm" onclick="_buscarRegistroDestruccion()" style="margin-bottom:14px">Buscar registro</button>
    <div id="dx-preview"></div>`;
  abrirModal(html);
}

function _buscarRegistroDestruccion() {
  const res = ($('dx-res')?.value||'').trim();
  const anio = ($('dx-anio')?.value||'').trim();
  const sol = ($('dx-sol')?.value||'').trim();
  const preview = $('dx-preview');
  let rows = [];
  if(res) {
    rows = gsData.filter(r=>String(r['Res.']||'').trim()===res && (!anio || fmtD(r['Fecha Res.']||'').substring(0,4)===anio));
  } else if(sol) {
    rows = gsData.filter(r=>String(r['Solicitud']||'').trim()===sol);
  }
  if(!rows.length) { preview.innerHTML = '<div style="color:var(--err,#c0392b);font-size:12px">No se encontró ningún registro.</div>'; return; }
  const r0 = rows[0];
  preview.innerHTML = `
    <div style="background:var(--g50,#f8f8f6);border:1px solid var(--g200);border-radius:var(--rs);padding:12px;margin-bottom:14px;font-size:12px">
      <b>${r0['Importador']||'—'}</b> · ${r0['Especie']||''} · ${r0['Origen']||''}<br>
      <span style="color:var(--g400)">${rows.length} fila(s) afectada(s) en Detalle · Status actual: ${r0['Status']||'—'}</span>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px">
      <div class="ff"><label class="lbl">Motivo</label>
        <select id="dx-motivo">
          <option value="Destruida">Destruida por orden de SAG</option>
          <option value="Eliminada">Eliminada a solicitud del importador</option>
          <option value="Desistida">Desistida (no ingresó, con aviso del importador)</option>
        </select></div>
      <div class="ff"><label class="lbl">N° Resolución Destr./Elim.</label><input id="dx-res-destr" placeholder="ej. 300/2026"></div>
    </div>
    <div class="ff" style="margin-bottom:12px"><label class="lbl">Fecha Resolución Destr./Elim.</label><input type="date" id="dx-fecha-destr"></div>
    <div class="ff" style="margin-bottom:14px"><label class="lbl">Observación (se agrega a Obs.)</label><textarea id="dx-obs" rows="3" style="width:100%"></textarea></div>
    <div id="dx-confirm-status" style="font-size:12px;margin-bottom:8px"></div>
    <div style="text-align:right"><button class="btn btn-err btn-sm" id="dx-confirm-btn" onclick='_confirmarDestruccion(${JSON.stringify(res)},${JSON.stringify(anio)},${JSON.stringify(sol)})'>Confirmar</button></div>`;
}

async function _filasIndicesPorRegistro(res, anio, sol) {
  const rows = await fetchAllRows();
  const hdr = rows[0]||[];
  const iRes = hdr.indexOf('Res.'), iFres = hdr.indexOf('Fecha Res.'), iSol = hdr.indexOf('Solicitud');
  const out = [];
  for(let i=1;i<rows.length;i++){
    if(res) {
      const xr = String(rows[i][iRes]||'').trim();
      const xa = fmtD(rows[i][iFres]||'').substring(0,4);
      if(xr===res && (!anio || xa===anio)) out.push(i+1);
    } else if(sol) {
      if(String(rows[i][iSol]||'').trim()===sol) out.push(i+1);
    }
  }
  return out;
}

async function _confirmarDestruccion(res, anio, sol) {
  const motivo = $('dx-motivo').value;
  const resDestr = ($('dx-res-destr')?.value||'').trim();
  const fechaDestr = $('dx-fecha-destr').value;
  const obsTxt = ($('dx-obs')?.value||'').trim();
  if(!resDestr || !fechaDestr) { $('dx-confirm-status').innerHTML='<span style="color:var(--err,#c0392b)">Complete N° Resolución y fecha.</span>'; return; }
  const btn = $('dx-confirm-btn'); if(btn){ btn.disabled=true; btn.textContent='Procesando...'; }
  try {
    await ensureToken();
    const filas = await _filasIndicesPorRegistro(res, anio, sol);
    if(!filas.length) throw new Error('No se encontraron filas para actualizar.');
    const fechaDestrDisplay = fmtDisplay(fechaDestr);
    for(const fila of filas) {
      await _escribirCeldaDetalle(fila, 'Res. Destrucción/Eliminación', resDestr);
      await _escribirCeldaDetalle(fila, 'Fecha Res. Destrucción/Eliminación', fechaDestrDisplay);
      await _escribirCeldaDetalle(fila, 'Status', motivo);
      if(obsTxt) await _escribirCeldaDetalle(fila, 'Obs.', obsTxt);
      await _escribirCeldaDetalle(fila, 'Fecha Último Evento SAG', _nowStrSAG());
      await _escribirCeldaDetalle(fila, 'Tipo Último Evento SAG', motivo);
    }
    await registrarEventoHistorial(sol||'', res||'', '', motivo+' — '+resDestr, 'SAG interno');
    $('dx-confirm-status').innerHTML='<span style="color:var(--ok,#1a7a3c)">Registrado. Actualizando datos...</span>';
    setS(`Cuarentena marcada como "${motivo}" (${filas.length} fila(s)).`,'ok');
    setTimeout(cerrarModal, 900);
    recargar();
  } catch(e) {
    $('dx-confirm-status').innerHTML='<span style="color:var(--err,#c0392b)">Error: '+e.message+'</span>';
    if(btn){ btn.disabled=false; btn.textContent='Confirmar'; }
  }
}

// ── Historial completo de eventos de badge (a diferencia de "Fecha/Tipo
// Último Evento SAG" en Detalle, que solo guarda el MÁS RECIENTE y se
// sobrescribe, esta pestaña acumula TODOS los cambios de badge sin borrar
// nada — permite revisar cuándo pasó cada transición de estado). Se crea
// sola la primera vez que se necesita (addSheet + header row).
// ── Identidad del usuario autenticado (para la columna 'Usuario' del
// historial) — se pide una sola vez por sesión y se cachea en memoria.
// Requiere el scope userinfo.email agregado al OAuth; si por algún motivo
// falla (token viejo sin ese scope, red, etc.) simplemente queda en blanco,
// nunca bloquea el guardado.
let _currentUserEmail = '';
async function _obtenerUsuarioActual() {
  if(_currentUserEmail) return _currentUserEmail;
  try {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo',
      {headers:{Authorization:`Bearer ${accessToken}`}});
    if(r.ok) { const d = await r.json(); _currentUserEmail = d.email || ''; }
  } catch(e) { /* no bloquea el registro del evento */ }
  return _currentUserEmail;
}

const SHEET_HISTORIAL = 'HistorialEventos';
const HISTORIAL_HEADERS = ['Fecha Hora','Solicitud','Res.','Importador','Tipo Evento','Origen','Usuario'];
let _historialTabAsegurada = false;

async function _asegurarTabHistorial() {
  if(_historialTabAsegurada) return;
  const sheetMeta = await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
  const sheetMetaJson = await sheetMeta.json();
  const tab = (sheetMetaJson.sheets||[]).find(s=>s.properties?.title===SHEET_HISTORIAL);
  if(!tab) {
    await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({requests:[{addSheet:{properties:{title:SHEET_HISTORIAL}}}]})});
    await fetch(
      `${BASE_URL}/${GS.sheetId}/values/${SHEET_HISTORIAL}!A1?valueInputOption=USER_ENTERED`,
      {method:'PUT',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[HISTORIAL_HEADERS]})});
  } else {
    // Tab preexistente (creada antes de agregar la columna Usuario) — retoca
    // solo el encabezado si falta, sin tocar filas ya escritas.
    const headerResp = await fetch(
      `${BASE_URL}/${GS.sheetId}/values/${SHEET_HISTORIAL}!A1:Z1`,
      {headers:{Authorization:`Bearer ${accessToken}`}});
    const headerJson = await headerResp.json();
    const existingHeaders = (headerJson.values && headerJson.values[0]) || [];
    if(!existingHeaders.includes('Usuario')) {
      const newHeaders = existingHeaders.length ? existingHeaders.concat(['Usuario']) : HISTORIAL_HEADERS.slice();
      await fetch(
        `${BASE_URL}/${GS.sheetId}/values/${SHEET_HISTORIAL}!A1?valueInputOption=USER_ENTERED`,
        {method:'PUT',
         headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
         body:JSON.stringify({values:[newHeaders]})});
    }
  }
  _historialTabAsegurada = true;
}

// Agrega una fila al historial — nunca sobrescribe, nunca borra. Errores acá
// no deben bloquear ni revertir el guardado principal en Detalle (por eso el
// try/catch propio); el historial es complementario, no crítico.
async function registrarEventoHistorial(sol, res, imp, tipoEvento, origen) {
  try {
    await _asegurarTabHistorial();
    const usuario = await _obtenerUsuarioActual();
    await fetch(
      `${BASE_URL}/${GS.sheetId}/values/${SHEET_HISTORIAL}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[[_nowStrSAG(), sol||'', res||'', imp||'', tipoEvento||'', origen||'', usuario||'']]})});
  } catch(e) {
    console.error('No se pudo registrar en HistorialEventos:', e);
  }
}

async function doSave(rows,isUpdate,res,nsol,eventoSAG) {
  // Cancel any pending recargar to avoid race conditions during delete/append
  if(window._recargarTimer) { clearTimeout(window._recargarTimer); window._recargarTimer=null; }

  // ── Paso 1: calcular qué filas antiguas habría que borrar (solo cálculo,
  // no se ejecuta el borrado todavía). Los índices se calculan ANTES del
  // append, pero eso es seguro: el append siempre agrega al final de la
  // hoja (INSERT_ROWS sobre A1:append), así que no desplaza los índices de
  // las filas existentes que vamos a borrar más abajo.
  let toDelete=[];
  let tabId=null;
  let delSigs=[];      // firma de identidad de cada fila a borrar (se verifica antes del borrado)
  let idCols=[];       // índices de columnas de identidad (Solicitud, Res., Fecha Res.)
  if(isUpdate) {
    const allRows=await fetchAllRowsStrict(); // Lectura fresca ESTRICTA: si falla, aborta sin tocar nada
    // Determine column indices from actual sheet header row (don't assume positions)
    const hdr = allRows[0]||[];
    const iRes  = hdr.indexOf('Res.');
    const iSol  = hdr.indexOf('Solicitud');
    const iFRes = hdr.indexOf('Fecha Res.');
    // Year from the rows we are about to write (rows[0] has the current record's Fecha Res.)
    // Fecha Res. is stored as DD-MM-YYYY — extract the YEAR (last 4 chars), not substring(0,4)
    const _extractYear = dateStr => {
      const s = String(dateStr||'').trim();
      const m = s.match(/(\d{4})\s*$/); // last 4 digits = year in DD-MM-YYYY
      if(m) return m[1];
      const m2 = s.match(/^(\d{4})-/); // fallback: YYYY-MM-DD format
      return m2 ? m2[1] : '';
    };
    const saveYear = _extractYear(rows[0]?.['Fecha Res.']) || _extractYear(rows[0]?.['Fecha Solicitud']) || '';
    allRows.slice(1).forEach((row,i)=>{
      if(res) {
        const rowRes  = iRes>=0  ? String(row[iRes]||'').trim()  : String(row[2]||'').trim();
        const rowFRes = iFRes>=0 ? String(row[iFRes]||'').trim() : '';
        const rowYear = _extractYear(rowFRes);
        const rowSol  = iSol>=0 ? String(row[iSol]||'').trim() : String(row[0]||'').trim();
        // Match res number AND year (when year available) to avoid deleting same-number different-year
        const resMatch = rowRes===res.trim() && (!saveYear || !rowYear || rowYear===saveYear);
        // Transición: primera vez que se ingresa N° Resolución para este registro
        // — la fila antigua está indexada solo por Solicitud, sin Res. Sin este
        // match también se borra, quedaba huérfana con el badge desactualizado.
        const transitionMatch = !rowRes && rowSol===String(nsol);
        if(resMatch || transitionMatch) toDelete.push(i+1);
      } else {
        const rowSol = iSol>=0 ? String(row[iSol]||'').trim() : String(row[0]||'').trim();
        const rowRes = iRes>=0 ? String(row[iRes]||'').trim() : String(row[2]||'').trim();
        if(rowSol===String(nsol) && !rowRes) toDelete.push(i+1);
      }
    });
    if(toDelete.length) {
      // Get sheet ID (tab id, not spreadsheet id) — need it for batchUpdate.
      // Falla si no existe la pestaña (antes caía a 0 = primera pestaña).
      tabId = await getTabIdStrict(SHEET_DETALLE);
      idCols = [iSol,iRes,iFRes];
      const _sig = row => idCols.map(ix=> ix>=0 ? String(row?.[ix]||'').trim() : '').join('|');
      delSigs = toDelete.map(i=>_sig(allRows[i]));
    }
  }
  // Append at true end of data — use CANONICAL_HEADERS for column order
  let sheetHeaders = (await fetchAllRowsStrict())[0]||[];
  // Nunca se reescribe la fila de encabezados completa: si no se pudo leer, se aborta el guardado.
  if(!sheetHeaders || sheetHeaders.length < 20) {
    throw new Error('No se pudo leer el encabezado de Detalle; guardado cancelado para proteger los datos.');
  }
  // Guard adicional: la Sheet real de Detalle tiene más columnas que CANONICAL_HEADERS
  // (157 vs ~92), así que el guard de arriba nunca dispara en producción. Si falta
  // puntualmente alguna columna nueva de CANONICAL_HEADERS por nombre, se agrega al
  // final del header existente en vez de reemplazarlo entero (evita desalinear las
  // 157 columnas ya presentes).
  const missingHeaders = CANONICAL_HEADERS.filter(h => !sheetHeaders.includes(h));
  if(missingHeaders.length) {
    const extendedHeaders = sheetHeaders.concat(missingHeaders);
    const extResp = await sheetsFetch(
      `${BASE_URL}/${GS.sheetId}/values/${SHEET_DETALLE}!A1?valueInputOption=USER_ENTERED`,
      {method:'PUT',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[extendedHeaders]})});
    if(!extResp.ok) throw new Error(`No se pudo extender el encabezado de Detalle (${extResp.status}).`);
    sheetHeaders = extendedHeaders;
  }
  // Use sheetHeaders to write values in the actual Sheet column order (prevents misalignment
  // when Sheet has columns in a different order than CANONICAL_HEADERS, e.g. legacy extra cols).
  // Fall back to CANONICAL_HEADERS order only if sheetHeaders is empty.
  const headers = sheetHeaders.length ? sheetHeaders : CANONICAL_HEADERS;
  // If new rows have no analysis data but anRows has data, use anRows directly
  const newHasAnalysis = rows.some(r => r['Análisis']||r['Patógenos']);
  if(!newHasAnalysis) {
    // Check snapshot — if analysis existed before buildRows, restore and abort with error
    const snapHasAn = window._anRowsSnapshot &&
      Object.values(window._anRowsSnapshot).some(a=>a&&a.length&&a.some(x=>x.patogeno||x.especie));
    if(snapHasAn) {
      // Restore snapshot and throw — prevents saving empty analysis over real data
      anRows = JSON.parse(JSON.stringify(window._anRowsSnapshot));
      _anRowsModified = true;
      throw new Error('Error crítico: se detectó pérdida de datos de análisis. Datos restaurados desde snapshot. Intente guardar nuevamente.');
    }
  }
  const valueRows=rows.map(r=>headers.map(h=>_cubOut(h, r[h]||'')));
  // ── Paso 2: escribir la fila NUEVA primero (append). Solo si esto tiene
  // éxito se procede a borrar la fila antigua — así, si el append falla
  // (token vencido, error de red, error de la API), la fila antigua queda
  // intacta en vez de perderse. Peor caso posible ahora: fila duplicada
  // (recuperable a mano), nunca pérdida de datos.
  const appendResp = await sheetsFetch(
    `${BASE_URL}/${GS.sheetId}/values/${SHEET_DETALLE}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {method:'POST',
     headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
     body:JSON.stringify({values:valueRows})});
  if(!appendResp.ok) {
    const errTxt = await appendResp.text();
    throw new Error(`Error guardando (${appendResp.status}): ${errTxt.substring(0,200)}`);
  }
  // Historial completo — solo si esta vez cambió el badge (eventoSAG viene de
  // guardarTodo). No bloquea ni revierte el guardado si falla.
  if(eventoSAG) {
    registrarEventoHistorial(nsol, res, rows[0]?.['Importador']||'', eventoSAG.tipo, eventoSAG.origen);
  }
  // ── Paso 3: append confirmado — ahora sí se borra la fila antigua. Los
  // índices de toDelete siguen siendo válidos porque el append solo agregó
  // filas al final, sin desplazar las filas anteriores.
  let _delWarn='';
  if(isUpdate && toDelete.length) {
    const sortedDesc = [...toDelete].sort((a,b)=>b-a);
    const deleteRequests = sortedDesc.map(rowIdx => ({
      deleteDimension: {
        range: {
          sheetId: tabId,
          dimension: 'ROWS',
          startIndex: rowIdx,   // 0-based, row 1 = header = index 0, first data = index 1
          endIndex: rowIdx + 1
        }
      }
    }));
    try {
      // Verificación previa: si otra persona (o el portal) insertó/borró filas desde que
      // se calcularon los índices, las filas ya no son las mismas → NO borrar (peor caso:
      // fila duplicada recuperable a mano, nunca borrar filas ajenas).
      const _fresh = await fetchAllRowsStrict();
      const _sigF = row => idCols.map(ix=> ix>=0 ? String(row?.[ix]||'').trim() : '').join('|');
      const _ok = toDelete.every((ri,k)=> _fresh[ri] && _sigF(_fresh[ri])===delSigs[k]);
      if(!_ok) {
        _delWarn='Guardado OK, pero la hoja cambió mientras se guardaba: no se borró la fila anterior (queda duplicada, revisar manualmente).';
      } else {
      const delResp = await sheetsFetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
        {method:'POST',
         headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
         body:JSON.stringify({requests:deleteRequests})});
      if(!delResp.ok) {
        const delErrTxt = await delResp.text();
        _delWarn=`Guardado OK, pero no se pudo limpiar la fila anterior (queda duplicada, revisar manualmente): ${delErrTxt.substring(0,150)}`;
      }
      }
    } catch(delErr) {
      // El guardado ya está a salvo (append confirmado); solo avisa del duplicado.
      _delWarn='Guardado OK, pero no se pudo limpiar la fila anterior (queda duplicada, revisar manualmente).';
    }
  }
  setS(`Guardado correctamente (${rows.length} filas).`,'ok');
  if(_delWarn) setS(_delWarn,'warn'); // antes este aviso se sobrescribía al instante
  // Update snapshot to match what was just saved — prevents false alarms on next save
  window._anRowsSnapshot = JSON.parse(JSON.stringify(anRows));
  clearDirty();
  saveProveedorIfNew(v('f1-prov'));
  // Save material/varieties to dedicated sheet
  try {
    await saveMaterial(nsol, v('f1-imp'), res||'');
    // Update _loadedEspData nplanFin from pf-{i} DOM after successful save
    if(window._loadedEspData) {
      window._loadedEspData.forEach((e,i)=>{
        const pfEl=document.getElementById('pf-'+i);
        if(pfEl) e.nplanFin=pfEl.value||'';
        const spsEl=document.getElementById('est-sps-'+i);
        if(spsEl) { _lastLoadedRow['SPS estadía']=spsEl.value||''; }
        const coreEl=document.getElementById('est-core-'+i);
        if(coreEl) { _lastLoadedRow['CORE/Factura3']=coreEl.value||''; }
      });
      const avEl=document.getElementById('est-aviso-0');
      if(avEl) { _lastLoadedRow['Fecha Aviso SPS Estadía']=avEl.value||''; }
    }
  } catch(e){
    console.warn('saveMaterial error:',e);
    setS('Detalle guardado, pero NO se pudo guardar Material (especies/variedades): '+(e&&e.message||e)+'. Vuelva a guardar.','warn');
  }
  window._recargarTimer = setTimeout(()=>{ window._recargarTimer=null; recargar(); },1200);
}

async function fetchAllRows() {
  const r=await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_DETALLE}?key=${GS.apiKey}`);
  const d=await r.json(); return d.values||[];
}

// ── FASE 0 (robustez de datos) ──────────────────────────────────────────────
// fetch con timeout y reintentos con backoff. Reintenta solo lo seguro:
//  - 429 (la API rechazó la petición): cualquier método.
//  - 5xx / error de red: solo GET y PUT (idempotentes). Un POST (append,
//    batchUpdate) que no se sabe si se aplicó NO se reintenta para no duplicar.
async function sheetsFetch(url, opts, cfg) {
  opts = opts || {}; cfg = cfg || {};
  const timeoutMs = cfg.timeout ?? 20000;
  const maxRetries = cfg.retries ?? 2;
  const method = (opts.method||'GET').toUpperCase();
  const safeRetry = method==='GET' || method==='PUT';
  const wait = ms => new Promise(res=>setTimeout(res,ms));
  let lastErr;
  for(let attempt=0; attempt<=maxRetries; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(()=>ctl.abort(), timeoutMs);
    try {
      const r = await fetch(url, {...opts, signal: ctl.signal});
      clearTimeout(timer);
      const retryable = r.status===429 || (safeRetry && r.status>=500);
      if(retryable && attempt<maxRetries) { await wait(800*Math.pow(2,attempt)); continue; }
      return r;
    } catch(e) {
      clearTimeout(timer);
      lastErr = e && e.name==='AbortError'
        ? new Error('Tiempo de espera agotado ('+Math.round(timeoutMs/1000)+' s) al comunicarse con Google Sheets.')
        : e;
      if(!safeRetry || attempt>=maxRetries) throw lastErr;
      await wait(800*Math.pow(2,attempt));
    }
  }
  throw lastErr;
}

// Lectura ESTRICTA: lanza error si la API no responde 200 (429, 5xx, red caída).
// Nunca devuelve [] por un error: [] significa solo "hoja realmente vacía".
async function fetchSheetRowsStrict(sheet) {
  const r = await sheetsFetch(`${BASE_URL}/${GS.sheetId}/values/${sheet}?key=${GS.apiKey}`);
  if(!r.ok) {
    const t = await r.text().catch(()=> '');
    throw new Error(`No se pudo leer la hoja ${sheet} (${r.status}). No se modificó nada. ${t.substring(0,120)}`);
  }
  const d = await r.json();
  return d.values||[];
}
function fetchAllRowsStrict() { return fetchSheetRowsStrict(SHEET_DETALLE); }

// Obtiene el sheetId (id de pestaña) por nombre. Lanza error si no existe:
// nunca usar un valor por defecto (0 = primera pestaña, borraría filas ajenas).
async function getTabIdStrict(title) {
  const r = await sheetsFetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
  if(!r.ok) throw new Error(`No se pudo leer la estructura del libro (${r.status}). No se modificó nada.`);
  const j = await r.json();
  const tab = (j.sheets||[]).find(x=>x.properties?.title===title);
  if(!tab) throw new Error(`No se encontró la pestaña "${title}". No se modificó nada.`);
  return tab.properties.sheetId;
}

async function getHeaders() {
  const rows=await fetchAllRows();
  return rows[0]||[];
}

// ── MATERIAL SHEET ──
// Marca de variedad perdida, derivada de la brotación vigente: R2 si está
// registrado; si no, R1. Vigente = 0 → la variedad no brotó y queda fuera del
// cobro (ver renderEstimacionCobro). Se recalcula en CADA guardado, así que si
// después se registra un reinjerto y R2 pasa a ser mayor que cero, la marca se
// limpia sola. El motivo va en el texto para poder registrar más adelante
// pérdidas por otra causa sin cambiar la columna.
function _matVariedadPerdida(r1, r2) {
  if (typeof _rcNum !== 'function') return '';
  const b2 = _rcNum(r2), b1 = _rcNum(r1);
  const vig = b2 !== null ? b2 : b1;
  if (vig !== 0) return '';
  const hoy = (typeof _nowStrSAG === 'function') ? String(_nowStrSAG()).split(' ')[0] : '';
  return 'No brotó' + (hoy ? ' · ' + hoy : '');
}

// Save especie/variedad rows to the Material sheet
async function saveMaterial(nsol, imp, res) {
  const esp = getEspecies();
  if(!esp.length) return;

  // Sync verif DOM → verifRows before reading
  syncVerifFromDOM();
  // If verif-body not rendered (user on another stage), fall back to _loadedEspData
  if(!verifRows.length && window._loadedEspData && window._loadedEspData.length) {
    verifRows = window._loadedEspData.map(e => ({
      especie:   e.especie||'',
      variedad:  e.variedad||'',
      tipo:      e.tipo||'',
      cant:      e.cant||'',
      cantReal:  e.cantReal!==undefined ? e.cantReal : (e.cant||''),
      nplan:     e.nplanEstab||e.nplan||'',
      nplanBrot: e.nplanBrot||'',
      brotR1:    e.brotR1||'',
      brotR2:    e.brotR2||'',
      obs:       e.obs||'',
      ok:        e.ok!==undefined ? e.ok : true,
    }));
  }

  // Read N° Plantas Estadía keyed by especie|variedad
  // estadía table rows match verif rows filtered by cantReal>=1, same order
  const estadiaNplan = {}; // key: 'especie|variedad' → nplan value
  const estBody = document.getElementById('estadia-body');
  const verifBody2 = document.getElementById('verif-body');
  if(estBody && verifBody2) {
    // Build filtered list (same as renderEstadiaTable) to get especie/variedad per index
    let estIdx = 0;
    [...verifBody2.children].forEach((_,i) => {
      const esp     = document.getElementById('ve-'+i)?.value||'';
      const vari    = document.getElementById('vv-'+i)?.value||'';
      const cantReal= parseFloat(document.getElementById('vcr-'+i)?.value||'0')||0;
      if(esp && cantReal >= 1) {
        const nplanEl = document.getElementById('est-n-'+estIdx);
        if(nplanEl) estadiaNplan[esp+'|'+(vari||'')] = nplanEl.value||'';
        estIdx++;
      }
    });
  }

  // Build rows — one per variety row in the species table
  // Note: use 'vrow' not 'v' to avoid shadowing the global v() DOM helper
  const nplanDefault = v('f3-nplan')||'';
  const matRows = esp.map(e => {
    const vrow = verifRows.find(r => r.especie===e.especie && (r.variedad||'')===(e.variedad||''));
    return [
      res||'',
      String(nsol),
      imp,
      e.especie||'',
      e.variedad||'',
      e.tipo||'',
      e.cant||'',
      e.portainjerto||'',
      e.nplan||nplanDefault,
      vrow ? String(vrow.cantReal!==undefined && vrow.cantReal!=='' ? vrow.cantReal : (e.cant||'')) : (e.cant||''),
      vrow ? (vrow.ok !== false ? '1' : '0') : '1',
      vrow ? (vrow.nplan!==undefined && vrow.nplan!=='' ? vrow.nplan : (e.nplan||nplanDefault)) : (e.nplan||nplanDefault),
      vrow ? (vrow.nplanBrot||'') : '',
      vrow ? (vrow.obs||'') : '',
      // N° Plantas Estadía — from estadía table if edited, else nplan default
      (()=>{ const k=e.especie+'|'+(e.variedad||''); return estadiaNplan[k]!==undefined ? estadiaNplan[k] : (e.nplan||nplanDefault); })(),
      // N° Plantas Finales — from pf-{rowIdx} input in Etapa VI
      (()=>{
        // Find row index matching this especie+variedad in renderCierreTabs order
        const pfIdx = (window._loadedEspData||[]).findIndex(x =>
          x.especie===e.especie && (x.variedad||'')===(e.variedad||''));
        const pfEl = pfIdx >= 0 ? document.getElementById('pf-'+pfIdx) : null;
        return pfEl ? (pfEl.value||'') : '';
      })(),
      // Entregada Final — checkbox pf-inc-{rowIdx} en Etapa VI
      // (1 = incluida en Acta de Entrega, 0 = excluida/pendiente de entrega parcial)
      (()=>{
        const pfIdx = (window._loadedEspData||[]).findIndex(x =>
          x.especie===e.especie && (x.variedad||'')===(e.variedad||''));
        const incEl = pfIdx >= 0 ? document.getElementById('pf-inc-'+pfIdx) : null;
        return incEl ? (incEl.checked ? '1' : '0') : '1';
      })(),
      // Recuentos de brotación: R1 (día 30–45 tras injertar) y R2 (antes del primer muestreo)
      vrow ? String(vrow.brotR1==null ? '' : vrow.brotR1) : '',
      vrow ? String(vrow.brotR2==null ? '' : vrow.brotR2) : '',
      vrow ? _matVariedadPerdida(vrow.brotR1, vrow.brotR2) : '',
    ];
  });

  const MAT_HEADERS = [
    'Res.','Solicitud','Importador','Especie','Variedad',
    'Tipo Material','Cantidad','Portainjerto','N° Plantas',
    'Cant. Real','Recibida','N° Plantas Establ.','N° Plantas Brotadas','Observaciones',
    'N° Plantas Estadía','N° Plantas Finales','Entregada Final',
    'Brotadas R1','Brotadas R2','Variedad Perdida'
  ];

  // Read existing state BEFORE touching anything
  // Lectura ESTRICTA: un error de red/cuota ya no se interpreta como "hoja vacía".
  const allMat = await fetchSheetRowsStrict(SHEET_MATERIAL);
  const currentHeaders = allMat[0]||[];

  // 1. Fix header row if needed — solo si la hoja está vacía o su encabezado es un
  // prefijo del esperado (migración: se agregan columnas al final). Nunca pisar un
  // encabezado distinto.
  const _hdrIsPrefix = currentHeaders.every((h,i)=>h===MAT_HEADERS[i]);
  if(currentHeaders.length < MAT_HEADERS.length && !_hdrIsPrefix) {
    throw new Error('El encabezado de la hoja Material no coincide con el esperado; no se modificó.');
  }
  if(currentHeaders.length < MAT_HEADERS.length) {
    // La hoja puede tener menos COLUMNAS que encabezados (caso de la columna
    // nueva al final): hay que ampliar la grilla antes de escribir, o el PUT
    // falla con «exceeds grid limits» y el guardado de Material se cae entero.
    try {
      const matMeta = await (await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`)).json();
      const matProp = ((matMeta.sheets||[]).find(s=>s.properties && s.properties.title===SHEET_MATERIAL)||{}).properties;
      const colsActuales = (matProp && matProp.gridProperties && matProp.gridProperties.columnCount) || 0;
      if(matProp && colsActuales && colsActuales < MAT_HEADERS.length) {
        await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
          {method:'POST',
           headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
           body:JSON.stringify({requests:[{appendDimension:{sheetId:matProp.sheetId, dimension:'COLUMNS', length:MAT_HEADERS.length-colsActuales}}]})});
      }
    } catch(e){ console.warn('No se pudo ampliar la grilla de Material:', e); }
    const mhResp = await sheetsFetch(
      `${BASE_URL}/${GS.sheetId}/values/${SHEET_MATERIAL}!A1?valueInputOption=USER_ENTERED`,
      {method:'PUT',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[MAT_HEADERS]})});
    if(!mhResp.ok) throw new Error(`No se pudo actualizar el encabezado de Material (${mhResp.status}).`);
  }

  // 2. APPEND new rows FIRST — data safe before any delete
  const matAppendResp = await sheetsFetch(
    `${BASE_URL}/${GS.sheetId}/values/${SHEET_MATERIAL}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {method:'POST',headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
     body:JSON.stringify({values:matRows})});
  if(!matAppendResp.ok) {
    const mt = await matAppendResp.text().catch(()=> '');
    throw new Error(`Error guardando Material (${matAppendResp.status}): ${mt.substring(0,150)}`);
  }

  // 3. Only delete old rows if append succeeded
  if(allMat.length > 1) {
    const tabId = await getTabIdStrict(SHEET_MATERIAL);
    {
      const toDelete = [];
      allMat.slice(1).forEach((row,i) => {
        const rowRes = String(row[0]||'').trim();
        const rowSol = String(row[1]||'').trim();
        if(res ? rowRes===res.trim() : (!rowRes && rowSol===String(nsol)))
          toDelete.push(i+1);
      });
      if(toDelete.length) {
        const reqs = [...toDelete].sort((a,b)=>b-a).map(idx=>({
          deleteDimension:{range:{sheetId:tabId,dimension:'ROWS',startIndex:idx,endIndex:idx+1}}
        }));
        const matDelResp = await sheetsFetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
          {method:'POST',headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
           body:JSON.stringify({requests:reqs})});
        if(!matDelResp.ok) throw new Error(`Material guardado, pero no se pudo limpiar filas anteriores (${matDelResp.status}); pueden quedar duplicadas.`);
      }
    }
  }
}

// Read Material rows for a given record (by Res. or Solicitud)
async function loadMaterialForRecord(res, sol) {
  if(!GS.sheetId||!GS.apiKey) return [];
  try {
    const rows = await fetchSheetRows(SHEET_MATERIAL);
    if(!rows.length) return [];
    const headers = rows[0];
    const data = rows.slice(1).map(row => {
      const o={}; headers.forEach((h,i)=>o[h]=_ESP_COLS.has(h)?_espNorm(row[i]||''):(row[i]||'')); return o;
    });
    return data.filter(r => {
      const rRes = String(r['Res.']||'').trim();
      const rSol = String(r['Solicitud']||'').trim();
      if(res) return rRes===res;
      return !rRes && rSol===String(sol);
    });
  } catch(e) { return []; }
}

async function fetchSheetRows(sheet) {
  const r=await fetch(`${BASE_URL}/${GS.sheetId}/values/${sheet}?key=${GS.apiKey}`);
  if(!r.ok) return [];
  const d=await r.json(); return d.values||[];
}

// ── OAUTH ──
function gapiLoaded() {}
function onGISLoad() { if(GS.oauthClientId) initTokenClient(); }
// La biblioteca de Google (accounts.google.com/gsi/client) abre su propia ventana y
// comprueba si sigue abierta leyendo window.closed. En este entorno esa lectura está
// bloqueada (aviso «Cross-Origin-Opener-Policy policy would block the window.closed
// call»), así que a los ~4 s da la ventana por cerrada, aborta y descarta el token
// aunque el usuario complete los permisos. Por eso aquí NO se usa esa biblioteca para
// pedir el token: la app abre la ventana, Google responde a oauth2.html —página propia,
// mismo dominio— y el token vuelve por localStorage (que no depende de window.closed
// ni de window.opener). initTokenClient queda solo por compatibilidad con onGISLoad.
function initTokenClient() { tokenClient = null; }

function _oauthRedirectUri() { return location.origin + '/oauth2.html'; }

function conectarGSheets() {
  GS.oauthClientId = GS.oauthClientId || (typeof FIXED_OAUTH_ID !== 'undefined' ? FIXED_OAUTH_ID : '');
  if(!GS.oauthClientId){ setS('Falta el OAuth Client ID de la aplicación.','warn'); return; }
  setS('Abriendo ventana de Google…','');
  _requestNewToken(true)
    .then(function(){ setS('Conectado con Google.','ok'); recargar(); })
    .catch(function(e){ setS(e.message || 'No se pudo autenticar con Google.','warn'); });
}

function _requestNewToken(forceConsent) {
  return new Promise(function(res, rej){
    var cid = GS.oauthClientId || (typeof FIXED_OAUTH_ID !== 'undefined' ? FIXED_OAUTH_ID : '');
    if(!cid){ rej(new Error('Falta el OAuth Client ID de la aplicación.')); return; }
    var state = 'eca' + Date.now() + '_' + Math.random().toString(36).slice(2,8);
    try { localStorage.removeItem('eca_oauth_resp'); } catch(e){}
    var url = 'https://accounts.google.com/o/oauth2/v2/auth'
      + '?client_id=' + encodeURIComponent(cid)
      + '&redirect_uri=' + encodeURIComponent(_oauthRedirectUri())
      + '&response_type=token'
      + '&scope=' + encodeURIComponent(CURRENT_OAUTH_SCOPE)
      + '&include_granted_scopes=true'
      + '&state=' + encodeURIComponent(state)
      + (forceConsent ? '&prompt=consent' : '');
    var win = window.open(url, 'eca_oauth', 'width=520,height=660,menubar=no,toolbar=no,location=yes');
    if(!win){ rej(new Error('El navegador bloqueó la ventana de Google. Permita las ventanas emergentes de este sitio y presione Guardar de nuevo.')); return; }
    var fin = false, poll = null, lim = null;
    function limpiar(){ fin = true; if(poll) clearInterval(poll); if(lim) clearTimeout(lim); window.removeEventListener('message', onMsg); }
    function aplicar(r){
      if(fin || !r) return;
      if(r.state && r.state !== state) return;   // respuesta de un intento anterior
      limpiar();
      try { localStorage.removeItem('eca_oauth_resp'); } catch(e){}
      try { win.close(); } catch(e){}
      if(r.token){
        accessToken = r.token;
        window._tokenObtainedAt = Date.now();
        window._tokenScope = CURRENT_OAUTH_SCOPE;
        try { localStorage.setItem('eca_oauth_scope', CURRENT_OAUTH_SCOPE); } catch(e){}
        setGSDot('ok','Autenticado');
        res();
      } else {
        rej(new Error('No se completó la autenticación con Google' + (r.error ? ' (' + r.error + ')' : '') + '. Presione Guardar de nuevo.'));
      }
    }
    function onMsg(ev){
      if(ev.origin !== location.origin) return;
      if(ev.data && ev.data.eca_oauth) aplicar(ev.data.eca_oauth);
    }
    window.addEventListener('message', onMsg);
    poll = setInterval(function(){
      var raw = null;
      try { raw = localStorage.getItem('eca_oauth_resp'); } catch(e){}
      if(raw){ try { aplicar(JSON.parse(raw)); } catch(e){} }
    }, 300);
    lim = setTimeout(function(){
      if(fin) return;
      limpiar();
      try { win.close(); } catch(e){}
      rej(new Error('No se completó la autenticación con Google. Elija su cuenta en la ventana, acepte los permisos y presione Guardar de nuevo.'));
    }, 90000);
  });
}

const CURRENT_OAUTH_SCOPE = 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/userinfo.email';

async function ensureToken() {
  if(window._currentPerms && window._currentPerms.solo_consulta) return Promise.resolve(); // modo consulta: sin token Google
  // Google access tokens expire ~1hr. Refresh proactively if older than 50min,
  // or if we've never validated it, to avoid 401 errors mid-save.
  // Also force a fresh token if the required scope changed since the token was issued
  // (e.g. Drive permission added after the user already had a Sheets-only token).
  const TOKEN_MAX_AGE_MS = 50*60*1000;
  const tokenAge = window._tokenObtainedAt ? (Date.now()-window._tokenObtainedAt) : Infinity;
  let _scOk = ''; try { _scOk = localStorage.getItem('eca_oauth_scope') || ''; } catch(e){}
  const scopeChanged = (window._tokenScope || _scOk) !== CURRENT_OAUTH_SCOPE;
  if(accessToken && tokenAge < TOKEN_MAX_AGE_MS && !scopeChanged) return Promise.resolve();
  // Solo pedir confirmacion visible si el scope cambio o nunca se ha autenticado en esta sesion;
  // si solo vencio el token por tiempo (mismo scope ya autorizado antes), renovar sin pantalla.
  const needsConsentScreen = scopeChanged;
  return _requestNewToken(needsConsentScreen);
}

// ── ETAPA I: N° SOL LOCK ──
// _solUnlocked declared above
function toggleSolLock() {
  _solUnlocked=!_solUnlocked;
  const inp=$('f1-nsol'), btn=$('nsol-lock'), warn=$('nsol-warn');
  if(!inp) return;
  if(_solUnlocked){
    inp.removeAttribute('readonly'); inp.style.background='var(--warn-bg)';
    inp.style.borderColor='var(--warn-bd)'; inp.style.color='var(--warn)';
    inp.focus(); inp.select(); if(btn) btn.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-unlock"/></svg>'; if(warn) warn.style.display='block';
  } else {
    inp.setAttribute('readonly',''); inp.style.background=''; inp.style.borderColor=''; inp.style.color='';
    if(btn) btn.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-lock"/></svg>'; if(warn) warn.style.display='none';
  }
}

// ── MODAL ──
function showModal(t,b,fn,lbl,cls) {
  $('m-t').textContent=t; $('m-b').textContent=b;
  const btn=$('m-ok'); btn.style.display=''; btn.textContent=lbl||'OK'; btn.className='btn '+(cls||'btn-nv');
  btn.onclick=fn; $('modal').classList.add('open');
}
function closeModal(){ $('modal').classList.remove('open','wide'); try { _modalFlotante(false); } catch(e){} }
// Convierte el modal general en ventana flotante (mover y agrandar). Se desactiva al cerrar.
function _modalFlotante(on){
  const ov = $('modal'); if(!ov) return;
  const box = ov.querySelector('.modal'), tit = $('m-t');
  const x = box && box.querySelector('.modal-flot-x');
  if(!on){ ov.classList.remove('flot'); if(box){ box.style.transform=''; box.style.width=''; box.style.height=''; } if(x) x.remove(); if(tit) tit.onmousedown = null; return; }
  ov.classList.add('flot');
  if(box && !x){ const b = document.createElement('button'); b.type='button'; b.className='modal-flot-x'; b.setAttribute('aria-label','Cerrar'); b.textContent='×'; b.onclick=closeModal; box.appendChild(b); }
  let dx = 0, dy = 0;
  if(tit) tit.onmousedown = function(ev){
    if(ev.button !== 0) return; ev.preventDefault();
    const m = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(box.style.transform||''); dx = m ? +m[1] : 0; dy = m ? +m[2] : 0;
    const sx = ev.clientX, sy = ev.clientY;
    const mv = e => { box.style.transform = 'translate(' + (dx + e.clientX - sx) + 'px,' + (dy + e.clientY - sy) + 'px)'; };
    const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); };
    document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
  };
}

