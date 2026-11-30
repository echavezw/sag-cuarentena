# Etapa I · Solicitud de Ingreso — cambios (tanda 5, 29-11-2026)
Archivos: `etapa1_nuevo.html` (`#stage-1`), `etapa1_nuevo.css` (prefijo `.v3-sol`), este documento.
Base: `controles/etapa1_controles.md` v2 (etiquetas literales, index_v2.html:636-814) y `etapa1_referencia.md`. Diseño: variante C aprobada (formulario + panel de acción a la derecha).

## 1. Ids y clases conservados
Verificado por script contra el inventario:
- **Todos los ids** del inventario (stage-1, tabs-1, t1-0, t1-1, los 32 campos, nsol-lock, nsol-warn, f1-doc-*, f1-timbre-view, f1-extract-*, f1-timbre-wrap, f1-timbre, f1-fito-wrap, f1-fito-badge, esp-tbl, esp-body, f1-aprob-actions, f1-anular-wrap, f1-anul-motivo-wrap, f1-anul-motivo-txt, cp-dl, prov-dl).
- **Todos los manejadores literales**, con sus argumentos: `subirDoc(1)`, `mostrarPegarJSON(1)`, `showTab(1,0/1)`, `toggleSolLock()`, `adjuntarSolicitudPDF()`, `extraerDatosDocumento('f1')`, `onImp()`, `onPais()`, `agregarNuevo('importador'|'proveedor')`, `cacheField('f1-prov'|'f1-cda'|'f1-cert-fito')`, `autoFillFingAsig(this.value)`, `addEspRow()`, `aprobarSolicitud()`, `rechazarSolicitud()`, `anularSolicitud()`, `anularSolicitudDirecto()`, `editarMotivoAnulacion()`, `generarBorradorResolucion()`, `generarTimbreRecepcion()`, `abrirEnvioResolucionIngreso()`, `goStage(2)`. Los `onclick=""` vacíos de `f1-doc-view` y `f1-timbre-view` también (el JS los asigna).
- Atributos literales: `type`, `readonly`, `value`, `placeholder`, `list`, `min`, `accept`, `title` (todos), `type="date"` sin cambiar, `type="tel"`/`email`/`number`.
- **Los dos errores documentados (referencia §6) NO se corrigieron**: `#f1-prov` conserva sus dos `oninput` (el navegador usa solo el primero) y no se tocó `anularSolicitudDirecto`/`#f1-nres`.
- **Tampoco se tocó el `onclick="toggleAllAnChecks('${key}')"`** del `<th>` ✓ de `#esp-tbl` (copiado de otra pantalla, probablemente sin efecto; no verificado). Decide tú si se quita.
- Clases conservadas: `stage`, `sec-h`, `tabs`, `tab` (+`active`), `tab-panel`, `tab-body` (+`cards`), `card`, `ff`, `ff-primary`, `ff-secondary`, `c1`/`c2`/`c3`, `lbl`, `req`, `auto`, `divider`, `tbl-wrap`, `tbl`, `timbre-wrap`, `timbre-aprob`, `timbre-alto`, `badge badge-nv`, `aprob-actions`, `btn-aprobar`, `btn-rechazar`, `anular-actions`, `btn-anular`, `anul-motivo-box`, `anul-motivo-lbl`, `anul-motivo-txt`, `stage-nav`, `stage-pg`, `ic`.
- **Estilos en línea que se mantienen (18):** 10 `display:none` de estado inicial que el JS cambia (`nsol-warn`, `f1-doc-view`, `f1-timbre-view`, `f1-timbre-wrap`, `f1-fito-wrap`, `f1-aprob-actions`, `f1-anular-wrap`, `f1-anul-motivo-wrap`, y los dos `input type=file` ocultos) y 8 en los `<th>` de `#esp-tbl` (anchos de columna y el `cursor:pointer` de ✓). Se quitó el `text-align:center` en línea de los `<th>` (ahora en CSS).

### Atributos / textos que me faltaban (comentario «COPIAR» en el HTML)
1. Títulos de las 3 tarjetas (index_v2.html:659, 697, 731): usé los de la referencia («Info ECA», «Importador», «Origen / Uso»).
2. Texto de `#nsol-warn` (:667): usé el de la referencia.
3. Subtítulo de contrapartes (:716): **provisional «Contrapartes»**.
4. Los 8 `<th>` de `#esp-tbl` (:770-779): usé los nombres de la referencia; el carácter ✓ (:779) es el de la referencia.
5. `anul-motivo-lbl` (:799): **provisional «Motivo de anulación»**.
6. «1 / 7» de `stage-pg` y la ausencia de un elemento previo en `.stage-nav` (:811): por convención de las otras etapas.
- Texto de ayuda de Material «Identificación del material a ingresar. Hasta 40 registros.» conservado tal cual (el código permite 80 filas; no lo cambié).
- Textos de botones conservados, incluidos los símbolos ✓ ✗ ⊗ y «+» (ver §5).
- Etiquetas con tilde corregida (solo etiqueta visible): «Región», «País de Origen», «Req. Frío», «N° Horas Frío». **Valores de las opciones intactos** (`Si`, `No`, `Maritimo`, etc.).

## 2. Ids o clases nuevos o eliminados
| Antes | Después | ¿Lo usa el JS? |
|---|---|---|
| `sec-n`, `sec-t`, `sec-s`, `sec-actions` | eliminados; `div.v3-sol__title` (h1 + p) y `v3-sol__actions` (se mantiene `sec-h`) | no (confirmado por Code) |
| botones `btn btn-gh/nv/gd btn-sm` estáticos | `v3-sol__btn` (+ `--primary`, `--blue`, `--gold`, `--danger`, `--sm`) y `v3-sol__ibtn` (candado) | no |
| estilos en línea de títulos de tarjeta, `.fg` y `.ff` (`grid-column`) | `h2.v3-sol__card-t`, `div.v3-sol__grid` + `v3-sol__s3…s12` (se conservan `ff`, `c1…c3`) | no |
| `label.lbl` oculto (`visibility:hidden`, :687) | se conserva como `label.lbl.v3-sol__sp` (oculto por CSS) | no (sin id) |
| barras de aprobación/anulación/documentos bajo los paneles | movidas al panel lateral `aside.v3-sol__aside`; **ids y clases intactos** | sí, por id |
| — | `v3-sol__lay`, `__main`, `__cards`, `__card`, `__panel`, `__stack`, `__row`, `__docs`, `__bar`, `__nav`, … (solo estilo) | no |
| — | **ids nuevos** `v3-sum-nsol`, `v3-sum-imp`, `v3-sum-rec`, `v3-sum-pais`, `v3-sum-estado` (resumen del panel) | los llena JS nuevo (§4) |

## 3. Funciones de render que hay que tocar
Ninguna obligatoria. Opcional, solo para el resumen del panel (§4).
### Elementos que genera el JS y necesitan su propio estilo (incluidos en el CSS, acotados)
- Timbre `#f1-timbre`: `timbre-gris` / `timbre-verde` / `timbre-rojo` / `timbre-anulada` (el morado de «Anulada» está en el CSS).
- `#f1-fito-badge` y sus insignias: solo color/tamaño base; **no vi el HTML interno que escribe `actualizarBadgeFitosanitario`**.
- Filas de `#esp-body` (`makeEspRow`): estilo por selectores de etiqueta (`input`, `select`, `td button`, `.del-btn`, `.badge`) porque **no tengo la plantilla literal de la fila** (la referencia solo da ids).
- `#f1-extract-result` (texto que pone `extraerDatosDocumento`).
- **No cubiertos:** bloque de sustitución (`asegurarBloqueF1`, clases `sus-*`, 85-sustitucion.js), modales (`showModal`, `_pedirMotivoAnulacion`, `agregarNuevo`) y los datalist.

## 4. Datos nuevos
Ninguna columna del Sheet. **Resumen del panel (opcional):** `#v3-sum-nsol` = valor de `f1-nsol`; `#v3-sum-imp` = texto de la opción elegida en `f1-imp`; `#v3-sum-rec` = `f1-fech-rec` (dd-mm-aaaa); `#v3-sum-pais` = texto elegido en `f1-pais`; `#v3-sum-estado` = texto de `#f1-timbre`. Hace falta una función chica que los actualice al cargar el registro y en `input`/`change`. Si no se quiere, basta borrar el bloque `.v3-sol__sum`; no afecta a nada más. Sin ese JS muestran «—».

## 5. Comportamientos que cambian
Ninguno de lógica. Visuales:
- Los botones de aprobación, documentos y anulación pasan a un panel fijo a la derecha, visible también en la pestaña Material (antes iban bajo los paneles). Los bloques `f1-aprob-actions`, `f1-anular-wrap` y `f1-anul-motivo-wrap` siguen mostrándose/ocultándose por el JS con `style.display`.
- El panel «Aprobación» se oculta solo (CSS `:has`) cuando el JS oculta sus dos bloques; sin soporte de `:has` queda visible solo con el título.
- `btn-aprobar`, `btn-rechazar`, `btn-anular` llevan `!important` en color/fondo/borde para ganarle al CSS global (no vi ese CSS).
- Íconos: solo uso los del sprite que aparecen en el inventario (`#i-lock`, `#i-clip`, `#i-eye`, `#i-tag`, `#i-file-in`, `#i-file`, `#i-mail`, `#i-pencil`). Aprobar/Rechazar/Anular y «+» conservan sus símbolos de texto (✓ ✗ ⊗ +) porque no sé si el sprite tiene `#i-check`, `#i-x`, `#i-ban`, `#i-plus`. Si existen, se reemplazan sin tocar manejadores.
- `.sec-h` queda sin borde ni fondo.

## 6. Estados cubiertos
- Vacío: `#esp-body` sin filas (tabla con encabezado), `#f1-extract-result` vacío se oculta, selects de importador/país con la opción base.
- Timbre: pendiente, aprobada y anulada (probadas con clases de la referencia); rechazada con el mismo patrón (no capturada).
- Motivo de anulación visible; candado desbloqueado (aviso ámbar).
- Solo lectura: campos `readonly` con fondo gris.
- **No cubierto:** cargando y error, bloque `sus-*`, aspecto con el CSS global real.

## 7. Responsive
- ≥1000 px: formulario + panel de 288 px (sticky).
- <1000 px: panel debajo, en dos columnas; <900 px: rejilla de 6 columnas; <640 px: una columna.
- La tabla de Material tiene ancho mínimo de 780 px y hace scroll horizontal dentro de `.tbl-wrap`.
- Verificado a 1440 y 820 px (mínimo soportado 768). Safari/iPad reales no probados; esta pantalla es de oficina.

## 8. Qué verifiqué y qué no
**Verificado:** ids vs inventario (0 faltantes), manejadores literales, 70/70 `<div>`, sin `<script>`/html/head/body, sin `localStorage`, sin emojis, todos los selectores con prefijo `.v3-sol`, render en Chromium sin errores de JS, con muestras sin datos reales (timbre pendiente/aprobada/anulada, motivo, candado, Material con 3 filas).
**No verificado:** CSS global de producción; filas reales de `makeEspRow` (usé una réplica supuesta con ↓ y ×); contenido real del badge fitosanitario; bloque `sus-*`; Safari; el efecto de `toggleAllAnChecks('${key}')`.

## 9. Pendientes para Code
Copiar los textos «COPIAR» (§1), decidir el resumen del panel (§4), revisar las filas de Material con datos reales y si `:has` es aceptable.
