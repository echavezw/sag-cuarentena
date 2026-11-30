# Etapa VI: inventario de controles (`#stage-6`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 1223). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa6_referencia.md` o en el código fuente indicado allí.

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

## Etiquetas de apertura literales (en orden, tal como están en index_v2.html)
Solo se listan las que llevan algún atributo. Los atributos van completos (solo se acortan los de más de 1500 caracteres). La marca ⚑ indica que el JS crea o inyecta otros elementos con esa clase. Línea = línea del archivo `index_v2.html`.

```html
 1223  <div class="stage" id="stage-6">
 1224  <div class="sec-h">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1225  <div class="sec-n">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1227  <div class="sec-t">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1228  <div class="sec-s">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1230  <div class="sec-actions">
 1233  <div class="tabs">
 1234  <button class="tab active" onclick="showTab(6,0)">
 1238  <div class="tab-panel active" id="t6-0">
 1239  <div class="tab-body">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1240  <div class="info-box">
 1241  <div class="tbl-wrap">
 1242  <table class="tbl" id="plantas-tbl">
 1245  <th style="text-align:center">
 1246  <th style="text-align:center">
 1247  <th style="text-align:center">
 1248  <th style="width:60px;text-align:center">
 1249  <th style="text-align:center">
 1250  <th style="width:80px;text-align:center">
 1251  <th style="text-align:center">
 1252  <th style="text-align:center">
 1254  <tbody id="plantas-body">
 1257  <div id="pend-entrega-box" style="margin-top:14px;padding:12px 14px;border:1px solid var(--gold-bd);background:var(--gold-bg);border-radius:var(--rs)">
 1258  <div style="font-family:var(--serif);font-weight:700;font-size:13px;color:var(--inkv);margin-bottom:6px">
 1259  <div id="pend-var-list" style="font-size:12px;font-family:var(--mono);margin-bottom:8px;color:var(--inkv)">
 1260  <label class="lbl">
 1261  <textarea id="f6-var-pend" oninput="cacheField('f6-var-pend')" rows="2" placeholder="Ej: Variedad X queda pendiente por análisis de Xylella fastidiosa; se tramitará resolución complementaria una vez recibido el resultado.">
 1267  <div class="stage-nav" style="flex-wrap:wrap;gap:6px">
 1268  <button class="btn btn-gh btn-sm" onclick="goStage(5)">
 1269  <span class="stage-pg">
 1270  <button class="btn btn-gh btn-sm" onclick="generarRecuentoPlantas()" title="PDF">
 1270  <svg class="ic" aria-hidden="true">
 1270  <use href="#i-file"/>
 1271  <button class="btn btn-nv btn-sm" onclick="goStage(7)">
```

## Elementos que crea o inyecta el JS dentro de esta pantalla
Detección automática: busca en `js/*.js` funciones que escriben (`innerHTML`, `appendChild`, `createElement`…) en un id de esta pantalla y extrae las etiquetas con `class`/`id` de sus plantillas. Es una **lista orientativa**: no cubre elementos armados con concatenaciones muy dinámicas.

### `limpiarFormSilent` (`11-aprobacion-anulacion.js:1038`) → escribe en `#plantas-body`
- (sin elementos con clase/id nuevos en la plantilla)
### `renderCierreTabs` (`30-sisveg.js:4027`) → escribe en `#plantas-body`
- `<input id="pf-…" oninput=…>`
- `<input id="pf-inc-…" onchange=…>`
- `<input id="est-sps-…" oninput=…>`
- `<input id="est-aviso-0…">`
- `<button onclick=…>`
- `<span class="est-aviso-icon" id="est-aviso-icon-0…" onclick=…>`
- `<span class="badge badge-warn" id="est-avpend-0…">`
- `<input id="est-core-…" oninput=…>`
- `<input id="pf-obs-…" oninput=…>`
- `<td id="pf-total…">`
