# Etapa III · Ingreso ECA: inventario de controles (`#stage-3`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 947). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa3_referencia.md` o en el código fuente indicado allí.

## Contenedor y pestañas
- Contenedor: `<div class="stage" id="stage-3">` (la clase `active` la pone `goStage(n)`).
- Botones de pestaña (`showTab` busca `#stage-3 .tab` y `#stage-3 .tab-panel`):
  - `class="tab active"` · `onclick="showTab(3,0)"` · «Verificación y Establecimiento del Material»
  - `class="tab"` · `onclick="showTab(3,1);renderConsolidadoEspecies()"` · «Consolidado por Especie»
- Paneles: `#t3-0` (`class="tab-panel active"`), `#t3-1` (`class="tab-panel"`)

## Campos (`input`, `select`, `textarea`)
| id | etiqueta | control / type | atributos | manejadores | opciones |
|---|---|---|---|---|---|
| `f3-fing` | Fecha Ingreso ECA | input date | — | `oninput`→calcAnioIng | — |
| `f3-anio` | Año Ingreso AUTO | input text | readonly | — | — |
| `f3-cub` | Cubículo | select | — | — | ⚠ en el HTML solo hay la opción base; el JS agrega el resto · (value vacío)=— Seleccionar — |
| `f3-cub2` | Cubículo 2 (opcional) | select | — | — | ⚠ en el HTML solo hay la opción base; el JS agrega el resto · (value vacío)=— |
| `f3-finj` | Fecha Injertación / Plantación | input date | — | `oninput`→calcLev | — |
| `f3-flev` | Fecha Levantamiento Est. CALC | input date | readonly | — | — |
| `f3-frc1` | Fecha Brotación 1 día 30–45 | input date | — | `oninput`→evaluarRecuento, markDirty | — |
| `f3-frc2` | Fecha Brotación 2 antes del muestreo | input date | — | `oninput`→evaluarRecuento, markDirty | — |
| `f3-aviso` |  | input hidden | — | — | — |
| `f3-nplan` | N° Plantas Estab. | input number | min="0" | — | — |
| `f3-nvar` | N° Variedades | input number | min="0" | — | — |
| `f3-estado` | Estado | select | — | `onchange`→onS3Estado | (value vacío)=— · Injertada · No Recibida · No Recibida/Destruida en Punto de Ingreso · Plantada · Recibida |
| `f3-resdestr` | N° Res. Destrucción/Eliminación | input text | placeholder="ej. 300/2026" | `oninput`→cacheField | — |
| `f3-fresdestr` | Fecha Res. Destrucción/Eliminación | input date | — | `oninput`→cacheField | — |
| `vb-q` |  | input search | placeholder="Buscar variedad o especie…" autocomplete="off" | `oninput`→_vbFiltrar; `onkeydown`→_vbFiltrar, _vbIrPrimera, event.preventDefault | — |

## Botones
| id | texto | class | manejador |
|---|---|---|---|
| `—` | Verificación y Establecimiento del Material | `tab active` | `onclick`→`showTab(3,0)` |
| `—` | Consolidado por Especie | `tab` | `onclick`→`showTab(3,1);renderConsolidadoEspecies()` |
| `—` | + Agregar fila | `btn btn-gh btn-sm` | `onclick`→`addVerifRow()` |
| `—` | Hoja de terreno / TDM (M) | `—` | `onclick`→`_vbOrdenar('m')` |
| `—` | Alfabético | `—` | `onclick`→`_vbOrdenar('alfa')` |
| `—` | Original | `—` | `onclick`→`_vbOrdenar('orig')` |
| `—` | Pegar columna | `btn btn-gh btn-sm` | `onclick`→`_vbPegarAyuda()` |
| `—` | Atajos | `btn btn-gh btn-sm` | `onclick`→`_vbAtajos()` |
| `—` | ↓ Llenar | `—` | — |
| `—` | = Establ. | `o` | `onclick`→`_vbIgualEstab('vbr1')` |
| `—` | ↓ Llenar | `—` | `onclick`→`_vbLlenarAbrir('vbr1',this)` |
| `—` | = R1 | `o` | `onclick`→`_vbIgualCol('vbr2','vbr1')` |
| `—` | ↓ Llenar | `—` | `onclick`→`_vbLlenarAbrir('vbr2',this)` |
| `—` | ↓ Llenar | `—` | `onclick`→`_vbLlenarAbrir('vbrot',this)` |
| `—` | ← II. Resolución | `btn btn-gh btn-sm` | `onclick`→`goStage(2)` |
| `—` | Acta Recepción | `btn btn-gh btn-sm` | `onclick`→`generarActaRecepcion()` |
| `—` | Acta Injertación | `btn btn-gh btn-sm` | `onclick`→`generarActaInjertacion()` |
| `—` | Ficha CPE | `btn btn-gh btn-sm` | `onclick`→`generarFichaCPE()` |
| `—` | IV. Análisis → | `btn btn-nv btn-sm` | `onclick`→`goStage(4)` |

## Otros elementos con id (destinos del JS: contenedores, tablas, avisos)
| id | tag | class | lo usa el JS en (primera línea de cada archivo) |
|---|---|---|---|
| `stage-3` | div | `stage` | — |
| `t3-0` | div | `tab-panel active` | — |
| `res-bar-3` | div | `res-bar` | — |
| `rb3-res` | div | `rb-val` | — |
| `rb3-imp` | div | `rb-txt` | — |
| `rb3-sol` | div | `rb-txt` | — |
| `recuento-estado` | div | `—` | 20-brotacion.js:54 |
| `vb-tb` | div | `vb-tb` | — |
| `vb-cnt` | span | `vb-cnt` | 21-etapa3-variedades.js:57 |
| `vb-seg` | span | `vb-seg` | — |
| `vmue-resumen` | div | `vmue-res` | 80-inicio.js:1083 |
| `verif-tbl` | table | `tbl` | 11-aprobacion-anulacion.js:1900 |
| `ok-all-icon` | span | `—` | 11-aprobacion-anulacion.js:1895 |
| `verif-body` | tbody | `—` | 10-core.js:1253, 11-aprobacion-anulacion.js:1676, 20-brotacion.js:28 … |
| `t3-1` | div | `tab-panel` | — |
| `esp-consolidado` | div | `—` | 11-aprobacion-anulacion.js:1072 |
