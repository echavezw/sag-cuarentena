# Capacidad (Ocupación y proyección + Condición ambiental) — cambios (tanda 7, 29-11-2026)

Prefijo CSS: `.v3-cap` (clase agregada a `#stage-capacidad`). Sin JS nuevo ni reescrito. Fuente: `capacidad_referencia.md` y `controles/capacidad_controles.md` (producción 2026-11-30).

## 0. Lo que NO cambia (puntos que pidió Code)
- **Habilitación puntual:** ya está en Importadores › «Acceso al portal». Este paquete no la toca ni la reinserta.
- **Aspecto de Inicio e Importadores:** todo el CSS cuelga de `.v3-cap`. Las clases `cap-card`, `cap-tbl`, `cap-sub`, `cap-note`, `cap-bdg`, etc. que usan esas pantallas no cambian de aspecto.
- **Los 7 parámetros siguen en el DOM** con sus ids (`cap-hor`, `cap-inv`, `cap-umb`, `cap-perm`, `cap-anio`, `cap-sinres`, `cap-comp`, `cap-maxpl`) dentro del `<details class="cap-param">` cerrado. `_capCalcular` los lee igual que hoy, también desde Inicio, Consultas rápidas y `capExportarExcel`.
- **Leyenda del gráfico:** «Ocupados (actuales)» pasa de #ef3f44 a #2B4C7E, el color real del gráfico y del anillo. Es el único cambio de color con intención.

## 1. Ids y clases conservados (obligatorio)
**Ids (todos presentes y sin duplicar):** `stage-capacidad`, `cap-tabs`, `cap-p-ocup`, `cap-p-cond` (con `hidden`), `cap-hor`, `cap-inv`, `cap-umb`, `cap-perm`, `cap-anio`, `cap-sinres`, `cap-comp`, `cap-maxpl`, `cap-verdict`, `cap-anillo`, `cap-kpis`, `cap-chart`, `cap-map`, `cap-inact`, `cap-t-lib`, `cap-t-pend`.

**Clases conservadas:** `stage`, `sec-h`, `tabs`, `tab` / `tab active`, `tab-body`, `cap-param`, `cap-filtros`, `cap-chips`, `cap-chk`, `cap-top`, `cap-card`, `cap-anillo`, `cap-kpis`, `cap-grid2`, `cap-linea`, `cap-sub`, `cap-legend`, `lg-ocup`/`lg-pronto`/`lg-venc`/`lg-term`/`lg-libre` (leyenda del mapa), `cap-map`, `cap-scroll`, `cap-tbl`, `cap-note`, `btn btn-gh btn-sm`, `ic`.

**Atributos literales:** `onclick`/`onchange`/`oninput`, `data-k` y `role="tablist"` de las pestañas, `min`/`max`/`value`/`checked`/`selected`, `title` del label de «Compartir cubículo», `hidden` de `#cap-p-cond`. `capTab` sigue alternando `hidden` por `data-k`. El orden de los controles y de los contenedores es el del original.

## 2. Ids nuevos / eliminados
Ninguno. Clases nuevas (solo presentación): `v3-cap`, `v3-cap-hd`, `v3-cap-hd-main`, `v3-cap-ttl`, `v3-cap-sub`, `v3-cap-act`, `v3-cap-body`, `v3-cap-pf`, `v3-cap-pf-chk`, `v3-cap-pl`, `v3-cap-tablas`, `v3-cap-lg-ocup`, `v3-cap-lg-comp`, `v3-cap-lg-libre`, `v3-cap-lg-umb`.

## 3. Funciones de render a tocar
Ninguna. `capRender`, `_capTablaLib`, `_capTablaPend`, `capTab`, `condRender`, `condFiltrar`, `capToggleInv`, `capSetRecepcion`, `capAbrir` y `goStage` no cambian. Todo lo que escriben (veredicto, anillo, KPIs, gráfico, mapa, tablas, Condición ambiental) se estila con selectores bajo `.v3-cap`.

## 4. Datos nuevos
Ninguno.

## 5. Comportamientos que cambian
Ninguno funcional. Cambios solo visuales y de estructura:
- `sec-n`, `sec-t`, `sec-s`, `sec-actions` salen (confirmado por Code que no hacen falta); la cabecera usa `v3-cap-*`. No agregué letra de etapa ni ícono de título porque el inventario no da el contenido de `.sec-n`.
- Estilos en línea movidos al CSS: `style` del `tab-body`; anchos de `#cap-umb`, `#cap-anio`, `#cap-maxpl`; `margin-left:auto` de `#cap-inact`; `grid-template-columns:1fr 1fr` del segundo `cap-grid2`; los 4 `style` de los `<i>` de la leyenda del gráfico (ahora clases `v3-cap-lg-*`).
- Los parámetros ahora son campos con etiqueta encima (`v3-cap-pf` + `v3-cap-pl`); en el original estaban en línea dentro de `.cap-filtros`.
- Layout: gráfico y leyenda en una tarjeta de ancho completo (leyenda a la derecha del gráfico); el mapa va debajo, a ancho completo, para que las celdas se lean (a 2 invernaderos por fila las celdas quedaban de ~50 px). Si prefieres gráfico y mapa lado a lado, es cambiar `.cap-linea` en el CSS.
- Mapa: las celdas pasan a fondo suave con borde izquierdo de color (ocup #2B4C7E, pronto #7C93B5, venc #ef3f44, term #2E9E6B, libre punteada). Se mantienen los mismos estados y contenido.
- Pestaña Condición ambiental: se restilan KPIs, mapa por invernadero, chips de filtro y tabla; sin cambio de estructura ni de manejadores.

## 6. Textos provisionales (copiar los literales; comentario `COPIAR` en el HTML)
- Títulos de las 4 tarjetas: «Mapa de cubículos», «Próximas liberaciones», «Solicitudes por llegar» (el de «Proyección mensual de cubículos» es literal).
- Leyenda del gráfico (excepto «Ocupados (actuales)») y leyenda del mapa: «Comprometidos», «Libres», «Umbral»; «Ocupado», «Por liberar ≤ 90 d», «Levant. vencido», «Terminada», «Libre».
- `<option>` de `#cap-hor` y `#cap-perm`: «6/12/18 meses», «12/15/18 meses» (el inventario solo da los `value`).
- Posición de `#cap-maxpl` dentro del texto de «Compartir cubículo».
- Etiquetas de los parámetros (Horizonte, etc.) y `<summary>` salen del inventario, pero su marcado original (`label` vs `span`) no se conoce.
- **Contenido interno de `#cap-t-lib` y `#cap-t-pend` y texto de la nota `.cap-note` de la línea 1941:** quedan vacíos con `COPIAR`. Si el original trae `<thead>` estático, hay que conservarlo tal cual.

## 7. Estados cubiertos
- Veredicto: ok, warn, err, g600 (colores en línea del JS), y `#cap-recepcion` abierta/cerrada/sin dato.
- Celdas del mapa: libre, ocup, pronto, venc, term; con ocupante múltiple (`+n`) y barra de avance.
- Insignias `cap-b-ok`, `cap-b-w`, `cap-b-e`, `cap-b-i`, `cap-b-g`.
- Condición ambiental: KPIs (activo `.on`), celdas del mapa, chips de filtro, filas por estado (vencido, solicitado, proximo, conflicto, normalizar, ok), chips de condición (colores de `_COND_COLOR` en línea).
- Vacíos (`cap-note`, `al-vacio`): estilo cubierto; textos los pone el JS.
- Cargando y error: **no cubierto** (no hay referencia).

## 8. Responsive
- ≥ 900 px: gráfico + leyenda lado a lado; ≤ 1100 px: tarjetas y tablas en una columna; KPIs en 3 columnas, 2 columnas ≤ 900 px y ≤ 560 px.
- ≤ 560 px: parámetros en una columna; el plano del mapa pasa a una columna y cada invernadero se desplaza en horizontal (ancho mínimo 380 px) para que las celdas se lean; el pie de tablas se desplaza con `cap-scroll`.
- Sin desbordes de página en 1280, 820 y 420 px (render de prueba).

## 9. Variables CSS
- **Nuevas (declaradas dentro de `.v3-cap`, no en `:root`):** `--v3c-ink`, `--v3c-mut`, `--v3c-soft`, `--v3c-line`, `--v3c-ctl`, `--v3c-bg`, `--v3c-blue`, `--v3c-red`, `--v3c-amb`, `--v3c-ok`, y de la paleta del mapa/gráfico: `--v3c-ocup`, `--v3c-pronto`, `--v3c-venc`, `--v3c-term`, `--v3c-libre`, `--v3c-comp`.
- **De `:root` que usa:** `--mono`, `--rs` (con respaldo 6px). El JS sigue usando `--ok/--warn/--err/--g600` y sus fondos en línea; no se tocan.
- **Colores que viven en el JS y no se cambian:** KPIs, anillo SVG, gráfico SVG, veredicto, `#cap-recepcion`, chips de condición, celdas del mapa de condición. El CSS los respeta (solo adelgaza el borde superior de `.cap-kpi` a 3 px con `!important`).
- **`!important`:** solo en `.cap-cub` y `.cap-kpi` border-top, porque el CSS global (tema-institucional.css:265-279) pisa con `!important`.

## 10. Qué se verificó y qué no
**Verificado** (script contra el inventario literal):
- Los 20 ids existen una vez y con el tag correcto.
- Atributos y manejadores de los 7 parámetros, pestañas, botones y contenedores coinciden con las «Etiquetas de apertura literales».
- Las opciones de `#cap-hor` y `#cap-perm` tienen los `value` y el `selected` correctos; `#cap-maxpl` queda dentro del label de `#cap-comp`; `cap-sinres` con `checked` y `cap-comp` sin él.
- Los `<div>` cuadran (40/40).
- El HTML no trae `<script>`, `<style>`, `<html>`, `<head>` ni `<body>`.
- Render en Chrome (1280, 820, 420 px) con una página de prueba propia que simula el marcado del JS (veredicto, KPIs, anillo, gráfico, mapa, tablas, pestaña Condición) y una regla global con `!important` para comprobar que el CSS nuevo la pisa.

**No verificado:**
- Integración real: la prueba usó CSS global y marcado del JS simulados, no los reales.
- El marcado exacto que escribe el JS en `.cap-cub` (el fragmento del inventario está truncado), `.bar`, `.cap-anillo-l`, `.cond-cell` (`.c`, `.a`, `.p`) y `.cond-ley-x`; asumí la estructura descrita en la referencia.
- Que `.cap-plano` contenga `.cap-col` y `.cap-fondo` como hijos directos.
- Que `.cap-linea` envuelva solo las dos tarjetas (gráfico y mapa); las líneas de cierre no vienen en el inventario.
- Choques con otras reglas de `tema-institucional.css` (tiene duplicados y `!important`).
- Si el CSS global de `.tab-body` o `.tabs` impone algo que mis reglas no pisan.
- Que tablas e insignias se vean bien con datos reales (no hay sesión de Google).

## 11. Riesgos para la integración
- Si el JS pone `display` o tamaño en línea en `.cap-cub`, mis reglas con `!important` pueden chocar.
- `.cap-kpi` y `.cond-kpi` tienen estructura interna asumida (`.l`, `.v`/`.n`, `.s`); si es distinta, hay que ajustar el CSS.
- Los textos provisionales (sección 6) hay que restaurarlos al literal de producción, como se hizo en la tanda 6.
