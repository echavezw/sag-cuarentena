# Etapa VI · Entrega/Término: inventario de controles (`#stage-6`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 1238). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa6_referencia.md` o en el código fuente indicado allí.

## Contenedor y pestañas
- Contenedor: `<div class="stage" id="stage-6">` (la clase `active` la pone `goStage(n)`).
- Botones de pestaña (`showTab` busca `#stage-6 .tab` y `#stage-6 .tab-panel`):
  - `class="tab active"` · `onclick="showTab(6,0)"` · «Plantas Finales»
- Paneles: `#t6-0` (`class="tab-panel active"`)

## Campos (`input`, `select`, `textarea`)
| id | etiqueta | control / type | atributos | manejadores | opciones |
|---|---|---|---|---|---|
| `f6-var-pend` | Observaciones / Motivo (se guarda con el registro, para gestionar resolución complementaria) | textarea | placeholder="Ej: Variedad X queda pendiente por análisis de Xylella fastidiosa; se tramitará resolución complementaria una vez recibido el resultado." | `oninput`→cacheField | — |

## Botones
| id | texto | class | manejador |
|---|---|---|---|
| `—` | Plantas Finales | `tab active` | `onclick`→`showTab(6,0)` |
| `—` | ← V. Cobro | `btn btn-gh btn-sm` | `onclick`→`goStage(5)` |
| `—` | Recuento Plantas | `btn btn-gh btn-sm` | `onclick`→`generarRecuentoPlantas()` |
| `—` | VII. Término → | `btn btn-nv btn-sm` | `onclick`→`goStage(7)` |

## Otros elementos con id (destinos del JS: contenedores, tablas, avisos)
| id | tag | class | lo usa el JS en (primera línea de cada archivo) |
|---|---|---|---|
| `stage-6` | div | `stage` | — |
| `t6-0` | div | `tab-panel active` | — |
| `plantas-tbl` | table | `tbl` | — |
| `plantas-body` | tbody | `—` | 11-aprobacion-anulacion.js:1085, 30-sisveg.js:4010, 70-documentos.js:1261 |
| `pend-entrega-box` | div | `—` | — |
| `pend-var-list` | div | `—` | 30-sisveg.js:4177, 43-cond-ambiental.js:825 |
