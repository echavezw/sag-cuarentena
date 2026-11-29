# Seguimiento de muestreo — pestañas «Pendientes de registro» y «Programación de muestreo»: referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage `#stage-seguimiento` (index_v2.html:203-363). La pestaña «Muestreo y condiciones» ya está en `seguimiento_referencia.md`. Pestañas: `#seg-tab-pend` → `#seg-panel-pend` (js/82-pendientes-registro.js) y `#seg-tab-prog` → `#seg-panel-prog` (js/49-programacion-muestreo.js); `_segTab(k)` las alterna y oculta los botones de cabecera (Hoja de terreno, Actualizar, Columnas, Exportar, Extraer confirmación CCAA) salvo en «act».

# A. Pendientes de registro (`#seg-panel-pend`)
## A1. Barra
Vistas (`pendVista(v)`; el activo usa `btn-p`, los demás `btn-gh`; cada rótulo lleva el conteo «(n)»): `#pend-btn-inj` «Sin fecha de injertación» · `#pend-btn-r1` «Sin Brotación 1 (R1)» · `#pend-btn-r2` «Sin Brotación 2 (R2)». Filtros: `#pend-imp` select «Todos los importadores» (`pendRender`) · casillas (llaman `initPendientes()`): `#pend-term` «Incluir terminadas», `#pend-noexig` «Incluir aún no exigibles», `#pend-hist` «Incluir injertadas hace más de 12 meses». Botones: «Excel (3 hojas)» `pendExcel()` · «Excel por resolución» `pendExcelRes(false)` · «Correo con Excel por resolución» `pendExcelRes(true)` · «Copiar cuadro» `pendCopiar()` · «Correo a [responsable]» `pendCorreo()` (el rótulo trae el nombre de una persona) · ícono `pendCambiarCorreo()` («Cambiar correo de destino»).
## A2. Tabla (`<table class="tbl">`, `#pend-thead`, `#pend-tbody`; `PEND_COLS`, js/82:363). Una fila por especie/variedad de cada expediente. Solo lectura (texto). Las columnas con clave `_` y `__` («Fecha …», «N° …») salen siempre vacías (inferido: se completan a mano en el Excel o en la impresión).
| Vista | Columnas (clave : encabezado) |
|---|---|
| inj | clave Res./Sol. · importador Importador · especie Especie · variedad Variedad · n N° plantas ingresadas · cub Cubículo · fIng F. ingreso · (vacía) Fecha injertación · (vacía) N° plantas injertadas |
| r1 | clave · importador · especie · variedad · n N° plantas · cub · fInj F. injertación · brot Brotadas (dato previo) · plazo Plazo R1 · (vacía) Fecha R1 · (vacía) N° brotadas R1 |
| r2 | clave · importador · especie · variedad · n N° plantas · cub · fInj F. injertación · fMue F. est. muestreo · brot Brotadas (dato previo) · plazo Plazo R2 · (vacía) Fecha R2 · (vacía) N° brotadas R2 |
Fechas con `_sggSoloFecha`; las filas con plazo vencido pintan la celda «plazo» en `--err` (#b3261e) con negrita. Orden: importador, clave, especie. Vacío: fila única «Sin pendientes en esta vista.» (centrada, gris). Cuadro copiado/Excel: misma tabla con borde #999, 12 px Arial y encabezado #005691 con texto blanco.

# B. Programación de muestreo (`#seg-panel-prog`)
## B1. Barra
Vista (`_progVer`, clase `on`): `#prog-v-sem` «Semana» · `#prog-v-inv` «Invernadero». Rango: `#prog-desde` y `#prog-hasta` (date, `progRender()`). Casillas: `#prog-venc` «Incluir vencidos sin muestrear» · `#prog-hechos` «Incluir ya muestreados» (`_progHechosToggle`). Botones: «Hoja de terreno» `_progHoja()` · «Excel» `_progExcel()`. Barra de selección `#prog-sel-bar` (`#prog-sel-n`): «Marcar muestra tomada» `_progMarcar()`.
## B2. Resumen y grupos
`#prog-kpis` (`.prog-kpis`, tarjetas `.prog-kpi` con borde superior de 4 px): **Vencidos** (#ef3f44, o #64748B si 0; texto «fecha programada ya pasó») · **Esta semana** (#005691; rango lun–dom) · **En el período** (#006cb8; más «· n ya muestreado(s)») · **Muestras en el período** (#0F172A; subtexto «n var. no brotaron · n sin brotación») · **Fin de semana o feriado** (#b45309; «fechas a reprogramar»).
`#prog-grupos`: una tarjeta `.prog-g` por grupo (`.prog-gh` con h3 + `.sub` con conteos y una etiqueta `.tag`; cuerpo `.prog-sc` > `.prog-t`; pie `.prog-pie` «Total: N muestras» + chips por especie). Vista Semana: primero «Vencidos — sin muestrear» (clase `err`, etiqueta «Prioridad») y luego una por semana «Semana D mes – D mes» (etiqueta «Esta semana» con clase `now`, «En N días» o «Semana pasada»). Vista Invernadero: «Invernadero N» o «Sin cubículo» (etiqueta «Al día» o «n vencido(s)», clase `err`). `#prog-mas` («Más adelante»): resumen de meses posteriores «mes-aa · n registro(s)».
## B3. Fila (`.prog-r`, grilla de 10 columnas; cabecera `.prog-r.h`)
Prior. · Fecha · Cub. · Res. · Importador · Especie(s) · muestras · Muestras · Análisis · Levant. est. La primera celda es una casilla `.prog-chk` (`data-i`; no existe en las ya muestreadas). Clases de fila: `hecho` (✓ «ya muestreado»), `venc` («vencido N d»), `fds` (fin de semana o feriado; el nombre se obtiene con `_feriadoNombre`). Celdas: «Lun 12-11» (`_PROG_DIAS` + `_progDM`), cubículo `.mb`, Res. como enlace `capAbrir(clave)`, importador `.tx`, especies `_progEspHtml`, análisis como píldoras `i.prog-an.prog-<V|H|B|F|E|N|NEM>` con el N° de muestras, levantamiento estimado y nota «se extiende · análisis pendientes» si ya pasó. Fila desplegable (`_progDetHtml`). Vacíos: «Sin muestreos programados.» · «Sin muestreos pendientes en el período.» · «Cargue los datos del Sheet para ver la programación.»

# C. Comportamientos a conservar
Cada control recalcula (`pendRender` / `progRender`); vista activa destacada con conteos; casillas con barra de selección flotante; fechas de fin de semana y feriados marcadas; exportar a Excel y copiar el cuadro; hoja de terreno imprimible.

# D. Código fuente
`js/82-pendientes-registro.js:386-401`
```js
function pendRender() {
  ['inj', 'r1', 'r2'].forEach(function (v) {
    const b = document.getElementById('pend-btn-' + v);
    if (b) { b.classList.toggle('btn-p', v === _pendVista); b.classList.toggle('btn-gh', v !== _pendVista); b.textContent = PEND_TITULO[v] + ' (' + _…
  });
  const cols = PEND_COLS[_pendVista], rows = _pendFiltradas(_pendVista);
  const th = document.getElementById('pend-thead'), tb = document.getElementById('pend-tbody');
  if (!th || !tb) return;
  th.innerHTML = '<tr>' + cols.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '</tr>';
  tb.innerHTML = rows.length ? rows.map(function (r) {
    return '<tr>' + cols.map(function (c) {
      const t = esc(_pendVal(r, c[0]));
      return '<td' + (c[0] === 'plazo' && r.venc ? ' style="color:var(--err,#b3261e);font-weight:600"' : '') + '>' + t + '</td>';
    }).join('') + '</tr>';
  }).join('') : '<tr><td colspan="' + cols.length + '" style="text-align:center;padding:20px;color:var(--g400)">Sin pendientes en esta vista.</td></t…
}
```

`js/49-programacion-muestreo.js:208-214`
```js
  $('prog-kpis').innerHTML =
    K('Vencidos', venc.length, 'fecha programada ya pasó', venc.length ? '#ef3f44' : '#64748B') +
    K('Esta semana', todos.filter(x=>!x.hecho && x.f>=hoy && x.f<=dom).length, _progDM(lun)+' a '+_progDM(dom), '#005691') +
    K('En el período', enPerP.length, _progDM(desde)+' a '+_progDM(hasta) + (conHechos ? ' · ' + nHechos + ' ya muestreado(s)' : ''), '#006cb8') +
    K('Muestras en el período', tPer.total, [tPer.nb ? tPer.nb + ' var. no brotaron' : '', tPer.vb ? tPer.vb + ' sin brotación' : ''].filter(Boolean)…
    K('Fin de semana o feriado', new Set(fds.map(x=>_progIso(x.f))).size, 'fechas a reprogramar', '#b45309');

```

`js/49-programacion-muestreo.js:221-245`
```js
    const ix = _progUlt.indexOf(x), abierto = _progAbiertos.has(x.k + '|' + _progIso(x.f) + (x.hecho ? '|h' : ''));
    const nA = a => (x.mue && x.mue.porAn[a]) ? `<b>${x.mue.porAn[a].n}</b>` : '';
    return `<div class="prog-r${x.hecho?' hecho':vc?' venc':esF?' fds':''}">
      <span>${x.hecho ? '' : `<input type="checkbox" class="prog-chk" data-i="${ix}" aria-label="Marcar ${esc(id)}" onchange="_progSel()">`}</span>
      <span class="m" style="color:#475569;font-weight:600">${x.hecho ? '' : x.prior}</span>
      <span><span class="m">${_PROG_DIAS[dw]} ${_progDM(x.f)}</span>${x.hecho?'<small class="ok">✓ ya muestreado</small>':''}${vc?`<small class="e">v…
      <span class="mb">${esc(x.cub||'—')}</span>
      <span class="m"><a onclick="capAbrir(${jsq((x.k))})" title="Abrir el registro">${esc(x.res||('S'+x.sol))}</a></span>
      <span class="tx" title="${esc(x.imp)}">${esc(x.imp)}</span>
      ${_progEspHtml(x)}
      ${_progMueHtml(x, ix, abierto)}
      <span class="ans">${x.an.map(a=>`<i class="prog-an prog-${esc(a)}" title="${esc(a)}: muestras a tomar">${esc(a)}${nA(a)}</i>`).join('')}${x.com…
      <span><span class="m">${levTxt}</span>${levNota}</span></div>${abierto ? _progDetHtml(x) : ''}`;
  };
  const cab = `<div class="prog-r h"><span></span><span>Prior.</span><span>Fecha</span><span>Cub.</span><span>Res.</span><span>Importador</span><span…
  const pie = l => { const t = _progTot(l); if(!t.total && !t.nb) return '';
    return `<div class="prog-pie"><span>Total: <b>${t.total}</b> muestras</span>` + Object.keys(t.esp).filter(e=>t.esp[e]>0).sort((a,b)=>t.esp[b]-t.e…
      (t.nb ? `<span style="color:#B91C1C;font-weight:600">${t.nb} var. no brotaron</span>` : '') + (t.vb ? `<span style="color:#92400E;font-weight:6…
  const grupo = (tit, l, tag, cls)=>`<div class="prog-g ${cls||''}"><div class="prog-gh"><div><h3 style="display:inline">${esc(tit)}</h3><span class=…
    <div class="prog-sc"><div class="prog-t">${cab}${l.length ? l.map(fila).join('') : '<div class="prog-vac">Sin muestreos programados.</div>'}</div…

  let h = '';
  if(_progVista === 'semana'){
    if(conVenc && venc.length) h += grupo('Vencidos — sin muestrear', venc, 'Prioridad', 'err');
    let a = new Date(desde); a.setDate(a.getDate() - ((a.getDay()+6)%7));
```
