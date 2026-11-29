# Alertas / Vigilancia activa (stage-alerts): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:393-431; se pinta con `buildAlerts()` (js/45-bitacora.js:1283) + `renderAlertsStage()` (js/52-seguimiento-herramientas.js:1020).

## 1. Estructura (de arriba abajo)
Cabecera: «Actualizar» `buildAlerts();renderAlertsStage()` · «Capacidad» `goStage('capacidad')` · «Descartadas» `abrirDescartadas()` (ver/restaurar alertas descartadas). Filtro `#al-year-filter` (number 2000-2099, etiqueta «Mostrar desde año:», `applyYearFilter()`).
| Bloque | Contenedor | Lo pinta |
|---|---|---|
| Actividades pendientes | `#cond-pendientes-container` | `renderCondPendientesLista(all)` (js/52:1074) |
| Disponibilidad (resumen de cubículos) | `#al-disponibilidad-container` | `renderCubDisponibilidad(cubMap)` (js/61-invernadero.js) |
| Mapa por invernadero y cubículo | `#al-cards-container` | `renderInvernaderoGrid()` (js/61:106) |
| Por ingresar | `#al-incoming-container` | `renderIncoming()` (js/52:1209) |
`renderAlertsStage` filtra con `filteredAlerts()` y separa `severity`: `vencido`, `proximo`, `pendiente`. Etiquetas de alerta (`a.tag`, mapa `ALERT_TAG_STAGE` js/52:~1295, etapa a la que lleva cada una): MUESTREO, COMPLEMENTARIO, CCAA, ENVÍO LAB, INFORME (4) · SPS ANÁLISIS, SPS SIN PAGO, CORE, SPS ESTADÍA, CORE ESTADÍA, CORE BLOQ (5) · VIGENCIA, RES. TÉRMINO (7) · RECEPCIÓN, INJERTACIÓN, BROTACIÓN (3) · LIBERACIÓN, ENTREGA, RECUENTO, CUARENTENA 12M (6) · FIRMA RES. INGRESO (2).

## 2. «Actividades pendientes» (`#cond-pendientes-container`)
- Resumen KPI: `.al-kpis` con tres botones `.al-kpi vencido|proximo|pendiente` («Vencidas», «Próximas», «Revisar», cada uno con su cifra; `_alSetSev(k)`; `.on` al filtrar).
- Chips por tipo `.chip-f` (`Todos` + una por etiqueta con su conteo, `_alSetTipo`).
- Acción en lote: «Solicitar cambio de condiciones» `#al-ccaa-btn` → `enviarCorreoCCAAAlertas()` (deshabilitado hasta marcar filas); `#al-sel-n` cuenta las marcadas.
- Tabla `.tbl` dentro de `.al-scroll`, ordenada por severidad y luego por días:
| Encabezado | Ancho | Contenido |
|---|---|---|
| (casilla maestra) | 36 px | `_condPendMarcarTodas`; por fila `.al-ccaa-chk.cond-pend-chk`, solo en alertas CCAA con solicitud y condición requerida |
| Tipo | auto | `a.tag`, mono 12 px gris |
| Actividad | auto | CCAA: «Cambio vencido a / Próximo cambio a Condiciones de {Virus/Hongo/Bacteria/Normal} ({análisis})»; otras: acción + «— análisis · especie»; SPS sin pago: «SPS N° … sin pago — N días desde el aviso» + sub-línea con recordatorios |
| Expediente | auto | enlace `.lnk-reg` → `_alAbrir(i)` + `.al-sub` con el importador |
| Plazo | auto | `<span class="sev-txt vencido|proximo|pendiente">` «Vencida / Próxima / Revisar» + `.al-sub` «hace N día(s)» / «en N día(s)» / «faltan N mes(es)» |
| (acciones) | 150 px | SPS: «Notificar» `_spsAlRecordar(i)`; ícono reloj «Posponer 7 días» `_alDescartar(i,7)`; ícono x «Descartar» `_alDescartar(i,0)` |
Estados vacíos: `.al-vacio` «Sin alertas activas.» / «Sin alertas para este filtro.»

## 3. Disponibilidad y mapa de cubículos
- Invernaderos activos: por defecto 2, 3, 6 y 7 (localStorage `eca_inv_activos_v2`), 10 cubículos cada uno (`N.1`…`N.10`; 40 en total).
- Resumen (`#al-disponibilidad-container`): caja blanca con «N ocupados · M disponibles · de T totales (P% ocupado)», barra de 6 px (relleno `#0A1628`) y chips mono 12 px de todos los cubículos con tooltip. Un cubículo cuenta como ocupado si algún ocupante NO está entregado (o tiene complementario pendiente).
- Mapa (`#al-cards-container`): por invernadero `.inv-section#inv-section-N` > `.inv-title` (clic `toggleInv(N)`; «Invernadero N», «X cubículos ocupados», flecha `.inv-toggle`) > `.inv-rows#inv-rows-N` > `.inv-row` > `.cub-card`. Estados: `.cub-card.available` (`.cub-num` + «Disponible»); `.cub-card.occupied` con variantes `delivered` («✓ Entregada», `.cub-delivered-badge`), `terminada` («● Terminada»), `liberada` («◆ Liberada»), o `occupied <clase de severidad>` (+ `critical-blink` si hay alerta vencida de más de 30 días). Dentro: `.cub-reg`, `.cub-imp`, `.cub-esp` / `.cub-esp-var`, `.cub-meta`, separador `.cub-sep`, `.cub-delivered-info`/`.cub-delivered-res`. Si un cubículo tiene varios registros, se separan con `.cub-sep`.

## 4. «Por ingresar — próximas 2 semanas» (`#al-incoming-container`)
Registros con `Fecha Ing. Asignada` entre hoy y +14 días, una tarjeta por registro (sin duplicar): `.al-incoming` > `.al-incoming-header` (`.al-incoming-title`, `.al-inc-badge` «N solicitud(es)») > `.al-incoming-grid` > `.al-inc-card` (clic → `goStageFromAlert(clave)`): `.al-inc-top` (`.al-inc-reg`, `.al-inc-date` «Ing. 12 nov»), `.al-inc-imp`, `.al-inc-esp`, `.al-inc-footer` con `.al-inc-pill` «Cub. X» (o `.al-inc-pill-g` «Sin cubículo») y una `.al-inc-pill-g` por tipo de análisis. Si no hay registros el contenedor queda vacío.

## 5. Comportamientos a conservar
Filtros KPI + chips combinables (`_alSev`, `_alTipo`); casillas CCAA con botón en lote habilitado solo si hay marcadas; posponer 7 días / descartar (se restauran en «Descartadas»); mapa con secciones colapsables; tarjetas clicables que abren el expediente; filtro por año.

## 6. Código fuente
`js/52-seguimiento-herramientas.js:1020-1040`
```js
function renderAlertsStage() {
  const fa   = filteredAlerts();
  const venc = fa.filter(a => a.severity === 'vencido');
  const prox = fa.filter(a => a.severity === 'proximo');
  const pend = fa.filter(a => a.severity === 'pendiente');
  const all  = [...venc, ...prox, ...pend];

  renderCondPendientesLista(all);

  const cc = document.getElementById('al-cards-container');
  if (!cc) return;

  // Grilla por cubículo (una sola vez; antes se dibujaba dos veces)
  renderInvernaderoGrid();
  if (!all.length) {
    renderIncoming();
    return;
  }

  renderIncoming();
}
```

`js/52-seguimiento-herramientas.js:1076-1124`
```js
  if (!all || !all.length) { el.innerHTML = '<div class="al-vacio">Sin alertas activas.</div>'; return; }
  const tipos = {}; all.forEach(a => { tipos[a.tag] = (tipos[a.tag]||0) + 1; });
  if (_alTipo && !tipos[_alTipo]) _alTipo = '';
  const sevN = { vencido:0, proximo:0, pendiente:0 }; all.forEach(a => { if (sevN[a.severity]!=null) sevN[a.severity]++; });
  const items = all.filter(a => (!_alTipo || a.tag === _alTipo) && (!_alSev || a.severity === _alSev)).sort((a, b) => {
    const rank = s => s === 'vencido' ? 0 : s === 'proximo' ? 1 : 2;
    if (rank(a.severity) !== rank(b.severity)) return rank(a.severity) - rank(b.severity);
    const da = a.days === null ? 999 : a.days, db = b.days === null ? 999 : b.days;
    return da - db;
  });
  const sevLabel = { vencido: 'Vencida', proximo: 'Próxima', pendiente: 'Revisar' };
  const IC = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  window._alListaCache = items;
  const rows = items.map((a, i) => {
    const daysTxt = a.monthsLeft != null ? `faltan ${a.monthsLeft} mes(es)`
      : a.days === null ? '' : a.days <= 0 ? `hace ${Math.abs(a.days)} día(s)` : `en ${a.days} día(s)`;
    const condReqAlerta = a.tag === 'CCAA' ? (_condCondicionRequerida(a.analysis) || '') : '';
    const chk = (a.tag === 'CCAA' && a.solicitud && condReqAlerta)
      ? `<input type="checkbox" class="al-ccaa-chk cond-pend-chk" aria-label="Incluir en correo de cambio de condiciones" data-sol="${String(a.solici…
      : '';
    return `<tr>
      <td style="text-align:center">${chk}</td>
      <td style="white-space:nowrap;font-family:var(--mono);font-size:12px;color:var(--g600)">${a.tag}</td>
      <td>${a.spsItem ? _spsAccionHtml(a) : _condPendActionText(a)}</td>
      <td><a href="#" class="lnk-reg" onclick="event.preventDefault();_alAbrir(${i})">${a.reg || ''}</a><div class="al-sub">${a.imp||''}</div></td>
      <td style="white-space:nowrap"><span class="sev-txt ${a.severity}">${sevLabel[a.severity]||a.severity}</span><div class="al-sub">${daysTxt}</di…
      <td style="white-space:nowrap;text-align:right">
        ${a.spsItem ? `<button class="btn btn-nv btn-sm" title="Redactar recordatorio de pago (Outlook)" onclick="_spsAlRecordar(${i})">${IC('mail')}…
        <button class="btn-ic" title="Posponer 7 días" aria-label="Posponer 7 días" onclick="_alDescartar(${i},7)">${IC('clock')}</button>
        <button class="btn-ic" title="Descartar" aria-label="Descartar" onclick="_alDescartar(${i},0)">${IC('x')}</button>
      </td>
    </tr>`;
  }).join('');
  const chipTipo = Object.keys(tipos).sort().map(t => `<button type="button" class="chip-f${_alTipo===t?' on':''}" onclick="_alSetTipo(${jsq(t)})">${…
  const kpi = (k, lbl) => `<button type="button" class="al-kpi ${k}${_alSev===k?' on':''}" onclick="_alSetSev(${jsq(k)})"><span>${lbl}</span><b>${sev…
  el.innerHTML = `
    <div class="al-kpis">${kpi('vencido','Vencidas')}${kpi('proximo','Próximas')}${kpi('pendiente','Revisar')}</div>
    <div class="al-lista">
      <div class="al-lista-h">
        <div class="al-chips"><button type="button" class="chip-f${!_alTipo?' on':''}" onclick="_alSetTipo('')">Todos <span>${all.length}</span></but…
        <div class="al-acc">
          <span id="al-sel-n" class="al-sub"></span>
          <button class="btn btn-nv btn-sm" id="al-ccaa-btn" onclick="enviarCorreoCCAAAlertas()" disabled>${IC('mail')}Solicitar cambio de condicione…
        </div>
      </div>
      <div class="al-scroll">
        <table class="tbl">
          <thead><tr>
            <th style="width:36px;text-align:center"><input type="checkbox" aria-label="Marcar todas las CCAA" onchange="_condPendMarcarTodas(this.ch…
```

`js/52-seguimiento-herramientas.js:1247-1262`
```js
  if (!incoming.length) { ic.innerHTML = ''; return; }

  const cards = incoming.map(r => `
    <div class="al-inc-card" onclick="goStageFromAlert(${jsq(r.key)})">
      <div class="al-inc-top">
        <span class="al-inc-reg">${r.reg}</span>
        <span class="al-inc-date">Ing. ${r.date}</span>
      </div>
      <div class="al-inc-imp">${r.imp || '—'}</div>
      <div class="al-inc-esp">${r.esp || '—'}</div>
      <div class="al-inc-footer">
        ${r.cub ? `<span class="al-inc-pill">Cub. ${r.cub}</span>` : '<span class="al-inc-pill-g">Sin cubículo</span>'}
        ${r.anTypes.map(t => `<span class="al-inc-pill-g">${t}</span>`).join('')}
      </div>
    </div>`).join('');

```
