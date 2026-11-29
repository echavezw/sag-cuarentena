# Configuración (stage-config): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:1826-1957. Título «Configuración», subtítulo «Conexión a Google Sheets, preferencias y claves». Letra «C». Casi todo es HTML estático; solo se rellenan por JS `#recepcion-badge`, `#cmail-filas` y los resultados de diagnóstico.

## 1. Bloques (de arriba abajo; cada uno `.cfg-step`)
| N.° | Título | Controles (id · acción) |
|---|---|---|
| A | **Vista: mostrar registros desde el año** | `#cfg-anio-desde` (number 2000–2099) · «Guardar» `guardarAnioDesde()` (js/52:1011) |
| R | **Recepción de Solicitudes** | `#recepcion-badge` («● Abierta» fondo #e8f5e9, texto #2e7d32 / «● Cerrada» fondo #fce4ec, texto #c62828; `renderRecepcionBadge`, js/71:159) · «Abrir recepción» `setRecepcionSolicitudes(true)` · «Cerrar recepción» `setRecepcionSolicitudes(false)` · `#recepcion-result`. El estado vive en el portal (Apps Script `getRecepcion`), no en la hoja |
| E | **Correos internos SAG** (`#cmail-card`) | `#cmail-estado` · `#cmail-filas` (grilla, ver 2) · «Restablecer originales» `cmailRestablecer()` · «Guardar correos» `#cmail-guardar` → `cmailGuardar()` · `#cmail-msg` |
| 1 | **Google Sheets** | «Sheet ID» `#cfg-sheet-id` (placeholder de ejemplo) · «Anthropic API Key (documentos, opcional)» `#cfg-anthropic-key` (password, placeholder «sk-ant-…») · ocultos `#cfg-api-key`, `#cfg-oauth-id` · «Guardar configuracion» `guardarConfig()` · «Probar conexión» `testConexion()` · «Conectar con Google» `conectarGSheets()` · `#cfg-result` |
| — | Herramientas de diagnóstico (los títulos de estas tarjetas no los capturé: no verificado) | **Cubículo:** `#diag-cub` («ej. 7.5», mono) · «Diagnosticar» `diagnosticarCubiculo()` · `<pre id="diag-cub-result">` — **Duplicados por resolución:** `#dup-res` («N° Resolución», «ej. 942») · `#dup-anio` («Año», «ej. 2026») · «Escanear» `escanearDuplicadosResolucion()` · `#dup-scan-result` — **Fechas corruptas:** «Escanear Fechas Corruptas» `escanearFechasCorruptas()` · `#fechas-scan-result` — **Generador de hash:** «Nueva clave» `#hashgen-pass` (password, «Mínimo 6 caracteres», `genHashLive()`) · «Ver» `#hashgen-toggle` (`toggleHashVis()`) · «Copiar Hash» `copyHashResult()` · «Hash SHA-256 resultante» `#hashgen-result` · `#hashgen-copied` («copiado», verde `--ok`) |
## 2. Grilla «Correos internos SAG» (`cmailRender`, js/84-correos.js:179)
Una fila por tipo de correo (`CMAIL_FILAS`), con tres columnas de entrada: **Para** · **CC** · **Responder a** (`<input>` con `autocomplete=off`; solo lectura si el rol no edita; placeholders «correo@sag.gob.cl, otro@sag.gob.cl», «Sin copia»; donde no aplica se muestra texto gris «No aplica» o «El importador»). Filas: «Cambio de condiciones ambientales» (Para + CC) · «Pendientes de registro» (Para + CC) · «Aviso de SPS al importador» (Para fijo «El importador», CC propio) · «Avisos del portal a importadores» (Para fijo, CC, Responder a). Cada fila lleva un título (13 px, 600) y una nota (`sub`, gris) que nombra a una persona: en un rediseño conviene mostrarla como «[responsable]». Estado `#cmail-estado`: texto de la pestaña `CorreosSAG` (se crea al guardar si no existe).
## 3. Estados y avisos de pantalla
Resultados con color: verde `--ok` éxito, rojo `--err` error, gris `--g600` informativo (`#cmail-msg`, `#cfg-result`, `#recepcion-result`). Vacío/diagnóstico: cada herramienta escribe en su `<div>`/`<pre>` de resultado; sin resultado queda en blanco.

## 4. Comportamientos a conservar
Cada bloque guarda por separado; las claves (Anthropic) son `password`; el generador de hash calcula en vivo mientras se escribe y puede ocultar/mostrar; las herramientas de diagnóstico son de lectura salvo las de limpieza que piden confirmación (cuáles: no verificado).

## 5. Avisos laterales (sin corregir)
La clave de Anthropic se guarda en `localStorage` en claro y se envía desde el navegador. El generador de hash está pensado para crear filas de `Usuarios` a mano (SHA-256 sin sal). `#cfg-sheet-id` permite cambiar la hoja de datos desde la pantalla (el entorno de staging bloquea el ID de producción).

## 6. Código fuente
`js/71-portal-admin.js:159-170`
```js
function renderRecepcionBadge(abierta) {
  const badge = document.getElementById('recepcion-badge');
  if (!badge) return;
  if (abierta) {
    badge.textContent = '● Abierta';
    badge.style.background = '#e8f5e9';
    badge.style.color = '#2e7d32';
  } else {
    badge.textContent = '● Cerrada';
    badge.style.background = '#fce4ec';
    badge.style.color = '#c62828';
  }
```

`js/84-correos.js:179-202`
```js
function cmailRender() {
  const box = document.getElementById('cmail-filas'); if (!box) return;
  const edita = !(window._currentPerms && window._currentPerms.solo_consulta);
  const c = _cmailCfg || {};
  const lbl = 'font-size:12px;font-weight:600;color:var(--g600)';
  const sub = 'font-size:12px;color:var(--g400)';
  const def = function (k) { return CMAIL_DEF.find(function (x) { return x.k === k; }); };
  // Valor mostrado: lo guardado en la hoja o, si no hay, el original. «Avisos del portal» guardaba la copia en «Para» en la versión anterior.
  const valPara = function (k) { const f = c[k]; return f ? f.para : def(k).para; };
  const valCc = function (k) { const f = c[k]; if (!f) return def(k).cc; return f.cc || (def(k).paraEdit === false ? f.para : ''); };
  const input = function (id, v, ph) { return '<input id="' + id + '" value="' + _cmailEsc(v) + '" autocomplete="off" placeholder="' + ph + '"' + (edita ? '' : ' readonl…
  const fijo = function (t) { return '<div style="font-size:12px;color:var(--g400);padding-top:8px">' + _cmailEsc(t) + '</div>'; };
  let h = '<div style="display:grid;grid-template-columns:minmax(200px,1fr) minmax(220px,1.2fr) minmax(220px,1.2fr) minmax(200px,1fr);gap:10px 14px;align-items:start">' +
    '<div style="' + lbl + '">Aviso</div><div style="' + lbl + '">Para (destinatario principal)</div><div style="' + lbl + '">CC (con copia)</div><div style="' + lbl + '…
  CMAIL_FILAS.forEach(function (f) {
    h += '<div><div style="font-size:13px;font-weight:600;color:var(--ink,#0F172A)">' + _cmailEsc(f.t) + '</div>' +
      (f.nota ? '<div style="' + sub + '">' + _cmailEsc(f.nota) + '</div>' : '') + '</div>' +
      (f.para ? input('cmail-' + f.para + '-para', valPara(f.para), 'correo@sag.gob.cl, otro@sag.gob.cl') : fijo(f.paraFijo || 'No aplica')) +
      input('cmail-' + f.cc + '-cc', valCc(f.cc), 'Sin copia') +
      (f.resp ? input('cmail-' + f.resp + '-para', valPara(f.resp), 'correo@sag.gob.cl') : fijo('No aplica'));
  });
  box.innerHTML = h + '</div>';
  const st = document.getElementById('cmail-estado');
  if (st) st.textContent = _cmailEstado === 'sin_hoja' ? 'Se muestran las direcciones originales; la pestaña ' + CMAIL_TAB + ' se crea al guardar.'
```
