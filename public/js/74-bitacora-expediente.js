// ══════════════════════════════════════════════════════════════════════
//  BITÁCORA — VISTA POR EXPEDIENTE
//  Al cargar una Res./Sol. con el buscador de la etapa (barra «Ingrese el
//  N° de»), la Bitácora muestra solo ese expediente:
//  cabecera con fechas clave, actividades de manejo + muestreos de la
//  Etapa IV en una sola línea de tiempo, pendientes y la ficha TDM.
// ══════════════════════════════════════════════════════════════════════

// Expediente filtrado vigente (o null si se ve todo).
function _bitFiltroRegistro(){
  if(_bitacoraAlcance !== 'registro') return null;
  return _bitacoraRegistroActivo() ? _activeRes : null;
}

function bitVerTodo(){
  _bitacoraAlcance = 'todas';
  _bitSyncChipsAlcance();
  _bitacoraFiltroTipo = '';
  if(_bitVista === 'muestreos') renderMuestreosVista(); else renderBitacoraVista();
}

function bitVerActivo(){
  if(!_bitacoraRegistroActivo()) return;
  _bitacoraAlcance = 'registro';
  _bitSyncChipsAlcance();
  _bitacoraFiltroTipo = '';
  if(_bitVista === 'muestreos') renderMuestreosVista(); else renderBitacoraVista();
}

// Etiqueta de estado del filtro + cabecera del expediente (ambas vistas).
function _bitRenderExpediente(){
  const tag = $('bit-q-tag'), box = $('bit-exp');
  const key = _bitFiltroRegistro();
  const reg = _bitacoraRegistroActivo();
  const e = _tdmEsc;
  if(tag){
    if(key){
      const d0 = parseRecordKey(key);
      tag.innerHTML = `<span class="bit-q-on">Mostrando solo ${e(d0.res ? 'Res. '+d0.res+(d0.yr?' / '+d0.yr:'') : 'Sol. '+d0.sol)}<button type="button" onclick="bitVerTodo()">Ver todo</button></span>`;
    } else if(reg){
      tag.innerHTML = `<button type="button" class="btn btn-gh btn-sm" onclick="bitVerActivo()">Ver solo ${e(reg.res ? 'Res. '+reg.res : 'Sol. '+reg.sol)} (abierta)</button>`;
    } else tag.innerHTML = '<span class="bit-q-hint">Para ver un solo expediente, ingrese su N° de Resolución o Solicitud en el buscador de arriba.</span>';
  }
  if(!box) return;
  if(!key){ box.style.display = 'none'; box.innerHTML = ''; return; }
  const d = _tdmDatos(key);
  if(!d){ box.style.display = 'none'; return; }
  const kv = (l,v,cls)=>`<div class="bit-exp-kv${cls?' '+cls:''}"><div class="k">${l}</div><div class="v">${v}</div></div>`;
  box.innerHTML = `<div class="bit-exp-top">
      <div style="flex:1 1 320px">
        <div class="bit-exp-id">${e(_tdmRotulo(d))}${d.res&&d.sol?' · SOL. '+e(d.sol):''}</div>
        <div class="bit-exp-imp">${e(d.importador||'—')}</div>
        <div class="bit-exp-sub"><i>${e(d.especiesTxt||'—')}</i>${d.varTxt?' · variedades '+e(d.varTxt):''}${d.nPlantas?' · '+e(d.nPlantas)+' plantas':''}${d.origen?' · '+e(d.origen):''}</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start">
        <button class="btn btn-gh btn-sm" onclick="abrirDrawerBitacora()">Registrar actividad</button>
        <button class="btn btn-gd btn-sm" onclick="abrirFichaTdm()"><svg class="ic" aria-hidden="true"><use href="#i-download"/></svg>Descargar ficha TDM</button>
      </div>
    </div>
    <div class="bit-exp-grid">
      ${kv('Cubículo', e(d.cubiculo||'—'))}
      ${kv('Ingreso a la ECA', e(d.ingreso||'—'),'mono')}
      ${kv('Injertación', e(d.injertacion||'—'),'mono')}
      ${d.cond ? kv('Condición ambiental', _condChip(d.cond.actual) + (d.cond.deberia && d.cond.deberia!==d.cond.actual ? ' <span class="s">debe</span> ' + _condChip(d.cond.deberia,'font-weight:600') : ' <span class="s">correcta</span>'), d.cond.deberia && d.cond.deberia!==d.cond.actual ? 'warn' : '') : ''}
      ${kv('TDM realizadas', d.nTdm+' <span class="s">· '+d.totalMuestras+' muestras · '+d.totalAnalisis+' análisis · '+d.nFolios+' folio'+(d.nFolios===1?'':'s')+'</span>')}
      ${d.pendientes.length
        ? kv('Pendientes', d.pendientes.length+' análisis sin muestreo','warn')
        : kv('Pendientes', 'Sin análisis pendientes de muestreo','ok')}
    </div>`;
  box.style.display = 'block';
}

// Muestreos de la Etapa IV del expediente como filas de la línea de tiempo.
function _bitFilasMuestreo(key){
  const d = key ? _tdmDatos(key) : null;
  if(!d) return [];
  return d.muestreos.filter(m=>m.tdm || m.envio).map(m=>({
    'Tipo':'Muestreo', 'Fecha': m.tdm || m.envio, 'Hora':'',
    'Descripción': m.analisis + (m.folio?' · Folio SISVEG '+m.folio:'') + (m.corr?' · Corr. '+m.corr:'') +
      (m.nMuestras?' · '+m.nMuestras+' muestra'+(String(m.nMuestras)==='1'?'':'s'):'') + (m.nAnalisis?' · '+m.nAnalisis+' análisis':'') + (m.envio?' · envío '+m.envio:'') +
      (m.tdm?'':' · sin fecha de TDM, se usa la de envío'),
    'Responsable':'', 'Etiquetas':'', 'Usuario':'', 'Res.': d.res, 'Solicitud': d.sol, _ms: true
  }));
}

// Bloque «Por programar» al inicio de la línea de tiempo del expediente.
function _bitHtmlPendientes(key){
  const d = key ? _tdmDatos(key) : null;
  if(!d || !d.pendientes.length) return '';
  let h = `<div class="bit-pend"><div class="bit-pend-t">Por programar · ${d.pendientes.length} análisis sin muestreo</div>`;
  d.pendientes.forEach(p=>{
    h += `<div class="bit-pend-r"><span class="bit-pend-tag">Muestreo</span><span style="flex:1">${_tdmEsc(p.analisis)}</span><span class="mono" style="color:#64748B">${p.estim?'prog. '+_tdmEsc(p.estim):'sin fecha estimada'}</span><button type="button" class="btn btn-gh btn-sm" onclick="goStage(4)">Registrar en Etapa IV</button></div>`;
  });
  return h + '</div>';
}

// ══════════════════════════════════════════════════════════════════════
//  AUTORÍA — créditos (doble clic sobre «ECA · Base de Datos»).
// ══════════════════════════════════════════════════════════════════════
function _autoriaCreditos(){
  showModalHtml('Acerca de', `<div style="text-align:center;padding:6px 4px">
    <div style="font-family:var(--mono);font-size:12px;color:#475569;letter-spacing:.08em">BASE DE DATOS ECA · v2</div>
    <div style="font-size:17px;font-weight:600;margin-top:6px">Concepción, diseño y desarrollo</div>
    <div style="font-size:15px;margin-top:2px">${_tdmEsc(_TDM_AUTOR)}</div>
    <div style="font-size:12px;color:#475569;margin-top:4px">Ing. Agrónomo, Fitopatólogo, MSc · Estación de Cuarentena Agrícola – RED SAG de Laboratorios</div>
    <div style="font-family:var(--mono);font-size:12px;color:#475569;margin-top:10px">2025 – 2026 · huella ${_TDM_HUELLA}</div>
  </div>`, closeModal, 'Cerrar', 'btn-gh');
}
(function(){
  const t = document.querySelector('.top .top-title');
  if(t) t.addEventListener('dblclick', _autoriaCreditos);
})();

