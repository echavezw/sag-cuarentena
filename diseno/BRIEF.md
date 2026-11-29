# Brief de diseño ECA (index_v2)

Buzón entre el chat de diseño y Claude Code. Fuente de verdad: este repo (`index_v2.html` en la raíz).

## Flujo
1. El chat diseña UNA pantalla a la vez usando `estilos.css` + `pantallas/<pantalla>.html`.
2. El chat entrega un archivo nuevo: `mockups/mockup_<pantalla>.html` (nunca `index_v2.html` completo).
3. El usuario copia el mockup a `diseno/mockups/` y se lo indica a Claude Code.
4. Claude Code integra el mockup en `index_v2.html` (commit propio por pantalla) y deja el resultado anotado abajo.

## Contenido
- `estilos.css`: todo el CSS de la app (tokens en `:root` al inicio). ~46 KB.
- `pantallas/*.html`: una pantalla por archivo, HTML sin JS, enlaza `../estilos.css`.
- `index_v2_solo_diseno.html`: CSS + HTML completo sin JS (171 KB). Solo si se necesita ver todo junto.
- Los datos son de ejemplo/vacíos: el JS y el Sheet real no están aquí.

## Reglas para el mockup
- Conservar todos los `id`, clases y `onclick`: el JavaScript depende de ellos.
- No agregar JS ni librerías externas nuevas.
- Reutilizar tokens existentes (`var(--...)`). Proponer tokens nuevos en un bloque `:root` comentado al inicio del mockup.
- Escala sugerida por la auditoría: fuente mínima 11px; radios 3/6/10/99; texto secundario con contraste AA (no `#8C94A0` sobre blanco).
- Accesible: `<label for>`, foco visible (`:focus-visible`), botones reales (`<button>`) en vez de `div` con onclick, `aria-label` en botones de solo ícono.
- Responsive: debe funcionar bajo 600px (hoy el sidebar se oculta sin alternativa).

## Pantallas
1_solicitud, 2_resolucion, 3_ingreso, 4_analisis, 5_cobro, 6_recuento, 7_termino, panel, busqueda_hist, seguimiento, alertas, bitacora, voz, usuarios, importadores, config.

## Registro de integración (lo llena Claude Code)
| Pantalla | Mockup | Estado | Commit |
|---|---|---|---|
