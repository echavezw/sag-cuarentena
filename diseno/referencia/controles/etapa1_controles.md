# Etapa I · Solicitud: inventario de controles (`#stage-1`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 634). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa1_referencia.md` o en el código fuente indicado allí.

## Contenedor y pestañas
- Contenedor: `<div class="stage" id="stage-1">` (la clase `active` la pone `goStage(n)`).
- Botones de pestaña (`showTab` busca `#stage-1 .tab` y `#stage-1 .tab-panel`):
  - `class="tab active"` · `onclick="showTab(1,0)"` · «Solicitud»
  - `class="tab"` · `onclick="showTab(1,1)"` · «Material»
- Paneles: `#t1-0` (`class="tab-panel active"`), `#t1-1` (`class="tab-panel"`)
- Pie `.stage-nav`: «II. Resolución &#8594;» `goStage(2)`

## Campos (`input`, `select`, `textarea`)
| id | etiqueta | control / type | atributos | manejadores | opciones |
|---|---|---|---|---|---|
| `f1-nsol` | * N° Solicitud | input text | readonly placeholder="ej. 253 o 253.1" | — | — |
| `f1-doc-input` |  | input file | accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png" style=display:none | — | — |
| `f1-doc-link-hidden` |  | input hidden | — | — | — |
| `f1-extract-input` |  | input file | accept=".pdf,.jpg,.jpeg,.png,.docx" style=display:none | — | — |
| `f1-fech-rec` | Fecha Recepción | input date | — | — | — |
| `f1-oficina` | Oficina FIJO | input text | readonly value="Red Laboratorios SAG - ECA" | — | — |
| `f1-region` | Region | input text | value="Metropolitana" | — | — |
| `f1-imp` | * Nombre Importador | select | — | `onchange`→onImp | ⚠ en el HTML solo hay la opción base; el JS agrega el resto · (value vacío)=— Seleccionar — |
| `f1-rut` | RUT AUTO | input text | — | — | — |
| `f1-dir` | Dirección AUTO | input text | placeholder="Calle y número" | — | — |
| `f1-comuna` | Comuna AUTO | input text | — | — | — |
| `f1-reg-imp` | Región AUTO | input text | — | — | — |
| `f1-tel` | Teléfono AUTO | input tel | placeholder="+56 9 XXXX XXXX" | — | — |
| `f1-email` | Correo Electrónico AUTO | input email | — | — | — |
| `f1-cp1-nombre` | Contraparte Importación | input text | list="cp-dl" | — | — |
| `f1-cp1-tel` | Teléfono | input text | — | — | — |
| `f1-cp1-email` | Email | input email | — | — | — |
| `f1-cp2-nombre` | Contraparte Cuarentena | input text | list="cp-dl" | — | — |
| `f1-cp2-tel` | Teléfono | input text | — | — | — |
| `f1-cp2-email` | Email | input email | — | — | — |
| `f1-prov` | Nombre Proveedor | input text | placeholder="Ingrese o seleccione" list="prov-dl" | `oninput`→onProv | — |
| `f1-prov-ciudad` | Ciudad | input text | — | — | — |
| `f1-pais` | * Pais Origen | select | — | `onchange`→onPais | ⚠ en el HTML solo hay la opción base; el JS agrega el resto · (value vacío)=— Seleccionar — |
| `f1-zona-ce` | Zona CE AUTO | input text | readonly | — | — |
| `f1-uso` | Uso Propuesto | select | — | — | (value vacío)=— · Investigación · Otro · Propagación |
| `f1-vivero` | N° Reg. Vivero | input text | — | — | — |
| `f1-cda` | N° CDA | input text | placeholder="ej. 1234/2025" | `oninput`→cacheField | — |
| `f1-cert-fito` | N° Cert. Fitosanitario | input text | placeholder="ej. 5678/2025" | `oninput`→cacheField | — |
| `f1-pto` | Pto. Ingreso | select | — | — | (value vacío)=— · Aeropuerto Internacional CAMB · AMB · Maritimo · Otro · Terrestre |
| `f1-fing` | Fecha Est. Ingreso | input date | — | `oninput`→autoFillFingAsig | — |
| `f1-frio` | Req. Frio | select | — | — | (value vacío)=— · Si · No |
| `f1-horas-frio` | N° Horas Frio | input number | placeholder="0" min="0" | — | — |

## Botones
| id | texto | class | manejador |
|---|---|---|---|
| `—` | Subir doc | `btn btn-nv btn-sm` | `onclick`→`subirDoc(1)` |
| `—` | Pegar JSON | `btn btn-gh btn-sm` | `onclick`→`mostrarPegarJSON(1)` |
| `—` | Solicitud | `tab active` | `onclick`→`showTab(1,0)` |
| `—` | Material | `tab` | `onclick`→`showTab(1,1)` |
| `nsol-lock` |  | `—` | `onclick`→`toggleSolLock()` |
| `f1-doc-btn` | Adjuntar Solicitud | `btn btn-gh btn-sm` | `onclick`→`adjuntarSolicitudPDF()` |
| `f1-doc-view` | Ver Solicitud | `btn btn-gh btn-sm` | `onclick`→`` |
| `f1-timbre-view` | Ver Timbre | `btn btn-gh btn-sm` | `onclick`→`` |
| `—` | Extraer datos del documento | `btn btn-gh btn-sm` | `onclick`→`extraerDatosDocumento('f1')` |
| `—` | + | `btn btn-gh btn-sm` | `onclick`→`agregarNuevo('importador')` |
| `—` | + | `btn btn-gh btn-sm` | `onclick`→`agregarNuevo('proveedor')` |
| `—` | + Agregar fila | `btn btn-gh btn-sm` | `onclick`→`addEspRow()` |
| `—` | ✓ Aprobar solicitud | `btn-aprobar` | `onclick`→`aprobarSolicitud()` |
| `—` | ✗ Rechazar solicitud | `btn-rechazar` | `onclick`→`rechazarSolicitud()` |
| `—` | ⊗ Anular solicitud | `btn-anular` | `onclick`→`anularSolicitud()` |
| `—` | ⊗ Anular registro | `btn btn-gh btn-sm` | `onclick`→`anularSolicitudDirecto()` |
| `—` | Editar motivo | `btn btn-gh btn-sm` | `onclick`→`editarMotivoAnulacion()` |
| `—` | Generar Borrador Res. | `btn btn-gh btn-sm` | `onclick`→`generarBorradorResolucion()` |
| `—` | Generar Timbre Recepción | `btn btn-gh btn-sm` | `onclick`→`generarTimbreRecepcion()` |
| `—` | Enviar Resolución al Importador | `btn btn-gd btn-sm` | `onclick`→`abrirEnvioResolucionIngreso()` |
| `—` | II. Resolución → | `btn btn-nv btn-sm` | `onclick`→`goStage(2)` |

## Otros elementos con id (destinos del JS: contenedores, tablas, avisos)
| id | tag | class | lo usa el JS en (primera línea de cada archivo) |
|---|---|---|---|
| `stage-1` | div | `stage` | 85-sustitucion.js:180 |
| `tabs-1` | div | `tabs` | — |
| `t1-0` | div | `tab-panel active` | — |
| `nsol-warn` | div | `—` | 42-destruccion.js:742 |
| `f1-extract-result` | div | `—` | 11-aprobacion-anulacion.js:1043 |
| `f1-timbre-wrap` | span | `timbre-wrap` | 11-aprobacion-anulacion.js:13 |
| `f1-timbre` | span | `timbre-aprob timbre-alto` | 11-aprobacion-anulacion.js:14 |
| `f1-fito-wrap` | div | `ff` | 70-documentos.js:268 |
| `f1-fito-badge` | span | `badge badge-nv` | 70-documentos.js:267 |
| `t1-1` | div | `tab-panel` | — |
| `esp-tbl` | table | `tbl` | — |
| `esp-body` | tbody | `—` | 11-aprobacion-anulacion.js:1359, 21-etapa3-variedades.js:330, 70-documentos.js:292 |
| `f1-aprob-actions` | div | `aprob-actions` | 11-aprobacion-anulacion.js:15 |
| `f1-anular-wrap` | div | `anular-actions` | 11-aprobacion-anulacion.js:16 |
| `f1-anul-motivo-wrap` | div | `anul-motivo-box` | 11-aprobacion-anulacion.js:58 |
| `f1-anul-motivo-txt` | div | `anul-motivo-txt` | 11-aprobacion-anulacion.js:59 |

## Datalists: `cp-dl`, `prov-dl`
