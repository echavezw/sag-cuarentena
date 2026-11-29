// ══════════════════════════════════════════════════════════════════
//  SISTEMA DE ALERTAS — buildAlerts()
// ══════════════════════════════════════════════════════════════════
let _alerts = [];          // [{severity, reg, imp, cub, esp, analysis, action, tag, days, key}]
let _alertYearFilter = 2023; // only show records from this year onwards
const AN_TYPE_LABEL = { V:'Virológico', H:'Micológico', B:'Bacteriológico', F:'Fitoplasma', E:'Entomológico', N:'Nematológico' };


function regLabel(row) {
  const res = String(row['Res.'] || '').trim();
  const sol = String(row['Solicitud'] || '').trim();
  const yr  = String(row['Año de Ingreso'] || row['Año'] || '').trim();
  if (res) return yr ? `Res. ${res} / ${yr}` : `Res. ${res}`;
  return `|sol:${sol}`;
}

function isActive(row) {
  // Cuarentenas de Filtro se manejan aparte — no generan alertas en el sistema.
  const tipoCuarNorm = String(row['Tipo Cuarentena']||'').trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if (tipoCuarNorm === 'filtro') return false;

  // Estados de cierre negativo — el material ya no se sigue: no debe generar alertas
  if (_statusIndicaCierre(row['Status'])) return false;

  // Entregada holds a date string when delivered
  // Active = not yet delivered OR delivered within last 15 days (grace period)
  const entStr = String(row['Entregada'] || '').trim();
  if (entStr) {
    const entDate = toSafeDate(entStr);
    if (entDate) {
      const daysSince = -daysDiff(entStr); // positive = days ago
      if (daysSince > 5) return false;     // delivered >5 days ago → not active (cubiculo queda disponible)
    } else if (entStr.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'') === 'si') {
      // Legacy "SI" text — treat as inactive (no date to check grace period)
      return false;
    }
  }
  // Liberada / Terminada — 'NO' es el valor normal de "todavía no", no cuenta
  // como cierre; cualquier otro valor no vacío (fecha, 'SI', '1') sí lo es.
  const _campoIndicaCierre = v => {
    const s = String(v||'').trim();
    if (!s) return false;
    return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'') !== 'no';
  };
  if (_campoIndicaCierre(row['Liberada'])) return false;
  if (_campoIndicaCierre(row['Terminada'])) return false;

  // Year filter — derive from Fecha de Ingreso (most reliable)
  if (_alertYearFilter) {
    // Try explicit year columns first, then parse from date
    let ingYear = 0;
    const yrCols = ['Año de Ingreso','Año de ingreso','Ano de Ingreso','Año'];
    for (const col of yrCols) {
      const v = parseInt(String(row[col]||''));
      if (v > 2000) { ingYear = v; break; }
    }
    if (!ingYear) {
      // Extract from Fecha de Ingreso using toSafeDate
      const fechaIng = String(row['Fecha de Ingreso'] || row['Fecha Ing. Asignada'] || '');
      const d = toSafeDate(fechaIng);
      if (d) ingYear = d.getFullYear();
    }
    if (ingYear && ingYear < _alertYearFilter) return false;
  }
  return true;
}

function getAnalysisLabel(row) {
  const tipo = String(row['Análisis'] || row['Analisis'] || '').toUpperCase().trim();
  return AN_TYPE_LABEL[tipo] || tipo || '—';
}

// ── Bitácora de Cambios de Condiciones Ambientales — pestaña dedicada,
// registra CADA solicitud de cambio enviada (no solo la última, a diferencia
// de la columna 'Cond Ambiental Solicitada' que se sobrescribe). Cada fila
// guarda la fecha de ENVÍO de la solicitud (automática) y permite editar
// después la fecha REAL en que se confirmó el cambio (cuando llega el correo
// de confirmación del encargado) — son dos datos distintos a propósito.
// ══════════════════════════════════════════════════════════════════════════
const SHEET_CAMBIOS_COND = 'CambiosCondicionAmbiental';
const CAMBIOS_COND_HEADERS = ['ID','Solicitud','Res.','Cubículo','Condición Anterior','Condición Nueva','Fecha Envío','Enviado A','Fecha Real Cambio','Confirmado Por','Fecha Hora Registro','Usuario'];
let _cambiosCondTabAsegurada = false;

async function _asegurarTabCambiosCond() {
  if (_cambiosCondTabAsegurada) return;
  try {
    const meta = await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
    const metaJson = await meta.json();
    const existe = (metaJson.sheets||[]).some(s=>s.properties?.title===SHEET_CAMBIOS_COND);
    if (!existe) {
      await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
        {method:'POST',
         headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
         body:JSON.stringify({requests:[{addSheet:{properties:{title:SHEET_CAMBIOS_COND}}}]})});
      await fetch(
        `${BASE_URL}/${GS.sheetId}/values/${SHEET_CAMBIOS_COND}!A1?valueInputOption=USER_ENTERED`,
        {method:'PUT',
         headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
         body:JSON.stringify({values:[CAMBIOS_COND_HEADERS]})});
    }
    _cambiosCondTabAsegurada = true;
  } catch(e) { console.error('No se pudo asegurar la pestaña CambiosCondicionAmbiental:', e); }
}

// Se llama tras un envío exitoso de solicitud de cambio (uno o varios items):
// agrega una fila por cuarentena, con Fecha Real Cambio vacía (se completa
// después manualmente).
async function _registrarBitacoraCambiosCond(items, correoTo) {
  try {
    await ensureToken();
    await _asegurarTabCambiosCond();
    const hoy = (typeof _nowStrSAG === 'function' ? _nowStrSAG() : new Date().toLocaleDateString('es-CL'));
    const usuario = (_currentUserEmail || (typeof _obtenerUsuarioActual==='function' ? await _obtenerUsuarioActual() : '')) || '';
    const filas = items.map(it => {
      const disp = it.resolucion ? ('Res. ' + it.resolucion + (it.anioRes?('/'+it.anioRes):'')) : ('Sol. ' + it.solicitud);
      const id = 'cc_' + Date.now() + '_' + Math.random().toString(36).slice(2,7);
      return [id, it.solicitud||'', it.resolucion||'', it.cubiculo||'', it.condicionActual||'', it.condicionRequerida||'',
        hoy, correoTo||'', '', '', hoy, usuario];
    });
    await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_CAMBIOS_COND}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:filas})});
  } catch(e) { console.error('No se pudo registrar en CambiosCondicionAmbiental:', e); }
}

let _cambiosCondActuales = []; // [{rowIndex1based, ...datos}] del Solicitud cargado

function _toggleBitacoraCondiciones() {
  const body = $('cond-bitacora-body');
  const icon = $('cond-bit-toggle-icon');
  if (!body) return;
  const abrir = body.style.display === 'none';
  body.style.display = abrir ? '' : 'none';
  if (icon) icon.style.transform = abrir ? 'rotate(90deg)' : 'rotate(0deg)';
}

// Carga y muestra las filas de CambiosCondicionAmbiental para la Solicitud
// dada (registro cargado en el formulario).
async function cargarBitacoraCondiciones(nSolicitud) {
  const tbody = $('cond-bitacora-tbody');
  const countEl = $('cond-bit-count');
  if (!tbody) return;
  const sol = String(nSolicitud||'').trim();
  if (!sol) { tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:10px;color:var(--g400)">Sin registro cargado.</td></tr>'; if(countEl) countEl.textContent=''; return; }
  try {
    await ensureToken();
    await _asegurarTabCambiosCond();
    const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_CAMBIOS_COND}?key=${GS.apiKey}`,
      {headers:{Authorization:`Bearer ${accessToken}`}});
    const d = await r.json();
    if (!r.ok) throw new Error(d.error?.message || ('HTTP '+r.status));
    const vals = d.values||[];
    if (vals.length < 2) { tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:10px;color:var(--g400)">Sin registros.</td></tr>'; if(countEl) countEl.textContent=''; return; }
    const hdr = vals[0];
    const iSol = hdr.indexOf('Solicitud');
    _cambiosCondActuales = [];
    vals.slice(1).forEach((row, idx) => {
      if (String(row[iSol]||'').trim() !== sol) return;
      const o = {}; hdr.forEach((h,i)=>o[h]=row[i]||'');
      o._rowIndex1 = idx + 2; // fila real en el Sheet (1-based, +1 por encabezado)
      _cambiosCondActuales.push(o);
    });
    if (countEl) countEl.textContent = _cambiosCondActuales.length ? `(${_cambiosCondActuales.length})` : '';
    if (!_cambiosCondActuales.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:10px;color:var(--g400)">Sin registros para esta solicitud.</td></tr>';
      return;
    }
    tbody.innerHTML = _cambiosCondActuales.map((o,i) => `<tr>
      <td style="white-space:nowrap">${o['Fecha Envío']||''}</td>
      <td>${o['Condición Anterior']||'—'} → <b>${o['Condición Nueva']||''}</b></td>
      <td style="font-size:12px">${o['Enviado A']||''}</td>
      <td><input type="date" id="cond-bit-freal-${i}" value="${escA(_isoFromFechaHora(o['Fecha Real Cambio']))}" style="font-size:12px;padding:2px 4px"></td>
      <td><input type="text" id="cond-bit-conf-${i}" value="${escA(o['Confirmado Por']||'')}" placeholder="nombre" style="font-size:12px;padding:2px 4px;width:90px"></td>
      <td style="white-space:nowrap">
        <button class="btn btn-gh btn-sm" onclick="subirDocCondicion(${i})" title="Extraer fecha y confirmante desde un correo/documento (PDF, imagen o Word) — ej. correo de eduardo.ferrada@sag.gob.cl"><svg class="ic" aria-hidden="true"><use href="#i-file-in"/></svg></button>
        <button class="btn btn-gh btn-sm" onclick="_guardarFechaRealCondicion(${i})" title="Guardar"><svg class="ic" aria-hidden="true"><use href="#i-save"/></svg></button>
      </td>
    </tr>`).join('');
  } catch(e) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:10px;color:var(--g400)">Error: ${e.message}</td></tr>`;
  }
}

// Convierte 'DD-MM-YYYY' o 'DD-MM-YYYY HH:MM' (formato del sistema) a
// 'YYYY-MM-DD' para precargar un <input type="date">.
function _isoFromFechaHora(s) {
  const str = String(s||'').trim();
  const m = str.match(/^(\d{2})-(\d{2})-(\d{4})/);
  if (!m) return '';
  return `${m[3]}-${m[2]}-${m[1]}`;
}

async function _guardarFechaRealCondicion(i) {
  const o = _cambiosCondActuales[i];
  if (!o) return;
  const fechaInput = $('cond-bit-freal-' + i);
  const confInput = $('cond-bit-conf-' + i);
  const fechaISO = fechaInput ? fechaInput.value : '';
  const confirmadoPor = confInput ? confInput.value.trim() : '';
  const fechaDisplay = fechaISO ? fmtDisplay(fechaISO) : '';
  try {
    await ensureToken();
    const hdr = CAMBIOS_COND_HEADERS;
    const colFecha = hdr.indexOf('Fecha Real Cambio') + 1;
    const colConf  = hdr.indexOf('Confirmado Por') + 1;
    const colLetterFecha = String.fromCharCode(64 + colFecha);
    const colLetterConf  = String.fromCharCode(64 + colConf);
    await fetch(`${BASE_URL}/${GS.sheetId}/values:batchUpdate`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({valueInputOption:'USER_ENTERED', data:[
         {range:`${SHEET_CAMBIOS_COND}!${colLetterFecha}${o._rowIndex1}`, values:[[fechaDisplay]]},
         {range:`${SHEET_CAMBIOS_COND}!${colLetterConf}${o._rowIndex1}`, values:[[confirmadoPor]]}
       ]})});
    setS('Fecha real del cambio guardada.', 'ok');
  } catch(e) {
    setS('No se pudo guardar: ' + e.message, 'err');
  }
}

// Extracción automática de la confirmación de cambio de condición ambiental
// (típicamente un correo de eduardo.ferrada@sag.gob.cl avisando que el cambio
// ya se hizo). Solo llena los dos campos de esa fila de la bitácora — NO
// guarda solo, Eduardo revisa y presiona 💾 como siempre. Reutiliza la misma
// Anthropic API Key configurada para el resto de las extracciones.
const PROMPT_CCAA_CONFIRMACION=`Extrae datos de este correo o documento de confirmación de cambio de condición ambiental en una cuarentena vegetal SAG (normalmente un correo confirmando que el cambio de condición ya se realizó físicamente). Responde SOLO JSON valido, sin texto adicional, sin markdown backticks:
{"fecha_real_cambio":"YYYY-MM-DD","confirmado_por":"nombre de quien confirma el cambio"}`;

async function subirDocCondicion(i) {
  const inp=document.createElement('input'); inp.type='file';
  inp.accept='.pdf,.docx,.doc,.txt,.eml,.jpg,.jpeg,.png,.webp';
  inp.onchange=()=>{ if(inp.files[0]) procesarDocumentoCondicion(i,inp); };
  inp.click();
}

async function procesarDocumentoCondicion(i, input) {
  const file=input.files[0]; if(!file) return;
  const apiKey=GS.anthropicKey||localStorage.getItem('anthropic_key')||'';
  if(!apiKey){ setS('Configure la Anthropic API Key en Configuracion.','warn'); goStage('config'); return; }
  setS(`Leyendo ${file.name}...`,'');
  try {
    const b64=await fileToB64(file); const ext=file.name.split('.').pop().toLowerCase();
    let messages;
    if(['jpg','jpeg','png','webp'].includes(ext)){
      const mm={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
      messages=[{role:'user',content:[{type:'image',source:{type:'base64',media_type:mm[ext],data:b64}},{type:'text',text:PROMPT_CCAA_CONFIRMACION}]}];
    } else if(ext==='pdf'){
      messages=[{role:'user',content:[{type:'document',source:{type:'base64',media_type:'application/pdf',data:b64}},{type:'text',text:PROMPT_CCAA_CONFIRMACION}]}];
    } else {
      let txt='';
      if(ext==='docx'&&typeof mammoth!=='undefined'){ const arr=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)); txt=(await mammoth.extractRawText({arrayBuffer:arr.buffer})).value.substring(0,15000); }
      else { try{ txt=decodeURIComponent(escape(atob(b64))).substring(0,15000); }catch(e){ txt=atob(b64).substring(0,15000); } }
      messages=[{role:'user',content:`${PROMPT_CCAA_CONFIRMACION}\n\nCONTENIDO:\n${txt}`}];
    }
    setS('Claude analizando documento...','');
    const resp=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-haiku-4-5-20251001',max_tokens:1000,messages})});
    if(!resp.ok) throw new Error(`API error ${resp.status}`);
    const data=await resp.json();
    const txt2=data.content?.filter(b=>b.type==='text').map(b=>b.text).join('');
    let extracted; try{ extracted=JSON.parse(txt2.replace(/[\s\S]*?(\{[\s\S]*\})[\s\S]*/,'$1')); }catch(e){ throw new Error('No se pudo parsear la respuesta'); }
    const fechaInput = $('cond-bit-freal-' + i);
    const confInput  = $('cond-bit-conf-' + i);
    if(extracted.fecha_real_cambio && fechaInput) fechaInput.value = fmtD(extracted.fecha_real_cambio);
    if(extracted.confirmado_por && confInput) confInput.value = extracted.confirmado_por;
    setS('Datos extraídos — revisa y presiona Guardar.','ok');
  } catch(e){ setS('Error: '+e.message,'err'); }
}

// ── Bitácora de Manejo — pestaña Bitacora en el Sheet, append-only ──────────
// Cada actividad (riego, pesticida, injertación, muestreo, observación,
// traslado) queda como fila nueva; nunca se edita una fila existente. Se
// indexa por Solicitud y, si ya existe, también por Res. — el mismo criterio
// dual que usa buildRecordIndex()/getRowsForKey() para el resto del sistema.
// Auditoría: cada fila guarda Usuario (cuenta OAuth que registró la actividad)
// y Fecha Hora Registro (timestamp real de guardado), visibles en la UI —
// distintos de Responsable (quien ejecutó la actividad en terreno) y de
// Fecha/Hora (cuándo ocurrió la actividad, editable por el usuario).
const SHEET_BITACORA = 'Bitacora';
const BITACORA_HEADERS = ['ID','Solicitud','Res.','Importador','Cubículo','Fecha','Hora','Tipo','Descripción','Responsable','Duración (min)','Etiquetas','Fecha Hora Registro','Usuario'];
// Columnas de Presencia/Pesticida (06-11-2026). Van SIEMPRE al final de la hoja: los
// demás escritores (panel, anotaciones automáticas, Terreno.gs) escriben las 14 de
// arriba por posición o por nombre y no se corren. Las crea _asegurarColumnasBitacora.
const BITACORA_COLS_PRESENCIA = ['Especie afectada','Plaga','Variedades afectadas','Plantas afectadas','Severidad',
  'Producto','Dosis','Grupo modo de acción'];
let _bitacoraTabAsegurada = false;
let _bitacoraRows = [];          // filas del alcance vigente (lo que se dibuja)
let _bitacoraAll = [];           // TODAS las filas de la pestaña Bitacora
let _bitacoraFiltroTipo = '';
// 'registro' = solo la cuarentena activa · 'todas' = resumen de todas
let _bitacoraAlcance = 'registro';
let _bitacoraCargada = false;

async function _asegurarTabBitacora() {
  if (_bitacoraTabAsegurada) return;
  try {
    const meta = await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
    const metaJson = await meta.json();
    const existe = (metaJson.sheets||[]).some(s=>s.properties?.title===SHEET_BITACORA);
    if (!existe) {
      await ensureToken();
      await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
        {method:'POST',
         headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
         body:JSON.stringify({requests:[{addSheet:{properties:{title:SHEET_BITACORA}}}]})});
      await fetch(
        `${BASE_URL}/${GS.sheetId}/values/${SHEET_BITACORA}!A1?valueInputOption=USER_ENTERED`,
        {method:'PUT',
         headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
         body:JSON.stringify({values:[BITACORA_HEADERS]})});
    }
    _bitacoraTabAsegurada = true;
  } catch(e) { console.error('No se pudo asegurar la pestaña Bitacora:', e); }
}

// Agrega al final de la fila 1 las columnas de BITACORA_COLS_PRESENCIA que falten
// (amplía la grilla si hace falta). Devuelve los encabezados vigentes de la hoja.
async function _asegurarColumnasBitacora() {
  await _asegurarTabBitacora();
  await ensureToken();
  const H = {Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'};
  const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_BITACORA}!1:1`, {headers:H});
  if (!r.ok) throw new Error('No se pudo leer el encabezado de Bitacora ('+r.status+')');
  const hdr = ((await r.json()).values||[[]])[0] || [];
  while (hdr.length && !String(hdr[hdr.length-1]).trim()) hdr.pop();
  const faltan = BITACORA_COLS_PRESENCIA.filter(h=>hdr.indexOf(h) < 0);
  if (!faltan.length) return hdr;
  const meta = await (await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties`, {headers:H})).json();
  const prop = ((meta.sheets||[]).find(s=>s.properties && s.properties.title===SHEET_BITACORA)||{}).properties;
  if (!prop) throw new Error('No existe la pestaña Bitacora');
  const necesarias = hdr.length + faltan.length, actuales = (prop.gridProperties||{}).columnCount || 0;
  if (actuales < necesarias) {
    const ra = await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`, {method:'POST', headers:H,
      body:JSON.stringify({requests:[{appendDimension:{sheetId:prop.sheetId, dimension:'COLUMNS', length:necesarias-actuales}}]})});
    if (!ra.ok) throw new Error('No se pudieron agregar columnas a Bitacora ('+ra.status+')');
  }
  const col = n => { let s=''; n++; while(n>0){ const m=(n-1)%26; s=String.fromCharCode(65+m)+s; n=Math.floor((n-1)/26); } return s; };
  const rw = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_BITACORA}!${col(hdr.length)}1?valueInputOption=RAW`,
    {method:'PUT', headers:H, body:JSON.stringify({values:[faltan]})});
  if (!rw.ok) throw new Error('No se pudieron escribir los encabezados nuevos ('+rw.status+')');
  return hdr.concat(faltan);
}

// Agrega una fila a Bitacora ubicando cada valor por nombre de encabezado.
async function _agregarFilaBitacoraPorNombre(obj) {
  const hdr = await _asegurarColumnasBitacora();
  const fila = hdr.map(h=>obj[h] === undefined || obj[h] === null ? '' : obj[h]);
  const r = await fetch(
    `${BASE_URL}/${GS.sheetId}/values/${SHEET_BITACORA}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {method:'POST', headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'}, body:JSON.stringify({values:[fila]})});
  if (!r.ok) throw new Error('No se pudo guardar en Bitacora ('+r.status+')');
}

// Datos del registro activo (mismo _activeRes que usa el resto del sistema —
// Etapas I-VII, Alertas).
function _bitacoraRegistroActivo() {
  if (!_activeRes) return null;
  const {res, sol} = parseRecordKey(_activeRes);
  const rows = getRowsForKey(_activeRes);
  if (!rows.length) return null;
  return {
    res: res || '',
    sol: rows[0]['Solicitud'] || sol || '',
    importador: rows[0]['Importador'] || '',
    cubiculo: rows[0]['Cubículo'] || '',
    especie: rows[0]['Especie'] || ''
  };
}

// fetchRawSheet corta en A1:Z500; la Bitácora crece sin tope, así que se lee
// con rango propio para que el resumen no quede truncado.
async function _fetchBitacoraRaw() {
  try {
    const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_BITACORA}!A1:AZ20000?key=${GS.apiKey}`);
    if (!r.ok) return null;
    const j = await r.json();
    return j.values || null;
  } catch(e) { return null; }
}

async function cargarBitacora(force) {
  if (force) _bitacoraCargada = false;
  try {
    if (!_bitacoraCargada) {
      await _asegurarTabBitacora();
      const rows = await _fetchBitacoraRaw();
      if (rows && rows.length >= 2) {
        const hdr = rows[0];
        _bitacoraAll = rows.slice(1).map(r=>{
          const o={}; hdr.forEach((h,i)=>o[h]=r[i]||''); return o;
        }).filter(o=>(o['Descripción']||o['Tipo']||'').toString().trim());
      } else {
        _bitacoraAll = [];
      }
      _bitacoraCargada = true;
    }
  } catch(e) {
    console.error('No se pudo cargar Bitacora:', e);
    _bitacoraAll = [];
  }
  // Sin cuarentena activa el alcance cae a 'todas': la pestaña igual sirve.
  if (_bitacoraAlcance === 'registro' && !_bitacoraRegistroActivo()) _bitacoraAlcance = 'todas';
  _bitSyncChipsAlcance();
  renderBitacoraVista();
}

// Marca el chip de alcance vigente (al entrar o tras cargar un registro).
function _bitSyncChipsAlcance() {
  document.querySelectorAll('#bit-alcance .bit-chip').forEach(c=>{
    c.classList.toggle('sel', c.dataset.alcance === _bitacoraAlcance);
  });
}

function bitSetAlcance(el) {
  const v = el.dataset.alcance || 'todas';
  if (v === 'registro' && !_bitacoraRegistroActivo()) {
    setS('Cargue una cuarentena (Panel/Búsqueda o la barra superior) para ver solo la suya.', 'warn');
    return;
  }
  _bitacoraAlcance = v;
  _bitSyncChipsAlcance();
  renderBitacoraVista();
}

function bitLimpiarFiltros() {
  $('bit-f-desde').value = ''; $('bit-f-hasta').value = '';
  $('bit-f-texto').value = ''; $('bit-f-origen').value = '';
  _bitacoraFiltroTipo = '';
  renderBitacoraVista();
}

// Aplica alcance + filtros y redibuja chips, tarjetas y línea de tiempo.
function renderBitacoraVista() {
  const reg = _bitacoraRegistroActivo();
  const subt = $('bit-subt');
  if (subt) {
    subt.textContent = (_bitacoraAlcance === 'registro' && reg)
      ? `${reg.res ? 'Res. '+reg.res : 'Sol. '+reg.sol} — ${reg.importador}${reg.cubiculo?' · Cubículo '+reg.cubiculo:''}`
      : 'Todas las cuarentenas con actividad registrada';
  }

  let base = _bitacoraAll.slice();
  if (_bitacoraAlcance === 'registro') {
    if (!reg) { base = []; }
    else base = base.filter(o=>{
      if (reg.res) return String(o['Res.']||'').trim() === String(reg.res).trim();
      return !String(o['Res.']||'').trim() && String(o['Solicitud']||'').trim() === String(reg.sol).trim();
    });
    // Expediente buscado: se suman los muestreos de la Etapa IV (solo lectura).
    const _fk = _bitFiltroRegistro();
    if (_fk) {
      // Si ese día ya hay un «Muestreo» anotado a mano, se le agregan los datos
      // de la Etapa IV (folio, correlativos) en vez de mostrar dos entradas.
      base = base.map(o=>Object.assign({}, o));
      _bitFilasMuestreo(_fk).forEach(m=>{
        const f = fmtD(m['Fecha']||'');
        const t = base.find(o=>!o._ms && String(o['Tipo']||'').trim()==='Muestreo' && fmtD(o['Fecha']||'')===f);
        if (t) t._msDet = (t._msDet ? t._msDet + ' | ' : '') + m['Descripción'];
        else base.push(m);
      });
    }
  }
  _bitRenderExpediente();

  const desde = ($('bit-f-desde')||{}).value || '';
  const hasta = ($('bit-f-hasta')||{}).value || '';
  const texto = (($('bit-f-texto')||{}).value || '').trim().toLowerCase();
  const origen = ($('bit-f-origen')||{}).value || '';

  _bitacoraRows = base.filter(r=>{
    const f = fmtD(r['Fecha']||'');
    if (desde && (!f || f < desde)) return false;
    if (hasta && (!f || f > hasta)) return false;
    if (origen) {
      const esVoz = /voz/i.test(String(r['Etiquetas']||'') + ' ' + String(r['Usuario']||''));
      if (origen === 'voz' && !esVoz) return false;
      if (origen === 'panel' && esVoz) return false;
    }
    if (texto) {
      const blob = ['Res.','Solicitud','Importador','Cubículo','Tipo','Descripción','Responsable','Etiquetas','Usuario']
        .map(k=>String(r[k]||'')).join(' ').toLowerCase();
      if (blob.indexOf(texto) < 0) return false;
    }
    return true;
  });

  renderBitacoraChips(base);
  renderBitacoraStats();
  renderBitacoraTimeline();
  const cont = $('bit-conteo');
  if (cont) cont.textContent = _bitacoraRows.length
    ? `${_bitacoraRows.length} actividad${_bitacoraRows.length===1?'':'es'} en pantalla · ${_bitacoraAll.length} en total`
    : '';
}

// Los chips de tipo salen de los datos: la bitácora por voz puede traer tipos
// que no están en la lista fija del formulario (Fumigación, Desbrote, etc.).
function renderBitacoraChips(base) {
  const el = $('bit-filtros');
  if (!el) return;
  const conteo = {};
  base.forEach(r=>{ const t=String(r['Tipo']||'').trim()||'Sin tipo'; conteo[t]=(conteo[t]||0)+1; });
  const tipos = Object.keys(conteo).sort((a,b)=>conteo[b]-conteo[a]||a.localeCompare(b));
  if (_bitacoraFiltroTipo && tipos.indexOf(_bitacoraFiltroTipo) < 0) _bitacoraFiltroTipo = '';
  const esc = v => String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  let html = `<span class="bit-chip${_bitacoraFiltroTipo?'':' sel'}" data-tipo="" onclick="filtrarBitacora(this)">Todos (${base.length})</span>`;
  tipos.forEach(t=>{
    html += `<span class="bit-chip${_bitacoraFiltroTipo===t?' sel':''}" data-tipo="${esc(t)}" onclick="filtrarBitacora(this)">${esc(t)} (${conteo[t]})</span>`;
  });
  el.innerHTML = html;
}

// Clave de agrupación por cuarentena: Res. si existe, si no la Solicitud.
function _bitKeyCuarentena(r) {
  const res = String(r['Res.']||'').trim();
  return res ? ('R|'+res) : ('S|'+String(r['Solicitud']||'').trim());
}
function _bitRotuloCuarentena(r) {
  const res = String(r['Res.']||'').trim();
  const sol = String(r['Solicitud']||'').trim();
  return res ? ('Res. '+res) : (sol ? ('Sol. '+sol) : 'Sin folio');
}

