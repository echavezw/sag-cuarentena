# Etapa II · Resolución: inventario de controles (`#stage-2`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 820). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa2_referencia.md` o en el código fuente indicado allí.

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

## Etiquetas de apertura literales (en orden, tal como están en index_v2.html)
Solo se listan las que llevan algún atributo. Los atributos van completos (solo se acortan los de más de 1500 caracteres). La marca ⚑ indica que el JS crea o inyecta otros elementos con esa clase. Línea = línea del archivo `index_v2.html`.

```html
  820  <div class="stage v3-res" id="stage-2">
  822  <header class="sec-h v3-res__head">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
  823  <div class="v3-res__title">
  827  <div class="v3-res__actions">
  828  <button type="button" class="v3-res__btn" onclick="mostrarPegarJSON(2)">
  829  <button type="button" class="v3-res__btn v3-res__btn--primary" onclick="subirDoc(2)">
  833  <nav class="v3-res__tabs" role="tablist">
  834  <button type="button" class="tab v3-res__tab active" role="tab" onclick="showTab(2,0)">
  835  <button type="button" class="tab v3-res__tab" role="tab" onclick="showTab(2,1)">
  839  <div class="tab-panel active" id="t2-0">
  840  <div class="v3-res__layout">
  841  <div class="v3-res__main">
  843  <section class="v3-res__card">
  844  <div class="v3-res__card-hd">
  845  <div class="v3-res__grid">
  846  <label class="v3-res__f v3-res__f--3">
  846  <input type="number" id="f2-nres" class="v3-res__in v3-res__in--mono" placeholder="ej. 1234" onchange="onRes();autoEstadoRes()" onkeydown="if(event.key==='Enter'){event.preventDefault();onRes();autoEstadoRes();}">
  847  <label class="v3-res__f v3-res__f--2">
  847  <input type="number" id="f2-anio-res" class="v3-res__in v3-res__in--mono" placeholder="ej. 2025" oninput="onRes()">
  848  <label class="v3-res__f v3-res__f--3">
  848  <input type="date" id="f2-fres" class="v3-res__in v3-res__in--mono" oninput="onFRes();autoSetVigDesde()">
  849  <label class="v3-res__f v3-res__f--2">
  849  <input type="date" id="f2-vigdesde" class="v3-res__in v3-res__in--mono" oninput="this.dataset.autoSet='0';calcVigencia()">
  850  <label class="v3-res__f v3-res__f--2">
  850  <em class="v3-res__tag">
  850  <input type="date" id="f2-vighasta" class="v3-res__in v3-res__in--mono" readonly>
  852  <div class="v3-res__f v3-res__f--3">
  852  <label for="f2-prorroga">
  852  <input type="date" id="f2-prorroga" class="v3-res__in v3-res__in--mono" oninput="onProrroga()">
  853  <div class="v3-res__quick">
  854  <button type="button" class="v3-res__btn v3-res__btn--sm" onclick="aplicarProrroga(30)" title="Extiende la vigencia 30 días desde la fecha vigente más reciente">
  855  <button type="button" class="v3-res__btn v3-res__btn--sm" onclick="aplicarProrroga(15)" title="Extiende la vigencia 15 días desde la fecha vigente más reciente">
  857  <label class="v3-res__f v3-res__f--3">
  857  <input id="f2-res-mod" class="v3-res__in v3-res__in--mono">
  858  <label class="v3-res__f v3-res__f--3">
  858  <input type="date" id="f2-fres-mod" class="v3-res__in v3-res__in--mono">
  859  <label class="v3-res__f v3-res__f--3">
  859  <input type="date" id="f2-vfin-desde" class="v3-res__in v3-res__in--mono">
  860  <label class="v3-res__f v3-res__f--3">
  860  <input type="date" id="f2-vfin-hasta" class="v3-res__in v3-res__in--mono" oninput="onVfinHasta()">
  862  <label class="v3-res__f v3-res__f--4">
  863  <select id="f2-estado" class="v3-res__in">
  863  <option value="">
  865  <label class="v3-res__f v3-res__f--2">
  866  <select id="f2-recibida" class="v3-res__in">
  866  <option value="">
  868  <label class="v3-res__f v3-res__f--3">
  868  <em class="v3-res__tag">
  869  <select id="f2-proceso" class="v3-res__in">
  869  <option value="Sin Res.">
  869  <option value="Con Res.">
  872  <p class="v3-res__msg" id="v3-res-msg" role="status" aria-live="polite" hidden>
  875  <section class="v3-res__card">
  876  <div class="v3-res__card-hd">
  877  <div class="v3-res__ro">
  878  <label class="v3-res__f">
  878  <input id="r-nsol" class="v3-res__in v3-res__in--ro v3-res__in--mono" readonly>
  879  <label class="v3-res__f">
  879  <input id="r-fsol" class="v3-res__in v3-res__in--ro v3-res__in--mono" readonly>
  880  <label class="v3-res__f">
  880  <input id="r-transito" class="v3-res__in v3-res__in--ro" readonly>
  881  <label class="v3-res__f">
  881  <input id="r-uso" class="v3-res__in v3-res__in--ro" readonly>
  882  <label class="v3-res__f v3-res__f--wide">
  882  <input id="r-imp" class="v3-res__in v3-res__in--ro" readonly>
  883  <label class="v3-res__f">
  883  <input id="r-rut" class="v3-res__in v3-res__in--ro v3-res__in--mono" readonly>
  884  <label class="v3-res__f">
  884  <input id="r-vivero" class="v3-res__in v3-res__in--ro v3-res__in--mono" readonly>
  885  <label class="v3-res__f v3-res__f--wide">
  885  <input id="r-pais" class="v3-res__in v3-res__in--ro" readonly>
  886  <div class="v3-res__f v3-res__f--wide">
  886  <label for="r-prov">
  886  <button type="button" class="v3-res__link" onclick="habilitarEdicionProveedor()" title="Modificar Proveedor (registrar N° Res. Modificación y Fecha)">
  887  <input id="r-prov" class="v3-res__in v3-res__in--ro" readonly oninput="sv('f1-prov', this.value); cacheField('f1-prov')">
  888  <div id="prov-edit-hint" class="v3-res__hint" style="display:none">
  893  <aside class="v3-res__aside" aria-label="Resumen de la resolución">
  894  <section class="v3-res__card v3-res__card--aside">
  895  <div class="v3-res__card-hd">
  896  <p class="v3-res__ref">
  896  <span id="v3-res-sum-ref" class="v3-res__in--mono">
  897  <dl class="v3-res__sum">
  898  <dd id="v3-res-sum-estado">
  899  <dd id="v3-res-sum-fres" class="v3-res__in--mono">
  900  <dd id="v3-res-sum-proceso">
  902  <div class="v3-res__side-actions">
  903  <button type="button" class="v3-res__btn" id="f2-doc-btn" onclick="adjuntarResolucionPDF()">
  904  <button type="button" class="v3-res__btn" id="f2-doc-view" style="display:none">
  905  <button type="button" class="v3-res__btn" onclick="extraerDatosDocumento('f2')">
  906  <div id="f2-extract-result">
  913  <input id="f2-doc-input" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png" style="display:none">
  914  <input id="f2-extract-input" type="file" accept=".pdf,.jpg,.jpeg,.png" style="display:none">
  915  <input id="f2-doc-link-hidden" type="hidden">
  919  <div class="tab-panel" id="t2-1">
  920  <p class="v3-res__note">
  921  <div class="v3-res__tw">
  922  <table id="res-esp-tbl" class="v3-res__tbl">
  932  <tbody id="res-esp-body">
  933  <td colspan="5" class="v3-res__empty">
  939  <footer class="v3-res__nav stage-nav">
  940  <button type="button" class="v3-res__btn" onclick="goStage(1)">
  941  <span class="v3-res__in--mono">
  942  <button type="button" class="v3-res__btn v3-res__btn--primary" onclick="goStage(3)">
```

## Elementos que crea o inyecta el JS dentro de esta pantalla
Detección automática: busca en `js/*.js` funciones que escriben (`innerHTML`, `appendChild`, `createElement`…) en un id de esta pantalla y extrae las etiquetas con `class`/`id` de sus plantillas. Es una **lista orientativa**: no cubre elementos armados con concatenaciones muy dinámicas.

### `limpiarFormSilent` (`11-aprobacion-anulacion.js:1038`) → escribe en `#f2-doc-view`
- (sin elementos con clase/id nuevos en la plantilla)
### `updateReadonlyRefs` (`11-aprobacion-anulacion.js:1598`) → escribe en `#res-esp-body`
- (sin elementos con clase/id nuevos en la plantilla)
### `renderE2` (`85-sustitucion.js:323`) → escribe en `#stage-2`
- `<div class="sus-ban inf">`
- `<span class="sus-sp">`
- `<button class="btn btn-gh btn-sm" onclick=…>`
- `<div class="sus-ban">`
- `<button class="btn btn-nv btn-sm" onclick=…>`
