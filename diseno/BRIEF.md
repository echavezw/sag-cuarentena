# Brief de diseño ECA (index_v2) — kit regenerado desde producción

Fuente: copia de `cf-deploy\public` del 2026-11-29 (carpeta `public/` de este repo). No usar el `index_v2.html` monolítico de la raíz del repo: es el formato antiguo.

## Flujo
1. El chat diseña UNA pantalla a la vez a partir de `pantallas/<pantalla>.html` (que carga `css/`).
2. El chat entrega archivos nuevos en `mockups/`: `mockup_<pantalla>.html` y, si cambia estilos, `mockup_<pantalla>.css`. Nunca devolver `index_v2.html` ni reescribir archivos de `css/`.
3. El usuario deja los mockups en `diseno/mockups/` y avisa a Claude Code.
4. Claude Code los integra en `public/` (HTML, CSS y JS reales), sube la versión `?v=` de lo modificado, prueba y entrega el zip de deploy.

## Contenido
- `css/`: los 7 CSS reales. Orden de carga y cascada (el último gana): `base` → `ajustes-sidebar` → `inicio` → `tema-institucional` (anula a base; aquí viven los tokens/tema) → `resumen-estado` → `requisitos-presencia` → `historial-completo`.
- `pantallas/*.html`: una pantalla por archivo, con barra superior real, sin JavaScript. `modales.html` muestra los 4 modales abiertos.
- `index_v2_solo_diseno.html`: todo el HTML junto (152 KB). Solo si hace falta ver el conjunto.

## Qué NO está en el kit (importante)
- **Contenido generado por JavaScript aparece vacío**: la barra de etapas (`#etapas-bar`), la pantalla Inicio (`80-inicio.js` + `css/inicio.css`), `consultas` (`91-consultas-rapidas.js`), la mayoría de las tablas/listas, el logo y las alertas. Si el rediseño toca una de esas, pedir a Claude Code el HTML que genera.
- **CSS inyectado desde JS**: 13 archivos `js/` contienen `<style>` o crean estilos (30, 41, 47, 49, 52, 70, 73, 75, 78, 85, 86, 89, 91). Algunos son solo de impresión; no está verificado cuáles afectan la pantalla. Si el rediseño toca esos módulos, pedir su CSS.
- **El menú lateral está oculto en producción** (`ajustes-sidebar.css`: `.sidebar{display:none!important}`); la navegación es la barra superior + `#etapas-bar`. Los mockups no deben depender del sidebar.
- Los datos son de ejemplo/vacíos. Fuentes IBM Plex vienen de Google Fonts; sin internet se ven fuentes de respaldo.

## Reglas para el mockup
- Conservar todos los `id`, clases y `onclick`: el JavaScript depende de ellos.
- No agregar JS ni librerías externas nuevas. Reutilizar tokens existentes (`var(--...)`); proponer tokens nuevos en un `:root` comentado al inicio.
- Accesible: `<label for>`, `:focus-visible`, `<button>` en vez de `div` con onclick, `aria-label` en botones de solo ícono.
- Responsive: debe funcionar bajo 600 px.
- Texto secundario con contraste AA; fuente mínima sugerida 11 px.

## Pantallas (archivo → id en la app)
seguimiento, seg_general (stage-seggeneral), alertas (stage-alerts), bitacora, voz, 1_solicitud … 7_termino (stage-1 … stage-7), busqueda_hist (stage-hist), usuarios, importadores, capacidad, pesticidas, requisitos, tramites, config, consultas_vacia_generada_por_js (stage-consultas, la llena JS), modales.

## Registro de integración (lo llena Claude Code)
| Pantalla | Mockup | Estado | Commit |
|---|---|---|---|
