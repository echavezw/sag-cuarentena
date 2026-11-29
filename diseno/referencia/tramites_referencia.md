# Trámites de Importadores (stage-tramites): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:1797-1824; JS en js/50-tramites.js. Título «Trámites de Importadores», subtítulo «Correcciones, modificaciones y extensiones de plazo enviadas». Los trámites vienen del Apps Script del portal (`listarTramites`), no de la hoja Detalle.

## 1. Estructura
Cabecera: «Actualizar» → `tramCargar()`. Filtros: `#tram-f-est` select (**Por resolver (pendientes y por Res. modificatoria)** = `abiertos`, «Solo pendientes», «Pendiente Res. modificatoria», «Todos») · `#tram-f-tipo` (Todos, Corrección, Modificación, Extensión de plazo) · `#tram-f-q` texto «Sol., Res., importador…» (busca en ID, Solicitud, Res., Importador, Rut) · todos llaman `tramRender()`.
Aviso superior `#tram-aplicando` (`_tramPintarAplicando`): `.cap-verdict` ámbar «Trámite … aplicado al formulario de …: falta Guardar el registro…» con «Volver a aplicar» y «Descartar aviso».
Dos columnas (`.cap-grid2`, 1,1fr / 1fr): izquierda tarjeta «Trámites» con `#tram-sub` y `#tram-tabla`; derecha `#tram-detalle` (`.cap-card`).

## 2. Tabla `#tram-tabla` (`.cap-tbl`, `tramRender`, js/50:47). Orden: ID descendente
`#tram-sub`: «N trámite(s) · **P** pendiente(s) · M por Res. modificatoria».
| Encabezado | Contenido | Campo de la hoja de trámites |
|---|---|---|
| ID / Fecha | `.m` ID + fecha y hora (12 px gris) | ID, Fecha Hora |
| Tipo | texto | Tipo |
| Sol. / Res. | «Res. N» (y debajo «Sol. N») o solo «Sol. N» | Res., Solicitud |
| Importador | texto | Importador |
| Estado | `.cap-bdg` por `_trBadge`: rechazado → `cap-b-e` · aplicado o aprobado → `cap-b-ok` · «Pendiente Res. Modificatoria» → `cap-b-i` · pendiente (otro) → `cap-b-w` | Estado |
Fila `tr.lnk` (clic → `tramVer(id)`); la seleccionada con fondo `--gds`. Vacíos: «Cargando trámites…» · «No hay trámites con este filtro.» · mensaje de error del servidor · «Error de conexión con el servidor.»

## 3. Panel de detalle (`tramVer`, js/50:93)
- Encabezado: `h3` «{Tipo} · {Res. o Sol.}» + insignia de estado; sub-línea «ID · fecha · importador (RUT) · correo».
- Caja gris «Motivo del importador» (fondo `--g50`, borde `--g100`, radio 6).
- **Tabla de comparación** `.cap-tbl` («Registrado» | «Solicitado») según el tipo (`_tramDiff`): *Extensión de plazo* → Plazo de vigencia y Fecha de ingreso; *Corrección/Modificación* → País de origen, Proveedor, Ciudad proveedor, Fecha de ingreso (la celda cambiada con fondo `--warn-bg` y negrita) + bloque «Material (a → b plantas)» con líneas `− quitado` (rojo `--err`), `+ agregado` (verde `--ok`, negrita) y `= igual` (gris).
- Líneas condicionales: «Respuesta SAG: … (fecha)» y «Res. modificatoria: N° … del …».
- Botones según estado: *pendiente* → «✓ Aprobar y aplicar» `tramAprobar(id)` (`btn-nv`) y «✕ Rechazar» `tramRechazar(id)` (borde y texto `--err`); *Pendiente Res. Modificatoria* → «Registrar Res. modificatoria» `tramRegistrarResMod(id)`; siempre «Anexo PDF» `tramAnexo(id)` y «Abrir registro» `tramAbrirRegistro(id)`. Nota `.cap-note` explicando qué ocurre al aprobar (con o sin resolución).
- Modales propios `_trModal(titulo, html, onOk, lbl)` sobre `#tr-ov`.

## 4. Comportamientos a conservar
Filtros en vivo; selección que resalta la fila y abre el detalle; resaltado de campos cambiados; aviso persistente cuando el trámite quedó aplicado al formulario sin guardar; contador de pendientes disponible para otras vistas (`tramContarPendientes`, `window._tramPend`).

## 5. Código fuente
`js/50-tramites.js:13-17`
```js
function _trBadge(e){
  const n = String(e||'').toLowerCase();
  const c = /rechaz/.test(n) ? 'cap-b-e' : /aplicad/.test(n) ? 'cap-b-ok' : /modificatoria/.test(n) ? 'cap-b-i' : /aprob/.test(n) ? 'cap-b-…
  return `<span class="cap-bdg ${c}">${_trE(e||'—')}</span>`;
}
```

`js/50-tramites.js:47-71`
```js
function tramRender(){
  const est = document.getElementById('tram-f-est').value, tipo = document.getElementById('tram-f-tipo').value;
  const q = (document.getElementById('tram-f-q').value||'').toLowerCase().trim();
  const lista = _tramData.filter(t=>{
    const e = t['Estado']||'';
    if(est==='abiertos' && !/^pendiente/i.test(e)) return false;
    if(est && est!=='abiertos' && e!==est) return false;
    if(tipo && t['Tipo']!==tipo) return false;
    if(q && ![t['ID'],t['Solicitud'],t['Res.'],t['Importador'],t['Rut']].join(' ').toLowerCase().includes(q)) return false;
    return true;
  });
  const pend = _tramData.filter(t=>/^pendiente$/i.test(t['Estado']||'')).length;
  const mod = _tramData.filter(t=>t['Estado']==='Pendiente Res. Modificatoria').length;
  document.getElementById('tram-sub').innerHTML = `${lista.length} trámite(s) · <b>${pend}</b> pendiente(s) · ${mod} por Res. modificatoria`;
  document.getElementById('tram-tabla').innerHTML = '<tr><th>ID / Fecha</th><th>Tipo</th><th>Sol. / Res.</th><th>Importador</th><th>Estado</th></tr>'…
    (lista.map(t=>`<tr class="lnk" onclick="tramVer(${jsq((t['ID']))})" style="${_tramSel===t['ID']?'background:var(--gds)':''}">
      <td class="m">${_trE(t['ID'])}<div style="font-size:12px;color:var(--g400)">${_trE(t['Fecha Hora'])}</div></td>
      <td>${_trE(t['Tipo'])}</td>
      <td class="m">${t['Res.']?'Res. '+_trE(t['Res.']):'Sol. '+_trE(t['Solicitud'])}${t['Res.']?`<div style="font-size:12px;color:var(--g400)">Sol. …
      <td>${_trE(t['Importador'])}</td><td>${_trBadge(t['Estado'])}</td></tr>`).join('') ||
     '<tr><td colspan="5" class="cap-note">No hay trámites con este filtro.</td></tr>');
  _tramPintarAplicando();
}

// Comparación anterior → nuevo
```

`js/50-tramites.js:93-121`
```js
function tramVer(id){
  _tramSel = id; tramRender();
  const t = _tramData.find(x=>x['ID']===id); if(!t) return;
  const est = t['Estado']||'';
  const ref = t['Res.'] ? 'Res. '+t['Res.'] : 'Sol. '+t['Solicitud'];
  let acciones = '';
  if(/^pendiente$/i.test(est)){
    acciones = `<button class="btn btn-nv btn-sm" onclick="tramAprobar(${jsq((id))})">✓ Aprobar y aplicar</button>
      <button class="btn btn-gh btn-sm" style="border-color:var(--err);color:var(--err)" onclick="tramRechazar(${jsq((id))})">✕ Rechazar</b…
  } else if(est==='Pendiente Res. Modificatoria'){
    acciones = `<button class="btn btn-nv btn-sm" onclick="tramRegistrarResMod(${jsq((id))})">Registrar Res. modificatoria</button>`;
  }
  acciones += ` <button class="btn btn-gh btn-sm" onclick="tramAnexo(${jsq((id))})"><svg class="ic" aria-hidden="true"><use href="#i-file"/…
    <button class="btn btn-gh btn-sm" onclick="tramAbrirRegistro(${jsq((id))})">Abrir registro</button>`;
  document.getElementById('tram-detalle').innerHTML = `
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline">
      <h3>${_trE(t['Tipo'])} · ${_trE(ref)}</h3>${_trBadge(est)}</div>
    <div class="cap-sub">${_trE(t['ID'])} · ${_trE(t['Fecha Hora'])} · ${_trE(t['Importador'])} (${_trE(t['Rut'])})${t['Correo']?' · '+_trE…
    <div style="font-size:12.5px;margin-bottom:10px;background:var(--g50);border:1px solid var(--g100);border-radius:6px;padding:8px 10px">…
    ${_tramDiff(t)}
    ${t['Respuesta SAG']?`<div style="font-size:12.5px;margin-top:10px"><b>Respuesta SAG:</b> ${_trE(t['Respuesta SAG'])} <span style="colo…
    ${t['Res. Modificatoria']?`<div style="font-size:12.5px;margin-top:4px"><b>Res. modificatoria:</b> N° ${_trE(t['Res. Modificatoria'])} …
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">${acciones}</div>
    ${/^pendiente$/i.test(est)?`<div class="cap-note" style="margin-top:8px">${t['Res.']
      ? 'Con resolución: al aprobar se notifica al importador y el trámite queda "Pendiente Res. Modificatoria" (o se aplica de inmediato s…
      : 'Al aprobar se notifica al importador y se abre el registro con los cambios aplicados (Etapa I). Revise y presione <b>Guardar</b>.'…
    ${est==='Pendiente Res. Modificatoria'?'<div class="cap-note" style="margin-top:8px">Use el <b>anexo PDF</b> para preparar la resolució…
}

```
