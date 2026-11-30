# Etapa III · Ingreso ECA: inventario de controles (`#stage-3`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 949). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa3_referencia.md` o en el código fuente indicado allí.

## Contenedor y pestañas
- Contenedor: `<div class="stage v3-ing" id="stage-3">` (la clase `active` la pone `goStage(n)`).
- Botones de pestaña (`showTab` busca `#stage-3 .tab` y `#stage-3 .tab-panel`):
  - `class="tab v3-ing__tab active"` · `onclick="showTab(3,0)"` · «Verificación y Establecimiento del Material»
  - `class="tab v3-ing__tab"` · `onclick="showTab(3,1);renderConsolidadoEspecies()"` · «Consolidado por Especie»
- Paneles: `#t3-0` (`class="tab-panel active"`), `#t3-1` (`class="tab-panel"`)

## Campos (`input`, `select`, `textarea`)
| id | etiqueta | control / type | atributos | manejadores | opciones |
|---|---|---|---|---|---|
| `f3-fing` |  | input date | — | `oninput`→calcAnioIng | — |
| `f3-anio` | Fecha Ingreso ECA | input text | readonly | — | — |
| `f3-cub` | Año Ingreso auto | select | — | — | ⚠ en el HTML solo hay la opción base; el JS agrega el resto · (value vacío)=— Seleccionar — |
| `f3-cub2` | Cubículo— Seleccionar — | select | — | — | ⚠ en el HTML solo hay la opción base; el JS agrega el resto · (value vacío)=— |
| `f3-estado` | Cubículo 2 (opcional)— | select | — | `onchange`→onS3Estado | (value vacío)=— · Injertada · No Recibida · No Recibida/Destruida en Punto de Ingreso · Plantada · Recibida |
| `f3-finj` | Estado —InjertadaNo RecibidaNo Recibida/Destruida en Punto de IngresoPlantadaRecibida | input date | — | `oninput`→calcLev | — |
| `f3-flev` | Fecha Injertación / Plantación | input date | readonly | — | — |
| `f3-frc1` | Fecha Levantamiento Est. calc | input date | — | `oninput`→evaluarRecuento, markDirty | — |
| `f3-frc2` | Fecha Brotación 1 día 30–45 | input date | — | `oninput`→evaluarRecuento, markDirty | — |
| `f3-nplan` | Fecha Brotación 2 antes del muestreo | input number | min="0" | — | — |
| `f3-nvar` | N° Plantas Estab. | input number | min="0" | — | — |
| `f3-resdestr` | N° Variedades | input text | placeholder="ej. 300/2026" | `oninput`→cacheField | — |
| `f3-fresdestr` | N° Res. Destrucción/Eliminación | input date | — | `oninput`→cacheField | — |
| `f3-aviso` |  | input hidden | — | — | — |
| `vb-q` |  | input search | placeholder="Buscar variedad o especie…" autocomplete="off" | `oninput`→_vbFiltrar; `onkeydown`→_vbFiltrar, _vbIrPrimera, event.preventDefault | — |

## Botones
| id | texto | class | manejador |
|---|---|---|---|
| `—` | Verificación y Establecimiento del Material | `tab v3-ing__tab active` | `onclick`→`showTab(3,0)` |
| `—` | Consolidado por Especie | `tab v3-ing__tab` | `onclick`→`showTab(3,1);renderConsolidadoEspecies()` |
| `—` | Acta Recepción | `v3-ing__btn` | `onclick`→`generarActaRecepcion()` |
| `—` | Acta Injertación | `v3-ing__btn` | `onclick`→`generarActaInjertacion()` |
| `—` | Ficha CPE | `v3-ing__btn` | `onclick`→`generarFichaCPE()` |
| `—` | + Agregar fila | `v3-ing__btn v3-ing__btn--primary` | `onclick`→`addVerifRow()` |
| `—` | Hoja de terreno / TDM (M) | `—` | `onclick`→`_vbOrdenar('m')` |
| `—` | Alfabético | `—` | `onclick`→`_vbOrdenar('alfa')` |
| `—` | Original | `—` | `onclick`→`_vbOrdenar('orig')` |
| `—` | Pegar columna | `v3-ing__btn v3-ing__btn--sm` | `onclick`→`_vbPegarAyuda()` |
| `—` | Atajos | `v3-ing__btn v3-ing__btn--sm` | `onclick`→`_vbAtajos()` |
| `—` | = Establ. | `v3-ing__lnk o` | `onclick`→`_vbIgualEstab('vbr1')` |
| `—` | ↓ Llenar | `v3-ing__lnk` | `onclick`→`_vbLlenarAbrir('vbr1',this)` |
| `—` | = R1 | `v3-ing__lnk o` | `onclick`→`_vbIgualCol('vbr2','vbr1')` |
| `—` | ↓ Llenar | `v3-ing__lnk` | `onclick`→`_vbLlenarAbrir('vbr2',this)` |
| `—` | ↓ Llenar | `v3-ing__lnk` | `onclick`→`_vbLlenarAbrir('vbrot',this)` |
| `—` | ← II. Resolución | `v3-ing__btn` | `onclick`→`goStage(2)` |
| `—` | IV. Análisis → | `v3-ing__btn v3-ing__btn--primary` | `onclick`→`goStage(4)` |

## Otros elementos con id (destinos del JS: contenedores, tablas, avisos)
| id | tag | class | lo usa el JS en (primera línea de cada archivo) |
|---|---|---|---|
| `stage-3` | div | `stage v3-ing` | — |
| `res-bar-3` | div | `res-bar` | — |
| `rb3-res` | div | `rb-val` | — |
| `rb3-imp` | div | `rb-txt` | — |
| `rb3-sol` | div | `rb-txt` | — |
| `t3-0` | div | `tab-panel active` | — |
| `recuento-estado` | div | `v3-ing__recuento` | 20-brotacion.js:54 |
| `vb-tb` | div | `vb-tb v3-ing__tb` | — |
| `vb-seg` | span | `vb-seg v3-ing__seg` | — |
| `vb-cnt` | span | `vb-cnt v3-ing__cnt` | 21-etapa3-variedades.js:57 |
| `vmue-resumen` | div | `vmue-res v3-ing__mue` | 80-inicio.js:1083 |
| `verif-tbl` | table | `tbl v3-ing__tbl` | 11-aprobacion-anulacion.js:1900 |
| `ok-all-icon` | span | `—` | 11-aprobacion-anulacion.js:1895 |
| `verif-body` | tbody | `—` | 10-core.js:1253, 11-aprobacion-anulacion.js:1676, 20-brotacion.js:28 … |
| `t3-1` | div | `tab-panel` | — |
| `esp-consolidado` | div | `—` | 11-aprobacion-anulacion.js:1072 |

## Etiquetas de apertura literales (en orden, tal como están en index_v2.html)
Solo se listan las que llevan algún atributo. Los atributos van completos (solo se acortan los de más de 1500 caracteres). La marca ⚑ indica que el JS crea o inyecta otros elementos con esa clase. Línea = línea del archivo `index_v2.html`.

```html
  949  <div class="stage v3-ing" id="stage-3">
  951  <div class="sec-h v3-ing__head">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
  952  <div class="v3-ing__title">
  958  <div id="res-bar-3" class="res-bar" style="display:none">
  959  <div class="rb-lbl">
  959  <div class="rb-val" id="rb3-res">
  960  <div class="rb-sep">
  961  <div class="rb-lbl">
  961  <div class="rb-txt" id="rb3-imp">
  962  <div class="rb-sep">
  963  <div class="rb-lbl">
  963  <div class="rb-txt" id="rb3-sol">
  966  <nav class="v3-ing__tabs" role="tablist">
  967  <button type="button" class="tab v3-ing__tab active" role="tab" onclick="showTab(3,0)">
  968  <button type="button" class="tab v3-ing__tab" role="tab" onclick="showTab(3,1);renderConsolidadoEspecies()">
  972  <div class="tab-panel active" id="t3-0">
  974  <div class="v3-ing__layout">
  975  <section class="v3-ing__card">
  976  <div class="v3-ing__card-hd">
  977  <div class="v3-ing__grid">
  978  <label class="v3-ing__f v3-ing__f--3">
  978  <input type="date" id="f3-fing" class="v3-ing__in" oninput="calcAnioIng()">
  979  <label class="v3-ing__f v3-ing__f--2">
  979  <input type="text" id="f3-anio" class="v3-ing__in v3-ing__mono" readonly>
  980  <label class="v3-ing__f v3-ing__f--2">
  980  <select id="f3-cub" class="v3-ing__in">
  980  <option value="">
  981  <label class="v3-ing__f v3-ing__f--2">
  981  <select id="f3-cub2" class="v3-ing__in">
  981  <option value="">
  982  <label class="v3-ing__f v3-ing__f--3">
  983  <select id="f3-estado" class="v3-ing__in" onchange="onS3Estado()">
  984  <option value="">
  987  <label class="v3-ing__f v3-ing__f--3">
  987  <input type="date" id="f3-finj" class="v3-ing__in" oninput="calcLev()">
  988  <label class="v3-ing__f v3-ing__f--3">
  988  <input type="date" id="f3-flev" class="v3-ing__in" readonly>
  989  <label class="v3-ing__f v3-ing__f--3">
  989  <input type="date" id="f3-frc1" class="v3-ing__in" oninput="evaluarRecuento();markDirty()">
  990  <label class="v3-ing__f v3-ing__f--3">
  990  <input type="date" id="f3-frc2" class="v3-ing__in" oninput="evaluarRecuento();markDirty()">
  992  <label class="v3-ing__f v3-ing__f--2">
  992  <input type="number" id="f3-nplan" class="v3-ing__in v3-ing__mono" min="0">
  993  <label class="v3-ing__f v3-ing__f--2">
  993  <input type="number" id="f3-nvar" class="v3-ing__in v3-ing__mono" min="0">
  994  <label class="v3-ing__f v3-ing__f--4">
  994  <input type="text" id="f3-resdestr" class="v3-ing__in v3-ing__mono" placeholder="ej. 300/2026" oninput="cacheField('f3-resdestr')">
  995  <label class="v3-ing__f v3-ing__f--4">
  995  <input type="date" id="f3-fresdestr" class="v3-ing__in" oninput="cacheField('f3-fresdestr')">
  997  <input type="hidden" id="f3-aviso">
 1000  <aside class="v3-ing__aside" aria-label="Recuento y documentos">
 1001  <section class="v3-ing__card v3-ing__card--aside">
 1002  <div class="v3-ing__card-hd">
 1003  <div id="recuento-estado" class="v3-ing__recuento">
 1005  <section class="v3-ing__card v3-ing__card--aside">
 1006  <div class="v3-ing__card-hd">
 1007  <div class="v3-ing__side-actions">
 1008  <button type="button" class="v3-ing__btn" onclick="generarActaRecepcion()">
 1009  <button type="button" class="v3-ing__btn" onclick="generarActaInjertacion()">
 1010  <button type="button" class="v3-ing__btn" onclick="generarFichaCPE()">
 1016  <section class="v3-ing__card v3-ing__card--table">
 1017  <div class="v3-ing__card-hd v3-ing__tablehd">
 1019  <button type="button" class="v3-ing__btn v3-ing__btn--primary" onclick="addVerifRow()">
 1022  <div class="vb-tb v3-ing__tb" id="vb-tb">
 1023  <input type="search" id="vb-q" class="v3-ing__in v3-ing__search" placeholder="Buscar variedad o especie…" autocomplete="off" oninput="_vbFiltrar()" onkeydown="if(event.key==='Escape'){this.value='';_vbFiltrar();}else if(event.key==='Enter'){event.preventDefault();_vbIrPrimera();}">
 1024  <span class="v3-ing__lbl">
 1025  <span class="vb-seg v3-ing__seg" id="vb-seg">
 1026  <button type="button" data-o="m" onclick="_vbOrdenar('m')" title="Mismo orden que la hoja de terreno, la ficha TDM y las etiquetas">
 1027  <button type="button" data-o="alfa" onclick="_vbOrdenar('alfa')">
 1028  <button type="button" data-o="orig" onclick="_vbOrdenar('orig')">
 1030  <span class="vb-cnt v3-ing__cnt" id="vb-cnt">
 1031  <span class="v3-ing__sp">
 1032  <button type="button" class="v3-ing__btn v3-ing__btn--sm" onclick="_vbPegarAyuda()">
 1033  <button type="button" class="v3-ing__btn v3-ing__btn--sm" onclick="_vbAtajos()">
 1036  <div class="vmue-res v3-ing__mue" id="vmue-resumen" hidden>
 1038  <div class="v3-ing__tw">
 1039  <table class="tbl v3-ing__tbl" id="verif-tbl">
 1042  <th rowspan="2" class="v3-ing__c" style="width:44px;cursor:pointer" onclick="toggleAllVerifChecks()" title="Marcar/desmarcar todos">
 1042  <span id="ok-all-icon">
 1043  <th rowspan="2" class="v3-ing__c" style="width:52px" title="N° de muestra (M) de la etiqueta, asignado en Etapa IV">
 1044  <th rowspan="2" style="width:160px">
 1045  <th rowspan="2" style="width:110px">
 1046  <th rowspan="2" style="width:100px">
 1047  <th colspan="2" class="v3-ing__g">
 1048  <th colspan="4" class="v3-ing__g v3-ing__g--est">
 1049  <th rowspan="2" style="width:150px" title="Calculado: vale R2; si no hay R2, R1. Con 0 plantas no se muestrea.">
 1050  <th rowspan="2" class="v3-ing__l">
 1051  <th rowspan="2" style="width:28px">
 1054  <th class="v3-ing__c" style="width:75px">
 1055  <th class="v3-ing__c" style="width:75px">
 1056  <th class="v3-ing__c v3-ing__est" style="width:95px">
 1057  <th class="v3-ing__c v3-ing__est" style="width:92px" title="Brotación 1: entre los 30 y 45 días después de la injertación">
 1057  <span class="v3-ing__sub">
 1058  <button type="button" class="v3-ing__lnk o" onclick="_vbIgualEstab('vbr1')">   ⚑ el JS también crea elementos con esta clase (js/45-bitacora.js)
 1059  <button type="button" class="v3-ing__lnk" onclick="_vbLlenarAbrir('vbr1',this)">
 1060  <th class="v3-ing__c v3-ing__est" style="width:92px" title="Brotación 2: antes de la primera toma de muestra">
 1060  <span class="v3-ing__sub">
 1061  <button type="button" class="v3-ing__lnk o" onclick="_vbIgualCol('vbr2','vbr1')">   ⚑ el JS también crea elementos con esta clase (js/45-bitacora.js)
 1062  <button type="button" class="v3-ing__lnk" onclick="_vbLlenarAbrir('vbr2',this)">
 1063  <th class="v3-ing__c v3-ing__est" style="width:110px" title="Valor vigente: R2 si existe; si no, R1. Si no hay brotaciones registradas, se ingresa a mano.">
 1063  <span class="v3-ing__sub">
 1064  <button type="button" class="v3-ing__lnk" onclick="_vbLlenarAbrir('vbrot',this)">
 1067  <tbody id="verif-body">
 1074  <div class="tab-panel" id="t3-1">
 1075  <div id="esp-consolidado">
 1078  <footer class="v3-ing__nav stage-nav">
 1079  <button type="button" class="v3-ing__btn" onclick="goStage(2)">
 1080  <span class="v3-ing__mono">
 1081  <button type="button" class="v3-ing__btn v3-ing__btn--primary" onclick="goStage(4)">
```

## Elementos que crea o inyecta el JS dentro de esta pantalla
Detección automática: busca en `js/*.js` funciones que escriben (`innerHTML`, `appendChild`, `createElement`…) en un id de esta pantalla y extrae las etiquetas con `class`/`id` de sus plantillas. Es una **lista orientativa**: no cubre elementos armados con concatenaciones muy dinámicas.

### `limpiarFormSilent` (`11-aprobacion-anulacion.js:1038`) → escribe en `#esp-consolidado`
- (sin elementos con clase/id nuevos en la plantilla)
### `loadCubiculos` (`11-aprobacion-anulacion.js:1317`) → escribe en `#f3-cub2`
- (sin elementos con clase/id nuevos en la plantilla)
### `renderConsolidadoEspecies` (`11-aprobacion-anulacion.js:1791`) → escribe en `#verif-body`
- `<div class="tbl-wrap">`
### `_vbFiltrar` (`21-etapa3-variedades.js:46`) → escribe en `#vb-cnt`
- (sin elementos con clase/id nuevos en la plantilla)
### `_vbLlenarAbrir` (`21-etapa3-variedades.js:120`) → escribe en `#vb-q`
- `<div class="r">`
- `<input id="vb-pop-v…">`
- `<button class="btn btn-gh btn-sm" onclick=…>`
- `<button class="btn btn-nv btn-sm" onclick=…>`
### `addVerifRow` (`21-etapa3-variedades.js:309`) → escribe en `#verif-body`
- (sin elementos con clase/id nuevos en la plantilla)
