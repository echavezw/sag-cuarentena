# Etapa V · Cobro y Análisis: inventario de controles (`#stage-5`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 1179). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa5_referencia.md` o en el código fuente indicado allí.

## Contenedor y pestañas
- Contenedor: `<div class="stage" id="stage-5">` (la clase `active` la pone `goStage(n)`).
- Botones de pestaña (`showTab` busca `#stage-5 .tab` y `#stage-5 .tab-panel`):
  - `class="tab active"` · `onclick="showTab(5,0)"` · «Cobro Análisis»
  - `class="tab"` · `onclick="showTab(5,1);renderEstimacionCobro()"` · «Estimación Análisis»
- Paneles: `#t5-0` (`class="tab-panel active"`), `#t5-1` (`class="tab-panel"`)
- Pie `.stage-nav`: «&#8592; IV. Análisis» `goStage(4)`; «VI. Recuento &#8594;» `goStage(6)`

## Campos (`input`, `select`, `textarea`)
| id | etiqueta | control / type | atributos | manejadores | opciones |
|---|---|---|---|---|---|

## Botones
| id | texto | class | manejador |
|---|---|---|---|
| `—` | Cobro Análisis | `tab active` | `onclick`→`showTab(5,0)` |
| `—` | Estimación Análisis | `tab` | `onclick`→`showTab(5,1);renderEstimacionCobro()` |
| `—` | ← IV. Análisis | `btn btn-gh btn-sm` | `onclick`→`goStage(4)` |
| `—` | VI. Recuento → | `btn btn-nv btn-sm` | `onclick`→`goStage(6)` |

## Otros elementos con id (destinos del JS: contenedores, tablas, avisos)
| id | tag | class | lo usa el JS en (primera línea de cada archivo) |
|---|---|---|---|
| `stage-5` | div | `stage` | — |
| `t5-0` | div | `tab-panel active` | — |
| `cobro-tbl` | table | `tbl` | — |
| `cobro-thead-row` | tr | `—` | 30-sisveg.js:3617 |
| `cobro-body` | tbody | `—` | 11-aprobacion-anulacion.js:1080, 30-sisveg.js:3442, 60-core-bloqueante.js:97 |
| `cobro-total` | div | `—` | — |
| `t5-1` | div | `tab-panel` | — |
| `estimacion-cobro-body` | div | `—` | 11-aprobacion-anulacion.js:1082, 30-sisveg.js:2998 |
