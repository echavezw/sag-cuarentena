// ══════════════════════════════════════════════════════════════════
//  GENERACIÓN DE DOCUMENTOS — print-to-PDF via window.print()
// ══════════════════════════════════════════════════════════════════

// Helpers compartidos
function _docStyle() {
  return `<style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Arial',sans-serif;font-size:11pt;color:#000;background:#fff}
    .doc{max-width:780px;margin:0 auto;padding:20px}
    table{width:100%;border-collapse:collapse;margin-bottom:10px}
    td,th{border:1px solid #000;padding:4px 7px;vertical-align:top;font-size:10pt}
    th{background:#e8e8e8;font-weight:700;text-align:left}
    table.tbl-center td,table.tbl-center th{text-align:center;vertical-align:middle}
    .hdr-logo{display:flex;align-items:center;gap:12px;border:2px solid #000;padding:8px 12px;margin-bottom:12px}
    .hdr-logo .sag-logo{height:50px;width:auto;object-fit:contain;flex-shrink:0}
    .hdr-title{text-align:center;font-size:13pt;font-weight:700;text-transform:uppercase;line-height:1.4}
    .hdr-code{font-size:8pt;text-align:right;color:#555;border:1px solid #ccc;padding:4px 7px}
    .firma-row{display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;margin-top:24px}
    .firma-box{border-top:1px solid #000;padding-top:6px;font-size:9pt;text-align:center}
    .section-title{background:#006cb8;color:#fff;padding:4px 8px;font-weight:700;font-size:10pt;margin:10px 0 4px}
    .nota{font-size:8.5pt;color:#444;margin-top:8px;padding:4px;border-left:3px solid #006cb8}
    @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
  </style>`;
}

function _openDoc(html, title, formTitle) {
  const w = window.open('', '_blank', 'width=900,height=700');
  const ft = formTitle || title;
  const footer = `<div style="text-align:center;font-size:7.5pt;color:#888;margin-top:16px;line-height:1.5;border-top:1px solid #ddd;padding-top:8px">
    Servicio Agrícola y Ganadero | Departamento RED de Laboratorios SAG | Estación de Cuarentena Agrícola (ECA)<br>
    Formulario "${ft}"<br>
    <span style="font-size:6pt;color:#ccc">Desarrollado por EChW, 2026</span>
  </div>`;
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>${_docStyle()}</head><body>${html}${footer}</body></html>`); w.document.addEventListener('DOMContentLoaded',function(){}); setTimeout(()=>w.print(),400);
  w.document.close();
}

function _regLabel() {
  const res = (document.getElementById('f2-nres')?.value||'').trim();
  const yr  = (document.getElementById('f2-anio-res')?.value||'').trim();
  const sol = (document.getElementById('f1-nsol')?.value||'').trim();
  return res ? `Res. ${res}/${yr||''}` : `Sol. ${sol}`;
}

function _matRows() {
  // Portainjerto vive en la tabla de Especies de Etapa I (esp-body, campo ep-{i}),
  // NO en la tabla de Verificación de Etapa III. Lo cruzamos por especie+variedad.
  const especiesE1 = (typeof getEspecies === 'function') ? getEspecies() : (window._loadedEspData || []);
  const findPI = (esp, vari) => {
    const match = especiesE1.find(e =>
      (e.especie||'').trim() === (esp||'').trim() &&
      (e.variedad||'').trim() === (vari||'').trim()
    ) || especiesE1.find(e => (e.especie||'').trim() === (esp||'').trim()); // fallback: misma especie
    return match ? (match.portainjerto||'') : '';
  };

  const rows = [];
  const tb = document.getElementById('verif-body');
  if(tb && tb.children.length) {
    [...tb.children].forEach((_,i)=>{
      const chk = document.getElementById(`vchk-${i}`);
      const esp = document.getElementById(`ve-${i}`)?.value?.trim()||'';
      const vari= document.getElementById(`vv-${i}`)?.value?.trim()||'';
      const tipo= document.getElementById(`vt-${i}`)?.value?.trim()||'';
      const cant= document.getElementById(`vcd-${i}`)?.value?.trim()||'';
      const cantR=document.getElementById(`vcr-${i}`)?.value?.trim()||'';
      const brot= document.getElementById(`vbrot-${i}`)?.value?.trim()||'';
      const nplan=document.getElementById(`vnplan-${i}`)?.value?.trim()||'';
      const pi  = findPI(esp, vari);
      const obs = document.getElementById(`vobs-${i}`)?.value?.trim()||'';
      if(esp) rows.push({esp,vari,tipo,cant,cantR,brot,nplan,pi,obs,recibida:chk?.checked});
    });
  } else if(window._loadedEspData) {
    window._loadedEspData.forEach(e=>rows.push({
      esp:e.especie||'',vari:e.variedad||'',tipo:e.tipo||'',
      cant:e.cant||'',cantR:e.cantReal||e.cant||'',
      brot:e.nplanBrot||'',nplan:e.nplanEstab||'',
      pi:e.portainjerto || findPI(e.especie, e.variedad) || '',
      obs:e.obs||'',recibida:true
    }));
  }
  return rows;
}

function _v(id){ return (document.getElementById(id)?.value||'').trim(); }

function _today() {
  return new Date().toLocaleDateString('es-CL',{day:'2-digit',month:'long',year:'numeric'});
}

// ── DOC 1: ACTA RECEPCIÓN (F-IIT-IMP-PA-007) — Etapa III ──
// ══════════════════════════════════════════════════════
// BORRADOR RESOLUCIÓN DE INTERNACIÓN
// ══════════════════════════════════════════════════════
// Genera el PDF de timbre de recepción (solicitudes en papel o regeneración).
// Usa la Fecha Recepcion ingresada en Etapa I; el backend crea el PDF en Drive
// y guarda el enlace en 'Link Timbre Recepcion'.
// ══════════════════════════════════════════════════════
async function generarTimbreRecepcion() {
  const nSol = (document.getElementById('f1-nsol')?.value||'').trim();
  if(!nSol){ setS('No hay solicitud cargada.','warn'); return; }
  const fechaRec = (document.getElementById('f1-fech-rec')?.value||'').trim();
  if(!fechaRec){ setS('Ingrese la fecha de recepción antes de generar el timbre.','warn'); return; }
  // Formatea a DD-MM-YYYY (el input date entrega YYYY-MM-DD).
  const fechaFmt = (typeof fmtDisplay==='function') ? fmtDisplay(fechaRec) : fechaRec;

  showModal('Generar Timbre de Recepción',
    `¿Generar el comprobante de recepción de la Solicitud N° ${nSol} con fecha ${fechaFmt}? Se guardará como PDF anexo en Drive.`,
    async ()=>{
      closeModal();
      setS('Generando timbre de recepción…','warn');
      try{
        const resp = await fetch(_PORTAL_ENDPOINT,{method:'POST',
          body:JSON.stringify({action:'generarTimbreManual',adminToken:_ADMIN_TOKEN,
            folio:nSol, fechaRecepcion:fechaFmt})});
        const data = await resp.json();
        if(data && data.ok){
          setS(`Timbre generado para la Solicitud N° ${nSol}.`,'ok');
          if(_lastLoadedRow) _lastLoadedRow['Link Timbre Recepcion']=data.url;
          const tvb=document.getElementById('f1-timbre-view');
          if(tvb){ tvb.style.display='inline-flex'; tvb.onclick=()=>window.open(data.url,'_blank'); }
          window.open(data.url,'_blank');
        } else {
          setS('No se pudo generar el timbre: '+((data&&data.error)||'error desconocido'),'err');
        }
      }catch(e){
        setS('Error al generar el timbre: '+e.message,'err');
      }
    },'Generar','btn-ok');
}

// ══════════════════════════════════════════════════════
// ── Cruce Especie+Origen contra RequisitosFitosanitarios (con fallback CE via PaisesUE) ──
// Devuelve { encontrado:boolean, lista:[{numero,anio,completa}], viaUE:boolean } o {encontrado:false}
// Especies compuestas ("Prunus armeniaca x Prunus cerasifera") se expanden a la especie
// híbrida literal (por si está cargada tal cual) + cada especie parental por separado,
// para poder sumar las resoluciones de ambos padres cuando el híbrido no está en la tabla.
function _expandirEspeciesHibridas(especiesArr) {
  const out = [];
  (especiesArr||[]).forEach(esp => {
    if (!esp) return;
    out.push(esp);
    const partes = String(esp).split(/\s+x\s+/i).map(p => p.trim()).filter(Boolean);
    if (partes.length > 1) partes.forEach(p => out.push(p));
  });
  return [...new Set(out)];
}

// Cruza especies+país contra RequisitosFitosanitarios, filtrando por vigencia
// según una FECHA DE REFERENCIA — normalmente la Fecha de Emisión (f2-fres) de
// la Resolución de Ingreso del propio registro, NO la fecha en que se está
// consultando. Esto es crítico: una vez que una Resolución de Ingreso ya fue
// emitida citando ciertas resoluciones fitosanitarias, esa cita queda fija
// para siempre — no puede cambiar solo porque después cambió la normativa
// vigente, o la Resolución de Término terminaría citando algo que la de
// Ingreso nunca mencionó. Si no se pasa fechaReferencia (registro nuevo, sin
// Res. de Ingreso emitida aún), se usa la fecha de hoy como mejor estimación.
function _buscarResolucionesFitosanitarias(especiesArr, paisOrigen, fechaReferencia) {
  const out = { encontrado:false, lista:[], viaUE:false, viaGenero:false };
  if (!refRequisitos || !refRequisitos.length || !especiesArr || !especiesArr.length) return out;

  const paisNorm = normEspecieKey_(paisOrigen);
  let paisClave = paisOrigen || '';
  let viaUE = false;

  const matchDirecto = refRequisitos.some(r => normEspecieKey_(r['País']) === paisNorm);
  if (!matchDirecto && refPaisesUE && refPaisesUE.length) {
    const fila = refPaisesUE.find(r => normEspecieKey_(r['País Individual']) === paisNorm);
    if (fila && fila['Grupo (Clave País para RequisitosFitosanitarios)']) {
      paisClave = fila['Grupo (Clave País para RequisitosFitosanitarios)'];
      viaUE = true;
    }
  }
  const paisClaveNorm = normEspecieKey_(paisClave);

  // Expandir híbridos: especie tal cual + cada especie parental
  const especiesExpandido = _expandirEspeciesHibridas(especiesArr);

  // Claves de especie a probar en orden: especie (o parentales) exacta primero, género spp. como fallback
  const especiesNorm = especiesExpandido.map(normEspecieKey_).filter(Boolean);
  const generosSpp = [...new Set(especiesExpandido
    .map(e => (String(e||'').trim().split(/\s+/)[0]||''))
    .filter(Boolean)
    .map(g => normEspecieKey_(g + ' spp')))];

  function buscarConClaves(espNormArr) {
    const vistos = new Set();
    const lista = [];
    espNormArr.forEach(espNorm => {
      refRequisitos.forEach(r => {
        if (normEspecieKey_(r['Especie']) === espNorm && normEspecieKey_(r['País']) === paisClaveNorm) {
          const completa = (r['Resolución Completa']||'').trim();
          if (completa && !vistos.has(completa)) {
            vistos.add(completa);
            lista.push({
              numero:r['N° Resolución']||'', anio:r['Año']||'', completa,
              vigenciaDesde:(r['Vigencia Desde']||'').trim(),
              vigenciaHasta:(r['Vigencia Hasta']||'').trim()
            });
          }
        }
      });
    });
    return lista;
  }

  let lista = buscarConClaves(especiesNorm);
  let viaGenero = false;
  if (!lista.length && generosSpp.length) {
    lista = buscarConClaves(generosSpp);
    viaGenero = lista.length > 0;
  }

  // ── Filtro automático por fecha ──────────────────────────────────────────
  // Cuando una especie+país tiene más de una resolución cargada (norma vigente
  // + norma nueva ya publicada pero que aún no rige, o norma antigua ya
  // reemplazada), solo se cita la que estaba EFECTIVAMENTE vigente en la fecha
  // de referencia, según 'Vigencia Desde' (inicio, inclusive) y 'Vigencia
  // Hasta' (fin, inclusive). Ambas columnas son opcionales: sin fecha = sin
  // restricción por ese lado. La fecha de referencia es la de emisión de la
  // Res. de Ingreso del registro (fija en el tiempo), no la de hoy.
  const refParsed = fechaReferencia ? fmtD(fechaReferencia) : '';
  const refValida = refParsed && !isNaN(new Date(refParsed));
  const fechaRefISO = refValida ? refParsed : hoyLocalISO();
  const esVigenteEnRef = x => {
    const desdeOk = !x.vigenciaDesde || fmtD(x.vigenciaDesde) <= fechaRefISO;
    const hastaOk = !x.vigenciaHasta || fmtD(x.vigenciaHasta) >= fechaRefISO;
    return desdeOk && hastaOk;
  };
  const listaVigente = lista.filter(esVigenteEnRef);
  // Resoluciones ya cargadas pero que todavía no entraban en vigencia a la
  // fecha de referencia — se excluyen de la cita, pero se informan como aviso.
  const pendientesVigencia = lista.filter(x => x.vigenciaDesde && fmtD(x.vigenciaDesde) > fechaRefISO);

  out.lista = listaVigente;
  out.encontrado = listaVigente.length > 0;
  out.pendientesVigencia = pendientesVigencia;
  out.viaUE = viaUE;
  out.viaGenero = viaGenero;
  return out;
}

// Arma "N° X de AAAA, N° Y de BBBB y N° Z de CCCC" en español a partir de la lista de resoluciones
function _formatearListaResoluciones(lista) {
  const partes = lista.map(r => r.completa.replace(/^[Nn][°ºo]\.?\s*/, 'N° '));
  if (partes.length === 1) return partes[0];
  return partes.slice(0,-1).join(', ') + ' y ' + partes[partes.length-1];
}

// ── Fecha de referencia para vigencia fitosanitaria del registro cargado ──
// Si la Res. de Ingreso ya fue emitida (f2-fres tiene valor), esa es la fecha
// que determina qué normativa se citó — fija para siempre, sin importar cuándo
// se consulte el registro después. Si aún no hay Res. (solicitud/borrador
// nuevo), se usa hoy como mejor estimación de cuándo se emitirá.
function _fechaReferenciaFito() {
  const fres = (typeof v === 'function') ? v('f2-fres') : '';
  return fres ? fres : '';
}

// ── Badge de cumplimiento fitosanitario (Etapa I) ──
// Cruza cada especie de la tabla de Material contra RequisitosFitosanitarios usando el
// País de Origen de la solicitud, con el mismo criterio que Etapa II (especie exacta,
// fallback CE vía PaisesUE, fallback género spp.). Actualiza un badge general junto al
// timbre de Aprobar/Rechazar y una celda por fila en la tabla de Material.
function actualizarBadgeFitosanitario() {
  const badgeEl = $('f1-fito-badge');
  const wrapEl  = $('f1-fito-wrap');
  if (!badgeEl || !wrapEl) return;

  const pais = v('f1-pais');
  const especies = typeof getEspecies === 'function' ? getEspecies() : [];

  // Limpia celdas por fila primero (filas sin especie quedan en blanco)
  document.querySelectorAll('[id^="ef-"]').forEach(el => { el.textContent=''; el.className='badge badge-nv'; });

  if (!especies.length || !pais) {
    wrapEl.style.display = 'none';
    return;
  }
  wrapEl.style.display = '';

  // refRequisitos aún no cargó (carga asíncrona en loadRefData) — estado neutro, no afirmar
  // incumplimiento con datos incompletos.
  if (!refRequisitos || !refRequisitos.length) {
    badgeEl.textContent = '— Verificando requisitos fitosanitarios —';
    badgeEl.className = 'badge badge-nv';
    return;
  }

  const faltantes = [];
  const tbody = $('esp-body');
  const filas = tbody ? [...tbody.children] : [];
  filas.forEach((_, i) => {
    const especie = cleanEspecie(v(`es-${i}`));
    const celda = $('ef-' + i);
    if (!especie || !celda) return;
    const r = _buscarResolucionesFitosanitarias([especie], pais, _fechaReferenciaFito());
    if (r.encontrado) {
      const nums = r.lista.map(x => 'N°' + x.numero).join(', ');
      celda.textContent = '✓ ' + nums;
      celda.className = 'badge badge-ok';
      celda.title = _formatearListaResoluciones(r.lista);
    } else {
      celda.textContent = '✗ Sin resolución';
      celda.className = 'badge badge-err';
      celda.title = 'Sin resolución fitosanitaria registrada para "' + especie + '" — ' + pais;
      faltantes.push(especie);
    }
  });

  if (!faltantes.length) {
    badgeEl.textContent = '✓ Cumple requisitos fitosanitarios';
    badgeEl.className = 'badge badge-ok';
  } else {
    badgeEl.textContent = `${faltantes.length} de ${especies.length} especie(s) sin resolución para ${pais}: ${faltantes.join(', ')}`;
    badgeEl.className = 'badge badge-err';
  }
}

function generarBorradorResolucion() {
  const imp      = _v('f1-imp');
  const nsol     = _v('f1-nsol');
  const pais     = _v('f1-pais');
  const uso      = _v('f1-uso') || 'Propagación';
  const vivero   = _v('f1-vivero');
  const prov     = _v('f1-prov');
  const fecho    = _v('f1-fech-rec');
  const frio     = _v('f1-frio');
  const horasFrio= _v('f1-horas-frio');
  const cp1      = _v('f1-cp1-nombre');
  const cp2      = _v('f1-cp2-nombre');

  if (!imp || !nsol) { setS('Complete al menos Importador y N° Solicitud antes de generar el borrador.','warn'); return; }

  const isCE = typeof CE_PAISES !== 'undefined' && CE_PAISES.includes(pais);

  const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  let fechaTexto = '______';
  if (fecho) {
    const d = new Date(fecho + 'T12:00:00');
    if (!isNaN(d)) fechaTexto = `el ${d.getDate()} de ${MESES[d.getMonth()]} del ${d.getFullYear()}`;
  }

  const paisDisplay = isCE
    ? `PAIS MIEMBRO DE LA COMUNIDAD EUROPEA (${(pais||'').toUpperCase()})`
    : (pais||'').toUpperCase();
  const paisCert = pais || '______';
  const usoDisplay = uso.toUpperCase() + (vivero ? ` (Cód. Reg. Vivero: ${vivero})` : '');

  const mat = _matRows();
  const especies = [...new Set(mat.map(r => r.esp).filter(Boolean))];
  const portainjertos = [...new Set(mat.map(r => r.portainjerto || r.pi || '').filter(Boolean))];
  const piVal = portainjertos[0] || '______';
  const multiEsp = especies.length > 1;

  let totalCant = 0;
  mat.forEach(r => { totalCant += parseFloat(String(r.cant||'0').replace(',','.')) || 0; });

  const sinFrio = !frio || frio === 'No';
  const frioTexto = sinFrio
    ? 'El material a internar no requerirá de Horas-Frío, previo a su establecimiento.'
    : `El material a internar requerirá de ${horasFrio || '______'} Horas-Frío, previo a su establecimiento.`;

  let cpTexto;
  if (!cp1 && !cp2) {
    cpTexto = 'El importador designa como Contraparte Técnica ante el SAG para la etapa de importación y cuarentena al/la Ing. Agrónomo Sr(a). ______.';
  } else if (cp1 && cp2 && cp1.trim().toLowerCase() !== cp2.trim().toLowerCase()) {
    cpTexto = `El importador designa como Contraparte Técnica ante el SAG para la etapa de importación al/la Ing. Agrónomo Sr(a). ${cp1} y para la etapa de cuarentena al/la Ing. Agrónomo Sr(a). ${cp2}.`;
  } else {
    cpTexto = `El importador designa como Contraparte Técnica ante el SAG para la etapa de importación y cuarentena al/la Ing. Agrónomo Sr(a). ${cp1 || cp2}.`;
  }

  // Textos que varían CE vs no-CE — se intenta cruzar Especie+Origen contra
  // RequisitosFitosanitarios (con fallback CE via PaisesUE) antes de usar la plantilla fija.
  const _reqMatch = _buscarResolucionesFitosanitarias(especies, pais, _fechaReferenciaFito());
  let vistosRes, resolucionRef, certRes;
  if (_reqMatch.encontrado) {
    const listaTexto = _formatearListaResoluciones(_reqMatch.lista);
    const conector = _reqMatch.lista.length > 1 ? 'las Resoluciones' : 'la Resolución';
    vistosRes    = `y ${conector} ${listaTexto} y sus modificaciones, todas del Servicio Agrícola y Ganadero.`;
    resolucionRef = `${conector} ${listaTexto} y sus modificaciones`;
    certRes       = `${conector} ${listaTexto} y todas sus modificaciones`;
  } else {
    vistosRes = isCE
      ? 'y la Resolución N° ______ de ______ y sus modificaciones, todas del Servicio Agrícola y Ganadero.'
      : 'y las Resoluciones N° 136 de 2021, 5.561 de 2024 y sus modificaciones, todas del Servicio Agrícola y Ganadero.';
    resolucionRef = isCE
      ? 'la Resolución N° ______ de ______ y sus modificaciones'
      : 'las Resoluciones N° 136 de 2021, 5.561 de 2024 y sus modificaciones';
    certRes = isCE
      ? 'la Resolución N° ______ de ______ y todas sus modificaciones'
      : 'las Resoluciones N° 136 de 2021, 5.561 de 2024 y sus modificaciones';
  }

  // La nota sobre el método de análisis de eriófidos (considerando 3, más abajo
  // en _buildDocx) solo corresponde si la cita real sigue siendo la 136/2021
  // (norma con el método desactualizado). Si ya no hay match (plantilla fija)
  // se asume el caso histórico y se mantiene la nota, igual que antes.
  const citaIncluye136 = _reqMatch.encontrado
    ? _reqMatch.lista.some(x => /136 de 2021/.test(x.completa))
    : true;

  // Aviso informativo: hay una resolución ya cargada que reemplazará la cita
  // actual apenas llegue su fecha (filtrado automático por 'Vigencia Desde'/
  // 'Vigencia Hasta' en _buscarResolucionesFitosanitarias — esta resolución
  // NO se está citando todavía, solo se informa el próximo cambio).
  let avisoVigencia = '';
  if (_reqMatch.pendientesVigencia && _reqMatch.pendientesVigencia.length) {
    const detalle = _reqMatch.pendientesVigencia
      .map(x => `${x.completa} (vigente desde ${fmtDisplay(x.vigenciaDesde)})`)
      .join('; ');
    avisoVigencia = `Próximo cambio normativo (aún no vigente, no se cita en este borrador): ${detalle}.`;
    setS('Atención: ' + avisoVigencia, 'warn');
  }

  // Portainjerto texto
  const portaTexto = multiEsp
    ? `patrón ${piVal} para ${especies.join(' / ')}`
    : `patrón ${piVal}${especies[0] ? ` para ${especies[0]}` : ''}`;

  // Cargar docx desde CDN y generar
  _cargarDocxJsYGenerar({
    imp, nsol, pais, paisDisplay, paisCert, usoDisplay, prov, fechaTexto,
    isCE, mat, totalCant, piVal, portaTexto, multiEsp, especies,
    frioTexto, sinFrio, horasFrio, cpTexto,
    vistosRes, resolucionRef, certRes, avisoVigencia, citaIncluye136
  });
}

function _cargarDocxJsYGenerar(d) {
  // Genera .docx directamente sin librerías externas
  // Un .docx es un ZIP con archivos XML — implementamos ZIP mínimo en JS puro
  try { _buildDocx(d); }
  catch(e) { console.error('_buildDocx error:', e); setS('Error al generar Word: ' + e.message, 'err'); }
}

// ── Borrador Resolución de Término CPE (Word) ────────────────────────────────
function generarBorradorTerminoCPE() {
  const imp  = _v('f1-imp');
  const nres = _v('f2-nres');
  if (!imp || !nres) { setS('Complete al menos Importador y N° Resolución antes de generar el borrador de término.','warn'); return; }
  const fres   = _v('f2-fres');
  const cert   = _v('f1-cert-fito');
  const cda    = _v('f1-cda');
  const pais   = _v('f1-pais');
  const prov   = _v('f1-prov');
  const vivero = _v('f1-vivero');

  const isCE = typeof CE_PAISES !== 'undefined' && CE_PAISES.includes(pais);
  const paisDisplay = isCE
    ? `PAIS MIEMBRO DE LA COMUNIDAD EUROPEA (${(pais||'').toUpperCase()})`
    : (pais||'______').toUpperCase();

  function fmtDate(s){ if(!s) return ''; const d=new Date(s+'T12:00:00'); if(isNaN(d)) return s;
    const dd=String(d.getDate()).padStart(2,'0'), mm=String(d.getMonth()+1).padStart(2,'0');
    return `${dd}.${mm}.${d.getFullYear()}`; }
  const fresFmt = fmtDate(fres);
  const anio = fres ? (new Date(fres+'T12:00:00')).getFullYear() : '______';
  const resAutorizaFull  = fresFmt ? `N° ${nres} / ${fresFmt}` : `N° ${nres}`;
  const resAutorizaTitle = fresFmt ? `${nres} / ${fresFmt}` : `${nres}`;
  const resAutorizaVistos = `${nres} de ${anio}`;

  // Material resultante con recuento final (Etapa VI). Todas las variedades de
  // la solicitud van en la tabla; las que no tienen recuento final guardado
  // (no brotaron, no llegaron, no fueron recibidas, o simplemente no se ha
  // recontado) muestran 0 explícito — nunca se rellenan con lo establecido o
  // lo declarado, para no dar la falsa impresión de que sobrevivió.
  const mat = _matRows();
  const pf = {};
  document.querySelectorAll('[id^="pf-"]').forEach(inp => {
    if (inp.id === 'pf-total' || inp.id.startsWith('pf-obs')) return;
    const i = parseInt(inp.id.replace('pf-','')); if (!isNaN(i)) pf[i] = inp.value || '';
  });
  const pfTotalEl = (document.getElementById('pf-total')||{}).value || '';
  const espData = window._loadedEspData||[];
  const matRes = mat.map((r,i) => {
    let fin;
    if (pf[i] !== undefined && pf[i] !== '') fin = pf[i];
    else if (espData[i] && espData[i].nplanFin !== undefined && espData[i].nplanFin !== '') fin = espData[i].nplanFin;
    else fin = 0;
    return { esp: r.esp || '', vari: r.vari || '', fin };
  });
  // Observación por variedad para la columna OBS del cuadro Material Resultante.
  // Solo se completa en variedades con 0 plantas entregadas: prioridad al texto
  // manual de Etapa VI (pf-obs-i); si está vacío, se deduce: no recibida
  // (establecidas=0), no brotó (brotadas=0) o positivo a análisis de laboratorio
  // (resultado 'Positivo' en Etapa IV para esa especie).
  const _normEsp = s => String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
  const _positivosPorEsp = {};
  try {
    Object.values(typeof anRows!=='undefined' ? anRows : {}).flat().forEach(a => {
      if (!a || !/positiv/i.test(String(a.resultado||''))) return;
      const k = _normEsp(a.especie);
      (_positivosPorEsp[k] = _positivosPorEsp[k] || new Set()).add(String(a.patogeno||'').trim());
    });
  } catch(e) { console.warn('OBS término: no se pudieron leer resultados de análisis', e); }
  const _patPositivos = esp => {
    const k = _normEsp(esp); const gen = k.split(' ')[0];
    const out = new Set();
    Object.keys(_positivosPorEsp).forEach(pk => {
      const pkSpp = /\bspp?\.?$/.test(pk);
      if (pk === k || (!pk && k) || (pkSpp && pk.split(' ')[0] === gen)) _positivosPorEsp[pk].forEach(p => out.add(p));
    });
    return [...out].filter(Boolean);
  };
  matRes.forEach((r, i) => {
    if ((parseInt(r.fin) || 0) > 0) { r.obs = '—'; return; }
    const manual = ((document.getElementById('pf-obs-'+i)||{}).value || '').trim();
    if (manual) { r.obs = manual; return; }
    const e = espData[i] || {};
    const estab = e.nplanEstab;
    const brot  = e.nplanBrot;
    const noRecibida = (parseInt(estab)||0) === 0; // mismo criterio que la tabla de Etapa VI
    const sinBrote   = brot  !== undefined && brot  !== null && brot  !== '' && (parseInt(brot)||0) === 0;
    const pats = _patPositivos(r.esp);
    if (noRecibida)       r.obs = 'No recibida';
    else if (sinBrote)    r.obs = 'No brotó';
    else if (pats.length) r.obs = 'Positivo a análisis de laboratorio (' + pats.join(', ') + ')';
    else                  r.obs = 'No entregada';
  });
  let totalFin = 0; matRes.forEach(r => { totalFin += parseInt(r.fin) || 0; });
  if (!totalFin && pfTotalEl) totalFin = parseInt(pfTotalEl) || 0;

  // Cruce Especie+Origen contra RequisitosFitosanitarios (mismo criterio que Etapa II: especie exacta,
  // luego CE via PaisesUE, luego género spp.), con fallback al texto fijo si no hay match.
  const especiesTermino = [...new Set(mat.map(r => r.esp).filter(Boolean))];
  const _reqMatchTermino = _buscarResolucionesFitosanitarias(especiesTermino, pais, fres);
  const reqFitoSegment = _reqMatchTermino.encontrado
    ? 'las Resoluciones ' + _reqMatchTermino.lista.map(r => r.completa.replace(/^[Nn][°ºo]\.?\s*/, 'N° ')).join(', ') + ', '
    : 'las Resoluciones N° 7.243 de 2012, 5.410 de 2015, 7.501 de 2020, ';

  try {
    _buildDocxTermino({
      imp, nres, anio, resAutorizaFull, resAutorizaTitle, resAutorizaVistos, reqFitoSegment,
      cert: (cert||'______'), cda: (cda||'______'), paisDisplay,
      prov: (prov||'______'), vivero: (vivero||'______'),
      matRes, totalFin
    });
  } catch(e) { console.error('_buildDocxTermino error:', e); setS('Error al generar Word: ' + e.message, 'err'); }
}

function _buildDocxTermino(d) {
  const t  = (txt, o) => _wxRun(txt, o);
  const hl = (txt, o) => _wxRun(txt, {...o, hl:true});
  const p  = (runs, o) => _wxPara(runs, o);
  const pc = (runs, o) => _wxPara(runs, {...o, center:true});

  // Ancho útil de la hoja: 12240 (carta) − 1701 (izq.) − 1134 (der.) = 9405 dxa.
  // Todas las tablas se ajustan a 9400 y se centran para no salirse de la hoja.
  const ANCHO = 9400;
  // Tabla de datos
  const kv = (lbl, val) => _wxRow([ _wxCell(t(lbl,{bold:true}), {w:4000}), _wxCell(val, {w:5400, center:true}) ]);
  const tablaDatos = _wxTable([
    kv('Resolución Autoriza Cuarentena Post-entrada', hl(d.resAutorizaFull)),
    kv('Tipo Estación Cuarentenaria', t('EC 1')),
    kv('Certificado Fitosanitario', hl(d.cert)),
    kv('CDA', hl(d.cda)),
    kv('Importador', hl((d.imp||'').toUpperCase())),
    kv('País de origen', hl(d.paisDisplay)),
    kv('Nombre proveedor', hl(d.prov)),
    kv('Cód. Registro Vivero', hl(d.vivero)),
  ], {w:ANCHO, center:true, grid:[4000,5400]});

  // Tabla material resultante. La columna OBS solo aparece cuando alguna
  // variedad tiene 0 plantas entregadas (entrega incompleta): las entregadas
  // llevan '—' y las no entregadas el motivo (no recibida / no brotó / positivo).
  const matRows = d.matRes.length ? d.matRes : [{esp:'',vari:'',fin:'',obs:''}];
  const conObs = d.matRes.some(r => (parseInt(r.fin) || 0) === 0);
  const W = conObs ? [2500, 2300, 1600, 3000] : [3400, 3400, 2600];
  const matHead = _wxRow([
    _wxCell(t('ESPECIE',{bold:true}),                 {w:W[0], header:true, center:true}),
    _wxCell(t('VARIEDAD / CLON',{bold:true}),         {w:W[1], header:true, center:true}),
    _wxCell(t('RECUENTO FINAL (Plantas)',{bold:true}),{w:W[2], header:true, center:true}),
    ...(conObs ? [_wxCell(t('OBS.',{bold:true}),      {w:W[3], header:true, center:true})] : []),
  ]);
  const matBody = matRows.map(r => _wxRow([
    _wxCell(hl(r.esp, {italic:true}),   {w:W[0], center:true}),
    _wxCell(hl(r.vari),                 {w:W[1], center:true}),
    _wxCell(hl(String(r.fin!==''&&r.fin!==undefined&&r.fin!==null?r.fin:0)), {w:W[2], center:true}),
    ...(conObs ? [_wxCell(hl(r.obs || '—'), {w:W[3], center:true})] : []),
  ]));
  const matTot = _wxRow([
    _wxCell(t(''), {w:W[0]}),
    _wxCell(t('TOTAL',{bold:true}), {w:W[1], center:true}),
    _wxCell(hl(String(d.totalFin!==undefined&&d.totalFin!==null?d.totalFin:0),{bold:true}), {w:W[2], center:true}),
    ...(conObs ? [_wxCell(t(''), {w:W[3]})] : []),
  ]);
  const tablaMat = _wxTable([matHead, ...matBody, matTot], {w:ANCHO, center:true, grid:W});

  // Anexos
  const anexo = (n) => _wxRow([ _wxCell(t(n), {w:6600}), _wxCell(t('Digital'), {w:2800, center:true}) ]);
  const tablaAnexos = _wxTable([
    _wxRow([ _wxCell(t('Nombre',{bold:true}), {w:6600, header:true}), _wxCell(t('Tipo',{bold:true}), {w:2800, header:true, center:true}) ]),
    anexo('Informe Término CPE'), anexo('Informes Fitosanitarios'), anexo('Recuento'),
  ], {w:ANCHO, center:true, grid:[6600,2800]});

  const VISTOS = 'Lo dispuesto en la Ley N° 18.755 Orgánica del Servicio Agrícola y Ganadero, la Ley N° 19.880 que establece bases generales de los procedimientos administrativos que rigen los actos de los órganos de la administración del Estado, la Ley 19.342 de 1994 que regula derecho de obtentores de nuevas variedades vegetales, el Decreto Ley N° 3.557 de 1980 sobre Protección Agrícola, el Decreto N° 510 de 2016 que habilita puertos para la importación de mercancías sujetas a revisión del Servicio Agrícola y Ganadero, todos del Ministerio de Agricultura. Las Resoluciones N°s 733 de 1998, 3.080 de 2003, 3.815 de 2003, 3.589 de 2012, 6.383 de 2013, 7.316 de 2013, 373 de 2019, 1.284 de 2021 y sus modificaciones, y ' + (d.reqFitoSegment || 'las Resoluciones N° 7.243 de 2012, 5.410 de 2015, 7.501 de 2020, ');

  const bodyContent = [
    pc([hl('BORRADOR',{bold:true})], {after:120}),
    pc([t('RESOLUCIÓN EXENTA N°: ',{bold:true}), hl('________/______',{bold:true})], {after:60}),
    pc([t('TERMINO CUARENTENA POSTENTRADA ABSOLUTA',{bold:true})], {after:0}),
    pc([t('RESOLUCIÓN N° ',{bold:true}), hl(d.resAutorizaTitle,{bold:true})], {after:240}),
    pc([t('Santiago, '), hl('______')], {after:220}),
    pc([t('VISTOS:',{bold:true})], {after:120}),
    p([t(VISTOS), hl(d.resAutorizaVistos), t(' y sus modificaciones, todas del Servicio Agrícola y Ganadero.')], {after:200}),
    pc([t('CONSIDERANDO:',{bold:true})], {after:120}),
    p([t('1. Informe Término Cuarentena Postentrada Absoluta emitido por la Estación de Cuarentena Agrícola del Servicio')], {after:200}),
    pc([t('RESUELVO:',{bold:true})], {after:120}),
    p([t('1. Póngase término a las restricciones cuarentenarias establecidas a la Cuarentena Postentrada Absoluta, de acuerdo al siguiente detalle:')], {after:160}),
    tablaDatos,
    p([t('')], {after:60}),
    p([t('MATERIAL RESULTANTE:',{bold:true})], {after:80}),
    tablaMat,
    p([t('')], {after:120}),
    pc([t('ANÓTESE, COMUNÍQUESE Y NOTIFÍQUESE',{bold:true})], {after:600}),
    pc([hl('NOMBRE FIRMANTE',{bold:true})], {after:0}),
    pc([hl('JEFE(A) DEPARTAMENTO RED SAG DE LABORATORIOS',{bold:true})], {after:360}),
    pc([t('Anexos',{bold:true})], {after:100}),
    tablaAnexos,
    p([t('')], {after:120}),
    pc([t(`Borrador generado automáticamente — Res. N° ${d.nres}${d.anio ? '/' + d.anio : ''} — ${d.imp}`, {color:'888888', size:16})]),
  ].join('');

  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"
  mc:Ignorable="w14">
<w:body>
<w:sectPr>
  <w:pgSz w:w="12240" w:h="15840"/>
  <w:pgMar w:top="1417" w:right="1134" w:bottom="1417" w:left="1701" w:header="709" w:footer="709" w:gutter="0"/>
</w:sectPr>
${bodyContent}
</w:body></w:document>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr>
      <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
      <w:sz w:val="22"/><w:szCs w:val="22"/>
    </w:rPr></w:rPrDefault>
    <w:pPrDefault><w:pPr>
      <w:jc w:val="both"/>
      <w:spacing w:after="120" w:line="276" w:lineRule="auto"/>
    </w:pPr></w:pPrDefault>
  </w:docDefaults>
</w:styles>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const zip = _zipCreate();
  zip.add('[Content_Types].xml', contentTypesXml);
  zip.add('_rels/.rels', rootRelsXml);
  zip.add('word/document.xml', docXml);
  zip.add('word/styles.xml', stylesXml);
  zip.add('word/_rels/document.xml.rels', relsXml);

  const bytes = zip.toUint8Array();
  const blob = new Blob([bytes], {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Borrador_Res_Termino_${d.nres}_${(d.imp||'').replace(/[^a-zA-Z0-9]/g,'_').substring(0,30)}.docx`;
  document.body.appendChild(a); a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
  setS('Borrador Word de Término descargado correctamente.', 'ok');
}


// ── ZIP mínimo (solo lo necesario para .docx: store sin compresión) ──────────
function _zipCreate() {
  const files = [];
  return {
    add(name, data) { // data: string o Uint8Array
      const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
      files.push({ name, bytes });
    },
    toUint8Array() {
      const enc = s => new TextEncoder().encode(s);
      const u16le = n => [n & 0xff, (n >> 8) & 0xff];
      const u32le = n => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff];
      const crc32 = (() => {
        const t = new Uint32Array(256);
        for (let i = 0; i < 256; i++) {
          let c = i;
          for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
          t[i] = c;
        }
        return (b) => { let c = 0xFFFFFFFF; for (const x of b) c = t[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
      })();
      const parts = []; const central = []; let offset = 0;
      const now = new Date();
      const dosDate = ((now.getFullYear()-1980) << 9) | ((now.getMonth()+1) << 5) | now.getDate();
      const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
      for (const {name, bytes} of files) {
        const nameB = enc(name); const crc = crc32(bytes);
        const lh = [...enc('PK\x03\x04'), ...u16le(20), ...u16le(0), ...u16le(0),
          ...u16le(dosTime), ...u16le(dosDate), ...u32le(crc),
          ...u32le(bytes.length), ...u32le(bytes.length),
          ...u16le(nameB.length), ...u16le(0), ...nameB];
        parts.push(new Uint8Array(lh), bytes);
        const ch = [...enc('PK\x01\x02'), ...u16le(0x0314), ...u16le(20), ...u16le(0), ...u16le(0),
          ...u16le(dosTime), ...u16le(dosDate), ...u32le(crc),
          ...u32le(bytes.length), ...u32le(bytes.length),
          ...u16le(nameB.length), ...u16le(0), ...u16le(0), ...u16le(0), ...u16le(0),
          ...u32le(0), ...u32le(offset), ...nameB];
        central.push(new Uint8Array(ch));
        offset += lh.length + bytes.length;
      }
      const centralBytes = central.reduce((a,b)=>[...a,...b],[]);
      const centralLen = centralBytes.length;
      const eocd = [...enc('PK\x05\x06'), ...u16le(0), ...u16le(0),
        ...u16le(files.length), ...u16le(files.length),
        ...u32le(centralLen), ...u32le(offset), ...u16le(0)];
      const allParts = [...parts, new Uint8Array(centralBytes), new Uint8Array(eocd)];
      const total = allParts.reduce((s,p)=>s+p.length,0);
      const out = new Uint8Array(total); let pos = 0;
      for (const p of allParts) { out.set(p, pos); pos += p.length; }
      return out;
    }
  };
}

// ── Helpers XML Word ──────────────────────────────────────────────────────────
function _wxEsc(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function _wxRun(text, opts = {}) {
  const rPr = [
    opts.bold    ? '<w:b/><w:bCs/>' : '',
    opts.italic  ? '<w:i/><w:iCs/>' : '',
    opts.hl      ? '<w:highlight w:val="yellow"/>' : '',
    opts.color   ? `<w:color w:val="${opts.color}"/>` : '',
    opts.size    ? `<w:sz w:val="${opts.size}"/><w:szCs w:val="${opts.size}"/>` : '',
  ].join('');
  // Split por saltos de línea reales
  const segments = String(text||'').split(/\r?\n/);
  let out = '';
  segments.forEach((seg, idx) => {
    if (idx > 0) out += '<w:r><w:br/></w:r>';
    out += `<w:r>${rPr ? '<w:rPr>'+rPr+'</w:rPr>' : ''}<w:t xml:space="preserve">${_wxEsc(seg)}</w:t></w:r>`;
  });
  return out;
}

function _wxPara(runs, opts = {}) {
  const jc = opts.center ? '<w:jc w:val="center"/>' : '<w:jc w:val="both"/>';
  const spacing = `<w:spacing w:after="${opts.after ?? 120}" w:line="276" w:lineRule="auto"/>`;
  const indent = opts.indent ? `<w:ind w:left="720" w:hanging="720"/>` : '';
  return `<w:p><w:pPr>${jc}${spacing}${indent}<w:rPr><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:pPr>${Array.isArray(runs)?runs.join(''):runs}</w:p>`;
}

function _wxCell(content, opts = {}) {
  const shd = opts.header ? '<w:shd w:val="clear" w:color="auto" w:fill="D9D9D9"/>' : '';
  const w = opts.w ? `<w:tcW w:w="${opts.w}" w:type="dxa"/>` : '';
  const vAlign = '<w:vAlign w:val="center"/>';
  const jc = opts.center ? '<w:jc w:val="center"/>' : '';
  const pPr = `<w:pPr>${jc||'<w:jc w:val="center"/>'}<w:spacing w:after="40"/><w:rPr><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:pPr>`;
  const runs = Array.isArray(content) ? content.join('') : content;
  return `<w:tc><w:tcPr>${w}${shd}${vAlign}<w:tcMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar></w:tcPr><w:p>${pPr}${runs}</w:p></w:tc>`;
}

function _wxTable(rows, opts = {}) {
  // opts.w: ancho total (dxa); opts.center: centra la tabla en la hoja;
  // opts.grid: anchos de columna (dxa) — con layout fijo para que Word respete
  // exactamente los anchos y la tabla no se salga de los márgenes.
  const tblW = opts.w || 10800;
  const jcTbl = opts.center ? '<w:jc w:val="center"/>' : '';
  const layout = opts.grid ? '<w:tblLayout w:type="fixed"/>' : '';
  const grid = opts.grid ? `<w:tblGrid>${opts.grid.map(g=>`<w:gridCol w:w="${g}"/>`).join('')}</w:tblGrid>` : '';
  const tblPr = `<w:tblPr><w:tblW w:w="${tblW}" w:type="dxa"/>${jcTbl}${layout}<w:tblBorders>
    <w:top w:val="single" w:sz="4" w:space="0" w:color="333333"/>
    <w:left w:val="single" w:sz="4" w:space="0" w:color="333333"/>
    <w:bottom w:val="single" w:sz="4" w:space="0" w:color="333333"/>
    <w:right w:val="single" w:sz="4" w:space="0" w:color="333333"/>
    <w:insideH w:val="single" w:sz="4" w:space="0" w:color="333333"/>
    <w:insideV w:val="single" w:sz="4" w:space="0" w:color="333333"/>
  </w:tblBorders></w:tblPr>`;
  return `<w:tbl>${tblPr}${grid}${rows.join('')}</w:tbl>`;
}

function _wxRow(cells) { return `<w:tr>${cells.join('')}</w:tr>`; }

// ── Documento principal ───────────────────────────────────────────────────────
function _buildDocx(d) {
  const t  = (txt, o) => _wxRun(txt, o);
  const hl = (txt, o) => _wxRun(txt, {...o, hl:true});
  const p  = (runs, o) => _wxPara(runs, o);
  const pc = (runs, o) => _wxPara(runs, {...o, center:true});

  // ── Tabla info general ──
  const infoRows = [
    ['Puerto ingreso',              t('AEROPUERTO A. MERINO BENITEZ'),        false, 4000, 6800],
    ['País origen',                 hl(d.paisDisplay),                         true,  4000, 6800],
    ['Uso',                         hl(d.usoDisplay),                          true,  4000, 6800],
    ['Nombre proveedor',            hl((d.prov||'______').toUpperCase()),       true,  4000, 6800],
    ['Tipo de Estación Cuarentenaria', t('EC1'),                               false, 4000, 6800],
  ].map(([lbl, val, , w1, w2]) =>
    _wxRow([
      _wxCell(t(lbl, {bold:true}), {w:w1}),
      _wxCell(val, {w:w2, center:true}),
    ])
  );

  // ── Tabla material ──
  const matHeader = _wxRow([
    _wxCell(t('ESPECIE',{bold:true}),       {w:3000,header:true,center:true}),
    _wxCell(t('VARIEDAD',{bold:true}),      {w:2700,header:true,center:true}),
    _wxCell(t('TIPO MATERIAL',{bold:true}), {w:2800,header:true,center:true}),
    _wxCell(t('CANTIDAD',{bold:true}),      {w:2300,header:true,center:true}),
  ]);
  const matRows = d.mat.map(r => {
    const cant = parseFloat(String(r.cant||'0').replace(',','.')) || 0;
    return _wxRow([
      _wxCell(hl(r.esp||'', {italic:true}),         {w:3000,center:true}),
      _wxCell(hl(r.vari||''),                        {w:2700,center:true}),
      _wxCell(hl((r.tipo||'').toUpperCase()),        {w:2800,center:true}),
      _wxCell(hl(String(cant||'')),                  {w:2300,center:true}),
    ]);
  });
  const matTotal = _wxRow([
    _wxCell(t(''), {w:3000}),
    _wxCell(t(''), {w:2700}),
    _wxCell(t('TOTAL',{bold:true}), {w:2800,center:true}),
    _wxCell(hl(String(d.totalCant),{bold:true}), {w:2300,center:true}),
  ]);

  // ── Resuelvo items ──
  const items = [];
  let idx = 2;

  // 2: Certificado fitosanitario
  items.push(p([t(`${idx}.\t`), t('El envío deberá venir amparado por un Certificado del Servicio Fitosanitario de '),
    hl(d.paisCert), t(', en el que consten los requisitos, declaraciones adicionales y tratamientos de desinfección descritos para la especie en '),
    t(d.certRes + '.')], {indent:true})); idx++;

  // 3 (no-CE): eriófidos
  if (!d.isCE) {
    items.push(p([t(`${idx}.\t`), t('Para la certificación de las declaraciones adicionales de las plagas '),
      t('Eriophyes insidiosus',{italic:true}), t(', '), t('Phytoptus emarginatae',{italic:true}),
      t(' y '), t('Acalitus phloeocoptes',{italic:true}),
      t(' (Ac. Eriophyidae), se deberá realizar apertura de escamas de yemas dormantes bajo un microscopio estereoscópico normal, y ante la detección de ácaros, se deberá proceder a la identificación de la especie utilizando un microscopio binocular con contraste de fase.')],
      {indent:true})); idx++;
  }

  // Señalética
  items.push(p([t(`${idx}.\t`), t('Se deberá consignar en cada unidad de importación la especie y variedad del material vegetal y lo establecido en el artículo N° 5 de la Resolución N° 3.815 de 2003. Adicionalmente, el envío deberá estar identificado con una señalética, a lo menos, en las dos caras de mayor dimensión de cada una de las unidades de empaque que conforman el envío, las que deberán cubrir una superficie mínima de 20%, indicando en letras destacadas de color rojo: CUARENTENA MATERIAL VEGETAL; SAG.\n\tLa documentación será revisada y la partida inspeccionada por profesionales del SAG destacados en el Punto de Ingreso, quienes verificarán la condición fitosanitaria y con la documentación adjunta resolverán su ingreso a Cuarentena Posentrada.')],
    {indent:true})); idx++;

  // Docs aduaneros
  items.push(p([t(`${idx}.\t`), t('Los documentos aduaneros relacionados con la importación de material vegetal de propagación que deba cumplir con cuarentena de postentrada, deberán señalar en forma clara y explícita la denominación de la variedad (nombre de la variedad).')], {indent:true})); idx++;

  // Variedades protegidas
  items.push(p([t(`${idx}.\t`), t('Si alguna de las variedades indicadas en esta Resolución se encuentra inscrita en el Registro de Variedades Protegidas en Chile, el importador deberá presentar ante el SAG de la Oficina correspondiente, previo al término de las restricciones cuarentenarias, un documento que acredite la autorización para multiplicar y/o comercializar dicha variedad en Chile, emitido por el propietario, el obtentor o su representante legal en el país. Si este documento no es presentado en el plazo señalado, no podrá autorizarse la liberación de la variedad, y deberá ser destruida en caso de no regularizarse su situación.')], {indent:true})); idx++;

  // Cuarentena posentrada
  items.push(p([t(`${idx}.\t`), t('La totalidad del material deberá cumplir Cuarentena de Posentrada bajo las condiciones establecidas en las Resoluciones N° 6.383, 7.316 de 2013, 373 de 2019 y sus modificaciones, instancia en que se realizarán los controles oficiales tendientes a la verificación de ausencia de las Plagas Reglamentadas.')], {indent:true})); idx++;

  // Req frío
  items.push(p([t(`${idx}.\t`), t(d.frioTexto)], {indent:true})); idx++;

  // Portainjertos
  const piRuns = [t(`${idx}.\t`), t('Los portainjertos requeridos para la injertación serán proporcionados por el importador, correspondiendo a patrón '),
    hl(d.piVal, {bold:true})];
  if (d.especies && d.especies[0]) { piRuns.push(t(' para ')); piRuns.push(hl(d.especies.join(' / '), {italic:true})); }
  piRuns.push(t(', los cuales deberán cumplir con la normativa de viveros y ser entregados en la Estación Cuarentenaria Agrícola del SAG, 30 días previo al ingreso del material de cuarentena.'));
  items.push(p(piRuns, {indent:true})); idx++;

  // Aeropuerto (solo CE)
  if (d.isCE) {
    items.push(p([t(`${idx}.\t`), t('El ingreso del material vegetal al país y trámite de importación solo podrá realizarse en la Oficina SAG de Comercio Exterior situada en el Aeropuerto Internacional Arturo Merino Benítez de la Región Metropolitana. Bajo ninguna circunstancia se permitirá que la carga ingrese vía pasajero como equipaje acompañado.')], {indent:true})); idx++;
  }

  // Contrapartes
  items.push(p([t(`${idx}.\t`), hl(d.cpTexto)], {indent:true})); idx++;

  // Vigencia
  items.push(p([t(`${idx}.\t`), t('Esta autorización tendrá una vigencia de ingreso de los materiales de 30 días a contar de la fecha de su emisión y contempla la importación de un único envío.')], {indent:true}));

  // ── Considerando ──
  const considerandoItems = [
    p([t('1.\t'), t('La Solicitud de Autorización de Cuarentena Posentrada Absoluta N° '),
      hl(d.nsol), t(', presentada por '), t(d.imp, {bold:true}),
      t(', '), hl(d.fechaTexto), t(' ante la Estación de Cuarentena Agrícola (ECA) del SAG.')], {indent:true}),
    p([t('2.\t'), t('Que, en virtud de los compromisos adquiridos por el país ante la Unión Internacional para la Protección de las Obtenciones Vegetales (UPOV), y lo estipulado en la Ley N° 19.342, el SAG debe velar para que se cumplan con los acuerdos internacionales relativos a la protección de las variedades de plantas y partes de plantas en el país.')], {indent:true}),
  ];
  if (!d.isCE && d.citaIncluye136) {
    // La 7.781/2026 ya incorpora el método de análisis corregido para eriófidos
    // en su propio Resuelvo (ver ítem "Para la certificación..." más abajo), así
    // que este considerando solo aplica cuando la cita todavía es la 136/2021
    // (norma que sí tenía el método desactualizado).
    considerandoItems.push(p([t('3.\t'), t('Que, se debe corregir el método de análisis para la detección de eriófidos señalado en el resuelvo 1.1.6 de la Resolución N° 136 de 2021.')], {indent:true}));
  }

  // ── Resuelvo 1 ──
  const resuelvo1 = [
    p([t('1.\t'), t('AUTORÍZASE A ', {bold:true}), hl(d.imp.toUpperCase(), {bold:true}),
      t(', la internación bajo Cuarentena Posentrada Absoluta de los materiales vegetales de propagación que más adelante se detallan, a condición de cumplir con la normativa general establecida en '),
      t(d.resolucionRef), t(', todas del Servicio Agrícola y Ganadero y las particularidades que a continuación se indican:')], {indent:true}),
    p('', {after:80}),
    _wxTable(infoRows),
    p([t('El detalle del material vegetal de propagación a internar es el siguiente:')], {after:80}),
    _wxTable([matHeader, ...matRows, matTotal]),
    p('', {after:120}),
  ];

  // ── Armar body.xml ──
  const bodyContent = [
    // Título
    pc([t('BORRADOR — RESOLUCIÓN EXENTA N°: ', {bold:true}), hl('______/______', {bold:true})], {after:80}),
    pc([t('AUTORIZA INTERNACIÓN Y DISPONE CUARENTENA ABSOLUTA A MATERIAL VEGETAL QUE INDICA', {bold:true})], {after:160}),
    pc([t('Santiago, '), hl('______')], {after:200}),

    // Aviso de resolución con vigencia futura (si corresponde) — destacado en
    // rojo justo bajo el título, para que sea lo primero que se vea al abrir
    // el Word, incluso si se revisa el borrador días/semanas después.
    ...(d.avisoVigencia ? [pc([t('⚠ ' + d.avisoVigencia, {bold:true, color:'C00000'})], {after:200})] : []),

    // VISTOS
    pc([t('VISTOS:', {bold:true})], {after:120}),
    p([t('Lo dispuesto en la Ley N° 18.755 Orgánica del Servicio Agrícola y Ganadero, la Ley N° 19.880 que establece bases generales de los procedimientos administrativos que rigen los actos de los órganos de la administración del Estado, la Ley 19.342 de 1994 que regula derecho de obtentores de nuevas variedades vegetales, el Decreto Ley N° 3.557 de 1980 sobre Protección Agrícola, el Decreto N° 510 de 2016 que habilita puertos para la importación de mercancías sujetas a revisión del Servicio Agrícola y Ganadero, todos del Ministerio de Agricultura, las Resoluciones N°s 733 de 1998, 3.080 de 2003, 3.815 de 2003, 3.589 de 2012, 6.383 de 2013, 7.316 de 2013, 373 de 2019, 1.284 de 2021 y sus modificaciones, '), t(d.vistosRes)]),
    p('', {after:120}),

    // CONSIDERANDO
    pc([t('CONSIDERANDO:', {bold:true})], {after:120}),
    ...considerandoItems,
    p('', {after:120}),

    // RESUELVO
    pc([t('RESUELVO:', {bold:true})], {after:120}),
    ...resuelvo1,
    ...items,
    p('', {after:400}),

    // Cierre
    p([t('ANÓTESE, COMUNÍQUESE Y NOTIFÍQUESE')]),
    p('', {after:700}),
    pc([t('______________________________')], {after:40}),
    pc([t('JEFA (S) DEPARTAMENTO RED SAG DE LABORATORIOS', {bold:true})], {after:40}),
    p('', {after:300}),
    pc([t(`Borrador generado automáticamente — Sol. N° ${d.nsol} — ${d.imp}`, {color:'888888'})]),
  ].join('');

  const fontDecl = `<w:font w:name="Times New Roman"><w:panose1 w:val="02020603050405020304"/><w:charset w:val="00"/><w:family w:val="roman"/><w:pitch w:val="variable"/><w:sig w:usb0="E0002EFF" w:usb1="C000785B" w:usb2="00000009" w:usb3="00000000" w:csb0="000001FF" w:csb1="00000000"/></w:font>`;

  const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas"
  xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"
  xmlns:v="urn:schemas-microsoft-com:vml"
  xmlns:wp14="http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing"
  xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
  xmlns:w10="urn:schemas-microsoft-com:office:word"
  xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"
  xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"
  xmlns:wpi="http://schemas.microsoft.com/office/word/2010/wordprocessingInk"
  xmlns:wne="http://schemas.microsoft.com/office/word/2006/wordml"
  xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"
  mc:Ignorable="w14 wp14">
<w:body>
<w:sectPr>
  <w:pgSz w:w="12240" w:h="15840"/>
  <w:pgMar w:top="1417" w:right="1134" w:bottom="1417" w:left="1701" w:header="709" w:footer="709" w:gutter="0"/>
</w:sectPr>
${bodyContent}
</w:body></w:document>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault><w:rPr>
      <w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>
      <w:sz w:val="22"/><w:szCs w:val="22"/>
    </w:rPr></w:rPrDefault>
    <w:pPrDefault><w:pPr>
      <w:jc w:val="both"/>
      <w:spacing w:after="120" w:line="276" w:lineRule="auto"/>
    </w:pPr></w:pPrDefault>
  </w:docDefaults>
</w:styles>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const zip = _zipCreate();
  zip.add('[Content_Types].xml', contentTypesXml);
  zip.add('_rels/.rels', rootRelsXml);
  zip.add('word/document.xml', docXml);
  zip.add('word/styles.xml', stylesXml);
  zip.add('word/_rels/document.xml.rels', relsXml);

  const bytes = zip.toUint8Array();
  const blob = new Blob([bytes], {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Borrador_Res_Sol${d.nsol}_${(d.imp||'').replace(/[^a-zA-Z0-9]/g,'_').substring(0,30)}.docx`;
  document.body.appendChild(a); a.click();
  setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
  setS('Borrador Word descargado correctamente.', 'ok');
}


function generarActaRecepcion() {
  const mat = _matRows();
  if(!_v('f1-imp')){ setS('Complete datos del registro primero.','warn'); return; }
  const rows = mat.map(r=>`<tr><td>${escA(r.esp)}</td><td>${escA(r.vari)}</td><td>${escA(r.cantR||r.cant)}</td><td>${escA(r.obs)}</td></tr>`).join('') ||
    '<tr><td colspan="4" style="text-align:center;color:#888">Sin filas</td></tr>';
  const html = `<div class="doc">
    <div class="hdr-logo">
      <img class="sag-logo" src="${SAG_LOGO}" alt="SAG">
      <div style="flex:1"><div class="hdr-title">ACTA RECEPCIÓN<br>CUARENTENA POSENTRADA<br>ESTACIÓN CUARENTENARIA ABSOLUTA</div></div>
      <div class="hdr-code">Código: F-IIT-IMP-PA-007<br>Versión: 02<br>Fecha Vigencia: 02/01/2017<br>Página: 1 de 1</div>
    </div>
    <table><tr><th colspan="2">FECHA RECEPCIÓN</th><td colspan="3">${_v('f3-fing')||_today()}</td></tr>
      <tr><th>RESOLUCIÓN AUTORIZACIÓN</th><th>NÚMERO</th><td>${escA(_v('f2-nres'))}</td><th>FECHA</th><td>${escA(_v('f2-fres'))}</td></tr>
      <tr><th>CDA</th><th>NÚMERO</th><td>${escA(_v('f1-cda'))}</td><th>FECHA</th><td></td></tr>
      <tr><th>CERT. FITOSANITARIO</th><th>NÚMERO</th><td>${escA(_v('f1-cert-fito'))}</td><th>FECHA</th><td></td></tr>
    </table>
    <div class="section-title">ANTECEDENTES IMPORTADOR</div>
    <table>
      <tr><th>NOMBRE COMPLETO</th><td>${escA(_v('f1-imp'))}</td><th>REPRESENTANTE</th><td>${escA(_v('f1-rep'))}</td></tr>
      <tr><th>RUT</th><td>${escA(_v('f1-rut'))}</td><th>PAÍS ORIGEN</th><td>${escA(_v('f1-pais'))}</td></tr>
    </table>
    <div class="section-title">DETALLE MATERIAL RECEPCIONADO</div>
    <table class="tbl-center">
      <tr><th>ESPECIE</th><th>VARIEDAD</th><th>CANTIDAD</th><th>OBSERVACIONES</th></tr>
      ${rows}
    </table>
    <div class="firma-row" style="grid-template-columns:1fr 1fr;margin-top:90px">
      <div class="firma-box">Nombre y Firma Representante Importador<br><br>&nbsp;</div>
      <div class="firma-box">FIRMA ENCARGADO/A<br>ESTACIÓN CUARENTENARIA<br>AGRÍCOLA<br><br>&nbsp;</div>
    </div>
  </div>`;
  _openDoc(html, 'Acta Recepción CPE — '+_regLabel(), 'Acta Recepción Cuarentena Posentrada');
}

// ── DOC 2: ACTA ESTABLECIMIENTO / INJERTACIÓN (F-IIT-IMP-PA-09) — Etapa III ──
function generarActaInjertacion() {
  const mat = _matRows();
  if(!_v('f1-imp')){ setS('Complete datos del registro primero.','warn'); return; }
  const rows = mat.map(r=>`<tr>
    <td>${escA(r.esp)}</td><td>${escA(r.vari)}</td><td>${escA(r.tipo)}</td>
    <td>${escA(r.pi)}</td><td>${escA(r.nplan)}</td><td>${escA(r.brot||r.nplan)}</td><td>${escA(r.obs)}</td>
  </tr>`).join('') || '<tr><td colspan="7" style="text-align:center;color:#888">Sin filas</td></tr>';
  const total_gen  = mat.reduce((s,r)=>s+(parseInt(r.nplan)||0),0);
  const total_brot = mat.reduce((s,r)=>s+(parseInt(r.brot||r.nplan)||0),0);
  const html = `<div class="doc">
    <div class="hdr-logo">
      <img class="sag-logo" src="${SAG_LOGO}" alt="SAG">
      <div style="flex:1"><div class="hdr-title">ACTA RESULTADO DE INJERTACIÓN O PLANTACIÓN<br>CUARENTENA POSENTRADA — ESTACIÓN CUARENTENARIA 1</div></div>
      <div class="hdr-code">Código: F-IIT-IMP-PA-09<br>Versión: 01<br>Página: 2 de 2</div>
    </div>
    <table>
      <tr><th>NIVEL DE CUARENTENA</th><td>ABSOLUTA</td></tr>
      <tr><th>RESOLUCIÓN N° / FECHA</th><td>${escA(_v('f2-nres'))}/${_v('f2-anio-res')||''} — ${_v('f2-fres')}</td></tr>
      <tr><th>NOMBRE IMPORTADOR</th><td>${escA(_v('f1-imp'))}</td></tr>
      <tr><th>ESTABLECIMIENTO/INJERTACIÓN FECHA</th><td>${escA(_v('f3-finj'))}</td></tr>
      <tr><th>EVALUACIÓN FECHA</th><td>${escA(_v('f3-flev'))}</td></tr>
    </table>
    <div class="section-title">RESULTADO EVALUACIÓN</div>
    <table class="tbl-center">
      <tr><th>ESPECIE</th><th>VARIEDAD</th><th>CALIDAD MATERIAL</th><th>PATRÓN</th><th>PLANTAS GENERADAS</th><th>PLANTAS C/ BROTACIÓN</th><th>OBSERVACIONES</th></tr>
      ${rows}
      <tr><td colspan="3"></td><th>TOTAL</th><td><strong>${total_gen}</strong></td><td><strong>${total_brot}</strong></td><td></td></tr>
    </table>
    <div class="firma-row" style="grid-template-columns:1fr 1fr;margin-top:90px">
      <div class="firma-box">ENCARGADO/SUPERVISOR<br>PROPAGACIÓN ECA<br><br>&nbsp;</div>
      <div class="firma-box">NOMBRE Y TIMBRE<br>PROFESIONAL ECA<br><br>&nbsp;</div>
    </div>
  </div>`;
  _openDoc(html, 'Acta Injertación CPE — '+_regLabel(), 'Acta Resultado de Injertación o Plantación');
}

// ── DOC 3: FICHA CPE (resumen) — Etapas I-III ──
function generarFichaCPE() {
  if(!_v('f1-imp')){ setS('Complete datos del registro primero.','warn'); return; }
  const mat = _matRows();
  const vars = [...new Set(mat.map(r=>r.vari).filter(Boolean))].join(', ') || '—';
  const tipo = mat.find(r=>r.tipo)?.tipo || _v('f1-tipo-mat') || '—';
  // Cantidad de Material por variedad — "Variedad: cantidad" por cada fila con variedad
  const cantPorVariedad = mat.filter(r=>r.vari).map(r=>`${escA(r.vari)}: ${escA(r.cant||r.cantR||'—')}`).join('<br>') || '—';
  // Plantas Injertadas por variedad — usa brot (brotadas/establecidas) como cantidad injertada
  const injertadasPorVariedad = mat.filter(r=>r.vari).map(r=>`${escA(r.vari)}: ${escA(r.brot||r.nplan||'—')}`).join('<br>') || '—';
  const html = `<div class="doc">
    <div class="hdr-logo">
      <img class="sag-logo" src="${SAG_LOGO}" alt="SAG">
      <div style="flex:1"><div class="hdr-title">FICHA CUARENTENA POSENTRADA<br>ESTACIÓN CUARENTENARIA AGRÍCOLA</div></div>
    </div>
    <table>
      <tr><th>NIVEL DE CUARENTENA</th><td>ABSOLUTA</td></tr>
      <tr><th>RESOLUCIÓN AUTORIZA CPE N°</th><td>${escA(_v('f2-nres'))}</td></tr>
      <tr><th>FECHA RESOLUCIÓN</th><td>${escA(_v('f2-fres'))}</td></tr>
      <tr><th>PAÍS DE ORIGEN</th><td>${escA(_v('f1-pais'))}</td></tr>
      <tr><th>IMPORTADOR</th><td>${escA(_v('f1-imp'))}</td></tr>
      <tr><th>CONTRAPARTE TÉCNICA</th><td>${escA(_v('f1-cp2-nombre'))}</td></tr>
      <tr><th>FECHA RECEPCIÓN ECA</th><td>${escA(_v('f3-fing'))}</td></tr>
      <tr><th>FECHA INJERTACIÓN</th><td>${escA(_v('f3-finj'))}</td></tr>
      <tr><th>VARIEDAD(ES)</th><td>${escA(vars)}</td></tr>
      <tr><th>TIPO MATERIAL</th><td>${escA(tipo)}</td></tr>
      <tr><th>CANTIDAD DE MATERIAL</th><td>${cantPorVariedad}</td></tr>
      <tr><th>PLANTAS INJERTADAS</th><td>${injertadasPorVariedad}</td></tr>
      <tr><th>CUBÍCULO ECA</th><td>${escA(_v('f3-cub'))}${_v('f3-cub2')?' / '+_v('f3-cub2'):''}</td></tr>
      <tr><th>OBSERVACIONES</th><td style="height:90px;vertical-align:top;text-align:left">${escA(_v('f1-obs'))||'&nbsp;'}</td></tr>
    </table>
  </div>`;
  _openDoc(html, 'Ficha CPE — '+_regLabel(), 'Ficha Cuarentena Posentrada');
}

// ── DOC 4: RECUENTO DE PLANTAS (F-IIT-IMP-PA-032) — Etapa VI ──
function generarRecuentoPlantas() {
  if(!_v('f2-nres')&&!_v('f1-nsol')){ setS('Complete datos del registro primero.','warn'); return; }
  // Read plantas finales from pf- inputs or _loadedEspData
  const mat = _matRows();
  const pfRows = [];
  document.querySelectorAll('[id^="pf-"]').forEach(inp=>{
    if(inp.id==='pf-total'||inp.id.startsWith('pf-obs')) return;
    const i = parseInt(inp.id.replace('pf-',''));
    if(!isNaN(i) && mat[i]) pfRows[i] = inp.value||'';
  });
  const _pfTotal = (document.getElementById('pf-total')||{}).value||'';
  const rows = mat.map((r,i)=>{
    const _ini = r.nplan||r.cantR||'—';
    const _fin = (pfRows[i]!==undefined && pfRows[i]!=='') ? pfRows[i] : _pfTotal||'—';
    return '<tr>' +
      '<td style="font-style:italic">' + r.esp + '</td>' +
      '<td>' + r.vari + '</td>' +
      '<td style="text-align:center">' + _ini + '</td>' +
      '<td style="text-align:center">' + _fin + '</td>' +
    '</tr>';
  }).join('') || '<tr><td colspan="4" style="text-align:center;color:#888">Sin datos</td></tr>';
  const totalIni = mat.reduce((s,r)=>s+(parseInt(r.nplan||r.cantR)||0),0);
  const totalFin = document.getElementById('pf-total')?.value||
    pfRows.reduce((s,v)=>s+(parseInt(v)||0),0)||'';
  const html = `<div class="doc">
    <div class="hdr-logo">
      <img class="sag-logo" src="${SAG_LOGO}" alt="SAG">
      <div style="flex:1"><div class="hdr-title">UBICACIÓN Y RECUENTO DE PLANTAS EC1</div></div>
      <div class="hdr-code">Código: F-IIT-IMP-PA-032<br>Versión: 02<br>Página: 1 de 1</div>
    </div>
    <table>
      <tr><th>FECHA</th><td>${_today()}</td><th>N° RES./AÑO</th><td>${escA(_v('f2-nres'))}/${_v('f2-anio-res')||''}</td></tr>
      <tr><th>IMPORTADOR</th><td colspan="3">${escA(_v('f1-imp'))}</td></tr>
    </table>
    <div class="section-title">DETALLE DEL MATERIAL</div>
    <table class="tbl-center">
      <tr><th>ESPECIE (Nombre científico)</th><th>VARIEDADES / CLON</th><th>N° PLANTAS INICIALES</th><th>VERIFICACIÓN FINAL SAG</th></tr>
      ${rows}
      <tr><td colspan="1"></td><th>TOTAL</th><td style="text-align:center"><strong>${totalIni||'—'}</strong></td><td style="text-align:center"><strong>${totalFin||'—'}</strong></td></tr>
    </table>
    <div class="firma-row" style="grid-template-columns:1fr 1fr;margin-top:90px">
      <div class="firma-box">Nombre y Firma Representante Importador<br><br>&nbsp;</div>
      <div class="firma-box">FIRMA ENCARGADO<br>ESTACIÓN CUARENTENARIA AGRÍCOLA<br><br>&nbsp;</div>
    </div>
  </div>`;
  _openDoc(html, 'Recuento Plantas — '+_regLabel(), 'Ubicación y Recuento de Plantas EC1');
}

// ── DOC 5: INFORME TÉRMINO CPE (F-IIT-IMP-PA-016) — Etapa VII ──
function generarInformeTermino() {
  if(!_v('f2-nres')){ setS('Complete N° Resolución primero.','warn'); return; }
  // Collect analysis folios
  const allAn = Object.values(anRows).flat();
  const folios = [...new Set(allAn.map(a=>a.folio).filter(Boolean))].join(', ')||'—';
  const html = `<div class="doc">
    <div class="hdr-logo">
      <img class="sag-logo" src="${SAG_LOGO}" alt="SAG">
      <div style="flex:1"><div class="hdr-title">INFORME TÉRMINO CUARENTENA POSENTRADA</div></div>
      <div class="hdr-code">Código: F-IIT-IMP-PA-016<br>Versión: 02<br>Fecha Vigencia: 02.01.2017<br>Página: 1 de 1</div>
    </div>
    <table>
      <tr><th>REGIÓN</th><td>Metropolitana</td><th>OFICINA</th><td>ECA</td></tr>
    </table>
    <div class="section-title">ANTECEDENTES GENERALES</div>
    <table>
      <tr><th>N° RESOLUCIÓN / AÑO</th><td>${escA(_v('f2-nres'))}/${_v('f2-anio-res')||''}</td>
          <th>FECHA INGRESO</th><td>${escA(_v('f3-fing'))}</td></tr>
      <tr><th>FECHA ESTABLECIMIENTO</th><td>${escA(_v('f3-finj'))}</td>
          <th>CÓDIGO REGISTRO VIVERO</th><td>${escA(_v('f1-vivero'))}</td></tr>
      <tr><th>N° CERT. FITOSANITARIO / AÑO</th><td>${escA(_v('f1-cert-fito'))}</td>
          <th>N° CDA / AÑO</th><td>${escA(_v('f1-cda'))}</td></tr>
      <tr><th>NIVEL DE CUARENTENA</th><td>1</td>
          <th>TIPO EC</th><td>A</td></tr>
      <tr><th>IMPORTADOR</th><td>${escA(_v('f1-imp'))}</td>
          <th>PAÍS DE ORIGEN</th><td>${escA(_v('f1-pais'))}</td></tr>
    </table>
    <div class="section-title">TRATAMIENTOS APLICADOS</div>
    <table>
      <tr><th>FECHA APLICACIÓN</th><th>TIPO PRODUCTO</th><th>FECHA TOMA MUESTRA PLAGA OBJETIVO</th><th>OBSERVACIONES</th></tr>
      <tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>
      <tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>
      <tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>
      <tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>
      <tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr>
    </table>
    <div class="section-title">OBSERVACIONES</div>
    <table><tr><td style="min-height:60px">${escA(_v('f6-obs'))||'Sin observaciones.'}</td></tr></table>
    <p style="margin:12px 0;font-size:10pt;line-height:1.5">habiéndose dado cumplimiento a todas las inspecciones y verificaciones analíticas disponibles tendientes a confirmar que el material vegetal se encuentra libre de todas las plagas cuarentenarias establecidas como declaración adicional en la resolución que autoriza cuarentena posentrada y que se encuentra libre además, de otras plagas reglamentarias, se solicita evaluar el término de las restricciones cuarentenarias.</p>
    <div class="firma-row" style="grid-template-columns:1fr;margin-top:90px;display:flex;justify-content:center">
      <div class="firma-box" style="width:50%">FIRMA ENCARGADO/A<br>ESTACIÓN CUARENTENARIA<br>AGRÍCOLA<br><br>&nbsp;</div>
    </div>
    <p style="font-size:9pt;color:#555;margin-top:10px">EL INFORME SOLICITUD TÉRMINO CUARENTENA POS ENTRADA ES VÁLIDO ANEXANDO:<br>
    • FICHA CAPTACIÓN DE MUESTRAS EN CUARENTENA POSENTRADA<br>
    • ÚLTIMO RECUENTO MATERIAL VEGETAL (F-IIT-IMP-PA-032)</p>
  </div>`;
  _openDoc(html, 'Informe Término CPE — '+_regLabel(), 'Informe Término Cuarentena Posentrada');
}

// ── DOC 6: ACTA ENTREGA MATERIAL — Etapa VII ──
function generarActaEntrega() {
  if(!_v('f1-imp')){ setS('Complete datos del registro primero.','warn'); return; }
  // N° Plantas Finales viene de la tabla de Recuento (Etapa VI), inputs pf-{i}
  // Fallback: si la etapa VI no está renderizada, usar _lastLoadedRow['N° Plantas Finales']
  const pfTotalDom = (document.getElementById('pf-total')||{}).value||'';
  const pfTotalSheet = (window._lastLoadedRow && window._lastLoadedRow['N° Plantas Finales']) || '';
  const pfTotal = pfTotalDom || pfTotalSheet;
  // Fuente primaria: misma tabla/orden que renderCierreTabs (Etapa VI), respetando el
  // checkbox "Entregar" (pf-inc-{i}) — las variedades desmarcadas quedan fuera del Acta.
  const espDataAE = window._loadedEspData||[];
  let rows = '';
  if(espDataAE.length && document.getElementById('plantas-body') && document.getElementById('plantas-body').children.length) {
    rows = espDataAE.map((e,i)=>{
      const brot = e.nplanBrot;
      const sinBrote = brot!==undefined && brot!=='' && parseInt(brot)===0;
      if(sinBrote) return null;
      const incEl = document.getElementById('pf-inc-'+i);
      if(incEl && !incEl.checked) return null;
      const pfEl = document.getElementById('pf-'+i);
      const nFinal = (pfEl && pfEl.value!=='') ? pfEl.value : (pfTotal || e.nplanFin || e.nplanBrot || '');
      const obsEl = document.getElementById('pf-obs-'+i);
      const obs = obsEl ? obsEl.value : '';
      return `<tr>
    <td style="font-style:italic">${esc(e.especie)}</td><td>${esc(e.variedad||'—')}</td>
    <td style="text-align:center">${nFinal}</td><td>${esc(obs)}</td>
  </tr>`;
    }).filter(Boolean).join('');
  } else {
    // Fallback: sin tabla de Etapa VI renderizada, usar _matRows() (Etapa III)
    const mat = _matRows();
    rows = mat.filter(r=>r.recibida).map((r,i)=>{
      const pfEl = document.getElementById('pf-'+i);
      const nFinal = (pfEl && pfEl.value!=='') ? pfEl.value : (pfTotal || r.cantR || r.cant);
      return `<tr>
    <td style="font-style:italic">${escA(r.esp)}</td><td>${escA(r.vari)}</td>
    <td style="text-align:center">${nFinal}</td><td>${escA(r.obs)}</td>
  </tr>`;
    }).join('');
  }
  rows = rows || '<tr><td colspan="4" style="text-align:center;color:#888">Sin filas</td></tr>';
  const allAn = Object.values(anRows).flat();
  const folios = [...new Set(allAn.map(a=>a.folio).filter(Boolean))].map(f=>`<li>${escA(f)}</li>`).join('')||'<li>—</li>';
  // Año Res. Término — derivado de Fecha Res. Término (f6-frterm) o del Sheet
  const fRterm = _v('f6-frterm') || (window._lastLoadedRow && window._lastLoadedRow['Fecha Res.4']) || '';
  const anioRterm = fmtD(fRterm||'').substring(0,4) || '';
  const nrest = _v('f6-nrest') || (window._lastLoadedRow && window._lastLoadedRow['Res. Término']) || '';
  const resTerminoLabel = nrest ? (anioRterm ? `${nrest}/${anioRterm}` : nrest) : '—';
  const html = `<div class="doc">
    <div class="hdr-logo">
      <img class="sag-logo" src="${SAG_LOGO}" alt="SAG">
      <div style="flex:1"><div class="hdr-title">ACTA ENTREGA MATERIAL VEGETAL<br>ESTACIÓN CUARENTENARIA AGRÍCOLA</div></div>
    </div>
    <table>
      <tr><th>SANTIAGO,</th><td>${_today()}</td></tr>
    </table>
    <p style="margin:10px 0;font-size:10pt">Por cuanto el material más adelante individualizado ha cumplido satisfactoriamente con la verificación fitosanitaria y el período de cuarentena establecido para Cuarentena Posentrada Absoluta/Filtro, se hace entrega de él, a la persona individualizada más adelante, en representación del Importador.</p>
    <table>
      <tr><th>RESOLUCIÓN AUTORIZA CPE</th><td>${escA(_v('f2-nres'))}/${_v('f2-anio-res')||''}</td></tr>
      <tr><th>RESOLUCIÓN TÉRMINO CPE</th><td>${resTerminoLabel}</td></tr>
      <tr><th>IMPORTADOR</th><td>${escA(_v('f1-imp'))}</td></tr>
      <tr><th>CONTRAPARTE TÉCNICA SAG</th><td>${escA(_v('f1-cp2-nombre'))}</td></tr>
    </table>
    <div class="section-title">DETALLE DEL MATERIAL ENTREGADO</div>
    <table class="tbl-center">
      <tr><th>ESPECIE</th><th>VARIEDAD</th><th>CANTIDAD</th><th>OBSERVACIONES</th></tr>
      ${rows}
    </table>
    <div class="section-title">INFORMES FITOSANITARIOS ENTREGADOS</div>
    <ul style="padding-left:20px;font-size:10pt;margin:6px 0">${folios}</ul>
    <div class="section-title">DECLARACIÓN DE ACEPTACIÓN</div>
    <table>
      <tr><td>Yo</td><td>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</td><td>recibí conforme el material vegetal entregado por el/la</td></tr>
      <tr><td>Sr.(a)</td><td>${_v('f6-firma-resp')||''}</td><td>Encargado/a de la Estación Cuarentenaria Agrícola del SAG.</td></tr>
    </table>
    <div class="firma-row" style="grid-template-columns:1fr 1fr;margin-top:90px">
      <div class="firma-box">Nombre y Firma Representante Importador<br><br>&nbsp;</div>
      <div class="firma-box">FIRMA ENCARGADO/A<br>ESTACIÓN CUARENTENARIA<br>AGRÍCOLA, SAG<br><br>&nbsp;</div>
    </div>
    <p style="font-size:9pt;color:#555;margin-top:10px">POR INTERMEDIO DE ESTA ACTA SE NOTIFICA SIMULTÁNEAMENTE LA RESOLUCIÓN TÉRMINO CUARENTENA POSENTRADA ABSOLUTA.</p>
  </div>`;
  _openDoc(html, 'Acta Entrega Material — '+_regLabel(), 'Acta Entrega Material Vegetal');
}

// ── EXPORTAR CSV desde Búsqueda Rápida ──
function exportarCSVBusqueda() {
  const found = window._lastPanelFound;
  if(!found || !found.length){ setS('No hay expedientes listados para exportar.','warn'); return; }
  const cols = ['Solicitud','Año Solicitud','Res.','Año Resolución','Fecha Res.',
    'Importador','Origen','Especie','Variedades','Estado','Análisis','Patógenos',
    'Status','Año de Ingreso','Fecha de Ingreso','Cubículo','N° Plantas','Entregada'];
  const cellVal = (r,c) => {
    if(c==='Año Solicitud') return fmtD(r['Fecha Solicitud']||'').substring(0,4);
    if(c==='Año Resolución') return fmtD(r['Fecha Res.']||'').substring(0,4);
    if(c==='Especie') return (typeof _especiesConsolidadas==='function' ? _especiesConsolidadas(r) : '') || r[c];
    if(c==='Cubículo') return (typeof _cubiculosDeRegistro==='function' ? _cubiculosDeRegistro(r).join(', ') : '') || r[c];
    return r[c];
  };
  _xlsxDescargar(cols, found.map(r=>cols.map(c=>cellVal(r,c))), 'Expedientes', 'ECA expedientes '+hoyLocalISO());
  setS(`${found.length} expedientes exportados a Excel.`,'ok');
}

// ══════════════════════════════════════════════════════════════════

// ── MODO COMPACTO ──
function toggleCompact() {
  const on = document.body.classList.toggle('compact');
  const btn = document.getElementById('compact-btn');
  if(btn) btn.textContent = on ? 'Vista normal' : 'Vista compacta';
  localStorage.setItem('sag_compact', on ? '1' : '');
}
(function(){
  if(localStorage.getItem('sag_compact')==='1'){
    document.body.classList.add('compact');
    const btn=document.getElementById('compact-btn');
    if(btn) btn.textContent='⊞ Normal';
  }
})();

// ── FLASH en campos AUTO/CALC ──

// ── ANALYSIS FIELD DIRTY TRACKING ──
// Mark anRows as modified whenever user edits any analysis or cobro field
document.addEventListener('input', function(e) {
  const id = e.target?.id || '';
  // Analysis table: ae-folio-*, ae-cd-*, ae-ch-*, ae-nm-*, ae-res-*, ae-est-*
  // Cobro table: cobro-sps-*, cobro-core-*
  if(/^ae-(folio|cd|ch|nm|res|est|ccaa|tdm|obs)-[A-Z]-\d+$/.test(id) ||
     /^cobro-(sps|core)-[A-Z]-\d+$/.test(id)) {
    _anRowsModified = true;
    markDirty();
  }
});

// ── KEYBOARD SHORTCUTS ──
const _STAGE_ORDER=[1,2,3,4,5,6,7];
document.addEventListener('keydown',function(e){
  if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();guardarTodo();return;}
  if(e.altKey&&e.key==='ArrowRight'){
    e.preventDefault();
    const idx=_STAGE_ORDER.indexOf(currentStage);
    if(idx>=0&&idx<_STAGE_ORDER.length-1)goStage(_STAGE_ORDER[idx+1]);
    return;
  }
  if(e.altKey&&e.key==='ArrowLeft'){
    e.preventDefault();
    const idx=_STAGE_ORDER.indexOf(currentStage);
    if(idx>0)goStage(_STAGE_ORDER[idx-1]);
    return;
  }
});
