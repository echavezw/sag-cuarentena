# Seguimiento de actividades — «Seguimiento de muestreo» (stage-seguimiento): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:203-363. Las otras dos pestañas (Pendientes de registro, Programación de muestreo) son Prioridad 2; aquí solo «Muestreo y condiciones».

## 1. Pestañas (`_segTab(k)`, js/52-seguimiento-herramientas.js:931)
| Pestaña | Botón | Panel |
|---|---|---|
| Muestreo y condiciones (activa) | `#seg-tab-act` | `#seg-panel-act` |
| Pendientes de registro | `#seg-tab-pend` (llama `initPendientes()`) | `#seg-panel-pend` |
| Programación de muestreo | `#seg-tab-prog` | `#seg-panel-prog` |
`_segTab` oculta los botones de cabecera (`.sec-actions`) cuando la pestaña no es «act».

## 2. Barra superior y menús
Cabecera: «Hoja de terreno» → `_progHoja()` · «Actualizar» → `renderSeguimientoTabla()` · «Columnas» `#seg-colpick-btn` → `toggleSegColPicker()` (panel `#seg-colpick`: elegir columnas y agregar columnas de Detalle) · «Exportar» (menú): «Excel de la tabla» `descargarExcelSeguimiento()`, «Plan de muestreo…» `abrirPlanMuestreo()` · «Extraer confirmación CCAA» → `subirDocSeguimientoCCAA()`.
Chips rápidos (`_segRapido(this)`, clase `.chip-f.on`): Vencidos · Próximos 7 días · Este mes · Complementarios · Todos.
Barra de selección `#seg-sel-bar` (`#seg-sel-n` = cantidad): «Marcar muestra tomada» `confirmarSeguimientoBulk('muestreo')` · «Marcar cambio efectuado» `confirmarSeguimientoBulk('ccaa')` · «Solicitar cambio de condiciones» `enviarCambioCondicionesSeguimiento()` · «Etiquetas» `abrirEtiquetasMuestreoSeguimiento()`.
Filtros: `#seg-buscar` (texto: Res., Solicitud, importador, especie; `oninput`) · `#seg-anio` (Desde 2023 / Todos los años) · `#seg-analisis` (Todos, Virus, Hongo, Bacteria, Normal Fitopl./Entom./Nemat.) · `#seg-ocultar-cerradas` (casilla) · en el encabezado: `#seg-f-ccaa-desde/-hasta` (date), `#seg-f-estado-ccaa` (Todos, Vencida, Próxima, Pendiente, Solicitada, Confirmada, Sin fecha), `#seg-f-muestreo-desde/-hasta` (date), `#seg-f-estado-muestreo` (Todos, Vencido, Pendiente, Realizado, Sin fecha). Contador `#seg-count`.

## 3. Columnas de `#seg-tabla` (`#seg-thead-row`, `#seg-tbody`; una fila por Res. o Solicitud + tipo de análisis)
Una fila agrupa todas las especies de esa Res.+Análisis (especies unidas; fecha = primera no vacía del grupo). Celdas sin id propio; se identifican por `data-segcol`. Definición: `_SEG_COLS_BASE` (js/52:93).
| data-segcol | Encabezado | Contenido / control | Hoja Detalle |
|---|---|---|---|
| chk | (casilla) | `.seg-chk` con `data-idx/res/cond/c/an`; master `#seg-chk-all` (`toggleSegChkAll`) | — |
| res | Res./Sol. | mono; enlace `.lnk-reg` → `_rzAbrirRS(res, año, sol)` | Res., Solicitud, Fecha Res. |
| imp | Importador | texto | Importador |
| cub | Cubículo | centrado | Cubículo, Cubículo2 |
| esp | Especie | cursiva; tooltip con la lista; más insignia de complementario (`complHtml`) | Especie, Material |
| an | Análisis | insignia `_segBadgeAnalisis`: color por condición (Virus azul, Hongo violeta, Bacteria salmón, Normal gris) y punto de 6 px: relleno = CCAA efectuada, anillo = pendiente; sin punto si el muestreo ya se realizó | Análisis (`_condCodigoAnalisis`) |
| ccaaest | CCAA est. | fecha dd-mm-aaaa o «—» | Fecha estimada de CCAA |
| estccaa | Estado CCAA | insignia, ver sección 4 | + Fecha Real de CCAA, condición guardada |
| muestreoest | Muestreo est. | fecha o «—» | Fecha Estimada Muestreo |
| estmuestreo | Estado muestreo | insignia, ver sección 4 | + Fecha muestreo/Indexaje, Fecha de envío |
| x:<columna> | (nombre de la columna) | columnas extra del selector «Columnas», centradas, «—» si vacío | cualquier columna de Detalle |
Anchos: automáticos; redimensionables y guardados en localStorage `eca_seg_col_widths` (`_applySegColWidths`, `_initSegColResize`).

## 4. Cómo se calculan los estados (código en la sección 6)
`daysDiff(fecha)` = días hasta la fecha (negativo = ya pasó).
**Estado CCAA** (`_segEstadoCCAA`, js/46-seguimiento-actividades.js:57), en este orden:
1. Hay Fecha Real de CCAA → «Efectuado el dd-mm-aaaa», insignia *done*, kind `confirmada` (`checkable:false`: la acción «solicitar cambio» ya no aplica).
2. La condición guardada coincide con la requerida → «Solicitada dd-mm», *ok*, kind `solicitada`.
3. Sin fecha estimada → «—» gris, kind `sinfecha`.
4. d < 0 → «Vencida {d}d» *danger* (`vencida`); d ≤ 3 → «Próxima» *warn* (`proxima`); si no → «Pendiente» *warn* (`pendiente`).
**Estado muestreo** (`_segEstadoMuestreo`, js/46:80): real = Fecha muestreo/Indexaje **o** Fecha de envío (no se usa la casilla «Muestreada?»). Con real → «Realizado dd-mm-aaaa» *done*; sin estimada → «—»; d < 0 → «Vencido {n}d» *danger*; si no → «Pendiente» *warn*.
Colores de `_segBadge` (fondo/texto): ok #EAF3DE/#27500A · warn #FAEEDA/#854F0B · danger #FCEBEB/#791F1F · done #F1EFE8/#444441; píldora 12 px, radio 6, padding 2×8. Están en el JS, no en el CSS.

## 5. Fuera de las columnas y comportamientos
Estado vacío: fila única «No hay registros que coincidan con los filtros.» (colspan 99). «Ocultar cerradas» oculta los registros que `_condRegistroCerrado(r)` marca como cerrados (salvo los con muestreo complementario pendiente). Chips rápidos: Vencidos = CCAA vencida o muestreo vencido; Próximos 7 días / Este mes = fecha estimada abierta dentro del rango. Conservar: encabezado con filtros embebidos (los controles detienen la propagación del clic), redimensionado de columnas, selección múltiple con barra flotante, columnas extra persistentes.

## 6. Código fuente
`js/46-seguimiento-actividades.js:57-96`
```js
function _segEstadoCCAA(r, requerida) {
  const fechaISO = fmtD(r['Fecha estimada de CCAA']||'');
  const real = String(r['Fecha Real de CCAA']||'').trim();
  if (real) return { html: _segBadge('Efectuado el ' + fmtDisplay(real), 'done'), checkable: false, kind: 'confirmada',…
  const guardada = _condActualGuardada(r);
  if (guardada && guardada.label === requerida) {
    const diaMes = (guardada.fecha||'').split(' ')[0].split('-').slice(0,2).join('-');
    return { html: _segBadge('Solicitada ' + diaMes, 'ok'), checkable: true, kind: 'solicitada', fechaISO };
  }
  const est = String(r['Fecha estimada de CCAA']||'').trim();
  if (!est) return { html: '<span style="color:var(--g400)">—</span>', checkable: false, kind: 'sinfecha', fechaISO };
  const d = daysDiff(est);
  if (d === null) return { html: '<span style="color:var(--g400)">—</span>', checkable: false, kind: 'sinfecha', fechaI…
  if (d < 0) return { html: _segBadge('Vencida ' + d + 'd', 'danger'), checkable: true, kind: 'vencida', fechaISO };
  if (d <= 3) return { html: _segBadge('Próxima', 'warn'), checkable: true, kind: 'proxima', fechaISO };
  return { html: _segBadge('Pendiente', 'warn'), checkable: true, kind: 'pendiente', fechaISO };
}

// { html, kind, fechaISO }
// Se usa la FECHA REAL de muestreo, no el campo 'Muestreada?' — mismo criterio
// ya establecido en otra parte del sistema ("Muestra tomada" se determina por
// Fecha muestreo/Indexaje o Fecha de envío, no por la casilla Muestreada?,
// que no tiene input propio y queda desincronizada).
function _segEstadoMuestreo(r) {
  const fechaISO = fmtD(r['Fecha Estimada Muestreo']||'');
  const real = String(r['Fecha muestreo/Indexaje']||'').trim() || String(r['Fecha de envío']||'').trim();
  if (real) return { html: _segBadge('Realizado ' + fmtDisplay(real), 'done'), kind: 'realizado', fechaISO };
  const est = String(r['Fecha Estimada Muestreo']||'').trim();
  if (!est) return { html: '<span style="color:var(--g400)">—</span>', kind: 'sinfecha', fechaISO };
  const d = daysDiff(est);
  if (d === null) return { html: '<span style="color:var(--g400)">—</span>', kind: 'sinfecha', fechaISO };
  if (d < 0) return { html: _segBadge('Vencido ' + Math.abs(d) + 'd', 'danger'), kind: 'vencido', fechaISO };
  return { html: _segBadge('Pendiente', 'warn'), kind: 'pendiente', fechaISO };
}

// Especies de Material que corresponden a un grupo Res.+Análisis: una especie de
// Material corresponde si es igual a alguna especie del grupo, si es un híbrido
// que contiene a esa especie como progenitor, o si el grupo trae "Género spp."
// (entomológico) y la especie es de ese género. null si no hay Material o
// ninguna coincide (en ese caso se usa lo que trae Detalle).
```

`js/46-seguimiento-actividades.js:21-26`
```js
function _segBadgeAnalisis(nombreCanonico, condicion, estadoKindCCAA, estadoKindMuestreo, otraCondicionActiva) {
  const map = {
    'Virus':    ['#E6F1FB','#0C447C'],
    'Hongo':    ['#EEEDFE','#3C3489'],
    'Bacteria': ['#FAECE7','#993C1D'],
    'Normal':   ['#F1EFE8','#444441']
```

`js/52-seguimiento-herramientas.js:420-433`
```js
    const extraTds = _extras.map(h =>
      `<td data-segcol="${_segAttr('x:' + h)}" style="text-align:center">${_segEscHtml(_segValorExtra(f.rows, h)) || '—'}</td>`).join('');
    return `<tr>
      <td data-segcol="chk">${chk}</td>
      <td data-segcol="res" style="font-family:var(--mono)"><a href="#" class="lnk-reg" title="Abrir ficha" onclick="event.preventDefault();_rzAbrirR…
      <td data-segcol="imp">${f.importador||'—'}</td>
      <td data-segcol="cub" style="text-align:center">${f.cubiculo||'—'}</td>
      <td data-segcol="esp" style="font-style:italic" title="${(f.especieTxt||'').replace(/"/g,'&quot;')}">${f.especie||'—'}${f.complHtml||''}</td>
      <td data-segcol="an" style="text-align:center">${_segBadgeAnalisis(f.analisisCanonico, f.requerida, f.estCCAAKind, f.estMuestreoKind, f.otraCon…
      <td data-segcol="ccaaest" style="text-align:center">${f.ccaaEst}</td>
      <td data-segcol="estccaa" style="text-align:center">${f.estCCAAHtml}</td>
      <td data-segcol="muestreoest" style="text-align:center">${f.muestreoEst}</td>
      <td data-segcol="estmuestreo" style="text-align:center">${f.estMuestreoHtml}</td>${extraTds}
    </tr>`;
```
