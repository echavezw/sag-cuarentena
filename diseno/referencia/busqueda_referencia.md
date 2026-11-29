# Búsqueda (stage-hist): referencia de rediseño
Producción `public/` 2026-11-29. Solo lectura. Sin datos reales. `#panel-result` no existe: el contenedor real es `#panel-results`. `#recientes-body` tampoco existe: «Registros recientes» es un bloque de Inicio (`#ihb-recientes`, `_ihRecientes`, js/80-inicio.js), documentado en la Prioridad 2.

## 1. Pestañas y contenedores (index_v2.html:1359-1579, `showPanelTab(n)` js/10-core.js:361)
| Pestaña | Botón | Panel | Contenido |
|---|---|---|---|
| Expedientes (activa al entrar) | `#panel-tab-1` | `#panel-content-1` | búsqueda por expediente; `#panel-results` > `#panel-table` |
| Filas de análisis | `#panel-tab-0` | `#panel-content-0` | `#hq` `#hest` `#hres` `#hstat`, `#hist-table-main` (`#hist-thead`, `#ht-body`), pager `#h-pager` |
| Informes | `#panel-tab-2` | `#panel-content-2/3/4` | sub-nav `#inf-subnav`: Reportes PMG (2), Informe mensual (3), Por período (4) |
| Calidad de datos | `#panel-tab-6` | `#panel-content-6` | `#cq-box` (lo pinta `_cqRender`) |
Encabezado: botón «Actualizar» → `recargar()`.

## 2. Barra de Expedientes
- `#pb-q` (type=search, `oninput=_pbBuscarDiferido()`, con retardo). Con texto, busca en todos los años; sin texto, ventana por defecto (últimos 4 años).
- `#pb-desde` (select de años, `onchange=_pbDesde(v)`).
- `#pb-av-btn` «Búsqueda avanzada» (`_pbAvToggle()`) abre `#pb-av`: `#pb-res`, `#pb-anio-res`, `#pb-sol`, `#pb-anio-ing`, `#pb-anio-sol` (number, mono), `#pb-texto`; botón «Buscar y ubicar» → `buscarPanel()`. «Limpiar» → `limpiarBusqueda()`.
- `#pb-info`: resumen en línea (`_pbInfo`): «N expedientes · M filas de análisis en la hoja · búsqueda en todos los años | desde AAAA · K filtros de columna».
- `#panel-col-toggle-wrap`: selector «Columnas» (muestra/oculta y agrega cualquier columna de Detalle).
- «Excel» → `exportarCSVBusqueda()`. Menú «Más»: Resumen SISVEG/SPS de los marcados `resumenSisvegMarcados()`, Fichas TDM de los marcados `fichasTdmMarcadas()`, Eliminar expedientes marcados… `confirmarEliminarSeleccionadosPanel()`.

## 3. Columnas de `#panel-table` (una fila por Res., o por Solicitud si no tiene Res.)
Primera columna: casilla (28 px, `#panel-chk-all` marca todas; cada fila `.panel-chk` con `data-res/sol/yr`, clase `panel-chk-ticked`). Luego, en el orden guardado por el usuario. Orden por defecto = el de `_PANEL_COLS` (js/10-core.js:590):
| key | Encabezado | Se pinta | Alimentado por (hoja Detalle) |
|---|---|---|---|
| res | Res. | mono, negrita; «sin res.» en gris | Res. |
| anio | Año Res. | mono | Fecha Res. (año) |
| sol | Sol. | mono, negrita; si hay PDF: color `--gd`, subrayado al pasar y abre el PDF | Solicitud, Link Solicitud PDF |
| anioSol | Año Sol. | mono 11 px gris | Fecha Solicitud |
| fechaSol | Fecha y Hora Sol. | mono 11 px; tooltip indica origen de la hora | Fecha Hora Envío / Fecha Reserva / hora confirmada manual |
| ing | Fecha Ing. | mono 11 px | `_fmtFechaIng` (fecha de ingreso a la ECA) |
| cub | Cubículo | mono 11 px; todos los cubículos del registro, orden natural | Cubículo, Cubículo2 |
| imp | Importador | alineado a la izquierda | Importador |
| esp | Especie | cursiva 11 px; HTML con el conteo de recibidas coloreado; tooltip = texto plano | `_especiesConsolidadas` (Especie, Variedades, Material) |
| stat | Status | `<span class="badge badge-…">`; clic abre `mostrarFichaResumen(r)`; si está anulada, texto `.anul-motivo-mini` con el motivo (rojo si falta) | `calcBadgePriority`, `badgeEstadoEntrada`, Status, Estado Res. |
| ultEvento | Últ. Evento | mono 11 px, color según tipo; tooltip tipo: valor | Fecha Hora Envío/Cancelación/Reserva (portal) y Fecha/Tipo Último Evento SAG |
Columnas extra: cualquier columna de Detalle por «Columnas» (valor crudo, 11 px, «—» gris si vacío; ordenables por texto).
Catálogo de Status (`calcBadgePriority`, js/04-estado-flujo.js:51; clase entre corchetes; solo existen 5 clases: `badge-ok` verde, `badge-warn` ámbar, `badge-err` rojo, `badge-gd` dorado, `badge-nv` azul/neutro): Sin resolución [nv] · Firmada/No Recibida [nv] · Por Vencer/No Recibida [warn] · Vencida/No Recibida [err] · Recibida/Sin injertar [gd] · En establecimiento [nv] · A muestrear [warn] · Muestreo vencido [err] · Análisis pendiente [err] · En análisis [gd] · Pend. Notificar Cobro Estadía [warn] · Pend. Pago SPS Estadía [warn] · Análisis Completo — Pend. Marcar Liberada [gd] · Liberada — Pend. SPS/CORE Análisis [warn] · Liberada — Pend. Recuento Final [warn] · Liberada — Pend. SPS Estadía / Notificar Cobro Estadía / Pago SPS Estadía [warn] · Liberada — Lista para Firma Res. Término [gd] · Enviado a Firma Res. Término [gd] · Firmada Res. Término — Pend. Retiro [warn] · Terminada/Entrega Parcial [warn] · Terminada/Sin Entregar [warn] · Terminada/Entregada [ok] · Entregada — Pend. Cierre [warn]. Además `badgeEstadoEntrada` (estados de ingreso/portal) y `_badgeResolucionSinMaterial`.

## 4. Fuera de las columnas
Contenedor `#panel-results`: con scroll propio, alto ajustado hasta el borde inferior (`_fitPanelResults`) y recordado en localStorage `panelResultsHeight` (redimensionable). Sin resultados: tabla vacía y `#pb-info` en 0. Encabezado `<th>`: asa ⠿ (arrastrar para reordenar), etiqueta, flecha ⇅/↑/↓, botón ▾ de filtro (menú `.panel-col-filter-menu`: lista de casillas + Aplicar/Limpiar; se marca `.active` si hay filtro) y tirador de ancho `.panel-col-resize`.

## 5. Comportamientos a conservar
Orden por clic en el encabezado (`_panelSort`); arrastrar columnas (orden en localStorage `eca_panel_col_order`); ocultar columnas (`eca_panel_hidden_cols`); anchos por columna (`_panelColWidths`); filtros por columna con valores únicos; encabezado fijo (`position:sticky;top:0`); clic en cualquier celda abre el expediente (`_rzAbrirRS(res, año, sol)`, js/83-estado-calidad.js:262) salvo el Status (ficha resumen) y la Sol. con PDF; casillas para acciones masivas; búsqueda con retardo; exportar lo filtrado completo, no solo la página.

## 6. Código de render
`js/10-core.js:1020-1056`
```js
function _panelRowsBuild(found, tbodyEl) {
  tbodyEl.innerHTML = '';
  const orderedCols = _orderedPanelCols();
  found.forEach(function(r){
    var res=r["Res."]||"";
    var yr=(fmtD(r["Fecha Res."]||"")).substring(0,4);
    var sol=r["Solicitud"]||"";
    var rows = _filasDelRegistro(r);
    var _beEntrada = badgeEstadoEntrada(r["Status"], res);
    var bp = _beEntrada ? {label:_beEntrada.label, cls:_beEntrada.cls, pendientes:[]} : (res ? (rows.length ? calcBadgePriority…
    var st = bp.label;
    var sc = bp.cls;
    var loadRow = function(){ if(typeof _rzAbrirRS === 'function') _rzAbrirRS(String(res).trim(), yr, String(res).trim() ? '' :…
    var ctx = {res, yr, sol, st, sc, loadRow, badgePriority: bp};

    var tr = document.createElement('tr');
    tr.style.cursor = 'default';
    tr.dataset.res = String(res).trim();
    tr.dataset.sol = String(sol).trim();

    var tdChk = document.createElement('td');
    tdChk.style.textAlign = 'center';
    var chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.className = 'panel-chk';
    chk.dataset.res = res;
    chk.dataset.sol = sol;
    chk.dataset.yr = yr;
    chk.addEventListener('click', function(e){
      e.stopPropagation();
      togglePanelChkVisual(chk);
    });
    tdChk.appendChild(chk);
    tr.appendChild(tdChk);

    orderedCols.forEach(function(col){
      tr.appendChild(_buildPanelCell(col.key, r, ctx));
```

`js/10-core.js:872-990`
```js
function _buildPanelCell(key, r, ctx) {
  const td = document.createElement('td');
  td.style.cursor = 'pointer';
  td.addEventListener('click', ctx.loadRow);
  switch(key) {
    case 'res':
      td.style.fontFamily = 'var(--mono)'; td.style.fontWeight = '700';
      td.textContent = ctx.res || 'sin res.';
      if(!ctx.res) td.style.color = 'var(--g400)';
      break;
    // (case 'anio' omitido por brevedad; ver archivo)
    case 'sol': {
      td.style.fontFamily = 'var(--mono)';
      td.style.fontWeight = '700';
      td.textContent = ctx.sol || '\u2014';
      const linkSol = r['Link Solicitud PDF'] || '';
      if (linkSol && ctx.sol) {
        td.style.color = 'var(--gd)';
        td.style.textDecoration = 'none';
        td.title = 'Ver solicitud PDF enviada por el importador (clic para abrir)';
        td.addEventListener('mouseenter', function(){ td.style.textDecoration = 'underline'; });
        td.addEventListener('mouseleave', function(){ td.style.textDecoration = 'none'; });
        td.addEventListener('click', function(e){
          e.stopImmediatePropagation();
          window.open(linkSol, '_blank');
        });
      }
      break;
    }
    // (case 'anioSol' omitido por brevedad; ver archivo)
    // (case 'fechaSol' omitido por brevedad; ver archivo)
    // (case 'ing' omitido por brevedad; ver archivo)
    case 'cub': {
      td.style.fontFamily = 'var(--mono)'; td.style.fontSize = '11px';
      const cubs = _cubiculosDeRegistro(r);
      td.textContent = cubs.length ? cubs.join(', ') : '\u2014';
      if(cubs.length>1) td.title = cubs.length+' cubículos: '+cubs.join(', ');
      break;
    }
    case 'imp':
      td.classList.add('pcol-left');
      td.textContent = (r["Importador"]||'').trim() || '\u2014';
      break;
    case 'esp': {
      td.classList.add('pcol-left');
      td.style.fontStyle = 'italic'; td.style.fontSize = '11px';
      const _espTxt = _especiesConsolidadas(r); // texto plano para el tooltip
      td.title = _espTxt;
      // innerHTML (no textContent) para colorear el conteo de recibidas; el
      // nombre de la especie va escapado dentro de _formatearEspeciesPorGenero_.
      td.innerHTML = _especiesConsolidadas(r, true) || '\u2014';
      break;
    }
    case 'stat': {
      const badge = document.createElement('span');
      badge.className = 'badge ' + ctx.sc;
      badge.textContent = ctx.st;
      badge.style.cursor = 'pointer';
      badge.title = 'Ver ficha resumen';
      badge.addEventListener('click', function(e){
        e.stopPropagation(); // no disparar la carga del registro completo
        mostrarFichaResumen(r);
      });
      td.appendChild(badge);
      if(_esAnulada(r)) {
        const mot = _motivoAnulacion(r);
        const mini = document.createElement('span');
        mini.className = 'anul-motivo-mini';
        mini.textContent = mot || 'Sin motivo';
        if(!mot) mini.style.color = 'var(--err)';
        badge.title = 'Motivo de anulación: ' + (mot || 'sin motivo registrado') + ' — clic: ficha resumen';
        mini.title = badge.title;
        td.appendChild(mini);
      }
      break;
    }
    case 'ultEvento': {
      const ev = _ultimoEvento(r);
      td.style.fontFamily = 'var(--mono)'; td.style.fontSize = '11px';
      td.style.whiteSpace = 'nowrap';
      td.textContent = ev.texto || '\u2014';
      if(ev.tipo) { td.title = ev.tipo + (ev.valor ? (': ' + ev.valor) : ''); }
      if(ev.color) td.style.color = ev.color;
      break;
    }
    default: {
      // Columnas extra agregadas por el usuario vía el botón "Columnas" —
      // muestran el valor crudo de la Sheet para esa clave.
      const raw = String(r[key]||'').trim();
      td.style.fontSize = '11px';
      td.textContent = raw || '\u2014';
      if(!raw) td.style.color = 'var(--g400)';
      break;
    }
  }
  return td;
}

// Últ. Evento (Búsqueda Rápida): devuelve el evento más reciente del registro,
// combinando dos orígenes — la traza del portal de importadores (Fecha Hora
```
