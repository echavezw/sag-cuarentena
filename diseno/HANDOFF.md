# Traspaso de sesión — SAG ECA (index_v2) · 2026-11-30

## Dónde está todo
- Repo `echavezw/sag-cuarentena`, rama `claude/amazing-heisenberg-gkb4du` (todo commiteado y subido).
- `public/` = espejo de producción (`cf-deploy\public` en el PC del trabajo). Sitio: `https://sag-cuarentena.eduardo-chavez.workers.dev`. El `index_v2.html` de la raíz del repo es obsoleto.
- `diseno/referencia/*_referencia.md` (comportamientos por pantalla) y `diseno/referencia/controles/etapaN_controles.md` (inventario exacto de controles, generado del HTML; v2 con etiquetas literales y elementos creados por el JS). `diseno/v3/etapaN/` = entregas originales del chat de diseño.
- Worker del proxy de Claude: `worker-claude/` (desplegado como `sag-claude-proxy`; la clave de Anthropic es un secreto del Worker, nunca va en el chat).

## Estado (verificado en vivo el 2026-11-30)
- Desplegado y coincidente con el repo: Fases de seguridad 0-1d, Propuestas de voz, proxy de Claude (Worker + app), rediseño v3 de las Etapas I, II, III, IV, V, VI y VII (VII desplegada el 2026-11-30 según el usuario; no verificada en vivo por Code).
- Rediseño v3 completo (Etapas I-VII) y, desde 2026-11-30, **Capacidad** (Prioridad 2, desplegada según el usuario; no verificada en vivo por Code; fuente en `diseno/v3/etapa8_capacidad/`, CSS `public/css/v3-capacidad.css`). Inventarios para el chat de diseño: `referencia/controles/capacidad_controles.md` y `referencia/capacidad_referencia.md`. Aviso: `tema-institucional.css` usa `!important` en `.cap-grid2`, `.cap-linea` y `.cap-plano .cap-cub`; el CSS v3 los neutraliza. Etapas I-VII: Producción tenía `v3-etapa3.css` después de `v3-etapa1.css` en el `<head>`; el repo `public/` ya replica ese orden. Textos literales restaurados en VII: «Status» y «Datos de Firma».
- Pendiente de prueba con sesión y datos reales (nada de esto se pudo verificar sin sesión de Google): Etapas I-VII v3 con una cuarentena real; extracción con IA; «Anular registro» (ahora anula todas las filas de la resolución); tabla de la Etapa IV con columnas fijas y arrastre.

## Método de trabajo con el chat de diseño
1. El chat entrega un zip por etapa (`etapaN_nuevo.html`, `.css`, `_cambios.md`).
2. Code: verifica hash, compara con el HTML real (`/tmp/cmp_stage.py`: ids, manejadores literales, `data-*`, clases que usa el JS), restaura lo que el chat omitió o cambió, prueba en Chromium con las funciones reales del JS (a 1280 y 820 px), empaqueta zip + script PowerShell y lo despliega el usuario.
3. Errores típicos del chat a vigilar: quitar clases que el JS busca (`tab`, `sec-h`, `card`, `stage-nav`), perder `data-*`, cambiar `type="date"` por texto, reemplazar un `onkeydown` completo, quitar elementos que el JS usa (barras de redimensionado), omitir textos de ayuda.
4. Despliegue: scripts PowerShell que **hay que pegar como texto** (los `.ps1` adjuntos no llegan al PC). Protegen con hash de la base, respaldo fechado, confirmaciones `LISTA` y `DEPLOY`, y reemplazan solo el bloque de la etapa.

## Pendientes del usuario
- Revocar la clave antigua de Anthropic y fijar un tope mensual en console.anthropic.com.
- Restringir la API key de Google por dominio.
- Opción B (hoja privada + inicio de sesión): responder si todo el personal tiene cuenta Google, si existe una hoja de staging y si el consentimiento OAuth está «En producción».
- Lectura automática de correos Outlook (recordatorio programado para el 2026-12-07): ¿Outlook es Microsoft 365 y se abre en outlook.office.com? Opciones: carpeta + arrastrar varios .eml; lectura sin IA; botón con Microsoft Graph (requiere TI); reenvío a Gmail (no recomendado sin autorización de TI).

## Pendientes técnicos conocidos
- Backend: reCAPTCHA en el login del portal, token de sesión en vez de reenviar la clave, validar límite de 70 plantas y cupo en el servidor (requiere `Code.gs`).
- Portal y terreno: correcciones ya hechas (escape, SRI, credenciales demo) están en `terreno_portal_fix_20261129.zip`; falta confirmar dónde se publican.
- Otros: duplicados de `calcNextSol`, timeouts en llamadas a Apps Script.

## Reglas de la sesión
- Respuestas en español neutro, directas; marcar qué está verificado y qué no.
- No pedir ni mostrar secretos; los scripts los leen localmente.
- Windows/PowerShell: bloques con `Clear-Host`, variables al inicio, idempotentes, `LISTO` / `ERROR`.
