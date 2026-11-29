// ══════════════════════════════════════════════════════════════════════════
// ETIQUETAS DE MUESTREO (sin folio ni correlativo)
// Se imprimen ANTES de tomar la muestra: Res./año, cubículo, especie, variedad
// y tipo de análisis. Las variedades salen de Material (fuente de verdad).
// Se abren desde Etapa IV (registro cargado) o desde Seguimiento de
// Actividades (varias resoluciones marcadas). Formatos compatibles con hojas
// autoadhesivas estándar y líneas de corte opcionales para papel normal.
// ══════════════════════════════════════════════════════════════════════════
const ETQ_FORMATOS = {
  a4_24: { nombre: 'A4 · 24 por hoja · 70 × 37 mm (Avery 3474 / Apli 1273)', pw: 210, ph: 297, cols: 3, rows: 8, w: 70, h: 37, ml: 0, mt: 0.5, gx: 0, gy: 0 },
  a4_21: { nombre: 'A4 · 21 por hoja · 63,5 × 38,1 mm (Avery L7160)', pw: 210, ph: 297, cols: 3, rows: 7, w: 63.5, h: 38.1, ml: 7.25, mt: 15.15, gx: 2.5, gy: 0 },
  a4_14: { nombre: 'A4 · 14 por hoja · 99,1 × 38,1 mm (Avery L7163) — recomendado', pw: 210, ph: 297, cols: 2, rows: 7, w: 99.1, h: 38.1, ml: 4.65, mt: 15.15, gx: 2.5, gy: 0 },
  lt_30: { nombre: 'Carta · 30 por hoja · 66,7 × 25,4 mm (Avery 5160)', pw: 215.9, ph: 279.4, cols: 3, rows: 10, w: 66.7, h: 25.4, ml: 4.8, mt: 12.7, gx: 3.2, gy: 0 },
  lt_20: { nombre: 'Carta · 20 por hoja · 101,6 × 25,4 mm (Avery 5161)', pw: 215.9, ph: 279.4, cols: 2, rows: 10, w: 101.6, h: 25.4, ml: 4.0, mt: 12.7, gx: 4.8, gy: 0 }
};
const ETQ_AN_LABEL = { V: 'Virológico', H: 'Micológico', B: 'Bacteriológico', F: 'Fitoplasma', E: 'Entomológico', N: 'Nematológico' };
const ETQ_AN_ORDEN = ['Virológico', 'Micológico', 'Bacteriológico', 'Fitoplasma', 'Nematológico', 'Entomológico'];
let _etqItems = [];

function _etqEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function _etqCapEsp(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  return s.split(/\s+[x×]\s+/i).map(p => { p = p.toLowerCase(); return p.charAt(0).toUpperCase() + p.slice(1); }).join(' x ');
}
function _etqAnCanon(v) {
  const t = String(v || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (t.startsWith('virol')) return 'Virológico';
  if (t.startsWith('micol')) return 'Micológico';
  if (t.startsWith('bacteriol')) return 'Bacteriológico';
  if (t.startsWith('fitoplasma')) return 'Fitoplasma';
  if (t.startsWith('nematol')) return 'Nematológico';
  if (t.startsWith('entomol')) return 'Entomológico';
  return String(v || '').trim();
}

// Filas de Detalle del registro (por Res., o por Solicitud si aún no tiene Res.)
function _etqFilasDetalle(res, sol) {
  return (gsData || []).filter(r => {
    const rRes = String(r['Res.'] || '').trim(), rSol = String(r['Solicitud'] || '').trim();
    return res ? rRes === res : (!rRes && rSol === sol);
  });
}
function _etqDatosRegistro(res, sol) {
  const filas = _etqFilasDetalle(res, sol);
  let anio = '', cubs = [], importador = '';
  filas.forEach(r => {
    if (!anio) { const f = fmtD(r['Fecha Res.'] || ''); if (f) anio = f.substring(0, 4); }
    [r['Cubículo'] || r['Cubiculo'], r['Cubículo2'] || r['Cubiculo2']].forEach(c => {
      c = String(c || '').trim(); if (c && cubs.indexOf(c) === -1) cubs.push(c);
    });
    if (!importador) importador = String(r['Importador'] || '').trim();
  });
  return { resDisp: res ? ('Res. ' + res + (anio ? '/' + anio : '')) : ('Sol. ' + sol), cubiculo: cubs.join(' / '), importador };
}

// Variedades del registro según Material. especiesAnalisis (opcional) acota a
// las especies que corresponden al análisis (mismo criterio que Seguimiento:
// igual, híbrido que la contiene, o "Género spp."). soloRecibidas excluye las
// variedades marcadas como no llegadas (Cant. Real = 0).
function _etqVariedades(res, sol, especiesAnalisis, soloRecibidas) {
  const mat = (typeof _matData !== 'undefined' ? _matData : []).filter(m => {
    const mRes = String(m['Res.'] || '').trim(), mSol = String(m['Solicitud'] || '').trim();
    return res ? mRes === res : (!mRes && mSol === sol);
  });
  let lista = [];
  if (mat.length) {
    const porEsp = {};
    mat.forEach(m => {
      const esp = String(m['Especie'] || '').trim(); if (!esp) return;
      (porEsp[esp] = porEsp[esp] || new Set()).add(String(m['Variedad'] || '').trim());
    });
    let espOk = null;
    if (especiesAnalisis && especiesAnalisis.length && typeof _segEspeciesMaterialDelGrupo_ === 'function') {
      espOk = _segEspeciesMaterialDelGrupo_(new Set(especiesAnalisis), porEsp);
    }
    mat.forEach(m => {
      const esp = String(m['Especie'] || '').trim(); if (!esp) return;
      if (espOk && !espOk.has(esp)) return;
      if (soloRecibidas) {
        const cr = String(m['Cant. Real'] || '').trim();
        const rec = String(m['Recibida'] || '').trim().toLowerCase();
        const noLlego = (cr !== '' && !(parseFloat(cr) > 0)) || (cr === '' && (rec === '0' || rec === 'no' || rec === 'false'));
        if (noLlego) return;
      }
      lista.push({ especie: _etqCapEsp(esp), variedad: String(m['Variedad'] || '').trim(), brot: _brotDeMaterial(m) });
    });
  } else {
    // Sin Material: variedades declaradas en Detalle
    _etqFilasDetalle(res, sol).forEach(r => {
      const esp = String(r['Especie'] || '').trim(); if (!esp || /\bspp\.?$/i.test(esp)) return;
      const vars = String(r['Variedades'] || '').split(',').map(s => s.trim()).filter(s => s && !/^\d+$/.test(s));
      (vars.length ? vars : ['']).forEach(va => lista.push({ especie: _etqCapEsp(esp), variedad: va, brot: { estado:'verificar', n:null } }));
    });
  }
  const vistos = new Set();
  return lista.filter(x => { const k = x.especie + '|' + x.variedad; if (vistos.has(k)) return false; vistos.add(k); return true; })
    .sort((a, b) => a.especie.localeCompare(b.especie) || a.variedad.localeCompare(b.variedad, 'es', { numeric: true }));
}

// ── Muestreos complementarios pendientes (09-11-2026) ──
// Filas de Detalle con «Muestreo Complementario» aún sin muestra tomada: por tipo de
// análisis, las especies y las variedades de «Variedades Análisis». Sirven para emitir
// etiquetas solo de esas variedades, sin repetir las del muestreo principal ya tomado.
function _etqTomada(r) { return !!(String(r['Fecha muestreo/Indexaje'] || '').trim() || String(r['Fecha de envío'] || '').trim()); }
function _etqEsCompl(r) { return !!String((r && r['Muestreo Complementario']) || '').trim(); }
function _etqComplPendientes(res, sol) {
  const out = new Map();
  _etqFilasDetalle(res, sol).forEach(r => {
    if (!_etqEsCompl(r) || _etqTomada(r)) return;
    if (typeof _complFilaPendiente === 'function' && !_complFilaPendiente(r)) return;
    const an = _etqAnCanon(r['Análisis'] || ''); if (!an) return;
    const g = out.get(an) || { especies: new Set(), vars: new Set() };
    const esp = String(r['Especie'] || '').trim(); if (esp) g.especies.add(esp);
    String(r['Variedades Análisis'] || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean).forEach(x => g.vars.add(x));
    out.set(an, g);
  });
  return out;
}
// ¿Queda muestreo principal (no complementario) pendiente para ese análisis?
function _etqPrincipalPendiente(res, sol, an) {
  return _etqFilasDetalle(res, sol).some(r => {
    if (_etqEsCompl(r) || _etqTomada(r) || _etqAnCanon(r['Análisis'] || '') !== an) return false;
    const pl = String(r['Patógenos'] || '').trim(); if (!pl || pl.includes('(S)')) return false;
    const est = String(r['Estado Análisis'] || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    return !(est === 'analizada' || est.startsWith('sin sintoma'));
  });
}
// Agrega los ítems complementarios del registro y desmarca el principal si ya se tomó.
function _etqAgregarComplementarios(items, res, sol, cubiculo) {
  const comp = _etqComplPendientes(res, sol);
  comp.forEach((g, an) => {
    items.filter(it => it.res === res && it.sol === sol && it.analisis === an && !it.compl)
      .forEach(it => { it.marcado = it.marcado && _etqPrincipalPendiente(res, sol, an); });
    items.push({ res, sol, analisis: an, especies: [...g.especies], marcado: true, compl: true, varsCompl: g.vars, cubiculo });
  });
  return comp.size;
}

// ── Entrada 1: Etapa IV (registro cargado) ──
function abrirEtiquetasMuestreoEtapa4() {
  const res = v('f2-nres'), sol = v('f1-nsol');
  if (!res && !sol) { setS('Cargue un registro primero.', 'warn'); return; }
  Object.values(AN_TYPES).forEach(t => { try { syncAnFromDOM(t.key); } catch (e) {} });
  const items = [];
  Object.values(AN_TYPES).forEach(t => {
    const rows = (anRows[t.key] || []).filter(r => r && (r.patogeno || r.especie));
    if (!rows.length) return;
    // Solo cuenta como muestreable si hay alguna plaga que no sea (S)/Sin síntomas
    const muestreables = rows.filter(r => !String(r.patogeno || '').includes('(S)') &&
      !/^sin s/i.test(String(r.estado || '').normalize('NFD').replace(/[̀-ͯ]/g, '')));
    const especies = [...new Set(rows.map(r => String(r.especie || '').trim()).filter(Boolean))];
    items.push({ res, sol, analisis: ETQ_AN_LABEL[t.key] || t.label, especies, marcado: muestreables.length > 0 });
  });
  const cubForm = [v('f3-cub'), v('f3-cub2')].filter(Boolean).join(' / ');
  _etqAgregarComplementarios(items, res, sol, cubForm || '');
  if (!items.length) { setS('Este registro no tiene análisis cargados en la Etapa IV.', 'warn'); return; }
  if (cubForm) items.forEach(it => it.cubiculo = cubForm);
  _abrirModalEtiquetas(items);
}

// ── Entrada 2: Seguimiento de Actividades (filas marcadas) ──
function abrirEtiquetasMuestreoSeguimiento() {
  const marcadas = Array.from(document.querySelectorAll('#seg-tbody .seg-chk:checked'));
  if (!marcadas.length) { setS('Marque en la tabla las filas (resolución + análisis) para las que quiere etiquetas.', 'warn'); return; }
  const items = [], vistos = new Set();
  marcadas.forEach(cb => {
    const idx = parseInt(cb.dataset.idx, 10);
    const filasSheet = (window._segFilasCache || [])[idx] || [];
    const rows = filasSheet.map(n => gsData[n - 2]).filter(Boolean);
    if (!rows.length) return;
    const res = String(rows[0]['Res.'] || '').trim(), sol = String(rows[0]['Solicitud'] || '').trim();
    const analisis = _etqAnCanon(cb.dataset.an || rows[0]['Análisis'] || '');
    const k = (res || 'sol:' + sol) + '|' + analisis;
    if (vistos.has(k)) return; vistos.add(k);
    // Filas complementarias pendientes: etiquetas solo de sus variedades.
    const compl = rows.filter(r => _etqEsCompl(r) && !_etqTomada(r));
    const princ = rows.filter(r => !_etqEsCompl(r));
    const princPend = princ.some(r => !_etqTomada(r));
    if (compl.length) {
      const vars = new Set(), espC = new Set();
      compl.forEach(r => { const e = String(r['Especie'] || '').trim(); if (e) espC.add(e);
        String(r['Variedades Análisis'] || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean).forEach(x => vars.add(x)); });
      items.push({ res, sol, analisis, especies: [...espC], marcado: true, compl: true, varsCompl: vars });
      if (!princ.length || !princPend) return;
    }
    const especies = [...new Set(princ.concat(compl.length ? [] : rows).map(r => String(r['Especie'] || '').trim()).filter(Boolean))];
    items.push({ res, sol, analisis, especies, marcado: true });
  });
  _abrirModalEtiquetas(items);
}

// Prioridad de muestreo por registro — mismo criterio que el Plan de muestreo
// (PlanMuestreo.gs): 1) fecha de levantamiento estimada más próxima (sin fecha
// al final), 2) mayor N° de análisis (análisis + plaga, sin (S) ni Sin síntomas),
// 3) N° de Res./Solicitud menor.
function _etqDatosPrioridad(res, sol) {
  let levant = null; const grupos = new Set();
  _etqFilasDetalle(res, sol).forEach(r => {
    if (!levant) { const f = fmtD(r['Fecha aprox. Levant.'] || ''); if (f) levant = f; }
    const an = _etqAnCanon(r['Análisis'] || ''), pl = String(r['Patógenos'] || '').trim();
    if (!an || !pl || pl.includes('(S)')) return;
    const est = String(r['Estado Análisis'] || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (est.startsWith('sin sintoma')) return;
    grupos.add(an + '|' + pl.toLowerCase());
  });
  return { levant, nAn: grupos.size, num: Number(res || sol) || 0 };
}

function _abrirModalEtiquetas(items) {
  items.forEach(it => {
    const d = _etqDatosRegistro(it.res, it.sol);
    it.resDisp = d.resDisp;
    if (!it.cubiculo) it.cubiculo = d.cubiculo;
    it.regKey = it.res || ('sol:' + it.sol);
    it._pr = _etqDatosPrioridad(it.res, it.sol);
  });
  const _cmpPr = (a, b) => {
    const la = a._pr.levant || '9999-99-99', lb = b._pr.levant || '9999-99-99';
    if (la !== lb) return la < lb ? -1 : 1;
    if (a._pr.nAn !== b._pr.nAn) return b._pr.nAn - a._pr.nAn;
    return (a._pr.num - b._pr.num) || a.regKey.localeCompare(b.regKey);
  };
  items.sort((a, b) => _cmpPr(a, b) || ETQ_AN_ORDEN.indexOf(a.analisis) - ETQ_AN_ORDEN.indexOf(b.analisis));
  let _pn = 0, _pk = null;
  items.forEach(it => { if (it.regKey !== _pk) { _pn++; _pk = it.regKey; } it.prioridad = _pn; });
  _etqItems = items;

  let ov = document.getElementById('etq-overlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'etq-overlay';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.addEventListener('click', e => { if (e.target === ov) ov.style.display = 'none'; });
    document.body.appendChild(ov);
  }
  const inp = 'padding:6px 8px;border-radius:6px;border:1.5px solid var(--bd);font-size:12px';
  const opcFmt = Object.entries(ETQ_FORMATOS).map(([k, f]) => `<option value="${escA(k)}"${k === 'a4_14' ? ' selected' : ''}>${_etqEsc(f.nombre)}</option>`).join('');
  const filas = items.map((it, i) => `
    <tr>
      <td style="text-align:center"><input type="checkbox" class="etq-item" data-i="${i}" ${it.marcado ? 'checked' : ''} onchange="_etqActualizarConteo()"></td>
      <td style="text-align:center;font-weight:600" title="Levant. est.: ${_etqEsc(it._pr.levant ? fmtDisplay(it._pr.levant) : 'sin fecha')} · ${it._pr.nAn} análisis">${it.prioridad}</td>
      <td style="text-align:left;font-family:var(--mono)">${_etqEsc(it.resDisp)}</td>
      <td style="text-align:center">${_etqEsc(it.cubiculo || '—')}</td>
      <td style="text-align:center">${_etqEsc(it.analisis)}${it.compl ? '<div style="font-size:11px;font-weight:600;color:var(--warn)">Complementario · ' + it.varsCompl.size + ' var.</div>' : ''}</td>
      <td style="text-align:center" id="etq-n-${i}">—</td>
    </tr>`).join('');
  ov.innerHTML = `
    <div class="win" role="dialog" aria-modal="true" style="max-width:760px">
      <div class="win-h">
        <div><div class="win-t">Etiquetas de muestreo</div>
        <div class="win-s">Una etiqueta por variedad y tipo de análisis · variedad y N° M; la primera de cada resolución lleva además la Res. y el cubículo</div></div>
        <button type="button" class="win-x" onclick="document.getElementById('etq-overlay').style.display='none'" aria-label="Cerrar"><svg class="ic" aria-hidden="true"><use href="#i-x"/></svg></button>
      </div>
      <div class="win-b" style="display:grid;gap:12px;font-size:12.5px">
        ${items.some(it => it.compl) ? `<div class="win-nota warn">Hay muestreos complementarios pendientes: esas filas imprimen solo las variedades que faltan por muestrear. ${items.some(it => !it.compl && !it.marcado) ? 'El muestreo principal ya tomado queda desmarcado.' : ''}</div>` : ''}
        <div><div style="font-weight:600;margin-bottom:6px">Análisis a imprimir</div><div id="etq-an-chips" style="display:flex;gap:6px;flex-wrap:wrap"></div></div>
        <div style="border:1px solid var(--g100);border-radius:8px;overflow:auto;max-height:34vh;min-height:${Math.min(240, 44 + items.length * 38)}px">
          <table class="tbl" style="width:100%">
            <thead><tr>
              <th style="width:34px;text-align:center"><input type="checkbox" ${items.every(it => it.marcado) ? 'checked' : ''} aria-label="Marcar todos" onchange="document.querySelectorAll('.etq-item').forEach(c=>c.checked=this.checked);_etqActualizarConteo()"></th>
              <th style="text-align:center" title="Orden del Plan de muestreo: levantamiento más próximo y, a igual fecha, mayor N° de análisis">Prior.</th><th>Res./Año</th><th style="text-align:center">Cubículo</th><th style="text-align:center">Análisis</th><th style="text-align:center">N° etiquetas</th>
            </tr></thead>
            <tbody>${filas}</tbody>
          </table>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label style="grid-column:1/-1">Formato de hoja<br><select id="etq-fmt" style="${inp};width:100%" onchange="_etqActualizarConteo()">${opcFmt}</select></label>
          <label>Copias por variedad<br><input type="number" id="etq-copias" min="1" max="10" value="1" style="${inp};width:100%" oninput="_etqActualizarConteo()"></label>
          <label>Comenzar en la posición N°<br><input type="number" id="etq-inicio" min="1" value="1" style="${inp};width:100%" title="Para reutilizar una hoja autoadhesiva ya usada en parte" oninput="_etqActualizarConteo()"></label>
          <label style="grid-column:1/-1">Separación entre resoluciones<br><select id="etq-sep" style="${inp};width:100%" onchange="_etqActualizarConteo()">
            <option value="fila">Cada resolución comienza en fila nueva (recomendado)</option>
            <option value="espacio">Un espacio vacío entre resoluciones</option>
            <option value="ninguna">Sin separación</option>
          </select></label>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:16px">
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="etq-corte" checked> Líneas de corte (papel normal)</label>
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="etq-recibidas" checked onchange="_etqActualizarConteo()"> Solo variedades recibidas</label>
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer;flex-basis:100%">Variedades que no brotaron
            <select id="etq-brot" style="${inp}" onchange="_etqActualizarConteo()">
              <option value="marcar" selected>Imprimirlas marcadas «NO BROTÓ · NO MUESTREAR»</option>
              <option value="omitir">No imprimirlas</option>
            </select></label>
          <label style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="etq-fecha" checked> Línea para fecha de muestreo</label>
        </div>
        <div id="etq-resumen" style="font-size:12px;color:var(--g600)"></div>
        <details id="etq-vars-box" class="etq-vars" open><summary>Vista previa de variedades</summary><div id="etq-vars"></div></details>
      </div>
      <div class="win-f">
        <button class="btn btn-gh btn-sm" onclick="document.getElementById('etq-overlay').style.display='none'">Cerrar</button>
        <button class="btn btn-nv btn-sm" onclick="imprimirEtiquetasMuestreo()"><svg class="ic" aria-hidden="true"><use href="#i-printer"/></svg>Vista previa e imprimir</button>
      </div>
    </div>`;
  ov.style.display = 'flex';
  _etqActualizarConteo();
}

function _etqConstruirLista() {
  const soloRec = document.getElementById('etq-recibidas')?.checked;
  const omitirNb = (document.getElementById('etq-brot')?.value || 'marcar') === 'omitir';
  const copias = Math.max(1, Math.min(10, parseInt(document.getElementById('etq-copias')?.value, 10) || 1));
  const etiquetas = [];
  _etqItems.forEach((it, i) => {
    let vars = _etqVariedades(it.res, it.sol, it.especies, soloRec);
    if (it.compl) vars = vars.filter(va => it.varsCompl.has(String(va.variedad || '').trim().toLowerCase()));
    if (omitirNb) vars = vars.filter(va => !va.brot || va.brot.estado !== 'nobroto');
    it._nb = vars.filter(va => va.brot && va.brot.estado === 'nobroto').length;
    it._vb = vars.filter(va => va.brot && va.brot.estado === 'verificar').length;
    it._n = vars.length * copias;
    const cb = document.querySelector('.etq-item[data-i="' + i + '"]');
    if (!cb || !cb.checked) return;
    vars.forEach(va => { for (let c = 0; c < copias; c++) etiquetas.push({ ...va, resDisp: it.resDisp, cubiculo: it.cubiculo, analisis: it.analisis, compl: !!it.compl, _it: i }); });
  });
  return etiquetas;
}

// Posiciones en la hoja: null = etiqueta vacía. Separa resoluciones según la
// opción elegida (fila nueva o un espacio). Si con "fila nueva" la resolución
// anterior terminó justo al final de la fila, se deja una fila vacía para que
// el cambio de resolución siga siendo visible.
function _etqSlots(etq, fmt, inicio) {
  const modo = document.getElementById('etq-sep')?.value || 'fila';
  const slots = new Array(Math.max(0, inicio - 1)).fill(null);
  let prev = null;
  etq.forEach(e => {
    const k = (_etqItems[e._it] || {}).regKey;
    if (prev !== null && k !== prev) {
      if (modo === 'espacio') slots.push(null);
      else if (modo === 'fila') {
        const resto = slots.length % fmt.cols;
        const pad = resto ? fmt.cols - resto : fmt.cols;
        for (let i = 0; i < pad; i++) slots.push(null);
      }
    }
    prev = k;
    slots.push(e);
  });
  return slots;
}

// Botones por tipo de análisis (y complementarios) que marcan o desmarcan sus filas.
function _etqAnGrupos() {
  const g = [];
  _etqItems.forEach((it, i) => {
    const k = it.compl ? 'c|' + it.analisis : it.analisis;
    let x = g.find(y => y.k === k);
    if (!x) { x = { k, label: it.analisis + (it.compl ? ' · complementario' : ''), idx: [] }; g.push(x); }
    x.idx.push(i);
  });
  return g.sort((a, b) => (ETQ_AN_ORDEN.indexOf(a.label.split(' · ')[0]) - ETQ_AN_ORDEN.indexOf(b.label.split(' · ')[0])) || a.k.localeCompare(b.k));
}
function _etqAnChips() {
  const box = document.getElementById('etq-an-chips'); if (!box) return;
  box.innerHTML = _etqAnGrupos().map((g, n) => {
    const marc = g.idx.filter(i => document.querySelector('.etq-item[data-i="' + i + '"]')?.checked).length;
    const sel = marc === g.idx.length, parcial = marc && !sel;
    return `<button type="button" onclick="_etqAnTog(${n})" aria-pressed="${sel}" style="font:inherit;font-size:12.5px;border-radius:6px;padding:6px 11px;cursor:pointer;border:1px solid ${sel || parcial ? 'var(--nv)' : 'var(--g300)'};background:${sel ? 'var(--nv)' : parcial ? 'var(--gold-bg)' : 'var(--wh)'};color:${sel ? 'var(--wh)' : 'var(--ink)'}">${_etqEsc(g.label)}${g.idx.length > 1 ? ' (' + g.idx.length + ')' : ''}</button>`;
  }).join('');
}
function _etqAnTog(n) {
  const g = _etqAnGrupos()[n]; if (!g) return;
  const todos = g.idx.every(i => document.querySelector('.etq-item[data-i="' + i + '"]')?.checked);
  g.idx.forEach(i => { const c = document.querySelector('.etq-item[data-i="' + i + '"]'); if (c) c.checked = !todos; });
  _etqActualizarConteo();
}

function _etqActualizarConteo() {
  try { _etqAnChips(); } catch (e) {}
  const etq = _etqConstruirLista();
  _etqItems.forEach((it, i) => { const el = document.getElementById('etq-n-' + i); if (el) el.textContent = it._n || 0; });
  const fmt = ETQ_FORMATOS[document.getElementById('etq-fmt')?.value || 'a4_14'];
  const porHoja = fmt.cols * fmt.rows;
  const inicio = Math.max(1, parseInt(document.getElementById('etq-inicio')?.value, 10) || 1);
  const hojas = etq.length ? Math.ceil(_etqSlots(etq, fmt, inicio).length / porHoja) : 0;
  try { _etqVistaPrevia(); } catch (e) { console.warn('Vista previa etiquetas', e); }
  const r = document.getElementById('etq-resumen');
  if (r) r.innerHTML = etq.length
    ? `<b>${etq.length}</b> etiqueta(s) · ${porHoja} por hoja · <b>${hojas}</b> hoja(s).` +
      ((()=>{ const nb = etq.filter(e=>e.brot&&e.brot.estado==='nobroto').length, vb = etq.filter(e=>e.brot&&e.brot.estado==='verificar').length, nr = etq.filter(e=>e.brot&&e.brot.estado==='norecibida').length;
        return (nb ? ` <span style="color:#B91C1C">${nb} marcada(s) «No brotó»</span>` : '') + (nr ? ` · <span style="color:#475569">${nr} marcada(s) «No recibida»</span>` : '') + (vb ? ` · <span style="color:#92400E">${vb} con «Verificar brote»</span>` : ''); })())
    : '<span style="color:var(--err)">No hay etiquetas para imprimir con la selección actual (revise Material del registro).</span>';
}

async function imprimirEtiquetasMuestreo() {
  const etq = _etqConstruirLista();
  if (!etq.length) { _etqActualizarConteo(); return; }
  // La ventana se abre antes de esperar al Sheet para que no la bloquee el navegador.
  const w = window.open('', '_blank');
  if (!w) { setS('El navegador bloqueó la ventana emergente. Permita ventanas emergentes para este sitio.', 'warn'); return; }
  w.document.open(); w.document.write('<p style="font-family:Arial;padding:24px;color:#0F172A">Asignando N° M a las muestras…</p>');
  // N° M por variedad (estable, compartido entre análisis). Entomológico no lleva M.
  const idsItem = {};
  [...new Set(etq.map(e => e._it))].forEach(i => { const it = _etqItems[i]; idsItem[i] = _mIdDe(it.res, it.sol); });
  try {
    const mapas = await _mAsegurarVarios(Object.values(idsItem));
    etq.forEach(e => {
      if (e.analisis === 'Entomológico') return;
      // Sin brote también conserva su N° M: la etiqueta sale tachada en su lugar de la secuencia.
      const lista = mapas.get(_mIdKey(idsItem[e._it])) || [];
      const x = lista.find(y => _mKey(y.especie, y.variedad) === _mKey(e.especie, e.variedad));
      if (x) e.m = x.m;
    });
    etq.forEach((e, k) => e._k = k);
    etq.sort((a, b) => (a._it - b._it) || ((a.m || 9999) - (b.m || 9999)) || (a._k - b._k));
  } catch (err) {
    console.error('Etiquetas: N° M', err);
    setS('Aviso: no se pudo asignar N° M (' + err.message + '). Las etiquetas salen sin M.', 'warn');
  }
  const fmt = ETQ_FORMATOS[document.getElementById('etq-fmt').value || 'a4_14'];
  const corte = document.getElementById('etq-corte').checked;
  const conFecha = document.getElementById('etq-fecha').checked;
  const inicio = Math.max(1, parseInt(document.getElementById('etq-inicio').value, 10) || 1);
  const porHoja = fmt.cols * fmt.rows;
  // Tamaño base del texto según el alto de la etiqueta (pt)
  const base = fmt.h >= 36 ? 9.5 : 8;
  const anchoUtilPt = (fmt.w - 5) * 2.835;
  const fitPt = (txt, max, factor) => Math.max(5.5, Math.min(max, anchoUtilPt / (Math.max(1, String(txt).length) * (factor || 0.5))));

  // Solo la primera etiqueta de cada resolución lleva Res. y cubículo; ninguna lleva la especie
  // (la muestra va lo más ciega posible al laboratorio).
  { const vistos = new Set(); etq.forEach(e => { const k = (_etqItems[e._it] || {}).regKey; e.primera = !vistos.has(k); vistos.add(k); }); }
  const slots = _etqSlots(etq, fmt, inicio);
  const hojas = [];
  for (let i = 0; i < slots.length; i += porHoja) hojas.push(slots.slice(i, i + porHoja));

  const htmlEtq = (e) => {
    if (!e) return '';
    const esp = e.especie || '';
    const varTxt = e.variedad || '—';
    const bst = e.brot ? e.brot.estado : '';
    const l1 = e.primera ? `<div class="l1"><span class="res">${_etqEsc(e.resDisp)}</span><span class="cub">Cub. ${_etqEsc(e.cubiculo || '—')}</span></div>` : '';
    const tamVar = e.primera ? base + 1.5 : base + 4;
    if (bst === 'nobroto' || bst === 'norecibida') return `
      ${l1}
      <div class="vrow"><div class="var" style="font-size:${fitPt('Var. ' + varTxt + (e.m ? ' M00' : ''), tamVar, 0.55).toFixed(1)}pt">Var. <b><s>${_etqEsc(varTxt)}</s></b></div>${e.m ? `<span class="mn mn-nb"><s>${_mFmt(e.m)}</s></span>` : ''}</div>
      <div class="nb-banda"><span>${bst === 'norecibida' ? 'NO RECIBIDA' : 'NO BROTÓ'} · NO MUESTREAR</span><span class="nb-an">${_etqEsc(e.analisis || '')}</span></div>`;
    const pieBrot = bst === 'verificar' ? '<span class="vb-txt">⚠ VERIFICAR BROTE</span>' : '';
    return `
      ${l1}
      <div class="vrow"><div class="var" style="font-size:${fitPt('Var. ' + varTxt + (e.m ? ' M00' : ''), tamVar, 0.55).toFixed(1)}pt">Var. <b>${_etqEsc(varTxt)}</b></div>${e.m ? `<span class="mn">${_mFmt(e.m)}</span>` : ''}</div>
      <div class="l4"><span class="an">${_etqEsc(e.analisis || '')}${e.compl ? ' · compl.' : ''}${bst === 'muestrear' && e.brot.n ? ' · ' + e.brot.n + ' pl.' : ''}</span>${pieBrot || (conFecha ? '<span class="fe">Fecha: ____/____/______</span>' : '<span class="fe">ECA · SAG</span>')}</div>`;
  };

  const paginas = hojas.map(h => {
    const celdas = h.map((e, idx) => {
      const c = idx % fmt.cols, r = Math.floor(idx / fmt.cols);
      const left = fmt.ml + c * (fmt.w + fmt.gx), top = fmt.mt + r * (fmt.h + fmt.gy);
      const bcl = e && e.brot ? ((e.brot.estado === 'nobroto' || e.brot.estado === 'norecibida') ? ' nb' : e.brot.estado === 'verificar' ? ' vb' : '') : '';
      return `<div class="etq${e ? '' : ' vacia'}${bcl}" style="left:${left}mm;top:${top}mm">${htmlEtq(e)}</div>`;
    }).join('');
    return `<div class="hoja">${celdas}</div>`;
  }).join('');

  const css = `
    @page { size: ${fmt.pw}mm ${fmt.ph}mm; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { background: #e9e6df; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0F172A; }
    .barra { position: sticky; top: 0; background: #005691; color: #fff; padding: 10px 14px; font-size: 13px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; z-index: 5; }
    .barra button { background: #fff; color: #005691; border: 0; border-radius: 4px; padding: 7px 14px; font-weight: bold; cursor: pointer; }
    .barra span { opacity: .8; font-size: 12px; }
    .hoja { position: relative; width: ${fmt.pw}mm; height: ${fmt.ph}mm; background: #fff; margin: 10mm auto; box-shadow: 0 2px 10px rgba(0,0,0,.2); overflow: hidden; page-break-after: always; break-after: page; }
    .etq { position: absolute; width: ${fmt.w}mm; height: ${fmt.h}mm; padding: 2mm 2.5mm; display: flex; flex-direction: column; justify-content: space-between; overflow: hidden;
           ${corte ? 'outline: 0.25mm dashed #8a8a8a; outline-offset: -0.125mm;' : ''} }
    .etq.vacia { outline: none; }
    .l1, .l4 { display: flex; justify-content: space-between; align-items: baseline; gap: 2mm; white-space: nowrap; }
    .res { font-weight: bold; font-size: ${base + 1}pt; }
    .cub { font-weight: bold; font-size: ${base}pt; border: 0.3mm solid #0F172A; border-radius: 1mm; padding: 0 1.2mm; }
    .esp { font-style: italic; white-space: nowrap; overflow: hidden; text-overflow: clip; }
    .var { white-space: nowrap; overflow: hidden; min-width: 0; }
    .vrow { display: flex; justify-content: space-between; align-items: center; gap: 1.5mm; }
    .mn { flex: none; font-weight: bold; font-size: ${base + 3}pt; font-family: Consolas, 'Courier New', monospace; border: 0.5mm solid #0F172A; border-radius: 1mm; padding: 0 1mm; line-height: 1.15; }
    .mn-nb { color: #64748B; border-color: #94A3B8; border-style: dashed; }
    .an { font-size: ${base - 1}pt; color: #6b5a33; font-weight: bold; text-transform: uppercase; letter-spacing: .3px; }
    .fe { font-size: ${base - 2}pt; color: #555; }
    .etq.nb { color: #555; }
    .etq.nb { outline: 0.6mm solid #000 !important; outline-offset: -0.3mm; }
    .nb-banda { margin: 0 -2.5mm -2mm; background: #000; color: #fff; font-weight: bold; font-size: ${base - 1}pt; padding: .8mm 2.5mm; display: flex; justify-content: space-between; align-items: baseline; gap: 1.5mm; white-space: nowrap; }
    .nb-an { font-weight: normal; font-size: ${base - 2}pt; text-transform: uppercase; overflow: hidden; }
    .etq.vb { outline: 0.5mm dashed #000 !important; outline-offset: -0.6mm; }
    .vb-txt { font-size: ${base - 1}pt; font-weight: bold; }
    @media print {
      html, body { background: #fff; }
      .barra { display: none; }
      .hoja { margin: 0; box-shadow: none; }
    }`;
  const titulo = 'Etiquetas de muestreo — ' + etq.length + ' etiqueta(s)';
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${titulo}</title><style>${css}</style></head><body>
    <div class="barra"><button onclick="window.print()">Imprimir</button>
      <span>${_etqEsc(fmt.nombre)} · ${etq.length} etiqueta(s) · ${hojas.length} hoja(s). Imprima en <b>tamaño real / escala 100 %</b>, sin márgenes ni "ajustar a la página".</span></div>
    ${paginas}</body></html>`;
  w.document.open(); w.document.write(html); w.document.close();
}

