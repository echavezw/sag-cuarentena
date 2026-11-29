const SAG_LOGO = (document.querySelector('#login-screen img')||{}).src || '';
(function(){ const i=document.getElementById('top-logo-img'); if(i) i.src=SAG_LOGO; })();

// ══ ENTORNO: única configuración que separa producción de staging ══
// ENTORNO_ELEGIDO = 'auto'    → producción SOLO en los dominios de DOMINIOS_PROD;
//                               cualquier otro (staging, localhost, archivo local…) = staging.
//                 = 'prod'    → fuerza producción.
//                 = 'staging' → fuerza staging.
// Todo lo que apunta a datos reales sale de aquí: planilla, Apps Script del portal
// (Code.gs), Apps Script del Plan de muestreo, carpeta de Drive y calendario.
const ENTORNO_ELEGIDO = 'auto';
const ENTORNOS = {
  prod: {
    sheetId:              '1ka9OfuV8lt51mamnwZPcc1Eq_1HwVUa4UR7355LYthg',
    portalEndpoint:       'https://script.google.com/macros/s/AKfycbwxDEFA6OPi-mDYe2eJ9JlWcvA_409E6wfGuCAWxOM58rNzMerCz9tqvdFS2YeBEMp1/exec',
    planMuestreoEndpoint: 'https://script.google.com/macros/s/AKfycbzX0HS0-CgVjutdZ6PINaNWk79czw_UIZBtFVieQJAco4fa9mtIG-mwtucDQ7ctgTTgrw/exec',
    driveCarpeta:         'SAG ECA - Documentos',
    calendario:           'SAG ECA — Muestreos',
    claudeProxy:          'https://sag-claude-proxy.eduardo-chavez.workers.dev'
  },
  staging: {
    sheetId:              '1oR9zK136qnwkxptuUnFU3DsvneEKPSGv4h2GlYQVYNE',
    portalEndpoint:       'https://script.google.com/macros/s/AKfycbwUqNky8nc0JlWEkdaUfb2rNIYiRUycfiz7rCZGJl4N8VkzOfwcMGF0lICI1AaQQdfWkw/exec',
    planMuestreoEndpoint: 'https://script.google.com/macros/s/AKfycbyGtU6b7nGk5KvVkhN5GQk1GhqYcZOx0CkIGAuRrYOqxBUGTV3zaiVXbMnVVwI_QcJ5/exec',
    driveCarpeta:         'SAG ECA - Documentos STAGING',
    calendario:           'SAG ECA — Muestreos (STAGING)',
    claudeProxy:          'https://sag-claude-proxy.eduardo-chavez.workers.dev'
  }
};
const DOMINIOS_PROD = ['sag-cuarentena.eduardo-chavez.workers.dev', 'weissbox.cl', 'www.weissbox.cl'];
const ENTORNO = ENTORNO_ELEGIDO === 'auto'
  ? (DOMINIOS_PROD.indexOf(String(location.hostname).toLowerCase()) !== -1 ? 'prod' : 'staging')
  : (ENTORNO_ELEGIDO === 'staging' ? 'staging' : 'prod');
const CFG_ENTORNO = Object.freeze(Object.assign({}, ENTORNOS[ENTORNO]));

// En staging: ninguna petición puede llegar a la planilla ni a los Apps Script de
// producción (aunque alguien pegue el ID real en Configuración), y se avisa si
// falta completar la configuración de staging.
(function(){
  if(ENTORNO !== 'staging') return;
  const P = ENTORNOS.prod;
  const _id = function(u){ const m = String(u).match(/\/macros\/s\/([^/]+)/); return m ? m[1] : null; };
  const prohibidos = [P.sheetId, _id(P.portalEndpoint), _id(P.planMuestreoEndpoint)].filter(Boolean);
  // ID de producción guardado en Configuración (localStorage) → se descarta en staging.
  let idProdDescartado = false;
  try { if(localStorage.getItem('gs_v2_sheet_id') === P.sheetId){ localStorage.removeItem('gs_v2_sheet_id'); idProdDescartado = true; } } catch(e){}
  const incompleto = Object.keys(CFG_ENTORNO).some(function(k){ return /^PEGAR_/.test(CFG_ENTORNO[k]); });
  const _fetchPrev = window.fetch.bind(window);
  window.fetch = function(input, init){
    const url = String((input && input.url) || input || '');
    if(prohibidos.some(function(id){ return url.indexOf(id) !== -1; }))
      return Promise.reject(new Error('STAGING: petición a producción bloqueada.'));
    if(/^PEGAR_/.test(url))
      return Promise.reject(new Error('STAGING: falta configurar el endpoint en js/00-config-seguridad.js.'));
    return _fetchPrev(input, init);
  };
  document.addEventListener('DOMContentLoaded', function(){
    const b = document.createElement('div');
    b.id = 'entorno-staging';
    b.textContent = incompleto ? 'STAGING · configuración incompleta (js/00-config-seguridad.js)'
      : (idProdDescartado ? 'STAGING · se descartó el ID de la planilla de producción guardado en Configuración' : 'STAGING · datos de prueba');
    b.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:100000;' +
      'background:var(--rd);color:var(--wh);font:600 12px var(--font);padding:4px 12px;border-radius:6px;pointer-events:none';
    document.body.appendChild(b);
  });
})();

// ══ ROL "CONSULTA": bloqueo central de escrituras ══
// Con solo_consulta activo: las lecturas (GET) funcionan solo con API key, sin token Google;
// cualquier escritura (Sheets/Drive/Apps Script) se rechaza antes de salir del navegador.
(function(){
  const _fetchOrig = window.fetch.bind(window);
  let _ultimoAviso = 0;
  function _esConsulta(){ return !!(window._currentPerms && window._currentPerms.solo_consulta); }
  function _bloquear(){
    const t = Date.now();
    if(t - _ultimoAviso > 1500){
      _ultimoAviso = t;
      try{ if(typeof setS==='function') setS('Su rol es de solo consulta: no puede modificar información.','warn'); }catch(e){}
    }
    return Promise.reject(new Error('Su rol es de solo consulta: no puede modificar información.'));
  }
  window.fetch = function(input, init){
    if(!_esConsulta()) return _fetchOrig(input, init);
    const url = (typeof input === 'string') ? input : ((input && input.url) || '');
    const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if(/googleapis\.com\//.test(url)){
      if(method === 'GET' || method === 'HEAD'){
        if(init && init.headers){
          let h;
          if(typeof Headers !== 'undefined' && init.headers instanceof Headers){ h = new Headers(init.headers); h.delete('Authorization'); }
          else { h = Object.assign({}, init.headers); delete h.Authorization; delete h.authorization; }
          init = Object.assign({}, init, {headers: h});
        }
        return _fetchOrig(input, init);
      }
      return _bloquear();
    }
    if(/script\.google\.com\/macros\//.test(url) && method !== 'GET' && method !== 'HEAD') return _bloquear();
    return _fetchOrig(input, init);
  };
})();

function cleanEspecie(str) {
  if(!str) return str;
  return String(str).replace(/_/g, ' ').replace(/\s+/g,' ').trim();
}

