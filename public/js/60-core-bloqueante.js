// ══════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════
//  CORE BLOQUEANTE — checkCoreBlocks()
//  Ordena análisis por fecha de envío (proxy: TDM Real / TDM Est)
//  Si un análisis tiene CORE vacío, bloquea TDM y SPS de todos los
//  análisis posteriores en el mismo registro.
// ══════════════════════════════════════════════════════════════════

// Returns list of {key, i, label, patogeno, sps, core, fecha} for all cobro rows
function getAllCobroRows() {
  const result = [];
  Object.entries(AN_TYPES).forEach(([idx, {key, label}]) => {
    const rows = anRows[key] || [];
    rows.forEach((r, i) => {
      if (!r.patogeno && !r.especie) return;
      // Get date proxy: TDM real → TDM est → CCAA real → CCAA est
      const fecha = r.tdm || r.tdm_est || r.ccaa_real || r.ccaa_est || '';
      result.push({
        key, i, label,
        patogeno: r.patogeno || '',
        especie: r.especie || '',
        sps: r.sps || '',
        core: r.core || '',
        fecha,
        fechaObj: fecha ? new Date(fecha) : null
      });
    });
  });
  // Sort by date ascending (null dates go last)
  result.sort((a, b) => {
    if (!a.fechaObj && !b.fechaObj) return 0;
    if (!a.fechaObj) return 1;
    if (!b.fechaObj) return -1;
    return a.fechaObj - b.fechaObj;
  });
  return result;
}

function checkCoreBlocks() {
  // Disabled — CORE blocking logic removed per user request
  return;

  const rows = getAllCobroRows();
  if (!rows.length) return;

  // Find first row WITHOUT core (excluding the very first row)
  // Rule: analysis[0] has no prereq; analysis[N] (N>=1) requires core of analysis[N-1]
  const blockingRows = []; // rows that are blocking subsequent ones

  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i - 1];
    if (!prev.core) {
      blockingRows.push({ blocker: prev, blocked: rows[i], blockedIdx: i });
    }
  }

  // Clear previous blocks
  clearCoreBlocks();

  if (!blockingRows.length) return;

  // For each blocked analysis onwards, disable TDM and SPS in Etapa IV cobro table
  // Find the index of first blocker
  const firstBlockIdx = blockingRows[0].blockedIdx;
  const blockedList = rows.slice(firstBlockIdx);
  const blockerRow = blockingRows[0].blocker;

  // Block TDM fields in Etapa IV
  blockedList.forEach(r => {
    ['ae-tdm-est', 'ae-tdm', 'ae-env'].forEach(prefix => {
      const el = document.getElementById(`${prefix}-${r.key}-${r.i}`);
      if (el) {
        el.classList.add('field-blocked');
        el.disabled = true;
        el.title = `Bloqueado: CORE de análisis ${blockerRow.label} (${blockerRow.patogeno}) pendiente`;
      }
    });
    // Block SPS in Etapa V
    const spsEl = document.getElementById(`cobro-sps-${r.key}-${r.i}`);
    if (spsEl) {
      spsEl.classList.add('field-blocked');
      spsEl.disabled = true;
      spsEl.title = `Bloqueado: CORE de análisis ${blockerRow.label} (${blockerRow.patogeno}) pendiente`;
    }
  });

  // Show block banner in Etapa IV and V
  const bannerMsg = `<svg class="ic" aria-hidden="true"><use href="#i-lock"/></svg><strong>Bloqueado:</strong> CORE de análisis <strong>${escA(blockerRow.label)}</strong> (${escA(blockerRow.patogeno)}) pendiente. TDM y SPS de análisis posteriores deshabilitados.`;
  const emailTerr = v('f1-cp2-email') || '';
  const emailTel  = v('f1-cp2-tel')  || '';
  const reg       = v('f2-nres') ? `Res. ${v('f2-nres')}/${v('f2-anio-res')}` : `Sol. ${v('f1-nsol')||''}`;
  const imp       = v('f1-imp') || '';

  showBlockBanner('an-body-' + Object.entries(AN_TYPES).find(([,{key}]) => key === blockerRow.key)?.[0],
    bannerMsg, emailTerr, reg, imp, blockerRow.label, blockerRow.patogeno);
  showBlockBanner('cobro-body',
    bannerMsg, emailTerr, reg, imp, blockerRow.label, blockerRow.patogeno);

  // Add alert to _alerts
  const cub  = v('f3-cub') || '';
  const esp  = blockedList.map(r => r.especie).filter(Boolean)[0] || '';
  _alerts = _alerts.filter(a => a.tag !== 'CORE BLOQ'); // remove old
  _alerts.push({
    severity: 'vencido',
    reg, imp, cub, esp,
    analysis: blockerRow.label,
    action: `CORE pendiente — bloquea ${blockedList.length} análisis posterior(es)`,
    tag: 'CORE BLOQ',
    days: null,
    key: reg,
    emailTerr, emailTel,
    blockerLabel: blockerRow.label,
    blockerPat: blockerRow.patogeno,
    blockedCount: blockedList.length
  });

  // Refresh sidebar chips
  const nr = _alerts.filter(a => a.severity === 'vencido').length;
  const no = _alerts.filter(a => a.severity === 'proximo').length;
  const nb = _alerts.filter(a => a.severity === 'pendiente').length;
  const total = nr + no + nb;
  const cr = document.getElementById('al-count-r'); if(cr) cr.textContent = nr;
  const co = document.getElementById('al-count-o'); if(co) co.textContent = no;
  const cb = document.getElementById('al-count-b'); if(cb) cb.textContent = nb;
  const badge = document.getElementById('sb-alerts-badge');
  if (badge) { badge.textContent = total; badge.classList.toggle('hidden', total === 0); }
  renderAlertsSidebar();
}

function clearCoreBlocks() {
  // Re-enable all blocked fields
  document.querySelectorAll('.field-blocked').forEach(el => {
    el.classList.remove('field-blocked');
    el.disabled = false;
    el.title = '';
  });
  // Remove banners
  document.querySelectorAll('.core-block-banner').forEach(el => el.remove());
}

function showBlockBanner(containerId, msg, emailTerr, reg, imp, blockerLabel, blockerPat) {
  const container = document.getElementById(containerId);
  if (!container) return;
  // Remove existing banner
  container.querySelectorAll('.core-block-banner').forEach(e => e.remove());

  const banner = document.createElement('div');
  banner.className = 'core-block-banner';
  banner.innerHTML = `<span>${msg}</span>
    <button class="btn-aviso-mail" onclick="sendCoreAviso(${jsq(emailTerr)},${jsq(reg)},${jsq(imp)},${jsq(blockerLabel)},${jsq(blockerPat)})"><svg class="ic" aria-hidden="true"><use href="#i-mail"/></svg>Enviar aviso</button>`;

  // Insert at top of container
  container.insertBefore(banner, container.firstChild);
}

function sendCoreAviso(emailTerr, reg, imp, blockerLabel, blockerPat) {
  const to      = emailTerr || '';
  const subject = encodeURIComponent(`CORE pendiente bloquea análisis — ${reg}`);
  const body    = encodeURIComponent(
    `Estimado/a,\n\nSe informa que el análisis ${blockerLabel} (${blockerPat}) del registro ${reg} (Importador: ${imp}) tiene CORE/Factura pendiente de ingreso.\n\nEsta situación bloquea la realización de TDM y el registro de SPS de los análisis posteriores.\n\nPor favor gestionar el pago a la brevedad.\n\nSistema SAG · Cuarentena Vegetal ECA`
  );
  const mailto = `mailto:${to}?subject=${subject}&body=${body}`;
  window.open(mailto, '_blank');
}

// Hook sendCoreAviso into alert cards (sidebar + stage table)
