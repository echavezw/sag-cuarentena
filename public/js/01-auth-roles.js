// ══════════════════════════════════════════════════════════════════
//  SISTEMA DE AUTENTICACIÓN Y ROLES
// ══════════════════════════════════════════════════════════════════
const SHEET_USUARIOS = 'Usuarios';
const SHEET_ROLES = 'Roles';

// Permisos por defecto si la hoja Roles aún no existe o el rol no se encuentra
const DEFAULT_PERMS = {
  admin: {
    ver_panel:true, ver_busqueda:true, ver_alertas:true,
    editar_e1:true, editar_e2:true, editar_e3:true, editar_e4:true,
    editar_e5:true, editar_e6:true, editar_e7:true,
    ver_config:true, eliminar_reg:true, gestionar_usuarios:true, solo_consulta:false
  },
  usuario_basico: {
    ver_panel:true, ver_busqueda:true, ver_alertas:true,
    editar_e1:true, editar_e2:true, editar_e3:true, editar_e4:true,
    editar_e5:true, editar_e6:true, editar_e7:true,
    ver_config:false, eliminar_reg:false, gestionar_usuarios:false, solo_consulta:false
  },
  consulta: {
    ver_panel:true, ver_busqueda:true, ver_alertas:true,
    editar_e1:true, editar_e2:true, editar_e3:true, editar_e4:true,
    editar_e5:true, editar_e6:true, editar_e7:true,
    ver_config:false, eliminar_reg:false, gestionar_usuarios:false, solo_consulta:true
  }
};

// ── DIAGNÓSTICO DE CUBÍCULO ──
function diagnosticarCubiculo() {
  const cubTarget = (document.getElementById('diag-cub')?.value||'').trim();
  const resultEl = document.getElementById('diag-cub-result');
  if(!cubTarget) { resultEl.textContent = 'Ingrese un número de cubículo.'; return; }
  if(!gsData || !gsData.length) { resultEl.textContent = 'Sin datos cargados (gsData vacío).'; return; }

  const lines = [];
  lines.push(`gsData total filas: ${gsData.length}`);

  // Step 1: raw rows matching this cubiculo, regardless of isActive
  const rawMatches = gsData.filter(r => String(r['Cubículo']||r['Cubiculo']||'').trim() === cubTarget);
  lines.push(`\nFilas CRUDAS con Cubículo='${cubTarget}' (sin filtro isActive): ${rawMatches.length}`);
  const byKeyRaw = {};
  rawMatches.forEach(r => {
    const k = regLabel(r);
    if(!byKeyRaw[k]) byKeyRaw[k] = [];
    byKeyRaw[k].push(r);
  });
  Object.entries(byKeyRaw).forEach(([k, rows]) => {
    lines.push(`  - ${k}: ${rows.length} fila(s)`);
    rows.forEach((r,i) => {
      lines.push(`      [${i}] Entregada="${r['Entregada']||''}" | Terminada="${r['Terminada']||''}" | Liberada="${r['Liberada']||''}" | Status="${r['Status']||''}"`);
    });
  });

  // Step 2: which of these pass isActive
  lines.push(`\nDe estos, ¿cuáles pasan isActive(row)?`);
  Object.entries(byKeyRaw).forEach(([k, rows]) => {
    const activeRows = rows.filter(r => isActive(r));
    lines.push(`  - ${k}: ${activeRows.length}/${rows.length} filas activas`);
  });

  // Step 3: simulate cubMap construction exactly as renderInvernaderoGrid does
  const cubMapSim = {};
  gsData.forEach(row => {
    if (!isActive(row)) return;
    const cub  = String(row['Cubículo'] || row['Cubiculo'] || '').trim();
    if (cub !== cubTarget) return;
    const key = regLabel(row);
    const rowEntregada = String(row['Entregada'] || '').trim();
    if (!cubMapSim[key]) {
      cubMapSim[key] = { entregada: rowEntregada, rowCount: 1, firstRowEntregada: rowEntregada };
    } else {
      cubMapSim[key].rowCount++;
      if (!cubMapSim[key].entregada && rowEntregada) cubMapSim[key].entregada = rowEntregada;
    }
  });
  lines.push(`\nSimulación de cubMap['${cubTarget}'] (con fix de consolidación):`);
  Object.entries(cubMapSim).forEach(([k, v]) => {
    lines.push(`  - ${k}: entregada_final="${v.entregada}" | filas_procesadas=${v.rowCount} | primera_fila_entregada="${v.firstRowEntregada}"`);
  });

  // Step 4: final filter (activeEntries logic)
  const allEntries = Object.entries(cubMapSim).map(([k,v]) => ({key:k, entregada:v.entregada}));
  const activeOnly = allEntries.filter(e => !(e.entregada && toSafeDate(e.entregada)));
  lines.push(`\nDespués del filtro activeEntries (lo que DEBERÍA mostrarse): ${activeOnly.length} entrada(s)`);
  activeOnly.forEach(e => lines.push(`  - ${e.key} (entregada="${e.entregada}")`));
  if(!activeOnly.length) lines.push('  (ninguna — caería al fallback de mostrar TODAS las entregadas)');

  resultEl.textContent = lines.join('\n');
}

// ── LIMPIEZA DE FILAS DUPLICADAS POR RESOLUCIÓN ──
async function escanearDuplicadosResolucion() {
  const res = (document.getElementById('dup-res')?.value||'').trim();
  const anio = (document.getElementById('dup-anio')?.value||'').trim();
  const resultEl = document.getElementById('dup-scan-result');
  if(!res) { resultEl.innerHTML = '<span style="color:var(--err)">Ingrese N° Resolución.</span>'; return; }
  resultEl.innerHTML = '<span style="color:var(--g400)">Escaneando...</span>';
  try {
    const rows = await fetchAllRows();
    if(!rows.length) { resultEl.innerHTML = '<span style="color:var(--err)">Sin datos.</span>'; return; }
    const hdr = rows[0];
    const iRes = hdr.indexOf('Res.'), iFRes = hdr.indexOf('Fecha Res.');
    const iEsp = hdr.indexOf('Especie'), iPat = hdr.indexOf('Patógenos'), iAn = hdr.indexOf('Análisis');
    const iFolio = hdr.indexOf('Folio'), iResultado = hdr.indexOf('Resultado');
    const iVarAn = hdr.indexOf('Variedades Análisis'), iCompl = hdr.indexOf('Muestreo Complementario');

    // Extract year handling DD-MM-YYYY, YYYY-MM-DD, AND corrupted Date.toString() formats
    const _extractYearRobust = s => {
      const str = String(s||'').trim();
      if(!str) return '';
      // Google Sheets serial date number (e.g. "46052") — pure digits, NOT a 4-digit year by itself
      if(/^\d{4,6}$/.test(str) && !/[-\/]/.test(str)) {
        const serial = parseInt(str);
        if(serial > 20000 && serial < 80000) { // plausible Sheets serial range (years ~1955-2119)
          const ms = (serial - 25569) * 86400 * 1000;
          const d2 = new Date(ms);
          if(!isNaN(d2.getTime())) return String(d2.getUTCFullYear());
        }
      }
      // DD-MM-YYYY (year at end, with separators)
      let m = str.match(/[-\/.](\d{4})\s*$/);
      if(m) return m[1];
      // YYYY-MM-DD
      m = str.match(/^(\d{4})-/);
      if(m) return m[1];
      // Date.toString() format: "Fri Jan 30 2026 00:00:45 GMT..."
      m = str.match(/[A-Za-z]{3}\s[A-Za-z]{3}\s\d{1,2}\s(\d{4})/);
      if(m) return m[1];
      const d = new Date(str);
      if(!isNaN(d.getTime())) return String(d.getFullYear());
      return '';
    };

    const matching = [];
    rows.slice(1).forEach((row, i) => {
      const rRes = String(row[iRes]||'').trim();
      if(rRes !== res) return;
      const rYear = _extractYearRobust(row[iFRes]);
      if(anio && rYear && rYear !== anio) return; // only filter if year was extractable
      // If year couldn't be extracted at all, include the row anyway (don't lose it)
      matching.push({ rowIndex: i+2, especie: row[iEsp]||'', patogeno: row[iPat]||'', analisis: row[iAn]||'',
        folio: row[iFolio]||'', resultado: row[iResultado]||'', raw: row,
        varAn: iVarAn >= 0 ? String(row[iVarAn]||'').trim() : '', compl: iCompl >= 0 ? String(row[iCompl]||'').trim() : '' });
    });

    if(!matching.length) { resultEl.innerHTML = '<span style="color:var(--ok)">No se encontraron filas para esta resolución.</span>'; return; }

    // Group by signature: Especie||Patogeno||Analisis
    const groups = {};
    matching.forEach(m => {
      const sig = `${m.especie}||${m.patogeno}||${m.analisis}||${m.compl ? 'C' : ''}||${m.varAn}`;
      if(!groups[sig]) groups[sig] = [];
      groups[sig].push(m);
    });

    // Count non-empty cells across the ENTIRE row — used to pick the most complete duplicate
    const _countFilled = raw => raw.filter(v => String(v||'').trim() !== '').length;

    const toKeep = [];
    const toDeleteRows = [];
    Object.values(groups).forEach(group => {
      // Prefer the row with the most filled cells overall; tie-break by most recent row
      const sorted = [...group].sort((a,b) => {
        const scoreA = _countFilled(a.raw);
        const scoreB = _countFilled(b.raw);
        if(scoreA !== scoreB) return scoreB - scoreA;
        return b.rowIndex - a.rowIndex; // most recent row first
      });
      toKeep.push(sorted[0]);
      sorted.slice(1).forEach(m => toDeleteRows.push(m.rowIndex));
    });

    window._dupCleanupData = { res, anio, totalFound: matching.length, toKeepCount: toKeep.length, toDeleteRows };

    resultEl.innerHTML = `
      <div style="margin-bottom:8px">
        <span style="color:var(--warn);font-weight:600">${matching.length} filas encontradas</span> para Res. ${res}${anio?'/'+anio:''}.<br>
        <span style="color:var(--ok)">${toKeep.length} combinaciones únicas</span> (especie+patógeno+análisis) se conservarán.<br>
        <span style="color:var(--err);font-weight:600">${toDeleteRows.length} filas duplicadas</span> se eliminarán.
      </div>
      <button class="btn btn-danger btn-sm" onclick="ejecutarLimpiezaDuplicados()">Eliminar ${toDeleteRows.length} fila(s) duplicada(s)</button>
    `;
  } catch(e) {
    resultEl.innerHTML = `<span style="color:var(--err)">Error: ${e.message}</span>`;
  }
}

async function ejecutarLimpiezaDuplicados() {
  const data = window._dupCleanupData;
  const resultEl = document.getElementById('dup-scan-result');
  if(!data || !data.toDeleteRows.length) return;
  resultEl.innerHTML = '<span style="color:var(--g400)">Eliminando filas duplicadas...</span>';
  try {
    await ensureToken();
    const sheetMeta = await fetch(`${BASE_URL}/${GS.sheetId}?fields=sheets.properties&key=${GS.apiKey}`);
    const sheetMetaJson = await sheetMeta.json();
    const detailSheet = (sheetMetaJson.sheets||[]).find(s=>s.properties?.title===SHEET_DETALLE);
    const tabId = detailSheet?.properties?.sheetId ?? 0;

    // Delete from bottom to top so row indices don't shift
    const sortedDesc = [...data.toDeleteRows].sort((a,b)=>b-a);
    const deleteRequests = sortedDesc.map(rowIdx => ({
      deleteDimension: { range: { sheetId: tabId, dimension: 'ROWS', startIndex: rowIdx-1, endIndex: rowIdx } }
    }));
    await fetch(`${BASE_URL}/${GS.sheetId}:batchUpdate`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({requests:deleteRequests})});

    resultEl.innerHTML = `<span style="color:var(--ok)">✓ ${data.toDeleteRows.length} fila(s) duplicada(s) eliminadas. Quedan ${data.toKeepCount} combinaciones únicas para Res. ${data.res}.</span>`;
    window._dupCleanupData = null;
    recargar();
  } catch(e) {
    if(/401/.test(e.message)) { accessToken=null; resultEl.innerHTML = '<span style="color:var(--err)">Token expirado, intente nuevamente.</span>'; }
    else resultEl.innerHTML = `<span style="color:var(--err)">Error: ${e.message}</span>`;
  }
}

// ── LIMPIEZA DE FECHAS CORRUPTAS ──
const DATE_COLS_TO_CHECK = [
  'Fecha Solicitud','Fecha Res.','Fecha de Ingreso','Fecha Injertación',
  'Fecha aprox. Levant.','Fecha Estimada Muestreo','Fecha estimada de CCAA',
  'Fecha Real de CCAA','Fecha muestreo/Indexaje','Fecha de envío',
  'Fecha Informe Fitosanitario','Fecha Res.4','Entregada',
  'Fecha Ing. Solicitada','Fecha Ing. Asignada','Vigencia Desde',
  'Fecha Recepcion','Fec. Mod.','Vigencia Final Desde','Vigencia Final Hasta','Prórroga',
  'Fecha Estimada Muestreo Original','Fecha Postergación Muestreo'
];

function _isCorruptDateString(s) {
  return /^[A-Za-z]{3}\s[A-Za-z]{3}\s\d{1,2}\s\d{4}/.test(String(s||'').trim());
}

function _parseCorruptDate(s) {
  const d = new Date(s);
  if(isNaN(d.getTime())) return null;
  const dd = String(d.getDate()).padStart(2,'0');
  const mm = String(d.getMonth()+1).padStart(2,'0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

async function escanearFechasCorruptas() {
  const resultEl = document.getElementById('fechas-scan-result');
  resultEl.innerHTML = '<span style="color:var(--g400)">Escaneando pestaña Detalle...</span>';
  try {
    const rows = await fetchAllRows();
    if(!rows.length) { resultEl.innerHTML = '<span style="color:var(--err)">Sin datos.</span>'; return; }
    const hdr = rows[0];
    const fixes = []; // {row, col, oldVal, newVal}
    DATE_COLS_TO_CHECK.forEach(colName => {
      const colIdx = hdr.indexOf(colName);
      if(colIdx < 0) return;
      rows.slice(1).forEach((row, i) => {
        const val = row[colIdx];
        if(_isCorruptDateString(val)) {
          const fixed = _parseCorruptDate(val);
          if(fixed) fixes.push({ rowIndex: i+2, colIndex: colIdx, colName, oldVal: val, newVal: fixed });
        }
      });
    });
    if(!fixes.length) {
      resultEl.innerHTML = '<span style="color:var(--ok)">✓ No se encontraron fechas corruptas.</span>';
      return;
    }
    window._fechasFixesPendientes = fixes;
    const preview = fixes.slice(0,5).map(f=>`Fila ${f.rowIndex}, ${f.colName}: "${f.oldVal.slice(0,30)}..." → ${f.newVal}`).join('<br>');
    resultEl.innerHTML = `<div style="color:var(--warn);margin-bottom:8px">${fixes.length} celda(s) corruptas encontradas:</div>
      <div style="font-size:12px;color:var(--g400);margin-bottom:10px;font-family:var(--mono)">${preview}${fixes.length>5?`<br>... y ${fixes.length-5} más`:''}</div>
      <button class="btn btn-danger btn-sm" onclick="corregirFechasCorruptas()">Corregir ${fixes.length} celda(s) ahora</button>`;
  } catch(e) {
    resultEl.innerHTML = `<span style="color:var(--err)">Error: ${e.message}</span>`;
  }
}

function _colLetter(idx) {
  let n = idx, letter = '';
  do { letter = String.fromCharCode(65+(n%26))+letter; n=Math.floor(n/26)-1; } while(n>=0);
  return letter;
}

async function corregirFechasCorruptas() {
  const fixes = window._fechasFixesPendientes;
  const resultEl = document.getElementById('fechas-scan-result');
  if(!fixes || !fixes.length) return;
  resultEl.innerHTML = '<span style="color:var(--g400)">Corrigiendo...</span>';
  try {
    await ensureToken();
    const data = fixes.map(f => ({
      range: `${SHEET_DETALLE}!${_colLetter(f.colIndex)}${f.rowIndex}`,
      values: [[f.newVal]]
    }));
    await fetch(`${BASE_URL}/${GS.sheetId}/values:batchUpdate`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({valueInputOption:'USER_ENTERED', data})});
    resultEl.innerHTML = `<span style="color:var(--ok)">✓ ${fixes.length} celda(s) corregidas correctamente.</span>`;
    window._fechasFixesPendientes = null;
    recargar();
  } catch(e) {
    if(/401/.test(e.message)) { accessToken=null; resultEl.innerHTML = '<span style="color:var(--err)">Token expirado, intente nuevamente.</span>'; }
    else resultEl.innerHTML = `<span style="color:var(--err)">Error: ${e.message}</span>`;
  }
}


