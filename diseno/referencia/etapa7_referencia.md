# Etapa VII — Resolución de Término (stage-7): referencia de rediseño
Producción `public/` 2026-11-30. Solo lectura, sin datos reales. **Para tipos, atributos, manejadores con argumentos y etiquetas literales usar `controles/etapa7_controles.md`** (exacto); aquí van los comportamientos. Stage en index_v2.html:1279-1340 aprox. Título «Resolución de Término», subtítulo «Cierre del proceso, firma y entrega». Letra de etapa «VII».
Nota: los ids de esta etapa empiezan con `f6-…` (historia del código: antes era la Etapa VI), y los de la Etapa VI real (recuento) usan `plantas-*`, `pf-*`.

## 1. Estructura
- Cabecera `.sec-h` (`.sec-n` «VII», `.sec-t`, `.sec-s`) + `.sec-actions` con un botón: **Ficha bitácora TDM** → `abrirFichaTdm(null,{resultados:true})` (versión final de la ficha, con resultados, para el archivo del expediente).
- Una sola pestaña: botón `.tab.active` «Resolución Término» → `showTab(7,0)`; panel `#t7-0`. **Detalle:** el HTML trae `#t7-0` sin `active`; lo activa `goStage(7)` llamando `showTab(7,0)` (js/10-core.js, rama `n===7`, que también llama `updateReadonlyRefs`). Un rediseño debe conservar eso o poner `active` en el panel.
- Pie `.stage-nav`: «← VI. Recuento Final» (`goStage(6)`), «7 / 7», y a la derecha 4 botones de documentos + sin «Siguiente» (es la última etapa).

## 2. Campos (resumen; detalle exacto en `controles/etapa7_controles.md`)
Tarjeta `.tab-body` con `info-box` («Complete los datos de la resolución de término y el estado de cierre del proceso.») y cuatro grupos separados por `hr.divider`:
1. **Resolución:** `f6-nrest` N° Res. Término (* obligatorio visual; mono) · `f6-frterm` fecha · `f6-afirma` Estado A Firma (— / Pendiente Envío a Firma / Enviado a Firma / Firmada) · `f6-term` Terminada (— / SI / NO).
2. **Entrega y estado:** `f6-lib` Liberada (— / SI / NO) · `f6-fent` Fecha Entrega · `f6-stat` Status Final (— / A destruir / Destruida / Eliminada / Desistida / Entregada / Liberada / No Recibida / No Prosperó / Terminada) · `f6-resdestr` y `f6-fresdestr` (N° y fecha de la resolución de destrucción/eliminación) · `f6-stat-badge` con la insignia `#status-badge-display` · `f6-obs` Observaciones (textarea 3 filas).
3. **Datos de firma** (recuadro dorado `--gold-bg`): `f6-firma-resp`, `f6-firma-cargo`, `f6-firma-tel`, `f6-firma-email` (type email). **No tienen manejadores ni `cacheField`.**
Todos los demás campos llaman `cacheField(id)` en `oninput`/`onchange` (guarda el valor en `window._fieldCache` para que sobreviva a re-renders; `getCached` lo devuelve al guardar).

## 3. Lo que se pinta fuera de las columnas
- **Insignia de Status** `#status-badge-display` (`updateStatusBadge`, js/30-sisveg.js:4375): oculta si `f6-stat` está vacío; si no, `badge` + clase `badge-ok` (Entregada), `badge-err` (No Recibida, Destruida, No Prosperó, Perdida), `badge-warn` (A destruir), `badge-nv` (resto), con el texto del status.
- **Punto de la barra lateral de etapas** (`setDot(7, …)` en js/30-sisveg.js, ~4318): verde «Resolución de término registrada» si hay `f6-nrest`; naranja «Fecha de término sin N° resolución» si solo hay `f6-frterm`; vacío «Sin resolución de término».
- **Línea de tiempo** (`TL_MAIN` en js/30-sisveg.js): hitos «A firma Res. Término» (sin campo), «Res. Término firmada» (`f6-frterm`) y «Entrega / Cierre» (`f6-fent`).
- **Aviso de liberación parcial** (diálogo `confirm`, no un elemento de la página): ver §5.
- Barra de contexto `#ctx-etapa` (resolución, importador, solicitud) que el JS inserta tras `.sec-h`.

## 4. Botones del pie y la cabecera
| Botón | Manejador | Qué hace |
|---|---|---|
| Ficha bitácora TDM | `abrirFichaTdm(null,{resultados:true})` | abre la ficha final con resultados |
| Extraer datos del documento | `subirDoc(3)` | elige un archivo (PDF, imagen, Word, Excel) y lo manda a la IA (`procesarDocumento`, js/43-cond-ambiental.js); acepta resolución de término firmada o informe de término F-IIT-IMP-PA-016. Rellena con `aplicarDatosTermino`: `f6-nrest`, `f6-frterm`, `f6-term`, `f6-lib`, `f6-fent`, `f6-stat`, `f6-resdestr`, `f6-fresdestr`, `f6-obs` (solo si estaba vacío), `f6-firma-resp`, `f6-firma-cargo`, `f6-firma-email`; luego `updateStatusBadge()` y `autoStatusPorEntrega()` |
| Borrador Res. Término | `generarBorradorTerminoCPE()` (js/70-documentos.js:439) | genera borrador Word; exige importador (`f1-imp`) y N° resolución (`f2-nres`), si no avisa |
| Informe Término | `generarInformeTermino()` (70-documentos.js:1200) | informe F-IIT-IMP-PA-016 (v02) con folios de análisis; exige `f2-nres` |
| Acta Entrega | `generarActaEntrega()` (70-documentos.js:1250) | acta con N° plantas finales de la Etapa VI y solo las variedades marcadas «Entregar» (`pf-inc-i`); exige `f1-imp` |
Los avisos de «Complete…» salen por `setS(texto,'warn')` (barra de estado de la app).

## 5. Comportamientos a conservar
- **Fecha Entrega → Status:** al escribir `f6-fent`, `autoStatusPorEntrega` (js/04-estado-flujo.js:987) pone `f6-stat = «Entregada»` si no lo estaba, **salvo** que el Status ya sea Destruida, Eliminada o Desistida (esas más específicas no se pisan); actualiza la insignia.
- **Terminada/Liberada = SI** (`_complAvisoLiberacion`, js/22-muestreo-fechas.js:861): si quedan análisis complementarios pendientes, muestra `confirm` con el resumen y pregunta si continuar con una liberación o entrega parcial; si el usuario cancela, el select vuelve a «—». Si continúa, agrega una línea «Análisis complementario pendiente — …» al campo `f6-var-pend` (el de la Etapa VI, «Entrega parcial — variedades pendientes»).
- `f6-stat` cambia → `updateStatusBadge()` + `cacheField`. *(El HTML trae el atributo `onchange` duplicado en este select: el navegador usa solo el primero, que ya hace las dos cosas.)*
- La insignia del Status se oculta cuando no hay valor.
- Campos de firma sin caché ni validación; el responsable puede quedar vacío.
- Los documentos se generan con lo que hay en pantalla, sin guardar antes.
- Alt+←/→ cambia de etapa (js/70-documentos.js:~1387).

## 6. Código fuente (resumen; líneas de `public/js`)
`updateStatusBadge` 30-sisveg.js:4375 · `setDot(7…)` 30-sisveg.js:~4318 · `TL_MAIN` 30-sisveg.js:~4385 · `autoStatusPorEntrega` 04-estado-flujo.js:987 · `cacheField`/`getCached` 04-estado-flujo.js:967 · `_complAvisoLiberacion` 22-muestreo-fechas.js:861 · `aplicarDatosTermino`/`subirDoc`/`procesarDocumento` 43-cond-ambiental.js:727-760 · `generarBorradorTerminoCPE` 70-documentos.js:439 · `generarInformeTermino` :1200 · `generarActaEntrega` :1250 · `goStage`/`showTab` 10-core.js.
**Verificado:** leí cada función citada. **No verificado:** el aspecto de los documentos generados, el contenido exacto del resumen de pendientes, y los textos de la ficha TDM.
