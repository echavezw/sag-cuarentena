// ══════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════
//  INVERNADERO GRID — renderInvernaderoGrid()
// ══════════════════════════════════════════════════════════════════
// ── RESUMEN DE DISPONIBILIDAD DE CUBÍCULOS ──
// Invernaderos activos para el conteo de disponibilidad — persistido en localStorage.
// Por defecto 2,3,6,7 (1, 4 y 5 no se usan actualmente, pero quedan disponibles para reactivar).
// Compartido por Alertas (Disponibilidad) y Capacidad.
function _getInvernaderosActivos() {
  if(window._invActivos) return window._invActivos;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('eca_inv_activos_v2')||'null'); } catch(e) {}
  window._invActivos = (saved && Array.isArray(saved)) ? saved : [2,3,6,7];
  return window._invActivos;
}
function _setInvernaderosActivos(arr) {
  window._invActivos = arr;
  try { localStorage.setItem('eca_inv_activos_v2', JSON.stringify(arr)); } catch(e) {}
}
function toggleInvernaderoActivo(inv) {
  const cur = _getInvernaderosActivos();
  const idx = cur.indexOf(inv);
  const next = idx >= 0 ? cur.filter(x=>x!==inv) : [...cur, inv].sort((a,b)=>a-b);
  _setInvernaderosActivos(next);
  // Re-render both the summary and the grid so they stay in sync
  if(window._cubMapSnapshot) renderCubDisponibilidad(window._cubMapSnapshot);
  renderInvernaderoGrid();
}

function renderCubDisponibilidad(cubMap) {
  const el = document.getElementById('al-disponibilidad-container');
  if (!el) return;

  const activos = _getInvernaderosActivos();
  const TOTAL_CUBICULOS = activos.length * 10;
  const ocupados = [];
  const disponibles = [];
  const todosCubiculos = [];

  activos.forEach(inv => {
    for (let n = 1; n <= 10; n++) {
      const cubId = `${inv}.${n}`;
      const entries = cubMap[cubId];
      todosCubiculos.push(cubId);
      // Un cubículo cuenta como OCUPADO solo si tiene al menos una entrada que NO esté
      // entregada. Si todas las entradas son entregadas (badge "Entregada" en la ficha,
      // dentro del período de gracia), el cubículo se considera DISPONIBLE — sigue
      // mostrando el badge informativo, pero ya no bloquea el espacio.
      const tieneOcupanteReal = entries && entries.some(e => e.compl || !(e.entregada && toSafeDate(e.entregada)));
      if (tieneOcupanteReal) ocupados.push(cubId);
      else disponibles.push(cubId);
    }
  });

  const pctOcupado = TOTAL_CUBICULOS ? Math.round((ocupados.length / TOTAL_CUBICULOS) * 100) : 0;

  const invChips = [1,2,3,4,5,6,7].map(inv => {
    const isOn = activos.includes(inv);
    return `<button onclick="toggleInvernaderoActivo(${inv})"
      style="font-size:12px;padding:3px 9px;border-radius:10px;cursor:pointer;font-weight:600;
        border:1px solid ${isOn?'var(--gd)':'var(--g200)'};
        background:${isOn?'var(--gold-bg)':'var(--g50)'};
        color:${isOn?'var(--inkv)':'var(--g400)'}"
      title="${isOn?'Clic para excluir del conteo':'Clic para incluir en el conteo'}">
      Invernadero ${inv}${isOn?'':' (excluido)'}
    </button>`;
  }).join('');

  el.innerHTML = `
    <div style="background:var(--wh);border:1px solid var(--g100);border-radius:var(--r);padding:14px 18px">
      <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-bottom:10px">
        <div style="font-size:13px;font-weight:700;color:var(--inkv);font-family:var(--serif)">
          Disponibilidad de Cubículos
        </div>
        <div style="display:flex;gap:14px;font-size:12px;margin-left:auto">
          <span><strong style="color:#0A1628">${ocupados.length}</strong> ocupados</span>
          <span><strong style="color:var(--ok)">${disponibles.length}</strong> disponibles</span>
          <span style="color:var(--g400)">de ${TOTAL_CUBICULOS} totales (${pctOcupado}% ocupado)</span>
        </div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
        ${invChips}
      </div>
      <div style="height:6px;border-radius:6px;background:var(--ok-bg);overflow:hidden;margin-bottom:10px">
        <div style="height:100%;width:${pctOcupado}%;background:#0A1628;border-radius:6px"></div>
      </div>
      <div style="font-size:12px;color:var(--g600);margin-bottom:5px;font-weight:600">Todos los cubículos:</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px">
        ${todosCubiculos.map(c => {
          const occ = (cubMap[c] || []).filter(e => e.compl || !(e.entregada && toSafeDate(e.entregada)));
          const libre = !occ.length;
          const _hoy = new Date(); _hoy.setHours(0,0,0,0);
          const venc = !libre && occ.some(e => !e.compl && toSafeDate(e.lev) && toSafeDate(e.lev) < _hoy);
          const bg = libre ? 'var(--ok-bg)' : venc ? 'var(--err)' : '#0A1628';
          const fg = libre ? 'var(--ok)' : '#fff';
          const bd = libre ? 'var(--ok-bd)' : venc ? 'var(--err)' : '#0A1628';
          const tt = libre ? 'Disponible' : occ.map(e => e.reg + (e.compl ? ' · análisis complementario pendiente' : '')).join('\n') + (venc ? '\nLevantamiento vencido' : '');
          return `<span title="${String(tt).replace(/"/g,'&quot;')}" style="font-family:var(--mono);font-size:12px;padding:3px 7px;border-radius:6px;
            background:${bg};color:${fg};border:1px solid ${bd}">${c}</span>`;
        }).join('')}
      </div>
    </div>`;
}

function renderInvernaderoGrid() {
  const cc = document.getElementById('al-cards-container');
  if (!cc) return;

  // Normalize helper — defined here so it's available throughout the function
  const norm2 = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');

  // Build map: cubículo → [{ reg, imp, especies:[{esp, variedades:[]}], alerts[] }]
  const cubMap = {};
  const seenReg = new Set();

  gsData.forEach(row => {
    const _cplRow = typeof _complFilaPendiente === 'function' && _complFilaPendiente(row);
    if (!isActive(row) && !_cplRow) return;
    const cub  = String(row['Cubículo'] || row['Cubiculo'] || '').trim();
    const cub2 = String(row['Cubículo2'] || row['Cubiculo2'] || '').trim();
    if (!cub) return;
    const key = regLabel(row);
    const cubs = [cub, ...(cub2 && cub2 !== cub ? [cub2] : [])];

    cubs.forEach(cubId => {
    if (!cubMap[cubId]) cubMap[cubId] = [];
    let entry = cubMap[cubId].find(e => e.key === key);
    const rowEntregada  = String(row['Entregada'] || '').trim();
    const rowTerminada  = String(row['Terminada'] || '').trim();
    const rowLiberada   = String(row['Liberada'] || '').trim();
    if (!entry) {
      entry = {
        key,
        reg: key,
        imp: String(row['Importador'] || '').trim(),
        origen: String(row['Origen'] || '').trim(),
        fechaEst: String(row['Fecha de Ingreso'] || '').trim(),
        entregada: rowEntregada,
        terminada: rowTerminada,
        liberada:  rowLiberada,
        resTermino: String(row['Res. Término'] || '').trim(),
        fechaResT: String(row['Fecha Res.4'] || '').trim(),
        aFirma: String(row['A Firma Res. Termino'] || '').trim(),
        cub2: cub2 || '',
        lev: String(row['Fecha aprox. Levant.'] || '').trim(),
        compl: false,
        especies: {},
        alerts: []
      };
      cubMap[cubId].push(entry);
    } else {
      // CONSOLIDACIÓN ENTRE FILAS DEL MISMO REGISTRO:
      // Un registro puede tener decenas de filas (una por análisis). El estado real
      // de Entregada/Terminada/Liberada debe ser el mismo en todas, pero si por algún
      // motivo una fila quedó vacía y otra con dato, priorizamos la fila que SÍ tiene
      // un valor explícito por sobre una entrada que se creó vacía, y viceversa:
      // si la entrada ya tiene un valor pero esta fila está vacía, NO lo borramos
      // (evita que una fila parcialmente guardada apague un estado real).
      // Mantenemos el primer valor no vacío encontrado entre todas las filas del registro.
      if (!entry.entregada && rowEntregada) entry.entregada = rowEntregada;
      if (!entry.terminada && rowTerminada) entry.terminada = rowTerminada;
      if (!entry.liberada && rowLiberada) entry.liberada = rowLiberada;
    }

    if (_cplRow) entry.compl = true;
    if (!entry.lev && row['Fecha aprox. Levant.']) entry.lev = String(row['Fecha aprox. Levant.']).trim();
    // Collect especie + variedad from this row
    const esp = String(row['Especie'] || '').trim();
    const varRaw = String(row['Variedades'] || row['Variedad'] || '').trim();
    if (esp) {
      if (!entry.especies[esp]) entry.especies[esp] = new Set();
      if (varRaw) {
        // Variedades may be comma-separated
        varRaw.split(/[,;]/).map(v => v.trim()).filter(Boolean)
              .forEach(v => entry.especies[esp].add(v));
      }
    }
    }); // end cubs.forEach
  });

  // Attach alerts to each cubículo entry (including cub2)
  _alerts.forEach(a => {
    if (!a.cub) return;
    // Primary cubículo
    [a.cub, a.cub2].filter(Boolean).forEach(cubId => {
      const entries = cubMap[cubId];
      if (!entries) return;
      const entry = entries.find(e => e.key === a.key) || entries[0];
      if (entry && !entry.alerts.find(x => x === a)) entry.alerts.push(a);
    });
  });

  // Expose cubMap globally for the disponibilidad summary panel
  window._cubMapSnapshot = cubMap;
  renderCubDisponibilidad(cubMap);

  // Determine worst severity per cubículo entry
  function worstSev(alerts) {
    if (alerts.some(a => a.severity === 'vencido'))   return 'r';
    if (alerts.some(a => a.severity === 'proximo'))   return 'o';
    if (alerts.some(a => a.severity === 'pendiente')) return 'b';
    return '';
  }

  // Build HTML
  let html = '';
  const currentYear = new Date().getFullYear();

  const _invActivosGrid = _getInvernaderosActivos();
  for (const inv of _invActivosGrid) {
    // Check if this invernadero has any data
    const allCubs = [];
    for (let n = 1; n <= 10; n++) {
      allCubs.push(`${inv}.${n}`);
    }
    const hasData = allCubs.some(c => cubMap[c] && cubMap[c].length);

    const collapsed = [1,4,5].includes(inv);
    html += `<div class="inv-section" id="inv-section-${inv}">
      <div class="inv-title" onclick="toggleInv(${inv})">
        Invernadero ${inv}
        <span>${allCubs.filter(c => cubMap[c] && cubMap[c].length).length} cubículos ocupados</span>
        <span class="inv-toggle${collapsed ? ' collapsed' : ''}">▼</span>
      </div>
      <div class="inv-rows${collapsed ? ' collapsed' : ''}" id="inv-rows-${inv}">`;

    // Row 1: odd (1,3,5,7,9)
    // Row 2: even (2,4,6,8,10)
    for (const rowNums of [[1,3,5,7,9],[2,4,6,8,10]]) {
      html += `<div class="inv-row">`;
      rowNums.forEach(n => {
        const cubId = `${inv}.${n}`;
        const entries = cubMap[cubId] || [];

        if (!entries.length) {
          html += `<div class="cub-card available">
            <div class="cub-top-right"><span class="cub-num">${cubId}</span></div>
            <div class="cub-available-label">Disponible</div>
          </div>`;
          return;
        }

        // Occupied — may have multiple registros
        // Si hay más de un registro para este cubículo y alguno NO está entregado,
        // mostrar SOLO los no entregados — una nueva cuarentena asignada al mismo
        // cubículo reemplaza inmediatamente a cualquier entrega anterior en la ficha,
        // sin importar el período de gracia de 30 días (ese período solo aplica
        // cuando NO hay un ocupante nuevo todavía).
        const entregadosFlag = e => !!(e.entregada && toSafeDate(e.entregada));
        const activeEntries = entries.filter(e => !entregadosFlag(e));
        const entriesToShow = activeEntries.length ? activeEntries : entries;

        const sev = worstSev(entriesToShow.flatMap(e => e.alerts));
        const borderCls = sev ? `has-alert-${sev}` : '';

        let inner = '';
        entriesToShow.forEach((entry, ei) => {
          if (ei > 0) inner += `<hr class="cub-sep">`;

          // Check if this entry is in delivered grace period
          const isDelivered = !!entry.entregada && !!toSafeDate(entry.entregada);

          // Build especies list with variety counts
          const especiesArr = Object.entries(entry.especies || {});
          let espHtml = '';

          // Abbreviate genus
          function abbrevGenus(name) {
            if (!name) return name;
            return name
              .replace(/\bPrunus spp\.?/gi, 'Prunus spp.')
              .replace(/\bPrunus\b/g, 'P.')
              .replace(/\bMalus\b/g, 'M.')
              .replace(/\bVitis\b/g, 'V.')
              .replace(/\bCitrus\b/g, 'C.')
              .replace(/\bActinidia\b/g, 'A.')
              .replace(/\bPyrus\b/g, 'Py.')
              .replace(/\bFragaria\b/g, 'F.');
          }

          // Normalize hybrid: sort both sides of × / x alphabetically
          function normalizeHybrid(name) {
            const sep = name.match(/\s[×x]\s/);
            if (!sep) return name;
            const parts = name.split(/\s[×x]\s/).map(s => s.trim()).sort();
            return parts.join(' × ');
          }

          // Determine if this record has reached a final state (Liberada/Terminada/Entregada)
          // Uses entry-level fields (available here) instead of outer isAny* vars (declared later)
          const _entTerm = norm2(entry.terminada||'');
          const _entLib  = norm2(entry.liberada||'');
          const _entDel  = !!(entry.entregada && toSafeDate(entry.entregada));
          const isFinalState = _entDel
            || _entTerm === 'si' || _entTerm === 'sí' || _entTerm === 'terminada'
            || _entLib  === 'si' || _entLib  === 'sí' || _entLib  === 'liberada';

          let sourceEsps; // { espNorm → Set<variedad> }

          if (_matData.length) {
            // Find Material rows for this registration
            const regKey = entry.key;
            const resPart = regKey.match(/Res\.\s*(\d+)\s*\/\s*(\d+)/);
            const solPart = regKey.match(/\|sol:(.+)$/);
            const matRows = _matData.filter(m => {
              if (resPart) return String(m['Res.']||'').trim() === resPart[1];
              if (solPart) return !String(m['Res.']||'').trim() && String(m['Solicitud']||'').trim() === solPart[1];
              return false;
            });
            sourceEsps = {};
            // Liberado/Terminado/Entregado → N° Plantas Finales (lo que sobrevivió)
            // Activo → Cant. Real (lo que llegó)
            let useRows;
            if (isFinalState) {
              const finRows = matRows.filter(m => parseFloat(String(m['N° Plantas Finales']||'').replace(',','.')) > 0);
              useRows = finRows.length ? finRows : matRows;
            } else {
              const realRows = matRows.filter(m => parseFloat(String(m['Cant. Real']||'').replace(',','.')) > 0);
              useRows = realRows.length ? realRows : matRows;
            }
            useRows.forEach(m => {
              const esp = String(m['Especie']||'').trim();
              const varRaw = String(m['Variedad']||m['Variedades']||'').trim();
              if (!esp) return;
              const key = normalizeHybrid(esp);
              if (!sourceEsps[key]) sourceEsps[key] = new Set();
              if (varRaw) varRaw.split(/[,;]/).map(v=>v.trim()).filter(Boolean).forEach(v=>sourceEsps[key].add(v));
            });
            if (!Object.keys(sourceEsps).length) sourceEsps = null;
          }

          // Fallback: use gsData-derived especies (Etapa III Detalle)
          if (!sourceEsps) {
            sourceEsps = {};
            especiesArr.forEach(([esp, vars]) => {
              const key = normalizeHybrid(esp.trim());
              if (!sourceEsps[key]) sourceEsps[key] = { esp: key, vars: new Set() };
              else if (!sourceEsps[key].vars) sourceEsps[key].vars = new Set();
              vars.forEach(v => sourceEsps[key].vars.add(v));
            });
            // normalize structure: ensure all entries have .vars Set
            Object.keys(sourceEsps).forEach(k => {
              if (sourceEsps[k] instanceof Set) sourceEsps[k] = { esp: k, vars: sourceEsps[k] };
              if (!sourceEsps[k].vars) sourceEsps[k].vars = new Set();
            });
          } else {
            // normalize sourceEsps from _matData path into { esp, vars } objects
            const normalized = {};
            Object.entries(sourceEsps).forEach(([k, vars]) => {
              normalized[k] = { esp: k, vars };
            });
            sourceEsps = normalized;
          }

          if (Object.keys(sourceEsps).length) {
            espHtml = Object.values(sourceEsps).map(({ esp, vars }) => {
              const nVars = vars.size;
              const label = abbrevGenus(esp);
              return `<div class="cub-esp">${label}${nVars ? ` <span class="cub-esp-var">(${nVars} var.)</span>` : ''}</div>`;
            }).join('');
          } else {
            espHtml = `<div class="cub-esp" style="color:var(--g300)">—</div>`;
          }

          const worstTag = entry.alerts.length ? 
            (entry.alerts.find(a=>a.severity==='vencido') || 
             entry.alerts.find(a=>a.severity==='proximo') || 
             entry.alerts[0]).tag : '';
          const isCritical = entry.alerts.some(a => a.severity === 'vencido' && a.days !== null && Math.abs(a.days) > 30);
          // Format dates
          const fmtDate = s => {
            const d = toSafeDate(s);
            return d ? d.toLocaleDateString('es-CL', {day:'2-digit', month:'short', year:'numeric'}) : '';
          };
          const fechaEstFmt = fmtDate(entry.fechaEst);
          const fechaEntFmt = fmtDate(entry.entregada);
          const fechaResTFmt = fmtDate(entry.fechaResT);

          // Check if terminada (not delivered)
          const isTerminada = (() => {
            const t = String(entry.terminada||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
            return (t === 'si' || t === 'sí' || t === 'terminada') && !isDelivered;
          })();

          if (isTerminada) {
            inner += `<div onclick="goStageFromAlert('${entry.key.replace(/'/g,"\'")}','RES. TÉRMINO')">
              <div class="cub-reg">${entry.reg}</div>
              <div class="cub-imp">${entry.imp || '—'}</div>
              <div class="cub-delivered-info" style="margin-top:4px">
                ${entry.resTermino ? `<div class="cub-delivered-res">Res. Término ${entry.resTermino}${fechaResTFmt ? ' / ' + fechaResTFmt : ''}</div>` : ''}
              </div>
              ${espHtml}
            </div>`;
            return;
          }

          const isLiberada = (() => {
            const l = norm2(entry.liberada||'');
            return (l === 'si' || l === 'sí' || l === 'liberada') && !isDelivered && !isTerminada;
          })();

          if (isLiberada) {
            const _afLib = norm2(entry.aFirma||'');
            const firmaTextoLib = _afLib === 'pendiente envio a firma' || _afLib === 'pendiente envío a firma'
              ? 'Pdte. Envío Firma Res. Término'
              : _afLib === 'enviado a firma' ? 'Enviado a Firma Res. Término'
              : _afLib === 'firmada' ? 'Con Firma' : '';
            inner += `<div onclick="goStageFromAlert('${entry.key.replace(/'/g,"\'")}','LIBERACIÓN')">
              <div class="cub-reg">${entry.reg}</div>
              <div class="cub-imp">${entry.imp || '—'}</div>
              <div class="cub-delivered-info" style="margin-top:4px">
                ${firmaTextoLib ? `<div style="font-size:12px;color:var(--g600);font-weight:500;margin-bottom:2px">${firmaTextoLib}</div>` : ''}
                ${entry.resTermino ? `<div class="cub-delivered-res">Res. Término ${entry.resTermino}${fechaResTFmt ? ' / ' + fechaResTFmt : ''}</div>` : ''}
              </div>
              ${espHtml}
            </div>`;
            return;
          }

          if (isDelivered) {
            // Format fecha entrega as "XX de mes de YYYY"
            const fechaEntLarga = (() => {
              const d = toSafeDate(entry.entregada);
              if (!d) return entry.entregada;
              return d.toLocaleDateString('es-CL', {day:'numeric', month:'long', year:'numeric'});
            })();
            const fechaResTLarga = (() => {
              const d = toSafeDate(entry.fechaResT);
              if (!d) return entry.fechaResT;
              return d.toLocaleDateString('es-CL', {day:'numeric', month:'long', year:'numeric'});
            })();

            inner += `<div onclick="goStageFromAlert('${entry.key.replace(/'/g,"\'")}','${worstTag}')">
              <div class="cub-reg" style="padding-right:60px">${entry.reg}</div>
              <div class="cub-imp">${entry.imp || '—'}</div>
              <div class="cub-delivered-info" style="margin-top:4px">
                ${entry.resTermino ? `<div class="cub-delivered-res">Res. Término ${entry.resTermino}${fechaResTLarga ? ' / ' + fechaResTLarga : ''}</div>` : ''}
                ${fechaEntLarga ? `<div class="cub-delivered-date">Fecha de Entrega: ${fechaEntLarga}</div>` : ''}
              </div>
              ${espHtml}
            </div>`;
            return; // skip alerts for delivered entries
          }

          // Firma Res. Término status text (plain text, not badge)
          const _af = norm2(entry.aFirma||'');
          const firmaTexto = _af === 'pendiente envio a firma' || _af === 'pendiente envío a firma'
            ? 'Pdte. Envío Firma Res. Término'
            : _af === 'enviado a firma'
            ? 'Enviado a Firma Res. Término'
            : _af === 'firmada'
            ? 'Con Firma'
            : '';
          const firmaHtml = firmaTexto
            ? `<div style="font-size:12px;color:var(--g600);margin-top:2px;font-weight:500">${firmaTexto}</div>`
            : '';

          inner += `<div onclick="goStageFromAlert('${entry.key.replace(/'/g,"\'")}','${worstTag}')">
            <div class="cub-reg">${entry.reg}</div>
            <div class="cub-imp">${entry.imp || '—'}</div>
            <div class="cub-meta">
              ${entry.origen ? `<span>${entry.origen}</span>` : ''}
              ${entry.origen && fechaEstFmt ? `<span class="cub-meta-sep">·</span>` : ''}
              ${fechaEstFmt ? `<span>Est. ${fechaEstFmt}</span>` : ''}
              ${entry.cub2 ? `<span class="cub-meta-sep">·</span><span style="font-weight:600;color:var(--inkv)">+ Cub. ${entry.cub2}</span>` : ''}
            </div>
            ${firmaHtml}
            ${espHtml}`;

          if (entry.alerts.length) {
            inner += `<div class="cub-alerts">`;
            entry.alerts.forEach(a => {
              const ac = a.severity === 'vencido' ? 'cap-r' : a.severity === 'proximo' ? 'cap-o' : 'cap-b';
              // Positive days = overdue (vencido), negative = days remaining (próximo)
              // Cuarentena 12M antes del mes 10: cuenta regresiva en meses en vez de días
              const dstr = (a.monthsLeft != null)
                ? `-${a.monthsLeft}m`
                : (a.days !== null
                  ? (a.days <= 0 ? `+${Math.abs(a.days)}d` : `-${a.days}d`)
                  : '');
              const blinkCls = (a.severity === 'vencido' && a.days !== null && Math.abs(a.days) > 30) ? ' pill-blink' : '';
              inner += `<div class="cub-alert-pill ${ac}${blinkCls}">
                <span style="overflow:hidden;text-overflow:ellipsis">${a.tag}</span>
                ${dstr ? `<span class="cub-days">${dstr}</span>` : ''}
              </div>`;
            });
            inner += `</div>`;
          } else {
            inner += `<div style="font-size:11px;color:var(--g300);margin-top:4px;font-style:italic">Sin alertas</div>`;
          }
          inner += `</div>`;
        });

        // CORRECCIÓN: debe evaluarse sobre entriesToShow (lo que realmente se muestra),
        // no sobre 'entries' completo — de lo contrario una entrega vieja (817/818)
        // sigue marcando la card como entregada aunque haya un ocupante nuevo activo (5071).
        const isAnyDelivered  = entriesToShow.some(e => e.entregada && toSafeDate(e.entregada));
        const isAnyTerminada  = !isAnyDelivered && entriesToShow.some(e => {
          const t = norm2(e.terminada);
          return t === 'si' || t === 'si' || t === 'terminada';
        });
        const isAnyLiberada   = !isAnyDelivered && !isAnyTerminada && entriesToShow.some(e => {
          const l = norm2(e.liberada);
          return l === 'si' || l === 'liberada';
        });
        const isAnyCritical   = entriesToShow.some(e => e.alerts.some(a => a.severity === 'vencido' && a.days !== null && Math.abs(a.days) > 30));
        const cardExtraCls = isAnyDelivered  ? 'occupied delivered'
          : isAnyTerminada  ? 'occupied terminada'
          : isAnyLiberada   ? 'occupied liberada'
          : sev ? `occupied ${borderCls}${isAnyCritical ? ' critical-blink' : ''}`
          : 'occupied';
        const delivBadgeHtml = isAnyDelivered  ? '<span class="cub-delivered-badge">✓ Entregada</span>'
          : isAnyTerminada  ? '<span class="cub-terminada-badge">● Terminada</span>'
          : isAnyLiberada   ? '<span class="cub-liberada-badge">◆ Liberada</span>' : '';
        html += `<div class="cub-card ${cardExtraCls}">
          <div class="cub-top-right">
            ${delivBadgeHtml}
            <span class="cub-num">${cubId}</span>
          </div>
          ${inner}
        </div>`;
      });
      html += `</div>`; // inv-row
    }
    html += `</div>`; // inv-rows
    html += `</div>`; // inv-section
  }

  cc.innerHTML = html;
}
