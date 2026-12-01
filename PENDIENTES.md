# Pendientes

## Pago del análisis anterior en hoja de terreno y Análisis
- Mockup: `mockups/mockup_pago_analisis.html` (pendiente de aprobación).
- Regla propuesta: pagado = «Fecha pago análisis» ingresada en análisis anteriores del mismo registro; si hay pendiente, se bloquea la toma de muestra.
- Decidido: columna nueva «Fecha pago análisis» al final de CANONICAL_HEADERS y del Sheet.
- Implementar en hoja de terreno, programación y Análisis (Seguimiento de muestreo).

## Cuadro de muestreo y condiciones ambientales por tipo de análisis
- Incluido en el mockup (pantalla 3). Mínimo de días por tipo ya existe en `MIN_COND` (V:60, H:30, B:30/15, F:30, N:30, E:15).
- Falta definir por tipo: tejido a muestrear, N° de plantas por muestra, temperatura/fotoperiodo y técnica.

## Capacidad › Detalle por cubículo: solicitud de cambio aparece como no solicitada
Hallazgos sobre la versión desplegada (workers.dev, archivos js/*.js). No verificado con la planilla real. El repo de GitHub está desactualizado (monolito antiguo): no usarlo como fuente.
1. `js/80-inicio.js:764`: toma la `Cond Ambiental Solicitada` de la primera fila con valor (`break`). La columna solo se escribe en las filas del análisis solicitado, así que otras filas pueden tener valores viejos. Corregir: usar la solicitud más reciente que coincida con el análisis que toca (como ya hace el badge de Etapa IV en `js/43-cond-ambiental.js`).
2. `js/10-core.js:1528`: la recarga post-guardado no incluye `condSolicitada`; el siguiente Guardar escribe vacío (`js/40-calendar.js:523`) y borra la marca.
3. Capacidad no lee la hoja `CambiosCondicionAmbiental` (guarda todas las solicitudes). Usarla como respaldo.
4. Alerta «CCAA vencida sin registrar» y Etapa IV: revisar que muestren «Solicitada».
- Caso a comprobar: Res. 9356 y 9358 (cubículos 6.2 y 6.6): ¿existe la solicitud en `CambiosCondicionAmbiental`?
- Entrega: archivos completos en .zip con SHA-256 y script PowerShell de deploy (wrangler) desde el PC del trabajo, partiendo de `cf-deploy\public`.
- **Bloqueado:** el deploy requiere el PC del trabajo. Hacerlo allí.

## Revisar el mockup de pago contra módulos existentes
La versión desplegada ya tiene `js/60-core-bloqueante.js` (bloquea TDM y SPS si falta CORE en un análisis anterior) y `js/92-sps-sin-pago.js` (alerta a los 15 días sin CORE). Ajustar `mockups/mockup_pago_analisis.html` contra eso antes de pasarlo al chat de diseño.

## Cambios de diseño entregados por el chat de diseño
- Pendiente de recibir. Al llegar: revisarlos contra la versión desplegada (workers.dev, `js/*.js` y `css/*.css`) y no contra el repo de GitHub, que está desactualizado.
- Aplicar junto con los demás pendientes en un solo deploy desde el PC del trabajo, para evitar choques entre cambios.

## Estado al 01-12-2026 (tarde)
- Hecho y desplegado: corrección de Capacidad (solicitudes de cambio), entrega parcial en Capacidad, y los 3 cambios del chat de diseño (pago, cuadro de muestreo, mensajes).
- Regla del chat de diseño: partir siempre de la versión desplegada; no revertir `setS` → `window._setSNuevo` en `js/10-core.js`; columnas nuevas al final de `CANONICAL_HEADERS` (hoy la última es «Fecha pago análisis», posición 122).
- Por hacer: probar los cambios en el navegador; llenar la pestaña «CuadroMuestreo» del Sheet (tejido, N° de plantas, temperatura, técnica); sacar los respaldos `.bak` de `public\` (se publican en el sitio); rotar el token de administrador y restringir la API key por dominio; `Code.gs` para revisar el backend.

## Revisión de Code.gs (01-12-2026, sobre el texto pegado en el chat)
Críticos (verificados leyendo el código; no probados contra el Apps Script desplegado):
1. `CONFIG.ADMIN_TOKEN` es idéntico al `_ADMIN_TOKEN` público de `js/71-portal-admin.js`: las acciones de administrador están abiertas a cualquiera que lea el JS del sitio (crearAcceso devuelve la clave provisoria, listarAccesos, eliminarAcceso, getSeguimiento con verComoRut, listarTramites, aprobar/rechazar/anular que envían correos, setRecepcion, habilitarEnvio).
2. `verifyRecaptcha_` devuelve `true` («TEMPORAL»): sin captcha en solicitarAcceso (envía correo a SAG) y en enviarSolicitud.
3. Se pegaron en el chat ADMIN_TOKEN, SEG_TOKEN_PRUEBA y la clave secreta de reCAPTCHA: rotarlas.
Otros: PDFs de solicitudes y timbres con enlace público («cualquiera con el enlace»); claves de importadores con SHA-256 sin sal; clave provisoria con Math.random; `doPost` envía acciones desconocidas a enviarSolicitud_; doPost referencia extraerActividadVoz_, buscarImportadorPorFolio_ y guardarActividadVoz_, que no están en el archivo pegado (¿otro .gs?).
Plan propuesto: reemplazar el token estático por validación del token de Google del usuario (lista de usuarios autorizados en el Sheet) en Code.gs + frontend; reactivar reCAPTCHA; rotar secretos.
