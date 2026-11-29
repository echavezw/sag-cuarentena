# Propuestas de voz (stage-voz): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:525-539; JS en js/45-bitacora.js (`cargarPropuestasVoz`, `renderPropuestasVoz`, `resolverPropuestaVoz`, `actualizarDotVoz`). La página del teléfono que dicta (`bitacora_voz.html`) no se documenta aquí. Título «Propuestas de Voz», subtítulo `#voz-subt` «Cambios dictados desde el teléfono, pendientes de aprobación». Letra de etapa «V».

## 1. Estructura
Cabecera: «Actualizar» → `cargarPropuestasVoz(true)`. Una sola zona de contenido: `#voz-lista`. No hay pestañas ni filtros. En el menú, el punto `#dot-voz` (`.sb-dot`): clase `warn` si hay propuestas pendientes, `empty` si no (`actualizarDotVoz`).

## 2. Datos
Hoja `PropuestasVoz` (`SHEET_PROPUESTAS_VOZ`), leída con la API key (`fetchRawSheet`). Solo se listan las filas con `Estado = Pendiente`. Columnas usadas, en orden de aparición: `Estado`, `Res.`, `Solicitud`, `Importador`, `Hoja`, `Campo`, `Variedad`, `Valor Propuesto`, `Texto Original`; se añade `_fila` (número de fila en la hoja, necesario para resolver). Las demás columnas de la hoja: no verificado.

## 3. Cómo se pinta (`renderPropuestasVoz`, js/45:999)
- **Agrupación por expediente**, en el orden de aparición. Encabezado de grupo: texto gris, 12 px, mayúsculas, espaciado de letras, «Res. N» (o «Sol. N» si no hay resolución) + « — » + importador.
- **Tarjeta de propuesta** (`.bit-entry`): punto `.bit-dot` con fondo `var(--gd)`; título = campo (13 px, 600), y si la hoja es `Material`: « · Variedad X» o « · Todas las variedades»; línea «Valor propuesto: **valor**» (14 px, `--g600`); cita en cursiva «"texto original"» (12 px, `--g400`); botones **«Aprobar»** (`btn btn-gd btn-sm`) y **«Rechazar»** (`btn btn-gh btn-sm`) → `resolverPropuestaVoz(fila, 'Aprobado' | 'Rechazado')`.
- **Vacío:** «Sin propuestas pendientes.» (centrado, gris, 20 px de relleno).
- **Al aprobar** (`resolverPropuestaVoz`, js/45:1063): aplica el cambio a la hoja correspondiente (Detalle o Material, ubicando las filas con `_filasDetallePorFolio`) y marca la propuesta como resuelta; qué columnas escribe exactamente y el modal de confirmación: no verificado. No hay edición previa del valor en la tarjeta.

## 4. Comportamientos a conservar
Pendientes por expediente agrupadas; aprobar y rechazar por tarjeta con un clic; el punto del menú avisa cuando hay trabajo; el texto original dictado se muestra como cita para que quien aprueba lo compare con el valor interpretado.

## 5. Avisos laterales (sin corregir)
`renderPropuestasVoz` inserta `Campo`, `Importador`, `Variedad` y la clave del expediente **sin escapar HTML**, y `Valor Propuesto` y `Texto Original` solo reemplazan `<`. Son datos que llegan desde el teléfono a la hoja, así que son un vector de inyección HTML contra quien aprueba. Pendiente de una próxima revisión de seguridad.

## 6. Código fuente
`js/45-bitacora.js:999-1031`
```js
function renderPropuestasVoz() {
  const el = $('voz-lista');
  if (!el) return;
  if (!_propuestasVozRows.length) {
    el.innerHTML = '<div style="padding:20px;text-align:center;color:var(--g400)">Sin propuestas pendientes.</div>';
    return;
  }
  const porRegistro = {};
  _propuestasVozRows.forEach(r=>{
    const key = r['Res.'] ? ('Res. '+r['Res.']) : ('Sol. '+r['Solicitud']);
    (porRegistro[key]=porRegistro[key]||[]).push(r);
  });
  let html = '';
  Object.keys(porRegistro).forEach(key=>{
    const grupo = porRegistro[key];
    html += `<div style="font-size:12px;color:var(--g400);letter-spacing:.06em;text-transform:uppercase;margin:14px 0 8px">${key} — ${grupo[0]['Impor…
    grupo.forEach(r=>{
      const variedadTxt = r['Variedad'] ? ` · Variedad ${r['Variedad']}` : ' · Todas las variedades';
      html += `<div class="bit-entry">
        <div class="bit-dot" style="background:var(--gd)"></div>
        <div style="flex:1">
          <div style="display:flex;justify-content:space-between"><span style="font-size:13px;font-weight:600">${r['Campo']}${r['Hoja']==='Material'?…
          <div style="font-size:14px;color:var(--g600);margin-top:3px">Valor propuesto: <b>${(r['Valor Propuesto']||'').replace(/</g,'&lt;')}</b></di…
          <div style="font-size:12px;color:var(--g400);margin-top:4px;font-style:italic">"${(r['Texto Original']||'').replace(/</g,'&lt;')}"</div>
          <div style="margin-top:8px;display:flex;gap:8px">
            <button class="btn btn-gd btn-sm" onclick="resolverPropuestaVoz(${r._fila},'Aprobado')">Aprobar</button>
            <button class="btn btn-gh btn-sm" onclick="resolverPropuestaVoz(${r._fila},'Rechazado')">Rechazar</button>
          </div>
        </div></div>`;
    });
  });
  el.innerHTML = html;
}
```
