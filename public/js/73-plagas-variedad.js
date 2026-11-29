// ══════════════════════════════════════════════════════════════════════
//  PLAGAS A ANALIZAR POR VARIEDAD (Etapa IV › Muestreo)
//  Variedades desde Material; plagas desde Detalle (Etapa IV). Las plagas se
//  definen por especie, así que todas las variedades de una especie comparten
//  la lista; las que no brotaron o no se recibieron no se muestrean.
//  Vista automática: hasta 8 variedades, plagas en filas; con más, variedades
//  en filas. El filtro por análisis vale para pantalla, impresión y Excel.
// ══════════════════════════════════════════════════════════════════════
const _PPV_LIMITE = 8;
const _PPV_CSS_TABLA = ".ppv-t{border-collapse:collapse;width:100%;font-size:12px}.ppv-t th,.ppv-t td{border:1px solid #CBD5E1;padding:5px 8px;text-align:center;vertical-align:middle;background:#fff}.ppv-t thead th{background:#EEF5FB;font-weight:600}.ppv-t thead th.ppv-esp{background:#005691;color:#fff;font-style:italic}.ppv-t .ppv-fix{text-align:left;position:sticky;left:0;z-index:1;min-width:150px}.ppv-t thead .ppv-fix{background:#EEF5FB;text-align:center}.ppv-t .ppv-sep{border-left:2px solid #005691}.ppv-t td.ppv-pl{font-style:italic}.ppv-t .ppv-var{font-weight:600}.ppv-t td.ppv-tipo{text-align:left;background:#F8FAFC;font-weight:600;color:#005691}.ppv-t td.ppv-it{font-style:italic}.ppv-cnt{font-weight:400;font-style:normal;color:#64748B;font-size:11px}.ppv-ok{color:#005691;font-weight:700}.ppv-t td.ppv-no{color:#CBD5E1;background:#FAFAFA}.ppv-t td.ppv-na{color:#CBD5E1}.ppv-no{color:#94A3B8}.ppv-obl{font-size:10px;font-weight:700;color:#ef3f44;border:1px solid #ef3f44;border-radius:3px;padding:0 3px;font-style:normal}.ppv-t th.ppv-nob{color:#94A3B8}.ppv-t th.ppv-nob .ppv-vn{text-decoration:line-through}.ppv-t tr.ppv-nobr td{color:#94A3B8;background:#FAFAFA}.ppv-t tr.ppv-nobr .ppv-var{text-decoration:line-through}.ppv-t th.ppv-ph{font-style:italic;font-size:11.5px;min-width:90px;max-width:130px;line-height:1.25}.ppv-t th.ppv-ph-obl{color:#B91C1C}.ppv-t .ppv-n{font-family:'IBM Plex Mono',Consolas,monospace}.ppv-t tfoot td{background:#F8FAFC;font-weight:600}.ppv-t thead .brot-chip{font-size:10.5px;padding:0 5px;white-space:normal;line-height:1.35}";
let _ppvCtx = null;

function _ppvAplica(pl, espNorm){
  if (pl.esp.has(espNorm)) return true;
  for (const e of pl.esp){
    const g = e.match(/^(\S+)\s+spp?$/);           // «prunus spp» → todo el género
    if (g && espNorm.split(' ')[0] === g[1]) return true;
  }
  return false;
}
function _ppvPorGenero(pl){ return pl.esp.size > 0 && [...pl.esp].every(e=>/^\S+\s+spp?$/.test(e)); }
function _ppvMuestrea(b){ return !!b && (b.estado === 'muestrear' || b.estado === 'verificar'); }

function _ppvDatos(key){
  const rows = getRowsForKey(key);
  if (!rows.length) return null;
  const {res, yr, sol} = parseRecordKey(key);
  const solR = _tdmPrimero(rows,'Solicitud') || sol;
  const anio = yr || _msFecha(_tdmPrimero(rows,'Fecha Res.')).substring(0,4);
  // Plagas por tipo de análisis (sin filas complementarias: esas van en nota aparte).
  const tipos = {}, compl = [];
  rows.forEach(r=>{
    if (String(r['Muestreo Complementario']||'').trim()){ compl.push(r); return; }
    const tipo = _msAnalisis(r['Análisis']); if (!tipo || tipo === '—') return;
    const plaga = _msVal(r['Patógenos']); if (!plaga) return;
    const esp = _msVal(r['Especie Análisis']) || _msVal(r['Especie']);
    const t = tipos[tipo] = tipos[tipo] || { tipo, plagas:{} };
    const k = plaga.toLowerCase();
    const p = t.plagas[k] = t.plagas[k] || { plaga, esp:new Set(), obl:_TDM_OBLIG.some(o=>k.indexOf(o)>=0) };
    String(esp||'').split(/\s*[,;\n]\s*/).forEach(x=>{ x = normEspecieKey_(x); if (x) p.esp.add(x); });
  });
  const listaTipos = Object.values(tipos).sort((a,b)=>_tdmOrdenAn(a.tipo)-_tdmOrdenAn(b.tipo) || a.tipo.localeCompare(b.tipo))
    .map(t=>({ tipo:t.tipo, plagas:Object.values(t.plagas).sort((a,b)=>(b.obl-a.obl) || a.plaga.localeCompare(b.plaga)) }));
  // Variedades de Material (mismo criterio de registro que la brotación).
  const especies = [], idx = {}, vistos = new Set();
  (typeof _matData !== 'undefined' ? _matData : []).forEach(m=>{
    const mRes = String(m['Res.']||'').trim(), mSol = String(m['Solicitud']||'').trim();
    if (res ? mRes !== String(res) : (mRes || mSol !== String(solR))) return;
    const esp = String(m['Especie']||'').trim(), va = String(m['Variedad']||'').trim();
    if (!esp) return;
    const mk = _mKey(esp, va); if (vistos.has(mk)) return; vistos.add(mk);
    const en = normEspecieKey_(esp);
    if (!idx[en]){ idx[en] = { esp, norm:en, vars:[] }; especies.push(idx[en]); }
    idx[en].vars.push({ variedad: va || '(sin variedad)', b:_brotDeMaterial(m) });
  });
  return { key, res, anio, sol:solR, importador:_tdmPrimero(rows,'Importador'), origen:_tdmPrimero(rows,'Origen'),
    cubiculo:[_tdmPrimero(rows,'Cubículo'), _tdmPrimero(rows,'Cubículo2')].filter(Boolean).join(' / '),
    tipos:listaTipos, especies, nVar: especies.reduce((s,e)=>s+e.vars.length,0),
    complTxt: (function(){
      const m = {};
      compl.forEach(r=>{ const t = _msAnalisis(r['Análisis']); if (!t || t === '—') return; m[t] = m[t] || new Set();
        String(r['Variedades Análisis']||'').split(',').map(x=>x.trim()).filter(Boolean).forEach(x=>m[t].add(x)); });
      return Object.keys(m).map(t=>t + (m[t].size ? ' (' + [...m[t]].join(', ') + ')' : '')).join('; ');
    })() };
}

function abrirPlagasPorVariedad(key){
  if (typeof gsData === 'undefined' || !gsData || !gsData.length){ setS('Conecte Google Sheets.','warn'); return; }
  key = key || _activeRes;
  if (!key){ setS('Cargue una resolución antes de ver las plagas por variedad.','warn'); return; }
  const d = _ppvDatos(key);
  if (!d){ setS('No se encontraron datos de esa resolución en Detalle.','warn'); return; }
  _ppvCtx = { d, sel:new Set(d.tipos.map(t=>t.tipo)), vista:'auto' };
  showModalHtml('Plagas a analizar por variedad', '<div id="ppv-box"></div>', closeModal, 'Cerrar', 'btn-nv');
  try { _modalFlotante(true); } catch(e){}
  _ppvRender();
}
function _ppvToggleTipo(tipo, on){ if (!_ppvCtx) return; if (on) _ppvCtx.sel.add(tipo); else _ppvCtx.sel.delete(tipo); _ppvRender(); }
function _ppvVista(v){ if (!_ppvCtx) return; _ppvCtx.vista = v; _ppvRender(); }
function _ppvVistaEfectiva(c){ return c.vista !== 'auto' ? c.vista : (c.d.nVar <= _PPV_LIMITE ? 'pf' : 'vf'); }

// Tabla (HTML) según análisis marcados y vista. Sirve para pantalla e impresión.
function _ppvTabla(c){
  const e = _tdmEsc, d = c.d;
  const tipos = d.tipos.filter(t=>c.sel.has(t.tipo));
  if (!tipos.length) return '<div class="ppv-vacio">Marque al menos un análisis.</div>';
  if (!d.especies.length) return '<div class="ppv-vacio">Sin variedades en Material para este registro.</div>';
  const plagas = []; tipos.forEach(t=>t.plagas.forEach(p=>plagas.push(Object.assign({tipo:t.tipo}, p))));
  const vars = []; d.especies.forEach(es=>es.vars.forEach(v=>vars.push(Object.assign({esp:es.esp, norm:es.norm}, v))));
  const celda = (p, v)=> !_ppvAplica(p, v.norm) ? '<td class="ppv-na">—</td>'
    : (_ppvMuestrea(v.b) ? '<td class="ppv-ok">●</td>' : '<td class="ppv-no">○</td>');
  const muestras = p=>{
    const vs = vars.filter(v=>_ppvMuestrea(v.b) && _ppvAplica(p, v.norm));
    return _ppvPorGenero(p) ? new Set(vs.map(v=>v.norm.split(' ')[0])).size : vs.length;
  };
  const nPlagasVar = v=> _ppvMuestrea(v.b) ? plagas.filter(p=>_ppvAplica(p, v.norm)).length : '—';
  const obl = p=> p.obl ? ' <span class="ppv-obl">OBL</span>' : '';
  const nMuestrear = vars.filter(v=>_ppvMuestrea(v.b)).length;
  let h = '';
  if (_ppvVistaEfectiva(c) === 'pf'){
    // Plagas en filas, variedades en columnas (agrupadas por especie).
    h += `<table class="ppv-t"><thead><tr><th rowspan="2" class="ppv-fix">Análisis / plaga</th>`;
    d.especies.forEach(es=>{ h += `<th colspan="${es.vars.length}" class="ppv-esp ppv-sep">${e(es.esp)}</th>`; });
    h += `<th rowspan="2" class="ppv-sep">Muestras</th></tr><tr>`;
    d.especies.forEach(es=>es.vars.forEach((v,i)=>{
      h += `<th class="${i?'':'ppv-sep'}${_ppvMuestrea(v.b)?'':' ppv-nob'}"><span class="ppv-vn">${e(v.variedad)}</span><br>${_brotChip(v.b, true).replace(' · ', '<br>')}</th>`;
    }));
    h += `</tr></thead><tbody>`;
    tipos.forEach(t=>{
      h += `<tr><td class="ppv-tipo" colspan="${vars.length + 2}">${e(t.tipo)}</td></tr>`;
      t.plagas.forEach(p0=>{
        const p = Object.assign({tipo:t.tipo}, p0);
        h += `<tr><td class="ppv-fix ppv-pl">${e(p.plaga)}${obl(p)}</td>`;
        d.especies.forEach(es=>es.vars.forEach((v,i)=>{
          h += celda(p, Object.assign({norm:es.norm}, v)).replace('<td class="', '<td class="' + (i?'':'ppv-sep '));
        }));
        h += `<td class="ppv-n ppv-sep">${muestras(p)}</td></tr>`;
      });
    });
    h += `</tbody><tfoot><tr><td class="ppv-fix">N° plagas por variedad</td>`;
    d.especies.forEach(es=>es.vars.forEach((v,i)=>{ h += `<td class="ppv-n${i?'':' ppv-sep'}">${nPlagasVar(Object.assign({norm:es.norm}, v))}</td>`; }));
    h += `<td class="ppv-sep"></td></tr></tfoot></table>`;
  } else {
    // Variedades en filas, plagas en columnas (agrupadas por análisis).
    h += `<table class="ppv-t"><thead><tr><th rowspan="2" class="ppv-fix">Especie / variedad</th><th rowspan="2">Brotación</th>`;
    tipos.forEach(t=>{ h += `<th colspan="${t.plagas.length}" class="ppv-esp ppv-sep" style="font-style:normal">${e(t.tipo)}</th>`; });
    h += `<th rowspan="2" class="ppv-sep">N° plagas</th></tr><tr>`;
    tipos.forEach(t=>t.plagas.forEach((p,i)=>{ h += `<th class="ppv-ph${i?'':' ppv-sep'}${p.obl?' ppv-ph-obl':''}">${e(p.plaga)}${p.obl?'<br><span class="ppv-obl">OBL</span>':''}</th>`; }));
    h += `</tr></thead><tbody>`;
    d.especies.forEach(es=>{
      h += `<tr><td class="ppv-tipo ppv-it" colspan="${plagas.length + 3}">${e(es.esp)} <span class="ppv-cnt">· ${es.vars.length} variedad${es.vars.length===1?'':'es'}</span></td></tr>`;
      es.vars.forEach(v0=>{
        const v = Object.assign({norm:es.norm}, v0);
        h += `<tr class="${_ppvMuestrea(v.b)?'':'ppv-nobr'}"><td class="ppv-fix ppv-var">${e(v.variedad)}</td><td>${_brotChip(v.b, true)}</td>`;
        tipos.forEach(t=>t.plagas.forEach((p,i)=>{ h += celda(p, v).replace('<td class="', '<td class="' + (i?'':'ppv-sep ')); }));
        h += `<td class="ppv-n ppv-sep">${nPlagasVar(v)}</td></tr>`;
      });
    });
    h += `</tbody><tfoot><tr><td class="ppv-fix">Muestras por plaga</td><td class="ppv-n">${nMuestrear} de ${vars.length}</td>`;
    tipos.forEach(t=>t.plagas.forEach((p0,i)=>{ h += `<td class="ppv-n${i?'':' ppv-sep'}">${muestras(Object.assign({tipo:t.tipo}, p0))}</td>`; }));
    h += `<td class="ppv-sep"></td></tr></tfoot></table>`;
  }
  return h;
}

function _ppvCabecera(d){
  const e = _tdmEsc;
  return `<span class="ppv-mono"><b>${e(_tdmRotulo(d))}</b></span>${d.res&&d.sol?' · Sol. '+e(d.sol):''}${d.importador?' · '+e(d.importador):''}${d.origen?' · Origen: <b>'+e(d.origen)+'</b>':''}${d.cubiculo?' · Cubículo <span class="ppv-mono">'+e(d.cubiculo)+'</span>':''} · <b>${d.nVar} variedad${d.nVar===1?'':'es'}</b>`;
}
function _ppvNotas(c){
  const d = c.d, e = _tdmEsc;
  let n = 'Muestras = variedades que brotaron o sin brotación registrada; las que no brotaron o no se recibieron no se muestrean.';
  if (c.d.tipos.some(t=>c.sel.has(t.tipo) && t.plagas.some(_ppvPorGenero))) n += ' Análisis por género (spp.): una muestra por género.';
  if (d.complTxt) n += ' Complementarios: ' + e(d.complTxt) + '.';
  return n;
}

function _ppvRender(){
  const box = document.getElementById('ppv-box'); if (!box || !_ppvCtx) return;
  const c = _ppvCtx, d = c.d, e = _tdmEsc, ve = _ppvVistaEfectiva(c);
  const chips = d.tipos.map(t=>`<label class="ppv-chip${c.sel.has(t.tipo)?' on':''}"><input type="checkbox"${c.sel.has(t.tipo)?' checked':''} onchange="_ppvToggleTipo('${e(t.tipo).replace(/'/g,"\\'")}', this.checked)"> ${e(t.tipo)}</label>`).join('');
  const seg = [['auto','Automática'],['pf','Plagas en filas'],['vf','Variedades en filas']]
    .map(([v,l])=>`<button type="button" class="${c.vista===v?'on':''}" onclick="_ppvVista(${jsq(v)})">${l}</button>`).join('');
  box.innerHTML = `<div class="ppv-sub">${_ppvCabecera(d)}</div>
    <div class="ppv-ctl">
      <div><span class="ppv-lb">Análisis</span>${chips || '<span class="ppv-cnt">Sin análisis en Etapa IV</span>'}</div>
      <div><span class="ppv-lb">Vista</span><span class="ppv-seg">${seg}</span></div>
      <div class="ppv-acc"><button type="button" class="btn btn-gh btn-sm" onclick="_ppvExcel()">Exportar Excel</button><button type="button" class="btn btn-gh btn-sm" onclick="_ppvImprimir()">Imprimir análisis marcados</button></div>
    </div>
    <div class="ppv-ley"><span><span class="ppv-ok">●</span> corresponde analizar</span><span><span class="ppv-no">○</span> no se muestrea</span><span>— no aplica a la especie</span><span><span class="ppv-obl">OBL</span> obligatoria</span>${c.vista==='auto'?'<span>Vista automática: '+(ve==='pf'?'plagas en filas':'variedades en filas')+' (límite '+_PPV_LIMITE+' variedades)</span>':''}</div>
    <div class="ppv-wrap">${_ppvTabla(c)}</div>
    <div class="ppv-nota">${_ppvNotas(c)}</div>`;
}

function _ppvImprimir(){
  const c = _ppvCtx; if (!c) return;
  const d = c.d, e = _tdmEsc;
  const marcados = d.tipos.filter(t=>c.sel.has(t.tipo)).map(t=>t.tipo).join(' · ');
  const css = `@page{size:letter ${_ppvVistaEfectiva(c)==='pf' && d.nVar>6 ? 'landscape' : 'portrait'};margin:12mm}
*{box-sizing:border-box}body{margin:0;font-family:'IBM Plex Sans',Arial,sans-serif;color:#0F172A;font-size:9pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1{font-size:13pt;margin:0 0 2px;font-weight:600}.sub{color:#334155;margin-bottom:8px}.ppv-mono{font-family:'IBM Plex Mono',Consolas,monospace}
.cab{display:flex;align-items:center;gap:10px;border-bottom:1px solid #CBD5E1;padding-bottom:6px;margin-bottom:8px}.cab img{width:40px;height:36px;object-fit:contain}.cab b{color:#005691}
${_PPV_CSS_TABLA}
.ppv-wrap{overflow:visible}.ppv-fix{position:static}
.brot-chip{display:inline-block;border:1px solid;border-radius:4px;padding:0 4px;font-size:7.5pt;font-weight:600;white-space:nowrap}
.ppv-nota{font-size:8pt;color:#475569;margin-top:6px}.pie{display:flex;justify-content:space-between;border-top:1px solid #CBD5E1;margin-top:10px;padding-top:4px;font-size:7.5pt;color:#475569}
.ppv-t{font-size:8pt}.ppv-t th,.ppv-t td{padding:2px 4px}tr{page-break-inside:avoid}thead{display:table-header-group}`;
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Plagas por variedad · ${e(_tdmRotulo(d))}</title>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600;700&family=IBM+Plex+Mono:wght@400;700&display=swap" rel="stylesheet"><style>${css}</style></head><body>
<div class="cab">${SAG_LOGO?`<img src="${SAG_LOGO}" alt="SAG">`:''}<div><b>Servicio Agrícola y Ganadero</b><br>RED SAG de Laboratorios · Estación de Cuarentena Agrícola</div></div>
<h1>Plagas a analizar por variedad</h1><div class="sub">${_ppvCabecera(d)}<br>Análisis: ${e(marcados)}</div>
${_ppvTabla(c)}<div class="ppv-nota">${_ppvNotas(c)}</div>
<div class="pie"><span>Generada desde Base de Datos ECA · ${e(_tdmAhora())}</span><span>${e(_tdmRotulo(d))}</span></div></body></html>`;
  const w = window.open('', '_blank');
  if (!w){ setS('El navegador bloqueó la ventana. Permita ventanas emergentes para este sitio.','warn'); return; }
  w.document.open(); w.document.write(html); w.document.close();
  const imprimir = ()=>{ try{ w.focus(); w.print(); }catch(err){} };
  try { (w.document.fonts && w.document.fonts.ready) ? w.document.fonts.ready.then(()=>setTimeout(imprimir,250)) : setTimeout(imprimir,700); }
  catch(err){ setTimeout(imprimir,700); }
}

function _ppvExcel(){
  const c = _ppvCtx; if (!c) return;
  if (typeof XLSX === 'undefined'){ setS('La librería de Excel aún no carga. Intente en unos segundos.','warn'); return; }
  const d = c.d, tipos = d.tipos.filter(t=>c.sel.has(t.tipo));
  if (!tipos.length){ setS('Marque al menos un análisis.','warn'); return; }
  const brot = b=> !b ? '' : ({muestrear:'Muestrear'+(b.n?' · '+b.n+' pl.':''), nobroto:'No brotó', verificar:'Verificar brote', norecibida:'No recibida'})[b.estado] || '';
  const aoa = [['Plagas a analizar por variedad · ' + _tdmRotulo(d) + (d.importador?' · '+d.importador:'')], [],
    ['Especie','Variedad','Brotación','Análisis','Plaga','Obligatoria','Corresponde']];
  d.especies.forEach(es=>es.vars.forEach(v=>tipos.forEach(t=>t.plagas.forEach(p=>{
    const ap = _ppvAplica(p, es.norm);
    aoa.push([es.esp, v.variedad, brot(v.b), t.tipo, p.plaga, p.obl?'Sí':'', !ap ? 'No aplica' : (_ppvMuestrea(v.b) ? 'Sí' : 'No se muestrea')]);
  }))));
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{wch:20},{wch:18},{wch:18},{wch:15},{wch:38},{wch:11},{wch:15}];
  const hs = {font:{bold:true,color:{rgb:'FFFFFF'}}, fill:{fgColor:{rgb:'005691'}}, alignment:{horizontal:'center'}};
  for (let i=0;i<7;i++){ const r = XLSX.utils.encode_cell({r:2,c:i}); if (ws[r]) ws[r].s = hs; }
  if (ws['A1']) ws['A1'].s = {font:{bold:true,sz:12}};
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Plagas por variedad');
  XLSX.writeFile(wb, 'Plagas_por_variedad_' + _tdmRotulo(d).replace(/[^\w]+/g,'_') + '.xlsx');
  setS('Excel descargado.','ok');
}

// ── PDF (ventana de impresión) ──────────────────────────────────────────
function _tdmHojaHtml(d, o){
  const e = _tdmEsc;
  const kv = (l,v,cls)=>`<div class="kv${cls?' '+cls:''}"><div class="k">${l}</div><div class="v">${e(v||'—')}</div></div>`;
  let h = `<section class="hoja">
  <header class="cab">
    ${SAG_LOGO?`<img class="logo" src="${SAG_LOGO}" alt="SAG">`:'<div class="logo">SAG</div>'}
    <div class="inst"><b>Servicio Agrícola y Ganadero</b><span>RED SAG de Laboratorios · Estación de Cuarentena Agrícola</span></div>
    <div class="cod"><span class="mono">${e(_tdmCodigoArchivo(d))}</span><span>Emitida ${e(_tdmAhora().substring(0,10))}</span></div>
  </header>
  <div class="micro" aria-hidden="true">${e(_TDM_MICRO.repeat(14))}</div>
  <div class="tit">
    <div><h1>Ficha bitácora de toma de muestras (TDM)</h1><div class="sub">Cuarentena de posentrada · registro para archivo del expediente</div></div>
    <div class="resbox"><div class="mono">${d.res?'RES.':'SOLICITUD'}</div><div class="n">${e(d.res ? d.res+(d.anio?' / '+d.anio:'') : d.sol)}</div></div>
  </div>
  <div class="grid">
    ${kv('Solicitud', d.sol+(d.fsol?' · '+d.fsol:''))}
    ${kv('Importador · RUT', (d.importador||'—')+(d.rut?' · '+d.rut:''),'c2')}
    ${kv('Origen', d.origen)}
    ${kv('Especie(s) · variedades', d.especiesTxt,'c2 it')}
    ${kv('Variedades (recibidas/total)', d.varTxt)}
    ${kv('Cubículo · N° plantas', (d.cubiculo||'—')+(d.nPlantas?' · '+d.nPlantas+' plantas':''))}
    ${kv('Fecha de ingreso a la ECA', d.ingreso,'c2 hl')}
    ${kv('Fecha de injertación', d.injertacion,'c2 hl')}
    ${d.muestrearTxt ? kv('Variedades a muestrear', d.muestrearTxt,'c2') : ''}
    ${d.condTxt ? kv('Condición ambiental al emitir', d.condTxt, d.muestrearTxt ? 'c2' : 'c4') : ''}
  </div>`;
  let sec = 0;
  if(o.plagas){
    sec++;
    h += `<h2>${sec} · Plagas a analizar</h2><table class="t-pl"><thead><tr><th style="width:14%">Análisis</th><th>Plaga</th><th style="width:36%">Especie</th>${o.resultados?'<th style="width:12%">Resultado</th><th style="width:11%">Informe</th>':''}</tr></thead><tbody>`;
    if(!d.plagas.length) h += `<tr><td colspan="${o.resultados?5:3}" class="vacio">Sin plagas cargadas en Etapa IV.</td></tr>`;
    d.plagas.forEach(p=>{
      h += `<tr><td class="c">${e(p.analisis)}</td><td class="it">${e(p.plaga)}${p.obligatoria?' <span class="ob">Obligatoria</span>':''}</td><td class="it">${e(p.especies.join(' · '))}</td>${o.resultados?`<td class="c">${e(p.resultado)}</td><td class="mono c">${e(p.informe)}</td>`:''}</tr>`;
    });
    h += `</tbody></table>`;
  }
  if(o.muestreos){
    sec++;
    h += `<h2>${sec} · Registro de muestreos y envío SISVEG</h2><table class="t-ms"><thead><tr><th style="width:14%">Fecha TDM</th><th class="fit">Análisis</th><th style="width:12%">Folio SISVEG</th><th>Correlativo(s)</th><th style="width:9%">N° muestras</th><th style="width:9%">N° análisis</th><th style="width:12%">Fecha de envío</th><th class="min">Firma muestreador</th></tr></thead><tbody class="mono">`;
    d.muestreos.forEach(m=>{
      h += `<tr><td>${e(m.tdm||'—')}</td><td class="sans fit">${e(m.analisis)}</td><td>${e(m.folio||'—')}</td><td>${e(m.corr||'—')}</td><td>${e(m.nMuestras)}</td><td>${e(m.nAnalisis)}</td><td>${e(m.envio||'—')}</td><td class="min"></td></tr>`;
    });
    d.pendientes.forEach(p=>{
      h += `<tr class="pend"><td class="sans"><b>Pendiente</b>${p.estim?'<div class="prog">prog. '+e(p.estim)+'</div>':''}</td><td class="sans fit">${e(p.analisis)}</td><td></td><td></td><td></td><td></td><td></td><td class="min"></td></tr>`;
    });
    if(!d.muestreos.length && !d.pendientes.length) h += `<tr><td colspan="8" class="vacio sans">Sin análisis cargados.</td></tr>`;
    h += `</tbody></table><div class="nota">Total enviado: ${d.totalMuestras} muestra${d.totalMuestras===1?'':'s'} · ${d.totalAnalisis} análisis en ${d.nFolios} folio${d.nFolios===1?'':'s'}${d.pendientes.length?'. Las filas «Pendiente» se completan a mano y luego se registran en la Etapa IV.':'.'}</div>`;
    if(d.noMuestreables && d.noMuestreables.length) h += `<div class="nota" style="color:#92400E"><b>No muestreables:</b> ${d.noMuestreables.map(e).join('; ')}.</div>`;
  }
  if(o.firmas){
    sec++;
    h += `<div class="blk"><h2>${sec} · Observaciones</h2><div class="linea"></div><div class="linea"></div>
    <div class="firmas"><div><span class="fl"></span><b>Responsable de muestreo</b><small>Nombre, firma y fecha</small></div><div><span class="fl"></span><b>V° B° Encargado ECA</b><small>Nombre, firma y fecha</small></div></div></div>`;
  }
  h += `<footer class="pie"><span>Generada desde Base de Datos ECA · datos al ${e(_tdmAhora())}</span><span>${e(_tdmRotulo(d))}</span></footer></section>`;
  return h;
}

function _tdmPdf(lista, o){
  if(!lista.length) return;
  const css = `@page{size:letter;margin:12mm 13mm}
*{box-sizing:border-box}body{margin:0;font-family:'IBM Plex Sans',Arial,sans-serif;color:#0F172A;font-size:9pt;line-height:1.3;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.hoja{page-break-after:always;break-after:page}.hoja:last-child{page-break-after:auto;break-after:auto}
.mono{font-family:'IBM Plex Mono',Consolas,monospace}
.cab{display:flex;align-items:center;gap:12px;padding-bottom:6px}
.cab .logo{width:46px;height:42px;object-fit:contain;border:1px solid #005691;border-radius:5px;padding:2px;color:#005691;font-weight:700;display:flex;align-items:center;justify-content:center}
.inst{flex:1;display:flex;flex-direction:column}.inst b{color:#005691;font-weight:600}.inst span{color:#334155}
.cod{text-align:right;display:flex;flex-direction:column;color:#334155}
.micro{height:1.8pt;line-height:1.8pt;font-size:1.6pt;font-weight:400;letter-spacing:.02em;white-space:nowrap;overflow:hidden;color:#C3CDD9;margin-bottom:10px}
.tit{display:flex;align-items:flex-end;gap:12px;margin-bottom:10px}.tit>div:first-child{flex:1}
h1{margin:0;font-size:15pt;font-weight:600;letter-spacing:-.01em}.sub{color:#334155}
.resbox{border:2px solid #005691;border-radius:5px;padding:3px 12px;text-align:center;color:#005691}.resbox .mono{font-size:8.5pt;letter-spacing:.06em}.resbox .n{font-size:15pt;font-weight:700;line-height:1.1}
.grid{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #94A3B8;border-radius:5px;overflow:hidden;margin-bottom:8px}
.kv{padding:4px 9px;border-right:1px solid #CBD5E1;border-bottom:1px solid #CBD5E1}.kv.c2{grid-column:span 2}
.kv .k{font-size:8.5pt;color:#475569}.kv .v{font-weight:600}.kv.it .v{font-style:italic}.kv.c4{grid-column:span 4}.kv.hl{background:#EEF5FB}.kv.hl .v{font-family:'IBM Plex Mono',Consolas,monospace;font-weight:700}
h2{break-after:avoid;page-break-after:avoid;margin:10px 0 4px;font-size:9.5pt;font-weight:700;color:#005691;text-transform:uppercase;letter-spacing:.05em}
table{width:100%;border-collapse:collapse;font-size:8.5pt}th,td{border:1px solid #94A3B8;padding:2px 5px;text-align:left;vertical-align:top}
thead th{background:#EEF5FB;font-weight:600}thead{display:table-header-group}tr{page-break-inside:avoid}
td.it{font-style:italic}.r{text-align:right}.sans{font-family:'IBM Plex Sans',Arial,sans-serif}
.ob{font-style:normal;font-size:7.5pt;font-weight:700;color:#B91C1C;border:1px solid #B91C1C;border-radius:3px;padding:0 3px;margin-left:3px}
tr.pend td{background:#FAFAFA;height:20px}tr.pend b{color:#92400E;font-weight:600}.prog{font-size:7.5pt;color:#64748B;white-space:nowrap}
.blk{break-inside:avoid;page-break-inside:avoid}
.t-ms th,.t-ms td{text-align:center}.t-ms .fit{width:1%;white-space:nowrap}.t-ms .min{width:1%}.t-pl th,.t-pl td.c{text-align:center}
.vacio{color:#64748B;text-align:center}.nota{font-size:8.5pt;color:#475569;margin-top:4px}
.linea{border-bottom:1px solid #94A3B8;height:18px}
.firmas{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:95px}.firmas div{display:flex;flex-direction:column;align-items:center}
.fl{width:100%;border-top:1px solid #0F172A;margin-bottom:3px}.firmas small{color:#475569}
.pie{display:flex;justify-content:space-between;border-top:1px solid #CBD5E1;margin-top:14px;padding-top:4px;font-size:8pt;color:#475569}`;
  const titulo = lista.length===1 ? 'Ficha TDM ' + _tdmRotulo(lista[0]) : 'Fichas TDM (' + lista.length + ')';
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${_tdmEsc(titulo)}</title>
<meta name="author" content="${_tdmEsc(_TDM_AUTOR)}"><meta name="generator" content="Base de Datos ECA v2 · ${_TDM_HUELLA}">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600;700&family=IBM+Plex+Mono:wght@400;700&display=swap" rel="stylesheet">
<style>${css}</style></head><body>${lista.map(d=>_tdmHojaHtml(d,o)).join('')}</body></html>`;
  const w = window.open('', '_blank');
  if(!w){ setS('El navegador bloqueó la ventana. Permita ventanas emergentes para este sitio.','warn'); return; }
  w.document.open(); w.document.write(html); w.document.close();
  const imprimir = ()=>{ try{ w.focus(); w.print(); }catch(e){} };
  try { (w.document.fonts && w.document.fonts.ready) ? w.document.fonts.ready.then(()=>setTimeout(imprimir,250)) : setTimeout(imprimir,700); }
  catch(e){ setTimeout(imprimir,700); }
  setS(lista.length===1 ? 'Ficha TDM lista: elija «Guardar como PDF» en la ventana de impresión.' : lista.length+' fichas TDM listas para imprimir o guardar como PDF.','ok');
}

// ── Word (.docx) ────────────────────────────────────────────────────────
function _tdmDocx(lista, o){
  if(!lista.length) return;
  const W = 10500;   // carta 12240 − márgenes 870 × 2
  const r = (txt, op)=>_wxRun(txt, Object.assign({}, op||{}));
  const par = (runs, op)=>{
    op = op||{};
    const jc = `<w:jc w:val="${op.jc||'left'}"/>`;
    const sp = `<w:spacing w:before="${op.before||0}" w:after="${op.after==null?60:op.after}" w:line="${op.line||240}" w:lineRule="auto"/>`;
    const bd = op.bottom ? `<w:pBdr><w:bottom w:val="single" w:sz="${op.bottom}" w:space="1" w:color="005691"/></w:pBdr>` : '';
    const brk = op.pageBreak ? '<w:pageBreakBefore/>' : '';
    return `<w:p><w:pPr>${brk}${bd}${sp}${jc}</w:pPr>${Array.isArray(runs)?runs.join(''):runs}</w:p>`;
  };
  const cell = (content, w, op)=>{
    op = op||{};
    const shd = op.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${op.fill}"/>` : '';
    const span = op.span ? `<w:gridSpan w:val="${op.span}"/>` : '';
    const runs = Array.isArray(content) ? content.join('') : content;
    return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span}${shd}<w:tcMar><w:top w:w="40" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:left w:w="90" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tcMar></w:tcPr><w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="${op.jc||'left'}"/></w:pPr>${runs}</w:p></w:tc>`;
  };
  const tabla = (filas, grid, op)=>{
    op = op||{};
    const b = op.noBorder ? 'nil' : 'single';
    return `<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>
<w:top w:val="${b}" w:sz="4" w:space="0" w:color="94A3B8"/><w:left w:val="${b}" w:sz="4" w:space="0" w:color="94A3B8"/><w:bottom w:val="${b}" w:sz="4" w:space="0" w:color="94A3B8"/><w:right w:val="${b}" w:sz="4" w:space="0" w:color="94A3B8"/><w:insideH w:val="${b}" w:sz="4" w:space="0" w:color="94A3B8"/><w:insideV w:val="${b}" w:sz="4" w:space="0" w:color="94A3B8"/>
</w:tblBorders></w:tblPr><w:tblGrid>${grid.map(g=>`<w:gridCol w:w="${g}"/>`).join('')}</w:tblGrid>${filas.join('')}</w:tbl>`;
  };
  const fila = (cells, hdr)=>`<w:tr>${hdr?'<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>':'<w:trPr><w:cantSplit/></w:trPr>'}${cells.join('')}</w:tr>`;
  const AZ = '005691', GR = '475569', S = 17, SS = 15;   // tamaños en medios puntos
  const h2 = (txt)=>par(r(txt.toUpperCase(), {bold:true, color:AZ, size:S}), {before:200, after:80});
  const kvc = (lbl, val, w, op, span)=>cell([r(lbl, {color:GR, size:SS}), '<w:r><w:br/></w:r>', r(val||'—', {bold:true, size:S, italic:!!(op&&op.italic)})], w, {fill:(op&&op.fill)||'', span:span||0});

  let body = '';
  lista.forEach((d, idx)=>{
    // Encabezado: institución a la izquierda, código de archivo a la derecha.
    body += tabla([fila([
      cell([r('Servicio Agrícola y Ganadero', {bold:true, color:AZ, size:S}), '<w:r><w:br/></w:r>', r('RED SAG de Laboratorios · Estación de Cuarentena Agrícola', {size:SS, color:'334155'})], 7000),
      cell([r(_tdmCodigoArchivo(d), {size:SS, color:'334155'}), '<w:r><w:br/></w:r>', r('Emitida '+_tdmAhora().substring(0,10), {size:SS, color:'334155'})], 3500, {jc:'right'})
    ])], [7000,3500], {noBorder:true}).replace('<w:tbl>', idx ? '<w:p><w:pPr><w:pageBreakBefore/><w:spacing w:after="0"/></w:pPr></w:p><w:tbl>' : '<w:tbl>');
    // Microtexto: a simple vista, una línea; con zoom se lee la autoría.
    body += par(r(_TDM_MICRO.repeat(8), {color:'C3CDD9', size:3}), {after:120, line:160});
    body += tabla([fila([
      cell([r('Ficha bitácora de toma de muestras (TDM)', {bold:true, size:28}), '<w:r><w:br/></w:r>', r('Cuarentena de posentrada · registro para archivo del expediente', {size:SS, color:'334155'})], 7700, {}),
      cell([r(d.res?'RES.':'SOLICITUD', {size:SS, color:AZ}), '<w:r><w:br/></w:r>', r(d.res ? d.res+(d.anio?' / '+d.anio:'') : d.sol, {bold:true, size:28, color:AZ})], 2800, {jc:'center'})
    ])], [7700,2800], {noBorder:true});
    body += par(r(''), {after:60});
    const q = 2625;
    body += tabla([
      fila([kvc('Solicitud', d.sol+(d.fsol?' · '+d.fsol:''), q), kvc('Importador · RUT', (d.importador||'—')+(d.rut?' · '+d.rut:''), q*2, null, 2), kvc('Origen', d.origen, q)]),
      fila([kvc('Especie(s) · variedades', d.especiesTxt, q*2, {italic:true}, 2), kvc('Variedades (recibidas/total)', d.varTxt, q), kvc('Cubículo · N° plantas', (d.cubiculo||'—')+(d.nPlantas?' · '+d.nPlantas+' plantas':''), q)]),
      fila([kvc('Fecha de ingreso a la ECA', d.ingreso, q*2, {fill:'EEF5FB'}, 2), kvc('Fecha de injertación', d.injertacion, q*2, {fill:'EEF5FB'}, 2)])
    ].concat(d.muestrearTxt ? [fila([kvc('Variedades a muestrear', d.muestrearTxt, q*4, null, 4)])] : [])
     .concat(d.condTxt ? [fila([kvc('Condición ambiental al emitir', d.condTxt, q*4, null, 4)])] : []), [q,q,q,q]);
    let sec = 0;
    const th = (t, w, jc)=>cell(r(t, {bold:true, size:SS}), w, {fill:'EEF5FB', jc:jc||'left'});
    const td = (t, w, op)=>cell(r(t||'', Object.assign({size:SS}, op||{})), w, op && op.jc ? {jc:op.jc} : {});
    if(o.plagas){
      sec++; body += h2(sec+' · Plagas a analizar');
      const G = o.resultados ? [1500,3600,3100,1200,1100] : [1700,4900,3900];
      const filas = [fila([th('Análisis',G[0],'center'), th('Plaga',G[1],'center'), th('Especie',G[2],'center')].concat(o.resultados?[th('Resultado',G[3],'center'), th('Informe',G[4],'center')]:[]), true)];
      if(!d.plagas.length) filas.push(fila([cell(r('Sin plagas cargadas en Etapa IV.', {size:SS, color:'64748B'}), W, {span:G.length, jc:'center'})]));
      d.plagas.forEach(p=>{
        const pl = cell([r(p.plaga, {italic:true, size:SS})].concat(p.obligatoria?[r('  OBLIGATORIA', {bold:true, color:'B91C1C', size:12})]:[]), G[1]);
        filas.push(fila([td(p.analisis,G[0],{jc:'center'}), pl, td(p.especies.join(' · '),G[2],{italic:true})].concat(o.resultados?[td(p.resultado,G[3],{jc:'center'}), td(p.informe,G[4],{jc:'center'})]:[])));
      });
      body += tabla(filas, G);
    }
    if(o.muestreos){
      sec++; body += h2(sec+' · Registro de muestreos y envío SISVEG');
      // Análisis: ancho ajustado al texto más largo (≈80 twips por carácter + márgenes).
      const anLen = Math.max('Análisis'.length, ...d.muestreos.map(m=>String(m.analisis||'').length), ...d.pendientes.map(p=>String(p.analisis||'').length));
      const anW = Math.min(1750, Math.max(800, anLen*80 + 220));
      // Fecha TDM · Análisis · Folio · Correlativo(s) (absorbe el resto) · N° muestras · N° análisis · Fecha de envío · Firma (mínimo).
      const G = [1500,anW,1300,0,1000,1000,1350,1150];
      G[3] = W - G.reduce((a,b)=>a+b,0);
      const C = {jc:'center'};
      const filas = [fila([th('Fecha TDM',G[0],'center'), th('Análisis',G[1],'center'), th('Folio SISVEG',G[2],'center'), th('Correlativo(s)',G[3],'center'), th('N° muestras',G[4],'center'), th('N° análisis',G[5],'center'), th('Fecha de envío',G[6],'center'), th('Firma muestreador',G[7],'center')], true)];
      d.muestreos.forEach(m=>filas.push(fila([td(m.tdm||'—',G[0],C), td(m.analisis,G[1],C), td(m.folio||'—',G[2],C), td(m.corr||'—',G[3],C), td(String(m.nMuestras),G[4],C), td(String(m.nAnalisis),G[5],C), td(m.envio||'—',G[6],C), td('',G[7],C)])));
      d.pendientes.forEach(p=>filas.push(fila([cell([r('Pendiente', {bold:true, color:'92400E', size:SS})].concat(p.estim?['<w:r><w:br/></w:r>', r('prog. '+p.estim, {size:13, color:'64748B'})]:[]), G[0], C), td(p.analisis,G[1],C), td('',G[2],C), td('',G[3],C), td('',G[4],C), td('',G[5],C), td('',G[6],C), td('',G[7],C)])));
      if(!d.muestreos.length && !d.pendientes.length) filas.push(fila([cell(r('Sin análisis cargados.', {size:SS, color:'64748B'}), W, {span:8, jc:'center'})]));
      body += tabla(filas, G);
      body += par(r('Total enviado: '+d.totalMuestras+' muestra'+(d.totalMuestras===1?'':'s')+' · '+d.totalAnalisis+' análisis en '+d.nFolios+' folio'+(d.nFolios===1?'':'s')+(d.pendientes.length?'. Las filas «Pendiente» se completan a mano y luego se registran en la Etapa IV.':'.'), {size:SS, color:GR}), {before:60});
      if(d.noMuestreables && d.noMuestreables.length) body += par([r('No muestreables: ', {bold:true, size:SS, color:'92400E'}), r(d.noMuestreables.join('; ') + '.', {size:SS, color:'92400E'})], {before:40});
    }
    if(o.firmas){
      sec++; body += h2(sec+' · Observaciones');
      body += par(r(''), {bottom:4, after:200}) + par(r(''), {bottom:4, after:1560});
      const f = (t)=>cell([r('______________________________', {color:'0F172A', size:S}), '<w:r><w:br/></w:r>', r(t, {bold:true, size:S}), '<w:r><w:br/></w:r>', r('Nombre, firma y fecha', {size:SS, color:GR})], 5250, {jc:'center'});
      body += tabla([fila([f('Responsable de muestreo'), f('V° B° Encargado ECA')])], [5250,5250], {noBorder:true});
    }
    body += par([r('Generada desde Base de Datos ECA · datos al '+_tdmAhora()+'   ·   '+_tdmRotulo(d), {size:14, color:GR})], {before:200, after:0});
  });

  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="720" w:right="870" w:bottom="720" w:left="870" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:color w:val="0F172A"/><w:sz w:val="18"/><w:szCs w:val="18"/><w:lang w:val="es-CL"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults></w:styles>`;
  const ahoraIso = new Date().toISOString().replace(/\.\d+Z$/,'Z');
  const tit = lista.length===1 ? 'Ficha bitácora TDM · '+_tdmRotulo(lista[0]) : 'Fichas bitácora TDM ('+lista.length+')';
  const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${_wxEsc(tit)}</dc:title><dc:subject>Ficha bitácora de toma de muestras</dc:subject><dc:creator>Estación de Cuarentena Agrícola · SAG</dc:creator><cp:keywords>${_TDM_HUELLA}</cp:keywords><dc:description>Generado con Base de Datos ECA v2 — diseño y desarrollo: ${_wxEsc(_TDM_AUTOR)}</dc:description><cp:lastModifiedBy>Base de Datos ECA</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${ahoraIso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${ahoraIso}</dcterms:modified></cp:coreProperties>`;
  const appXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Base de Datos ECA v2 — diseño y desarrollo: ${_wxEsc(_TDM_AUTOR)}</Application><Company>Servicio Agrícola y Ganadero</Company></Properties>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`;
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`;
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`;
  const zip = _zipCreate();
  zip.add('[Content_Types].xml', contentTypes);
  zip.add('_rels/.rels', rootRels);
  zip.add('docProps/core.xml', coreXml);
  zip.add('docProps/app.xml', appXml);
  zip.add('word/document.xml', docXml);
  zip.add('word/styles.xml', stylesXml);
  zip.add('word/_rels/document.xml.rels', docRels);
  const blob = new Blob([zip.toUint8Array()], {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  const nombre = lista.length===1
    ? 'Ficha_TDM_' + (lista[0].res ? 'Res_'+lista[0].res+(lista[0].anio?'_'+lista[0].anio:'') : 'Sol_'+lista[0].sol) + '.docx'
    : 'Fichas_TDM_' + lista.length + '_expedientes.docx';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click();
  setTimeout(()=>{ document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
  setS('Ficha TDM en Word descargada ('+nombre+').','ok');
}

