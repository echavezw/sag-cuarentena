# Inicio (`#inicio-home`): referencia
Producción `public/` 2026-11-29. Solo lectura, sin datos reales. HTML: index_v2.html:2166-2205 (bloque «INICIO v3a»); JS: js/80-inicio.js (bloques y franja), js/82-pendientes-registro.js:195-245 (módulos y etapas), js/86-orden-modulos.js (orden de módulos), css/inicio.css. Todo se pinta con JavaScript: en el kit estático salen vacíos.

## 1. Estructura
`#inicio-home` > `#ih-scale` > `.ih-band` (barra superior + hero) · `.ih-body` (`#ih-cfg`, `#ih-lay`, `#ih-pool`) · `.ih-foot` (3 líneas institucionales).
- **Barra** `.ih-bar`: logo `#ih-logo`, título «Base de Datos / Estación de Cuarentena Agrícola», usuario `.ih-user`: selector «Tema» `#ih-tema` (Actual / glassy; por usuario en localStorage), avatar `#ih-av` (iniciales) y nombre `#ih-uname`.
- **Hero** `.ih-hero`: saludo `#ih-hi`, fecha `#ih-date` y reloj `#ih-clock` (HH:MM:SS), buscador `.ih-srch` (`#ih-q`, `_ihBuscar()`), chips `#ih-chips` (`_ihChipsHtml`) y píldora `#ih-pill` («{rol} · **n de m** módulos»).
- **Zonas**: `#ih-lay` contiene `aside#ih-zside` (barra lateral) y `div#ih-zmain` (principal); ambas aceptan arrastrar y soltar (`_ihDragOver`, `_ihDrop`). `#ih-pool` guarda los bloques `.ih-blk#ihb-<id>` (cada uno con `.ih-btool` y una `<section>`), que `_ihLayoutRender` coloca en la zona que corresponda.

## 2. Bloques (`_IH_BLOQUES`, js/80:388; `lado:true` = puede ir en la barra lateral)
| id | Título | Contenedor | Lo pinta |
|---|---|---|---|
| kpis | Indicadores de hoy («Hoy en la estación») | `#ih-hoy` | `_ihHoyRender` (js/80:601) |
| etapas | Etapas del proceso | `.ih-et` (`#ih-mgrid`) | js/82:239-243 |
| tareas | Qué hacer hoy | `#ih-tareas` | `_ihTareasHtml` (js/80:120) |
| capacidad | Capacidad de cubículos | `#ih-cap` | `_ihCapHtml` (js/80:346) |
| semana | Muestreos (2 semanas) | `#ih-semana` | `_ihSemanaHtml` (js/80:167) |
| pendientes | Pendientes | `#ih-pend` | `_ihPendHtml` (js/80:294) |
| recientes | Seguir trabajando | `#ih-rec` | `_ihRecHtml` (js/80:183) |
| modulos | Módulos | `#ih-cgrid` (`.ih-tiles`) | js/82:237 |

## 3. Franja «Hoy en la estación» (`#ih-hoy.ih-hoy`)
Encabezado `.ih-hoy-h`: `.ih-lbl` «Hoy en la estación» + `.ih-hoy-nota` «Cada cifra abre el módulo ya filtrado» + un botón. Luego una tarjeta `button.ih-hoy-c` por indicador (rótulo `.l`, cifra `.n` con color, subtexto `.s`; borde izquierdo de 4 px del mismo color; se omite si el rol no tiene acceso al módulo):
| Rótulo | Subtexto | Color (normal / alerta) | Abre |
|---|---|---|---|
| Material por recibir | «N con fecha de ingreso pasada» / «Alertas · recepción» | #005691 / #B45309 | `_ihIr('recep')` |
| A muestrear (7 días) | Seguimiento | #005691 | `prox7` |
| Vencidos | Seguimiento · muestreo y CCAA | #005691 / #C81E24 | `venc` |
| Cubículos libres (cifra «/ cap») | Capacidad | #005691 / #C81E24 si < umbral | `cap` |
| Pendientes de registro | «Injert. n · Brot. 1: n · Brot. 2: n» | #005691 | `pend` |
| Fuera de condición | «N cambian en 7 días» | #005691 / #C81E24 | `cond` |
| SPS sin CORE | Bitácora · Muestreos | #005691 / #B45309 | `sps` |
| SPS sin aviso | «Cupón por enviar · n de estadía» | #005691 / #B45309 | `aviso` |
| Análisis complementarios (solo si > 0) | Variedades sin muestrear | #B45309 | `compl` |
Cifra ausente = «—». Si ningún indicador está permitido, la franja queda `hidden`.

## 4. Otros bloques
- **Qué hacer hoy**: hasta 7 `.ih-task` ordenadas por urgencia, cada una con punto `.ih-dot` de color (rojo #C81E24 = vence, ámbar #B45309 = atención, azul #006cb8 = por registrar), texto `.t`, subtexto `.s` y botón («Abrir», «Ver»). Orígenes: muestreos vencidos (3 más «n más»), cubículos fuera de condición, recepciones atrasadas, SPS sin CORE, SPS sin aviso, complementarios, pendientes de registro. Vacío: «✓ Sin tareas urgentes por ahora.»
- **Muestreos · esta semana y la siguiente**: botón «Hoja de terreno»; dos `.ih-wk` (la segunda con clase `sig`), cada una con cabecera `.ih-wkh` (título, rango «D–D mes», «· n muestreos») y grilla `.ih-week` por día (`_ihSemCols`).
- **Pendientes · por registro**: chips por tipo (`_IH_PEND_TIPOS`: Muestreo hoy o vencido, Generar SPS, SPS sin CORE, Muestra sin envío, Sin resultado (+30 días), Fecha de injertación, Brotación 1 y 2; severidad r/a/b), «Elegir pendientes» abre una lista de casillas «Mostrar en Pendientes:» + «Listo» (se guarda por usuario; por defecto: muestreo, sps, core, envio); tabla Registro · Importador · Cub. · Pendiente · Desde («· n d»); «Ver todos» / «Ver menos».
- **Seguir trabajando · avance de registros** («últimos abiertos»): tabla Registro · Importador · Etapa · Avance (`.ih-pbar` + `.ih-pct`) · Próximo hito (con «vencido dd-mm»). Vacío: «Los registros que abra aparecerán aquí con su avance.» (lista en localStorage `eca_recientes`).
- **Capacidad de cubículos** (`#ih-cap`): resumen con KPIs «Libres hoy», «Por llegar», «Mínimo proyectado», botón «Abrir Capacidad», y dos tablas `.cap-tbl`: «Próximas liberaciones» y «Solicitudes por llegar».
- **Etapas del proceso**: `button.ih-e` con `<i>` número romano, `<b>` nombre y `<small>` descripción; sin acceso → `.ih-e.lock` «Sin acceso». **Módulos**: `button.ih-tile` con `<b>`, `<small>` y, si corresponde, insignia `.ih-badge` (alertas, trámites pendientes); `.ih-tile.lock` «Sin acceso»; tiles especiales «Hoja de terreno» e «Historial» (`ih-tile-hoja`).

## 5. Modo edición y comportamientos a conservar
`_ihEditar(on)` muestra herramientas `.ih-btool` en cada bloque: mover entre zonas (arrastrar), subir/bajar (`_ihPaso`), ancho (`_IH_ANCHOS`: 12 Completo, 8 2/3, 7 7/12, 6 1/2, 5 5/12, 4 1/3), ocultar/mostrar. Presets (`_IH_PRESETS`): **E2 «Barra lateral»** (lateral: etapas, módulos; principal: kpis 12, capacidad 12, tareas 5, semana 7, pendientes 12, recientes 12) y **E1 «Etapas bajo indicadores»**. El diseño se guarda por usuario (`eca_inicio_layout_<usuario>`). Reloj en vivo; cada cifra navega al módulo filtrado; escala `#ih-scale` (`_ihFit`).

## 6. Código fuente
`js/80-inicio.js:388-402`
```js
const _IH_BLOQUES = {
  kpis:      { t:'Indicadores de hoy',      lado:true  },
  etapas:    { t:'Etapas del proceso',      lado:true  },
  tareas:    { t:'Qué hacer hoy',           lado:true  },
  capacidad: { t:'Capacidad de cubículos',  lado:false },
  semana:    { t:'Muestreos (2 semanas)',   lado:false },
  pendientes:{ t:'Pendientes',              lado:false },
  recientes: { t:'Seguir trabajando',       lado:false },
  modulos:   { t:'Módulos',                 lado:true  }
};
const _IH_PRESETS = {
  E2: { n:'Barra lateral', side:['etapas','modulos'], main:[{id:'kpis',w:12},{id:'capacidad',w:12},{id:'tareas',w:5},{id:'semana',w:7},{id:'pendiente…
  E1: { n:'Etapas bajo indicadores', side:[], main:[{id:'kpis',w:12},{id:'capacidad',w:12},{id:'etapas',w:12},{id:'tareas',w:5},{id:'semana',w:7},{id…
};
const _IH_ANCHOS = [[12,'Completo'],[8,'2/3'],[7,'7/12'],[6,'1/2'],[5,'5/12'],[4,'1/3']];
```

`js/80-inicio.js:611-628`
```js
      ? `<button type="button" class="ih-hoy-c" style="border-left-color:${color}" onclick="${accion}"><span class="l">${lbl}</span><span class="n" style="color:${color}…
    const cards =
      card(ok('alerts'), "_ihIr('recep')", 'Material por recibir', d.recep, d.recepVenc ? d.recepVenc+' con fecha de ingreso pasada' : 'Alertas · recepción', d.recepVenc…
      card(ok('seguimiento'), "_ihIr('prox7')", 'A muestrear (7 días)', d.prox7, 'Seguimiento', '#005691') +
      card(ok('seguimiento'), "_ihIr('venc')", 'Vencidos', d.venc, 'Seguimiento · muestreo y CCAA', d.venc ? '#C81E24' : '#005691') +
      card(ok('capacidad'), "_ihIr('cap')", 'Cubículos libres', d.libres, 'Capacidad', (d.libres!==undefined && d.umb!==undefined && d.libres < d.umb) ? '#C81E24' : '#00…
      card(ok('seguimiento'), "_ihIr('pend')", 'Pendientes de registro', d.pend, d.pend ? `Injert. ${n(d.pendInj)} · Brot. 1: ${n(d.pendR1)} · Brot. 2: ${n(d.pendR2)}` :…
      card(ok('capacidad'), "_ihIr('cond')", 'Fuera de condición', d.condMal, d.condProx ? d.condProx+' cambian en 7 días' : 'Capacidad · condición ambiental', d.condMal…
      card(ok('bitacora'), "_ihIr('sps')", 'SPS sin CORE', d.sps, 'Bitácora · Muestreos', d.sps ? '#B45309' : '#005691') +
      card(ok('bitacora'), "_ihIr('aviso')", 'SPS sin aviso', d.spsAviso, d.spsAvisoEst ? 'Cupón por enviar · ' + d.spsAvisoEst + ' de estadía' : 'Cupón por enviar · Bit…
      card(ok('seguimiento') && d.compl > 0, "_ihIr('compl')", 'Análisis complementarios', d.compl, 'Variedades sin muestrear', '#B45309');
    if(!cards){ box.hidden = true; return; }
    box.innerHTML = `<div class="ih-hoy-h"><span class="ih-lbl">Hoy en la estación</span><span class="ih-hoy-nota">Cada cifra abre el módulo ya filtrado</span><button ty…
    box.hidden = false;
    setTimeout(()=>{ try { const c = document.getElementById('pth-cont'); if(c){ const n = pthTotal(); c.textContent = n ? '· ' + n : ''; } } catch(e){} try { _pthAuto()…
    try { _ihPaneles(d); } catch(e){}
    try { if(typeof window._ihFit==='function') window._ihFit(); } catch(e){}
  }, 60);
```
