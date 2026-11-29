// Panel lateral de la Etapa II (rediseño v3): refleja los campos del formulario.
// Solo lee valores y escribe con textContent; no modifica datos ni lógica existente.
(function(){
  function g(id){ var e=document.getElementById(id); return e ? String(e.value||'').trim() : ''; }
  function fecha(iso){ var p=String(iso).split('-'); return p.length===3 && p[0].length===4 ? p[2]+'-'+p[1]+'-'+p[0] : (iso||''); }
  function set(id, txt){ var e=document.getElementById(id); if(e && e.textContent!==txt) e.textContent=txt; }
  function v3ResResumen(){
    var n=g('f2-nres'), a=g('f2-anio-res');
    set('v3-res-sum-ref', n ? 'Res. '+n+(a?'/'+a:'') : '—');
    set('v3-res-sum-estado', g('f2-estado') || '—');
    set('v3-res-sum-fres', fecha(g('f2-fres')) || '—');
    set('v3-res-sum-proceso', g('f2-proceso') || '—');
  }
  document.addEventListener('input', function(e){ if(e.target && /^f2-/.test(e.target.id||'')) v3ResResumen(); });
  document.addEventListener('change', function(e){ if(e.target && /^f2-/.test(e.target.id||'')) v3ResResumen(); });
  // Los campos también se llenan por código (al cargar un registro): se revisa mientras la etapa está visible.
  setInterval(function(){
    var st=document.getElementById('stage-2');
    if(st && st.classList.contains('active')) v3ResResumen();
  }, 800);
  window.v3ResResumen = v3ResResumen;
})();
