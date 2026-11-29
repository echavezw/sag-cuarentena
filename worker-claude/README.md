# Proxy de Claude (Cloudflare Worker)

Reemplaza el uso directo de la API de Anthropic desde el navegador. La clave vive solo como secreto del Worker.

- Acepta POST con `Authorization: Bearer <access token de Google>` desde los orígenes de `ALLOWED_ORIGINS`.
- Verifica con Google que el token es de la app (`OAUTH_CLIENT_ID`) y que tiene acceso a alguna planilla de `SHEET_IDS`.
- Solo reenvía `model`, `max_tokens` (tope 8000), `messages`, `system`, `temperature`; modelos de `MODELOS_PERMITIDOS`.
- Límite: 40 solicitudes por usuario cada 10 minutos (por instancia del Worker; es un freno, no una cuota exacta). Tope de 20 MB por solicitud.

Despliegue: `wrangler secret put ANTHROPIC_API_KEY` y luego `wrangler deploy`.
