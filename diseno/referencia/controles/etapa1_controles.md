# Etapa I · Solicitud: inventario de controles (`#stage-1`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 636). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa1_referencia.md` o en el código fuente indicado allí.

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
| `f1-prov` | Nombre Proveedor | input text | placeholder="Ingrese o seleccione" list="prov-dl" | `oninput`→cacheField, onProv | — |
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

## Etiquetas de apertura literales (en orden, tal como están en index_v2.html)
Solo se listan las que llevan algún atributo. Los atributos van completos (solo se acortan los de más de 1500 caracteres). La marca ⚑ indica que el JS crea o inyecta otros elementos con esa clase. Línea = línea del archivo `index_v2.html`.

```html
  636  <div class="stage" id="stage-1">
  637  <div class="sec-h">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
  638  <div class="sec-n">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
  640  <div class="sec-t">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
  641  <div class="sec-s">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
  643  <div class="sec-actions">
  644  <button class="btn btn-nv btn-sm" onclick="subirDoc(1)">
  645  <button class="btn btn-gh btn-sm" onclick="mostrarPegarJSON(1)">
  648  <div class="tabs" id="tabs-1">
  649  <button class="tab active" onclick="showTab(1,0)">
  650  <button class="tab" onclick="showTab(1,1)">
  654  <div class="tab-panel active" id="t1-0">
  655  <div class="tab-body cards">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
  657  <div class="card">
  659  <div style="font-family:var(--serif);font-size:14px;font-weight:700;color:var(--inkv);margin-bottom:10px;padding-bottom:6px;border-bottom:2px solid var(--gd)">
  660  <div class="fg" style="grid-template-columns:repeat(12,1fr);gap:10px 14px;align-items:start">
  661  <div class="ff ff-primary" style="grid-column:span 2;align-self:start">
  661  <label class="lbl">
  661  <span class="req">   ⚑ el JS también crea elementos con esta clase (js/43-cond-ambiental.js)
  662  <div style="display:flex;gap:6px;align-items:center">
  663  <input id="f1-nsol" readonly style="font-size:17px;font-weight:700;font-family:var(--mono)" placeholder="ej. 253 o 253.1">
  664  <button id="nsol-lock" onclick="toggleSolLock()" title="Desbloquear" style="background:none;border:none;cursor:pointer;font-size:13px;color:var(--g400);padding:0 3px">
  665  <svg class="ic" aria-hidden="true">
  665  <use href="#i-lock"/>
  667  <div id="nsol-warn" style="display:none;font-size:12px;color:var(--warn);margin-top:2px">
  670  <div style="display:flex;gap:6px;margin-top:8px;align-items:center">
  671  <input type="file" id="f1-doc-input" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png" style="display:none">
  672  <button class="btn btn-gh btn-sm" id="f1-doc-btn" onclick="adjuntarSolicitudPDF()" style="font-size:12px">
  672  <svg class="ic" aria-hidden="true">
  672  <use href="#i-clip"/>
  673  <button class="btn btn-gh btn-sm" id="f1-doc-view" onclick="" style="font-size:12px;display:none">
  673  <svg class="ic" aria-hidden="true">
  673  <use href="#i-eye"/>
  674  <button class="btn btn-gh btn-sm" id="f1-timbre-view" onclick="" style="font-size:12px;display:none" title="Abrir el comprobante de recepción (PDF anexo generado por el sistema)">
  674  <svg class="ic" aria-hidden="true">
  674  <use href="#i-tag"/>
  675  <input type="hidden" id="f1-doc-link-hidden">
  677  <div style="margin-top:6px">
  678  <input type="file" id="f1-extract-input" accept=".pdf,.jpg,.jpeg,.png,.docx" style="display:none">
  679  <button class="btn btn-gh btn-sm" onclick="extraerDatosDocumento('f1')" style="font-size:12px;color:var(--gd)" title="Acepta PDF, imagen o Word (.docx) — si es el formulario oficial de solicitud, también rellena la tabla de Material">
  679  <svg class="ic" aria-hidden="true">
  679  <use href="#i-file-in"/>
  680  <div id="f1-extract-result" style="margin-top:6px">
  684  <div class="ff" style="grid-column:span 2">
  684  <label class="lbl">
  684  <input type="date" id="f1-fech-rec">
  685  <div class="ff ff-secondary" style="grid-column:span 3">
  685  <label class="lbl">
  685  <span class="auto">
  685  <input id="f1-oficina" readonly value="Red Laboratorios SAG - ECA">
  686  <div class="ff ff-secondary" style="grid-column:span 2">
  686  <label class="lbl">
  686  <input id="f1-region" value="Metropolitana">
  687  <div class="ff" style="grid-column:span 3;justify-content:flex-start;align-items:flex-end">
  687  <label class="lbl" style="visibility:hidden">
  687  <span class="timbre-wrap" id="f1-timbre-wrap" style="display:none;margin:0">
  687  <span id="f1-timbre" class="timbre-aprob timbre-alto">
  688  <div class="ff" id="f1-fito-wrap" style="grid-column:span 12;justify-content:flex-start;display:none">
  689  <span class="badge badge-nv" id="f1-fito-badge" title="Cruce Especie + País de Origen contra RequisitosFitosanitarios">   ⚑ el JS también crea elementos con esta clase (js/11-aprobacion-anulacion.js, 45-bitacora.js)
  695  <div class="card">
  697  <div style="font-family:var(--serif);font-size:14px;font-weight:700;color:var(--inkv);margin-bottom:10px;padding-bottom:6px;border-bottom:2px solid var(--gd)">
  698  <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px">
  699  <div class="ff ff-primary" style="flex:1">
  700  <label class="lbl">
  700  <span class="req">   ⚑ el JS también crea elementos con esta clase (js/43-cond-ambiental.js)
  701  <div style="display:flex;gap:6px">
  702  <select id="f1-imp" onchange="onImp()" style="flex:1">
  702  <option value="">
  703  <button class="btn btn-gh btn-sm" onclick="agregarNuevo('importador')" title="Agregar nuevo importador">
  707  <div class="fg" style="grid-template-columns:repeat(14,1fr);gap:10px 14px">
  708  <div class="ff ff-secondary" style="grid-column:span 2">
  708  <label class="lbl">
  708  <span class="auto">
  708  <input id="f1-rut">
  709  <div class="ff ff-secondary" style="grid-column:span 3">
  709  <label class="lbl">
  709  <span class="auto">
  709  <input id="f1-dir" placeholder="Calle y número">
  710  <div class="ff ff-secondary" style="grid-column:span 2">
  710  <label class="lbl">
  710  <span class="auto">
  710  <input id="f1-comuna">
  711  <div class="ff ff-secondary" style="grid-column:span 2">
  711  <label class="lbl">
  711  <span class="auto">
  711  <input id="f1-reg-imp">
  712  <div class="ff ff-secondary" style="grid-column:span 2">
  712  <label class="lbl">
  712  <span class="auto">
  712  <input id="f1-tel" type="tel" placeholder="+56 9 XXXX XXXX">
  713  <div class="ff ff-secondary" style="grid-column:span 3">
  713  <label class="lbl">
  713  <span class="auto">
  713  <input id="f1-email" type="email">
  715  <hr class="divider">
  716  <p style="font-size:12px;font-weight:600;color:var(--g600);margin-bottom:12px">
  717  <div class="fg" style="grid-template-columns:repeat(6,1fr);gap:10px 14px">
  718  <div class="ff c3">
  718  <label class="lbl">
  718  <input id="f1-cp1-nombre" list="cp-dl">
  719  <div class="ff c1 ff-secondary">
  719  <label class="lbl">
  719  <input id="f1-cp1-tel">
  720  <div class="ff c2 ff-secondary">
  720  <label class="lbl">
  720  <input id="f1-cp1-email" type="email">
  721  <div class="ff c3">
  721  <label class="lbl">
  721  <input id="f1-cp2-nombre" list="cp-dl">
  722  <div class="ff c1 ff-secondary">
  722  <label class="lbl">
  722  <input id="f1-cp2-tel">
  723  <div class="ff c2 ff-secondary">
  723  <label class="lbl">
  723  <input id="f1-cp2-email" type="email">
  725  <datalist id="cp-dl">
  729  <div class="card">
  731  <div style="font-family:var(--serif);font-size:14px;font-weight:700;color:var(--inkv);margin-bottom:10px;padding-bottom:6px;border-bottom:2px solid var(--gd)">
  732  <div class="fg">
  733  <div class="ff c2">
  733  <label class="lbl">
  734  <div style="display:flex;gap:6px">
  735  <input id="f1-prov" oninput="cacheField('f1-prov');onProv()" list="prov-dl" placeholder="Ingrese o seleccione" style="flex:1">
  736  <button class="btn btn-gh btn-sm" onclick="agregarNuevo('proveedor')" title="Agregar nuevo proveedor">
  738  <datalist id="prov-dl">
  739  <div class="ff c1 ff-secondary">
  739  <label class="lbl">
  739  <input id="f1-prov-ciudad">
  740  <div class="ff c1 ff-primary">
  740  <label class="lbl">
  740  <span class="req">   ⚑ el JS también crea elementos con esta clase (js/43-cond-ambiental.js)
  741  <select id="f1-pais" onchange="onPais()">
  741  <option value="">
  742  <div class="ff c1 ff-secondary">
  742  <label class="lbl">
  742  <span class="auto">
  742  <input id="f1-zona-ce" readonly>
  743  <div class="ff c1">
  743  <label class="lbl">
  744  <select id="f1-uso">
  744  <option value="">
  745  <div class="ff c1 ff-secondary">
  745  <label class="lbl">
  745  <input id="f1-vivero">
  746  <div class="ff c1">
  746  <label class="lbl">
  746  <input id="f1-cda" style="font-family:var(--mono)" oninput="cacheField('f1-cda')" placeholder="ej. 1234/2025">
  747  <div class="ff c1">
  747  <label class="lbl">
  747  <input id="f1-cert-fito" style="font-family:var(--mono)" oninput="cacheField('f1-cert-fito')" placeholder="ej. 5678/2025">
  748  <div class="ff c1">
  748  <label class="lbl">
  749  <select id="f1-pto">
  749  <option value="">
  750  <div class="ff c1">
  750  <label class="lbl">
  750  <input type="date" id="f1-fing" oninput="autoFillFingAsig(this.value)">
  751  <div class="ff c1">
  751  <label class="lbl">
  752  <select id="f1-frio">
  752  <option value="">
  753  <div class="ff c1 ff-secondary">
  753  <label class="lbl">
  753  <input type="number" id="f1-horas-frio" min="0" placeholder="0">
  761  <div class="tab-panel" id="t1-1">
  762  <div class="tab-body">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
  763  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
  764  <p style="font-size:12px;color:var(--g600)">
  765  <button class="btn btn-gh btn-sm" onclick="addEspRow()">
  767  <div class="tbl-wrap">
  768  <table class="tbl" id="esp-tbl">
  770  <th style="width:160px;text-align:center">
  771  <th style="width:130px;text-align:center">
  772  <th style="width:110px;text-align:center">
  773  <th style="width:70px;text-align:center">
  774  <th style="width:110px;text-align:center">
  775  <th style="width:80px;text-align:center">
  776  <th style="width:110px;text-align:center">
  777  <th style="width:30px;text-align:center;cursor:pointer" onclick="toggleAllAnChecks('${key}')" title="Marcar/desmarcar todos">
  779  <span style="font-family:var(--serif);font-size:13px;color:var(--gd)">
  782  <tbody id="esp-body">
  788  <div class="aprob-actions" id="f1-aprob-actions" style="display:none">
  789  <button type="button" class="btn-aprobar" onclick="aprobarSolicitud()">
  790  <button type="button" class="btn-rechazar" onclick="rechazarSolicitud()">
  792  <div class="anular-actions" id="f1-anular-wrap" style="display:none">
  793  <button type="button" class="btn-anular" onclick="anularSolicitud()">
  795  <div style="margin-top:8px;padding:0 2px">
  796  <button type="button" class="btn btn-gh btn-sm" onclick="anularSolicitudDirecto()" title="Marca como Anulada en el registro (solo cambia el Status, sin correo al importador)">
  798  <div id="f1-anul-motivo-wrap" class="anul-motivo-box" style="display:none">   ⚑ el JS también crea elementos con esta clase (js/04-estado-flujo.js)
  799  <div class="anul-motivo-lbl">   ⚑ el JS también crea elementos con esta clase (js/04-estado-flujo.js)
  800  <div id="f1-anul-motivo-txt" class="anul-motivo-txt">   ⚑ el JS también crea elementos con esta clase (js/04-estado-flujo.js)
  801  <button type="button" class="btn btn-gh btn-sm" onclick="editarMotivoAnulacion()" title="Registrar o corregir el motivo de anulación">
  801  <svg class="ic" aria-hidden="true">
  801  <use href="#i-pencil"/>
  803  <div style="margin-top:10px;padding:0 2px">
  804  <button type="button" class="btn btn-gh btn-sm" onclick="generarBorradorResolucion()" title="Genera borrador Word de Resolución de Internación">
  804  <svg class="ic" aria-hidden="true">
  804  <use href="#i-file"/>
  805  <button type="button" class="btn btn-gh btn-sm" onclick="generarTimbreRecepcion()" title="Genera un PDF de timbre de recepción con la fecha de recepción, anexo a la solicitud">
  805  <svg class="ic" aria-hidden="true">
  805  <use href="#i-tag"/>
  807  <div style="margin-top:8px;padding:0 2px">
  808  <button type="button" class="btn btn-gd btn-sm" onclick="abrirEnvioResolucionIngreso()" title="Envía por correo al importador la Resolución de Ingreso firmada, adjuntando el documento">   ⚑ el JS también crea elementos con esta clase (js/45-bitacora.js, 74-bitacora-expediente.js, 78-pesticidas.js)
  808  <svg class="ic" aria-hidden="true">
  808  <use href="#i-mail"/>
  810  <div class="stage-nav">
  812  <span class="stage-pg">
  813  <button class="btn btn-nv btn-sm" onclick="goStage(2)">
```

## Elementos que crea o inyecta el JS dentro de esta pantalla
Detección automática: busca en `js/*.js` funciones que escriben (`innerHTML`, `appendChild`, `createElement`…) en un id de esta pantalla y extrae las etiquetas con `class`/`id` de sus plantillas. Es una **lista orientativa**: no cubre elementos armados con concatenaciones muy dinámicas.

### `populateImportadores` (`10-core.js:1406`) → escribe en `#f1-imp`
- (sin elementos con clase/id nuevos en la plantilla)
### `populateProveedores` (`10-core.js:1418`) → escribe en `#prov-dl`
- (sin elementos con clase/id nuevos en la plantilla)
### `limpiarFormSilent` (`11-aprobacion-anulacion.js:1038`) → escribe en `#f1-doc-view`
- (sin elementos con clase/id nuevos en la plantilla)
### `loadImportadores` (`11-aprobacion-anulacion.js:1104`) → escribe en `#f1-imp`
- (sin elementos con clase/id nuevos en la plantilla)
### `renderEspTable` (`11-aprobacion-anulacion.js:1370`) → escribe en `#esp-body`
- (sin elementos con clase/id nuevos en la plantilla)
### `updateReadonlyRefs` (`11-aprobacion-anulacion.js:1598`) → escribe en `#f1-uso`
- (sin elementos con clase/id nuevos en la plantilla)
### `_tramAplicarAlFormulario` (`50-tramites.js:138`) → escribe en `#f1-pais`
- (sin elementos con clase/id nuevos en la plantilla)
### `asegurarBloqueF1` (`85-sustitucion.js:178`) → escribe en `#stage-1`
- `<div class="sus-t">`
- `<div class="sus-row">`
- `<select id="sus-tipo…">`
- `<div class="ff sus-x">`
- `<select id="sus-sol…">`
- `<input id="sus-res…">`
- `<input id="sus-venc…">`
- `<select id="sus-mot…">`
- `<div class="sus-int" id="sus-int…">`
- `<div id="sus-vin…">`
- `<input id="sus-vin-v…">`
- `<button class="btn btn-gh btn-sm" id="sus-conf…" onclick=…>`
- `<div class="sus-note sus-x" id="sus-nota…">`
