# Bitácora (stage-bitacora): referencia de rediseño
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:436-520. JS: js/45-bitacora.js (vista Muestreos, estadísticas, línea de tiempo, cajón), js/44-alertas.js (`cargarBitacora`, `renderBitacoraVista`, `renderBitacoraChips`), js/74-bitacora-expediente.js (barra del expediente). Título «Bitácora de Manejo»; subtítulo `#bit-subt` («Seleccione una cuarentena activa» o el rótulo del expediente). Letra de etapa «B».

## 1. Estructura y pestañas
- **Cabecera:** «Actualizar» `cargarBitacora(true)` · «+ Registrar Actividad» `abrirDrawerBitacora()` · «+ Actividad en varias» `abrirBitMulti()` (registrar la misma actividad en varias cuarentenas o cubículos; no leí su código). En la vista Muestreos los botones de cabecera se ocultan.
- **`#bit-q`** (`#bit-q-tag`): etiqueta «Mostrando solo Res. N/año» + «Ver todo» (`bitVerTodo()`), botón «Ver solo X (abierta)» (`bitVerActivo()`) o el aviso «Para ver un solo expediente, ingrese su N° de Resolución o Solicitud en el buscador de arriba.»
- **`#bit-exp`** (`.bit-exp`, solo con un expediente seleccionado): `.bit-exp-top` con id (`.bit-exp-id` «Res. N · SOL. N»), importador (`.bit-exp-imp`), sub-línea (`.bit-exp-sub`: especies en cursiva, variedades, plantas, origen) y botones «Registrar actividad» y «Descargar ficha TDM» (`abrirFichaTdm()`); debajo `.bit-exp-grid` de pares `.bit-exp-kv` (Condición ambiental con chip, TDM realizadas «n · m muestras · k análisis · f folios», …; el resto no lo leí completo).
- **Vistas** `#bit-vista` (`bitSetVista(this)`, chip `.bit-chip.sel`): **Manejo** (`data-vista="manejo"`, activa) y **Muestreos** (`data-vista="muestreos"`). Manejo muestra `#bit-stats`, `#bit-alcance`, `#bit-filtros-av`, `#bit-filtros`, `#bit-timeline`; Muestreos muestra `#bit-ms-wrap`.

## 2. Vista Manejo
**Estadísticas `#bit-stats`** (grilla `repeat(4|5,1fr)`, tarjetas `.bit-card` con `.lbl2` / `.val` / `.sub`):
| Alcance | Tarjetas |
|---|---|
| Todas las cuarentenas (`todas`) | Actividades («con los filtros aplicados») · Esta Semana («últimos 7 días») · Cuarentenas («con actividad registrada») · Última Actividad (fecha + «rótulo · tipo») · Por Voz (solo si > 0; «dictadas desde el teléfono») |
| Un expediente (`registro`) | Total Registros («desde ingreso») · Esta Semana · Último Riego (fecha + hora) · Último Pesticida (producto, 28 caracteres) · Presencias (solo si hay; fecha · plaga) |
**Alcance `#bit-alcance`** (`bitSetAlcance`, chips con `data-alcance` = `registro` | `todas`; `#bit-conteo` con el conteo). «registro» exige un expediente cargado; si no, aviso «Cargue una cuarentena (Panel/Búsqueda o la barra superior) para ver solo la suya.»
**Filtros `#bit-filtros-av`** (todos en vivo con `renderBitacoraVista()`): `#bit-f-desde` y `#bit-f-hasta` (date) · `#bit-f-texto` («Resolución, importador, cubículo, responsable o texto») · `#bit-f-origen` (Todos / Solo por voz / Solo desde el panel) · «Limpiar» `bitLimpiarFiltros()`. **Chips por tipo `#bit-filtros`** (`renderBitacoraChips`): «Todos (n)» + un chip por tipo con su conteo, de mayor a menor (`filtrarBitacora(this)`; «Sin tipo» si no hay).
**Línea de tiempo `#bit-timeline`:** agrupada por día (encabezado gris, 12 px, mayúsculas; más reciente primero), cada actividad `.bit-entry` = punto `.bit-dot` de color + contenido. Con alcance «todas» cada entrada lleva una cabecera: rótulo de la cuarentena (`--gd`, 12 px, 600), importador, «Cub. X» y el enlace «Abrir ficha» (`bitAbrirCuarentena(res, sol)`). Cuerpo: tipo (13 px, 600; marca «voz» si viene del teléfono), descripción (12 px), y según el tipo: *Presencia* → `.bit-pres-det` con plaga, especie afectada, variedades, plantas, severidad y botón «Recomendación» (`bitVerRecomendacion(i)`); *Producto* → «Producto: **X** · dosis · grupo modo de acción». Encima, si hay un expediente y el filtro es Muestreo o ninguno, el bloque de pendientes de muestreo (`_bitHtmlPendientes`).
Colores del punto (`BIT_DOT_COLOR`, js/45): Riego #3b9bd9 · Pesticida y Fumigación #ef3f44 · Injertación #15803D · Muestreo #16a34a · Observación #7a5fd9 · Traslado #b45309 · Poda #0f766e · Inspección #2563eb · Fertilización #65a30d · Desbrote #0f766e · Control Fitosanitario #c2410c · Cambio Condición Ambiental #7a5fd9 · Limpieza #64748b · Presencia `var(--warn)` · otros #999.
**Vacíos:** «Sin actividades registradas todavía.» · «Sin cuarentena seleccionada. Use «Todas las cuarentenas» o cargue una por N° de Resolución.» · «Sin actividades para los filtros aplicados.» **Datos:** hoja `Bitacora` (columnas usadas: Fecha, Hora, Tipo, Descripción, Etiquetas, Usuario, Res., Solicitud, Importador, Cubículo, Producto, Dosis, Grupo modo de acción, Plaga, Especie afectada, Variedades…; lista no verificada completa), leída con `_fetchBitacoraRaw`; la pestaña se crea si falta (`_asegurarTabBitacora`).

## 3. Vista Muestreos (`#bit-ms-wrap`; solo lectura, derivada de Detalle; `renderMuestreosVista`, js/45:354)
- **Estadísticas `#ms-stats`** (4 `.bit-card`): TDM del mes («tomas de muestra») · Muestras del mes («unidades enviadas») · SPS por pagar («sin CORE, todas las fechas») · Sin resultado («enviadas o por enviar»).
- **Filtros:** `#ms-f-anio` («Desde el año») · `#ms-f-desde` / `#ms-f-hasta` («Desde (TDM)» / «Hasta (TDM)») · `#ms-f-texto` («Resolución, importador, folio, SPS, CORE o especie») · «Limpiar» `msLimpiarFiltros()`.
- **Chips de estado `#ms-estado`** (`msSetEstado`, `data-estado`): Pendientes (`pend`, activo) · Mes en curso (`mes`) · SPS sin CORE (`sps`) · SPS sin aviso (`aviso`, contador `#ms-aviso-n`) · SPS +15 días sin pago (`sinpago`, `#ms-sinpago-n`) · Todo (`todo`); orden `#ms-orden` «↓ Recientes primero» (`msToggleOrden`); `#ms-conteo`.
- **Lista `#ms-lista`:** tabla `.tbl.ms-tbl` con columnas **Resolución · Importador (+ especies en `.ms-esp`) · Análisis · Folio · Correlativos · N°M · Envío · SPS · Aviso · CORE · Estado · (editar)**; separadores por día `.ms-sep`; fila `.ms-r` (clic → `msAbrir(i)`, abre la ficha en Etapa IV); el ícono de lápiz (`msEditar(i)`) pasa la fila a edición de SPS / Aviso / CORE con «Guardar» (`msEditarGuardar(i)`) y «Cancelar», fondo #eaf2fa. Insignias SPS: «Sin muestra» `nv` · «Pagada» `ok` · «Pendiente» `err` · «Sin SPS» `warn`; Muestreo: «Analizada» `ok` · «En análisis» `warn` · «Sin enviar» `gd`; «Sin aviso» `warn`. Con el chip «SPS sin aviso» se antepone la tabla de estadía: Resolución · Importador · Concepto («Estadía») · SPS · Estado («Sin aviso»). Vacíos: «Conecte Google Sheets para ver los muestreos.» y un texto por estado.

## 4. Cajón de registro (`#bit-drawer-overlay` > `#bit-drawer`)
Ventana flotante **arrastrable** desde la cabecera `#bit-drawer-handle` y redimensionable (`resize:both`), por defecto 780×600, top 12 %, centrada (se reinicia al abrir); título `#bit-drawer-title`, cierre `#bit-drawer-close`, cuerpo `#bit-drawer-body`. Contenido: `#bit-tipo-grid` (botones `.bit-tipo-btn`, `.sel`: Riego, Pesticida, Injertación, Muestreo, Observación, Traslado, Presencia) · bloque Presencia `#bit-pres-box`: especie `#bit-esp` + `#bit-esp-chips`, plaga `#bit-pl-sel` / `#bit-pl`, variedades `#bit-vars` + `#bit-vars-chips`, «Plantas afectadas» `#bit-plantas`, «Severidad» `#bit-sev`, «Producto» `#bit-prod`, «Dosis» `#bit-dosis`, casilla «Solo productos en stock ECA» `#bit-solo-eca`, recomendación `#bit-rec`, historial de aplicaciones `#bit-apl-hist` · campos comunes: «Fecha» `#bit-fecha`, «Hora» `#bit-hora`, «Responsable» `#bit-resp`, «Duración (min)» `#bit-dur`, «Descripción» `#bit-desc`, «Etiquetas adicionales (opcional)» `#bit-tags` · botón `#bit-btn-guardar` → `guardarActividadBitacora()`. Los controles de Producto/Dosis y Pesticida solo aparecen con los tipos que los usan (cuáles: no verificado).

## 5. Comportamientos a conservar
Filtros en vivo y combinables; alcance «una cuarentena / todas»; vistas Manejo y Muestreos con estado propio; edición en la fila de SPS/Aviso/CORE; ventana del cajón movible y redimensionable; el origen «voz» marcado en la línea de tiempo; clic en la fila abre la ficha en la etapa correspondiente.

## 6. Código fuente
`js/45-bitacora.js:634-661`
```js
function renderBitacoraStats() {
  const el = $('bit-stats');
  if (!el) return;
  const total = _bitacoraRows.length;
  const hace7 = new Date(); hace7.setDate(hace7.getDate()-7);
  const enSemana = r=>{ const f=fmtD(r['Fecha']||''); return f ? new Date(f) >= hace7 : false; };
  const semana = _bitacoraRows.filter(enSemana).length;
  const ordenDesc = (a,b)=>(fmtD(b['Fecha']||'')+(b['Hora']||'')).localeCompare(fmtD(a['Fecha']||'')+(a['Hora']||''));
  const card = (label,val,sub)=>`<div class="bit-card"><div class="lbl2">${label}</div><div class="val">${val}</div><div class="sub">$…

  if (_bitacoraAlcance === 'todas') {
    // Resumen transversal: cuántas cuarentenas tienen actividad y cuál es la última.
    const cuarentenas = {};
    _bitacoraRows.forEach(r=>{ cuarentenas[_bitKeyCuarentena(r)] = true; });
    const nVoz = _bitacoraRows.filter(r=>/voz/i.test(String(r['Etiquetas']||'')+' '+String(r['Usuario']||''))).length;
    const ultima = _bitacoraRows.slice().sort(ordenDesc)[0];
    el.innerHTML =
      card('Actividades', total, 'con los filtros aplicados') +
      card('Esta Semana', semana, 'últimos 7 días') +
      card('Cuarentenas', Object.keys(cuarentenas).length, 'con actividad registrada') +
      card('Última Actividad', ultima?(ultima['Fecha']||'—'):'—',
           ultima?(_bitRotuloCuarentena(ultima)+' · '+(ultima['Tipo']||'')):'') +
      (nVoz ? card('Por Voz', nVoz, 'dictadas desde el teléfono') : '');
    el.style.gridTemplateColumns = 'repeat(' + (nVoz ? 5 : 4) + ',1fr)';
    return;
  }

  const ultimoRiego = _bitacoraRows.filter(r=>r['Tipo']==='Riego').sort(ordenDesc)[0];
```

`js/45-bitacora.js:724-736`
```js
      html += `<div class="bit-entry">
        <div class="bit-dot" style="background:${dot}"></div>
        <div style="flex:1">
          ${cab}
          <div style="display:flex;justify-content:space-between;gap:8px"><span style="font-size:13px;font-weight:600">${esc(r['Tipo']||'Sin tipo')}$…
          <div style="font-size:12px;color:var(--g600);margin-top:3px">${esc(r['Descripción']||'')}</div>
          ${r['Tipo']==='Presencia' && r['Plaga'] ? `<div class="bit-pres-det"><i>${esc(r['Plaga'])}</i>${r['Especie afectada']?' en <i>'+esc(r['Espe…
            <button class="btn btn-gh btn-sm" onclick="bitVerRecomendacion(${rows.indexOf(r)})">Recomendación</button></div>` : ''}
          ${r['Producto'] ? `<div class="bit-pres-det">Producto: <b>${esc(r['Producto'])}</b>${r['Dosis']?' · '+esc(r['Dosis']):''}${r['Grupo modo de…
          ${r['Etiquetas']?`<div style="font-size:12px;color:var(--g400);margin-top:3px">${esc(r['Etiquetas'])}</div>`:''}
          <div style="font-size:12px;color:var(--gd);margin-top:5px">${esc(r['Responsable']||'')}</div>
          ${r._msDet ? `<div class="bit-ms-det">Etapa IV: ${esc(r._msDet)}</div>` : ''}
          ${r._ms ? '<div class="bit-ms-src">Desde Etapa IV · Detalle</div>' : `<div style="font-size:11px;color:var(--g400);margin-top:4px;font-styl…
```

`js/45-bitacora.js:511-523`
```js
    filas += '<tr class="ms-r"' + (_ed ? ' style="background:#eaf2fa"' : ' onclick="msAbrir(' + i + ')" title="Abrir ficha en Etapa IV"') + '>' +
      '<td class="mono" style="font-weight:600">' + rot + '</td>' +
      '<td class="imp">' + esc(g.importador||'—') + esp + '</td>' +
      '<td>' + esc(_msAnalisis(g.analisis)) + '</td>' +
      '<td class="mono">' + esc(g.folio||'—') + '</td>' +
      '<td class="mono">' + corr + '</td>' +
      '<td class="mono" style="text-align:center">' + (g.nMuestras||0) + '</td>' +
      '<td class="mono">' + (_msDDMM(g.envio)||'—') + '</td>' +
      '<td class="mono">' + _cSps + '</td>' +
      '<td class="mono">' + _cAv + '</td>' +
      '<td class="mono">' + _cCo + '</td>' +
      '<td>' + _cEs + '</td>' +
      '<td style="text-align:center">' + (_ed ? '' : '<button type="button" class="btn-ic" title="Editar SPS, aviso y CORE" aria-label="Editar cobro" onclick="event…
```
