# Etapa II — Resolución de Internación (stage-2): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:817-928. Título «Resolución de Internación», subtítulo «Datos de la resolución, vigencia y estado».

## 1. Pestañas y contenedores (`showTab(2,idx)`, js/10-core.js:1267)
| Pestaña | Botón | Panel |
|---|---|---|
| Resolución (activa) | `showTab(2,0)` | `#t2-0`: formulario de la resolución |
| Especies (traslado) | `showTab(2,1)` | `#t2-1`: tabla `#res-esp-tbl` (`#res-esp-body`) |
Cabecera: «Subir doc» → `subirDoc(2)` · «Pegar JSON» → `mostrarPegarJSON(2)`. Pie `.stage-nav` con «2 / 7».

## 2. Tabla de especies (`#res-esp-tbl`)
Se reconstruye al entrar a la etapa desde la tabla de Etapa I (`getEspecies()`), solo si no existe `window._resEspRows` (js/11-aprobacion-anulacion.js:1609).
| # | Encabezado | Control | Contenido | Origen |
|---|---|---|---|---|
| 1 | Especie / Hibrido | `<input>` centrado, cursiva, 100 % | especie | Etapa I (especie) |
| 2 | Variedad(es) | `<input>` centrado | variedad | Etapa I |
| 3 | Tipo Material | `<select>` centrado | opciones: (vacío), Estacas, Esquejes, In Vitro, Plantas a raiz desnuda, Ramillas Yemeras, Semillas | Etapa I (tipo) |
| 4 | Cantidad | `<input type="number">` | cantidad | Etapa I (cant) |
| 5 | Uso | `<input>` | `f1-uso` | Etapa I |
Los inputs de esta tabla no tienen `id` ni manejadores `oninput`: son informativos y no se leen al guardar (inferido del código; la fuente que se guarda es la tabla de Etapa I). Vacío: una fila `colspan=5` «Complete la tabla de material en la Etapa I.» (gris, 12 px).

## 3. Pestaña Resolución (`#t2-0`, index_v2.html:835-)
Solo lectura (copia de Etapa I, `sv()` en `updateResBars`, js/11:1628): `#r-nsol`, `#r-fsol`, `#r-transito`, `#r-imp`, `#r-rut`, `#r-pais`, `#r-prov`, `#r-uso`, `#r-vivero` (todos `readonly`).
Editables: `#f2-nres` (N° Res.), `#f2-anio-res`, `#f2-fres`, `#f2-vigdesde`, `#f2-vighasta`, `#f2-prorroga`, `#f2-res-mod`, `#f2-fres-mod`, `#f2-vfin-desde`, `#f2-vfin-hasta`, `#f2-estado` (Estado Res.), `#f2-recibida`, `#f2-proceso`. Carga de documento: `#f2-doc-input`, `#f2-extract-input`, `#f2-doc-link-hidden`. Columnas de Detalle: Res., Fecha Res., Año Res., vigencias, Prórroga, Estado Res. (el estado cambia con `onS3Estado`).

## 4. Fuera de la tabla
Las barras `.res-bar` de las etapas III–VI se ocultan (`display:none`): la Resolución, el Importador y la Solicitud se muestran en la ficha bajo el encabezado de la etapa (`#ctx-etapa`, `_ctxEtapaRender`). La insignia de estado/vigencia de la resolución y sus avisos se calculan en JS (`onS3Estado`, `calcVigencia`).

## 5. Comportamientos a conservar
`window._resEspRows` evita reconstruir la tabla; campos espejo `readonly`; navegación `.stage-nav` («2 / 7»); atajos Alt+←/→ para cambiar de etapa (js/70-documentos.js:1387).

## 6. Código fuente
`js/11-aprobacion-anulacion.js:1609-1627`
```js
  if(!window._resEspRows) {
    const esp=getEspecies();
    const tbody=$('res-esp-body'); if(!tbody) return;
    tbody.innerHTML='';
    esp.forEach(e=>{
      const tr=document.createElement('tr');
      const opts=['','Estacas','Esquejes','In Vitro','Plantas a raiz desnuda','Ramillas Yemeras','Semillas']
        .map(t=>`<option${t===e.tipo?' selected':''}>${t}</option>`).join('');
      const uso = v('f1-uso')||'';
      tr.innerHTML=`<td><input value="${esc(e.especie)}" style="font-style:italic;text-align:center;width:100%"></td>
        <td><input value="${esc(e.variedad)}" style="text-align:center;width:100%"></td>
        <td><select style="text-align:center;width:100%">${opts}</select></td>
        <td><input type="number" value="${escA(e.cant||'')}" style="text-align:center;width:100%"></td>
        <td><input value="${esc(uso)}" style="text-align:center;width:100%"></td>`;
      tbody.appendChild(tr);
    });
    if(!esp.length) { const tr=document.createElement('tr'); tr.innerHTML='<td colspan="5" style="color:var(--g400);padding:12px;font-size:12px">Comp…
  }
}
```

## 7. Controles que faltaban en la versión anterior de esta referencia (verificado contra index_v2.html:817-928)
- **Tipos reales:** `f2-nres` y `f2-anio-res` son `type="number"`; `f2-fres`, `f2-vigdesde`, `f2-vighasta`, `f2-prorroga`, `f2-fres-mod`, `f2-vfin-desde`, `f2-vfin-hasta` son `type="date"` (el JS lee y escribe fechas ISO). `f2-vighasta` es `readonly` (calculada). `f2-res-mod` es texto.
- **Manejadores:** `f2-nres` → `onchange="onRes();autoEstadoRes()"` y Enter; `f2-anio-res` → `oninput="onRes()"`; `f2-fres` → `onFRes();autoSetVigDesde()`; `f2-vigdesde` → `this.dataset.autoSet='0';calcVigencia()`; `f2-prorroga` → `onProrroga()`; `f2-vfin-hasta` → `onVfinHasta()`; `r-prov` → `sv('f1-prov', this.value); cacheField('f1-prov')`.
- **Botones:** «+30d» / «+15d» bajo Prórroga (`aplicarProrroga(30|15)`); «Adjuntar Resolución» `#f2-doc-btn` → `adjuntarResolucionPDF()` (registra `onchange` en `#f2-doc-input` y lo abre; el JS cambia el texto del botón mientras sube); «Ver Resolución» `#f2-doc-view` (oculto hasta que hay enlace; `_renderDocLinkUI` le pone `display:inline-flex` y su `onclick`); «Extraer datos del documento» → `extraerDatosDocumento('f2')` (registra `onchange` en `#f2-extract-input`; resultado en `#f2-extract-result`); lápiz junto a Proveedor → `habilitarEdicionProveedor()` (quita `readonly`, fondo ámbar, muestra `#prov-edit-hint`). **No basta con llamar `.click()` en los `input type=file`: sin la función no se registra el `onchange`.**
- **Opciones:** `f2-estado`: —, Sin Firma, Enviada a Firma Res. Ingreso, Vencida, Vigente · `f2-recibida`: —, Si, No · `f2-proceso`: Sin Res., Con Res. (sin opción vacía; AUTO).
- **Estructura usada por el JS:** `showTab` busca `#stage-2 .tab` y `#stage-2 .tab-panel`; `.sec-h` es el ancla donde se insertan los avisos (`sus-e2`, `#ctx-etapa`); el aviso de sustitución se inserta tras `.sec-h`.
