# Etapa VI — Recuento Final (stage-6): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:1224-1274. Título «Recuento Final», subtítulo «Plantas finales con cobro estadía».

## 1. Pestañas
Una sola: «Plantas Finales» (`showTab(6,0)`) → `#t6-0` con la tabla `#plantas-tbl` (`#plantas-body`). La estadía antes tenía pestaña propia (hoy está dentro de esta tabla). Encabezado «6 / 7» en `.stage-nav`. Formulario de cierre (ids de `f6-*`): `f6-nrest`, `f6-frterm`, `f6-fent` (fecha de entrega), `f6-stat` (estado final), `f6-obs`, `f6-var-pend`, `f6-firma-resp`, `f6-firma-cargo`, `f6-firma-tel`, `f6-firma-email`.

## 2. Tabla `#plantas-tbl` (`renderCierreTabs`, js/30-sisveg.js:4027). Una fila por variedad de Material (índice `i`; `visIdx` = posición entre las filas visibles)
| # | Encabezado | Ancho | Control | id | Campo / hoja |
|---|---|---|---|---|---|
| 1 | Especie / Híbrido | auto | texto cursiva | — | Material: Especie |
| 2 | Variedad | auto | texto centrado 12 px gris («—» si vacío) | — | Material: Variedad |
| 3 | N° Plantas Estab. | auto | texto mono centrado («—» si no hay) | — | Material: N° Plantas Establ. |
| 4 | N° Plantas Finales | auto | `<input type="number">` 80 px mono, placeholder 0; `oninput`: `markDirty(6); calcPlantasTotal(); syncPfToEstadia()` | `pf-i` | Material: N° Plantas Finales |
| 5 | Entregar | 60 | casilla; `toggleFilaEntrega(i)`; tooltip «Incluir esta variedad en el conteo final y en el Acta de Entrega» | `pf-inc-i` | Material: Entregada Final (1/0) |
| 6 | N° SPS Estadía | auto | input mono; solo la fila 0 replica a todas (`replicarSPSEst`) | `est-sps-visIdx` | Detalle: SPS estadía |
| 7 | Aviso | 80 | solo fila 0: botón correo `enviarCorreoSPSEstadia()` + casilla `.est-aviso-icon` (`marcarAvisoSPSEstadia()`); insignia `badge-warn` «SPS de estadía emitida sin aviso al importador» | `est-aviso-0` (hidden), `est-aviso-icon-0`, `est-avpend-0` | Detalle: Fecha Aviso SPS Estadía |
| 8 | N° CORE Estadía | auto | input mono; fila 0 replica (`replicarCOREEst`) | `est-core-visIdx` | Detalle: CORE/Factura3 |
| 9 | Observaciones | auto | input | `pf-obs-i` | — |
Valor inicial de «Finales» (`nFinDisplay`): el guardado si existe; 0 si la variedad no fue recibida o no brotó; si no, el calculado (>0) o vacío. Estados vacíos (colspan 9, gris 12 px, centrado): «Cargando datos…» · «Complete la tabla de material en la Etapa I.»
La insignia de aviso aparece solo si hay N° SPS con dígitos, sin aviso y sin CORE.

## 3. Fuera de la tabla
Total de plantas (`calcPlantasTotal`), conteo y sincronización con la estadía (`syncPfToEstadia`), evaluación de recuento (`evaluarRecuento`) y la lógica de Entrega parcial (variedades desmarcadas). El estado final lo fija `f6-stat` / `Fecha Entrega` (ver `buildRows`, js/40-calendar.js:366).

## 4. Comportamientos a conservar
Replicación de SPS y CORE desde la fila 0; casilla «Entregar» por variedad (alimenta el Acta de Entrega y la entrega parcial); `markDirty(6)` al editar; `visIdx` = posición entre las filas visibles (la replicación SPS/CORE usa la fila visible 0).

## 5. Código fuente
`js/30-sisveg.js:4118-4150`
```js
    const nFinDisplay = hasSavedFin ? nFin : ((noRecibida || sinBrote) ? 0 : (nFin>0 ? nFin : ''));
    const nFinCell = '<input type="number" id="pf-'+i+'" value="'+nFinDisplay+'" placeholder="0"'
      +' style="font-family:var(--mono);text-align:center;width:80px" oninput="markDirty(6);calcPlantasTotal();syncPfToEstadia(…
    const incCell = '<input type="checkbox" id="pf-inc-'+i+'" '+(incChecked?'checked':'')
      +' onchange="toggleFilaEntrega('+i+')" title="Incluir esta variedad en el conteo final y en el Acta de Entrega">';
    tr.innerHTML=`
      <td style="font-style:italic;padding:5px 8px">${esc(e.especie)}</td>
      <td style="padding:5px 8px;text-align:center;font-size:12px;color:var(--g600)">${esc(e.variedad||'—')}</td>
      <td style="font-family:var(--mono);text-align:center;padding:5px 8px">${nEstab||'—'}</td>
      <td style="padding:4px 6px;text-align:center;vertical-align:middle">${nFinCell}</td>
      <td style="padding:4px 6px;text-align:center;vertical-align:middle">${incCell}</td>
      <td style="padding:5px 8px;text-align:center">
        <input id="est-sps-${visIdx}" value="${esc(loadedSpsEst)}" placeholder="N° SPS"
          style="font-family:var(--mono);text-align:center;width:100%"
          oninput="markDirty(6);${visIdx===0?'replicarSPSEst(this.value)':''}">
      </td>
      <td style="padding:5px 6px;text-align:center">${visIdx===0?`
        <input type="hidden" id="est-aviso-0" value="${esc(loadedAvisoEst)}">
        <div style="display:flex;align-items:center;justify-content:center;gap:6px">
          <button type="button" title="Redactar aviso por correo (Outlook)" onclick="enviarCorreoSPSEstadia()"
            style="border:none;background:transparent;cursor:pointer;font-size:15px;line-height:1;padding:2px;color:var(--g500,…
          <span class="est-aviso-icon" id="est-aviso-icon-0" onclick="marcarAvisoSPSEstadia()"
            title="${loadedAvisoEst?('Aviso enviado el '+new Date(loadedAvisoEst).toLocaleString('es-CL')):'Marcar aviso de SPS…
            style="cursor:pointer;display:inline-flex;align-items:center;justify-content:center;
            width:15px;height:15px;border:1.5px solid;border-radius:6px;font-size:12px;font-family:var(--serif);font-weight:600…
        </div>${(/\d/.test(String(loadedSpsEst||'')) && !loadedAvisoEst && !loadedCoreEst) ? '<span class="badge badge-warn" id…
      </td>
      <td style="padding:5px 8px;text-align:center">
        <input id="est-core-${visIdx}" value="${esc(loadedCoreEst)}" placeholder="N° CORE"
          style="font-family:var(--mono);text-align:center;width:100%"
          oninput="markDirty(6);${visIdx===0?'replicarCOREEst(this.value)':''}">
      </td>
      <td style="padding:4px 6px;text-align:center"><input id="pf-obs-${i}" placeholder="Observaciones..." oninput="markDirty(6…
```
