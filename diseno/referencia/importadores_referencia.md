# Importadores (stage-importadores): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:1614-1686; JS: js/51-importadores.js (directorio) y js/71-portal-admin.js (acceso al portal). Título «Importadores», subtítulo «Directorio de importadores, cuarentenas activas y acceso al portal». Letra «I».

## 1. Pestañas y cabecera
Pestañas `#imp-tabs` (`impTab(k)`, js/51:27): **Directorio** (`#imp-p-dir`, activa) y **Acceso al portal** (`#imp-tab-acc` → `#imp-p-acc`, `hidden`; solo con permiso). Cabecera: «Actualizar» `#imp-btn-act-acc` (`cargarImportadoresAcceso();habCargar()`; oculto fuera de la pestaña de acceso) · «Excel» `#imp-btn-excel` → `impdExcel()` · «Nuevo importador» `#imp-btn-nuevo` → `impdNuevo()`.

## 2. Directorio (`impdRender`, js/51:105; todo lo pinta el JS en `#imp-p-dir`)
- **KPIs** (`button.cond-kpi`, `.on` = filtro activo; `impdFiltrar(k)`, un segundo clic quita el filtro): *Importadores* («en la hoja Importadores [y en Detalle]») · *Con cuarentenas activas* («n cuarentenas en la ECA») · *Con solicitudes en trámite* («resolución sin ingreso de material») · *Ficha incompleta* («sin teléfono, dirección o representante», clase `impd-kpi-warn`).
- **Filtros `.impd-filtros`:** `#impd-q` (search, «Nombre, RUT, representante o comuna», espera 250 ms) · `#impd-cuar` (Todas / Con activas / Con solicitudes en trámite / Sin cuarentenas) · `#impd-reg` (Región) · `#impd-portal` (Todos / Con acceso / Acceso inactivo / Sin cuenta; solo si el rol ve el portal) · «Limpiar» `impdLimpiar()`. Línea `.impd-info`: «**n importadores** · ordenados por cuarentenas activas [· solo fichas incompletas]».
- **Tabla `.tbl.impd-tbl`** (una fila por importador, orden por cuarentenas activas):
| Columna | Contenido |
|---|---|
| Importador | `.impd-nom` nombre + `.impd-sub` correo + aviso «No está en la hoja Importadores» si solo existe en Detalle |
| RUT | mono; «Falta» (`.impd-falta`) si no hay |
| Representante | texto o «{nombre} según Detalle» |
| Teléfono | mono; «Falta» |
| Dirección | dirección + sub-línea «comuna · región» |
| Correo pago SPS | direcciones (y «CC: …») o «—» |
| Cuarentenas | chip `.impd-chip.act` «n activa(s)» o `.sin` «Sin activas» + `.impd-tra` «n en trámite» |
| Portal | punto de color + «Con acceso» / «Inactivo» / «Sin cuenta» (solo con permiso) |
| (chevron) | `button.impd-chev`, `aria-expanded`, abre/cierra el detalle |
Fila `.impd-r` (`.on` si está abierta; clic → `impdToggle(id)`); debajo `tr.impd-det` (colspan 8 o 9) con `_impdDetalleHtml` (js/51:185): bloques de contacto `.impd-ct` (título, nombre en negrita, teléfono y correo; «Sin registrar» si falta), tabla `.impd-sub-tbl` de cuarentenas activas y en trámite (Res. / Sol. · Especie · Cubículo · Ingreso · Levant. aprox. · Estado «Activa» / «En trámite»; el N° abre `capAbrir`), y botones «Ver todas en Búsqueda» (`impdVerBusqueda`) y «Habilitar envío» (`impdHabilitar`), más edición si el rol puede editar. Vacíos: «Conecte Google Sheets para ver el directorio.» · «Ningún importador coincide con los filtros.» · «Sin cuarentenas activas ni solicitudes en trámite. [n registros históricos]».
- **Alta y edición** (`impdNuevo` / `impdEditar(id)`, js/51:237-257; `_impdGuardar`, :260, escribe en la hoja `Importadores`): los campos del formulario no los leí en detalle (no verificado).
- **Datos:** hoja `Importadores` (columnas A:AZ; incluye «Correo Pago SPS»), filas de Detalle y, para el portal, `ImportadoresAcceso` vía Apps Script.

## 3. Acceso al portal (`#imp-p-acc`)
- **«Habilitación puntual de envío»** (`.cap-card`): texto «Con la recepción cerrada, permite a un importador enviar **una** solicitud (p. ej. renovación de una resolución vencida). Expira en los días indicados y se consume al enviar.» Campos (`.cap-filtros`): «RUT importador» `#hab-rut` (placeholder de ejemplo) · «Días» `#hab-dias` (1–60, valor 7) · «Motivo» `#hab-motivo` · «Habilitar» `habGuardar()`; lista `#hab-lista` (vacío «—»).
- **«Crear / Regenerar Acceso»:** «RUT Importador *» `#imp-rut` · «Correo (requerido si es nuevo)» `#imp-correo` (email) · «Creado por» `#imp-creadopor` · botón «+ Crear / Regenerar» → `crearAccesoImportador()`; resultado en `#imp-result`.
- **Listado de accesos** (se arma en js/71-portal-admin.js; columnas exactas: no verificado): estado «Activo» / «Inactivo» y botones «Deshabilitar» / «Habilitar» / «Eliminar» por RUT.

## 4. Comportamientos a conservar
KPIs que filtran la tabla; búsqueda con retardo; filas desplegables (una a la vez); fichas incompletas marcadas con «Falta»; exportar a Excel; el portal solo para roles con permiso.

## 5. Código fuente
`js/51-importadores.js:136-142`
```js
  const kpi = (k, l, n, s, cls)=>`<button type="button" class="cond-kpi${_impdFiltro===k?' on':''}${cls?' '+cls:''}" onclick="impdFiltrar(${jsq(k)})"><span class="l">${l…
  const opt = (v, l, cur)=>`<option value="${e(v)}"${cur===v?' selected':''}>${e(l)}</option>`;
  const conPortal = !!_impdAccesos;
  const edita = !(window._currentPerms && window._currentPerms.solo_consulta);
  const falta = '<span class="impd-falta">Falta</span>';
  let h = `<div class="cond-kpis">
    ${kpi('todos','Importadores', L.length, 'en la hoja Importadores' + (L.some(x=>!x.enHoja) ? ' y en Detalle' : ''))}
```

`js/51-importadores.js:155-156`
```js
  <div class="tbl-wrap impd-wrap"><table class="tbl impd-tbl"><thead><tr>
    <th>Importador</th><th>RUT</th><th>Representante</th><th>Teléfono</th><th>Dirección</th><th>Correo pago SPS</th><th>Cuarentenas</th>${conPortal?'<th>Portal</th>':''}…
```

`js/51-importadores.js:163-178`
```js
    const chip = x.activas.length
      ? `<span class="impd-chip act">${x.activas.length} activa${x.activas.length===1?'':'s'}</span>`
      : `<span class="impd-chip sin">Sin activas</span>`;
    const portal = !conPortal ? '' : `<td class="impd-portal ${x.portal}"><span class="dot"></span>${x.portal==='si'?'Con acceso':x.portal==='inactivo'?'Inactivo':'Sin c…
    h += `<tr class="impd-r${ab?' on':''}" onclick="impdToggle(${jsq(idq)})">
      <td><span class="impd-nom">${e(x.nom)}</span>${x.mail?`<span class="impd-sub">${e(x.mail)}</span>`:''}${x.enHoja?'':'<span class="impd-sub impd-falta">No está en l…
      <td class="mono nw">${x.rut?e(x.rut):falta}</td>
      <td>${x.rep?e(x.rep):(rep||falta)}</td>
      <td class="mono nw">${x.tel?e(x.tel):falta}</td>
      <td>${x.dir?`<span>${e(x.dir)}</span>`:falta}${(x.comuna||x.region)?`<span class="impd-sub">${e([x.comuna||x.ciudad, x.region].filter(Boolean).join(' · '))}</span>…
      <td class="mono" style="font-size:12px">${x.pagoSps?e(x.pagoSps.split(/\s*,\s*/).join(', ')):'<span class="impd-sub">—</span>'}${x.pagoSpsCc?`<span class="impd-sub…
      <td class="nw">${chip}${x.tramite.length?`<span class="impd-tra">${x.tramite.length} en trámite</span>`:''}</td>
      ${portal}
      <td style="text-align:center"><button type="button" class="impd-chev" aria-expanded="${ab}" aria-label="${ab?'Cerrar':'Ver'} ficha de ${e(x.nom)}" onclick="event.s…
    </tr>`;
    if(ab) h += `<tr class="impd-det"><td colspan="${conPortal?9:8}">${_impdDetalleHtml(x, edita)}</td></tr>`;
```
