# Seguimiento General (stage-seggeneral): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:368-392; JS en js/81-seguimiento-general.js. Título «Seguimiento General», subtítulo «Misma vista que ven los importadores en el portal, para todos los importadores». Letra de etapa «G».

## 1. Estructura y filtros
Cabecera: «Actualizar» → `sggCargar(true)`. Contenedor `.sgg-root` > `.sgg-filtros`: `#sgg-q` (search, «Res., Sol., importador o especie», `oninput=_sggBuscarDiferido()`) · `#sgg-desde` y `#sgg-hasta` (selects de año, `sggRender()`) · `#sgg-imp` (select «Todos los importadores», ancho 260–360 px). Todo el contenido se pinta en `#sggContenido`; al cargar muestra `.sgg-vacio` «Cargando seguimiento…». Botón flotante `#sggArriba` («Volver arriba»).

## 2. Resumen superior (`sggRender`, js/81:691)
`.sgg-kpis` con 4 `.sgg-kpi` (rótulo `.sgg-l`, valor `.sgg-v` serif 26 px): **En curso** · **SPS por pagar** (ámbar #B45309 si > 0) · **Listas para retiro** (verde #1E7A4C si > 0) · **Actualizado** (fecha y hora + enlace «Actualizar»).

## 3. Lista `table.sgg-list` (una fila por expediente: Resolución o Solicitud sin resolución)
| Encabezado | Contenido |
|---|---|
| Solicitud / Resolución | con Res.: **Res. N** + fecha, y debajo «Sol. N · fecha» (`.sgg-fecha`); sin Res.: **Sol. N** + fecha |
| Importador | texto |
| Material | texto (`_sggMaterialTexto`) |
| Etapa actual | `<span class="sgg-b {tono}">` con la etiqueta |
| Pago SPS | `_sggPagoBadge`: «—» gris, **Pendiente pago** (`alerta`), **Pagado** (`ok`), **Pago parcial** (`curso`), **Sin emitir** (`gris`) + chevron ▾/▴ |
La fila `tr.fila` es enfocable (`tabindex=0`, `aria-expanded`, clic o Enter → `sggSel(i)`); la abierta lleva `.sel`, la encontrada por el buscador `.hit`. Debajo de la abierta: `tr.sgg-det` (colspan 5) con el detalle. Pie: «N expediente(s) · búsqueda en todos los años…». Vacío: «Sin resultados para la búsqueda.» / «No hay cuarentenas en el rango de años…».
**Tonos de insignia (`.sgg-b`):** `ok` verde (#E6F4EC / #1E7A4C), `alerta` naranja (#FFF3E0 / #B45309), `curso` azul (#E8F1FA / #005691), `gris`. **Etapas** (`x.pasos`): Solicitud · Resolución · Ingreso ECA · Establecimiento · Análisis · Pago SPS · Liberación. Etiquetas por estado (`js/81:351-374`): Recibida en ECA · En establecimiento · En análisis · Pendiente pago SPS · Análisis completo – SPS por emitir · En proceso de liberación · Lista para retiro · Entrega parcial · Entregada · y cierres: A destruir, Destruida, No prosperó, Perdida, Anulada, Rechazada, Cancelada, «Resolución vencida – no ingresó», «No recibida – destruida en punto de ingreso».

## 4. Detalle del expediente (`sggDetalleHtml`, js/81:776) dentro de `.sgg-card`
- `h2`: «Resolución N° X del fecha» (o «Solicitud N° …») y, a la derecha, la solicitud asociada; debajo el material y el botón «Ver resumen del expediente» (`_rzAbrirRS`).
- **Barra de avance** `.sgg-steps` (un segmento por etapa: `h` hecho, `c` actual, sin clase pendiente; todo gris si el tono es `gris`) y rótulos `.sgg-steps-l`.
- Dos columnas `.sgg-cols`: **Hitos** (`.sgg-sub` «Hitos»): cada `.sgg-hito` con ícono `.sgg-ic` (`h` ✓ hecho, `c` ● en curso — solo el primer pendiente —, `p` · pendiente), título, detalle `.sgg-d`, insignias por análisis («Tipo: Estado», tono ok/curso/gris) y tiempo `.sgg-t` (fecha, «en curso» o «pendiente»). **Pagos SPS** (`.sgg-sub`): por concepto `.sgg-sps` con título, insignia (Pagado `ok` · Pendiente de pago `alerta` · Sin emitir / No aplica `gris`) y sub-línea `.sgg-n` («SPS n° · notificado fecha · Emitido», «Fecha estimada de emisión … · Por emitir/Pendiente», «No se excedió el plazo…»). Notas `.sgg-nota`: análisis provisorios y «La liberación del material requiere todos los SPS pagados.»

## 5. Comportamientos a conservar
Filtros con búsqueda diferida; una sola fila abierta a la vez; el buscador de la barra superior localiza, resalta (`.hit`) y baja hasta la fila (`sggBuscar`); fila navegable con teclado; botón «Volver arriba» que se corre cuando hay panel lateral; mismos colores y etiquetas que ve el importador en el portal.

## 6. Código fuente
`js/81-seguimiento-general.js:659-668`
```js
function _sggPagoBadge(x){
  const hayEmitidos = x.sps.some(function(s){ return s.estado === 'pagado' || s.estado === 'pendiente'; });
  if(!hayEmitidos && (x.tono === 'gris' || x.tono === 'ok')) return '<span style="color:#999">—</span>';
  const emit = x.sps.filter(function(s){ return s.estado !== 'no_aplica' && !(s.concepto === 'Estadía' && s.estado === 'sin_emitir'); });
  if(x.spsPendientes) return '<span class="sgg-b alerta">Pendiente pago</span>';
  if(emit.length && emit.every(function(s){ return s.estado === 'pagado'; })) return '<span class="sgg-b ok">Pagado</span>';
  if(emit.some(function(s){ return s.estado === 'pagado'; })) return '<span class="sgg-b curso">Pago parcial</span>';
  return '<span class="sgg-b gris">Sin emitir</span>';
}

```

`js/81-seguimiento-general.js:703-736`
```js
  let h = '<div class="sgg-kpis">' +
    '<div class="sgg-kpi"><div class="sgg-l">En curso</div><div class="sgg-v">' + enCurso + '</div></div>' +
    '<div class="sgg-kpi"><div class="sgg-l">SPS por pagar</div><div class="sgg-v" style="color:' + (porPagar ? '#B45309' : 'inherit') + '">' + porPa…
    '<div class="sgg-kpi"><div class="sgg-l">Listas para retiro</div><div class="sgg-v" style="color:' + (retiro ? '#1E7A4C' : 'inherit') + '">' + re…
    '<div class="sgg-kpi"><div class="sgg-l">Actualizado</div><div style="font-size:14px;font-weight:500;padding-top:6px">' + act +
      '<a class="sgg-link" onclick="sggCargar(true)">Actualizar</a></div></div></div>';

  if(!ex.length){
    box.innerHTML = h + '<div class="sgg-card"><div class="sgg-vacio">' + ((document.getElementById('sgg-q')||{}).value ? 'Sin resultados para la bús…
    sggActualizarFlecha();
    return;
  }

  h += '<div class="sgg-card" style="padding:0;overflow-x:auto"><table class="sgg-list"><thead><tr>' +
    '<th>Solicitud / Resolución</th><th>Importador</th><th>Material</th><th>Etapa actual</th><th>Pago SPS</th></tr></thead><tbody>';
  ex.forEach(function(x, i){
    const abierta = i === _sggSel;
    h += '<tr class="fila' + (abierta ? ' sel' : '') + (_sggKey(x) === _sggHit ? ' hit' : '') + '" id="sggFila' + i + '" tabindex="0" aria-expanded="…
      '<td>' + (x.resolucion
          ? '<strong>Res. ' + _sggE(x.resolucion) + '</strong> <span class="sgg-fecha">' + _sggE(x.fechaResolucion) + '</span>' +
            '<div class="sgg-fecha">Sol. ' + _sggE(x.solicitud) + (x.fechaSolicitud ? ' · ' + _sggE(x.fechaSolicitud) : '') + '</div>'
          : '<strong>Sol. ' + _sggE(x.solicitud) + '</strong> <span class="sgg-fecha">' + _sggE(x.fechaSolicitud) + '</span>') + '</td>' +
      '<td>' + _sggE(x.importador) + '</td>' +
      '<td>' + _sggE(x.material) + '</td>' +
      '<td><span class="sgg-b ' + x.tono + '">' + _sggE(x.etiqueta) + '</span></td>' +
      '<td>' + _sggPagoBadge(x) + '<span class="sgg-chev" aria-hidden="true">' + (abierta ? '▴' : '▾') + '</span></td></tr>';
    if(abierta) h += '<tr class="sgg-det"><td colspan="5">' + sggDetalleHtml(x) + '</td></tr>';
  });
  h += '</tbody></table></div>';
  h += '<div style="font-size:12px;color:#64748B;margin-top:-8px">' + ex.length + ' expediente' + (ex.length === 1 ? '' : 's') + ((document.getElemen…
  box.innerHTML = h;
  sggActualizarFlecha();
}

```
