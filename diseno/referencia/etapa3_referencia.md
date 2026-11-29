# Etapa III — Ingreso y Establecimiento ECA (stage-3): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:933-1080. Título «Ingreso y Establecimiento ECA», subtítulo «Recepción, establecimiento y verificación del material ingresado».

## 1. Pestañas (`showTab(3,idx)`)
| Pestaña | Botón | Panel |
|---|---|---|
| Verificación y Establecimiento del Material (activa) | `showTab(3,0)` | `#t3-0`: formulario de ingreso + `#verif-tbl` (`#verif-body`) |
| Consolidado por Especie | `showTab(3,1);renderConsolidadoEspecies()` | `#t3-1`: `#esp-consolidado` |

## 2. Tabla `#verif-tbl` (`renderVerifTable`, js/11-aprobacion-anulacion.js:1765; fila `makeVerifRow(i,r)`, js/21-etapa3-variedades.js:195)
Encabezado en dos niveles: grupos «Verificación del Material Recibido» (2 col.) y «Establecimiento del Material» (4 col.). Cada fila `i` se guarda en la hoja **Material** (`saveMaterial`, js/42-destruccion.js).
| # | Encabezado | Ancho | Control | id de la celda | Campo | Columna de hoja Material |
|---|---|---|---|---|---|---|
| 1 | ✓ todos | — | casilla `vchk-i` con ícono `vchk-icon-i`, `onVerifCheck(i)`; la casilla del encabezado llama `toggleAllVerifChecks()` | `vchk-i` | ok | Recibida (1/0) |
| 2 | M | 52 | N° de muestra (M) de la etiqueta, asignado en Etapa IV; lo llena JS (js/21-etapa3-variedades.js:25) | `vm-i` (`.vb-m`) | — | — |
| 3 | Especie / Híbrido | 160 | input cursiva centrado, `list="esp-dl"` | `ve-i` | especie | Especie |
| 4 | Variedad(es) | 110 | input centrado | `vv-i` | variedad | Variedad |
| 5 | Tipo Material | 100 | input centrado | `vt-i` | tipo | Tipo Material |
| 6 | Cant. Decl. | 75 | number mono, **solo lectura**, fondo `--g50` | `vcd-i` | cant | Cantidad |
| 7 | Cant. Real | 75 | number mono; `onVerifCantReal(i)`; verde (`--ok-bg`/`--ok`) si verificada o coincide, ámbar (`--warn-bg`) si no | `vcr-i` | cantReal | Cant. Real |
| 8 | N° Plantas Establ. ↓ Llenar | 95 | number mono, fondo `--gold-bg` (el «↓ Llenar» replica el valor hacia abajo) | `vnplan-i` | nplan | N° Plantas Establ. |
| 9 | Brotadas R1 día 30–45 = Establ. ↓ Llenar | 92 | number mono, fondo `--gold-bg` | `vbr1-i` | brotR1 | Brotadas R1 |
| 10 | Brotadas R2 antes del muestreo = R1 ↓ Llenar | 92 | number mono, fondo `--gold-bg` | `vbr2-i` | brotR2 | Brotadas R2 |
| 11 | N° Plantas Brotadas (vigente) ↓ Llenar | 110 | number mono; valor = R2 si existe, si no R1, si no manual (`getBrotDefault`); fondo cambia si hay R1/R2 | `vbrot-i` | nplanBrot | N° Plantas Brotadas (+ Variedad Perdida) |
| 12 | Muestreo | 150 | texto calculado (`_vMuestreoActualizar`); tooltip «Calculado: vale R2; si no hay R2, R1. Con 0 plantas no se muestrea.» | `vmue-i` | — | — |
| 13 | Observaciones | auto | input | `vobs-i` | obs | Observaciones |
| 14 | (×) | 28 | botón `.del-btn` `delVerifRow(i)` | — | — | — |
Tooltips de encabezado: R2 «Brotación 2: antes de la primera toma de muestra»; vigente «Valor vigente: R2 si existe; si no, R1…». Vacío: si no hay filas se agrega una (`addVerifRow`). Después de pintar corren `makeVerifResizable`, `renderEstablecimientoTable`, `calcNplanEstab`, `renderConsolidadoEspecies`, `evaluarRecuento`, `_vMuestreoActualizar`, `_vbAplicar`.

## 3. Consolidado por especie (`renderConsolidadoEspecies`, js/11:1791; `#esp-consolidado`)
Tabla `.tbl` ancho 100 %: **Especie** (cursiva, izq.) | **N° Total Variedades** (130 px, mono, centrado) | **N° Total Plantas** (130 px, mono). Fila final «Total» (serif 13 px; suma de plantas). N° Total Plantas = suma de brotadas (o establecidas) por cada variedad recibida (casilla ✓). Vacío: el contenedor queda en blanco. Los datos quedan en `_consolidadoEspecies` {especie → {nVars, nplan}} y los usan las fichas de alertas.

## 4. Fuera de las columnas
Colores de celdas: dorado `--gold-bg` = columnas de establecimiento; verde/ámbar = verificación de cantidad; fila con ✓ marcada = recibida. La columna «Variedad Perdida» de Material se calcula al guardar con `_matVariedadPerdida(R1,R2)`; en Etapa V las variedades perdidas aparecen en una caja roja. Hay una tabla de Establecimiento/estadía por variedad en la misma pestaña (`renderEstablecimientoTable`, js/11:1670) — no se detalla aquí.

## 5. Comportamientos a conservar
Columnas redimensionables (`makeVerifResizable`); «↓ Llenar» en el encabezado; `onVerifCheck`/`onVerifCantReal` cambian color y validan; botón × por fila; atajos Alt+←/→.

## 6. Código fuente
`js/21-etapa3-variedades.js:195-251`
```js
function makeVerifRow(i,r) {
    <td style="text-align:center;padding:5px 8px">
      <label for="vchk-${i}" style="cursor:pointer;display:flex;align-items:center;justify-content:center">
        <input type="checkbox" id="vchk-${i}" ${checked}
          onchange="onVerifCheck(${i})"
          style="display:none">
        <span id="vchk-icon-${i}" style="
          font-size:15px;font-weight:300;font-family:var(--serif);
          color:${checked?'var(--ok)':'var(--g200)'};
          line-height:1;transition:color .15s;user-select:none">✓</span>
      </label>
    </td>
    <td class="vb-m" id="vm-${i}"></td>
    <td style="text-align:center"><input id="ve-${i}" value="${esc(r.especie||'')}" placeholder="Especie..." style="font-style:italic;…
    <td style="text-align:center"><input id="vv-${i}" value="${esc(r.variedad||'')}" placeholder="Variedad..." style="text-align:cente…
    <td style="text-align:center"><input id="vt-${i}" value="${esc(r.tipo||'')}" style="text-align:center"></td>
    <td style="text-align:center">
      <input type="number" id="vcd-${i}" value="${escA(cantDecl)}"
        style="font-family:var(--mono);text-align:center;font-weight:600;background:var(--g50);width:100%" readonly>
    </td>
    <td style="text-align:center">
      <input type="number" id="vcr-${i}" value="${escA(cantReal)}"
        style="font-family:var(--mono);text-align:center;width:100%;${checked?'background:var(--ok-bg);color:var(--ok)':''}"
        placeholder="Real" oninput="onVerifCantReal(${i})">
    </td>
    <td style="text-align:center;padding:4px 6px;background:var(--gold-bg)">
      <input type="number" id="vnplan-${i}" value="${escA(r.nplan||'')}" min="0"
        placeholder="—" style="font-family:var(--mono);text-align:center;width:70px;background:var(--gold-bg)"
        oninput="calcNplanEstab()">
    </td>
    <td style="text-align:center;padding:4px 6px;background:var(--gold-bg)">
      <input type="number" id="vbr1-${i}" value="${esc(r.brotR1==null?'':r.brotR1)}" min="0"
        placeholder="—" style="font-family:var(--mono);text-align:center;width:64px;background:var(--gold-bg)"
        oninput="onRecuentoInput(${i})">
    </td>
    <td style="text-align:center;padding:4px 6px;background:var(--gold-bg)">
      <input type="number" id="vbr2-${i}" value="${esc(r.brotR2==null?'':r.brotR2)}" min="0"
        placeholder="—" style="font-family:var(--mono);text-align:center;width:64px;background:var(--gold-bg)"
        oninput="onRecuentoInput(${i})">
    </td>
    <td style="text-align:center;padding:4px 6px;background:var(--gold-bg)">
      <input type="number" id="vbrot-${i}" value="${escA(getBrotDefault(r))}" min="0"
        ${(String(r.brotR1==null?'':r.brotR1).trim()!==''||String(r.brotR2==null?'':r.brotR2).trim()!=='')?'readonly title="Calculado …
        placeholder="—" style="font-family:var(--mono);text-align:center;width:70px;background:${(String(r.brotR1==null?'':r.brotR1).t…
        oninput="autoFillDownEsp('vbrot',${i})">
    </td>
    <td id="vmue-${i}" style="text-align:center;white-space:nowrap"></td>
    <td><input id="vobs-${i}" value="${esc(r.obs||'')}" placeholder="Observaciones..."></td>
    <td><button class="del-btn" onclick="delVerifRow(${i})">×</button></td>`;
  return tr;
```

`js/11-aprobacion-anulacion.js:1815-1862`
```js
    vars.forEach(v => {
      if (!map[esp].variedades.has(v)) {
        map[esp].variedades.add(v);
        map[esp].totalNplan += np; // suma plantas de cada variedad individual
      }
    });
  });

  const entries = Object.entries(map);
  // Store globally for fichas reference
  _consolidadoEspecies = {};
  entries.forEach(([esp, d]) => {
    const nVars = [...d.variedades].filter(v => !v.startsWith('__unnamed__')).length
                  || [...d.variedades].filter(v => v.startsWith('__unnamed__')).length;
    // Total plantas = suma de brotadas (o establ.) por cada variedad recibida
    d.nplan = d.totalNplan;
    _consolidadoEspecies[esp] = { nVars, nplan: d.nplan };
  });
  if (!entries.length) { el.innerHTML = ''; return; }

  const rows = entries.map(([esp, d]) => {
    // Filter out unnamed placeholders for display
    const realVars = [...d.variedades].filter(v => !v.startsWith('__unnamed__'));
    const nVars = [...d.variedades].filter(v => !v.startsWith('__unnamed__')).length
                  || [...d.variedades].filter(v => v.startsWith('__unnamed__')).length;
    return `<tr>
      <td style="font-style:italic;padding:5px 10px;color:var(--ink)">${esc(esp)}</td>
      <td style="font-family:var(--mono);text-align:center;padding:5px 10px;font-weight:600">${nVars}</td>
      <td style="font-family:var(--mono);text-align:center;padding:5px 10px;font-weight:600">${d.nplan || '—'}</td>
    </tr>`;
  }).join('');

  el.innerHTML = `
    <div style="font-size:12px;font-weight:600;color:var(--inkv);letter-spacing:.4px;text-transform:uppercase;margin-bo…
      Consolidado por Especie
    </div>
    <div class="tbl-wrap" style="max-width:520px">
    <table class="tbl" style="width:100%">
      <thead><tr>
        <th style="text-align:left;padding:7px 10px">Especie</th>
        <th style="text-align:center;padding:7px 10px;width:130px">N° Total Variedades</th>
        <th style="text-align:center;padding:7px 10px;width:130px">N° Total Plantas</th>
      </tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr style="border-top:2px solid var(--nv)">
        <td style="font-weight:700;padding:6px 10px;color:var(--inkv);font-family:var(--serif);font-size:13px">Total</t…
        <td></td>
        <td style="font-family:var(--mono);text-align:center;padding:6px 10px;font-weight:700;color:var(--inkv)">${Obje…
```
