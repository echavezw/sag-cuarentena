# Etapa V · Cobro SPS / CORE — cambios (tanda 2, 29-11-2026)
Archivos: `etapa5_nuevo.html` (`#stage-5`), `etapa5_nuevo.css` (prefijo `.v3-cob`), este documento.
Base: `controles/etapa5_controles.md` y `etapa5_referencia.md`.

## 1. Ids y clases conservados
Verificado por script: los **8 ids** del inventario (`stage-5`, `t5-0`, `cobro-tbl`, `cobro-thead-row`, `cobro-body`, `cobro-total`, `t5-1`, `estimacion-cobro-body`) y todos los `onclick` (`showTab(5,0)`, `showTab(5,1);renderEstimacionCobro()`, `goStage(4)`, `goStage(6)`). Etapa V no tiene campos propios.
- Clases mantenidas: `stage`, `stage-nav`, `tab` (+ `active`), `tab-panel`, `sec-h`, `tbl` (en `cobro-tbl`).
- `<th data-cobro-col="chk|mu|plaga|nan|sps|aviso|core|estado">` conservados (la referencia los lista; el JS los usa para anchos/redimensionado).
- `tbody#cobro-body` y `div#estimacion-cobro-body` vacíos: los pinta el JS.

## 2. Ids o clases nuevos o eliminados
| Antes | Después | ¿Lo usa el JS? |
|---|---|---|
| botones `btn btn-gh btn-sm` / `btn btn-nv btn-sm` | `v3-cob__btn` (+ `--primary`) | no |
| — | clases `v3-cob__*` solo de estilo | no |
No hay ids nuevos ni eliminados.

## 3. Funciones de render que hay que tocar
Ninguna obligatoria. El CSS cubre lo que generan `makeCobroRow` (js/30-sisveg.js:3512), `updateCobroStatus` (:3914) y `renderEstimacionCobro` (:2997).
Recomendado (cosmético): quitar estilos en línea de `makeCobroRow` (casilla `cobro-chk-icon`, `cobro-aviso-icon`, paddings) y mover a clases.

### Elementos que genera el JS y necesitan su propio estilo (incluidos en el CSS, todos acotados a `.v3-cob`)
- Clases **sin regla CSS hoy** y que sí se ven: `cb-in`, `estim-chk-icon`. El CSS las define solo dentro de `.v3-cob`.
- Clases con regla desconocida: `cb-mu`, `cb-mu-n`, `cb-pat`, `cb-nan`, `cb-na`, `cb-av`, `cb-mail`, `badge`, `badge-ok`, `badge-warn`, `badge-err`. Las redefino dentro de `.v3-cob #cobro-body` (colores de insignia: ok #EAF3DE/#27500A, warn #FAEEDA/#854F0B, err #FCEBEB/#791F1F).
- Fila de grupo (tipo de análisis) y fila total: no sé su clase; el CSS las toma por estructura (`td[colspan="8"]`, `td[id^="cobro-total-nan-"]`). **La fila vacía «Complete análisis en la Etapa IV.» también es `colspan="8"` y recibe el estilo de grupo** (el color gris en línea del JS se mantiene).
- Estado marcado de `estim-chk-icon`: no sé qué clase pone el JS; el CSS cubre `.on` y `.checked` (suposición).
- **No cubiertos:** diálogo «No cobrar SPS de análisis» (`.win`), la insignia `_spsCobroBadge` dentro de la celda de aviso, las cajas roja/ámbar y el bloque de complementarios de Estimación (conservan sus colores en línea), el texto que escribe `updateCobroTotal` en `#cobro-total`.

## 4. Datos nuevos
Ninguno. No requiere columnas nuevas en el Sheet.

## 5. Comportamientos que cambian respecto de la referencia
Ninguno de lógica. Solo estilo (tabla en tarjeta con scroll horizontal; encabezados centrados sobre datos centrados; insignias con nuevo color).

## 6. Estados cubiertos
Vacío: fila «Complete análisis en la Etapa IV.» y los tres textos vacíos de Estimación (los pinta el JS). Solo lectura: no aplica (sin campos propios). **No cubierto:** cargando, error.

## 7. Responsive
La tabla tiene `min-width:900px` y hace scroll horizontal dentro de su tarjeta; la pantalla no tiene diseño de dos columnas, por lo que funciona igual en oficina y en iPad. Mínimo soportado 768 px (verificado 820 y 1440).

## 8. Variables
Usa de `:root`: `--g50`, `--g100`, `--g200`, `--g400`, `--g600`, `--ink`, `--mono` (con respaldo). Variables nuevas solo dentro de `.v3-cob` (mismas `--v3-*` de Etapa III); ninguna en `:root`.

## 9. Copiar del original (no verificado)
| Elemento | Qué puse | Qué revisar |
|---|---|---|
| `<th>` del encabezado `chk` | vacío | si el original trae una casilla «marcar todas», copiarla |
| Texto de encabezados | Muestreo, Patógeno / plaga, N° An., N° SPS, Aviso, N° CORE, Estado (de `etapa5_referencia.md`) | confirmar textos y orden |
| `cobro-total` | `div` vacío | confirmar qué escribe `updateCobroTotal` y dónde |
| Redimensionado de columnas | `th` sin ancho fijo, `table-layout` automático | si el JS fija anchos en `th`, probar |

## 10. Qué verifiqué y qué no
**Verificado:** ids contra el inventario (8/8); sin `style=`, `<script>`, `<html>`, `<head>`, `<body>`; selectores del CSS con prefijo `.v3-cob`; sin localStorage ni librerías; sin datos reales; render a 1440 y 820 px con filas, grupo, total e insignias de ejemplo, sin errores de JavaScript. **No verificado:** integración real, la tabla 9, el aspecto con el CSS global de producción, y el comportamiento de las filas de grupo/total con clases reales.
