# Etapa III · Ingreso y Establecimiento ECA — cambios (tanda 2, 29-11-2026)
Archivos: `etapa3_nuevo.html` (`#stage-3`), `etapa3_nuevo.css` (prefijo `.v3-ing`), este documento.
Base: `controles/etapa3_controles.md` (inventario exacto) y `etapa3_referencia.md`.

## 1. Ids y clases conservados
Verificado por script: los **31 ids** del inventario están en el HTML (campos `f3-*`, `vb-q`; contenedores `stage-3`, `t3-0`, `t3-1`, `res-bar-3`, `rb3-res`, `rb3-imp`, `rb3-sol`, `recuento-estado`, `vb-tb`, `vb-cnt`, `vb-seg`, `vmue-resumen`, `verif-tbl`, `ok-all-icon`, `verif-body`, `esp-consolidado`). Todos los `onclick` del inventario están presentes y con la misma función.
- Tipos y atributos: `f3-fing`, `f3-finj`, `f3-flev` (readonly), `f3-frc1`, `f3-frc2`, `f3-fresdestr` son `type="date"` (no los cambié a texto); `f3-anio` text readonly; `f3-nplan` y `f3-nvar` number `min="0"`; `f3-aviso` hidden; `vb-q` search con `placeholder` y `autocomplete="off"`.
- Opciones de `f3-estado` copiadas del inventario (—, Injertada, No Recibida, No Recibida/Destruida en Punto de Ingreso, Plantada, Recibida). `f3-cub` y `f3-cub2` solo traen la opción base: el JS agrega el resto.
- Clases que el JS usa y se mantienen: `stage`, `stage-nav`, `tab` (+ `active`), `tab-panel`, `sec-h` (cabecera), `res-bar`/`rb-val`/`rb-txt`, `vb-tb`, `vb-cnt`, `vb-seg`, `vmue-res`, `tbl` (en `verif-tbl`), `o` (botones «= Establ.» y «= R1»).
- `tbody#verif-body` vacío: las filas las pinta `makeVerifRow`.

## 2. Ids o clases nuevos o eliminados
| Antes | Después | ¿Lo usa el JS? |
|---|---|---|
| botones `btn btn-gh btn-sm` / `btn btn-nv btn-sm` | `v3-ing__btn` (+ `--primary`, `--sm`) | no (igual que en Etapa II) |
| `res-bar-3` visible por CSS | mismo id, con atributo `hidden` | no (ya estaba oculto por CSS) |
| — | clases `v3-ing__*` solo de estilo | no |
No hay ids nuevos ni eliminados.

## 3. Funciones de render que hay que tocar
Ninguna es obligatoria. Todo lo que pinta el JS ya queda cubierto por selectores `.v3-ing #verif-body …`, `.v3-ing #esp-consolidado …`.
Recomendado (cosmético): quitar estilos en línea en `js/21-etapa3-variedades.js:195-251 (makeVerifRow)` y `js/11-aprobacion-anulacion.js:1815-1862 (renderConsolidadoEspecies)`. Mientras no se haga, los fondos `--gold-bg`, `--ok-bg`, `--warn-bg` y los anchos de los inputs siguen en línea: el diseño los respeta a propósito (las columnas de establecimiento quedan en dorado, y el encabezado de ese grupo usa el mismo tono).

### Elementos que genera el JS y necesitan su propio estilo (ya incluidos en el CSS)
- Filas de `#verif-body` (inputs, `.vb-m`, `.del-btn`, casilla ✓ con ícono propio).
- Contenido de `#esp-consolidado` (título en línea, `.tbl-wrap`, tabla `.tbl`, `tfoot`).
- **No cubiertos** por falta de información: el HTML que escribe `evaluarRecuento` en `#recuento-estado`; el texto de `#vmue-resumen` (`_vMuestreoResumen`); la tabla de Establecimiento/estadía de `renderEstablecimientoTable` (js/11:1670); el popup de `_vbLlenarAbrir`; los diálogos de `_vbPegarAyuda` y `_vbAtajos`; el estado activo de los botones de orden (clase que pone `_vbOrdenar`).

## 4. Datos nuevos
Ninguno. No requiere columnas nuevas en el Sheet.

## 5. Comportamientos que cambian respecto de la referencia
- Ninguno de lógica. Solo posición: «Acta Recepción», «Acta Injertación» y «Ficha CPE» pasan a una tarjeta «Documentos» a la derecha del formulario; `#recuento-estado` pasa a una tarjeta «Recuento de brotación» (si el HTML que escribe el JS fue pensado para otro ancho, hay que revisarlo).
- Fecha Brotación 1 y 2 (`f3-frc1`, `f3-frc2`) y `f3-aviso`: conservados; el mockup anterior no los dibujaba.

## 6. Estados cubiertos
Vacío: tabla vacía (el JS agrega una fila con `addVerifRow`), recuento sin datos (texto por CSS), Consolidado vacío (queda en blanco, como hoy). Solo lectura: `f3-anio`, `f3-flev`, `vcd-i`, `vbrot-i` con readonly. **No cubierto:** cargando, error.

## 7. Responsive
≥1100 px: formulario + lateral de 260 px. 768–1099 px: una columna; lateral en dos columnas bajo el formulario; <900 px los campos van de a 2 y <600 px de a 1. La tabla de verificación tiene `min-width:1380px` y hace scroll horizontal dentro de la tarjeta. Mínimo soportado 768 px (verificado 820 y 1440).

## 8. Variables
Usa de `:root`: `--g50`, `--g100`, `--g200`, `--g400`, `--g600`, `--ink`, `--mono`, `--gold-bg` (con valor de respaldo). Variables nuevas solo dentro de `.v3-ing` (`--v3-blue`, `--v3-blue2`, `--v3-blue-s`, `--v3-red`, `--v3-red-s`, `--v3-amb`, `--v3-amb-s`, `--v3-ok`, `--v3-ok-s`, `--v3-line`, `--v3-soft`, `--v3-mute`, `--v3-faint`, `--v3-ink`, `--v3-r`, `--v3-rs`); ninguna en `:root`.

## 9. Copiar del original (no verificado)
| Elemento | Qué puse | Qué revisar |
|---|---|---|
| Argumentos de manejadores | `calcAnioIng()`, `calcLev()`, `onS3Estado()`, `evaluarRecuento();markDirty()`, `cacheField('f3-resdestr')` / `cacheField('f3-fresdestr')`, `_vbFiltrar()`, `_vbFiltrar();_vbIrPrimera();event.preventDefault()` | el inventario da solo nombres de función: copiar el atributo literal del original |
| `ok-all-icon` | `<span … onclick="toggleAllVerifChecks()">` (de `etapa3_referencia.md`) | el inventario no lista su manejador |
| Botón «↓ Llenar» de N° Plantas Establ. | sin manejador (así figura en el inventario) | confirmar si el JS lo engancha por otro medio |
| Botones de orden | sin clase | si `_vbOrdenar` marca el activo con una clase (`on`/`active`), el CSS ya cubre ambas |
| `vb-seg` | `span` con 3 botones | confirmar si `_vbOrdenar` los busca por posición |
| `makeVerifResizable` | la tabla no fija `table-layout` | si calcula anchos por `th`, revisar con el `<thead>` de dos niveles |
| Contenedor de `renderEstablecimientoTable` | **ninguno** | el inventario no lista un id para esa tabla: ¿dónde escribe? Si es otro elemento, falta en este HTML |
| Pie | «← II. Resolución» / «IV. Análisis →» con `goStage` | igual que el inventario |

## 10. Qué verifiqué y qué no
**Verificado:** ids contra el inventario (31/31); sin `style=`, `<script>`, `<html>`, `<head>`, `<body>`; todos los selectores del CSS con prefijo `.v3-ing`; sin localStorage ni librerías; sin datos reales; render a 1440 y 820 px con filas de ejemplo copiadas de `makeVerifRow`, sin errores de JavaScript. **No verificado:** integración real, los puntos de la tabla 9, el aspecto con el CSS global de producción (probé con `:root` mínimo), Safari/iPad real.
