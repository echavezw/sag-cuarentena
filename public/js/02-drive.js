// ══════════════════════════════════════════════════════════════════
//  GOOGLE DRIVE — ADJUNTAR Y VER DOCUMENTOS (Solicitud / Resolución)
// ══════════════════════════════════════════════════════════════════
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const DRIVE_ROOT_FOLDER_NAME = CFG_ENTORNO.driveCarpeta;   // ver ENTORNO en js/00-config-seguridad.js

async function _driveFindOrCreateFolder(name, parentId) {
  const q = encodeURIComponent(
    `name='${name.replace(/'/g,"\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false` +
    (parentId ? ` and '${parentId}' in parents` : '')
  );
  const res = await fetch(`${DRIVE_API}/files?q=${q}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } });
  const data = await res.json();
  if(data.files && data.files.length) return data.files[0].id;

  const metadata = { name, mimeType: 'application/vnd.google-apps.folder' };
  if(parentId) metadata.parents = [parentId];
  const createRes = await fetch(`${DRIVE_API}/files`,
    { method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(metadata) });
  const created = await createRes.json();
  return created.id;
}

async function _driveGetTargetFolderId(subfolder) {
  // subfolder: 'Solicitudes' or 'Resoluciones'
  await ensureToken();
  const rootId = await _driveFindOrCreateFolder(DRIVE_ROOT_FOLDER_NAME);
  const subId = await _driveFindOrCreateFolder(subfolder, rootId);
  return subId;
}

async function _driveUploadFile(file, folderId, customName) {
  const metadata = { name: customName || file.name, parents: [folderId] };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);
  const res = await fetch(`${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,webViewLink`,
    { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` }, body: form });
  if(!res.ok) throw new Error('Error subiendo archivo a Drive: ' + res.status);
  const data = await res.json();
  // Make the file viewable by anyone with the link (within the organization's sharing policy)
  await fetch(`${DRIVE_API}/files/${data.id}/permissions`,
    { method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'reader', type: 'anyone' }) }).catch(()=>{});
  return data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`;
}

// ── Subir y vincular documento de Solicitud (Etapa I) ──
async function adjuntarSolicitudPDF() {
  const inputEl = document.getElementById('f1-doc-input');
  inputEl.onchange = async () => {
    const file = inputEl.files[0];
    if(!file) return;
    const btn = document.getElementById('f1-doc-btn');
    const origText = btn.textContent;
    btn.textContent = 'Subiendo...'; btn.disabled = true;
    try {
      await ensureToken();
      const folderId = await _driveGetTargetFolderId('Solicitudes');
      const nsol = (v('f1-nsol')||'sin-numero').trim();
      const ext = file.name.split('.').pop();
      const customName = `Solicitud_${nsol}.${ext}`;
      const link = await _driveUploadFile(file, folderId, customName);
      window._f1DocLink = link;
      sv('f1-doc-link-hidden', link);
      _renderDocLinkUI('f1', link);
      setS('Solicitud adjuntada correctamente.', 'ok');
      markDirty();
    } catch(e) {
      if(/401/.test(e.message)) { accessToken=null; setS('Token expirado, intente nuevamente.','err'); }
      else setS('Error: '+e.message, 'err');
    } finally {
      btn.textContent = origText; btn.disabled = false;
      inputEl.value = '';
    }
  };
  inputEl.click();
}

// ── Subir y vincular documento de Resolución (Etapa II) ──
async function adjuntarResolucionPDF() {
  const inputEl = document.getElementById('f2-doc-input');
  inputEl.onchange = async () => {
    const file = inputEl.files[0];
    if(!file) return;
    const btn = document.getElementById('f2-doc-btn');
    const origText = btn.textContent;
    btn.textContent = 'Subiendo...'; btn.disabled = true;
    try {
      await ensureToken();
      const folderId = await _driveGetTargetFolderId('Resoluciones');
      const nres = (v('f2-nres')||'sin-numero').trim();
      const ext = file.name.split('.').pop();
      const customName = `Resolucion_${nres}.${ext}`;
      const link = await _driveUploadFile(file, folderId, customName);
      window._f2DocLink = link;
      sv('f2-doc-link-hidden', link);
      _renderDocLinkUI('f2', link);
      setS('Resolución adjuntada correctamente.', 'ok');
      markDirty();
    } catch(e) {
      if(/401/.test(e.message)) { accessToken=null; setS('Token expirado, intente nuevamente.','err'); }
      else setS('Error: '+e.message, 'err');
    } finally {
      btn.textContent = origText; btn.disabled = false;
      inputEl.value = '';
    }
  };
  inputEl.click();
}

// ── Renderiza el botón "Ver" cuando ya hay un link guardado ──
function _renderDocLinkUI(prefix, link) {
  const viewBtn = document.getElementById(prefix+'-doc-view');
  if(!viewBtn) return;
  if(link) {
    viewBtn.style.display = 'inline-flex';
    viewBtn.onclick = () => window.open(link, '_blank');
  } else {
    viewBtn.style.display = 'none';
  }
}

// ── Al cargar un registro, restaurar los links guardados y mostrar botón Ver ──
function _restoreDocLinks(r) {
  const linkSol = r['Link Solicitud PDF'] || '';
  const linkRes = r['Link Resolucion PDF'] || '';
  const linkTimbre = r['Link Timbre Recepcion'] || '';
  window._f1DocLink = linkSol;
  window._f2DocLink = linkRes;
  sv('f1-doc-link-hidden', linkSol);
  sv('f2-doc-link-hidden', linkRes);
  _renderDocLinkUI('f1', linkSol);
  _renderDocLinkUI('f2', linkRes);
  // Botón Ver Timbre: aparece solo si la solicitud ya tiene comprobante generado.
  const timbreBtn = document.getElementById('f1-timbre-view');
  if(timbreBtn) {
    if(linkTimbre) {
      timbreBtn.style.display = 'inline-flex';
      timbreBtn.onclick = () => window.open(linkTimbre, '_blank');
    } else {
      timbreBtn.style.display = 'none';
    }
  }
}


