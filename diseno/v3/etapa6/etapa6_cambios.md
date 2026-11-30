# Etapa VI · Recuento Final — cambios (tanda 3, 29-11-2026)
Archivos: `etapa6_nuevo.html` (`#stage-6`), `etapa6_nuevo.css` (prefijo `.v3-pla`), este documento.
Base: `controles/etapa6_controles.md` v2 (etiquetas literales, index_v2.html:1223-1271) y `etapa6_referencia.md`.

## 1. Ids y clases conservados
Verificado por script contra el inventario v2:
- **Los 7 ids**: `stage-6`, `t6-0`, `plantas-tbl`, `plantas-body`, `pend-entrega-box`, `pend-var-list`, `f6-var-pend`. Sin ids nuevos.
- **Todos los manejadores, copiados literal**: `showTab(6,0)`, `cacheField('f6-var-pend')` (en `oninput`), `goStage(5)`, `generarRecuentoPlantas()`, `goStage(7)`. El original **no tiene ningún `data-*`** en esta pantalla.
- Atributos del `textarea#f6-var-pend`: `rows="2"` y el `placeholder` original. Botón «Recuento Plantas»: `title="PDF"` y el ícono `<svg class="ic" aria-hidden="true"><use href="#i-file"/></svg>`.
- Clases que el JS usa o pueden usar, conservadas: `sec-h`, `tabs`, `tab` (+ `active`), `tab-panel`, `tab-body`, `info-box`, `tbl-wrap`, `tbl`, `stage-nav`, `stage-pg`, `lbl`.

### Atributos copiados literal / atributos que me faltaban
- Copiados literal: los de arriba.
- **Me faltaban (no están en el inventario)** y los dejé como comentario HTML, para que los copies del original:
  1. Texto de `.info-box` (index_v2.html:1240).
  2. Título del recuadro `pend-entrega-box` (index_v2.html:1258).
  Todo lo demás de la pantalla estaba en el inventario o en `etapa6_referencia.md` (encabezados de columna, subtítulo, estados vacíos).

## 2. Ids o clases nuevos o eliminados
| Antes | Después | ¿Lo usa el JS? |
|---|---|---|
| `sec-n`, `sec-t`, `sec-s`, `sec-actions` (cabecera) | eliminados; cabecera nueva `v3-pla__head` con `h1` y `p` (se mantiene `sec-h`) | no sé: `js/91-consultas-rapidas.js` crea elementos con esas clases, pero el inventario no muestra que lean los de esta pantalla (igual que en las etapas anteriores) |
| botones `btn btn-gh btn-sm` / `btn btn-nv btn-sm` | `v3-pla__btn` (+ `--primary`) | no |
| estilos en línea de `stage-nav`, de los `<th>` y de `#pend-entrega-box` | clases `v3-pla__*` en el CSS | no |
| anchos en línea de `<th>` Entregar (60 px) y Aviso (80 px) | clases `v3-pla__w60` / `v3-pla__w80` | no (en esta etapa no hay redimensionado) |
| — | clases `v3-pla__*` solo de estilo | no |

## 3. Funciones de render que hay que tocar
Ninguna obligatoria. El CSS cubre lo que genera `renderCierreTabs` (`js/30-sisveg.js:4027`, filas con estilos en línea) mediante selectores `.v3-pla #plantas-body …`.
Recomendado (cosmético): sacar los estilos en línea de la plantilla de fila (`js/30-sisveg.js:4118-4150`) y usar clases.

### Elementos que genera el JS y necesitan su propio estilo (incluidos en el CSS)
- Inputs `pf-i`, `pf-obs-i`, `est-sps-n`, `est-core-n` y casillas `pf-inc-i` dentro de `#plantas-body`.
- `.est-aviso-icon` (con `id="est-aviso-icon-0"`) y el botón de correo (solo fila 0): conservan su estilo en línea; el CSS solo les cambia el color del borde.
- Insignia `badge badge-warn` (`est-avpend-0`): redefinida solo dentro de la pantalla.
- Celda `td[id^="pf-total"]`.
- `#pend-var-list` (texto que escribe `js/30-sisveg.js:4177` y `js/43-cond-ambiental.js:825`).
- **No cubierto:** el aspecto exacto de la fila de total (no sé su estructura) y del ícono del botón de correo; el contenido de `.info-box` (ver sección 1).

## 4. Datos nuevos
Ninguno. No requiere columnas nuevas en el Sheet.

## 5. Comportamientos que cambian respecto de la referencia
Ninguno de lógica. `#pend-entrega-box` pasa a ser una tarjeta con fondo `--gold-bg` (el original ya usaba ese fondo en línea). Se mantiene `visIdx`, la replicación de SPS/CORE desde la fila 0 y `markDirty(6)`, porque dependen de los ids `est-sps-n` y `est-core-n` que no cambian.

## 6. Estados cubiertos
- Vacío: las filas «Cargando datos…» y «Complete la tabla de material en la Etapa I.» (`colspan="9"`) las pinta el JS con su estilo gris en línea.
- Pendientes de entrega: `#pend-var-list` y el título se ocultan por CSS cuando están vacíos (`:empty`).
- Solo lectura: no aplica en esta pantalla.
- **No cubierto:** cargando visual propio (solo el texto del JS) y error.

## 7. Responsive
Tabla con `min-width:1000px` y scroll horizontal dentro de su tarjeta; el resto es de una columna, igual en oficina y en iPad. Mínimo soportado 768 px (verificado 820 y 1440).

## 8. Variables
Usa de `:root`: `--g50`, `--g100`, `--g200`, `--g400`, `--g600`, `--ink`, `--mono`, `--gold-bg`, `--gold-bd` (con respaldo). Variables nuevas solo dentro de `.v3-pla` (las mismas `--v3-*` de las tandas anteriores); ninguna en `:root`.

## 9. Copiar del original
| Elemento | Qué puse | Qué revisar |
|---|---|---|
| `.info-box` | vacío con comentario (se oculta si está vacío) | copiar el texto original |
| Título de `#pend-entrega-box` | `<h2>` vacío con comentario (se oculta si está vacío) | copiar el texto original |
| `#pend-entrega-box` | siempre visible por HTML | confirmar si el JS lo oculta con `style.display` (el inventario no muestra `display:none` inicial) |
| Texto de `<label class="lbl">` | tomado del inventario («Observaciones / Motivo (se guarda con el registro, para gestionar resolución complementaria)») | confirmar que no hay más texto |

## 10. Qué verifiqué y qué no
**Verificado:** 7 de 7 ids; todos los manejadores literales del inventario presentes; ningún `data-*` perdido (el original no tiene); clases `sec-h`, `tab`, `stage-nav` conservadas; sin `style=`, `<script>`, `<html>`, `<head>`, `<body>`; selectores del CSS con prefijo `.v3-pla`; sin localStorage ni librerías; sin datos reales; render a 1440 y 820 px con filas copiadas de `renderCierreTabs`, y estado vacío, sin errores de JavaScript. **No verificado:** integración real, la tabla 9, comportamiento de la fila de total, aspecto con el CSS global de producción (probé con `:root` mínimo), Safari/iPad real.
