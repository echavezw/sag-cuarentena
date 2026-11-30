# Capacidad: inventario de controles (`#stage-capacidad`)
Generado automáticamente de `public/index_v2.html` (espejo de producción, 2026-11-30; el bloque va de la línea 1900 a la 1946). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La columna «lo usa el JS en» es una búsqueda textual del id en `js/*.js` (primera línea por archivo, máx. 6 archivos; no exhaustiva). Lo que el JS crea dinámicamente (veredicto, anillo, KPIs, gráfico, mapa, tablas y TODA la pestaña «Condición ambiental») NO aparece en las tablas de HTML: está en el último apartado y en `capacidad_referencia.md`.

**Dos pantallas en un solo stage:** `#cap-p-ocup` (Ocupación y proyección; HTML estático + JS) y `#cap-p-cond` (Condición ambiental; el HTML trae solo `<div id="cap-p-cond" hidden></div>` y `condRender()` lo llena entero). Inventario de la segunda: último apartado.

## Contenedor y pestañas
- Contenedor: `<div class="stage" id="stage-capacidad">` (la clase `active` la pone `goStage(n)`). Al entrar, `goStage` (js/10-core.js:1230) llama `capRender()` y `capCargarRecepcion()` a los 60 ms y, si `#cap-p-cond` no está `hidden`, también `condRender()`.
- Pestañas `#cap-tabs` (`role="tablist"`). `capTab(k)` (js/80-inicio.js:820) busca `#cap-p-ocup`, `#cap-p-cond` y `#cap-tabs .tab` y activa por **`data-k`**:
  - `class="tab active"` · `data-k="ocup"` · `capTab('ocup')` · «Ocupación y proyección»
  - `class="tab"` · `data-k="cond"` · `capTab('cond')` · «Condición ambiental»
- Paneles: `#cap-p-ocup` (visible) y `#cap-p-cond` (`hidden`). `capTab` alterna el atributo `hidden`, no clases.

## Campos (`input`, `select`, `textarea`)
| id | etiqueta | control / type | atributos | manejadores | opciones | lo usa el JS en |
|---|---|---|---|---|---|---|
| `cap-hor` | Horizonte | select | — | `onchange`→capRender | 6 · 12* · 18 | 48-capacidad.js:91, 80-inicio.js:350 |
| `cap-umb` | Mínimo libres (umbral) | input number | min="0" max="70" value="5" style="width:64px" | `oninput`→capRender | — | 48-capacidad.js:92 |
| `cap-perm` | Permanencia mínima | select | — | `onchange`→capRender | 12* · 15 · 18 | 48-capacidad.js:93 |
| `cap-anio` | Registros desde año | input number | min="2000" max="2099" value="2023" style="width:72px" | `oninput`→capRender | — | 48-capacidad.js:94, 51-importadores.js:57, 52-seguimiento-herramientas.js:1007, 91-consultas-rapidas.js:67 |
| `cap-sinres` | Incluir solicitudes sin resolución | input checkbox | checked | `onchange`→capRender | — | 48-capacidad.js:95 |
| `cap-comp` | Compartir cubículo (mismo origen, ≤ plantas) | input checkbox | — | `onchange`→capRender | — | 48-capacidad.js:96 |
| `cap-maxpl` | (sin label propio) N° máximo de plantas, dentro del label de `cap-comp` | input number | min="10" max="500" value="80" style="width:58px" | `oninput`→capRender | — | 48-capacidad.js:97 |
(* = `selected` en el HTML.) Todos los controles del bloque «Parámetros de cálculo» llaman `capRender()`; `capRender` los lee otra vez con `getElementById` en `_capCalcular()` (ver «Dependencias» en `capacidad_referencia.md`).

## Botones
| id | texto | class | manejador |
|---|---|---|---|
| `—` | Actualizar | `btn btn-gh btn-sm` | `onclick`→capRender, capCargarRecepcion |
| `—` | Excel | `btn btn-gh btn-sm` | `onclick`→capExportarExcel |
| `—` | Ocupación y proyección | `tab active` | `onclick`→capTab |
| `—` | Condición ambiental | `tab` | `onclick`→capTab |

## Otros elementos con id (destinos del JS: contenedores, tablas, avisos)
| id | tag | class | lo usa el JS en (primera línea de cada archivo) |
|---|---|---|---|
| `stage-capacidad` | div | `stage` | — |
| `cap-tabs` | div | `tabs` | 80-inicio.js:823 |
| `cap-p-ocup` | div | `—` | 80-inicio.js:821 |
| `cap-inv` | div | `cap-chips` | 48-capacidad.js:187 |
| `cap-verdict` | div | `—` | 48-capacidad.js:185, 50-tramites.js:172 |
| `cap-anillo` | div | `cap-card cap-anillo` | 48-capacidad.js:227 |
| `cap-kpis` | div | `cap-kpis` | 48-capacidad.js:183 |
| `cap-chart` | div | `—` | 48-capacidad.js:245 |
| `cap-map` | div | `cap-map` | 48-capacidad.js:277 |
| `cap-inact` | span | `—` | 48-capacidad.js:279 |
| `cap-t-lib` | table | `cap-tbl` | 48-capacidad.js:284 |
| `cap-t-pend` | table | `cap-tbl` | 48-capacidad.js:285 |
| `cap-p-cond` | div | `—` | 10-core.js:1230, 80-inicio.js:821 |

## Etiquetas de apertura literales (en orden, tal como están en index_v2.html)
Solo se listan las que llevan algún atributo. Los atributos van completos (las cadenas de más de 1500 caracteres se acortan). La marca ⚑ indica que el JS crea o inyecta otros elementos con esa clase (se listan los archivos). Línea = línea de `index_v2.html`.

```html
 1900  <div class="stage" id="stage-capacidad">
 1901  <div class="sec-h">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1902  <div class="sec-n">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1904  <div class="sec-t">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1905  <div class="sec-s">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1907  <div class="sec-actions">
 1908  <button class="btn btn-gh btn-sm" onclick="capRender();capCargarRecepcion()">
 1908  <svg class="ic" aria-hidden="true">
 1908  <use href="#i-refresh"/>
 1909  <button class="btn btn-gh btn-sm" onclick="capExportarExcel()">
 1909  <svg class="ic" aria-hidden="true">
 1909  <use href="#i-download"/>
 1912  <div class="tabs" id="cap-tabs" role="tablist">
 1913  <button class="tab active" data-k="ocup" onclick="capTab('ocup')">
 1914  <button class="tab" data-k="cond" onclick="capTab('cond')">
 1916  <div class="tab-body" style="border-radius:0 0 var(--r) var(--r);padding:14px">   ⚑ el JS también crea elementos con esta clase (js/91-consultas-rapidas.js)
 1917  <div id="cap-p-ocup">
 1918  <details class="cap-param">
 1919  <div class="cap-filtros">
 1920  <select id="cap-hor" onchange="capRender()">
 1920  <option value="6">
 1920  <option value="12" selected>
 1920  <option value="18">
 1921  <div class="cap-chips" id="cap-inv">
 1922  <input type="number" id="cap-umb" min="0" max="70" value="5" style="width:64px" oninput="capRender()">
 1923  <select id="cap-perm" onchange="capRender()">
 1923  <option value="12" selected>
 1923  <option value="15">
 1923  <option value="18">
 1924  <input type="number" id="cap-anio" min="2000" max="2099" value="2023" style="width:72px" oninput="capRender()">
 1925  <label class="cap-chk">
 1925  <input type="checkbox" id="cap-sinres" checked onchange="capRender()">
 1926  <label class="cap-chk" title="Agrupa solicitudes por llegar del mismo origen (Europa CE, EEUU, Sudáfrica…) en un mismo cubículo mientras el total de plantas no supere el máximo">
 1926  <input type="checkbox" id="cap-comp" onchange="capRender()">
 1926  <input type="number" id="cap-maxpl" min="10" max="500" value="80" style="width:58px" oninput="capRender()">
 1929  <div id="cap-verdict">
 1930  <div class="cap-top">
 1930  <div class="cap-card cap-anillo" id="cap-anillo">   ⚑ el JS también crea elementos con esta clase (js/80-inicio.js)
 1930  <div class="cap-kpis" id="cap-kpis">
 1931  <div class="cap-grid2 cap-linea">   ⚑ el JS también crea elementos con esta clase (js/80-inicio.js)
 1932  <div class="cap-card">   ⚑ el JS también crea elementos con esta clase (js/80-inicio.js)
 1932  <div class="cap-sub">   ⚑ el JS también crea elementos con esta clase (js/50-tramites.js, js/80-inicio.js)
 1932  <div id="cap-chart">
 1933  <div class="cap-legend">
 1933  <i style="background:#ef3f44">
 1933  <i style="background:#F4A3AD">
 1933  <i style="background:#CFE2F5;border:1px solid #006cb8">
 1933  <i style="border-top:2px dashed #005691;height:0;width:16px;border-radius:0">
 1934  <div class="cap-card">   ⚑ el JS también crea elementos con esta clase (js/80-inicio.js)
 1934  <div class="cap-sub">   ⚑ el JS también crea elementos con esta clase (js/50-tramites.js, js/80-inicio.js)
 1934  <div class="cap-map" id="cap-map">
 1935  <div class="cap-legend">
 1935  <i class="lg-ocup">
 1935  <i class="lg-pronto">
 1935  <i class="lg-venc">
 1935  <i class="lg-term">
 1935  <i class="lg-libre">
 1935  <span id="cap-inact" style="margin-left:auto">
 1937  <div class="cap-grid2" style="grid-template-columns:1fr 1fr">   ⚑ el JS también crea elementos con esta clase (js/80-inicio.js)
 1938  <div class="cap-card">   ⚑ el JS también crea elementos con esta clase (js/80-inicio.js)
 1938  <div class="cap-sub">   ⚑ el JS también crea elementos con esta clase (js/50-tramites.js, js/80-inicio.js)
 1938  <div class="cap-scroll">   ⚑ el JS también crea elementos con esta clase (js/80-inicio.js)
 1938  <table class="cap-tbl" id="cap-t-lib">   ⚑ el JS también crea elementos con esta clase (js/50-tramites.js, js/80-inicio.js)
 1939  <div class="cap-card">   ⚑ el JS también crea elementos con esta clase (js/80-inicio.js)
 1939  <div class="cap-sub">   ⚑ el JS también crea elementos con esta clase (js/50-tramites.js, js/80-inicio.js)
 1939  <div class="cap-scroll">   ⚑ el JS también crea elementos con esta clase (js/80-inicio.js)
 1939  <table class="cap-tbl" id="cap-t-pend">   ⚑ el JS también crea elementos con esta clase (js/50-tramites.js, js/80-inicio.js)
 1941  <div class="cap-note">   ⚑ el JS también crea elementos con esta clase (js/48-capacidad.js, js/50-tramites.js)
 1943  <div id="cap-p-cond" hidden>
```

## Elementos que crea o inyecta el JS dentro de esta pantalla
Detección automática por plantilla (`class="…"` e `id="…"` dentro de cada función); orientativa, no cubre atributos armados por concatenación. La estructura explicada está en `capacidad_referencia.md`.

### Pestaña Ocupación y proyección (js/48-capacidad.js)
- `capRender` (js/48-capacidad.js:182-286) · clases: `cap-note`, `cap-chip`, `cap-verdict`, `ic`, `t`, `d`, `act`, `cap-rec`, `btn`, `btn-gh`, `btn-sm`, `cap-kpi`, `l`, `v`, `s`, `cap-anillo-l`, `bar`, `mas`, `cap-cub`, `cap-invc`, `cap-invh`, `cap-fila`, `cap-lado`, `cap-pasillo`, `cap-plano`, `cap-col`, `cap-fondo` · ids: `cap-recepcion`
- `_capTablaLib` (js/48-capacidad.js:289-296) · clases: `lnk`, `m`, `cap-bdg`, `cap-b-ok`, `cap-b-g`, `cap-b-e`, `cap-b-w`, `cap-note` · ids: —
- `_capTablaPend` (js/48-capacidad.js:309-320) · clases: `lnk`, `m`, `cap-bdg`, `cap-b-i`, `cap-b-e`, `cap-note` · ids: —
- `_capPintarRecepcion` (js/48-capacidad.js:334-340) · clases: — · ids: —

### Pestaña Condición ambiental (js/80-inicio.js)
- `condRender` (js/80-inicio.js:827-893) · clases: `al-vacio`, `cond-kpi`, `l`, `n`, `s`, `cond-kpis`, `cap-card`, `cond-map-h`, `cond-ley`, `cond-ley-x`, `cond-inv`, `cond-inv-l`, `cond-grid`, `cond-cell`, `c`, `a`, `p`, `cap-sub`, `al-lista`, `al-lista-h`, `al-chips`, `chip-f`, `al-scroll`, `tbl`, `cond-tbl`, `lnk-reg`, `al-sub`, `btn`, `btn-gh`, `btn-sm`, `btn-`, `cond-r`, `mono` · ids: —
- `_condChip` (js/80-inicio.js:719-722) · clases: `cond-chip` · ids: —


## Inventario de la pestaña «Condición ambiental» (`#cap-p-cond`)
No hay HTML estático: todo lo crea `condRender()` (js/80-inicio.js) con `box.innerHTML`. Controles (todos botones, sin `id` salvo las filas):
| elemento | class | manejador literal | línea js/80-inicio.js |
|---|---|---|---|
| `<button>` | `cond-kpi${_condFiltro===k?' on':''}` | `condFiltrar(${jsq(k)})` | 832 |
| `<button>` | `chip-f${_condFiltro==='accion'?' on':''}` | `condFiltrar('accion')` | 864 |
| `<button>` | `chip-f${_condFiltro==='todos'?' on':''}` | `condFiltrar('todos')` | 865 |
| `<a>` | `lnk-reg` | `event.preventDefault();_abrirRegistro(${jsq((i.g.res))},${jsq((i.g.res?fmtD(i.g.filas[0]['Fecha Res.']||'').su` | 869 |
| `<button>` | `btn btn-gh btn-sm` | `_condVerSeguimiento(${jsq((x.items[0].g.res||x.items[0].g.sol))})` | 882 |
| `<button>` | `btn btn-gh btn-sm` | `_abrirRegistro(${jsq((x.items[0].g.res))},'',${jsq((x.items[0].g.res?'':x.items[0].g.sol))})` | 884 |
| `<button>` | `btn btn-${x.estado==='vencido'?'nv':'gh'} btn-sm` | `abrirModalCondiciones(${jsonAttr(claves)})` | 885 |

Además, `button.cond-cell` (línea 855; la regex no lo capta por las comillas anidadas) con `onclick="condFiltrar('todos');setTimeout(()=>{const t=document.getElementById('cond-f-<cubículo>');if(t)t.scrollIntoView({block:'center'});},50)"` (el id de la fila sustituye todo carácter no alfanumérico del cubículo por `_`).

## Controles que el JS crea en la pestaña Ocupación (sin id; manejadores literales)
| elemento | class | manejador | dónde |
|---|---|---|---|
| `span` | `cap-chip` / `cap-chip on` | `onclick="capToggleInv(N)"` (N = 1–7) | `capRender`, js/48-capacidad.js:187, dentro de `#cap-inv` |
| `button` | `btn btn-gh btn-sm` | `onclick="capSetRecepcion(true)"` («✓ Abrir») | `capRender`, veredicto (js/48-capacidad.js:205) |
| `button` | `btn btn-gh btn-sm` + `style="border-color:var(--err);color:var(--err)"` | `onclick="capSetRecepcion(false)"` («✕ Cerrar recepción») | ídem |
| `span` | `cap-rec` · id `cap-recepcion` | — (el texto y el color los escribe `_capPintarRecepcion`) | ídem |
| `div` | `cap-cub <estado>` (+ ` lnk` si hay registro) | `onclick="capAbrir('<clave>')"` (solo con `lnk`) | mapa, js/48-capacidad.js:265 |
| `tr` | `lnk` | `onclick="capAbrir('<clave>')"` | `_capTablaLib`, `_capTablaPend` |
| `a` | — | `onclick="capToggleInv(N);return false"` (`href="#"`) | `#cap-inact` («Inv. N»), js/48-capacidad.js:280 |

