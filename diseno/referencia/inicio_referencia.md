# Inicio y resumen rápido de cuarentena: referencia ampliada
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Reemplaza al `inicio_referencia.md` anterior. «no verificado» = lo leí en el código pero no lo ejecuté con datos o no encontré la fuente. Abreviaturas: `rows` = filas de Detalle de un expediente; `gsData` = todas las filas de Detalle en memoria; `_matData` = filas de Material.

# 1. Estructura actual de Inicio
## 1.1 Contenedores (index_v2.html:2166-2205; CSS css/inicio.css)
`#inicio-home` > `#ih-scale` > `.ih-band` (`.ih-bar`: logo `#ih-logo`, título, `.ih-user` con tema `#ih-tema`, avatar `#ih-av`, `#ih-uname`; `.ih-hero`: `#ih-hi` saludo, `#ih-date`, `#ih-clock`, buscador `.ih-srch` `#ih-q`, `#ih-chips`, `#ih-pill`) · `.ih-body` (`#ih-cfg`, `#ih-lay` con `aside#ih-zside` y `div#ih-zmain`, `#ih-pool`) · `.ih-foot`. Los bloques viven en `#ih-pool` como `.ih-blk#ihb-<id>` (`.ih-btool` + `<section>`) y `_ihLayoutRender` los coloca. El HTML estático solo trae los contenedores vacíos: **todo el contenido lo arma el JS**.
## 1.2 HTML generado de la franja «Hoy en la estación» (`_ihHoyRender`, js/80-inicio.js:601)
```html
<section class="ih-hoy" id="ih-hoy">            <!-- hidden hasta tener datos -->
  <div class="ih-hoy-h"><span class="ih-lbl">Hoy en la estación</span>
    <span class="ih-hoy-nota">Cada cifra abre el módulo ya filtrado</span>
    <button type="button" class="btn btn-gh btn-sm" style="margin-left:auto" onclick="pthAbrir()">Pendientes de hoy <span id="pth-cont" class="mono"></span></button></div>
  <div class="ih-hoy-g" style="--n:{nº de tarjetas}">
    <button type="button" class="ih-hoy-c" style="border-left-color:{color}" onclick="{acción}">
      <span class="l">{rótulo}</span><span class="n" style="color:{color}">{cifra}{extra}</span><span class="s">{subtexto}</span></button> …
  </div></section>
```
**Las 9 tarjetas** (rótulo · subtexto · color normal/alerta · `_ihIr(k)`; se omite la que el rol no puede ver): Material por recibir · «N con fecha de ingreso pasada» o «Alertas · recepción» · #005691/#B45309 · `recep` — A muestrear (7 días) · Seguimiento · #005691 · `prox7` — Vencidos · «Seguimiento · muestreo y CCAA» · #005691/#C81E24 · `venc` — Cubículos libres (cifra «/ cap») · Capacidad · #005691/#C81E24 si bajo el umbral · `cap` — Pendientes de registro · «Injert. n · Brot. 1: n · Brot. 2: n» · #005691 · `pend` — Fuera de condición · «N cambian en 7 días» · #005691/#C81E24 · `cond` — SPS sin CORE · «Bitácora · Muestreos» · #005691/#B45309 · `sps` — SPS sin aviso · «Cupón por enviar · n de estadía» · #005691/#B45309 · `aviso` — Análisis complementarios (solo si > 0) · «Variedades sin muestrear» · #B45309 · `compl`.
## 1.3 Módulos y etapas (js/82-pendientes-registro.js:195-245)
`#ih-cgrid` (módulos): `<button type="button" class="ih-tile" onclick="abrirDesdeInicio('<stage>')"><b>{nombre corto}</b><small>{descripción}</small>[<span class="ih-badge">n</span>]</button>`; sin acceso: `<div class="ih-tile lock"><b>…</b><small>Sin acceso</small></div>`; tiles especiales «Hoja de terreno» (`_ihHojaTerreno()`) e «Historial» (`abrirBuscadorHistorial()`) con `.ih-tile-hoja`. `#ih-mgrid` (etapas): `<button type="button" class="ih-e" onclick="abrirDesdeInicio(n)"><i>{romano}</i><b>{nombre}</b><small>{desc}</small></button>` o `.ih-e.lock`. La píldora `#ih-pill` = «{rol} · **n de m** módulos». Permisos: `window._ihAllowed(stage)`.
## 1.4 Bloques: qué muestra, de dónde sale, estático o JS, vacío
| Bloque | Qué muestra | Función (archivo:línea) | Datos / hoja | Arma | Vacío / sin datos |
|---|---|---|---|---|---|
| kpis | 9 indicadores del día | `_ihHoyDatos` (80:568) → `_ihHoyRender` (80:601) | Detalle (`gsData`), Material, alertas (`buildAlerts`), Capacidad, Pendientes, Bitácora | JS | `box.hidden=true` si no hay `gsData` o ninguna tarjeta permitida; cifra faltante = «—»; debounce 60 ms |
| etapas / módulos | tiles de navegación | js/82:195-245 (config `MODS`, `CONS`) | sin hoja (config en código + permisos) | JS | `.lock` «Sin acceso» |
| tareas | hasta 7 tareas por urgencia | `_ihTareasHtml(d)` (80:120) | `d` de `_ihHoyDatos` + `_progDatos(false)` + `_alerts` | JS | «✓ Sin tareas urgentes por ahora.» |
| semana | muestreos de esta semana y la siguiente | `_ihSemanaHtml` (80:167), `_ihSemCols` (80:149) | `_progDatos(true)` (Detalle) | JS | columnas por día vacías (texto exacto no verificado) |
| pendientes | pendientes por registro (7 tipos) | `_ihPendHtml` (80:294), `_ihPendDatos` (80:230) | Detalle, Bitácora (`_msEntradas`), `_pendConstruir` | JS | `.ih-vacio` (texto no verificado) |
| capacidad | libres hoy, por llegar, mínimo proyectado, 2 tablas | `_ihCapHtml` (80:346) | `_capCalcular()` (Detalle + Material) | JS | no verificado |
| recientes | últimos 5 expedientes abiertos | `_ihRecHtml` (80:183) | `localStorage['eca_recientes']` + `gsData` | JS | «Los registros que abra aparecerán aquí con su avance.» |

# 2. «Registros recientes» («Seguir trabajando · avance de registros», `#ih-rec`)
- **Columnas, en orden:** Registro · Importador · Etapa · Avance · Próximo hito (`<table class="ih-rt">`). Registro = «Res. N» o «Sol. N» en `.m` negrita; Importador `.imp`; Etapa = «{romano} · {nombre}» (`_IH_ROM`/`_IH_ETAPAS`); Avance = barra `.ih-pbar` + `.ih-pct`; Próximo hito = texto o, si es un muestreo, píldora `i.prog-an` + «vencido dd-mm» / «hoy» / «dd-mm».
- **Límite y orden:** se guardan hasta **8** claves (`_ihRecordarReciente`, 80:15, `slice(0,8)`), la más reciente primero; se **muestran 5** y se omite la que ya no existe en `gsData`. La clave es `res|año` o `|sol:N`. Se registra cada vez que un expediente pasa a ser el activo (`setActiveRecord`, js/10-core.js:1586). La lista está en `localStorage['eca_recientes']` **sin separar por usuario**.
- **Clic en una fila:** `_ihAbrirClave(clave)` (80:51): carga el expediente en el formulario (`cargarFilaMulti`) y va a la etapa en la que está (`_ihEtapaReg(rows).n`) si el rol puede editarla (si no, Etapa I). **No abre la ficha resumen.**
- **Estilos en línea que usa:** barra `style="width:{pct}%;background:{col}"`; color `col`: `#C81E24` si muestreo vencido, `#B45309` si recepción atrasada, `#15803D` si avance ≥ 90 %, `#006cb8` si no; «vencido» `color:#C81E24;font-weight:600`; hito con estado `color:{col};font-weight:600`.
- Código del render en la sección 8.

# 3. Fichas resumen que ya existen
## 3.1 Resumen de expediente — `_rzAbrir(clave, origen)` (js/83-estado-calidad.js:255) y `_rzAbrirRS(res, año, sol, origen)` (:262)
- **Cómo se abre:** capa `div#rz-ov.on` fija sobre la pantalla (clic fuera, Esc o × la cierran; Enter abre el expediente) con `<section class="rz-w" role="dialog" aria-modal="true">`. Para una Solicitud sin resolución desde Inicio se ancla bajo el buscador (`rz-sol`). Es **solo lectura** («Abierto desde {módulo}»). Si hay varias coincidencias, antes sale una lista (`_rzElegir`, flechas + Enter). La usan Inicio, Búsqueda, Seguimiento, Alertas, Capacidad y Seguimiento General.
- **Encabezado `.rz-hd`:** «Res. N/año» + «Sol. N» + chip de estado (`_eqChip(estadoCuarentena(rows))`) + chip «Filtro» / «Muestreo externo»; subtítulo importador · especies (cursiva) · origen. **Aviso principal `.rz-att`** (r rojo, a ámbar, ok verde; «Al día · próximo muestreo dd-mm · plaga») con «+n avisos».
- **Cifras `.rz-figs`:** N plantas · Cub. · «Día d de T» (o «Ingreso previsto») · «Levanta dd-mm-aaaa».
- **Lista `.rz-kd`:** Variedades · Fecha de resolución · Recepción · Injertación · Condición ambiental («actual · debe X») · Proveedor.
- **Acordeones `<details>`:** *Análisis* (Plaga · Tipo · Último · Próximo · Estado) · *Muestras por variedad* (carga asíncrona `_rzMvCargar`; hoja que lee: no verificado) · *Material* (Especie · Variedad · Portainjerto · Plantas) · *Historial* (hasta 12 eventos) · *Documentos* (`_rzDocCargar`; origen no verificado).
- **Botones (pie `.rz-ft`):** «← Volver a {origen}» · **«Abrir expediente · Etapa N»** (primario) · menú «Más ▾»: Editar en Etapa IV · Muestreo, Editar en Etapa III · Recepción, Bitácora de esta cuarentena, Ficha TDM, Programar muestreo en la ECA / Marcar muestreo externo, Copiar resumen, Copiar enlace.
- **Variante sin resolución (`_rzHtmlSol`):** aviso «Falta para emitir: …» o «Pendiente: emitir la resolución de ingreso»; cifras (plantas, n especies · n variedades, Ingreso previsto); lista Material · Plagas · Solicitud · Proveedor; Documentos.
- **Columnas de origen (Detalle / Material):** Res., Fecha Res., Solicitud, Fecha Solicitud, Importador, Origen, Proveedor, Especie, Variedades (o Material: Especie, Variedad, Portainjerto, Cantidad), N° Plantas (o suma de Material.Cantidad), Cubículo, Cubículo2, Fecha de Ingreso, Fecha Ing. Asignada / Solicitada, Fecha Injertación, Fecha aprox. Levant., Análisis, Patógenos, Estado Análisis, Resultado, Fecha Estimada Muestreo, Fecha muestreo/Indexaje, Fecha de envío, Folio, Fecha Real de CCAA, Fecha Informe Fitosanitario, Fecha Res.4, Fecha Último Evento SAG, Tipo Último Evento SAG, Status, Estado.
## 3.2 Ficha del Status en Búsqueda — `mostrarFichaResumen(r)` (js/04-estado-flujo.js:800)
Modal general (`abrirModal(html, {tituloHtml, sub})`) en dos columnas. Izquierda: **Datos Generales** (Solicitud, Fecha Solicitud, Importador, RUT, Origen, Proveedor, Cubículo), **Modificatoria** si existe (N° Res. Modificación, Fecha Modificación, Nueva Vigencia ← Res. Modificacion, Fec. Mod., Vigencia Final Hasta/Prórroga), **Fechas Clave** (Recibida, Fecha de Ingreso, Estado (Etapa III), Fecha Injertación / Plantación, Fecha Estimada Muestreo, Fecha aprox. Levante), **Especies y Variedades** (de Material si hay). Derecha: **Pendientes críticos** (`calcBadgePriority(rows).pendientes`, con punto de severidad) y **Avance del expediente** (`calcProgreso(rows)`, js/04:324: Recepción, Injertación, Muestreo, Análisis, SPS análisis, CORE/Factura, Cobro estadía, Recuento final, Cierre, con ✓ / ○ / –; en etapa temprana solo un texto). Caja «Anulada · Motivo» si corresponde. Botones: «Abrir registro completo» · «Historial completo» · «Cerrar». Es la más antigua; el resumen 3.1 la supera.
## 3.3 ¿Ya calculan estado, etapa, próximo hito, cobros, plantas?
| Dato | 3.1 `_rz*` | 3.2 `mostrarFichaResumen` |
|---|---|---|
| Estado del expediente | **sí** (`estadoCuarentena`, 10 estados) | sí (badge `calcBadgePriority`) |
| Etapa actual | **sí** (`_ihEtapaReg(rows).n` en el pie) | no (muestra avance por ítems) |
| Próximo hito / muestreo | **sí** (`d.proximo`, aviso «Al día · próximo muestreo…») | no |
| Estado de cobros SPS/CORE | **no** | solo como ítem de `calcProgreso` (SPS análisis, CORE/Factura, Cobro estadía) |
| Plantas establecidas / brotadas / finales | **no** (solo plantas declaradas y tabla Material con «Plantas») | no |

# 4. Funciones reutilizables (archivo:línea · recibe → devuelve)
| Función | Archivo:línea | Recibe → devuelve |
|---|---|---|
| `estadoCuarentena(rows)` | js/83-estado-calidad.js:26 | `rows[]` → `{k,label,cls,motivo,filtro}` o `null`. **Catálogo `_EQ_DEF` (83:9)**: sol «Solicitud en proceso» `s-sol` · vig «Res. vigente · por ingresar» `s-vig` · ven «Res. vencida» `s-ven` · rec «Recibida» `s-rec` · mue «En muestreo» `s-mue` · ana «En análisis» `s-ana` · ter «Por terminar» `s-ter` · lib «A liberar» `s-lib` · ent «A entregar» `s-ent` · cer «Cerrada» `s-cer` (con motivo: Anulada, Entregada, Destruida, No recibida…). `_eqChip(e)` (83:60) → `<span class="eqc s-…">` (+ «Filtro») |
| `calcBadgePriority(rows)` | js/04-estado-flujo.js:51 | `rows[]` → `{label,cls,pendientes[]}`; 25 etiquetas con clase `badge-ok/warn/err/gd/nv` (catálogo en `busqueda_referencia.md`). Relacionadas: `badgeEstadoEntrada(status,res)` js/11:716 → `{label,cls}` o `null` (Aprobada ok · Rechazada err · Cancelada nv · Anulada nv); `_badgeResolucionSinMaterial(r)` js/04:39; `calcStatusAuto(rows)` js/03-extraccion.js:653 → texto («En Análisis», «Análisis Completo», «Injertada»…) |
| `_ihEtapaReg(rows)` | js/80-inicio.js:28 | `rows[]` → `{n (1-7), pct, hito (texto o {an,f}), est ('', 'venc', 'atr', 'ok')}` |
| `_segEstadoCCAA(r, requerida)` / `_segEstadoMuestreo(r)` | js/46-seguimiento-actividades.js:57 / :80 | una fila + condición → `{html, checkable, kind, fechaISO}` / `{html, kind, fechaISO}` (reglas en `seguimiento_referencia.md`) |
| `_progDatos(conHechos, soloK, anSel)` | js/49-programacion-muestreo.js:41 | → `[{k,res,sol,anio,imp,f(Date),hecho,cub,inv,lev,levExt,filtro,an[],esp,filas,compl,nPat,mue,prior}]` (muestreos programados por fecha; `soloK` limita a un expediente) |
| `_rzAnalisis(rows)` | js/83:93 | `rows[]` → `[{plaga,tipo,ult,prox,est,cls,ord,fe,venc}]`, una línea por plaga y tipo, la más urgente primero; `est`: Vencido, Próximo, Programado, En análisis, Positivo/Negativo/…, Sin programar. Los positivos salen en `_rzDatos(...).avisos` |
| `_rzDatos(rows, clave)` | js/83:148 | → objeto `d` con **todo el resumen** (ver sección 8): `estado, imp, origen, prov, esps, vars, plantas, cubs, ing, lev, dia, total, fRes, fIng, fInj, fIngSol, cond, an, hist, problemas, externo, avisos, proximo` |
| Cobros SPS/CORE | `updateCobroStatus(tr,key,otherVal)` js/30-sisveg.js:3914 | **recibe una fila del DOM** de Etapa V, no un expediente → no sirve tal cual. Más cercanas: `_sggArmarExpediente(rows,hist,mat)` js/81-seguimiento-general.js:76 → expediente con `sps[]` `{concepto, estado: pagado/pendiente/sin_emitir/no_aplica, numero, fechaEmision, fechaEmi}`, `spsPendientes`, `etiqueta`, `tono`, `paso`, `hitos`, `material` (necesita el historial y Material); `_msEntradas()` js/45-bitacora.js:150 → `{hechas:[{k,ref,fecha,sps,core,aviso,estadoSps,sinAviso,…}]}`; `spsEsNoCobro(v)`, `_msCoreValido(v)`; `_spsSinAvisoConteo()` js/45:281 → `{an, est}` |
| Plantas | `_rzPlantas(rows, mat)` js/83:87 → número declarado (N° Plantas o suma de Material.Cantidad); `_matData` (global) con columnas Res., Solicitud, Especie, Variedad, Cantidad, Cant. Real, Recibida, N° Plantas Establ., N° Plantas Brotadas, N° Plantas Estadía, N° Plantas Finales, Entregada Final, Brotadas R1, Brotadas R2, Variedad Perdida; `_matVariedadesPorEspecie_(res,sol)` js/04:458 → `{especie: Set(variedades)}` o `null`; `_matRecibidasPorEspecie_(res,sol)` js/04:512 → `{especie: Set(recibidas)}` | **No existe** una función que sume establecidas, brotadas y finales por expediente; habría que sumar sobre `_matData`. |
| Cubículo y levantamiento | `_cubiculosDeFilas(filas)` js/10-core.js:466 → `string[]` ordenado; `_rzLevante(rows)` js/83:118 → `Date` o `null` (se extiende si hay muestreos pendientes); `_capRegistros()` js/48-capacidad.js:25 → `[{k:'R<res>'/'S<sol>', res, sol, filas, imp, ing, lev, levExt, cerrado, filtro, liberada, entregada, term, plantas, …}]` |
| Alertas y capacidad | `buildAlerts()` js/45-bitacora.js:1283 → **no devuelve**: llena el global `_alerts` `[{severity:'vencido'/'proximo'/'pendiente', reg, imp, cub, cub2, esp, analysis, action, tag, days, key, solicitud, resolucion}]`; `filteredAlerts()` js/45:1680 → `_alerts` sin filtrar; `_capCalcular()` js/48:88 → `{libresHoy, cap, umb, prox90, venc, term, meses, minM, lista, pend, grupos, inv, …}` (**lee sus parámetros de los controles `#cap-*` del DOM**); `_ihHoyDatos()` js/80:568 → `{recep, recepVenc, prox7, venc, libres, cap, umb, pendInj, pendR1, pendR2, pend, sps, condMal, condProx, spsAviso, spsAvisoEst, compl}` o `null` |
Claves: `getRowsForKey(clave)` js/10-core.js:1571 → filas (`res|año` o `|sol:N`); `_rzClaveDeFilas(rows)` js/83:69 → la clave; `_ihClaveDe(res, sol)` js/80:61.

# 5. Buscador por texto (`#pb-q`)
- **Debounce:** `oninput="_pbBuscarDiferido()"` → 220 ms (js/52-seguimiento-herramientas.js:907) → `_pbBuscarYa()` fija el global `_pbQ` y llama `buscarPanelDefault()` (repinta la tabla de Búsqueda).
- **Normalización:** `_pbNorm` = minúsculas + quitar tildes (NFD). Si `_pbQ` son solo dígitos → coincidencia **exacta** con Res. o Solicitud. Si no: se parte en palabras y **todas** deben estar en el texto (AND).
- **Campos indexados** (`_pbTextoIdx()`, js/52:883, cacheado mientras `gsData` sea el mismo arreglo): por expediente, concatenación de Importador, Especie, Variedades, Origen, Status, Proveedor, Cubículo, Cubículo2 y Patógenos de **todas** sus filas, más Res., Solicitud, Importador y Especie de la fila evaluada. **Sí busca por cubículo y por especie** (y por variedad).
- **Sin resolución vs con resolución:** en el índice, clave = `Res.` o `'__sinres__'+Solicitud`; en el resto de la app, `res|año` y `|sol:N` (`getRowsForKey`); `_capRegistros` usa `R<res>` / `S<sol>`. **Cuatro esquemas de clave.**
- **¿Reutilizable para autocompletar?** `_pbFiltrarTexto(arr)` **no**: lee el global `_pbQ` y está atado a la tabla. `_pbTextoIdx()` y `_pbNorm()` **sí** son independientes. Habría que escribir una función nueva `(texto) → ≤6 expedientes` que use ese índice, agrupe con `_rzClaveDeFilas` y ordene (por ejemplo, con `_ihEtapaReg`).
- **Ya existe en Inicio otro buscador** (`#ih-q`, `_ihBuscar` js/80:102): si el texto es un N° (patrón «res|sol N[/año]») abre el resumen (`_rzAbrir`) o la lista de coincidencias (`_rzElegir`, `_buscarRegistrosPorNumero` js/80:73 → `[{key,tipo,num,anio,rows,label,imp,esp,sol}]`); si es texto, lleva a Búsqueda y escribe en `#pb-q`. No hay sugerencias mientras se escribe.

# 6. Rendimiento
- **Carga:** `recargar()` (js/10-core.js:1453) hace **una** petición a toda la hoja `Detalle` y la deja en `gsData` (arreglo de objetos); luego carga `Material` en `_matData`, `loadRefData()` (+500 ms) y las alertas descartadas. Todo queda en memoria; no se piden expedientes por separado. Inicio repinta la franja 1,5 s después de `recargar`.
- **Tamaño (hoja de producción, cuadrícula asignada):** `Detalle` 3.630 filas × 158 columnas (≈ 574.000 celdas); `Material` 1.618 filas × 26; `HistorialCambios` 6.684 filas (no la lee la app: no verificado). Filas con datos y número de expedientes: **no verificado** (la cuadrícula incluye filas vacías).
- **Costo al abrir Inicio:** `_ihHoyDatos` llama `renderSeguimientoTabla()` **tres veces** (dos por `_ihSegContar` y una directa), que repinta la tabla de Seguimiento en el DOM y lee `#seg-count`; además recorre `gsData` en `buildAlerts`, `_capCalcular`, `_pendConstruir`, `_msEntradas`, `_condCubiculos`. Cada repintado de la franja recalcula todo (debounce 60 ms). El índice de texto sí está cacheado.

# 7. Avisos laterales (no corregidos)
1. **Escape:** `_ihEsc` (js/80:24) escapa `& < > "` pero **no `'`**. Las tareas de Inicio arman sus manejadores en una propiedad `a:` con `'${e(...)}'` (js/80:120-148): son inyectables con un `'` en Res., Sol. o clave. El de Recientes ya usa `jsq` (corregido en la Fase 1). Igual: concatenación en js/81-seguimiento-general.js:783 con `_sggE`.
2. **Recientes sin usuario:** la clave `eca_recientes` no incluye al usuario; en un PC compartido se mezclan los expedientes recientes (el diseño de Inicio sí se guarda por usuario).
3. **Claves de registro:** `_ihClaveDe(res, sol)` elige el **año más reciente** si la Res. se repite en varios años; `_capRegistros` agrupa por Res. sin separar año.
4. **Dependencia del DOM y valores por defecto:** `_capCalcular` lee `#cap-*` (si `#cap-umb` está vacío el umbral queda en 0 y el veredicto sale «ok»; `|| 12`, `|| 80` como horizonte y plantas máximas); `_ihSegContar` modifica el global `_segR` y repinta. Casi todos los bloques de `_ihHoyDatos` están en `try/catch` silenciosos: si uno falla, la cifra desaparece sin aviso.
5. **Datos expuestos:** la hoja de producción está hoy pública por enlace (medida temporal). El libro contiene además `Copia de Detalle` (3.640 × 158) y `Hoja 12`; **no verificado** si la app las usa.

# Respuestas breves
- **¿Hay un cálculo de «Hoy en la estación» reutilizable tal cual?** Sí: `_ihHoyDatos()` (js/80:568) devuelve el objeto con los 9 conteos, separado del HTML; lo consume `_ihTareasHtml(d)`. Condiciones: `gsData` cargado y los módulos Seguimiento y Capacidad montados en el DOM; devuelve `null` si no hay datos.
- **¿Qué dato de una ficha rápida hoy NO existe?** (a) estado de cobros SPS/CORE de un expediente como función pura (solo existe sobre el DOM de Etapa V o dentro de `_sggArmarExpediente`); (b) plantas establecidas, brotadas y finales sumadas por expediente (hay que sumar `_matData`); (c) un buscador con sugerencias; (d) conteo de muestras tomadas frente a programadas por expediente (existe por muestreo, `_progMuestras`, no por expediente). Ya existen: estado, etapa y % de avance, próximo muestreo, avisos, plantas declaradas, cubículos, levantamiento, condición ambiental e historial.

# 8. Código fuente
`js/80-inicio.js:183-204`
```js
function _ihRecHtml(){
  const e = _ihEsc, rec = _ihRecientes();
  const filas = [];
  rec.forEach(x=>{
    if(filas.length >= 5) return;
    const rows = getRowsForKey(x.k); if(!rows.length) return;
    const f = c=>{ for(const r of rows){ const v = String(r[c]||'').trim(); if(v) return v; } return ''; };
    const et = _ihEtapaReg(rows);
    const lbl = x.k.startsWith('|sol:') ? 'Sol. ' + x.k.slice(5) : 'Res. ' + x.k.split('|')[0];
    const col = et.est === 'venc' ? '#C81E24' : et.est === 'atr' ? '#B45309' : et.pct >= 90 ? '#15803D' : '#006cb8';
    const hito = typeof et.hito === 'object'
      ? `<i class="prog-an prog-${_PROG_AN[et.hito.an] || 'NEM'}">${_PROG_AN[et.hito.an] || e(et.hito.an)}</i> ${et.est === 'venc' ? '<span style="color:#C81E24;font-weight:600">vencido ' + _ihDM(et.hito.f) + '</span>' : (et.hito.f === _progIso(new Date()) ? '<b>hoy</b>' : _ihDM(et.hito.f))}`
      : `<span${et.est ? ' style="color:' + col + ';font-weight:600"' : ''}>${e(et.hito)}</span>`;
    filas.push(`<tr onclick="_ihAbrirClave(${jsq((x.k))})" title="Abrir"><td class="m"><b>${e(lbl)}</b></td><td class="imp">${e(f('Importador'))}</td><td>${_IH_ROM[et.n]} · ${_IH_ETAPAS[et.n]}</td><td><span class="ih-pbar"><i style="width:${et.pct}%;background:${col}"></i></span><span class="ih-pct">${et.pct}%</span></td><td>${…
  });
  return `<div class="ih-ch"><span class="ih-lbl">Seguir trabajando · avance de registros</span><span class="ih-cn2">últimos abiertos</span></div>` +
    (filas.length ? `<table class="ih-rt"><thead><tr><th>Registro</th><th class="imp">Importador</th><th>Etapa</th><th>Avance</th><th>Próximo hito</th></tr></thead><tbody>${filas.join('')}</tbody></table>`
      : '<div class="ih-vacio">Los registros que abra aparecerán aquí con su avance.</div>');
}

// ── Pendientes por registro: SPS por generar, SPS sin CORE, muestras sin envío,
//    muestreos vencidos y registros de injertación / brotación pendientes ──
```

`js/80-inicio.js:28-50`
```js
function _ihEtapaReg(rows){
  const f = c=>{ for(const r of rows){ const v = String(r[c]||'').trim(); if(v) return v; } return ''; };
  const hoy = _progIso(new Date());
  if(rows.some(r=>{ try { return _condRegistroCerrado(r); } catch(e){ return false; } })) return { n:7, pct:100, hito:'Cerrada', est:'ok' };
  if(!f('Res.')) return { n:1, pct:8, hito:'Emitir resolución', est:'' };
  if(!f('Fecha de Ingreso')) {
    const fi = _msFecha(f('Fecha Ing. Asignada') || f('Fecha Ing. Solicitada'));
    return { n:3, pct:20, hito: fi && fi < hoy ? 'Recepción atrasada' : ('Recepción' + (fi ? ' ' + _ihDM(fi) : '')), est: fi && fi < hoy ? 'atr' : ''…
  }
  const an = rows.filter(r=>String(r['Análisis']||'').trim() || String(r['Patógenos']||'').trim());
  if(!an.length) return { n:4, pct:35, hito:'Cargar plagas', est:'' };
  const hecha = r=>String(r['Fecha muestreo/Indexaje']||'').trim() || String(r['Fecha de envío']||'').trim();
  const lista = r=>_complEsAnalizada(r['Estado Análisis']);
  const score = an.reduce((s,r)=>s + (lista(r) ? 1 : (hecha(r) ? .5 : 0)), 0) / an.length;
  if(score < 1){
    const p = an.filter(_progFilaPendiente).map(r=>({ f:_msFecha(r['Fecha Estimada Muestreo']), a:_msAnalisis(r['Análisis']) })).filter(x=>x.f).sort(…
    if(p) return { n:4, pct:Math.round(40 + score*40), hito:{ an:p.a, f:p.f }, est: p.f < hoy ? 'venc' : '' };
    return { n:4, pct:Math.round(40 + score*40), hito:'Resultados de análisis', est:'' };
  }
  if(!an.every(r=> (typeof spsEsNoCobro==='function' && spsEsNoCobro(r['SPS análisis'])) || _msCoreValido(r['CORE/Factura']))) return { n:5, pct:85, …
  return { n:6, pct:92, hito:'Recuento final y término', est:'' };
}
// Abre un registro por clave (res|año o |sol:N) en la etapa indicada o en la que va.
```

`js/83-estado-calidad.js:148-170`
```js
function _rzDatos(rows, key){
  rows = rows || [];
  const f = c => _eqF(rows, c);
  const res = f('Res.'), sol = f('Solicitud');
  key = key || _rzClaveDeFilas(rows);
  const mat = _rzMaterial(res, sol);
  const hoy = _rzHoy();
  const d = { key, res, sol, anio: res ? _ihYr(f('Fecha Res.')) : '', rows, mat };
  d.estado = estadoCuarentena(rows);
  d.imp = f('Importador'); d.origen = f('Origen'); d.prov = f('Proveedor');
  d.esps = _rzEsps(rows);
  const vpe = _eqTry(()=>_matVariedadesPorEspecie_(res, sol), null);
  const vars = new Set();
  if(vpe) Object.values(vpe).forEach(s => s.forEach(v => vars.add(v)));
  else rows.forEach(r => String(r['Variedades']||'').split(',').map(x => x.trim()).filter(Boolean).forEach(v => vars.add(v)));
  d.vars = [...vars];
  d.plantas = _rzPlantas(rows, mat);
  d.cubs = _eqTry(()=>_cubiculosDeFilas(rows), []);
  d.ing = toSafeDate(f('Fecha de Ingreso'));
  d.lev = _rzLevante(rows);
  d.dia = d.ing ? Math.max(0, _rzDias(d.ing, hoy)) : null;
  d.total = (d.ing && d.lev) ? Math.max(0, _rzDias(d.ing, d.lev)) : null;
  d.fRes = _rzD(f('Fecha Res.')); d.fIng = _rzD(f('Fecha de Ingreso')); d.fInj = _rzD(f('Fecha Injertación'));
```

`js/52-seguimiento-herramientas.js:882-905`
```js
function _pbNorm(t){ return String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); }
function _pbTextoIdx(){
  if(_pbTxtCache && _pbTxtSrc===gsData) return _pbTxtCache;
  const m=new Map();
  (gsData||[]).forEach(x=>{
    const res=String(x['Res.']||'').trim(), sol=String(x['Solicitud']||'').trim();
    const k=res||('__sinres__'+sol);
    const t=[x['Importador'],x['Especie'],x['Variedades'],x['Origen'],x['Status'],x['Proveedor'],x['Cubículo'],x['Cubículo2'],x['Patógenos']].join(' …
    m.set(k,(m.get(k)||'')+' '+t);
  });
  m.forEach((v,k)=>m.set(k,_pbNorm(v)));
  _pbTxtCache=m; _pbTxtSrc=gsData; return m;
}
function _pbFiltrarTexto(arr){
  const q=_pbQ; if(!q) return arr;
  const idx=_pbTextoIdx();
  const terms=_pbNorm(q).split(/\s+/).filter(Boolean);
  return arr.filter(r=>{
    const res=String(r['Res.']||'').trim(), sol=String(r['Solicitud']||'').trim();
    if(/^\d+$/.test(q)) return res===q || sol===q;
    const t=(idx.get(res||('__sinres__'+sol))||'')+' '+_pbNorm(res+' '+sol+' '+r['Importador']+' '+r['Especie']);
    return terms.every(w=>t.includes(w));
  });
}
```
