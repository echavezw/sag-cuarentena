# Etapa IV: inventario de controles (`#stage-4`)
Generado automáticamente de `public/index_v2.html` (producción 2026-11-29; el bloque empieza en la línea 1099). **Es la lista exacta de lo que está en el HTML**: ids, tipos, atributos y manejadores salen del código, sin inferir. La última columna de «Otros elementos» es una búsqueda textual del id en js/*.js (no exhaustiva). Lo que el JS crea dinámicamente (tablas, filas, tarjetas) NO aparece aquí: está descrito en `etapa4_referencia.md` o en el código fuente indicado allí.

## Contenedor y pestañas
- Contenedor: `<div class="stage" id="stage-4">` (la clase `active` la pone `goStage(n)`).
- Botones de pestaña (`showTab` busca `#stage-4 .tab` y `#stage-4 .tab-panel`):
  - `class="tab active"` · `onclick="showTab(4,0)"` · «Virológico»
  - `class="tab"` · `onclick="showTab(4,1)"` · «Micológico»
  - `class="tab"` · `onclick="showTab(4,2)"` · «Bacteriológico»
  - `class="tab"` · `onclick="showTab(4,3)"` · «Fitoplasma»
  - `class="tab"` · `onclick="showTab(4,4)"` · «Entomológico»
  - `class="tab"` · `onclick="showTab(4,5)"` · «Nematológico»
- Paneles: `#t4-0` (`class="tab-panel active"`), `#t4-1` (`class="tab-panel"`), `#t4-2` (`class="tab-panel"`), `#t4-3` (`class="tab-panel"`), `#t4-4` (`class="tab-panel"`), `#t4-5` (`class="tab-panel"`)
- Pie `.stage-nav`: «&#8592; III. ECA» `goStage(3)`; «V. Cobro &#8594;» `goStage(5)`

## Campos (`input`, `select`, `textarea`)
| id | etiqueta | control / type | atributos | manejadores | opciones |
|---|---|---|---|---|---|

## Botones
| id | texto | class | manejador |
|---|---|---|---|
| `—` | Auto-cargar plagas | `btn btn-gh btn-sm` | `onclick`→`autoCargarAnalisis()` |
| `—` | Muestreo | `btn btn-gh btn-sm` | `onclick`→`ddToggle(this,event)` |
| `—` | Sugerir fechas de muestreo | `—` | `onclick`→`ddClose();sugerirFechasMuestreo()` |
| `—` | Hoja de terreno de esta resolución | `—` | `onclick`→`ddClose();abrirHojaTerrenoRegistro()` |
| `—` | Etiquetas de muestreo | `—` | `onclick`→`ddClose();abrirEtiquetasMuestreoEtapa4()` |
| `—` | Marcar muestras tomadas | `—` | `onclick`→`ddClose();abrirMuestrasTomadas()` |
| `—` | Postergar muestreo | `—` | `onclick`→`ddClose();abrirPostergarMuestreo()` |
| `—` | Registrar variedades sin muestrear | `—` | `onclick`→`ddClose();abrirComplementario()` |
| `—` | Resumen SISVEG / SPS | `—` | `onclick`→`ddClose();abrirResumenSisveg()` |
| `—` | Plagas por variedad | `—` | `onclick`→`ddClose();abrirPlagasPorVariedad()` |
| `—` | Ficha bitácora TDM (Word / PDF) | `—` | `onclick`→`ddClose();abrirFichaTdm()` |
| `—` | Cambio Condiciones | `btn btn-gh btn-sm` | `onclick`→`abrirModalCondiciones(document.getElementById('f1-nsol')?.value\|\|'')` |
| `—` | Virológico | `tab active` | `onclick`→`showTab(4,0)` |
| `—` | Micológico | `tab` | `onclick`→`showTab(4,1)` |
| `—` | Bacteriológico | `tab` | `onclick`→`showTab(4,2)` |
| `—` | Fitoplasma | `tab` | `onclick`→`showTab(4,3)` |
| `—` | Entomológico | `tab` | `onclick`→`showTab(4,4)` |
| `—` | Nematológico | `tab` | `onclick`→`showTab(4,5)` |
| `—` | ← III. ECA | `btn btn-gh btn-sm` | `onclick`→`goStage(3)` |
| `—` | V. Cobro → | `btn btn-nv btn-sm` | `onclick`→`goStage(5)` |

## Otros elementos con id (destinos del JS: contenedores, tablas, avisos)
| id | tag | class | lo usa el JS en (primera línea de cada archivo) |
|---|---|---|---|
| `stage-4` | div | `stage` | — |
| `cond-badge-ficha` | span | `badge badge-gd` | 43-cond-ambiental.js:124 |
| `cond-bitacora-wrap` | div | `—` | — |
| `cond-bit-toggle-icon` | span | `—` | 44-alertas.js:132 |
| `cond-bit-count` | span | `—` | 44-alertas.js:143 |
| `cond-bitacora-body` | div | `—` | 44-alertas.js:131 |
| `cond-bitacora-tbody` | tbody | `—` | 44-alertas.js:142 |
| `tabs-4` | div | `tabs` | — |
| `res-bar-4` | div | `res-bar` | — |
| `rb4-res` | div | `rb-val` | — |
| `rb4-imp` | div | `rb-txt` | — |
| `compl-banner` | div | `—` | 22-muestreo-fechas.js:605 |
| `an-tabs-wrap` | div | `—` | — |
| `t4-0` | div | `tab-panel active` | — |
| `an-body-0` | div | `tab-body` | — |
| `t4-1` | div | `tab-panel` | — |
| `an-body-1` | div | `tab-body` | — |
| `t4-2` | div | `tab-panel` | — |
| `an-body-2` | div | `tab-body` | — |
| `t4-3` | div | `tab-panel` | — |
| `an-body-3` | div | `tab-body` | — |
| `t4-4` | div | `tab-panel` | — |
| `an-body-4` | div | `tab-body` | — |
| `t4-5` | div | `tab-panel` | — |
| `an-body-5` | div | `tab-body` | 22-muestreo-fechas.js:1046 |
