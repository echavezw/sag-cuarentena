# Capacidad (stage-capacidad): referencia de rediseño
Producción `public/` 2026-11-30 (revisada de nuevo). Solo lectura, sin datos reales. **Para tipos, atributos, manejadores con argumentos y etiquetas literales usar `controles/capacidad_controles.md`** (exacto, generado del HTML); aquí van los comportamientos. Stage en index_v2.html:1900-1946 (antes decía 1694-1739); JS en js/48-capacidad.js (pestaña Ocupación) y js/80-inicio.js (pestaña Condición ambiental). Título «Capacidad de Cubículos», subtítulo «Disponibilidad actual, liberaciones proyectadas y demanda comprometida».

## 1. Pestañas y barra
Cabecera: «Actualizar» → `capRender();capCargarRecepcion()` · «Excel» → `capExportarExcel()`. Pestañas `#cap-tabs` (`capTab(k)`, js/80-inicio.js:820; botón activo por `dataset.k`): **Ocupación y proyección** (`capTab('ocup')` → `#cap-p-ocup`) y **Condición ambiental** (`capTab('cond')` → `#cap-p-cond`, nace `hidden` y lo llena `condRender()`).

## 2. Ocupación y proyección: bloque «Parámetros de cálculo» (todos llaman `capRender()` al cambiar)
`#cap-hor` select «Horizonte» (6 / 12 / 18 meses) · `#cap-inv` «Invernaderos activos»: chips 1–7 (`.cap-chip.on` = activo; `capToggleInv(n)`) · `#cap-umb` number «Mínimo libres (umbral)» 0–70 · `#cap-perm` select «Permanencia mínima» (12 / 15 / 18 meses) · `#cap-anio` number «Registros desde año» · `#cap-sinres` casilla «Incluir solicitudes sin resolución» · `#cap-comp` casilla «Compartir cubículo (mismo origen, ≤ plantas)» con `#cap-maxpl` (10–500).

## 3. Bloques de resultado (orden vertical)
| Bloque | Contenedor | Qué pinta |
|---|---|---|
| Veredicto | `#cap-verdict` | `.cap-verdict` con ícono circular y color por estado: **ok** (✓ «Hay espacio disponible — mantener recepción abierta»), **warn** (! «Capacidad ajustada — monitorear»), **err** (✕ «Capacidad insuficiente — evaluar cerrar recepción»), **g600** (? «Sin invernaderos activos»). A la derecha `#cap-recepcion` («Recepción: …») y botones «✓ Abrir» / «✕ Cerrar recepción» → `capSetRecepcion(true/false)` |
| Anillo | `#cap-anillo` (`.cap-card.cap-anillo`) | SVG 140 px: Ocupados #2B4C7E · Por liberar ≤ 90 d #7C93B5 · Levant. vencido #ef3f44 · Terminadas #2E9E6B · Libres #CFE2F5, con leyenda `.cap-anillo-l` |
| KPIs | `#cap-kpis` (`.cap-kpis`) | 6 tarjetas `.cap-kpi` con borde superior de 4 px: Libres hoy (#005691) · Por llegar (#C2416B) · Mínimo proyectado (#005691, o #ef3f44 si cae bajo el umbral) · Se liberan ≤ 90 días (#1E3A5F) · Levantamiento vencido (#ef3f44 / #64748B si no hay) · Capacidad (#005691) |
| Proyección mensual | `#cap-chart` (H3 «Proyección mensual de cubículos») | SVG 480×330, barras apiladas por mes: capacidad inactiva #f1f5f9, ocupados #2B4C7E, comprometidos #F4A3AD, libres #CFE2F5; línea punteada del umbral (#005691); cifra de libres sobre la barra (roja si < umbral); tooltip «Mes — ocupados · comprometidos · libres» |
| Mapa de cubículos | `#cap-map` (`.cap-map`) | plano físico, ver 3.1 |
| Próximas liberaciones | `#cap-t-lib` (`.cap-tbl`) | Cub. · Res. · Importador · Levant. est. · Plazo |
| Solicitudes por llegar | `#cap-t-pend` (`.cap-tbl`) | Sol. · Res. · Importador · Origen · Plantas · Estado · Ingreso |
**3.1 Mapa:** `.cap-plano` con columnas `.cap-col` izquierda (invernaderos 7, 6, 5), derecha (1, 2, 3) y `.cap-fondo` (4), solo los activos. Cada `.cap-invc`: cabecera `.cap-invh` «Invernadero N» + «ocupados/10»; fila `.cap-fila` lado «IMP» con 1,3,5,7,9; fila `.cap-pasillo` «PASILLO»; fila lado «PAR» con 2,4,6,8,10. Los inactivos se listan en `#cap-inact` («Inactivos: Inv. N», enlaces que los activan).
Cada celda `.cap-cub` (clase de estado + `lnk` si tiene registro): libre · ocup · pronto (≤ 90 d; texto «en N d» o «muestreo atrasado») · venc («vencido») · term («✓ a liberar» / «✓ a entregar»). Contenido: `<b>N.i</b>`, `<i class="mas">+n</i>` si hay más de un ocupante, `<em>Res. X</em>` o «Sol. X», `<small>subtítulo</small>`, barra de avance `.bar` (% entre ingreso y levantamiento, solo ocup/pronto); tooltip con cubículo y registros (más avisos de complementario pendiente, filtro, levantamiento extendido); clic → `capAbrir(clave)`.
**Tablas:** filas `tr.lnk` clicables (`capAbrir`). Insignias `.cap-bdg`: `cap-b-ok` («Terminada · a liberar/a entregar»), `cap-b-i` («comparte»), `cap-b-e` («sin ingreso»); estado de la solicitud por `_capEstadoPend`. Vacíos: «Sin cubículos ocupados.» · «Sin solicitudes por llegar.» (`.cap-note`) · sin datos: «Cargue los datos del Sheet (Panel / Búsqueda)…».

## 4. Pestaña «Condición ambiental» (`condRender`, js/80-inicio.js:827)
- **KPIs** `.cond-kpis` > `button.cond-kpi` (`condFiltrar(k)`, `.on` activo; filtran la tabla): ok «En la condición correcta» (#15803D) · vencido «Cambio vencido» (#C81E24) · solicitado «Solicitados sin confirmar» (#B45309) · proximo «Cambian en 7 días» (#B45309) · conflicto «Conflicto en cubículo compartido» (#7A2E8E) · normalizar «Pueden volver a Normal» (#005691).
- **Mapa** `<section class="cap-card">`: `.cond-map-h` «Mapa de cubículos ocupados» + leyenda `.cond-ley` (Virus, Hongo, Bacteria, Normal); por invernadero `.cond-inv` > `.cond-inv-l` «Inv. N» > `.cond-grid` > `button.cond-cell <estado>` (franja de color = condición de hoy; debajo, lo que corresponde; clic baja a la fila de detalle `#cond-f-<cubículo>`). Nota: «Franja de color: condición en que está hoy…».
- **Detalle por cubículo** `.al-lista`: chips «Requieren acción n» / «Todos n»; tabla `.tbl.cond-tbl`: Cubículo [80] · Cuarentena(s) · Está en [150] · Debería estar en [150] · Por qué · Estado [150] · (acción) [170]. Fila `tr#cond-f-<cub>.cond-r.<estado>`. Chips de condición `_condChip` (`.cond-chip`); colores `_COND_COLOR`: Virus #CFE3F7/#0C447C · Hongo #DCD9FB/#3C3489 · Bacteria #F6D5C9/#993C1D · Normal #E7E4DA/#444441. Textos de estado (`_COND_EST_TXT`): Cambio vencido · Solicitado, sin confirmar · Conflicto · Cambia pronto · Puede volver a Normal · Correcta. Acciones: «Solicitar cambio» → `abrirModalCondiciones(claves)`; «Registrar cambio efectuado» → `_condVerSeguimiento(clave)`; «Revisar expediente» → `_abrirRegistro(…)`.
- Vacíos: «Conecte Google Sheets.» · «No hay cubículos ocupados con análisis cargados.» · «Todos los cubículos están en la condición que corresponde.» · «Sin cubículos en este filtro.»

## 5. Comportamientos a conservar
Cada control recalcula todo (`capRender`); chips de invernaderos activos/inactivos; veredicto con acción de abrir/cerrar recepción; mapa y tablas clicables que abren el expediente; filtros KPI en Condición ambiental; exportar a Excel.

## 6. Código fuente
`js/48-capacidad.js:192-205`
```js
  // Veredicto
  let v;
  if(!cap) v = { c:'g600', bg:'g100', ic:'?', t:'Sin invernaderos activos', d:'Active al menos un invernadero.' };
  else if(minM.libre < umb) v = { c:'err', bg:'err-bg', ic:'✕', t:'Capacidad insuficiente — evaluar cerrar recepción',
    d:`En <b>${_capLblM(minM.m)}</b> quedarían <b>${minM.libre}</b> cubículo(s) libre(s), bajo el mínimo de ${umb}.` };
  else if(minM.libre < umb*2) v = { c:'warn', bg:'warn-bg', ic:'!', t:'Capacidad ajustada — monitorear',
    d:`Hoy hay <b>${d.libresHoy}</b> libres. Con lo comprometido, el mínimo proyectado es <b>${minM.libre}</b> en <b>${_capLblM(minM.m)}</b…
  else v = { c:'ok', bg:'ok-bg', ic:'✓', t:'Hay espacio disponible — mantener recepción abierta',
    d:`Hoy hay <b>${d.libresHoy}</b> libres. Con lo comprometido, el mínimo proyectado es <b>${minM.libre}</b> en <b>${_capLblM(minM.m)}</b…
  document.getElementById('cap-verdict').innerHTML = `<div class="cap-verdict" style="background:var(--${v.bg});border-color:var(--${v.c})">
    <div class="ic" style="background:var(--${v.c})">${v.ic}</div>
    <div><div class="t" style="color:var(--${v.c})">${v.t}</div><div class="d">${v.d}</div></div>
    <div class="act"><span class="cap-rec" id="cap-recepcion">Recepción: …</span>
      <button class="btn btn-gh btn-sm" onclick="capSetRecepcion(true)">✓ Abrir</button>
```

`js/48-capacidad.js:251-268`
```js
    const cl = !x ? 'libre' : x.soloTerm ? 'term' : x.venc ? 'venc' : (x.dias!=null && x.dias<=90 ? 'pronto' : 'ocup');
    const _ext = x && x.levExt ? '\nLevantamiento extendido: quedan muestreos pendientes' : '';
    const _tEst = o => o.term ? (o.liberada ? ' · TERMINADA — liberada, por entregar' : ' · TERMINADA — por liberar y entregar') : '';
    const tt = !x ? 'Libre' : x.occ.map(o=>(o.res?'Res. '+o.res:'Sol. '+o.sol)+' · '+o.imp+(o.complPend?' · análisis complementario pendien…
    const sub = cl==='libre' ? 'libre' : cl==='term' ? (x.aLiberar ? '✓ a liberar' : '✓ a entregar') : cl==='venc' ? 'vencido' : cl==='pron…
    let res = '';
    if (x && x.occ && x.occ.length) { const o = x.occ[0]; res = o.res ? 'Res. '+o.res : 'Sol. '+o.sol; }
    let barra = '';
    if (x && x.lev && (cl==='ocup' || cl==='pronto')) {
      const ing = (x.occ||[]).map(o=>o.ing).filter(Boolean).sort((a,b)=>a-b)[0];
      if (ing && x.lev > ing) { const pct = Math.max(3, Math.min(100, Math.round((Date.now()-ing)/(x.lev-ing)*100))); barra = `<span class=…
    }
    const k = x && x.occ && x.occ[0] && x.occ[0].k;
    const mas = x && x.occ && x.occ.length>1 ? `<i class="mas">+${x.occ.length-1}</i>` : '';
    return `<div class="cap-cub ${cl}${k?' lnk':''}" title="${_capEsc(c+'\n'+tt)}"${k?` onclick="capAbrir(${jsq((k))})"`:''}><b>${c}</b>${m…
  };
  const _activos = [1,2,3,4,5,6,7].filter(n=>d.inv.includes(n)), _inact = [1,2,3,4,5,6,7].filter(n=>!d.inv.includes(n));
  // Disposición física (U): brazo izquierdo 7→6→5, brazo derecho 1→2→3, fondo 4.
```

`js/80-inicio.js:832-842`
```js
  const kpi = (k, lbl, val, sub, color)=>`<button type="button" class="cond-kpi${_condFiltro===k?' on':''}" onclick="condFiltrar(${jsq(k)})"><span cl…
  let h = `<div class="cond-kpis">
    ${kpi('ok','En la condición correcta', n.ok, 'cubículos ocupados', '#15803D')}
    ${kpi('vencido','Cambio vencido', n.vencido, 'debían cambiar y siguen igual', n.vencido?'#C81E24':'#005691')}
    ${kpi('solicitado','Solicitados sin confirmar', n.solicitado, 'falta registrar «Cambio efectuado»', n.solicitado?'#B45309':'#005691')}
    ${kpi('proximo','Cambian en 7 días', n.proximo, 'programar con mantención', n.proximo?'#B45309':'#005691')}
    ${kpi('conflicto','Conflicto en cubículo compartido', n.conflicto, 'cuarentenas que piden distinto', n.conflicto?'#7A2E8E':'#005691')}
    ${kpi('normalizar','Pueden volver a Normal', n.normalizar, 'todos los análisis muestreados', '#005691')}
  </div>`;
  // Mapa por invernadero
  const porInv = {};
```

---
## 7. Qué calcula cada vista y de dónde saca los datos
**Ocupación y proyección** (`_capCalcular`, js/48-capacidad.js:88): lee `gsData` (hoja Detalle) y `_matData` (Material, solo para sumar plantas si el Detalle no trae «N° Plantas») a través de `_capRegistros()` (:25), que agrupa filas por registro (`R<Res.>`; o `S<Solicitud>` si no hay Res.) y calcula por registro: ingreso, levantamiento, vigencia de la resolución, cubículos (`_cubiculosDeFilas`, js/10-core.js:482), complementario pendiente, `cerrado`, `term` (terminada/liberada y aún no entregada), `filtro`, plantas.
- *Ocupación hoy:* registros con ingreso y cubículo en un invernadero activo, filtrados por «Registros desde año». Un cubículo se libera el mes de la mayor «Fecha aprox. Levant.» de sus ocupantes; si ya pasó y no está entregada sigue ocupado y se proyecta libre desde el mes siguiente («vencido»). Con muestreos pendientes el levantamiento pasa a ser el último muestreo pendiente (`levExt`). Las terminadas por entregar (`soloTerm`) siguen ocupando.
- *Demanda comprometida:* registros sin ingreso, no cerrados, resolución no vencida, sin cuarentena de filtro, con referencia de fecha no mayor a 180 días atrás. Cada una ocupa 1 cubículo (o comparte: agrupa por zona de origen y mes de llegada hasta «máx. plantas») durante la permanencia mínima.
- *Meses:* para cada mes del horizonte: ocupados, comprometidos, libres = capacidad − ocupados − comprometidos; `minM` = mes con menos libres.
- *Veredicto* (js/48-capacidad.js:191-205): `libres mínimos < umbral` → err; `< 2 × umbral` → warn; si no → ok; sin invernaderos activos → g600.
**Condición ambiental** (`condRender`, js/80-inicio.js:827; `_condCubiculos`, :791): solo lectura sobre `gsData` vía `_capRegistros()` (excluye cerrados, filtro y sin ingreso) y las funciones `_condGruposAnalisis` (:727), `_condActualDe` (:751) y `_condEstadoRegistro` (:757). «Está en» = condición del último cambio con Fecha Real de CCAA (si no hay, Normal); «Debería estar en» = condición del primer análisis aún sin toma de muestra, desde que llega su fecha estimada de CCAA; estados: ok, vencido, solicitado, proximo (≤ 7 días), conflicto (cuarentenas del mismo cubículo que exigen distinto), normalizar. Prioridad de estado por cubículo: conflicto < vencido < solicitado < próximo < normalizar < ok.

## 8. Parámetros: dónde se editan, cuáles son y quién los lee
Se editan en `<details class="cap-param">` («Parámetros de cálculo», HTML 1918-1928). Todos llaman `capRender()`.
| Parámetro | id | Valor inicial | Lo lee |
|---|---|---|---|
| Horizonte | `cap-hor` | 12 | `_capCalcular` (:91) |
| Invernaderos activos | `cap-inv` (el JS pinta los chips; no es un input) | [2,3,6,7] | `_getInvernaderosActivos()` (js/61-invernadero.js:10); se guarda en `localStorage` `eca_inv_activos_v2`; lo comparten Alertas › Disponibilidad y Capacidad. Cambia con `capToggleInv(n)` (js/48-capacidad.js:175) o `toggleInvernaderoActivo(n)` (61-invernadero.js) |
| Mínimo libres (umbral) | `cap-umb` | 5 | `_capCalcular` (:92); veredicto, KPI «Mínimo proyectado», gráfico (línea y cifra roja) |
| Permanencia mínima | `cap-perm` | 12 | `_capCalcular` (:93) |
| Registros desde año | `cap-anio` | 2023 | `_capCalcular` (:94); **también** js/91-consultas-rapidas.js:67 (`anioMin()`) y js/51-importadores.js:57; js/52-seguimiento-herramientas.js:1007 lo **escribe** (si está vacío o en 2023) |
| Incluir sin resolución | `cap-sinres` | marcado | `_capCalcular` (:95) |
| Compartir cubículo | `cap-comp` | desmarcado | `_capCalcular` (:96) |
| Máx. plantas por cubículo | `cap-maxpl` | 80 | `_capCalcular` (:97) |
**Dependencia a respetar en el rediseño:** `_capCalcular()` lee estos inputs con `document.getElementById(id).value` y se llama también desde fuera de Capacidad: **Inicio** (js/80-inicio.js:352 y :580), **Consultas rápidas** (js/91-consultas-rapidas.js:73) y `capExportarExcel`. Los 7 inputs deben seguir existiendo en el DOM con esos ids (aunque estén en un `<details>` cerrado u ocultos); si falta uno, `_capCalcular` lanza error (Inicio y Consultas lo capturan con `try/catch` y muestran vacío). `capRender` sale sin hacer nada si falta `#cap-kpis`.
Funciones que usan los resultados: `capRender` (:182), `_capTablaLib` (:289) y `_capTablaPend` (:309), estas dos **reutilizadas por Inicio** (js/80-inicio.js:343-366) con el mismo markup, `capExportarExcel` (:357).

## 9. Habilitación puntual de envío: ya no está en Capacidad
Hoy vive en **Importadores › pestaña «Acceso al portal»** (`#imp-p-acc`), index_v2.html:1838-1848 (comentario «trasladada desde Capacidad»). Es una `.cap-card` con `#hab-rut` (texto), `#hab-dias` (número 1–60, valor 7), `#hab-motivo` (texto), botón «Habilitar» → `habGuardar()` y la lista `#hab-lista`. Está documentada en `importadores_referencia.md:27`. **Si el plan era moverla, ya está movida.** JS que la usa:
- `habCargar()` (js/50-tramites.js:309): POST `listarHabilitaciones`; pinta `table.cap-tbl` (RUT, Importador, Hasta, Motivo y botón «Quitar» → `habGuardar(rut,0)`) o `.cap-note` («No hay importadores habilitados.» / error).
- `habGuardar(rut,dias,motivo)` (:320): POST `habilitarEnvio`; exige RUT y, si días > 0, motivo (avisos con `setS`); limpia `hab-rut` y `hab-motivo` y recarga la lista.
- Se invocan al abrir la pestaña (js/51-importadores.js:37), desde el botón «Actualizar» del encabezado de Importadores (index_v2.html:1825) y desde la ficha de un importador (js/51-importadores.js:229-233: abre la pestaña, rellena `hab-rut` y enfoca `hab-motivo`).
- js/84-correos.js:337-356 **envuelve `window.fetch`**: cuando el cuerpo incluye `habilitarEnvio` con días > 0 y la respuesta es ok, ofrece abrir en Outlook el borrador del aviso (`cmailOfrecerBorradorHabilitacion`).
- El comentario de js/50-tramites.js:308 («se usa desde Capacidad») está obsoleto.
- Reutiliza clases de Capacidad (`.cap-card`, `.cap-sub`, `.cap-filtros`, `.cap-tbl`, `.cap-note`): si se reestilizan o renombran, hay que cubrir también esta tarjeta.

## 10. Mapa de cubículos: funciones
`capRender` (js/48-capacidad.js:182) define `_tile(n,i)` (:249, una celda), `_invCard(n)` (un invernadero) y arma `#cap-map` (:277): columna izquierda `[7,6,5]`, derecha `[1,2,3]`, fondo `[4]`, solo los invernaderos activos; los inactivos van como enlaces en `#cap-inact` (dentro de la leyenda del mapa, HTML 1935, no dentro del plano). Cada invernadero tiene 10 cubículos `N.1`–`N.10`: fila «IMP» con 1,3,5,7,9 arriba, `.cap-pasillo` «PASILLO» al centro, fila «PAR» con 2,4,6,8,10 abajo. Estados de celda: libre, ocup, pronto, venc, term (el CSS también define `.off`, que este JS no usa). El contador de la cabecera (`ocupados/10`) cuenta cubículos con ocupante o terminada. Clic en una celda con registro → `capAbrir(clave)` (:322) → resumen de solo lectura (`_rzAbrirFilas`) o, si no existe, `cargarFilaMulti` + `goStage`.

## 11. Colores y badges que viven en el JS (hay que cubrirlos en el CSS)
**Ocupación** (js/48-capacidad.js)
- Veredicto: clases CSS variables `--ok/--warn/--err/--g600` y fondos `--ok-bg/--warn-bg/--err-bg/--g100`, aplicadas por `style` en línea.
- KPIs (borde superior 4 px y número): #005691 · #C2416B (Por llegar) · #ef3f44 (mínimo bajo umbral; vencidos) · #1E3A5F (≤ 90 días) · #64748B (vencidos sin pendientes).
- Anillo SVG: Ocupados #2B4C7E · Por liberar ≤ 90 d #7C93B5 · Levant. vencido #ef3f44 · Terminadas #2E9E6B · Libres #CFE2F5 · pista #EDF1F5 · cifra central #0F172A.
- Gráfico SVG: inactiva #f1f5f9 · ocupados #2B4C7E · comprometidos #F4A3AD · libres #CFE2F5 · rejilla #e5e7eb · ejes #94a3b8/#475569 · umbral #005691 · cifra roja #ef3f44.
- Badges `.cap-bdg` (CSS en tema-institucional.css:99-100): `cap-b-ok` (ok-bg/ok), `cap-b-w` (warn-bg/warn), `cap-b-e` (err-bg/err), `cap-b-i` (gds/nv), `cap-b-g` (g100/g600). Usos: Terminada · a liberar/entregar (ok) · sin fecha (g) · Vencido N d (e) · Muestreo atrasado (w) · N d (w si ≤ 90, si no g) · Estado de solicitud (ok si «vigente», i si «firma», si no w) · comparte (i) · sin ingreso (e).
- `#cap-recepcion` (`_capPintarRecepcion`): ABIERTA `--ok-bg/--ok`; CERRADA `--err-bg/--err`; sin dato `--g100/--g600`.
- **Incoherencia en el HTML estático:** la leyenda del gráfico (HTML 1933) pinta «Ocupados (actuales)» con #ef3f44, pero el gráfico y el anillo usan #2B4C7E.
- Las celdas del mapa se colorean solo por CSS (`.cap-cub.<estado>`, tema-institucional.css:265-279 con `!important`, y reglas antiguas en :88-93 que esas pisan). La leyenda usa `i.lg-ocup/lg-pronto/lg-venc/lg-term/lg-libre` (CSS :274-277 y :345).
**Condición ambiental** (js/80-inicio.js): `_COND_COLOR` (:717) Virus #CFE3F7/#0C447C · Hongo #DCD9FB/#3C3489 · Bacteria #F6D5C9/#993C1D · Normal #E7E4DA/#444441; KPIs #15803D · #C81E24 (vencido, si > 0) · #B45309 (solicitado, próximo) · #7A2E8E (conflicto) · #005691 (cero y «normalizar»); color del texto de estado en la tabla: vencido #C81E24 · solicitado #B45309 · conflicto #7A2E8E · próximo #B45309 · normalizar #475569 · ok #15803D; pie de cada celda del mapa: conflicto #7A2E8E, vencido color de la condición exigida, solicitado/próximo #B45309, normalizar #64748B, correcto #15803D.

## 12. Estilos en línea que escribe el JS
- Ocupación: `style` del veredicto (`background:var(--…bg);border-color:var(--…)`), de su ícono (`background`) y título (`color`); `border-top:4px solid <color>` y `color` en cada KPI; atributos SVG (anillo y gráfico); `style="width:<pct>%"` en `.cap-cub .bar`; `#cap-recepcion` (`background` y `color`); botón «Cerrar recepción» con `border-color/color:var(--err)`. **No hay centrado ni anchos de celda en línea** en las tablas de Ocupación (`.cap-tbl`, `td.m` para mono): lo da el CSS. La celda del mapa se centra con CSS (`display:flex!important`).
- Condición ambiental: `color` en el número de cada KPI; en cada celda del mapa `.a` con `background/color` de `_COND_COLOR` y `.p` con color propio; `cond-chip` con `background/color` y, a veces, `font-weight:600`; cabeceras de la tabla con anchos en línea: Cubículo 80 px, «Está en» 150, «Debería estar en» 150, «Estado» 150, última columna 170 (Cuarentena(s) y «Por qué» sin ancho); celdas `font-weight:600` (cubículo, estado), «Por qué» con `font-size:12.5px;color:#334155`; `margin-bottom:14px` en la tarjeta del mapa, `margin-top:6px` en su nota, `margin:0` en su H3.

## 13. Qué cambió respecto de la referencia anterior y de lo que pidió el chat
- Líneas del stage: 1900-1946 (la referencia decía 1694-1739); líneas de funciones actualizadas arriba.
- La **Habilitación puntual ya no está en Capacidad** (ver 9). La referencia anterior no la mencionaba.
- Incoherencia de color en la leyenda del gráfico (ver 11).
- Las clases `cap-*` también las usan **Inicio** (js/80-inicio.js:343-366, tarjetas y tablas) e **Importadores** (tarjeta de habilitación); reestilizarlas afecta esas pantallas.
- `js/91-consultas-rapidas.js` abre Condición ambiental con `goStage('capacidad')` + `capTab('cond')` (:200); Inicio lo hace en js/80-inicio.js:642-643.

## 14. Qué leí y qué no
**Leí completo:** js/48-capacidad.js; js/80-inicio.js 690-935 (condición ambiental) y las líneas de Inicio citadas por búsqueda; js/61-invernadero.js 1-30; js/50-tramites.js 305-335; js/84-correos.js 345-358; los fragmentos citados de 10-core, 51, 52 y 91; el HTML del stage y el de Habilitación (1838-1848); selectores `.cap-*`, `.cond-*` y `.lg-*` por búsqueda en css/.
**No leí:** `_condCondicionRequerida`, `_condCodigoAnalisis`, `_complFilaPendiente`, `_progFilaPendiente`, `_condRegistroCerrado`, `_cubiculosDeFilas` (solo sé qué devuelven); `setRecepcionSolicitudes` (js/71-portal-admin.js:124) ni el backend; los CSS completos (tema-institucional.css tiene las reglas, con duplicados y `!important`); el aspecto con datos reales (no hay sesión de Google).
**No verificado:** que js/ y css/ de `public/` coincidan byte a byte con producción (solo se confirmó el `index_v2.html`, y con el orden de `<link>` ya corregido).
