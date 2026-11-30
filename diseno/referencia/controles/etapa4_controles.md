# Etapa IV: inventario de controles (`#stage-4`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 1088). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa4_referencia.md` o en el código fuente indicado allí.

## Contenedor y pestañas
- Contenedor: `<div class="stage" id="stage-4">` (la clase `active` la pone `goStage(n)`).
- Botones de pestaña (`showTab` busca `#stage-4 .tab` y `#stage-4 .tab-panel`):
  - `class="tab active"` · `onclick="showTab(4,0)"` · «Virológico»
  - `class="tab"` · `onclick="showTab(4,1)"` · «Micológico»
  - `class="tab"` · `onclick="showTab(4,2)"` · «Bacteriológico»
  - `class="tab"` · `onclick="showTab(4,3)"` · «Fitoplasma»
  - `class="tab"` · `onclick="showTab(4,4)"` · «Entomológico»
  - `class="tab"` · `onclick="showTab(4,5)"` · «Nematológico»
- Paneles: `#t4-0` (`class="tab-panel active"`), `#t4-1` (`class="tab-panel"`), `#t4-2` (`class="tab-panel"`), `#t4-3` (`class="tab-panel"`), `#t4-4` (`class="tab-panel"`), `#t4-5` (`class="tab-panel"`)
- Pie `.stage-nav`: «&#8592; III. ECA» `goStage(3)`; «V. Cobro &#8594;» `goStage(5)`

## Campos (`input`, `select`, `textarea`)
| id | etiqueta | control / type | atributos | manejadores | opciones |
|---|---|---|---|---|---|

## Botones
| id | texto | class | manejador |
|---|---|---|---|
| `—` | Auto-cargar plagas | `btn btn-gh btn-sm` | `onclick`→`autoCargarAnalisis()` |
| `—` | Muestreo | `btn btn-gh btn-sm` | `onclick`→`ddToggle(this,event)` |
| `—` | Sugerir fechas de muestreo | `—` | `onclick`→`ddClose();sugerirFechasMuestreo()` |
| `—` | Hoja de terreno de esta resolución | `—` | `onclick`→`ddClose();abrirHojaTerrenoRegistro()` |
| `—` | Etiquetas de muestreo | `—` | `onclick`→`ddClose();abrirEtiquetasMuestreoEtapa4()` |
| `—` | Marcar muestras tomadas | `—` | `onclick`→`ddClose();abrirMuestrasTomadas()` |
| `—` | Postergar muestreo | `—` | `onclick`→`ddClose();abrirPostergarMuestreo()` |
| `—` | Registrar variedades sin muestrear | `—` | `onclick`→`ddClose();abrirComplementario()` |
| `—` | Resumen SISVEG / SPS | `—` | `onclick`→`ddClose();abrirResumenSisveg()` |
| `—` | Plagas por variedad | `—` | `onclick`→`ddClose();abrirPlagasPorVariedad()` |
| `—` | Ficha bitácora TDM (Word / PDF) | `—` | `onclick`→`ddClose();abrirFichaTdm()` |
| `—` | Cambio Condiciones | `btn btn-gh btn-sm` | `onclick`→`abrirModalCondiciones(document.getElementById('f1-nsol')?.value\|\|'')` |
| `—` | Virológico | `tab active` | `onclick`→`showTab(4,0)` |
| `—` | Micológico | `tab` | `onclick`→`showTab(4,1)` |
| `—` | Bacteriológico | `tab` | `onclick`→`showTab(4,2)` |
| `—` | Fitoplasma | `tab` | `onclick`→`showTab(4,3)` |
| `—` | Entomológico | `tab` | `onclick`→`showTab(4,4)` |
| `—` | Nematológico | `tab` | `onclick`→`showTab(4,5)` |
| `—` | ← III. ECA | `btn btn-gh btn-sm` | `onclick`→`goStage(3)` |
| `—` | V. Cobro → | `btn btn-nv btn-sm` | `onclick`→`goStage(5)` |

## Otros elementos con id (destinos del JS: contenedores, tablas, avisos)
| id | tag | class | lo usa el JS en (primera línea de cada archivo) |
|---|---|---|---|
| `stage-4` | div | `stage` | — |
| `cond-badge-ficha` | span | `badge badge-gd` | 43-cond-ambiental.js:124 |
| `cond-bitacora-wrap` | div | `—` | — |
| `cond-bit-toggle-icon` | span | `—` | 44-alertas.js:132 |
| `cond-bit-count` | span | `—` | 44-alertas.js:143 |
| `cond-bitacora-body` | div | `—` | 44-alertas.js:131 |
| `cond-bitacora-tbody` | tbody | `—` | 44-alertas.js:142 |
| `tabs-4` | div | `tabs` | — |
| `res-bar-4` | div | `res-bar` | — |
| `rb4-res` | div | `rb-val` | — |
| `rb4-imp` | div | `rb-txt` | — |
| `compl-banner` | div | `—` | 22-muestreo-fechas.js:605 |
| `an-tabs-wrap` | div | `—` | — |
| `t4-0` | div | `tab-panel active` | — |
| `an-body-0` | div | `tab-body` | — |
| `t4-1` | div | `tab-panel` | — |
| `an-body-1` | div | `tab-body` | — |
| `t4-2` | div | `tab-panel` | — |
| `an-body-2` | div | `tab-body` | — |
| `t4-3` | div | `tab-panel` | — |
| `an-body-3` | div | `tab-body` | — |
| `t4-4` | div | `tab-panel` | — |
| `an-body-4` | div | `tab-body` | — |
| `t4-5` | div | `tab-panel` | — |
| `an-body-5` | div | `tab-body` | 22-muestreo-fechas.js:1046 |

## Etiquetas de apertura literales (en orden, tal como están en index_v2.html)
Solo se listan las que llevan algún atributo. Los atributos van completos (solo se acortan los de más de 1500 caracteres). La marca ⚑ indica que el JS crea o inyecta otros elementos con esa clase. Línea = línea del archivo `index_v2.html`.

```html
 1088  <div class="stage" id="stage-4">
 1089  <div class="sec-h">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1090  <div class="sec-n">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1092  <div class="sec-t">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1093  <div class="sec-s">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1095  <div class="sec-actions">
 1096  <button class="btn btn-gh btn-sm" onclick="autoCargarAnalisis()">
 1097  <div class="dd">   ⚑ el JS también crea elementos con esta clase (js/22-muestreo-fechas.js)
 1098  <button type="button" class="btn btn-gh btn-sm" aria-haspopup="menu" aria-expanded="false" onclick="ddToggle(this,event)">
 1098  <svg class="ic" aria-hidden="true">
 1098  <use href="#i-chev-d"/>
 1099  <div class="dd-menu" role="menu">   ⚑ el JS también crea elementos con esta clase (js/22-muestreo-fechas.js)
 1100  <button type="button" role="menuitem" onclick="ddClose();sugerirFechasMuestreo()" title="Calcula y completa fechas estimadas de muestreo vacías según lógica estacional">
 1101  <button type="button" role="menuitem" onclick="ddClose();abrirHojaTerrenoRegistro()" title="Hoja de terreno solo de esta resolución: tabla de variedades por N° M y resumen SISVEG / SPS de cada fecha de muestreo">
 1101  <svg class="ic" aria-hidden="true">
 1101  <use href="#i-printer"/>
 1102  <button type="button" role="menuitem" onclick="ddClose();abrirEtiquetasMuestreoEtapa4()" title="Etiquetas para las bolsas de muestra, antes de tener folio y correlativo">
 1103  <button type="button" role="menuitem" onclick="ddClose();abrirMuestrasTomadas()" title="Marcar qué muestras (N° M) se tomaron">
 1104  <button type="button" role="menuitem" onclick="ddClose();abrirPostergarMuestreo()" title="Reprogramar un muestreo (p.ej. brotación insuficiente); corre en cascada FEM y CCAA de los análisis siguientes">
 1105  <button type="button" role="menuitem" onclick="ddClose();abrirComplementario()" title="Registrar variedades que quedaron sin muestrear: crea análisis complementarios con sus propias fechas de cambio de condiciones (CCAA) y muestreo (TDM)">
 1106  <button type="button" role="menuitem" onclick="ddClose();abrirResumenSisveg()" title="Muestras, plagas y análisis por tipo y especie, con totales, para SISVEG y la SPS">
 1107  <button type="button" role="menuitem" onclick="ddClose();abrirPlagasPorVariedad()" title="Cuadro de qué plagas se analizan en cada variedad, según brotación; filtro por análisis, impresión y Excel">
 1109  <button type="button" role="menuitem" onclick="ddClose();abrirFichaTdm()" title="Ficha para archivo en papel: plagas a analizar, muestreos con folio y correlativos SISVEG, fechas de ingreso e injertación">
 1109  <svg class="ic" aria-hidden="true">
 1109  <use href="#i-file"/>
 1112  <button class="btn btn-gh btn-sm" onclick="abrirModalCondiciones(document.getElementById('f1-nsol')?.value||'')" title="Solicitar cambio de condiciones ambientales para esta solicitud">
 1112  <svg class="ic" aria-hidden="true">
 1112  <use href="#i-mail"/>
 1113  <span id="cond-badge-ficha" class="badge badge-gd" style="display:none;font-size:12px">   ⚑ el JS también crea elementos con esta clase (js/43-cond-ambiental.js, 45-bitacora.js)
 1116  <div id="cond-bitacora-wrap" style="margin-bottom:14px">
 1117  <div style="display:flex;align-items:center;gap:8px;cursor:pointer" onclick="_toggleBitacoraCondiciones()">
 1118  <span id="cond-bit-toggle-icon" style="font-size:12px;transition:transform .15s">
 1119  <span style="font-size:12px;font-weight:600;color:var(--g600)">
 1119  <svg class="ic" aria-hidden="true">
 1119  <use href="#i-thermo"/>
 1120  <span id="cond-bit-count" style="font-size:12px;color:var(--g400)">
 1122  <div id="cond-bitacora-body" style="display:none;margin-top:8px;border:1px solid var(--g200);border-radius:var(--rs);overflow:auto;max-height:260px">
 1123  <table class="tbl" style="width:100%">
 1127  <tbody id="cond-bitacora-tbody">
 1127  <td colspan="6" style="text-align:center;padding:10px;color:var(--g400)">
 1131  <div class="tabs" id="tabs-4">
 1132  <button class="tab active" onclick="showTab(4,0)">
 1133  <button class="tab" onclick="showTab(4,1)">
 1134  <button class="tab" onclick="showTab(4,2)">
 1135  <button class="tab" onclick="showTab(4,3)">
 1136  <button class="tab" onclick="showTab(4,4)">
 1137  <button class="tab" onclick="showTab(4,5)">
 1140  <div id="res-bar-4" class="res-bar" style="display:none;border-radius:0">
 1141  <div class="rb-lbl">
 1141  <div class="rb-val" id="rb4-res">
 1142  <div class="rb-sep">
 1143  <div class="rb-lbl">
 1143  <div class="rb-txt" id="rb4-imp">
 1146  <div id="compl-banner" style="display:none;margin:10px 0 0">
 1149  <div id="an-tabs-wrap">
 1150  <div class="tab-panel active" id="t4-0">
 1150  <div class="tab-body" id="an-body-0">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1151  <div class="tab-panel" id="t4-1">
 1151  <div class="tab-body" id="an-body-1">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1152  <div class="tab-panel" id="t4-2">
 1152  <div class="tab-body" id="an-body-2">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1153  <div class="tab-panel" id="t4-3">
 1153  <div class="tab-body" id="an-body-3">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1154  <div class="tab-panel" id="t4-4">
 1154  <div class="tab-body" id="an-body-4">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1155  <div class="tab-panel" id="t4-5">
 1155  <div class="tab-body" id="an-body-5">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1158  <div class="stage-nav">
 1159  <button class="btn btn-gh btn-sm" onclick="goStage(3)">
 1160  <span class="stage-pg">
 1161  <button class="btn btn-nv btn-sm" onclick="goStage(5)">
```

## Elementos que crea o inyecta el JS dentro de esta pantalla
Detección automática: busca en `js/*.js` funciones que escriben (`innerHTML`, `appendChild`, `createElement`…) en un id de esta pantalla y extrae las etiquetas con `class`/`id` de sus plantillas. Es una **lista orientativa**: no cubre elementos armados con concatenaciones muy dinámicas.

### `_complBanner` (`22-muestreo-fechas.js:604`) → escribe en `#compl-banner`
- (sin elementos con clase/id nuevos en la plantilla)
