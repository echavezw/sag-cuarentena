# Etapa I — Solicitud de Ingreso (stage-1): referencia de rediseño
Producción `public/` 2026-11-30. Solo lectura, sin datos reales. **Tipos, atributos, manejadores con argumentos y etiquetas literales: `controles/etapa1_controles.md` (exacto)**; aquí van la estructura y los comportamientos. Stage en index_v2.html:636-~800. Título «Solicitud de Ingreso», subtítulo «Información, importador, contrapartes, origen y material». Letra «I».

## 1. Estructura y pestañas
- Cabecera `.sec-h` con `.sec-actions`: **Subir doc** (`subirDoc(1)`) · **Pegar JSON** (`mostrarPegarJSON(1)`).
- Pestañas en `<div class="tabs" id="tabs-1">` (`showTab` busca `#stage-1 .tab` y `#tabs-1 .tab`): **Solicitud** (`#t1-0`, activa) y **Material** (`#t1-1`).
- Fuera de los paneles, debajo de ellos, en este orden: barra de aprobación `#f1-aprob-actions`, barra `#f1-anular-wrap`, botón «⊗ Anular registro», caja `#f1-anul-motivo-wrap`, y una fila de botones de documentos (Borrador, Timbre, Enviar resolución) + el pie `.stage-nav` «II. Resolución →».

## 2. Pestaña Solicitud (`#t1-0`, `.tab-body.cards`, tres tarjetas `.card`)
**Info ECA**
- `f1-nsol` N° Solicitud (`readonly`, «ej. 253 o 253.1») con candado `#nsol-lock` → `toggleSolLock()`: desbloquea (fondo ámbar, muestra `#nsol-warn` «Modo manual — ingrese el número histórico correcto») o vuelve a bloquear.
- Documento de la solicitud: `f1-doc-btn` «Adjuntar Solicitud» (`adjuntarSolicitudPDF()`, registra el `onchange` de `f1-doc-input` y lo abre; sube a Drive), `f1-doc-view` «Ver Solicitud» y `f1-timbre-view` «Ver Timbre» (ocultos hasta que existe el enlace; el JS les pone `display` y el `onclick`), `f1-doc-link-hidden`.
- «Extraer datos del documento» → `extraerDatosDocumento('f1')` (registra `onchange` en `f1-extract-input` y lo abre; con el formulario oficial en Word también rellena la tabla de Material); resultado en `#f1-extract-result`.
- `f1-fech-rec` Fecha Recepción · `f1-oficina` (fijo, `readonly`) · `f1-region` (valor «Metropolitana»).
- **Timbre de estado** `#f1-timbre-wrap` > `#f1-timbre` y **badge fitosanitario** `#f1-fito-wrap` > `#f1-fito-badge` (ver §3).
**Importador**
- `f1-imp` select «Nombre Importador» (`onchange="onImp()"`); las opciones las agrega el JS desde la hoja Importadores. Botón «+» → `agregarNuevo('importador')`.
- Autocompletados (etiqueta AUTO): `f1-rut`, `f1-dir`, `f1-comuna`, `f1-reg-imp`, `f1-tel` (type tel), `f1-email` (type email). **`onImp` solo rellena los que estén vacíos** (no pisa lo cargado del registro); busca el importador por nombre normalizado (minúsculas, sin puntos finales); si los datos de referencia no han cargado, los carga y reintenta.
- Contrapartes: `f1-cp1-nombre`, `f1-cp1-tel`, `f1-cp1-email` (Importación) y `f1-cp2-nombre`, `f1-cp2-tel`, `f1-cp2-email` (Cuarentena); los nombres usan el datalist `cp-dl`.
**Origen / Uso**
- `f1-prov` Proveedor (datalist `prov-dl`, botón «+» → `agregarNuevo('proveedor')`), `f1-prov-ciudad`.
- `f1-pais` select País de origen * (`onchange="onPais()"`, opciones del JS) y `f1-zona-ce` (`readonly`): `onPais` escribe «Comunidad Europea (CE)» o «Fuera de CE» (vacío si no hay país) y recalcula el badge fitosanitario.
- `f1-uso` (— / Investigación / Otro / Propagación) · `f1-vivero` · `f1-cda` («ej. 1234/2025») · `f1-cert-fito` («ej. 5678/2025») · `f1-pto` (— / Aeropuerto Internacional CAMB / AMB / Maritimo / Otro / Terrestre) · `f1-fing` Fecha Est. Ingreso (`oninput="autoFillFingAsig(this.value)"`) · `f1-frio` (— / Si / No) · `f1-horas-frio` (number, min 0).

## 3. Lo que se pinta fuera de las columnas
- **Timbre `#f1-timbre`** (`actualizarTimbreAprob(status)`, js/11-aprobacion-anulacion.js:11): según la columna Status del registro: `Sol. Recibida Pend. Aprobación` → gris «Pendiente Aprobación» (y muestra la barra Aprobar/Rechazar); `Aprobada` → verde; `Rechazada` → rojo; `Anulada` → morado (`timbre-anulada`). Clases `timbre-aprob` + `timbre-gris|verde|rojo|anulada`. Sin esos estados el timbre se oculta.
- **Barra `#f1-aprob-actions`** (flex): «✓ Aprobar solicitud» (`btn-aprobar`) y «✗ Rechazar solicitud» (`btn-rechazar`); **solo visible con Status = Pendiente Aprobación**.
- **Barra `#f1-anular-wrap`** (flex): «⊗ Anular solicitud» (`btn-anular`); visible con Status pendiente, aprobada o rechazada (no si ya está anulada).
- **Caja de motivo `#f1-anul-motivo-wrap`**: visible solo si Status = Anulada; muestra `#f1-anul-motivo-txt` (el motivo, o «Sin motivo registrado.» en rojo) y «Editar motivo» (`editarMotivoAnulacion()`).
- **Badge fitosanitario `#f1-fito-badge`** (`actualizarBadgeFitosanitario`, js/70-documentos.js:~264): cruza cada especie de la tabla de Material con la hoja de requisitos fitosanitarios según el país; oculto si no hay especies o país; «Verificando requisitos fitosanitarios» mientras cargan los datos; y una insignia por fila (`ef-i`) con las resoluciones aplicables (`N°…`).
- **Modales** (`showModal`, `_pedirMotivoAnulacion`, `agregarNuevo`) e **indicadores de la barra lateral** (`updateSidebarDots`).

## 4. Pestaña Material (`#t1-1`)
Texto «Identificación del material a ingresar. Hasta 40 registros.» (**el código permite hasta 80 filas**: `addEspRow`, js/11:1464) y botón «+ Agregar fila» (`addEspRow()`). Tabla `#esp-tbl` / `#esp-body`, columnas: Especie/Híbrido · Variedad(es) · Tipo Material · Cantidad · Portainjerto · N° Plantas Estab. · Fitosanitario · (acción). Las filas las crea `makeEspRow(i, r, prev)` con ids por índice:
| id | control | notas |
|---|---|---|
| `es-i` | input texto cursiva, datalist `esp-dl`, `onblur=actualizarBadgeFitosanitario()` | botón «↓» a su izquierda (`copiarFila(i)`: copia especie, tipo y portainjerto de la fila anterior; solo desde la fila 1) |
| `ev-i` | input texto | variedad(es) |
| `et-i` | select: (vacío), Estacas, Esquejes, In Vitro, Plantas a raiz desnuda, Ramillas Yemeras, Semillas | botón «↓» (`fillDownCol('et', i-1)`) |
| `ec-i` | input number (min 0) | botón «↓» (`fillDownCol('ec', i-1)`) |
| `ep-i` | input texto, datalist `pi-dl` | `oninput=autoFillDownEsp('ep', i)` |
| `en-i` | input number (min 0) | `oninput=autoFillDownEsp('en', i)` |
| `ef-i` | `<span class="badge badge-nv">` | lo escribe el badge fitosanitario |
| botón `.del-btn` «×» | `delEspRow(i)` | quita la fila y vuelve a pintar la tabla |
`autoFillDownEsp`: al editar la **fila 0**, copia el valor a las filas siguientes **solo si están vacías**, y marca el formulario como modificado. Al eliminar o reordenar, la tabla se reconstruye (`renderEspTable`).
**Encabezado:** la última columna lleva un `✓` clicable con `onclick="toggleAllAnChecks('${key}')"` (texto literal, copiado de otra pantalla): no corresponde a esta tabla y probablemente no hace nada (**no verificado**).

## 5. Comportamientos a conservar (flujo de aprobación)
- **Aprobar** (`aprobarSolicitud`, js/11:320): `showModal` de confirmación → escribe en Detalle `Status = Aprobada`, `Fecha Último Evento SAG` y `Tipo Último Evento SAG`; registra el evento en el historial; redacta un borrador en Outlook (`_correoSolicitudOutlook`) con el correo de «Email Importacion»; actualiza el timbre, y recarga. Si el importador no tiene correo, avisa.
- **Rechazar** (`rechazarSolicitud`, :350): pide el motivo con `window.prompt` (obligatorio) → `Status = Rechazada`, motivo en `Obs.`, evento, borrador de correo con el motivo.
- **Anular solicitud** (`anularSolicitud`, :392): `_pedirMotivoAnulacion` (modal: tipo = Duplicada / Error del importador / Desistimiento del importador / Reemplazada por nueva solicitud / Otro + detalle; «Duplicada» y «Otro» exigen detalle) → confirmación → `Status = Anulada` y `Motivo Anulación` en **todas** las filas del registro, evento, borrador de correo. No borra nada ni el PDF original.
- **Anular registro** (`anularSolicitudDirecto`, :436): igual pero **sin correo** al importador.
- **Editar motivo** (`editarMotivoAnulacion`, :173): corrige el motivo de un registro ya anulado.
- **Nuevo importador / proveedor** (`agregarNuevo`, js/43-cond-ambiental.js:563): modal con campos (importador: nombre*, RUT, teléfono, email, dirección, comuna, ciudad, región, y las dos contrapartes con teléfono y email) → `guardarNuevo(tipo)` agrega la fila a la hoja Importadores o Proveedores.
- **Documentos:** `generarBorradorResolucion()` (Word, js/70-documentos.js:321), `generarTimbreRecepcion()` (:100; exige N° solicitud y Fecha Recepción; confirma y guarda un PDF anexo en Drive), `abrirEnvioResolucionIngreso()` (js/11:604; exige N° y fecha de resolución; muestra vista previa del correo, con el documento que se descarga para adjuntar).
- `cacheField` en `f1-prov`, `f1-cda`, `f1-cert-fito`.
- Los avisos usan `setS(texto, 'warn'|'err'|'ok')`.

## 6. Dos errores del HTML que ya se corrigieron (2026-11-30; el index del repo ya los trae corregidos)
1. `f1-prov` tiene **dos atributos `oninput`** (`cacheField('f1-prov')` y `onProv()`); el navegador usa solo el primero, así que **al escribir el proveedor no se ejecuta `onProv`** (que completa la ciudad). Solo corre si se llama desde otro sitio. Verificado en el HTML (index_v2.html, id `f1-prov`).
2. `anularSolicitudDirecto` busca `#f1-nres`, que no existe (el N° de resolución está en `#f2-nres`), así que la etiqueta siempre dice «Solicitud N°…». Verificado (0 ocurrencias de `id="f1-nres"`).

## 7. Código fuente (resumen; `public/js`)
`actualizarTimbreAprob`, `aprobarSolicitud`, `rechazarSolicitud`, `anularSolicitud`, `anularSolicitudDirecto`, `editarMotivoAnulacion`, `onImp`, `onProv`, `onPais`, `addEspRow`, `makeEspRow`, `autoFillDownEsp`, `abrirEnvioResolucionIngreso`: 11-aprobacion-anulacion.js · `toggleSolLock` 42-destruccion.js:740 · `agregarNuevo`/`aplicarDatos…`/`subirDoc` 43-cond-ambiental.js · `generarBorradorResolucion`, `generarTimbreRecepcion`, `actualizarBadgeFitosanitario` 70-documentos.js · `adjuntarSolicitudPDF` 02-drive.js:54.
**Verificado:** leí cada función citada (las dos primeras líneas de las funciones largas; los flujos de aprobar, rechazar, anular y los modales completos). **No verificado:** el cuerpo completo de `guardarNuevo`, el texto del correo de resolución y el aspecto de los documentos generados.
