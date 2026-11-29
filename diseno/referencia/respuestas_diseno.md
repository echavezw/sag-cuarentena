# Respuestas a las dudas del chat de diseño (producción `public/`, 2026-11-29)

## 1. ¿Por qué `#t7-0` (Etapa VII) no trae la clase `active`?
No es un error. `goStage(7)` (js/10-core.js:1262) ejecuta `showTab(7,0)`, que añade `active` a `#t7-0` al entrar. Las etapas 1 a 6 sí traen `active` escrita en el HTML (`#t1-0` … `#t6-0`). Regla CSS: `.tab-panel{display:none}.tab-panel.active{display:block}` (css/base.css:184). Para un mockup estático de la Etapa VII hay que agregar `active` a mano.

## 2. Colores y tamaños definidos desde el JS (no desde el HTML) que el CSS nuevo debería cubrir
Conteos sobre los 50 archivos `public/js` (estilos en línea dentro de plantillas y asignaciones desde código).

**Insignias de estado con colores en el JS (no en el CSS):**
- Seguimiento, `_segBadge` (js/46-seguimiento-actividades.js:10), fondo/texto: ok #EAF3DE/#27500A · warn #FAEEDA/#854F0B · danger #FCEBEB/#791F1F · done #F1EFE8/#444441. Píldora 12 px, radio 6, relleno 2×8.
- Seguimiento, `_segBadgeAnalisis` (:21): Virus #E6F1FB/#0C447C · Hongo #EEEDFE/#3C3489 · Bacteria #FAECE7/#993C1D · Normal #F1EFE8/#444441; punto de 6 px (relleno = efectuada, anillo = pendiente).
- Etapa IV, `makeAnRow` (js/30-sisveg.js:2084), `estColorMap`: Pendiente / No Analizada = `--err-bg`/`--err`; En análisis = `--warn-bg`/`--warn`; Analizada = `--ok-bg`/#14532d; Sin síntomas = #eff6ff/azul. Fila complementaria `rgba(240,165,0,.08)`; fila de plaga solo-raíz `rgba(251,191,36,.06)`.
- Estimación de cobro (js/30-sisveg.js:~3040): caja roja #FDECEC / borde #F5C2C4 / texto #8A1015; caja ámbar #FFFBEB / #FDE68A / #92400E.
- Etapa III (`makeVerifRow`): fondos `--gold-bg`, `--ok-bg`, `--warn-bg`, `--g50` en línea.

**Totales en estilos en línea del JS:**
- 235 usos de color hex en 63 colores distintos. Los más repetidos: #c0392b ×19, #fff ×19, #64748b ×17, #475569 ×17, #005691 ×11, #b45309 ×10, #92400e ×9, #b91c1c ×7, #fffbeb ×7, #ccc ×7, #888 ×7, #c81e24 ×6, #fde68a ×6, #b0b8c4 ×6, #5b2e8c ×4, #0f172a ×4.
- Tamaños de fuente en línea: 12px ×207, 11px ×25, 12.5px ×14, 13px ×14, 16px ×11, 11.5px ×8, 14px ×7, 15px ×4, 18px ×3.
- `border-radius` en línea: 6px ×63, 10px ×5, 4px ×2, 9px ×2, 50% ×2, 8px ×2, 99px ×1.
- Tokens `var(--x)` más usados en línea: `--g400` ×89, `--mono` ×84, `--err` ×58, `--g600` ×30, `--ok` ×24, `--serif` ×19, `--gd` ×18, `--warn` ×15, `--g200` ×15, `--inkv` ×15, `--gold-bg` ×14, `--nv` ×11.

**Asignaciones desde código** (`.style.color/background/fontSize/…=`): 129 en total; 62 en `30-sisveg.js`, 23 en `10-core.js`, 11 en `11-aprobacion-anulacion.js`, 9 en `21-etapa3-variedades.js`. En la Búsqueda, `_buildPanelCell` (js/10-core.js:872) fija en JS `font-family: var(--mono)`, `font-size: 11px`, `font-weight: 700`, colores `--g400`/`--gd`/`--err` y subrayado en hover (JS por `mouseenter`).

**CSS inyectado desde JS** (`<style>` o `createElement('style')`; algunos son solo de impresión, no está verificado cuáles afectan la pantalla): js/30-sisveg.js (líneas 1182, 1327, 1994, 2060, 3422), 41-informes.js:571, 47-etiquetas.js:489, 49-programacion-muestreo.js:643, 52-seguimiento-herramientas.js:163, 70-documentos.js:7, 73-plagas-variedad.js (189, 318), 75-requisitos-fito.js:156, 78-pesticidas.js:966, 85-sustitucion.js:140, 86-orden-modulos.js:28, 89-historial-completo.js:328, 91-consultas-rapidas.js:394.

**Clases usadas en el JS sin regla en `css/` ni en `index_v2.html`:** 152 (las más repetidas: `section-title` ×10, `firma-box` ×9, `sus-x` ×8, `num` ×7, `hdr-logo` ×6, `sag-logo` ×6, `hdr-title` ×6, `sus-note` ×6, `pie` ×5, `firma-row` ×5, `hist-sort-ico` ×4, `tbl-center` ×4, `hist-th-filter` ×3, `estim-chk-icon` ×2, `cb-in` ×2, `hist-th-inner` ×2, `hist-th-label` ×2). **No verificado:** casi todas parecen de plantillas de impresión/ventanas generadas, que traen su propio `<style>`; `estim-chk-icon`, `cb-in`, `hist-*` y `tbl-center` sí se ven en pantalla y conviene definirlas.

**Hallazgo lateral (no cambia nada, solo aviso):** en Seguimiento, las celdas `Importador` y `Cubículo` de `#seg-tbody` entran sin escape HTML (js/52-seguimiento-herramientas.js:425-426); `Especie` pasa por el formateador de especies. Pendiente para una próxima revisión de seguridad.
