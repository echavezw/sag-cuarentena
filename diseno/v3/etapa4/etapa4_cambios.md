# Etapa IV · Análisis — cambios (tanda 4, 29-11-2026)
Archivos: `etapa4_nuevo.html` (`#stage-4`), `etapa4_nuevo.css` (prefijo `.v3-ana`), este documento.
Base: `controles/etapa4_controles.md` v2 (etiquetas literales, index_v2.html:1088-1163) y `etapa4_referencia.md`.
**Idea central:** la barra superior, el encabezado de la tabla y las filas los pinta el JS dentro de `#an-body-N` (`renderAnTable`, js/22-muestreo-fechas.js:1058; `makeAnRow`, js/30-sisveg.js:2084). El HTML nuevo solo cambia la cabecera, la bitácora plegable, las pestañas y el pie; el rediseño de la tabla va en el CSS, sobre ese contenido generado.

## 1. Ids y clases conservados
Verificado por script contra el inventario v2:
- **Los 25 ids**: `stage-4`, `cond-badge-ficha`, `cond-bitacora-wrap`, `cond-bit-toggle-icon`, `cond-bit-count`, `cond-bitacora-body`, `cond-bitacora-tbody`, `tabs-4`, `res-bar-4`, `rb4-res`, `rb4-imp`, `compl-banner`, `an-tabs-wrap`, `t4-0`…`t4-5`, `an-body-0`…`an-body-5`. Sin ids nuevos.
- **Todos los manejadores literales** del inventario (`autoCargarAnalisis()`, `ddToggle(this,event)`, los 9 `ddClose();…`, `abrirModalCondiciones(document.getElementById('f1-nsol')?.value||'')`, `showTab(4,0..5)`, `_toggleBitacoraCondiciones()`, `goStage(3)`, `goStage(5)`), con sus `title`, `aria-haspopup`, `aria-expanded`, `role="menu"`/`menuitem` y los íconos `#i-chev-d`, `#i-printer`, `#i-file`, `#i-mail`, `#i-thermo`. El original no tiene `data-*` en esta pantalla.
- Clases conservadas: `stage`, `sec-h`, `tabs` (+ `id="tabs-4"`), `tab` (+ `active`), `tab-panel`, `tab-body`, `res-bar`, `rb-lbl`, `rb-val`, `rb-sep`, `rb-txt`, `dd`, `dd-menu`, `badge badge-gd`, `tbl` (en la bitácora), `stage-nav`, `stage-pg`.
- **Cuatro `style="display:none"` se mantienen a propósito** (único estilo en línea): `#cond-badge-ficha`, `#cond-bitacora-body`, `#res-bar-4`, `#compl-banner`. El JS los muestra/oculta con `style.display` y puede leer ese estado (por ejemplo `_toggleBitacoraCondiciones`); quitarlos habría cambiado el estado inicial. Los demás estilos en línea del original (márgenes, fuentes, bordes) pasaron al CSS.

### Atributos copiados literal / atributos que me faltaban
- Copiados literal: todos los de arriba.
- **Me faltaban (no están en el inventario)**, dejados como comentario HTML «COPIAR»:
  1. Título (`.sec-t`, index_v2.html:1092) y subtítulo (`.sec-s`, :1093).
  2. Carácter del ícono `#cond-bit-toggle-icon` (:1118) y texto de la bitácora (:1119).
  3. Los 6 `<th>` de la tabla de la bitácora (:1124-1126) y el texto de su fila vacía (:1127).
  4. Los dos `rb-lbl` de `res-bar-4` (:1141 y :1143).
- Inferido, no listado en el inventario: el `<hr>` del menú «Muestreo» antes de «Ficha bitácora TDM» (la línea 1108 no tiene atributos y no se listó). Quítalo si no está en el original.
- «4 / 7» en `stage-pg`: tomado de la convención de las otras etapas.

## 2. Ids o clases nuevos o eliminados
| Antes | Después | ¿Lo usa el JS? |
|---|---|---|
| `sec-n`, `sec-t`, `sec-s`, `sec-actions` | eliminados; cabecera `v3-ana__head` con `h1`, `p` y acciones (se mantiene `sec-h`) | no (confirmado por Code) |
| botones `btn btn-gh btn-sm` / `btn btn-nv btn-sm` estáticos | `v3-ana__btn` (+ `--primary`) | no |
| `class="dd"`, `class="dd-menu"` | se mantienen y se les suma `v3-ana__dd` / `v3-ana__menu` | sí (`ddToggle`, `ddClose`) |
| estilos en línea de `#cond-bitacora-wrap` y su interior | clases `v3-ana__bit*` | no |
| — | clases `v3-ana__*` solo de estilo | no |
Los botones que genera `renderAnTable` conservan `btn btn-gh btn-sm` (los pinta el JS).

## 3. Funciones de render que hay que tocar
Ninguna obligatoria, salvo la verificación de abajo. El CSS cubre lo que generan `renderAnTable` y `makeAnRow` mediante selectores `.v3-ana .tab-body …`.
- **Revisar (puede no verse): la casilla «marcar todas» del encabezado** (`#an-all-icon-KEY`, `renderAnTable`). El JS la dibuja con borde y fondo blancos translúcidos (pensado para encabezado oscuro) y el nuevo encabezado es claro. El CSS fuerza solo el color del borde con `!important`; **el aspecto del estado «marcada» depende del color que le ponga `toggleAllAnChks`** y no pude verlo. Recomendado: cambiar esos estilos en línea por una clase (`.on`) en `renderAnTable` y `toggleAllAnChks`.
- Recomendado (cosmético): quitar los estilos en línea de `renderAnTable` (barra superior) y de `makeAnRow`.

### Elementos que genera el JS y necesitan su propio estilo (incluidos en el CSS, acotados a `.v3-ana .tab-body`)
- Barra superior: texto «Análisis …», botones `btn btn-gh btn-sm`, menú «Filas» (`dd`, `dd-menu right`, `danger`, `hr`).
- Tabla `#an-tbl-KEY` dentro de `.tbl-wrap`: `th` con anchos en línea (los usa `makeAnResizable`; se conservan), inputs y selects `ae-*`, chips de variedad (`_vchipHtml`), casilla `.an-row-chk`.
- `#an-rs-KEY` (resumen bajo la tabla).
- `#compl-banner` (lo rellena `_complBanner`, con estilos propios en línea).
- **No cubiertos:** los colores de la insignia «P» (muestreo postergado) y de «R»/«extra», las filas `compl` y `esRaiz` (conservan su fondo en línea), el aviso `fem_orig` bajo TDM Est., el contador que `_anTabCount` agrega en cada pestaña, la fila de estado vacío (conserva su estilo gris en línea), los diálogos de «Muestreo» (`abrir…`) y de «Cambio Condiciones».
- **Sticky del encabezado (`_anSticky`) y redimensionado (`makeAnResizable`)**: no los toqué; el CSS no fija `position` ni `table-layout` en la tabla. Si `_anSticky` depende del color de fondo del `th`, revisar con el fondo claro nuevo.

## 4. Datos nuevos
Ninguno. No requiere columnas nuevas en el Sheet.

## 5. Comportamientos que cambian respecto de la referencia
Ninguno de lógica. Cambios visuales: acciones de la cabecera agrupadas («Auto-cargar plagas» como botón primario; «Muestreo» y «Cambio Condiciones» como secundarios); bitácora de condiciones como tarjeta plegable; menú «Muestreo» con aspecto nuevo (su apertura y posición siguen siendo las del CSS global de `.dd`).

## 6. Estados cubiertos
- Vacío: texto «Sin análisis registrados…» (lo pinta el JS, se conserva), bitácora sin registros (texto y contador), `#an-rs-KEY` y `#cond-bit-count` ocultos si están vacíos (`:empty` en `rs`).
- Banner de complementarios: visible/oculto por el JS.
- Solo lectura: no aplica en esta pantalla.
- **No cubierto:** cargando visual propio y error.

## 7. Responsive
Una columna. La tabla (≈1330 px de ancho útil) hace scroll horizontal dentro de `.tbl-wrap`; oficina e iPad usan el mismo diseño. Pestañas con scroll horizontal si no caben; acciones de la cabecera en varias líneas bajo 900 px. Mínimo soportado 768 px (verificado 820 y 1440).
Aviso: los selectores de Estado/Resultado llevan `min-width:88px` para que no se trunque el texto con las columnas angostas.

## 8. Variables
Usa de `:root`: `--g50`, `--g100`, `--g200`, `--g400`, `--g600`, `--ink`, `--mono`, `--gold-bg` (con respaldo). Variables nuevas solo dentro de `.v3-ana` (las mismas `--v3-*`); ninguna en `:root`.

## 9. Copiar del original
Ver la lista «Me faltaban» de la sección 1. Además, confirmar:
| Elemento | Qué puse | Qué revisar |
|---|---|---|
| Visibilidad del menú «Muestreo» | solo aspecto; sin `display`/`position` | que las reglas globales de `.dd` / `.dd-menu` sigan mostrando el menú (con `open`) |
| Menú «Filas» (JS) | estilo por `.v3-ana .tab-body .dd-menu` | igual que arriba |
| Pestañas | `div.tabs#tabs-4` con 6 `button.tab` | si `_anTabCount` inserta un `<span>` en cada botón |
| Íconos | `#i-chev-d`, `#i-printer`, `#i-file`, `#i-mail`, `#i-thermo` | que existan en el sprite (el inventario los cita) |

## 10. Qué verifiqué y qué no
**Verificado:** 25 de 25 ids; todos los manejadores literales presentes; atributos `aria-*`, `role` y `title` del menú; ningún `data-*` perdido (el original no tiene); clases del JS conservadas (las ausentes son `sec-n/t/s/actions` y las `btn*` de botones estáticos); solo 4 estilos en línea (`display:none`); sin `<script>`, `<html>`, `<head>`, `<body>`; todos los selectores del CSS con prefijo `.v3-ana`; sin localStorage ni librerías; sin datos reales; render a 1440 y 820 px con la barra y filas copiadas de `renderAnTable`/`makeAnRow` (con fondo `compl`), menú «Muestreo» abierto, bitácora desplegada, pestaña vacía y banner, sin errores de JavaScript. **No verificado:** integración real, el estado «marcada» de la casilla del encabezado, `_anSticky`/`makeAnResizable` con el nuevo CSS, la tabla 9, aspecto con el CSS global de producción (probé con un `:root` y reglas de `.dd` mínimos), Safari/iPad real.
