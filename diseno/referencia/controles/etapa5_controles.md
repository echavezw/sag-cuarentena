# Etapa V · Cobro y Análisis: inventario de controles (`#stage-5`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 1168). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa5_referencia.md` o en el código fuente indicado allí.

## Contenedor y pestañas
- Contenedor: `<div class="stage v3-cob" id="stage-5">` (la clase `active` la pone `goStage(n)`).
- Botones de pestaña (`showTab` busca `#stage-5 .tab` y `#stage-5 .tab-panel`):
  - `class="tab v3-cob__tab active"` · `onclick="showTab(5,0)"` · «Cobro Análisis»
  - `class="tab v3-cob__tab"` · `onclick="showTab(5,1);renderEstimacionCobro()"` · «Estimación Análisis»
- Paneles: `#t5-0` (`class="tab-panel active"`), `#t5-1` (`class="tab-panel"`)

## Campos (`input`, `select`, `textarea`)
| id | etiqueta | control / type | atributos | manejadores | opciones |
|---|---|---|---|---|---|

## Botones
| id | texto | class | manejador |
|---|---|---|---|
| `—` | Cobro Análisis | `tab v3-cob__tab active` | `onclick`→`showTab(5,0)` |
| `—` | Estimación Análisis | `tab v3-cob__tab` | `onclick`→`showTab(5,1);renderEstimacionCobro()` |
| `—` | ← IV. Análisis | `v3-cob__btn` | `onclick`→`goStage(4)` |
| `—` | VI. Recuento → | `v3-cob__btn v3-cob__btn--primary` | `onclick`→`goStage(6)` |

## Otros elementos con id (destinos del JS: contenedores, tablas, avisos)
| id | tag | class | lo usa el JS en (primera línea de cada archivo) |
|---|---|---|---|
| `stage-5` | div | `stage v3-cob` | — |
| `t5-0` | div | `tab-panel active` | — |
| `cobro-tbl` | table | `tbl v3-cob__tbl` | — |
| `cobro-thead-row` | tr | `—` | 30-sisveg.js:3617 |
| `cobro-body` | tbody | `—` | 11-aprobacion-anulacion.js:1080, 30-sisveg.js:3442, 60-core-bloqueante.js:97 |
| `cobro-total` | div | `v3-cob__total` | — |
| `t5-1` | div | `tab-panel` | — |
| `estimacion-cobro-body` | div | `v3-cob__estim` | 11-aprobacion-anulacion.js:1082, 30-sisveg.js:2998 |

## Etiquetas de apertura literales (en orden, tal como están en index_v2.html)
Solo se listan las que llevan algún atributo. Los atributos van completos (solo se acortan los de más de 1500 caracteres). La marca ⚑ indica que el JS crea o inyecta otros elementos con esa clase. Línea = línea del archivo `index_v2.html`.

```html
 1168  <div class="stage v3-cob" id="stage-5">
 1170  <div class="sec-h v3-cob__head">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1171  <div class="v3-cob__title">
 1177  <nav class="v3-cob__tabs" role="tablist">
 1178  <button type="button" class="tab v3-cob__tab active" role="tab" onclick="showTab(5,0)">
 1179  <button type="button" class="tab v3-cob__tab" role="tab" onclick="showTab(5,1);renderEstimacionCobro()">
 1183  <div class="tab-panel active" id="t5-0">
 1184  <p class="v3-cob__note">
 1185  <section class="v3-cob__card v3-cob__card--table">
 1186  <div class="v3-cob__tw">
 1187  <table class="tbl v3-cob__tbl" id="cobro-tbl" style="table-layout:fixed;width:100%">
 1189  <tr id="cobro-thead-row">
 1190  <th data-cobro-col="chk" class="v3-cob__chk" style="width:32px;position:relative">
 1191  <th data-cobro-col="mu" style="width:11%;position:relative">
 1191  <span class="cobro-col-resize" data-col="mu">   ⚑ el JS también crea elementos con esta clase (js/52-seguimiento-herramientas.js)
 1192  <th data-cobro-col="plaga" class="v3-cob__l" style="width:33%;position:relative">
 1192  <span class="cobro-col-resize" data-col="plaga">   ⚑ el JS también crea elementos con esta clase (js/52-seguimiento-herramientas.js)
 1193  <th data-cobro-col="nan" style="width:7%;position:relative">
 1193  <span class="cobro-col-resize" data-col="nan">   ⚑ el JS también crea elementos con esta clase (js/52-seguimiento-herramientas.js)
 1194  <th data-cobro-col="sps" style="width:14%;position:relative">
 1194  <span class="cobro-col-resize" data-col="sps">   ⚑ el JS también crea elementos con esta clase (js/52-seguimiento-herramientas.js)
 1195  <th data-cobro-col="aviso" style="width:7%;position:relative">
 1195  <span class="cobro-col-resize" data-col="aviso">   ⚑ el JS también crea elementos con esta clase (js/52-seguimiento-herramientas.js)
 1196  <th data-cobro-col="core" style="width:14%;position:relative">
 1196  <span class="cobro-col-resize" data-col="core">   ⚑ el JS también crea elementos con esta clase (js/52-seguimiento-herramientas.js)
 1197  <th data-cobro-col="estado" style="width:11%;position:relative">
 1197  <span class="cobro-col-resize" data-col="estado">   ⚑ el JS también crea elementos con esta clase (js/52-seguimiento-herramientas.js)
 1200  <tbody id="cobro-body">
 1204  <div class="v3-cob__total" id="cobro-total">
 1208  <div class="tab-panel" id="t5-1">
 1209  <p class="v3-cob__note">
 1210  <div id="estimacion-cobro-body" class="v3-cob__estim">
 1213  <footer class="v3-cob__nav stage-nav">
 1214  <button type="button" class="v3-cob__btn" onclick="goStage(4)">
 1215  <span class="v3-cob__mono">
 1216  <button type="button" class="v3-cob__btn v3-cob__btn--primary" onclick="goStage(6)">
```

## Elementos que crea o inyecta el JS dentro de esta pantalla
Detección automática: busca en `js/*.js` funciones que escriben (`innerHTML`, `appendChild`, `createElement`…) en un id de esta pantalla y extrae las etiquetas con `class`/`id` de sus plantillas. Es una **lista orientativa**: no cubre elementos armados con concatenaciones muy dinámicas.

### `limpiarFormSilent` (`11-aprobacion-anulacion.js:1038`) → escribe en `#cobro-body`
- (sin elementos con clase/id nuevos en la plantilla)
### `renderCobroTabs` (`30-sisveg.js:3438`) → escribe en `#cobro-body`
- `<button class="btn btn-gh btn-sm" onclick=…>`
- `<button class="btn btn-danger btn-sm" id="cobro-del-…" onclick=…>`
- `<td id="cobro-total-nan-…">`
