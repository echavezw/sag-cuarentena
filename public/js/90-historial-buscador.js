// ══════════════════════════════════════════════════════════════════════
//  HISTORIAL COMPLETO desde Inicio — tarjeta «Historial completo»
//  Buscador con lista desplegable por N° de resolución, solicitud o
//  importador. Al elegir un registro abre el historial (js/89), desde donde
//  se descarga a Excel o se imprime.
// ══════════════════════════════════════════════════════════════════════
(function(){
'use strict';
const S = x => String(x == null ? '' : x).trim();
const esc = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm = x => S(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const dmy = iso => iso ? iso.split('-').reverse().join('-') : '';
let _lista = [], _vis = [], _sel = 0;

function construir(){
  const m = new Map();
  (gsData || []).forEach(r => {
    const res = S(r['Res.']), sol = S(r['Solicitud']);
    if(!res && !sol) return;
    const yr = res ? fmtD(r['Fecha Res.'] || '').substring(0, 4) : '';
    const key = res ? res + '|' + yr : '|sol:' + sol;
    let e = m.get(key);
    if(!e){
      e = { res, yr, sol, imp:S(r['Importador']), f:fmtD(r['Fecha Res.'] || r['Fecha Solicitud'] || '') };
      m.set(key, e);
    } else {
      if(!e.imp) e.imp = S(r['Importador']);
      if(!e.sol) e.sol = sol;
    }
  });
  _lista = Array.from(m.values()).map(e => {
    e.txt = norm([e.res ? 'res ' + e.res : '', e.yr, e.sol ? 'sol ' + e.sol : '', e.imp].join(' '));
    return e;
  }).sort((a, b) => String(b.f).localeCompare(String(a.f)) || (parseInt(b.res || b.sol, 10) || 0) - (parseInt(a.res || a.sol, 10) || 0));
}

function filtrar(q){
  const t = norm(q).split(/\s+/).filter(Boolean);
  let l = t.length ? _lista.filter(e => t.every(w => e.txt.indexOf(w) >= 0)) : _lista;
  // Coincidencia exacta de N° de resolución o solicitud primero
  const nq = S(q).replace(/\D/g, '');
  if(nq && t.length === 1) l = l.slice().sort((a, b) => ((b.res === nq || b.sol === nq) ? 1 : 0) - ((a.res === nq || a.sol === nq) ? 1 : 0));
  return l;
}

function pintar(){
  const box = document.getElementById('hb-lista'); if(!box) return;
  const q = (document.getElementById('hb-q') || {}).value || '';
  const todos = filtrar(q);
  _vis = todos.slice(0, 40);
  if(_sel >= _vis.length) _sel = Math.max(0, _vis.length - 1);
  const cnt = document.getElementById('hb-cnt');
  if(cnt) cnt.textContent = todos.length ? (todos.length > 40 ? '40 de ' + todos.length + ' registros · afine la búsqueda' : todos.length + ' registro' + (todos.length === 1 ? '' : 's')) : '';
  box.innerHTML = _vis.length ? _vis.map((e, i) =>
    '<div class="hb-it' + (i === _sel ? ' on' : '') + '" role="option" onmousedown="_hbElegir(' + i + ')" onmousemove="_hbSel(' + i + ')">' +
      '<b class="m">' + (e.res ? 'Res. ' + esc(e.res) + (e.yr ? '/' + esc(e.yr) : '') : 'Sin resolución') + '</b>' +
      '<span class="m">' + (e.sol ? 'Sol. ' + esc(e.sol) : '') + '</span>' +
      '<span class="hb-imp">' + esc(e.imp || '—') + '</span>' +
      '<span class="m hb-f">' + esc(dmy(e.f)) + '</span></div>').join('')
    : '<div class="hb-vacio">No hay registros que coincidan.</div>';
}
window._hbSel = function(i){ if(i === _sel) return; _sel = i; document.querySelectorAll('#hb-lista .hb-it').forEach((n, k) => n.classList.toggle('on', k === i)); };
window._hbElegir = function(i){
  const e = _vis[i]; if(!e) return;
  cerrarModal();
  setTimeout(() => abrirHistorialCompleto(e.res, e.yr, e.sol), 30);
};
function tecla(ev){
  if(ev.key === 'ArrowDown' || ev.key === 'ArrowUp'){
    ev.preventDefault();
    _sel = Math.min(Math.max(0, _sel + (ev.key === 'ArrowDown' ? 1 : -1)), Math.max(0, _vis.length - 1));
    document.querySelectorAll('#hb-lista .hb-it').forEach((n, k) => { n.classList.toggle('on', k === _sel); if(k === _sel) n.scrollIntoView({ block:'nearest' }); });
  } else if(ev.key === 'Enter'){ ev.preventDefault(); window._hbElegir(_sel); }
}

window.abrirBuscadorHistorial = function(){
  if(!(gsData || []).length){ if(typeof setS === 'function') setS('Los datos aún no cargan. Intente en unos segundos.', 'warn'); return; }
  construir(); _sel = 0;
  abrirModal('<div class="hb" style="max-width:700px">' +
    '<div class="hb-ayuda">Escriba el N° de resolución, el N° de solicitud o parte del nombre del importador, y elija el registro. Luego podrá descargar el historial en Excel o imprimirlo.</div>' +
    '<input id="hb-q" type="text" autocomplete="off" placeholder="Ej.: 1165 · 253 · S&W · Viveros Asociados" aria-label="Buscar resolución, solicitud o importador">' +
    '<div class="hb-cnt" id="hb-cnt"></div>' +
    '<div class="hb-lista" id="hb-lista" role="listbox"></div></div>',
    { tituloHtml:'Historial completo', sub:'Resolución o importador' });
  const q = document.getElementById('hb-q');
  q.addEventListener('input', () => { _sel = 0; pintar(); });
  q.addEventListener('keydown', tecla);
  pintar();
  setTimeout(() => { try { q.focus(); } catch(e){} }, 60);
};
})();
