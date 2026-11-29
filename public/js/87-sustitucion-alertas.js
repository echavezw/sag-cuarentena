// ── Alertas y sustitución de solicitudes por vencimiento ──
// 1) La solicitud original sustituida con vínculo «Confirmado» queda cerrada: no genera alertas
//    (vigencia vencida, material no recepcionado, etc.).
// 2) Un vínculo «Declarado» por el importador y sin confirmar genera una alerta pendiente
//    en la solicitud nueva, para que SAG lo confirme.
(function(){
  'use strict';
  const S = x => String(x == null ? '' : x).trim();
  const info = () => window.susInfo;

  const _isActive = window.isActive;
  if(typeof _isActive === 'function'){
    window.isActive = function(row){
      const r = _isActive.apply(this, arguments);
      if(!r) return r;
      try {
        const si = info();
        if(si && S(row && row['Res.']) !== '' && !S(row['Fecha de Ingreso'])){
          const l = si.susPor([row]);
          if(l && l.some(x => x.vinculo === 'Confirmado')) return false;
        }
      } catch(e){}
      return r;
    };
  }

  function chips(){
    const nr = _alerts.filter(a => a.severity === 'vencido').length;
    const no = _alerts.filter(a => a.severity === 'proximo').length;
    const nb = _alerts.filter(a => a.severity === 'pendiente').length;
    const total = nr + no + nb;
    const set = (id, v) => { const e = document.getElementById(id); if(e) e.textContent = v; };
    set('al-count-r', nr); set('al-count-o', no); set('al-count-b', nb);
    const badge = document.getElementById('sb-alerts-badge');
    if(badge){ badge.textContent = total; badge.classList.toggle('hidden', total === 0); }
    const top = document.getElementById('top-alert-badge');
    if(top){ top.textContent = total > 99 ? '99+' : total; top.classList.toggle('hidden', total === 0); }
    const lbl = document.getElementById('sb-alerts-count-label');
    if(lbl) lbl.textContent = total > 0 ? 'Vigilancia (' + total + ')' : 'Vigilancia';
  }

  const _build = window.buildAlerts;
  window.buildAlerts = function(){
    const r = _build.apply(this, arguments);
    try {
      const si = info(); if(!si) return r;
      const ix = si.indice(), vistos = new Set();
      ix.nuevas.forEach(i => {
        if(i.vinculo === 'Confirmado') return;
        const rows = gsData.filter(x => S(x['Solicitud']) === i.sol && S(x['Importador']).toLowerCase() === i.imp.toLowerCase());
        const row = rows.find(x => isActive(x)); if(!row) return;
        const reg = regLabel(row), k = reg + '|sus';
        if(vistos.has(k)) return; vistos.add(k);
        pushAlert('pendiente', reg, S(row['Importador']), S(row['Cubículo']), S(row['Especie']), getAnalysisLabel(row),
          'Sustitución declarada por el importador: confirmar que reemplaza a la Sol. ' + i.solAnt + (i.resAnt ? ' (Res. ' + i.resAnt + ')' : ''),
          'SUSTITUCIÓN', null, reg, S(row['Cubículo2']));
      });
      chips();
    } catch(e){ console.warn('Alertas de sustitución', e); }
    return r;
  };
})();
