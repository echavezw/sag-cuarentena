// ── Informes: trazabilidad de solicitudes repetidas por vencimiento de la resolución ──
//  · Reporte PMG: columna «Caso (sustitución)» y conteo de casos (una solicitud repetida cuenta una vez).
//  · Informe Mensual: la observación indica «Sustituye a…» / «Sustituida por…».
//  · Excel del Informe Mensual: hoja «Casos» con la cadena de solicitudes.
(function(){
  'use strict';
  const S = x => String(x == null ? '' : x).trim();
  const si = () => window.susInfo;
  const resTxt = (res, anio) => res ? 'Res. ' + res + (anio ? '/' + anio : '') : '';

  function textoCaso(rows, imp, sol){
    const s = si(); if(!s) return { de:'', por:'' };
    const dummy = rows && rows.length ? rows : [{ 'Importador':imp, 'Solicitud':sol }];
    const de = s.susDe(dummy), por = s.susPor(dummy);
    return {
      de: de ? 'Sustituye a Sol. ' + de.solAnt + (de.resAnt ? ' (Res. ' + de.resAnt + ')' : '') + ' por vencimiento · intento ' + s.intentoDe(de.imp, de.sol) + '.º' + (de.vinculo === 'Confirmado' ? '' : ' (por confirmar)') : '',
      por: por && por.length ? 'Sustituida por Sol. ' + por.map(x => x.sol + (x.res ? ' (' + resTxt(x.res, x.anio) + ')' : '')).join(', ') + ' · resolución vencida sin recepción' : ''
    };
  }

  // ── Reporte PMG ──
  const _gen = window.generarReportePMG;
  window.generarReportePMG = function(){
    const r = _gen.apply(this, arguments);
    try {
      let casos = 0, rep = 0;
      const sols = new Set(_rptRows.map(x => S(x['Importador']).toLowerCase() + '|' + S(x['Solicitud'])));
      _rptRows.forEach(x => {
        const t = textoCaso([x], x['Importador'], x['Solicitud']);
        x['Caso (sustitución)'] = [t.de, t.por].filter(Boolean).join(' · ');
        const de = si() && si().susDe([x]);
        if(de && sols.has(S(de.imp).toLowerCase() + '|' + de.solAnt)) rep++;
      });
      casos = _rptRows.length - rep;
      if(rep) setS(_rptRows.length + ' solicitudes en el período · ' + casos + ' casos (' + rep + ' solicitud(es) repetida(s) por vencimiento de la resolución).', 'ok');
      if(typeof _renderReportePMG === 'function') _renderReportePMG(_rptRows);
    } catch(e){ console.warn('PMG sustitución', e); }
    return r;
  };
  const _cols = window._rptOrderedCols;
  window._rptOrderedCols = function(){
    const c = _cols.apply(this, arguments);
    try { if(_rptRows.some(x => x['Caso (sustitución)'])) c.push('Caso (sustitución)'); } catch(e){}
    return c;
  };

  // ── Informe Mensual ──
  const _gm = window.generarInformeMensual;
  window.generarInformeMensual = async function(){
    const r = await _gm.apply(this, arguments);
    try {
      (_infRows || []).forEach(x => {
        const [res, anio] = String(x.resAnio || '').split('/');
        const rows = gsData.filter(g => S(g['Res.']) === S(res) && (!anio || fmtD(g['Fecha Res.'] || '').substring(0, 4) === anio));
        if(!rows.length) return;
        const t = textoCaso(rows, rows[0]['Importador'], rows[0]['Solicitud']);
        const add = [t.de, t.por].filter(Boolean).join(' · ');
        if(add && String(x.obs || '').indexOf(add) < 0) x.obs = (x.obs ? x.obs + ' · ' : '') + add;
      });
      if(typeof _renderInformeMensual === 'function') _renderInformeMensual(_infRows);
    } catch(e){ console.warn('Informe mensual sustitución', e); }
    return r;
  };

  function filasCasos(){
    const s = si(); if(!s) return [];
    const vistos = new Set(), out = [];
    const resEnInforme = new Set((_infRows || []).map(x => String(x.resAnio || '').split('/')[0]));
    s.indice().nuevas.forEach(i => {
      const ch = s.cadena(i.imp, i.sol), k = i.imp.toLowerCase() + '|' + ch[0];
      if(vistos.has(k)) return; vistos.add(k);
      const det = ch.map(sol => {
        const rows = gsData.filter(g => S(g['Solicitud']) === S(sol) && S(g['Importador']).toLowerCase() === i.imp.toLowerCase());
        const res = S((rows.find(g => S(g['Res.'])) || {})['Res.']);
        const ap = rows.find(g => S(g['Res.'])), anio = ap ? fmtD(ap['Fecha Res.'] || '').substring(0, 4) : '';
        let venc = ''; try { venc = _plazoVigenciaISO(ap || rows[0] || {}) || ''; } catch(e){}
        return { sol, res, anio, venc, rows };
      });
      if(!det.some(d => d.res && resEnInforme.has(d.res))) return;
      const vinc = i.vinculo;
      out.push([i.imp, ch.length, det.map(d => 'Sol. ' + d.sol + (d.res ? ' (' + resTxt(d.res, d.anio) + ')' : '')).join(' → '),
        det[0].res ? resTxt(det[0].res, det[0].anio) : '', det[0].venc ? (typeof fmtDisplay === 'function' ? fmtDisplay(det[0].venc) : det[0].venc) : '',
        'Sol. ' + det[det.length - 1].sol, det[det.length - 1].res ? resTxt(det[det.length - 1].res, det[det.length - 1].anio) : 'Sin resolución aún', vinc]);
    });
    return out;
  }
  const _xl = window.descargarExcelInformeMensual;
  window.descargarExcelInformeMensual = function(){
    let wf = null;
    try {
      if(typeof XLSX !== 'undefined' && XLSX.writeFile){
        wf = XLSX.writeFile;
        XLSX.writeFile = function(wb, nombre, o){
          try {
            const f = filasCasos();
            if(f.length){
              const aoa = [['Importador', 'Intentos', 'Cadena de solicitudes', 'Resolución original', 'Venció el', 'Solicitud vigente', 'Resolución vigente', 'Vínculo'], ...f];
              const ws = XLSX.utils.aoa_to_sheet(aoa);
              ws['!cols'] = [34, 9, 52, 18, 12, 16, 20, 12].map(w => ({ wch: w }));
              XLSX.utils.book_append_sheet(wb, ws, 'Casos');
            }
          } catch(e){ console.warn('Hoja Casos', e); }
          return wf.call(XLSX, wb, nombre, o);
        };
      }
      return _xl.apply(this, arguments);
    } finally { if(wf) XLSX.writeFile = wf; }
  };
})();
