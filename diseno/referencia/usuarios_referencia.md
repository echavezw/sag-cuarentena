# Usuarios (stage-usuarios): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. Stage en index_v2.html:1585-1609; JS en js/03-extraccion.js (`recargarUsuarios` :492, `crearUsuario`, `toggleUsuarioActivo`). Título «Gestionar Usuarios», subtítulo «Crear, editar y desactivar cuentas de acceso». Letra «U». Visible según el permiso del rol (existe `Gestionar_Usuarios`; que sea ese el que lo controla: inferido).

## 1. Estructura
Cabecera: «Actualizar» → `recargarUsuarios()`. Dos bloques: **formulario de alta** y **tabla de usuarios** (`#usuarios-table`, `#usuarios-tbody`). Mensajes de resultado en `#usuarios-result` (12 px).

## 2. Formulario de alta
| Campo | Control | id | Detalle |
|---|---|---|---|
| Usuario | input texto | `nu-user` | placeholder «ej. jperez»; se guarda en minúsculas |
| Clave | input `password` | `nu-pass` | placeholder «Mínimo 6 caracteres» |
| Rol | select | `nu-rol` | `usuario_basico`, `consulta`, `admin` |
| (botón) | «+ Crear» | — | `crearUsuario()` |
`crearUsuario`: valida usuario y clave («Complete usuario y clave.», «La clave debe tener mínimo 6 caracteres.»), calcula el SHA-256 de la clave **en el navegador** y agrega a la hoja `Usuarios` la fila `[usuario, hash, rol, 'SI']`. Mensajes: «Creando…» (gris) → «Usuario "x" creado correctamente.» (verde `--ok`) o «Error: …» (rojo `--err`).

## 3. Tabla (`recargarUsuarios`)
| Encabezado | Contenido | Hoja `Usuarios` |
|---|---|---|
| Usuario | texto, fuente mono | Usuario |
| Rol | texto plano (no es editable) | Rol |
| Activo | insignia: «Activo» `badge-ok` / «Inactivo» `badge-err` | Activo (`SI`/`NO`) |
| Acciones | botón `btn btn-gh btn-sm` «Desactivar» o «Activar» → `toggleUsuarioActivo(fila, nuevoEstado)` | escribe `SI`/`NO` en la columna Activo |
Estados: «Cargando…» y «Sin usuarios o pestaña no encontrada.» (fila única, `colspan=4`, centrada, gris). No hay filtro, búsqueda, edición de rol ni cambio de clave en esta pantalla (el subtítulo habla de «editar», pero lo único editable es activar o desactivar).

## 4. Permisos por rol (no se editan aquí)
Los permisos viven en la hoja `Roles` (columnas `Ver_Panel`, `Ver_Busqueda`, `Ver_Alertas`, `Editar_E1`…`Editar_E7`, `Ver_Config`, `Eliminar_Reg`, `Gestionar_Usuarios`, `Solo_Consulta`), leídas por `loadPermsForRole`; si el rol no tiene fila se usan valores por defecto del código (`DEFAULT_PERMS`).

## 5. Comportamientos a conservar
Alta con clave mínima de 6 caracteres; activar y desactivar sin borrar; recarga después de cada cambio; el hash nunca se muestra (el generador de hash de Configuración sí lo muestra).

## 6. Avisos laterales (sin corregir)
Las claves se guardan como SHA-256 sin sal en una hoja que la app lee con la API key: hoy la hoja es pública por enlace (medida temporal). El login se valida en el navegador (ver auditoría de seguridad).

## 7. Código fuente
`js/03-extraccion.js:502-519`
```js
  const iUser=hdr.indexOf('Usuario'), iRol=hdr.indexOf('Rol'), iActivo=hdr.indexOf('Activo');
  tbody.innerHTML = '';
  rows.slice(1).forEach((r, idx) => {
    if(!r[iUser]) return;
    const tr = document.createElement('tr');
    const tdU = document.createElement('td'); tdU.style.fontFamily='var(--mono)'; tdU.textContent=r[iUser]||'';
    const tdR = document.createElement('td'); tdR.textContent=r[iRol]||'';
    const tdA = document.createElement('td');
    const activo = String(r[iActivo]||'').trim().toUpperCase()==='SI';
    const badge = document.createElement('span');
    badge.className = 'badge ' + (activo?'badge-ok':'badge-err');
    badge.textContent = activo?'Activo':'Inactivo';
    tdA.appendChild(badge);
    const tdAcc = document.createElement('td');
    const btnToggle = document.createElement('button');
    btnToggle.className = 'btn btn-gh btn-sm';
    btnToggle.textContent = activo ? 'Desactivar' : 'Activar';
    btnToggle.onclick = () => toggleUsuarioActivo(idx+2, !activo);
```
