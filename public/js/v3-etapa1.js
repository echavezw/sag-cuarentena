// Panel de resumen de la Etapa I (rediseño v3): refleja campos del formulario.
// Solo lee valores y escribe con textContent; no modifica datos ni lógica existente.
(function(){
  function g(id){ var e=document.getElementById(id); return e ? String(e.value||'').trim() : ''; }
  function fecha(iso){ var p=String(iso).split('-'); return p.length===3 && p[0].length===4 ? p[2]+'-'+p[1]+'-'+p[0] : (iso||''); }
  function set(id, txt){ var e=document.getElementById(id); if(e && e.textContent!==txt) e.textContent=txt; }
  function v3SolResumen(){
    set('v3-sum-nsol', g('f1-nsol') ? 'Sol. '+g('f1-nsol') : '—');
    set('v3-sum-imp', g('f1-imp') || '—');
    set('v3-sum-rec', fecha(g('f1-fech-rec')) || '—');
    set('v3-sum-pais', g('f1-pais') || '—');
    var w=document.getElementById('f1-timbre-wrap'), t=document.getElementById('f1-timbre');
    var est=(w && t && w.style.display!=='none') ? String(t.textContent||'').trim() : '';
    set('v3-sum-estado', est || '—');
  }
  document.addEventListener('input', function(e){ if(e.target && /^f1-/.test(e.target.id||'')) v3SolResumen(); });
  document.addEventListener('change', function(e){ if(e.target && /^f1-/.test(e.target.id||'')) v3SolResumen(); });
  // Los campos también se llenan por código (al cargar un registro): se revisa mientras la etapa está visible.
  setInterval(function(){
    var st=document.getElementById('stage-1');
    if(st && st.classList.contains('active')) v3SolResumen();
  }, 800);
  window.v3SolResumen = v3SolResumen;
})();
