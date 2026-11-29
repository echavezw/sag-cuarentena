# Etapa V — Cobro SPS / CORE (stage-5): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:1165-1218. Título «Cobro SPS / CORE», subtítulo «Cobro por análisis y por estadía en ECA».

## 1. Pestañas (`showTab(5,idx)`)
| Pestaña | Botón | Panel / contenedor |
|---|---|---|
| Cobro Análisis (activa) | `showTab(5,0)` | `#t5-0`: tabla `#cobro-tbl` (`#cobro-thead-row`, `#cobro-body`) |
| Estimación Análisis | `showTab(5,1);renderEstimacionCobro()` | `#t5-1`: `#estimacion-cobro-body` |

## 2. Tabla de cobro (`renderCobroTabs`, js/30-sisveg.js:3438; fila `makeCobroRow(key,i,r,nAn)`, :3512)
Por cada tipo de análisis (V, H, B, F, E, N) hay una **fila de grupo** (`<td colspan="8">` con el nombre del tipo), luego sus filas y una **fila total** (`#cobro-total-nan-KEY`, «Total» + suma de N° An.). Vacío: fila única «Complete análisis en la Etapa IV.» (colspan 8, gris). Encabezado: `<th data-cobro-col="…">` (anchos por CSS/redimensionado).
| data-cobro-col | Encabezado | Control | id de la celda (KEY = V/H/B/F/E/N, i = fila) | Hoja Detalle |
|---|---|---|---|---|
| chk | (casilla) | checkbox oculto `.cobro-row-chk` con ícono propio | `data-key`, `data-idx` | — |
| mu | Muestreo | texto; clase `cb-mu` (+`cb-mu-n` si es muestreo nuevo); tooltip; `*` si la fecha es estimada | `cobro-mu-KEY-i` | fecha de muestreo del análisis (`_cobroMuKey`) |
| plaga | Patógeno / plaga | texto con tooltip «especie · patógeno» (`.cb-pat`) + hidden | `cobro-pat-KEY-i` | Especie, Patógenos |
| nan | N° An. | `<input type="number" class="cb-nan">` | `cobro-nan-KEY-i` | calculado (`nAn`) |
| sps | N° SPS | `<input class="cb-in" placeholder="N° SPS">` + botón `.cb-na` «no se cobra» → `abrirNoCobroSPS(KEY,i)` (se guarda «N/A — motivo») | `cobro-sps-KEY-i`, `cobro-na-KEY-i` | SPS análisis |
| aviso | Aviso | hidden + casilla `.cobro-aviso-icon` (`marcarAvisoSPS(KEY,i)`) + botón correo `.cb-mail` (redacta en Outlook) | `cobro-aviso-KEY-i`, `cobro-aviso-icon-KEY-i`, `cobro-mail-KEY-i` | Fecha Aviso SPS |
| core | N° CORE | `<input class="cb-in" placeholder="N° CORE">` | `cobro-core-KEY-i` | CORE/Factura |
| estado | Estado | `<span class="badge …">` | `cobro-status-KEY-i` | calculado |
**Estado** (`updateCobroStatus`, js/30:3914): «No se cobra» [ok] · «Cobrado» [ok] (SPS + CORE válido) · «Cobrado s/CORE» [ok] · «Sin CORE» [warn] (hay SPS) · «Sin SPS» [warn] (hay CORE) · «Sin pago» [err].
Diálogo «No cobrar SPS de análisis» (`.win`): motivos por radio + «Detalle (oficina u observación)» + «Aplicar N/A».

## 3. Pestaña «Estimación Análisis» (`renderEstimacionCobro`, js/30:2997)
Una tarjeta por tipo de análisis (Virológico, Micológico, Bacteriológico, Fitoplasma, Entomológico, Nematológico) con tabla `.tbl`: **Especie** (cursiva) | **Patógeno / Plaga** (más insignia «extra» si es obligatoria extra; estilo propio si hay sinonimia) | **N° Análisis Est.** (110 px, mono, negrita) | casilla (38 px, ícono `estim-chk-icon`). Fila de subtotal por tipo y, al final, **Total general** `#estim-grand-total` (mono 16 px, peso 800). Plagas siempre incluidas: Xylella fastidiosa, Plum Pox Virus, Candidatus Liberibacter, Erwinia amylovora; el resto según zona de origen (`zonaDeOrigen` → `PLAGAS_LOOKUP`; si no se reconoce, zona CE).
Cajas bajo la tabla: **roja** (fondo #FDECEC, borde #F5C2C4, texto #8A1015) «variedades perdidas: no brotaron (brotadas vigentes = 0)»; **ámbar** (#FFFBEB / #FDE68A / #92400E) «Sin brotación registrada — se cobran (n)»; bloque de complementarios (`_estimComplementariosHtml`).
Vacíos (centrados, gris, 12 px): «Cargue un registro primero.» · «Sin variedades con Cant. Real registrada en Etapa III.» · «Ninguna variedad brotó: no hay análisis que estimar.»

## 4. Comportamientos a conservar
Tabla agrupada por tipo con filas de grupo y total; cálculo de estado en vivo al editar SPS/CORE; N/A con motivo; casilla de aviso + correo; redimensionado de columnas; la Estimación se recalcula al entrar a la pestaña.

## 5. Código fuente
`js/30-sisveg.js:3512-3573`
```js
function makeCobroRow(key, i, r, nAn) {
    <td style="text-align:center;padding:4px 6px">
      <label style="cursor:pointer;display:flex;align-items:center;justify-content:center"
        onclick="toggleCobroChk(this.querySelector('.cobro-chk-icon'))">
        <input type="checkbox" class="cobro-row-chk" data-key="${key}" data-idx="${i}" style="display:none">
        <span class="cobro-chk-icon" style="display:inline-flex;align-items:center;justify-content:center;
          width:15px;height:15px;border:1.5px solid var(--g300,#b0b8c4);border-radius:6px;
          background:#fff;font-size:12px;font-weight:600;color:transparent;transition:all .15s">✓</span>
      </label>
    </td>
    <td class="cb-mu${r._muNuevo ? ' cb-mu-n' : ''}" id="cobro-mu-${key}-${i}" data-mu="${esc(_cobroMuKey(r))}" title="${esc…
    <td class="cb-pat" title="${esc(esp + (esp && pat ? ' · ' : '') + pat)}">
      <input type="hidden" id="cobro-pat-${key}-${i}" value="${esc(pat)}">
      ${esp ? `<i>${esc(_cobroEspCorta(esp))}</i>${pat ? ' · ' : ''}` : ''}${esc(pat) || (esp ? '' : '<span style="color:#94…
      ${r.compl ? `<div style="margin-top:2px">${_vchipHtml(r.var_an, true)}</div>` : ''}
    </td>
    <td style="text-align:center;padding:4px 2px">
      <input type="number" class="cb-nan" id="cobro-nan-${key}-${i}" value="${escA(nAn)}" title="N° de análisis"
        oninput="updateCobroTotal(${jsq(key)})">
    </td>
    <td style="text-align:center;padding:4px 6px">
      <input class="cb-in" id="cobro-sps-${key}-${i}" value="${esc(r.sps||'')}" placeholder="N° SPS"
        oninput="updateCobroTotal(${jsq(key)});updateCobroStatus(this.closest('tr'));autoFitInput(this)">
      <button type="button" class="cb-na" id="cobro-na-${key}-${i}" onclick="abrirNoCobroSPS(${jsq(key)},${i})"
        title="Marcar como no cobrable (análisis interno, ya analizada en otra oficina, etc.)">N/A</button>
    </td>
    <td style="text-align:center;padding:4px 6px">
      <input type="hidden" id="cobro-aviso-${key}-${i}" value="${esc(r.aviso||'')}">
      <div class="cb-av">
        <span class="cobro-aviso-icon" id="cobro-aviso-icon-${key}-${i}" onclick="marcarAvisoSPS(${jsq(key)},${i})"
          title="${esc(avisoTitle)}"
          style="cursor:pointer;display:inline-flex;align-items:center;justify-content:center;
          width:15px;height:15px;border:1.5px solid;border-radius:6px;${avisoStyle};
          font-size:12px;font-weight:600;transition:all .15s">✓</span>
        <button type="button" class="cb-mail" id="cobro-mail-${key}-${i}" title="Redactar aviso por correo (Outlook)"
          onclick="enviarCorreoSPS(${jsq(key)},${i})"><svg class="ic" aria-hidden="true"><use href="#i-mail"/></svg></button>
      </div>
      ${typeof _spsCobroBadge==='function' ? _spsCobroBadge(r,'AN') : ''}
    </td>
    <td style="text-align:center;padding:4px 6px">
      <input class="cb-in" id="cobro-core-${key}-${i}" value="${esc(r.core||'')}" placeholder="N° CORE"
        oninput="updateCobroTotal(${jsq(key)});updateCobroStatus(this.closest('tr'));autoFitInput(this)">
    </td>
    <td style="text-align:center;padding:4px 6px">
      <span class="badge" id="cobro-status-${key}-${i}"></span>
    </td>`;
  updateCobroStatus(tr);
  return tr;
}

```

`js/30-sisveg.js:3926-3933`
```js
  let cls, txt;
  if(noCobro)                    { cls='badge-ok';   txt='No se cobra'; }
  else if(hasSps && hasCoreOk)   { cls='badge-ok';   txt='Cobrado'; }
  else if(hasSps && hasCoreSC)   { cls='badge-ok';   txt='Cobrado s/CORE'; }
  else if(hasSps)                { cls='badge-warn'; txt='Sin CORE'; }
  else if(coreVal)               { cls='badge-warn'; txt='Sin SPS'; }
  else                           { cls='badge-err';  txt='Sin pago'; }
  badge.className = 'badge ' + cls; badge.textContent = txt;
```
