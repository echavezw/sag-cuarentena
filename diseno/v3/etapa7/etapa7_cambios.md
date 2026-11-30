# Etapa VII · Resolución de Término — cambios (tanda 6, 29-11-2026)

Prefijo CSS: `.v3-ter` (clase agregada a `#stage-7`). Sin JS nuevo ni reescrito. Fuente: `etapa7_referencia.md` y `controles/etapa7_controles.md` (producción 2026-11-29/30).

## 1. Ids y clases conservados (obligatorio)
**Ids (18, todos presentes y sin duplicar):** `stage-7`, `t7-0`, `f6-nrest`, `f6-frterm`, `f6-afirma`, `f6-term`, `f6-lib`, `f6-fent`, `f6-stat`, `f6-resdestr`, `f6-fresdestr`, `f6-stat-badge`, `status-badge-display`, `f6-obs`, `f6-firma-resp`, `f6-firma-cargo`, `f6-firma-tel`, `f6-firma-email`.

**Clases conservadas:** `stage`, `sec-h`, `tabs`, `tab` / `tab active`, `tab-panel`, `tab-body`, `info-box`, `fg`, `ff` con `c1`–`c4` y `ff-primary`, `lbl`, `req`, `divider` (en `hr`), `stage-nav`, `stage-pg`, `btn btn-gh btn-sm`, `ic`, `badge badge-nv`.

**Atributos copiados literales:** todos los `oninput`/`onchange`/`onclick`, `type`, `placeholder`, `rows`, `title` y `style="display:none"` de `#status-badge-display` (el JS usa `style.display`). Los 7 botones conservan su manejador exacto. `type="date"` y `type="email"` se mantienen. `<option>`: solo el vacío lleva `value=""`; el resto sin `value`, como indica el inventario.

## 2. Ids nuevos / eliminados
Ninguno. Clases nuevas (solo de presentación): `v3-ter`, `v3-ter-hd`, `v3-ter-hd-main`, `v3-ter-letter`, `v3-ter-ttl`, `v3-ter-sub`, `v3-ter-act`, `v3-ter-gh`, `v3-ter-firma`, `v3-ter-docs`.

## 3. Funciones de render a tocar
Ninguna. `updateStatusBadge`, `setDot(7,…)`, `autoStatusPorEntrega`, `_complAvisoLiberacion`, `aplicarDatosTermino` y `goStage`/`showTab` siguen operando sobre los mismos ids. `#t7-0` sigue sin `active` en el HTML; lo activa `goStage(7)` → `showTab(7,0)`.

## 4. Datos nuevos
Ninguno.

## 5. Comportamientos que cambian
- **Sin cambio funcional.** Cambios solo visuales y de estructura:
- `#f6-stat`: el HTML original traía `onchange` duplicado; se dejó solo el primero (`updateStatusBadge();cacheField('f6-stat')`), que es el único que el navegador ejecutaba. Efecto idéntico.
- Orden en el DOM: `#f6-stat-badge` ahora va justo después de `#f6-stat` (antes iba después de `#f6-fresdestr`). Solo cambia el orden de tabulación; ningún JS depende del orden.
- Se quitan `.sec-n`, `.sec-t`, `.sec-s`, `.sec-actions` (confirmado por Code que no hacen falta); la cabecera usa clases `v3-ter-*`.
- El recuadro dorado de «Datos de firma» pasa a recuadro neutro (sin `--gold-*`, sin `--serif`). Estilos en línea de `.fg`, `#f6-nrest`, `#f6-stat-badge`, el botón `subirDoc(3)`, el `stage-nav` y el contenedor de botones se movieron al CSS.

## 6. Textos provisionales (para copiar los literales)
- Encabezados de grupo, nuevos de diseño: «Resolución», «Entrega y estado».
- Label de `#f6-stat-badge` (línea 1321): provisional «Insignia de status» (comentario `COPIAR` en el HTML).
- Título del recuadro de firma (línea 1331): provisional «Datos de firma» (comentario `COPIAR`).
- Los demás textos salen del inventario.

## 7. Estados cubiertos
- Vacío, con datos, foco (anillo azul), `placeholder`.
- Insignia de Status: oculta (sin valor) y las 4 variantes `badge-ok`, `badge-err`, `badge-warn`, `badge-nv`, como punto + texto en etiqueta suave. Solo cubre clases dentro de `#f6-stat-badge`.
- Cargando y error: **no cubierto** (no hay referencia).
- Sin estado `disabled`/solo lectura (la referencia no lo describe; `updateReadonlyRefs` no se tocó).

## 8. Responsive
Rejilla de 4 columnas; ≤900 px, 2 columnas; ≤560 px, 1 columna, y el pie apila «← VI», «7 / 7» y los 4 botones de documentos a ancho completo. `.c4` (Observaciones) ocupa toda la fila.

## 9. Variables CSS
- **Nuevas (declaradas dentro de `.v3-ter`, no en `:root`):** `--v3t-ink`, `--v3t-mut`, `--v3t-soft`, `--v3t-line`, `--v3t-ctl`, `--v3t-bg`, `--v3t-blue`, `--v3t-red`, `--v3t-amb`, `--v3t-ok`.
- **De `:root` que usa:** `--mono`, `--rs` (con respaldo 6px). No usa `--gold-*` ni `--serif`.
- Sin colores en el JS que cubrir aparte de los de la insignia (arriba).

## 10. Qué se verificó y qué no
**Verificado** (script contra el inventario literal):
- Los 18 ids existen una sola vez y con el tag correcto.
- Atributos y manejadores de los 14 campos y de la insignia coinciden con las «Etiquetas de apertura literales».
- Los 7 `onclick` coinciden.
- Las opciones de los 4 `select` coinciden con el inventario.
- Los `<div>` cuadran (36/36).
- El HTML no tiene `<script>`, `<style>`, `<html>`, `<head>` ni `<body>`.
- Render en Chrome (escritorio 1280 px y móvil 420 px) con una página de prueba propia, sin desbordes horizontales.

**No verificado:**
- Integración en `index_v2.html` real (no tengo el repo; la prueba usó CSS global simulado).
- Que `.sec-h`, `.tabs`, `.tab-body`, `.ff` y los inputs globales no choquen con mis reglas.
- La posición de `.stage-nav`: supuse que es hijo de `#stage-7`, después de `#t7-0`. Las líneas 1337–1341 del original no estaban en el inventario.
- La estructura de `#ctx-etapa` (el JS lo inserta tras `.sec-h`); no le puse estilo propio.
- Si `updateStatusBadge` asigna `className` completo o solo agrega la clase `badge-*`, ni qué valor pone en `style.display`.
- Los textos de la ficha TDM y el aspecto de los documentos generados.
- Que las tandas 3, 4 y 5 coincidan con producción (el traspaso las da por desplegadas; Eduardo no lo comprobó en esta sesión).

## 11. Riesgos para la integración
- Si el CSS global de `.ff.cN` usa selectores más específicos que `.v3-ter .fg>.ff.cN`, las columnas se verían distintas.
- Si Code agrega `active` al `#t7-0` en el HTML, no pasa nada; si no, depende de `goStage(7)` como hoy.
