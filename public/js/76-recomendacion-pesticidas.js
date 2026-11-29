// ══════════════════════════════════════════════════════════════════════
//  PRESENCIA DE PLAGAS Y RECOMENDACIÓN DE PLAGUICIDAS (Bitácora)
//  Datos y criterios del buscador fitosanitario APPS (cf-buscador), copiados en
//  js/77-datos-plaguicidas.js y cargados a pedido (window.PLAG).
//  Reglas propias de la ECA, en este orden:
//   1. Plaga bajo requisito de la cuarentena (Detalle › Patógenos o requisitos
//      de la especie y zona), obligatoria, cuarentenaria o reglamentada → no se
//      recomienda tratar (enmascara síntomas y la detección).
//   2. Muestreo estimado dentro de _REC_DIAS_MUESTREO días (o pendiente) → aviso.
//   3. Rotación: los productos del mismo grupo FRAC/IRAC que la última aplicación
//      registrada en esa cuarentena bajan al final, marcados.
//  Solo sugiere: nada se registra sin que el usuario guarde el formulario.
// ══════════════════════════════════════════════════════════════════════
const _REC_DIAS_MUESTREO = 7;
const _REC_MAX = 6;
// Columnas nuevas de la Bitácora: BITACORA_COLS_PRESENCIA (44-alertas.js).

let _plagPromesa = null;
function cargarDatosPlaguicidas(){
  if (window.PLAG) return Promise.resolve(window.PLAG);
  if (_plagPromesa) return _plagPromesa;
  _plagPromesa = new Promise((ok, mal)=>{
    const s = document.createElement('script');
    const v = (document.querySelector('script[src*="76-recomendacion-pesticidas.js"]')||{}).src || '';
    const ver = (v.match(/\?v=([^&]+)/)||[])[1] || '';
    s.src = 'js/77-datos-plaguicidas.js' + (ver ? '?v=' + ver : '');
    s.onload = ()=> window.PLAG ? ok(window.PLAG) : mal(new Error('Datos de plaguicidas vacíos'));
    s.onerror = ()=>{ _plagPromesa = null; mal(new Error('No se pudo cargar la base de plaguicidas')); };
    document.head.appendChild(s);
  });
  return _plagPromesa;
}

// ── Especie ECA (nombre científico) → cultivo del buscador ──
const _REC_CULTIVO_ESP = {
  'prunus avium':'cerezo','prunus cerasus':'cerezo','prunus mahaleb':'cerezo','prunus serotina':'cerezo',
  'prunus fruticosa':'cerezo','prunus serrulata':'cerezo',
  'prunus persica':'durazno','prunus persica var nucipersica':'durazno','prunus davidiana':'durazno',
  'prunus domestica':'ciruelo','prunus salicina':'ciruelo','prunus cerasifera':'ciruelo','prunus spinosa':'ciruelo',
  'prunus insititia':'ciruelo','prunus armeniaca':'damasco','prunus dulcis':'almendro',
  'citrus reticulata':'mandarino','citrus sinensis':'naranjo','citrus limon':'limonero'
};
const _REC_CULTIVO_GEN = {
  malus:'manzano', pyrus:'peral', vitis:'vidmesa', citrus:'naranjo', poncirus:'naranjo', fortunella:'naranjo',
  fragaria:'frutilla', rubus:'frambuesa', vaccinium:'arandano', juglans:'nogal', corylus:'avellano',
  persea:'palto', olea:'olivo', actinidia:'kiwi', punica:'granado'
};
function cultivoDeEspecie(esp){
  const base = String(esp||'').split(/\s+x\s+/i)[0];          // híbrido: primer parental
  const n = normEspecieKey_(resolveEspecieCanonica(base.trim()));
  if (_REC_CULTIVO_ESP[n]) return _REC_CULTIVO_ESP[n];
  if (/^prunus\s/.test(n)) {                                    // Prunus sin mapa propio: por el nombre canónico
    const c = normEspecieKey_(base);
    if (_REC_CULTIVO_ESP[c]) return _REC_CULTIVO_ESP[c];
  }
  return _REC_CULTIVO_GEN[n.split(' ')[0]] || '';
}

function _recN(s){ return normEspecieKey_(String(s||'').replace(/\(S\)/gi,'').replace(/\([^)]*\)/g,' ')); }
function _recEsc(v){ return String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function _recIgual(a, b){ a = _recN(a); b = _recN(b); if (!a || !b) return false; return a === b || (a.length >= 8 && b.length >= 8 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0)); }

// Texto ingresado ("Nombre común — Científico", científico o común) → plaga del buscador
function recBuscarPlaga(PL, texto){
  const t = String(texto||'').trim(); if (!t) return null;
  const partes = t.split(/\s+[—-]\s+/);
  const cand = [t].concat(partes);
  for (const c of cand){ const n = _recN(c); const e = PL.ESP.find(x=>_recN(x.s) === n) || PL.ESP.find(x=>_recN(x.c) === n); if (e) return e; }
  // Registrada a nivel de grupo («Sin identificar a especie»): entrada sintética del grupo.
  const nt = _recN(t);
  const gk = Object.keys(PL.G).find(k=>_recN(PL.G[k].n) === nt || _recN(String(PL.G[k].n).replace(/\s*\(.*\)\s*$/,'')) === nt);
  if (gk && PL.G[gk].t) return { i:-1, c:PL.G[gk].n, s:PL.G[gk].n, g:gk, cu:[], q:null, nt:'', grupo:true };
  return null;
}

// Filas de Detalle de la cuarentena de una fila de Bitácora (o de la activa).
function _recFilasDetalle(res, sol){
  if (typeof gsData === 'undefined' || !gsData) return [];
  if (typeof _activeRes !== 'undefined' && _activeRes){
    const k = parseRecordKey(_activeRes), rows = getRowsForKey(_activeRes);
    if (rows.length && ((res && k.res === String(res)) || (!res && sol && String(rows[0]['Solicitud']||'') === String(sol)))) return rows;
  }
  if (res){
    const f = gsData.filter(r=>String(r['Res.']||'').trim() === String(res).trim());
    const anio = r => fmtD(r['Fecha Res.']||'').substring(0,4);
    const max = f.map(anio).sort().pop();
    return f.filter(r=>anio(r) === max);
  }
  return sol ? gsData.filter(r=>String(r['Solicitud']||'').trim() === String(sol).trim() && !String(r['Res.']||'').trim()) : [];
}

// ¿La plaga está bajo requisito de esta cuarentena? Devuelve el motivo o ''.
function _recRequisito(plagaTxt, plagaBus, filas, especie, PL){
  const nombres = [plagaTxt].concat(plagaBus ? [plagaBus.s] : []).filter(Boolean);
  // Coincidencia por nombre, o por género cuando uno de los dos está a nivel «Género spp.»
  const genSpp = s => { const m = _recN(s).match(/^(\S+)\s+spp?$/); return m ? m[1] : ''; };
  const coincide = x => nombres.some(n=>_recIgual(n, x) ||
    (genSpp(n) && _recN(x).split(' ')[0] === genSpp(n)) || (genSpp(x) && _recN(n).split(' ')[0] === genSpp(x)));
  // Insecto o ácaro observado frente al requisito genérico «Insectos/Ácaros» (entomológico).
  const tipoObs = plagaBus && PL ? PL.tipoDe(plagaBus) : '';
  const artropodo = tipoObs === 'Insecto' || tipoObs === 'Ácaro';
  const esGenericoEnto = x => /^insectos?\s*\/?\s*acaros?$/.test(_recN(x).replace(/\s+/g,' '));
  const analizada = r => /^(analizada|sin sintomas)$/.test(_recN(r['Estado Análisis']));
  for (const r of filas){
    const p = String(r['Patógenos']||'').trim(); if (!p) continue;
    const an = typeof _msAnalisis === 'function' ? _msAnalisis(r['Análisis']) : (r['Análisis']||'');
    if (coincide(p)) return 'figura en los análisis de esta cuarentena (' + an + ')';
    if (artropodo && esGenericoEnto(p) && !analizada(r)) return 'es un ' + tipoObs.toLowerCase() + ' y la cuarentena tiene pendiente el análisis entomológico (Insectos/Ácaros)';
  }
  if (typeof PLAGAS_LOOKUP !== 'undefined' && especie){
    const origen = filas.length ? String(filas[0]['Origen']||'') : '';
    const zona = zonaDeOrigen(origen).zona;
    const e = resolveEspecieCanonica(String(especie).trim()), g = e.split(' ')[0] + ' spp.';
    // Mismo orden que la carga de análisis: especie y género en la zona; si no hay
    // (o el origen no se reconoce), CE como respaldo.
    let lista = zona ? ((PLAGAS_LOOKUP[e]||{})[zona] || (PLAGAS_LOOKUP[g]||{})[zona]) : null, zUsada = zona;
    if (!lista) { lista = (PLAGAS_LOOKUP[e]||{})['CE'] || (PLAGAS_LOOKUP[g]||{})['CE'] || [];
      zUsada = 'CE (respaldo' + (zona ? ', sin requisitos propios de ' + zona : (origen ? ', origen «' + origen + '» sin zona' : '')) + ')'; }
    const hit = lista.find(x=>coincide(x.plaga));
    if (hit) return 'es requisito para ' + e + ' de ' + zUsada + ' (' + hit.tipo + ')';
    // Sin filas de Detalle con el entomológico, se revisa el requisito genérico en los datos.
    const ento = lista.find(x=>esGenericoEnto(x.plaga));
    if (artropodo && ento && !filas.some(r=>esGenericoEnto(r['Patógenos']||'')))
      return 'es un ' + tipoObs.toLowerCase() + ' y ' + e + ' de ' + zUsada + ' exige análisis entomológico (Insectos/Ácaros)';
  }
  if (nombres.some(n=>_rqEsObl(n))) return 'es plaga de análisis obligatorio';
  return '';
}

// Próximo muestreo estimado sin realizar.
function _recHoyLocal(){ const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
function _recMuestreo(filas){
  const hoy = _recHoyLocal();
  let prox = '', sinFecha = 0;
  filas.forEach(r=>{
    if (String(r['Fecha muestreo/Indexaje']||'').trim() || String(r['Fecha de envío']||'').trim()) return;   // ya muestreada
    if (/^(analizada|sin sintomas)$/.test(_recN(r['Estado Análisis']))) return;
    if (!String(r['Patógenos']||'').trim()) return;
    const f = fmtD(r['Fecha Estimada Muestreo']||'');
    if (/^\d{4}-\d{2}-\d{2}$/.test(f)) { if (!prox || f < prox) prox = f; }
    else sinFecha++;
  });
  if (!prox) return sinFecha ? { fecha:'', dias:null, sinFecha } : null;
  const dias = Math.round((new Date(prox+'T12:00:00') - new Date(hoy+'T12:00:00')) / 86400000);
  return { fecha:prox, dias, sinFecha };
}

// Última aplicación registrada en la cuarentena, con su producto reconocido en la base.
function _recUltimaAplicacion(PL, res, sol){
  const hh = h => { const m = String(h||'').match(/(\d{1,2}):(\d{2})/); return m ? m[1].padStart(2,'0') + ':' + m[2] : '00:00'; };
  const filas = (typeof _bitacoraAll !== 'undefined' ? _bitacoraAll : []).filter(r=>{
    const t = String(r['Tipo']||''); if (t !== 'Pesticida' && t !== 'Fumigación') return false;
    return res ? String(r['Res.']||'').trim() === String(res) : String(r['Solicitud']||'').trim() === String(sol);
  }).sort((a,b)=>(fmtD(b['Fecha']||'')+hh(b['Hora'])).localeCompare(fmtD(a['Fecha']||'')+hh(a['Hora'])));
  if (!filas.length) return null;
  const prodDe = u => { const nP = PL.nrm(u['Producto']||''), nD = PL.nrm(u['Descripción']||'');
    return PL.P.find(p=>nP && PL.nrm(p.n) === nP) || PL.P.find(p=>nD && nD.indexOf(PL.nrm(p.n)) >= 0) || null; };
  const u = filas.find(prodDe);
  // La más reciente sin producto reconocido se informa aparte (no se puede rotar contra ella).
  const sinReconocer = prodDe(filas[0]) ? null : filas[0];
  if (!u) return { fila:filas[0], prod:null, grupo:String(filas[0]['Grupo modo de acción']||''), sinReconocer };
  const prod = prodDe(u);
  return { fila:u, prod, grupo: prod.sys + ' ' + prod.g.join('+'), sinReconocer };
}

function _recScore(p, g, PL, ultima){
  let s = PL.stagesOf(p, g).length * .3;
  if (p.inv === 'ok') s += 2; if (p.inv === 'prec') s -= 1;
  if (p.eca) s += .4;
  if (/BM02|11A/.test(p.g.join()) || /selectivo/i.test(p.invn||'')) s += .5;
  if (ultima && ultima.prod && (ultima.prod === p || PL.clash(p, ultima.prod))) s -= 20;
  return s;
}

let _recUltimo = null;   // última recomendación mostrada (para «Registrar aplicación»)

// Calcula la recomendación. o = {especie, plaga, res, sol, soloEca}
async function recomendarPesticidas(o){
  const PL = await cargarDatosPlaguicidas();
  const filas = _recFilasDetalle(o.res, o.sol);
  const plaga = recBuscarPlaga(PL, o.plaga);
  const out = { o, plaga, grupo: plaga ? PL.G[plaga.g] : null, cultivo: cultivoDeEspecie(o.especie), bloqueo:'', avisos:[], productos:[], excluidos:[], ultima:null };
  const req = _recRequisito(o.plaga, plaga, filas, o.especie, PL);
  if (req) out.bloqueo = 'La plaga ' + req + '.';
  else if (plaga && plaga.q === 'A') out.bloqueo = 'Plaga cuarentenaria ausente en Chile.';
  else if (plaga && plaga.q === 'R') out.bloqueo = 'Plaga reglamentada.';
  const m = _recMuestreo(filas);
  if (m && m.dias === null) out.avisos.push(`Hay ${m.sinFecha} análisis sin muestrear y sin fecha estimada de muestreo: si se aplica, programe el muestreo considerando el enmascaramiento de síntomas.`);
  else if (m && m.dias < 0) out.avisos.push(`Muestreo estimado para el ${typeof _msDDMMYYYY === 'function' ? _msDDMMYYYY(m.fecha) : m.fecha} y aún sin realizar: no aplique antes de tomar las muestras, una aplicación puede enmascarar síntomas.`);
  else if (m && m.dias <= _REC_DIAS_MUESTREO) out.avisos.push(`Muestreo estimado en ${m.dias} día${m.dias===1?'':'s'} (${typeof _msDDMMYYYY === 'function' ? _msDDMMYYYY(m.fecha) : m.fecha}): evite aplicar antes del muestreo, puede enmascarar síntomas.`);
  if (plaga && plaga.q === 'O') out.avisos.push('Plaga bajo control oficial SAG: siga las medidas del programa oficial vigente.');
  if (out.bloqueo || !plaga || !out.cultivo || (out.grupo && out.grupo.nq)) return out;

  out.ultima = _recUltimaAplicacion(PL, o.res, o.sol);
  let lista = PL.P.filter(p=>p.c.includes(out.cultivo) && p.t[plaga.g]);
  const eca = lista.filter(p=>p.eca);
  if (o.soloEca !== false){
    if (eca.length) lista = eca;
    else if (lista.length) out.avisos.push('No hay productos en stock ECA para esta plaga y cultivo: se muestran todos los de la base.');
  }
  lista.forEach(p=>{
    const motivo = !p.reg ? 'no figura en la planilla SAG' : PL.vencido(p.reg) ? 'autorización vencida según planilla' : p.inv === 'no' ? 'no recomendado en invernadero' : '';
    if (motivo) out.excluidos.push(p.n + ' (' + motivo + ')'); else out.productos.push(p);
  });
  out.productos.sort((a,b)=>_recScore(b, plaga.g, PL, out.ultima) - _recScore(a, plaga.g, PL, out.ultima));
  if (out.ultima && out.ultima.prod) out.avisos.push(`Última aplicación: ${out.ultima.prod.n} (${out.ultima.grupo}) el ${typeof _ptFechaTxt === 'function' ? _ptFechaTxt(out.ultima.fila['Fecha']) : (out.ultima.fila['Fecha']||'—')}. Los productos del mismo grupo quedan al final.`);
  if (out.ultima && out.ultima.sinReconocer) out.avisos.push(`La aplicación del ${typeof _ptFechaTxt === 'function' ? _ptFechaTxt(out.ultima.sinReconocer['Fecha']) : (out.ultima.sinReconocer['Fecha']||'—')} no tiene un producto reconocido en la base: verifique la rotación manualmente.`);
  if (o.soloEca !== false && out.ultima && out.ultima.prod && out.productos.length &&
      out.productos.every(p=>p === out.ultima.prod || PL.clash(p, out.ultima.prod)))
    out.avisos.push('Todos los productos en stock ECA son del mismo grupo que la última aplicación: desmarque «Solo productos en stock ECA» para ver alternativas.');
  const grupos = new Set(out.productos.flatMap(p=>PL.keys(p)));
  if (out.productos.length && grupos.size < 2 && !out.productos.some(p=>PL.keys(p).length === 0)) out.avisos.push('Solo hay un modo de acción disponible: alto riesgo de resistencia.');
  return out;
}

// HTML de la tarjeta. id: prefijo único del contenedor.
function recHtml(r){
  const PL = window.PLAG, e = _recEsc;
  _recUltimo = r;
  const pl = r.plaga;
  let h = '<div class="rec">';
  h += `<div class="rec-cab">${pl ? (pl.grupo ? `${typeof ptGrupoEtqHtml === 'function' ? ptGrupoEtqHtml(PL, pl.g) : e(pl.c)} (sin identificar a especie)` : `${e(pl.c)} · <i>${e(pl.s)}</i>`) : `<i>${e(r.o.plaga)}</i>`} en <i>${e(r.o.especie||'—')}</i>${r.cultivo && PL ? ' · cultivo ' + e(PL.CNAME[r.cultivo]||r.cultivo) : ''}</div>`;
  if (r.bloqueo) {
    h += `<div class="rec-bloq"><b>No se recomienda aplicar plaguicidas.</b> ${e(r.bloqueo)} Tratar puede enmascarar síntomas y afectar la detección. Registre la observación, informe al profesional a cargo y evalúe un muestreo dirigido.</div>`;
  }
  r.avisos.forEach(a=>{ h += `<div class="rec-aviso">${e(a)}</div>`; });
  if (!r.bloqueo) {
    if (!pl) h += `<div class="rec-vacio">La plaga no está en la base del buscador fitosanitario. Escríbala como «Nombre común — Nombre científico» desde la lista, o consulte el buscador.</div>`;
    else if (!r.cultivo) h += `<div class="rec-vacio">Sin productos en la base para este hospedero (${e(r.o.especie||'—')}).</div>`;
    else if (r.grupo && r.grupo.nq) h += `<div class="rec-vacio"><b>Manejo recomendado.</b> ${e(r.grupo.nq)}${pl.nt ? '<br>' + e(pl.nt) : ''}</div>`;
    else if (!r.productos.length) h += `<div class="rec-vacio">No hay productos aptos para esta plaga y cultivo. ${e(r.grupo ? r.grupo.nota : '')}</div>`;
    else {
      h += '<div class="rec-lista">';
      r.productos.slice(0, _REC_MAX).forEach((p, i)=>{
        const mismo = r.ultima && r.ultima.prod && (r.ultima.prod === p || PL.clash(p, r.ultima.prod));
        const det = [p.ia, p.acc, p.max ? 'máx. ' + p.max + ' aplic./temporada' : '', p.fen || '', 'N° SAG ' + p.reg[0] + ' · vence ' + PL.fdate(p.reg[7])].filter(Boolean).join(' · ');
        h += `<div class="rec-f${mismo?' rec-rep':''}">
          <div class="rec-fn"><b>${e(p.n)}</b>${p.eca?' <span class="rec-pill">ECA</span>':''}${mismo?' <span class="rec-pill rec-pill-w">Mismo grupo que la última</span>':''}${p.inv==='prec'?` <span class="rec-pill rec-pill-w" title="${e(p.invn||'')}">Invernadero con restricciones</span>`:''}
            <div class="rec-fs">${e(det)}</div></div>
          <div class="rec-fg">${typeof pestBadges === 'function' ? pestBadges(p) : e(p.sys + ' ' + p.g.join('+'))}</div>
          <div class="rec-fd rec-mono">${e(PL.range(p.d, p.u))}${p.d?' / L':''}</div>
          <button class="btn btn-gh btn-sm" type="button" onclick="bitRegistrarAplicacion(${i})" title="Registrar la aplicación de este producto">Usar</button>
        </div>`;
      });
      h += '</div>';
      if (r.productos.length > _REC_MAX) h += `<div class="rec-nota">${r.productos.length - _REC_MAX} producto(s) más en el buscador fitosanitario.</div>`;
    }
    if (r.excluidos.length) h += `<details class="rec-exc"><summary>Excluidos (${r.excluidos.length})</summary>${r.excluidos.map(e).join('<br>')}</details>`;
  }
  h += `<div class="rec-ley">Sugerencia según la base del buscador fitosanitario (planilla SAG al ${e(PL ? PL.BASE_FECHA : '—')}). Verifique en la etiqueta vigente la autorización para el cultivo, la dosis, la carencia y el reingreso.</div>`;
  return h + '</div>';
}

// Abre la recomendación de una fila de presencia ya registrada.
async function bitVerRecomendacion(i){
  const r = (window._bitTlFilas || [])[i];
  if (!r) { setS('No se encontró el registro de presencia.','warn'); return; }
  try {
    const rec = await recomendarPesticidas({ especie:r['Especie afectada']||'', plaga:r['Plaga']||'', res:String(r['Res.']||'').trim(), sol:String(r['Solicitud']||'').trim() });
    rec.desdeFila = { res:String(r['Res.']||'').trim(), sol:String(r['Solicitud']||'').trim(), variedades:r['Variedades afectadas']||'' };
    showModalHtml('Recomendación de aplicación', recHtml(rec), closeModal, 'Cerrar', 'btn-nv');
    try { _modalFlotante(true); } catch(e){}
  } catch(e) { console.error(e); setS('No se pudo cargar la base de plaguicidas.','err'); }
}

// Desde una tarjeta: abre el formulario como «Pesticida» con el producto ya puesto.
async function bitRegistrarAplicacion(i){
  const r = _recUltimo; if (!r || !r.productos[i]) return;
  const p = r.productos[i], reg = _bitacoraRegistroActivo();
  const res = r.desdeFila ? r.desdeFila.res : String(r.o.res||''), sol = r.desdeFila ? r.desdeFila.sol : String(r.o.sol||'');
  if (!reg || (res ? String(reg.res) !== res : String(reg.sol) !== sol)) { setS('Abra la ficha de esa cuarentena para registrar la aplicación.','warn'); return; }
  const drawerAbierto = $('bit-drawer-overlay').style.display === 'block';
  if (drawerAbierto && _bitTipoSel() === 'Presencia') {
    // La presencia escrita se guarda primero; el formulario queda abierto para la aplicación.
    const vars = $('bit-vars').value;
    const ok = await guardarActividadBitacora({ mantenerAbierto:true });
    if (!ok) return;
    $('bit-desc').value = ''; $('bit-vars').value = vars;
  }
  if (!drawerAbierto) { try { closeModal(); } catch(e){} abrirDrawerBitacora(); }
  const btn = document.querySelector('.bit-tipo-btn[data-tipo="Pesticida"]'); if (btn) selectBitTipo(btn);
  $('bit-prod').value = p.n; $('bit-dosis').value = window.PLAG.range(p.d, p.u) + (p.d ? ' / L agua' : '');
  $('bit-esp').value = r.o.especie || $('bit-esp').value;
  $('bit-pl').value = r.plaga ? (r.plaga.grupo ? r.plaga.c : r.plaga.c + ' — ' + r.plaga.s) : (r.o.plaga||'');
  _bitLlenarListasPlag();
  $('bit-desc').value = `Aplicación de ${p.n} (${p.ia}; ${p.sys} ${p.g.join('+')}) por presencia de ${r.plaga ? r.plaga.s : r.o.plaga}` +
    (r.desdeFila && r.desdeFila.variedades ? ' en ' + r.desdeFila.variedades : ($('bit-vars').value ? ' en ' + $('bit-vars').value : '')) + '.';
}
