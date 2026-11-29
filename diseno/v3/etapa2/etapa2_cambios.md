# Etapa II · Resolución de Internación — cambios (tanda 1, 29-11-2026)

Archivos: `etapa2_nuevo.html` (contenedor `#stage-2`), `etapa2_nuevo.css` (prefijo `.v3-res`), este documento.
Base: `etapa2_referencia.md` (producción `public/` 29-11-2026). **No tuve acceso a `index_v2.html:817-928`**: solo conozco lo que lista la referencia. Todo lo que dependa del original aparece abajo como NO VERIFICADO.

## 1. Ids y clases conservados
Confirmado por script contra `etapa2_referencia.md`: están los **29 ids** que la referencia lista para la etapa, ninguno falta.
- Pestañas/paneles: `t2-0`, `t2-1`, `res-esp-tbl`, `res-esp-body`.
- Espejo solo lectura (`readonly`, los llena `sv()` en `updateResBars`): `r-nsol`, `r-fsol`, `r-transito`, `r-imp`, `r-rut`, `r-pais`, `r-prov`, `r-uso`, `r-vivero`. Se mantienen como `<input readonly>` (no los convertí en texto) porque `sv()` asigna `.value`.
- Editables: `f2-nres`, `f2-anio-res`, `f2-fres`, `f2-vigdesde`, `f2-vighasta`, `f2-prorroga`, `f2-res-mod`, `f2-fres-mod`, `f2-vfin-desde`, `f2-vfin-hasta`, `f2-estado`, `f2-recibida`, `f2-proceso`.
- Documento: `f2-doc-input`, `f2-extract-input`, `f2-doc-link-hidden`.
- `onclick` conservados: `subirDoc(2)`, `mostrarPegarJSON(2)`, `showTab(2,0)`, `showTab(2,1)`. Clases conservadas: `tab-panel` + `active` (regla de css/base.css:184), `stage-nav` en el pie.
- `<tbody id="res-esp-body">` conserva su fila vacía «Complete la tabla de material en la Etapa I.» con `colspan="5"`.

### NO VERIFICADO (copiar del original si difiere)
| Elemento | Qué asumí | Qué hay que revisar |
|---|---|---|
| Contenedor `#stage-2` y clase `stage` | id y clase supuestos (la referencia no los cita) | usar el id/clase reales del `stage-…`; mantener `v3-res` como clase extra |
| Botones de pestaña | clase propia `v3-res__tab`; el JS de `showTab` podría buscar otra clase/selector para marcar el botón activo | revisar `showTab` (js/10-core.js:1267) |
| Tipos de input | todos `text` (fechas con placeholder `dd-mm-aaaa`) | si hoy son `type="date"` o `number`, restituirlos |
| `oninput`/`onchange`/`onblur` | no los incluí (la referencia no los lista) | copiar los del original en cada `f2-*` (por ejemplo `calcVigencia`, `onS3Estado` en `f2-estado`) |
| `readonly` de `f2-vighasta` y otros calculados | ninguno marcado `readonly` | copiar el atributo si hoy lo tiene |
| Opciones de `f2-estado`, `f2-recibida`, `f2-proceso` | selects con una opción vacía | copiar las `<option>` reales (no las inventé) |
| `f2-doc-input` / `f2-extract-input` | `type="file" hidden` sin `accept` ni `onchange` | copiar atributos y manejadores |
| `f2-doc-link-hidden` | `type="hidden"` | confirmar tipo |
| Botones «Anterior»/«Siguiente» | `goStage(1)` / `goStage(3)` | confirmar cómo navega hoy el `.stage-nav` |

## 2. Ids o clases nuevos o eliminados
Ningún id ni clase usado por el JS fue eliminado ni renombrado. Nuevos (ninguno lo usa el JS hoy):
| Antes | Después | Usado por el JS |
|---|---|---|
| — | `v3-res-msg` (aviso bajo el formulario, `hidden`) | no, nuevo |
| — | `v3-res-sum-ref`, `v3-res-sum-estado`, `v3-res-sum-fres`, `v3-res-sum-proceso` (panel lateral) | no, nuevo |
| — | `v3-res-ver` (botón «Ver resolución», `disabled`) | no, nuevo |
| botones de cabecera/pie sin clase conocida | clases `v3-res__*` | no |
El resto son clases `v3-res__*` solo de estilo.

## 3. Funciones de render que hay que tocar
- **Ninguna es obligatoria.** El diseño nuevo ya cubre con CSS los controles que `js/11-aprobacion-anulacion.js:1609-1627` genera con estilos en línea (selectores `.v3-res #res-esp-body input/select`).
- **Recomendado (cosmético)** — `js/11-aprobacion-anulacion.js:1609-1627` (reconstrucción de la tabla de especies): quitar los `style="…"` de los `<input>` y `<select>` y el `style` de la fila vacía; se pueden dejar los `<td>` igual. Motivo: unificar estilos y sacar el color/tamaño del JS. No cambia ids ni comportamiento. Mientras no se haga, el diseño funciona igual.
- **Solo si se quiere el panel lateral con datos vivos** — `updateResBars` (js/11:1628) y `onS3Estado`: al terminar de actualizar, escribir en `v3-res-sum-ref` (`N°/año`), `v3-res-sum-estado`, `v3-res-sum-fres` y `v3-res-sum-proceso`, con `textContent` (no `innerHTML`). Si no se hace, esos cuatro campos muestran «—».
- **Solo si se quiere «Ver resolución»**: habilitar `v3-res-ver` cuando `f2-doc-link-hidden` tenga valor y abrir ese enlace. No sé qué función abre hoy el documento (**no verificado**).
- **Avisos** (`calcVigencia`, `onS3Estado`): hoy no sé dónde pintan su insignia/aviso. `v3-res-msg` es un lugar libre para ello (quitar `hidden` y asignar `textContent`; clase `v3-res__msg--err` para error).

## 4. Datos nuevos que necesita el diseño
| Dato | ¿Existe? | Cómo |
|---|---|---|
| Resumen N°/año, estado, emisión, proceso | Sí | se calcula desde `f2-nres`, `f2-anio-res`, `f2-estado`, `f2-fres`, `f2-proceso`; sin columna nueva en el Sheet |
| Enlace al documento para «Ver resolución» | Sí, si `f2-doc-link-hidden` ya se guarda | sin columna nueva (no verificado dónde se persiste) |
Ningún dato exige una columna nueva.

## 5. Comportamientos que cambian respecto de `_referencia.md`
- **Ninguno en lógica.** Cambios solo visuales: panel lateral «Resolución» con acciones (antes las acciones eran «Subir doc» y «Pegar JSON» en la cabecera; siguen ahí) y botones «Adjuntar resolución» / «Extraer datos del documento» que **reutilizan** `f2-doc-input` y `f2-extract-input` mediante `.click()`.
- Se quitó el texto de ayuda «Al ingresar el N° y el año se cargan los datos desde Google Sheets» que usaba el mockup: la referencia no lo documenta.
- Se mantiene que los inputs de la tabla de especies son informativos y no se leen al guardar.

## 6. Estados cubiertos
- Vacío (tabla de especies): sí.
- Solo lectura: sí (campos `r-*`, y `readonly` en `.v3-res__in--ro`).
- Aviso/error de formulario: lugar previsto (`v3-res-msg`); la lógica no la pinté.
- Cargando: **no cubierto** (la referencia no describe ningún estado de carga en esta etapa).
- Error de red/guardado: **no cubierto** (no está en la referencia).

## 7. Responsive
- ≥1100 px: dos columnas (formulario + panel lateral de 280 px). PC de oficina.
- 768–1099 px: una columna, panel lateral debajo; Solicitud asociada en 2 columnas. iPad horizontal y vertical.
- <900 px los campos pasan a 2 por fila y <600 px a 1 por fila. Ancho mínimo soportado: **768 px** (verificado 820 y 1280; no probé <768).
- La tabla de especies tiene `min-width:640px` y hace scroll horizontal dentro de su tarjeta.

## 8. Variables
- **Usa las de `:root` existentes**: `--g50`, `--g100`, `--g200`, `--g400`, `--g600`, `--ink`, `--mono` (con valor de respaldo).
- **Variables nuevas**: ninguna en `:root`. Se definieron solo dentro de `.v3-res`: `--v3-blue` #005691, `--v3-blue2` #006cb8, `--v3-blue-s` #EAF3FA, `--v3-red` #c9302c, `--v3-red-s` #FDEDED, `--v3-amb` #b45309, `--v3-amb-s` #FEF4E6, `--v3-line`, `--v3-soft`, `--v3-mute`, `--v3-faint`, `--v3-ink`, `--v3-r` 10px, `--v3-rs` 6px. No conozco los nombres de azul/rojo/ámbar de tu `:root`; si existen, se pueden reapuntar.

## 9. Qué verifiqué y qué no
**Verificado (script y navegador sin cabeza):**
- Los 29 ids de la referencia están en el HTML.
- El HTML no tiene `style=`, `<script>`, `<html>`, `<head>` ni `<body>`.
- Todos los selectores del CSS empiezan con `.v3-res`; no redefine `.card`, `.btn` ni `.tbl`.
- No hay `localStorage`, librerías nuevas, datos reales, claves ni URLs de endpoints.
- Renderizado a 1280 px y 820 px, pestaña Especies con una fila y vacía: sin errores de JavaScript.
- Texto de datos: este HTML solo tiene texto fijo; los valores entran por `.value` (inputs) o por las filas que genera el JS con `esc()`/`escA()` (ya existente). Los cuatro campos del panel lateral deben llenarse con `textContent`.

**No verificado:** la integración real en `index_v2.html` (ver tabla de la sección 1), el comportamiento de `showTab` con las clases nuevas, el aspecto con el CSS global de producción (probé con un `:root` mínimo), y navegadores distintos de Chromium.
