# Etapa IV (Análisis Fitosanitarios): referencia para rediseño
Extraído de producción (`public/js`, snapshot 2026-11-29). Solo lectura: no es el código completo, es el trozo que dibuja la tabla.

## 1. Pestañas (js/10-core.js, `AN_TYPES`)
| Pestaña | key | Etiqueta | Técnica | Contenedor HTML |
|---|---|---|---|---|
| 0 | V | Virologico | PCR | `#an-body-0` |
| 1 | H | Micologico | Blotter/Medios | `#an-body-1` |
| 2 | B | Bacteriologico | PCR | `#an-body-2` |
| 3 | F | Fitoplasma | PCR | `#an-body-3` |
| 4 | E | Entomologico | Taxonomia | `#an-body-4` |
| 5 | N | Nematologico | Taxonomia | `#an-body-5` |
Las 6 pestañas usan LA MISMA tabla (`renderAnTable`); solo cambian la etiqueta y la técnica. En Entomológico el patógeno por defecto es «Insectos/Ácaros».

## 2. Columnas reales de la tabla (orden de izquierda a derecha)
Fuente: encabezado en `renderAnTable` (js/22-muestreo-fechas.js:1058) y celdas en `makeAnRow` (js/30-sisveg.js:2084). Todas las celdas son editables salvo donde se indica.
| # | Encabezado | Ancho | Control | id de la celda | Campo interno | Columna en hoja Detalle |
|---|---|---|---|---|---|---|
| 1 | Especie | 130 | input texto (datalist de especies) + chips de variedad | `ae-esp-{key}-{i}` | especie | Especie |
| 2 | Patógeno / Plaga | 160 | select (opciones según especie y tipo) + sinónimo debajo + insignias R (raíz) y extra | `ae-pat-{key}-{i}` | patogeno | Patógenos |
| 3 | CCAA Est. | 90 | date | `ae-ccaa-est-…` | ccaa_est | Fecha estimada de CCAA |
| 4 | CCAA Real | 90 | date | `ae-ccaa-real-…` | ccaa_real | Fecha Real de CCAA |
| 5 | TDM Est. | 90 | date editable; muestra una insignia «P» (muestreo postergado) y valida día hábil al cambiar (`_femHabilInput`) | `ae-tdm-est-{key}-{i}` | tdm_est | Fecha Estimada Muestreo |
| 6 | TDM Real | 90 | date (la fila 0 recalcula las siguientes al salir del campo) | `ae-tdm-…` | tdm | Fecha muestreo/Indexaje |
| 7 | Folio | 55 | input numérico, fuente mono, autoajusta ancho | `ae-folio-…` | folio | Folio |
| 8 | C.Desde | 55 | input numérico mono | `ae-cd-…` | corr_desde | Corr. Desde |
| 9 | C.Hasta | 55 | input numérico mono | `ae-ch-…` | corr_hasta | Corr. Hasta |
| 10 | N°M. | 45 | number, fondo dorado | `ae-nm-…` | n_muestras | N° Muestras (se recalcula como Hasta−Desde+1 al guardar) |
| 11 | Envío | 90 | date | `ae-env-…` | envio | Fecha de envío |
| 12 | Estado | 105 | select coloreado: Analizada / En analisis / No Analizada / Sin sintomas | `ae-est-…` | estado | Estado Análisis |
| 13 | Resultado | 100 | select: — / N/A / Negativo / No Apta / Positivo / Reservado | `ae-res-…` | resultado | Resultado |
| 14 | F. Informe | 90 | date | `ae-finf-…` | fecha_inf | Fecha Informe Fitosanitario |
| 15 | Observaciones | resto (mín. 60) | input texto | `ae-obs-…` | obs | Obs. |
| 16 | (casilla) | 28 | checkbox oculto con ícono; el encabezado marca/desmarca todas | `.an-row-chk` | — | — |
Notas de estado que afectan el aspecto: fila amarilla suave si es muestreo complementario (`compl`); fila ámbar muy suave si el patógeno aplica solo a material con raíz y el material no la tiene (`esRaiz`); Estado sin analizar = rojo suave; En análisis = ámbar; Analizada = verde.
Datos que se guardan pero NO se muestran como columna: `tecnica`, `tipo_an`, `var_an` (variedades del análisis, se muestra como chips bajo la especie), `post_motivo`, `post_n`, `post_fecha`, `fem_orig` (se ve como aviso en TDM Est.), `via`, `esExtra`, `esRaiz`, `compl`.

## 3. Barra superior de cada pestaña (renderAnTable)
Texto «Análisis **{label}** — Técnica: {técnica}» a la izquierda. A la derecha: botón «Folio SISVEG», botón «Correlativos SISVEG» (ícono etiqueta), menú «Filas» (Copiar marcadas / Pegar filas copiadas / Eliminar marcadas) y «+ Agregar». Debajo de la tabla: `#an-rs-{key}` (resumen en línea de resultados). Estado vacío: «Sin análisis registrados. Clic en + Agregar o use Auto-cargar plagas.» Encabezado de etapa (index_v2.html líneas 1085–1163): título, botón «Auto-cargar plagas», menú «Muestreo» y pestañas.

## 4. Comportamientos que el rediseño debe conservar
- Tabla con columnas redimensionables (`makeAnResizable`) y encabezado fijo (`_anSticky`).
- Los inputs de Folio/C.Desde/C.Hasta se autoajustan al contenido.
- 15 columnas + casilla: en pantallas angostas hoy hay scroll horizontal.
- Todos los `id` `ae-*` y los `onclick`/`oninput` son los que usa el JS; no renombrar.

## 5. Código fuente de referencia

### AN_TYPES (js/10-core.js:71)
```js
// Analysis types
const AN_TYPES = {
  0: {key:'V', label:'Virologico',    tecnica:'PCR'},
  1: {key:'H', label:'Micologico',    tecnica:'Blotter/Medios'},
  2: {key:'B', label:'Bacteriologico',tecnica:'PCR'},
  3: {key:'F', label:'Fitoplasma',    tecnica:'PCR'},
  4: {key:'E', label:'Entomologico',  tecnica:'Taxonomia'},
  5: {key:'N', label:'Nematologico',  tecnica:'Taxonomia'},
};
```

### renderAnTable (js/22-muestreo-fechas.js:1058)
```js
function renderAnTable(key,idx,label,tecnica) {
  const body=$(`an-body-${idx}`); if(!body) return;
  const rows=anRows[key]||[];
  body.innerHTML=`
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <div style="font-size:12px;color:var(--g600)">Análisis <strong>${label}</strong> — Técnica: ${tecnica}</div>
      <div style="display:flex;gap:6px">
        <button class="btn btn-gh btn-sm" onclick="abrirFolioSISVEG('${key}')" title="Ingresar Folio y primer correlativo SISVEG y repartirlos por especie">Folio SISVEG</button>
        <button class="btn btn-gh btn-sm" onclick="abrirCorrelativosSISVEG('${key}')" title="Asignar cada correlativo SISVEG a una variedad e imprimir etiquetas"><svg class="ic" aria-hidden="true"><use href="#i-tag"/></svg>Correlativos SISVEG</button>
        <div class="dd">
          <button type="button" class="btn btn-gh btn-sm" aria-haspopup="menu" aria-expanded="false" onclick="ddToggle(this,event)">Filas<svg class="ic" aria-hidden="true"><use href="#i-chev-d"/></svg></button>
          <div class="dd-menu right" role="menu">
            <button type="button" role="menuitem" onclick="ddClose();copiarAnSeleccionadas('${key}')">Copiar marcadas</button>
            <button type="button" role="menuitem" onclick="ddClose();pegarAnGuardadas('${key}')">Pegar filas copiadas</button>
            <hr>
            <button type="button" role="menuitem" class="danger" onclick="ddClose();delAnSelected('${key}')">Eliminar marcadas</button>
          </div>
        </div>
        <button class="btn btn-gh btn-sm" onclick="addAnRow('${key}')">+ Agregar</button>
      </div>
    </div>
    <div class="tbl-wrap"><table class="tbl" id="an-tbl-${key}">
      <thead><tr>
        <th style="width:130px;text-align:center">Especie</th>
        <th style="width:160px;text-align:center">Patógeno / Plaga</th>
        <th style="width:90px;text-align:center">CCAA Est.</th>
        <th style="width:90px;text-align:center">CCAA Real</th>
        <th style="width:90px;text-align:center">TDM Est.</th>
        <th style="width:90px;text-align:center">TDM Real</th>
        <th style="width:55px;text-align:center">Folio</th>
        <th style="width:55px;text-align:center">C.Desde</th>
        <th style="width:55px;text-align:center">C.Hasta</th>
        <th style="width:45px;text-align:center">N°M.</th>
        <th style="width:90px;text-align:center">Envío</th>
        <th style="width:105px;text-align:center">Estado</th>
        <th style="width:100px;text-align:center">Resultado</th>
        <th style="width:90px;text-align:center">F. Informe</th>
        <th style="text-align:left;min-width:60px">Observaciones</th>
        <th style="width:28px;text-align:center;padding:5px 4px">
          <label style="cursor:pointer;display:flex;align-items:center;justify-content:center" onclick="toggleAllAnChks('${key}')">
            <span id="an-all-icon-${key}" style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border:1.5px solid rgba(255,255,255,.6);border-radius:6px;background:rgba(255,255,255,.15);transition:all .15s;font-size:12px;font-family:var(--serif);font-weight:600;color:transparent">&#10003;</span>
          </label>
        </th>
      </tr></thead>
      <tbody id="an-body-rows-${key}"></tbody>
    </table></div>
    <div id="an-rs-${key}"></div>`;
  const tbody=$(`an-body-rows-${key}`); if(!tbody) return;
  _rsInline(key);
  _anTabCount(idx, rows);
  if(!rows.length){ tbody.innerHTML='<tr><td colspan="15" style="color:var(--g400);padding:12px;font-size:12px">Sin análisis registrados. Clic en + Agregar o use Auto-cargar plagas.</td></tr>'; return; }
  rows.forEach((r,i)=>tbody.appendChild(makeAnRow(key,i,r,tecnica)));
  // Auto-fit folio/corr inputs for existing values
  setTimeout(()=>{
    rows.forEach((_,i)=>{
      ['ae-folio-','ae-cd-','ae-ch-'].forEach(pfx=>{
        const el=document.getElementById(pfx+key+'-'+i);
        if(el) autoFitInput(el);
      });
    });
    makeAnResizable(`an-tbl-${key}`);
    _anSticky(`an-tbl-${key}`);
  }, 50);
}
```
