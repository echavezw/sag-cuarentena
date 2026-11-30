# Etapa II · Resolución: inventario de controles (`#stage-2`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 818). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa2_referencia.md` o en el código fuente indicado allí.

## Contenedor y pestañas
- Contenedor: `<div class="stage v3-res" id="stage-2">` (la clase `active` la pone `goStage(n)`).
- Botones de pestaña (`showTab` busca `#stage-2 .tab` y `#stage-2 .tab-panel`):
  - `class="tab v3-res__tab active"` · `onclick="showTab(2,0)"` · «Resolución»
  - `class="tab v3-res__tab"` · `onclick="showTab(2,1)"` · «Especies (traslado)»
- Paneles: `#t2-0` (`class="tab-panel active"`), `#t2-1` (`class="tab-panel"`)

## Campos (`input`, `select`, `textarea`)
| id | etiqueta | control / type | atributos | manejadores | opciones |
|---|---|---|---|---|---|
| `f2-nres` |  | input number | placeholder="ej. 1234" | `onchange`→autoEstadoRes, onRes; `onkeydown`→autoEstadoRes, event.preventDefault, onRes | — |
| `f2-anio-res` | N° Resolución | input number | placeholder="ej. 2025" | `oninput`→onRes | — |
| `f2-fres` | Año emisión | input date | — | `oninput`→autoSetVigDesde, onFRes | — |
| `f2-vigdesde` | Fecha emisión | input date | — | `oninput`→calcVigencia | — |
| `f2-vighasta` | Vigencia desde | input date | readonly | — | — |
| `f2-prorroga` | Prórroga / nueva vigencia | input date | — | `oninput`→onProrroga | — |
| `f2-res-mod` |  | input text | — | — | — |
| `f2-fres-mod` | N° Res. modificación | input date | — | — | — |
| `f2-vfin-desde` | Fec. modificación | input date | — | — | — |
| `f2-vfin-hasta` | Vigencia final desde | input date | — | `oninput`→onVfinHasta | — |
| `f2-estado` | Vigencia final hasta | select | — | — | (value vacío)=— · Sin Firma · Enviada a Firma Res. Ingreso · Vencida · Vigente |
| `f2-recibida` | Estado Res. —Sin FirmaEnviada a Firma Res. IngresoVencidaVigente | select | — | — | (value vacío)=— · Si · No |
| `f2-proceso` | Recibida —SiNo | select | — | — | `Sin Res.`=Sin Res. · `Con Res.`=Con Res. |
| `r-nsol` | Proceso auto Sin Res.Con Res. | input text | readonly | — | — |
| `r-fsol` | N° Solicitud | input text | readonly | — | — |
| `r-transito` | Fecha solicitud | input text | readonly | — | — |
| `r-uso` | Tránsito | input text | readonly | — | — |
| `r-imp` | Uso | input text | readonly | — | — |
| `r-rut` | Importador | input text | readonly | — | — |
| `r-vivero` | RUT | input text | readonly | — | — |
| `r-pais` | Cód. vivero | input text | readonly | — | — |
| `r-prov` | Proveedor Editar | input text | readonly | `oninput`→cacheField, sv | — |
| `f2-doc-input` |  | input file | accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png" style=display:none | — | — |
| `f2-extract-input` |  | input file | accept=".pdf,.jpg,.jpeg,.png" style=display:none | — | — |
| `f2-doc-link-hidden` |  | input hidden | — | — | — |

## Botones
| id | texto | class | manejador |
|---|---|---|---|
| `—` | Pegar JSON | `v3-res__btn` | `onclick`→`mostrarPegarJSON(2)` |
| `—` | Subir doc | `v3-res__btn v3-res__btn--primary` | `onclick`→`subirDoc(2)` |
| `—` | Resolución | `tab v3-res__tab active` | `onclick`→`showTab(2,0)` |
| `—` | Especies (traslado) | `tab v3-res__tab` | `onclick`→`showTab(2,1)` |
| `—` | +30 d | `v3-res__btn v3-res__btn--sm` | `onclick`→`aplicarProrroga(30)` |
| `—` | +15 d | `v3-res__btn v3-res__btn--sm` | `onclick`→`aplicarProrroga(15)` |
| `—` | Editar | `v3-res__link` | `onclick`→`habilitarEdicionProveedor()` |
| `f2-doc-btn` | Adjuntar resolución | `v3-res__btn` | `onclick`→`adjuntarResolucionPDF()` |
| `f2-doc-view` | Ver resolución | `v3-res__btn` | — |
| `—` | Extraer datos del documento | `v3-res__btn` | `onclick`→`extraerDatosDocumento('f2')` |
| `—` | ← I. Solicitud | `v3-res__btn` | `onclick`→`goStage(1)` |
| `—` | III. Ingreso ECA → | `v3-res__btn v3-res__btn--primary` | `onclick`→`goStage(3)` |

## Otros elementos con id (destinos del JS: contenedores, tablas, avisos)
| id | tag | class | lo usa el JS en (primera línea de cada archivo) |
|---|---|---|---|
| `stage-2` | div | `stage v3-res` | 85-sustitucion.js:324, v3-etapa2.js:18 |
| `t2-0` | div | `tab-panel active` | — |
| `v3-res-msg` | p | `v3-res__msg` | — |
| `prov-edit-hint` | div | `v3-res__hint` | 11-aprobacion-anulacion.js:1594 |
| `v3-res-sum-ref` | span | `v3-res__in--mono` | v3-etapa2.js:9 |
| `v3-res-sum-estado` | dd | `—` | v3-etapa2.js:10 |
| `v3-res-sum-fres` | dd | `v3-res__in--mono` | v3-etapa2.js:11 |
| `v3-res-sum-proceso` | dd | `—` | v3-etapa2.js:12 |
| `f2-extract-result` | div | `—` | 11-aprobacion-anulacion.js:1043 |
| `t2-1` | div | `tab-panel` | — |
| `res-esp-tbl` | table | `v3-res__tbl` | — |
| `res-esp-body` | tbody | `—` | 11-aprobacion-anulacion.js:1611 |
