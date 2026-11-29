# Capacidad (stage-capacidad): referencia de rediseño
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:1694-1739; JS en js/48-capacidad.js (pestaña Ocupación) y js/80-inicio.js (pestaña Condición ambiental). Título «Capacidad de Cubículos», subtítulo «Disponibilidad actual, liberaciones proyectadas y demanda comprometida».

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
