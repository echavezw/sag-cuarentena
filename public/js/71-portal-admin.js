// ══════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════
// PANEL ACCESO IMPORTADORES
// ══════════════════════════════════════════════════════════════════
const _PORTAL_ENDPOINT = CFG_ENTORNO.portalEndpoint;   // ver ENTORNO en js/00-config-seguridad.js
const _ADMIN_TOKEN     = 'SAG_ECA_2026_xK9mP3qL';

async function crearAccesoImportador() {
  const rut       = document.getElementById('imp-rut').value.trim();
  const correo    = document.getElementById('imp-correo').value.trim();
  const creadoPor = document.getElementById('imp-creadopor').value.trim() || 'SAG';
  const resultDiv = document.getElementById('imp-result');

  if (!rut) { resultDiv.innerHTML = '<span style="color:var(--err,#c0392b)">Ingrese un RUT.</span>'; return; }

  resultDiv.innerHTML = '<span style="color:#999">Procesando...</span>';

  try {
    const resp = await fetch(_PORTAL_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ action: 'crearAcceso', adminToken: _ADMIN_TOKEN, rut, correo, creadoPor })
    });
    const data = await resp.json();
    if (data.ok) {
      resultDiv.innerHTML =
        '<div style="background:#e8f5e9;border:1px solid #a5d6a7;border-radius:6px;padding:12px;margin-top:4px">' +
        '<strong style="color:#2e7d32">✓ Acceso creado / regenerado correctamente</strong><br>' +
        '<span style="font-size:12px;color:#555">RUT: <strong>' + rut + '</strong></span><br>' +
        '<span style="font-size:13px;margin-top:6px;display:block">Clave provisoria: ' +
        '<code style="background:#fff;border:1px solid #ccc;padding:3px 8px;border-radius:6px;font-size:14px;font-weight:700;letter-spacing:2px">' +
        data.claveProvisoria + '</code></span>' +
        '<span style="font-size:12px;color:#888;display:block;margin-top:6px">Cópiela y envíela al importador. Se pedirá cambio en el primer login.</span>' +
        '</div>';
      document.getElementById('imp-rut').value = '';
      document.getElementById('imp-correo').value = '';
      cargarImportadoresAcceso();
    } else {
      resultDiv.innerHTML = '<span style="color:var(--err,#c0392b)">✗ ' + (data.error || 'Error desconocido') + '</span>';
    }
  } catch (err) {
    resultDiv.innerHTML = '<span style="color:var(--err,#c0392b)">✗ Error de conexión: ' + err.message + '</span>';
  }
}

async function cargarImportadoresAcceso() {
  const tbody = document.getElementById('imp-tbody');
  if (!tbody) return;
  // Activar formateo RUT si aún no está activo
  attachRutFormatter('imp-rut');
  tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#999;padding:16px">Cargando...</td></tr>';

  try {
    const resp = await fetch(_PORTAL_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ action: 'listarAccesos', adminToken: _ADMIN_TOKEN })
    });
    const data = await resp.json();
    if (!data.ok) {
      tbody.innerHTML = '<tr><td colspan="7" style="color:var(--err,#c0392b);padding:12px">' + (data.error || 'Error') + '</td></tr>';
      return;
    }
    if (!data.importadores || data.importadores.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#999;padding:16px">Sin registros.</td></tr>';
      return;
    }
    tbody.innerHTML = data.importadores.map(function(imp) {
      const activo = imp.activo === 'SI';
      const cambioClave = imp.cambioClaveRequerido === 'SI';
      return '<tr>' +
        '<td style="font-weight:600">' + (imp.rut || '') + '</td>' +
        '<td>' + (imp.nombre || '—') + '</td>' +
        '<td>' + (imp.fechaCreacion || '—') + '</td>' +
        '<td>' + (imp.creadoPor || '—') + '</td>' +
        '<td><span style="display:inline-block;padding:2px 8px;border-radius:10px;font-size:12px;background:' +
          (activo ? '#e8f5e9;color:#2e7d32' : '#fce4ec;color:#c62828') + '">' +
          (activo ? 'Activo' : 'Inactivo') + '</span></td>' +
        '<td style="font-size:12px;color:' + (cambioClave ? '#e65100' : '#666') + '">' +
          (cambioClave ? 'Pendiente' : 'OK') + '</td>' +
        '<td style="display:flex;gap:6px">' +
          (activo
            ? '<button class="btn btn-gh btn-sm" onclick="deshabilitarAccesoImportador(' + jsq(imp.rut) + ')" style="font-size:12px">Deshabilitar</button>'
            : '<button class="btn btn-nv btn-sm" onclick="habilitarAccesoImportador(' + jsq(imp.rut) + ')" style="font-size:12px">Habilitar</button>'
          ) +
          '<button class="btn btn-sm" onclick="eliminarAccesoImportador(' + jsq(imp.rut) + ')" style="font-size:12px;border:1px solid var(--err,#c0392b);color:var(--err,#c0392b);background:#fff">Eliminar</button>' +
        '</td>' +
      '</tr>';
    }).join('');
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="7" style="color:var(--err,#c0392b);padding:12px">Error de conexión: ' + err.message + '</td></tr>';
  }
}

async function deshabilitarAccesoImportador(rut) {
  if (!confirm('¿Deshabilitar acceso para ' + rut + '?')) return;
  try {
    const resp = await fetch(_PORTAL_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ action: 'deshabilitarAcceso', adminToken: _ADMIN_TOKEN, rut })
    });
    const data = await resp.json();
    if (data.ok) { setS('Acceso deshabilitado.', 'ok'); cargarImportadoresAcceso(); }
    else setS(data.error || 'Error al deshabilitar.', 'err');
  } catch (err) { setS('Error de conexión.', 'err'); }
}

async function habilitarAccesoImportador(rut) {
  if (!confirm('¿Habilitar acceso para ' + rut + '?')) return;
  try {
    const resp = await fetch(_PORTAL_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ action: 'habilitarAcceso', adminToken: _ADMIN_TOKEN, rut })
    });
    const data = await resp.json();
    if (data.ok) { setS('Acceso habilitado.', 'ok'); cargarImportadoresAcceso(); }
    else setS(data.error || 'Error al habilitar.', 'err');
  } catch (err) { setS('Error de conexión.', 'err'); }
}


// ══════════════════════════════════════════════════════════════════
// CONTROL RECEPCIÓN DE SOLICITUDES
// ══════════════════════════════════════════════════════════════════
async function setRecepcionSolicitudes(abierta) {
  const badge  = document.getElementById('recepcion-badge');
  const result = document.getElementById('recepcion-result');
  result.textContent = 'Guardando...';
  try {
    const resp = await fetch(_PORTAL_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ action: 'setRecepcion', adminToken: _ADMIN_TOKEN, abierta: abierta })
    });
    const data = await resp.json();
    if (data.ok) {
      renderRecepcionBadge(abierta);
      result.textContent = abierta ? 'Recepción abierta.' : 'Recepción cerrada.';
      setTimeout(function(){ result.textContent = ''; }, 3000);
    } else {
      result.textContent = data.error || 'Error al guardar.';
    }
  } catch (err) {
    result.textContent = 'Error de conexión.';
  }
}

async function cargarEstadoRecepcion() {
  const badge = document.getElementById('recepcion-badge');
  if (!badge) return;
  try {
    const resp = await fetch(_PORTAL_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ action: 'getRecepcion', adminToken: _ADMIN_TOKEN })
    });
    const data = await resp.json();
    if (data.ok) renderRecepcionBadge(data.abierta);
  } catch (err) { /* silencioso */ }
}

function renderRecepcionBadge(abierta) {
  const badge = document.getElementById('recepcion-badge');
  if (!badge) return;
  if (abierta) {
    badge.textContent = '● Abierta';
    badge.style.background = '#e8f5e9';
    badge.style.color = '#2e7d32';
  } else {
    badge.textContent = '● Cerrada';
    badge.style.background = '#fce4ec';
    badge.style.color = '#c62828';
  }
}


async function eliminarAccesoImportador(rut) {
  if (!confirm('¿Eliminar definitivamente el registro de ' + rut + '? Esta acción no se puede deshacer.')) return;
  try {
    const resp = await fetch(_PORTAL_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({ action: 'eliminarAcceso', adminToken: _ADMIN_TOKEN, rut })
    });
    const data = await resp.json();
    if (data.ok) { setS('Registro eliminado.', 'ok'); cargarImportadoresAcceso(); }
    else setS(data.error || 'Error al eliminar.', 'err');
  } catch (err) { setS('Error de conexión.', 'err'); }
}


// ══════════════════════════════════════════════════════════════════
// FORMATEO AUTOMÁTICO RUT (12.345.678-9)
// ══════════════════════════════════════════════════════════════════
function formatearRutInput(valor) {
  const limpio = valor.replace(/[^0-9kK]/g,'').toUpperCase();
  if (limpio.length === 0) return '';
  if (limpio.length === 1) return limpio;
  const cuerpo = limpio.slice(0, -1);
  const dv     = limpio.slice(-1);
  const cuerpoFormateado = cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return cuerpoFormateado + '-' + dv;
}

function attachRutFormatter(inputId) {
  const el = document.getElementById(inputId);
  if (!el) return;
  el.oninput = function() {
    const pos = this.selectionStart;
    const prevLen = this.value.length;
    this.value = formatearRutInput(this.value);
    const diff = this.value.length - prevLen;
    this.setSelectionRange(pos + diff, pos + diff);
  };
}


