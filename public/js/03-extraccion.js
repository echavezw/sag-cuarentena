// ══════════════════════════════════════════════════════════════════
//  EXTRACCIÓN ASISTIDA — leer Solicitud/Resolución y proponer datos
// ══════════════════════════════════════════════════════════════════
async function _fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const EXTRACTION_PROMPT = `Eres un asistente que extrae datos estructurados de documentos oficiales chilenos
de cuarentena vegetal (Solicitudes de Importación o Resoluciones del SAG).
Lee el documento adjunto y extrae ÚNICAMENTE los siguientes campos si están presentes.
Responde SOLO con un objeto JSON plano, sin texto adicional, sin markdown, sin backticks.
Si un campo no se encuentra en el documento, omítelo del JSON (no inventes valores).

Campos a extraer (usa estas claves exactas):
{
  "nsol": "número de solicitud",
  "fechaSolicitud": "fecha de la solicitud, formato DD-MM-YYYY",
  "nres": "número de resolución (si es una resolución)",
  "fechaRes": "fecha de la resolución, formato DD-MM-YYYY",
  "importador": "nombre del importador o solicitante",
  "rut": "RUT del importador",
  "origen": "país de origen del material",
  "especie": "especie(s) botánica(s) mencionada(s)",
  "variedad": "variedad(es) mencionada(s)",
  "cantidadPlantas": "cantidad total de plantas/material",
  "tipoMaterial": "tipo de material (plantas, estacas, semillas, etc.)",
  "vigenciaDesde": "fecha de vigencia desde, formato DD-MM-YYYY",
  "vigenciaHasta": "fecha de vigencia hasta, formato DD-MM-YYYY"
}`;

// Prompt extendido — solo para el formulario oficial de Solicitud (F-IIT-IMP-PA-002) en
// Word, cargado en Etapa I. A diferencia de EXTRACTION_PROMPT (un valor por campo), este
// también extrae la tabla completa de Material como un array (una fila por especie/línea).
const EXTRACTION_PROMPT_SOLICITUD = `Eres un asistente que extrae datos estructurados del formulario oficial chileno
"Solicitud de Autorización de Cuarentena Posentrada Absoluta" (F-IIT-IMP-PA-002) del SAG.
El documento viene como HTML (convertido desde Word), con tablas.
Responde SOLO con un objeto JSON plano, sin texto adicional, sin markdown, sin backticks.
Si un campo no se encuentra o está vacío en el documento, omítelo del JSON (no inventes valores).

Campos a extraer (usa estas claves exactas):
{
  "nsol": "N°/AÑO de la solicitud, solo el número, sin el año",
  "importador": "NOMBRE O RAZON SOCIAL del importador",
  "rut": "RUT del importador, formato XX.XXX.XXX-X",
  "telefono": "CELULAR o TELEFONO del importador",
  "direccion": "DIRECCION del importador",
  "correo": "CORREO ELECTRONICO del importador",
  "contraparteImportacionNombre": "nombre de CONTRAPARTE PROCESO IMPORTACION",
  "contraparteImportacionCorreo": "correo de CONTRAPARTE PROCESO IMPORTACION",
  "contraparteImportacionTelefono": "celular o teléfono de CONTRAPARTE PROCESO IMPORTACION",
  "contraparteTerritorialNombre": "nombre de CONTRAPARTE PROCESO TERRITORIAL",
  "contraparteTerritorialCorreo": "correo de CONTRAPARTE PROCESO TERRITORIAL",
  "contraparteTerritorialTelefono": "celular o teléfono de CONTRAPARTE PROCESO TERRITORIAL",
  "proveedorNombre": "NOMBRE PROVEEDOR (información origen material)",
  "proveedorCiudad": "CIUDAD del proveedor",
  "origen": "PAIS del proveedor (origen del material)",
  "uso": "USO PROPUESTO — debe ser EXACTAMENTE uno de: Propagación, Investigación, Otro",
  "codRegistroVivero": "N° REGISTRO VIVERO",
  "ptoIngreso": "PUNTO DE INGRESO — debe ser EXACTAMENTE uno de: Aeropuerto Internacional CAMB, AMB, Maritimo, Otro, Terrestre (elige el más parecido)",
  "requiereFrio": "REQUIERE FRIO — debe ser EXACTAMENTE 'Si' o 'No'",
  "horasFrio": "N° HORAS FRIO, solo el número",
  "material": [
    {
      "especie": "ESPECIE / HIBRIDO (nombre científico) de esta fila de la tabla de material",
      "variedad": "NOMBRE VARIEDAD / SELECCIÓN (y NOMBRE CLON si existe, combinados)",
      "tipo": "TIPO DE MATERIAL de esta fila — debe ser EXACTAMENTE uno de: Estacas, Esquejes, In Vitro, Plantas a raiz desnuda, Ramillas Yemeras, Semillas (elige el más parecido al texto original, p.ej. 'ramillas' → 'Ramillas Yemeras')",
      "cant": "CANTIDAD (Unidades) de esta fila, solo el número",
      "portainjerto": "NOMBRE PORTAINJERTO de esta fila",
      "nplan": "N° PLANTAS A ESTABLECER de esta fila, solo el número"
    }
  ]
}
Incluye en "material" una entrada por CADA fila con datos de la tabla "IDENTIFICACION DEL MATERIAL A INGRESAR" — ignora las filas completamente vacías.`;

async function extraerDatosDocumento(etapaPrefix) {
  if(!GS.anthropicKey) {
    setS('Configure su Anthropic API Key en Configuración para usar esta función.', 'warn');
    goStage('config');
    return;
  }
  const inputEl = document.getElementById(etapaPrefix+'-extract-input');
  inputEl.onchange = async () => {
    const file = inputEl.files[0];
    if(!file) return;
    const resultEl = document.getElementById(etapaPrefix+'-extract-result');
    resultEl.innerHTML = '<span style="color:var(--g400)">Leyendo documento...</span>';
    try {
      const isDocx = /\.docx$/i.test(file.name) ||
        file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      // Word (.docx) — solo disponible en Etapa I, para el formulario oficial de Solicitud.
      // Se convierte a HTML con mammoth.js (preserva tablas) y se envía como texto a Claude,
      // ya que la API no acepta .docx directamente como documento.
      const usarPromptSolicitud = isDocx && etapaPrefix === 'f1';
      let contentBlock, promptUsado = EXTRACTION_PROMPT;

      if(isDocx) {
        if(typeof mammoth === 'undefined') throw new Error('No se pudo cargar el lector de Word (mammoth.js). Verifique su conexión y reintente.');
        const arrayBuffer = await file.arrayBuffer();
        const { value: html } = await mammoth.convertToHtml({ arrayBuffer });
        if(!html || !html.trim()) throw new Error('El documento Word no tiene contenido legible.');
        contentBlock = { type: 'text', text: html };
        if(usarPromptSolicitud) promptUsado = EXTRACTION_PROMPT_SOLICITUD;
      } else {
        const base64Data = await _fileToBase64(file);
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const mediaType = isPdf ? 'application/pdf' : (file.type || 'image/jpeg');
        contentBlock = isPdf
          ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: base64Data } }
          : { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64Data } };
      }

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': GS.anthropicKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-6',
          max_tokens: 2000,
          messages: [{
            role: 'user',
            content: [contentBlock, { type: 'text', text: promptUsado }]
          }]
        })
      });

      if(!response.ok) {
        const errText = await response.text();
        throw new Error(`Error API (${response.status}): ${errText.slice(0,150)}`);
      }
      const data = await response.json();
      const textBlock = (data.content||[]).find(c => c.type === 'text');
      if(!textBlock) throw new Error('Respuesta sin contenido de texto.');

      let parsed;
      try {
        const clean = textBlock.text.replace(/```json|```/g, '').trim();
        parsed = JSON.parse(clean);
      } catch(e) {
        throw new Error('No se pudo interpretar la respuesta como datos estructurados.');
      }

      window._extractedData = parsed;
      _renderExtractedPreview(etapaPrefix, parsed);
    } catch(e) {
      resultEl.innerHTML = `<span style="color:var(--err)">Error: ${escA(e.message)}</span>`;
    } finally {
      inputEl.value = '';
    }
  };
  inputEl.click();
}

const EXTRACT_FIELD_MAP = {
  nsol: 'f1-nsol', fechaSolicitud: 'f1-fech-rec',
  nres: 'f2-nres', fechaRes: 'f2-fres',
  importador: 'f1-imp', rut: 'f1-rut', origen: 'f1-pais',
  vigenciaDesde: 'f2-vigdesde', vigenciaHasta: 'f2-vighasta',
  // Campos del formulario completo (solo Word/Etapa I)
  telefono: 'f1-tel', direccion: 'f1-dir', correo: 'f1-email',
  contraparteImportacionNombre: 'f1-cp1-nombre', contraparteImportacionTelefono: 'f1-cp1-tel', contraparteImportacionCorreo: 'f1-cp1-email',
  contraparteTerritorialNombre: 'f1-cp2-nombre', contraparteTerritorialTelefono: 'f1-cp2-tel', contraparteTerritorialCorreo: 'f1-cp2-email',
  proveedorNombre: 'f1-prov', proveedorCiudad: 'f1-prov-ciudad',
  uso: 'f1-uso', codRegistroVivero: 'f1-vivero', ptoIngreso: 'f1-pto',
  requiereFrio: 'f1-frio', horasFrio: 'f1-horas-frio'
};
const EXTRACT_FIELD_LABELS = {
  nsol: 'N° Solicitud', fechaSolicitud: 'Fecha Solicitud',
  nres: 'N° Resolución', fechaRes: 'Fecha Resolución',
  importador: 'Importador', rut: 'RUT', origen: 'Origen',
  especie: 'Especie', variedad: 'Variedad', cantidadPlantas: 'N° Plantas',
  tipoMaterial: 'Tipo Material', vigenciaDesde: 'Vigencia Desde', vigenciaHasta: 'Vigencia Hasta',
  telefono: 'Teléfono', direccion: 'Dirección', correo: 'Correo',
  contraparteImportacionNombre: 'Contraparte Importación', contraparteImportacionTelefono: 'Tel. Contraparte Importación', contraparteImportacionCorreo: 'Correo Contraparte Importación',
  contraparteTerritorialNombre: 'Contraparte Cuarentena', contraparteTerritorialTelefono: 'Tel. Contraparte Cuarentena', contraparteTerritorialCorreo: 'Correo Contraparte Cuarentena',
  proveedorNombre: 'Proveedor', proveedorCiudad: 'Ciudad Proveedor',
  uso: 'Uso Propuesto', codRegistroVivero: 'N° Registro Vivero', ptoIngreso: 'Punto de Ingreso',
  requiereFrio: 'Requiere Frío', horasFrio: 'N° Horas Frío', material: 'Tabla de Material'
};

function _renderExtractedPreview(etapaPrefix, data) {
  const resultEl = document.getElementById(etapaPrefix+'-extract-result');
  const entries = Object.entries(data).filter(([k,val]) => k!=='material' && val);
  const materialRows = Array.isArray(data.material) ? data.material.filter(m=>m && m.especie) : [];
  if(!entries.length && !materialRows.length) {
    resultEl.innerHTML = '<span style="color:var(--warn)">No se detectaron datos en el documento.</span>';
    return;
  }
  const rows = entries.map(([key, val]) =>
    `<tr><td style="padding:3px 8px;color:var(--g600)">${EXTRACT_FIELD_LABELS[key]||key}</td>
     <td style="padding:3px 8px;font-weight:600">${esc(val)}</td></tr>`
  ).join('');
  const materialNote = materialRows.length
    ? `<tr><td style="padding:3px 8px;color:var(--g600)">Tabla de Material</td>
       <td style="padding:3px 8px;font-weight:600">${materialRows.length} fila(s) detectada(s) — reemplazará la tabla actual</td></tr>`
    : '';
  resultEl.innerHTML = `
    <div style="font-size:12px;color:var(--ok);margin-bottom:6px">✓ Datos detectados — revise antes de aplicar:</div>
    <table style="font-size:12px;border-collapse:collapse;margin-bottom:8px">${rows}${materialNote}</table>
    <button class="btn btn-nv btn-sm" onclick="aplicarDatosExtraidos()">Aplicar al formulario</button>
    <button class="btn btn-gh btn-sm" onclick="document.getElementById('${etapaPrefix}-extract-result').innerHTML=''">Descartar</button>
  `;
}

function aplicarDatosExtraidos() {
  const data = window._extractedData;
  if(!data) return;
  let applied = 0;
  Object.entries(data).forEach(([key, val]) => {
    if(key === 'material') return; // se aplica aparte, abajo
    const fieldId = EXTRACT_FIELD_MAP[key];
    if(fieldId && val) {
      const el = document.getElementById(fieldId);
      if(el) {
        if(el.type === 'date') {
          // Try to convert DD-MM-YYYY to YYYY-MM-DD for date inputs
          const m = String(val).match(/(\d{1,2})-(\d{1,2})-(\d{4})/);
          el.value = m ? `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}` : val;
        } else {
          el.value = val;
        }
        applied++;
      }
    }
  });
  // Tabla de Material — reemplaza esp-body completo con las filas detectadas.
  if(Array.isArray(data.material) && data.material.length) {
    const filas = data.material.filter(m=>m && m.especie).map(m => ({
      especie: m.especie||'', variedad: m.variedad||'', tipo: m.tipo||'',
      cant: m.cant||'', portainjerto: m.portainjerto||'', nplan: m.nplan||''
    }));
    if(filas.length) { renderEspTable(filas); applied += filas.length; }
  }
  setS(`${applied} campo(s)/fila(s) aplicado(s) al formulario. Revise y guarde.`, 'ok');
  markDirty();
  window._extractedData = null;
}

function toggleHashVis() {
  const inp = document.getElementById('hashgen-pass');
  const btn = document.getElementById('hashgen-toggle');
  if(inp.type==='password'){ inp.type='text'; btn.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-eye-off"/></svg> Ocultar'; }
  else { inp.type='password'; btn.innerHTML='<svg class="ic" aria-hidden="true"><use href="#i-eye"/></svg> Ver'; }
}

async function genHashLive() {
  const pass = document.getElementById('hashgen-pass')?.value||'';
  const resultEl = document.getElementById('hashgen-result');
  if(!resultEl) return;
  if(!pass) { resultEl.value=''; return; }
  resultEl.value = await sha256Hex(pass);
  document.getElementById('hashgen-copied').style.display='none';
}

function copyHashResult() {
  const resultEl = document.getElementById('hashgen-result');
  if(!resultEl || !resultEl.value) { setS('Ingrese una clave primero.','warn'); return; }
  navigator.clipboard.writeText(resultEl.value).then(()=>{
    const msg = document.getElementById('hashgen-copied');
    if(msg){ msg.style.display='block'; setTimeout(()=>msg.style.display='none', 2500); }
  }).catch(()=>{
    resultEl.select();
    document.execCommand('copy');
  });
}

async function sha256Hex(text) {
  const enc = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
}

async function fetchRawSheet(sheetName) {
  try {
    const r = await fetch(`${BASE_URL}/${GS.sheetId}/values/${sheetName}!A1:Z500?key=${GS.apiKey}`);
    if(!r.ok) return null;
    const j = await r.json();
    return j.values || null;
  } catch(e) { return null; }
}


async function doLogin() {
  const user = (document.getElementById('login-user')?.value||'').trim().toLowerCase();
  const pass = document.getElementById('login-pass')?.value||'';
  const errEl = document.getElementById('login-error');
  const loadEl = document.getElementById('login-loading');
  errEl.style.display='none';
  if(!user || !pass) {
    errEl.textContent = 'Ingrese usuario y clave.';
    errEl.style.display='block';
    return;
  }
  loadEl.style.display='block';
  try {
    const hash = await sha256Hex(pass);
    const rows = await fetchRawSheet(SHEET_USUARIOS);
    loadEl.style.display='none';
    if(!rows || rows.length<2) {
      errEl.textContent = 'No se pudo verificar usuarios. Contacte al administrador.';
      errEl.style.display='block';
      return;
    }
    const hdr = rows[0];
    const iUser = hdr.indexOf('Usuario'), iHash = hdr.indexOf('Hash_Clave'),
          iRol = hdr.indexOf('Rol'), iActivo = hdr.indexOf('Activo');
    const match = rows.slice(1).find(r =>
      String(r[iUser]||'').trim().toLowerCase()===user &&
      String(r[iHash]||'').trim()===hash &&
      String(r[iActivo]||'').trim().toUpperCase()==='SI'
    );
    if(!match) {
      errEl.textContent = 'Usuario o clave incorrectos.';
      errEl.style.display='block';
      return;
    }
    const rol = String(match[iRol]||'usuario_basico').trim();
    window._currentUser = { user, rol };
    sessionStorage.setItem('eca_session', JSON.stringify(window._currentUser));
    await loadPermsForRole(rol);
    showApp();
  } catch(e) {
    loadEl.style.display='none';
    errEl.textContent = 'Error de conexión. Intente nuevamente.';
    errEl.style.display='block';
  }
}

async function loadPermsForRole(rol) {
  let perms = DEFAULT_PERMS[rol] || DEFAULT_PERMS.usuario_basico;
  try {
    const rows = await fetchRawSheet(SHEET_ROLES);
    if(rows && rows.length>=2) {
      const hdr = rows[0];
      const rowForRole = rows.slice(1).find(r => String(r[hdr.indexOf('Rol')]||'').trim()===rol);
      if(rowForRole) {
        const boolCols = ['Ver_Panel','Ver_Busqueda','Ver_Alertas',
          'Editar_E1','Editar_E2','Editar_E3','Editar_E4','Editar_E5','Editar_E6','Editar_E7',
          'Ver_Config','Eliminar_Reg','Gestionar_Usuarios','Solo_Consulta'];
        const keyMap = {
          Ver_Panel:'ver_panel', Ver_Busqueda:'ver_busqueda', Ver_Alertas:'ver_alertas',
          Editar_E1:'editar_e1', Editar_E2:'editar_e2', Editar_E3:'editar_e3', Editar_E4:'editar_e4',
          Editar_E5:'editar_e5', Editar_E6:'editar_e6', Editar_E7:'editar_e7',
          Ver_Config:'ver_config', Eliminar_Reg:'eliminar_reg', Gestionar_Usuarios:'gestionar_usuarios',
          Solo_Consulta:'solo_consulta'
        };
        perms = {};
        boolCols.forEach(col => {
          const idx = hdr.indexOf(col);
          perms[keyMap[col]] = idx>=0 ? String(rowForRole[idx]||'').trim().toUpperCase()==='SI' : DEFAULT_PERMS.usuario_basico[keyMap[col]];
        });
      }
    }
  } catch(e) { /* fall back to defaults */ }
  if(rol === 'consulta') perms.solo_consulta = true;
  window._currentPerms = perms;
  applyPermsToUI();
}

const _RO_BTN_RE = /(guardar|eliminar|anular|aprobar|rechazar|enviar|adjuntar|crear|registrar|descartar|restaurar|habilitar|deshabilitar|quitar|solicitar|corregir|limpiar|setRecepcion|timbre)/i;
function _bloquearBotonesEscritura() {
  if(!(window._currentPerms && window._currentPerms.solo_consulta)) return;
  document.querySelectorAll('button[onclick]:not(.ro-off)').forEach(btn => {
    if(btn.closest('#login-screen')) return;
    if(_RO_BTN_RE.test(btn.getAttribute('onclick') || '')) {
      btn.disabled = true;
      btn.classList.add('ro-off');
      btn.title = 'Su rol es de solo consulta';
    }
  });
}

function applyPermsToUI() {
  const p = window._currentPerms || DEFAULT_PERMS.usuario_basico;

  // Sidebar nav items keyed by stage id → permission flag
  const navPermMap = {
    'hist':(p.ver_panel||p.ver_busqueda), 'alerts':p.ver_alertas,
    'requisitos':(p.ver_panel||p.ver_busqueda), 'pesticidas':(p.ver_panel||p.ver_busqueda),
    1:p.editar_e1, 2:p.editar_e2, 3:p.editar_e3, 4:p.editar_e4,
    5:p.editar_e5, 6:p.editar_e6, 7:p.editar_e7
  };
  Object.entries(navPermMap).forEach(([stageId, allowed]) => {
    const navEl = document.getElementById('nav-'+stageId);
    if(navEl) navEl.classList.toggle('perm-hidden', !allowed);
  });

  // Hide Configuracion nav item if no access
  const navConfig = document.getElementById('nav-config');
  if(navConfig) navConfig.classList.toggle('perm-hidden', !p.ver_config);
  // Hide delete buttons if no permission
  document.querySelectorAll('.btn-danger').forEach(btn => {
    if(btn.textContent.includes('Eliminar')) btn.classList.toggle('perm-hidden', !p.eliminar_reg);
  });
  // Hide Busqueda Rapida tab specifically (panel-tab-1) if no ver_busqueda permission
  const tabBusqueda = document.getElementById('panel-tab-1');
  if(tabBusqueda) tabBusqueda.classList.toggle('perm-hidden', !p.ver_busqueda);
  // Hide "Todos los Registros" tab if no ver_panel permission
  const tabTodos = document.getElementById('panel-tab-0');
  if(tabTodos) tabTodos.classList.toggle('perm-hidden', !p.ver_panel);
  // Hide Gestionar Usuarios nav item
  const navUsuarios = document.getElementById('nav-usuarios');
  if(navUsuarios) navUsuarios.classList.toggle('perm-hidden', !p.gestionar_usuarios);
  // If solo_consulta, disable Guardar button
  document.body.classList.toggle('solo-consulta', !!p.solo_consulta);
  ['nav-voz','nav-importadores'].forEach(id => { const el = document.getElementById(id); if(el) el.classList.toggle('perm-hidden', id==='nav-voz' ? !!p.solo_consulta : !(p.ver_panel||p.ver_busqueda||p.gestionar_usuarios)); });
  if(p.solo_consulta) {
    const saveBtn = document.querySelector('.sb-save');
    if(saveBtn) { saveBtn.disabled=true; saveBtn.title='Su rol es de solo consulta'; saveBtn.style.opacity='.4'; }
    _bloquearBotonesEscritura();
    if(!window._roObserver){
      let pend = false;
      window._roObserver = new MutationObserver(() => {
        if(pend) return; pend = true;
        requestAnimationFrame(() => { pend = false; _bloquearBotonesEscritura(); });
      });
      window._roObserver.observe(document.body, {childList:true, subtree:true});
    }
  }
  // Show current user badge in topbar
  let badge = document.getElementById('user-badge');
  if(!badge) {
    badge = document.createElement('div');
    badge.id = 'user-badge';
    badge.style.cssText = 'margin-left:auto;display:flex;align-items:center;gap:8px;font-size:12px;color:rgba(255,255,255,.6)';
    const top = document.querySelector('.top');
    if(top) top.appendChild(badge);
  }
  const u = window._currentUser || {};
  badge.innerHTML = `<span style="font-family:var(--mono)">${u.user||''}</span>
    <span style="background:rgba(255,255,255,.1);padding:1px 7px;border-radius:99px;font-size:11px">${(u.rol||'').replace('_',' ')}</span>
    <button onclick="abrirCambiarClave()" style="background:transparent;border:1px solid rgba(255,255,255,.2);color:rgba(255,255,255,.6);
      border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer">Cambiar clave</button>
    <button onclick="doLogout()" style="background:transparent;border:1px solid rgba(255,255,255,.2);color:rgba(255,255,255,.6);
      border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer">Salir</button>`;
}

function showApp() {
  if(window.mostrarInicio) mostrarInicio();
  { const tl=document.getElementById('timeline'); if(tl&&!tl.classList.contains('collapsed')&&typeof toggleTimeline==='function') toggleTimeline(); }
  document.getElementById('login-screen').classList.add('hidden');
  document.querySelector('.app').classList.add('app-visible');
  // Resume app initialization now that the user is authenticated
  loadImportadores();
  loadPaises();
  loadCubiculos();
  loadProveedores();
  initAnRows();
  initTimeline();
  renderEspTable();
  renderVerifTable();
  goStage('panel');
  setTimeout(()=>{ const ih=document.getElementById('inicio-home'); if(ih&&ih.classList.contains('on')) mostrarInicio(); }, 300);
  setTimeout(updateSidebarDots, 200);
  setTimeout(()=>actualizarDotVoz(), 400);
  initDirtyTracking();
  const modalEl = $('modal');
  if(modalEl) modalEl.addEventListener('click', e=>{ if(e.target===modalEl) closeModal(); });
  const jm=document.querySelectorAll('.modal-overlay')[1];
  if(jm) jm.addEventListener('click', e=>{ if(e.target===jm) cerrarJsonModal(); });
}

function doLogout() {
  sessionStorage.removeItem('eca_session');
  window._currentUser = null;
  window._currentPerms = null;
  location.reload();
}

async function checkExistingSession() {
  const saved = sessionStorage.getItem('eca_session');
  if(!saved) return false;
  try {
    const sess = JSON.parse(saved);
    window._currentUser = sess;
    await loadPermsForRole(sess.rol);
    showApp();
    return true;
  } catch(e) { return false; }
}


// ── GESTIONAR USUARIOS (panel admin) ──
async function recargarUsuarios() {
  const tbody = document.getElementById('usuarios-tbody');
  if(!tbody) return;
  tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--g400)">Cargando...</td></tr>';
  const rows = await fetchRawSheet(SHEET_USUARIOS);
  if(!rows || rows.length<2) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--g400)">Sin usuarios o pestaña no encontrada.</td></tr>';
    return;
  }
  const hdr = rows[0];
  const iUser=hdr.indexOf('Usuario'), iRol=hdr.indexOf('Rol'), iActivo=hdr.indexOf('Activo');
  tbody.innerHTML = '';
  rows.slice(1).forEach((r, idx) => {
    if(!r[iUser]) return;
    const tr = document.createElement('tr');
    const tdU = document.createElement('td'); tdU.style.fontFamily='var(--mono)'; tdU.textContent=r[iUser]||'';
    const tdR = document.createElement('td'); tdR.textContent=r[iRol]||'';
    const tdA = document.createElement('td');
    const activo = String(r[iActivo]||'').trim().toUpperCase()==='SI';
    const badge = document.createElement('span');
    badge.className = 'badge ' + (activo?'badge-ok':'badge-err');
    badge.textContent = activo?'Activo':'Inactivo';
    tdA.appendChild(badge);
    const tdAcc = document.createElement('td');
    const btnToggle = document.createElement('button');
    btnToggle.className = 'btn btn-gh btn-sm';
    btnToggle.textContent = activo ? 'Desactivar' : 'Activar';
    btnToggle.onclick = () => toggleUsuarioActivo(idx+2, !activo);
    tdAcc.appendChild(btnToggle);
    tr.append(tdU, tdR, tdA, tdAcc);
    tbody.appendChild(tr);
  });
}

async function crearUsuario() {
  const user = (document.getElementById('nu-user')?.value||'').trim().toLowerCase();
  const pass = document.getElementById('nu-pass')?.value||'';
  const rol = document.getElementById('nu-rol')?.value||'usuario_basico';
  const resultEl = document.getElementById('usuarios-result');
  if(!user || !pass) { resultEl.innerHTML='<span style="color:var(--err)">Complete usuario y clave.</span>'; return; }
  if(pass.length<6) { resultEl.innerHTML='<span style="color:var(--err)">La clave debe tener mínimo 6 caracteres.</span>'; return; }
  resultEl.innerHTML = '<span style="color:var(--g400)">Creando...</span>';
  try {
    await ensureToken();
    const hash = await sha256Hex(pass);
    const crR = await sheetsFetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_USUARIOS}!A1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {method:'POST',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[[user, hash, rol, 'SI']]})});
    if(!crR.ok) throw new Error('Google respondió '+crR.status+'; el usuario NO se creó.');
    resultEl.innerHTML = `<span style="color:var(--ok)">Usuario "${escA(user)}" creado correctamente.</span>`;
    document.getElementById('nu-user').value='';
    document.getElementById('nu-pass').value='';
    recargarUsuarios();
  } catch(e) {
    resultEl.innerHTML = `<span style="color:var(--err)">Error: ${escA(e.message)}</span>`;
  }
}

// ── CAMBIAR CLAVE (usuario propio, cualquier rol) ──
function abrirCambiarClave() {
  const u = window._currentUser || {};
  $('chpass-user').textContent = u.user || '';
  $('chpass-actual').value = '';
  $('chpass-nueva').value = '';
  $('chpass-confirmar').value = '';
  $('chpass-error').style.display = 'none';
  $('chpass-ok').style.display = 'none';
  document.getElementById('chpass-modal').classList.add('open');
  setTimeout(() => $('chpass-actual').focus(), 50);
}
function cerrarCambiarClave() {
  document.getElementById('chpass-modal').classList.remove('open');
}
async function guardarCambioClave() {
  const errEl = $('chpass-error'), okEl = $('chpass-ok'), loadEl = $('chpass-loading');
  errEl.style.display = 'none'; okEl.style.display = 'none';
  const u = window._currentUser || {};
  const claveActual = $('chpass-actual').value || '';
  const claveNueva = $('chpass-nueva').value || '';
  const claveConfirmar = $('chpass-confirmar').value || '';
  if (!u.user) { errEl.textContent = 'Sesión inválida. Vuelva a iniciar sesión.'; errEl.style.display = 'block'; return; }
  if (!claveActual || !claveNueva || !claveConfirmar) { errEl.textContent = 'Complete los tres campos.'; errEl.style.display = 'block'; return; }
  if (claveNueva.length < 6) { errEl.textContent = 'La clave nueva debe tener mínimo 6 caracteres.'; errEl.style.display = 'block'; return; }
  if (claveNueva !== claveConfirmar) { errEl.textContent = 'La clave nueva y su confirmación no coinciden.'; errEl.style.display = 'block'; return; }

  loadEl.style.display = 'block';
  try {
    const rows = await fetchRawSheet(SHEET_USUARIOS);
    if (!rows || rows.length < 2) { loadEl.style.display = 'none'; errEl.textContent = 'No se pudo verificar el usuario. Intente nuevamente.'; errEl.style.display = 'block'; return; }
    const hdr = rows[0];
    const iUser = hdr.indexOf('Usuario'), iHash = hdr.indexOf('Hash_Clave');
    const rowsData = rows.slice(1);
    const idx = rowsData.findIndex(r => String(r[iUser]||'').trim().toLowerCase() === u.user);
    if (idx === -1) { loadEl.style.display = 'none'; errEl.textContent = 'Usuario no encontrado.'; errEl.style.display = 'block'; return; }

    const hashActualIngresado = await sha256Hex(claveActual);
    if (String(rowsData[idx][iHash]||'').trim() !== hashActualIngresado) {
      loadEl.style.display = 'none';
      errEl.textContent = 'La clave actual es incorrecta.';
      errEl.style.display = 'block';
      return;
    }

    await ensureToken();
    const hashNuevo = await sha256Hex(claveNueva);
    const colLetter = await getColumnLetter(SHEET_USUARIOS, 'Hash_Clave');
    const rowIndex1 = idx + 2;
    await fetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_USUARIOS}!${colLetter}${rowIndex1}?valueInputOption=USER_ENTERED`,
      { method: 'PUT',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: [[hashNuevo]] }) });

    loadEl.style.display = 'none';
    okEl.textContent = 'Clave actualizada correctamente.';
    okEl.style.display = 'block';
    $('chpass-actual').value = ''; $('chpass-nueva').value = ''; $('chpass-confirmar').value = '';
    setTimeout(cerrarCambiarClave, 1500);
  } catch (e) {
    loadEl.style.display = 'none';
    errEl.textContent = 'Error de conexión: ' + e.message;
    errEl.style.display = 'block';
  }
}

async function toggleUsuarioActivo(rowIndex1, newActivo) {
  try {
    await ensureToken();
    const colLetter = await getColumnLetter(SHEET_USUARIOS, 'Activo');
    const tgR = await sheetsFetch(`${BASE_URL}/${GS.sheetId}/values/${SHEET_USUARIOS}!${colLetter}${rowIndex1}?valueInputOption=USER_ENTERED`,
      {method:'PUT',
       headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':'application/json'},
       body:JSON.stringify({values:[[newActivo?'SI':'NO']]})});
    if(!tgR.ok) throw new Error('Google respondió '+tgR.status+'; el cambio NO se guardó.');
    recargarUsuarios();
  } catch(e) {
    setS('Error actualizando usuario: '+e.message, 'err');
  }
}

async function getColumnLetter(sheetName, colName) {
  // Leer el header COMPLETO (no truncado). fetchRawSheet corta en Z500, lo que
  // dejaba fuera columnas como 'Status' (pos 47) y devolvía 'A' por error,
  // sobrescribiendo el N° de Solicitud. Aquí leemos toda la fila 1.
  let hdr = [];
  if(sheetName === SHEET_DETALLE){
    hdr = await getHeaders();               // header completo de Detalle
  } else {
    const rows = await fetchRawSheet(sheetName);
    hdr = rows?.[0]||[];
  }
  const idx = hdr.indexOf(colName);
  if(idx<0) throw new Error('Columna no encontrada en '+sheetName+': '+colName);
  let n = idx, letter = '';
  do { letter = String.fromCharCode(65+(n%26))+letter; n=Math.floor(n/26)-1; } while(n>=0);
  return letter;
}

// ── STATUS AUTOMÁTICO — calcula el estado intermedio real del registro a partir
// de fechas y análisis ya existentes, sin depender del campo manual de Etapa VII
// (que solo cubre estados FINALES: Entregada, Liberada, A destruir, etc.)
function calcStatusAuto(rows) {
  if (!rows || !rows.length) return 'Sin resolución';
  const first = rows[0];

  // 1. Estado manual final (Etapa VII) tiene prioridad absoluta si está seteado
  const statusManual = String(first['Status'] || '').trim();
  const ESTADOS_FINALES = ['A destruir', 'Destruida', 'Eliminada', 'Desistida', 'Entregada', 'Liberada', 'No Prosperó', 'Perdida', 'Terminada'];
  if (ESTADOS_FINALES.includes(statusManual)) return statusManual;

  // 2. Sin Fecha de Ingreso → aún no llegó a la ECA
  // Si tiene resolución emitida → No recibida; si no → Sin resolución
  const fechaIng = String(first['Fecha de Ingreso'] || '').trim();
  const resNum = String(first['Res.'] || '').trim();
  if (!fechaIng) return resNum ? (_resolucionVencidaSinRecibir(first) ? 'Vencida/No Recibida' : 'Firmada/No Recibida') : 'Sin resolución';

  // 3. Con ingreso pero sin injertación → Recibida
  const fechaInj = String(first['Fecha Injertación'] || '').trim();
  if (!fechaInj) return 'Recibida';

  // 4. Con injertación — revisar estado de los análisis para distinguir
  //    Injertada / En Análisis / Análisis Completo
  const estadosAnalisis = rows
    .map(r => String(r['Estado Análisis'] || '').trim())
    .filter(Boolean);

  if (!estadosAnalisis.length) return 'Injertada';

  const tieneEnAnalisis = estadosAnalisis.some(e => {
    const n = e.toLowerCase();
    return n === 'en analisis' || n === 'en análisis';
  });
  if (tieneEnAnalisis) return 'En Análisis';

  const todosCompletos = estadosAnalisis.every(e => {
    const n = e.toLowerCase();
    return n === 'analizada' || n === 'sin sintomas' || n === 'sin síntomas';
  });
  if (todosCompletos) return 'Análisis Completo';

  // Mezcla de pendientes/no analizados con injertación ya hecha
  return 'Injertada';
}

