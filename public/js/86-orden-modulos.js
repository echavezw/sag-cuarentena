// ── Orden personalizado de las tarjetas del bloque «Módulos» de Inicio ──
// Modo «Ordenar módulos»: arrastrar o usar flechas. El orden se guarda por usuario en este navegador.
(function(){
  let editando = false, dragKey = null;
  const esc = s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const claveLS = ()=>'eca_inicio_orden_mod_' + String((window._currentUser||{}).user || '').toLowerCase();
  const grid = ()=>document.getElementById('ih-cgrid');
  const tiles = ()=>Array.from((grid()||{children:[]}).children).filter(t=>t.classList && t.classList.contains('ih-tile'));
  function keyDe(t){
    if(t.dataset.k) return t.dataset.k;
    const oc = t.getAttribute('onclick') || '';
    let m = oc.match(/abrirDesdeInicio\('([^']+)'\)/);
    let k = m ? m[1] : (/_ihHojaTerreno/.test(oc) ? 'hoja' : 'lock:' + ((t.querySelector('b')||{}).textContent || '').trim());
    t.dataset.k = k; return k;
  }
  function cargar(){ try { const a = JSON.parse(localStorage.getItem(claveLS()) || '[]'); return Array.isArray(a) ? a : []; } catch(e){ return []; } }
  function guardar(a){ try { localStorage.setItem(claveLS(), JSON.stringify(a)); } catch(e){} }
  function ordenActual(){ return tiles().map(keyDe); }
  function reordenar(keys){
    const g = grid(); if(!g) return;
    const mapa = {}; tiles().forEach(t=>{ mapa[keyDe(t)] = t; });
    const usados = new Set();
    keys.forEach(k=>{ if(mapa[k] && !usados.has(k)){ g.appendChild(mapa[k]); usados.add(k); } });
    tiles().forEach(t=>{ if(!usados.has(keyDe(t))) g.appendChild(t); });
  }
  function estilos(){
    if(document.getElementById('ih-ord-css')) return;
    const s = document.createElement('style'); s.id = 'ih-ord-css';
    s.textContent = '#ihb-modulos .ih-mods{position:relative}'
      + '.ih-ord-bar{position:absolute;top:8px;right:10px;display:flex;gap:6px;align-items:center}'
      + '#ih-cgrid.ord .ih-tile{position:relative;border:1px dashed #006cb8;padding-left:26px;cursor:grab}'
      + '#ih-cgrid.ord .ih-tile .ord-gp{position:absolute;left:6px;top:50%;transform:translateY(-50%);width:14px;height:14px;color:#006cb8}'
      + '#ih-cgrid.ord .ih-tile .ord-ar{position:absolute;right:6px;top:6px;display:flex;gap:2px}'
      + '#ih-cgrid.ord .ih-tile .ord-ar button{width:18px;height:18px;padding:0;border:1px solid #B8C4D0;border-radius:4px;background:#fff;color:#005691;cursor:pointer;line-height:0}'
      + '#ih-cgrid.ord .ih-tile .ord-ar svg{width:12px;height:12px}'
      + '#ih-cgrid.ord .ih-tile.ord-drag{background:#E6F1FB;border-style:solid;opacity:.7}'
      + '#ih-cgrid.ord .ih-tile.ord-ia::before,#ih-cgrid.ord .ih-tile.ord-id::after{content:"";position:absolute;top:0;bottom:0;width:3px;border-radius:2px;background:#005691}'
      + '#ih-cgrid.ord .ih-tile.ord-ia::before{left:-5px}#ih-cgrid.ord .ih-tile.ord-id::after{right:-5px}';
    document.head.appendChild(s);
  }
  function barra(){
    const sec = document.querySelector('#ihb-modulos .ih-mods'); if(!sec) return;
    let b = sec.querySelector('.ih-ord-bar');
    if(!b){ b = document.createElement('div'); b.className = 'ih-ord-bar'; sec.appendChild(b); }
    b.innerHTML = editando
      ? '<button type="button" class="btn btn-gh btn-sm" onclick="_ordRestablecer()" title="Volver al orden original">Restablecer orden</button><button type="button" class="btn btn-nv btn-sm" onclick="_ordEditar(false)">Listo</button>'
      : '<button type="button" class="btn btn-gh btn-sm" onclick="_ordEditar(true)" title="Cambiar el orden de los módulos">Ordenar módulos</button>';
  }
  function decorar(){
    const g = grid(); if(!g) return;
    g.classList.toggle('ord', editando);
    const ico = n=>'<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
    tiles().forEach(t=>{
      t.querySelectorAll('.ord-gp,.ord-ar').forEach(x=>x.remove());
      t.draggable = editando;
      if(!editando) return;
      const k = keyDe(t);
      t.insertAdjacentHTML('beforeend', '<span class="ord-gp">' + ico('grip') + '</span>'
        + '<span class="ord-ar"><button type="button" title="Subir" aria-label="Subir" onclick="_ordPaso(\'' + esc(k).replace(/'/g,"\\'") + '\',-1);event.stopPropagation()">' + ico('chev-u') + '</button>'
        + '<button type="button" title="Bajar" aria-label="Bajar" onclick="_ordPaso(\'' + esc(k).replace(/'/g,"\\'") + '\',1);event.stopPropagation()">' + ico('chev-d') + '</button></span>');
    });
    barra();
  }
  window._ordEditar = function(on){
    if(on && window._ihEnEdicion && typeof _ihEditar === 'function') _ihEditar(false);
    editando = !!on; decorar();
  };
  window._ordPaso = function(k, d){
    const a = ordenActual(), i = a.indexOf(k), j = i + d;
    if(i < 0 || j < 0 || j >= a.length) return;
    a.splice(j, 0, a.splice(i, 1)[0]);
    reordenar(a); guardar(a); decorar();
  };
  window._ordRestablecer = function(){
    const g = grid(); let orig = [];
    try { orig = JSON.parse(g.dataset.orig || '[]'); } catch(e){}
    reordenar(orig); try { localStorage.removeItem(claveLS()); } catch(e){}
    decorar();
    if(typeof setS === 'function') setS('Orden de módulos restablecido.', 'ok');
  };
  function ligar(){
    const g = grid(); if(!g || g.dataset.ordLig) return; g.dataset.ordLig = '1';
    g.addEventListener('click', e=>{ if(editando && e.target.closest('.ih-tile')){ if(!e.target.closest('.ord-ar')){ e.preventDefault(); e.stopPropagation(); } } }, true);
    g.addEventListener('dragstart', e=>{
      const t = e.target.closest && e.target.closest('.ih-tile'); if(!editando || !t) return;
      e.stopPropagation(); dragKey = keyDe(t); t.classList.add('ord-drag');
      try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragKey); } catch(er){}
    });
    g.addEventListener('dragover', e=>{
      if(!editando || dragKey === null) return; e.preventDefault(); e.stopPropagation();
      tiles().forEach(x=>x.classList.remove('ord-ia','ord-id'));
      const t = e.target.closest && e.target.closest('.ih-tile'); if(!t || keyDe(t) === dragKey) return;
      const r = t.getBoundingClientRect(); t.classList.add(e.clientX > r.left + r.width/2 ? 'ord-id' : 'ord-ia');
    });
    g.addEventListener('drop', e=>{
      if(!editando || dragKey === null) return; e.preventDefault(); e.stopPropagation();
      const t = e.target.closest && e.target.closest('.ih-tile'), k = dragKey; dragKey = null;
      if(t && keyDe(t) !== k){
        const r = t.getBoundingClientRect(), desp = e.clientX > r.left + r.width/2;
        const a = ordenActual().filter(x=>x !== k), i = a.indexOf(keyDe(t));
        a.splice(desp ? i + 1 : i, 0, k); reordenar(a); guardar(a);
      }
      decorar();
    });
    g.addEventListener('dragend', ()=>{ dragKey = null; tiles().forEach(x=>x.classList.remove('ord-drag','ord-ia','ord-id')); });
  }
  const _mostrar = window.mostrarInicio;
  window.mostrarInicio = function(){
    const r = _mostrar ? _mostrar.apply(this, arguments) : undefined;
    try {
      estilos(); editando = false; dragKey = null;
      const g = grid();
      if(g){ ligar(); g.dataset.orig = JSON.stringify(ordenActual()); const s = cargar(); if(s.length) reordenar(s); decorar(); }
    } catch(e){ console.warn('Orden de módulos', e); }
    return r;
  };
})();
