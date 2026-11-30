# Etapa VII: inventario de controles (`#stage-7`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 1294). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa7_referencia.md` o en el código fuente indicado allí.

## Contenedor y pestañas
- Contenedor: `<div class="stage" id="stage-7">` (la clase `active` la pone `goStage(n)`).
- Botones de pestaña (`showTab` busca `#stage-7 .tab` y `#stage-7 .tab-panel`):
  - `class="tab active"` · `onclick="showTab(7,0)"` · «Resolución Término»
- Paneles: `#t7-0` (`class="tab-panel"`)

## Campos (`input`, `select`, `textarea`)
| id | etiqueta | control / type | atributos | manejadores | opciones |
|---|---|---|---|---|---|
| `f6-nrest` | N° Res. Término * | input text | placeholder="Ej: 1234" | `oninput`→cacheField | — |
| `f6-frterm` | Fecha Res. Término | input date | — | `oninput`→cacheField | — |
| `f6-afirma` | Estado A Firma | select | — | `onchange`→cacheField | (value vacío)=— · Pendiente Envío a Firma · Enviado a Firma · Firmada |
| `f6-term` | Terminada | select | — | `onchange`→_complAvisoLiberacion, cacheField | (value vacío)=— · SI · NO |
| `f6-lib` | Liberada | select | — | `onchange`→_complAvisoLiberacion, cacheField | (value vacío)=— · SI · NO |
| `f6-fent` | Fecha Entrega | input date | — | `oninput`→autoStatusPorEntrega, cacheField | — |
| `f6-stat` | Status Final | select | — | `onchange`→updateStatusBadge | (value vacío)=— · A destruir · Destruida · Eliminada · Desistida · Entregada · Liberada · No Recibida · No Prosperó · Terminada |
| `f6-resdestr` | N° Res. Destrucción/Eliminación | input text | placeholder="ej. 300/2026" | `oninput`→cacheField | — |
| `f6-fresdestr` | Fecha Res. Destrucción/Eliminación | input date | — | `oninput`→cacheField | — |
| `f6-obs` | Observaciones | textarea | placeholder="Observaciones generales del cierre..." | `oninput`→cacheField | — |
| `f6-firma-resp` | Responsable SAG | input text | placeholder="Nombre del funcionario..." | — | — |
| `f6-firma-cargo` | Cargo | input text | placeholder="Inspector, Profesional..." | — | — |
| `f6-firma-tel` | Teléfono | input text | placeholder="+56 2 ..." | — | — |
| `f6-firma-email` | Email | input email | placeholder="correo@sag.gob.cl" | — | — |

## Botones
| id | texto | class | manejador |
|---|---|---|---|
| `—` | Ficha bitácora TDM | `btn btn-gh btn-sm` | `onclick`→`abrirFichaTdm(null,{resultados:true})` |
| `—` | Resolución Término | `tab active` | `onclick`→`showTab(7,0)` |
| `—` | ← VI. Recuento Final | `btn btn-gh btn-sm` | `onclick`→`goStage(6)` |
| `—` | Extraer datos del documento | `btn btn-gh btn-sm` | `onclick`→`subirDoc(3)` |
| `—` | Borrador Res. Término | `btn btn-gh btn-sm` | `onclick`→`generarBorradorTerminoCPE()` |
| `—` | Informe Término | `btn btn-gh btn-sm` | `onclick`→`generarInformeTermino()` |
| `—` | Acta Entrega | `btn btn-gh btn-sm` | `onclick`→`generarActaEntrega()` |

## Otros elementos con id (destinos del JS: contenedores, tablas, avisos)
| id | tag | class | lo usa el JS en (primera línea de cada archivo) |
|---|---|---|---|
| `stage-7` | div | `stage` | — |
| `t7-0` | div | `tab-panel` | — |
| `f6-stat-badge` | div | `—` | — |
| `status-badge-display` | span | `badge badge-nv` | 30-sisveg.js:4377 |
