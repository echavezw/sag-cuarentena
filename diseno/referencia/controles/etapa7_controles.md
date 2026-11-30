# Etapa VII: inventario de controles (`#stage-7`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 1279). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa7_referencia.md` o en el código fuente indicado allí.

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

## Etiquetas de apertura literales (en orden, tal como están en index_v2.html)
Solo se listan las que llevan algún atributo. Los atributos van completos (solo se acortan los de más de 1500 caracteres). La marca ⚑ indica que el JS crea o inyecta otros elementos con esa clase. Línea = línea del archivo `index_v2.html`.

```html
 1279  <div class="stage" id="stage-7">
 1280  <div class="sec-h">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1281  <div class="sec-n">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1283  <div class="sec-t">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1284  <div class="sec-s">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1286  <div class="sec-actions">
 1287  <button class="btn btn-gh btn-sm" onclick="abrirFichaTdm(null,{resultados:true})" title="Versión final de la ficha bitácora TDM para el archivo del expediente, con resultados">
 1287  <svg class="ic" aria-hidden="true">
 1287  <use href="#i-file"/>
 1290  <div class="tabs">
 1291  <button class="tab active" onclick="showTab(7,0)">
 1295  <div class="tab-panel" id="t7-0">
 1296  <div class="tab-body">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1297  <div class="info-box">
 1298  <div class="fg" style="grid-template-columns:repeat(6,1fr);gap:10px 14px">
 1299  <div class="ff c1 ff-primary">
 1299  <label class="lbl">
 1299  <span class="req">   ⚑ el JS también crea elementos con esta clase (js/43-cond-ambiental.js)
 1299  <input id="f6-nrest" oninput="cacheField('f6-nrest')" style="font-family:var(--mono)" placeholder="Ej: 1234">
 1300  <div class="ff c2">
 1300  <label class="lbl">
 1300  <input type="date" id="f6-frterm" oninput="cacheField('f6-frterm')">
 1301  <div class="ff c2">
 1301  <label class="lbl">
 1302  <select id="f6-afirma" onchange="cacheField('f6-afirma')">
 1302  <option value="">
 1303  <div class="ff c1">
 1303  <label class="lbl">
 1304  <select id="f6-term" onchange="cacheField('f6-term');_complAvisoLiberacion(this)">
 1304  <option value="">
 1306  <hr class="divider">
 1307  <div class="fg" style="grid-template-columns:repeat(6,1fr);gap:10px 14px">
 1308  <div class="ff c1">
 1308  <label class="lbl">
 1309  <select id="f6-lib" onchange="cacheField('f6-lib');_complAvisoLiberacion(this)">
 1309  <option value="">
 1310  <div class="ff c2">
 1310  <label class="lbl">
 1310  <input type="date" id="f6-fent" oninput="cacheField('f6-fent');autoStatusPorEntrega()">
 1311  <div class="ff c2">
 1311  <label class="lbl">
 1312  <select id="f6-stat" onchange="updateStatusBadge();cacheField('f6-stat')" onchange="updateStatusBadge()">
 1313  <option value="">
 1318  <div class="ff c2">
 1318  <label class="lbl">
 1318  <input id="f6-resdestr" oninput="cacheField('f6-resdestr')" placeholder="ej. 300/2026">
 1319  <div class="ff c2">
 1319  <label class="lbl">
 1319  <input type="date" id="f6-fresdestr" oninput="cacheField('f6-fresdestr')">
 1320  <div class="ff c1">
 1321  <label class="lbl">
 1322  <div id="f6-stat-badge" style="padding:6px 8px;min-height:34px;display:flex;align-items:center">
 1323  <span id="status-badge-display" class="badge badge-nv" style="display:none">   ⚑ el JS también crea elementos con esta clase (js/11-aprobacion-anulacion.js, 45-bitacora.js)
 1326  <div class="ff c4">
 1326  <label class="lbl">
 1326  <textarea id="f6-obs" oninput="cacheField('f6-obs')" rows="3" placeholder="Observaciones generales del cierre...">
 1328  <hr class="divider">
 1330  <div style="background:var(--gold-bg);border:1px solid var(--gold-bd);border-radius:var(--rs);padding:14px;margin-top:4px">
 1331  <div style="font-family:var(--serif);font-size:14px;font-weight:700;color:var(--inkv);margin-bottom:12px">
 1332  <div class="fg" style="grid-template-columns:repeat(6,1fr);gap:10px 14px">
 1333  <div class="ff c3">
 1333  <label class="lbl">
 1333  <input id="f6-firma-resp" placeholder="Nombre del funcionario...">
 1334  <div class="ff c2">
 1334  <label class="lbl">
 1334  <input id="f6-firma-cargo" placeholder="Inspector, Profesional...">
 1335  <div class="ff c1">
 1335  <label class="lbl">
 1335  <input id="f6-firma-tel" placeholder="+56 2 ...">
 1336  <div class="ff c3">
 1336  <label class="lbl">
 1336  <input type="email" id="f6-firma-email" placeholder="correo@sag.gob.cl">
 1342  <div class="stage-nav" style="flex-wrap:wrap;gap:6px">
 1343  <button class="btn btn-gh btn-sm" onclick="goStage(6)">
 1344  <span class="stage-pg">
 1345  <div style="display:flex;gap:5px">
 1346  <button type="button" class="btn btn-gh btn-sm" onclick="subirDoc(3)" style="font-size:12px;color:var(--gd)" title="Acepta PDF, imagen o Word — resolución de término firmada o informe de término (F-IIT-IMP-PA-016)">
 1346  <svg class="ic" aria-hidden="true">
 1346  <use href="#i-file-in"/>
 1347  <button type="button" class="btn btn-gh btn-sm" onclick="generarBorradorTerminoCPE()" title="Genera borrador Word de Resolución de Término CPE">
 1347  <svg class="ic" aria-hidden="true">
 1347  <use href="#i-file"/>
 1348  <button class="btn btn-gh btn-sm" onclick="generarInformeTermino()" title="PDF">
 1348  <svg class="ic" aria-hidden="true">
 1348  <use href="#i-file"/>
 1349  <button class="btn btn-gh btn-sm" onclick="generarActaEntrega()" title="PDF">
 1349  <svg class="ic" aria-hidden="true">
 1349  <use href="#i-file"/>
```

## Elementos que crea o inyecta el JS dentro de esta pantalla
Detección automática: busca en `js/*.js` funciones que escriben (`innerHTML`, `appendChild`, `createElement`…) en un id de esta pantalla y extrae las etiquetas con `class`/`id` de sus plantillas. Es una **lista orientativa**: no cubre elementos armados con concatenaciones muy dinámicas.

_No se detectaron escrituras del JS en los ids de esta pantalla._
