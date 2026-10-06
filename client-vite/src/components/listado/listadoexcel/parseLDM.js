const MATERIAL_PMT      = new Set(['F', 'M', 'L']);
const MATERIAL_PERNERIA = new Set(['Pernos', 'Tuercas', 'Golillas']);
const AREAS_VALIDAS     = ['PMT', 'M&H', 'EST', 'INT', 'ISO', 'MONTAJE'];


function normalizar(val) {
  if (val === null || val === undefined) return null;
  return String(val).replace(/\n/g, ' ').replace(/\\n/g, ' ').trim() || null;
}


function extraerSufijo(marcaCompleta) {
  const clean = (marcaCompleta || '').trim();
  const lastDash = clean.lastIndexOf('-');
  if (lastDash === -1) return clean; 
  return clean.substring(lastDash + 1);
}


export function extraerCodigosDeArchivo(filename) {
  const nombre     = filename.replace(/(\.xlsx?)+$/i, '');
  const sinPrefijo = nombre.replace(/^LDM[\s_\-]*/i, '');
  const partes     = sinPrefijo.split('-');
  return {
    codigo_ot:     partes[0]?.trim() || '',
    codigo_equipo: partes[1]?.trim() || '',
  };
}

function parentNum(numStr, elementMap) {
  const parts = numStr.split('.');
  if (parts.length <= 1) return null;
  for (let len = parts.length - 1; len >= 1; len--) {
    const candidate = parts.slice(0, len).join('.');
    if (elementMap[candidate]) return candidate;
  }
  return null;
}


function calcularCantidadTotal(elementMap, numStr, cantidadPropia) {
  let total = cantidadPropia || 0;
  const parts = numStr.split('.');
  for (let len = parts.length - 1; len >= 1; len--) {
    const pNum  = parts.slice(0, len).join('.');
    const padre = elementMap[pNum];
    if (padre) total *= (padre.cantidad || 1);
  }
  return total;
}


function esEnsamblaje(sufijo) {
  if (!sufijo) return false;
  return /^[AaEe]\d+$/.test(sufijo);
}

function encontrarConjunto(num, elementMap) {
  if (!num.includes('.')) {
    const el = elementMap[num];
    if (!el) return '';
    const sufijo = extraerSufijo(el.marcaCompleta);
    return esEnsamblaje(sufijo) ? sufijo : '';
  }

  const parts = num.split('.');
  for (let len = parts.length - 1; len >= 1; len--) {
    const ancestorNum = parts.slice(0, len).join('.');
    const ancestor    = elementMap[ancestorNum];
    if (ancestor) {
      const sufijo = extraerSufijo(ancestor.marcaCompleta);
      if (esEnsamblaje(sufijo)) return sufijo;
    }
  }

  return '';
}


function extraerTipoPerno(descripcion) {
  if (!descripcion) return { desc: '', tipo: '' };
  const match = descripcion.match(/^(.*?)\s+(M\d+\S*)$/i);
  if (match) return { desc: match[1].trim(), tipo: match[2] };
  return { desc: descripcion, tipo: '' };
}

function mapearArea(procesos, marcaSufijo) {
  const p = (procesos || '').trim().toLowerCase();
  if (p === 'mecanizado')                                          return 'M&H';
  if (p === 'plegado')                                             return 'EST';
  if (p === 'corte' || p === 'perforación' || p === 'perforacion') return 'PMT';
  if (p === 'est')                                                 return 'EST';
  if (p === 'int')                                                 return 'INT';
  if (p === 'iso')                                                 return 'ISO';
  if (p === 'montaje')                                             return 'MONTAJE';
  const s = (marcaSufijo || '')[0]?.toUpperCase();
  if (s === 'E') return 'EST';
  if (s === 'A') return 'INT';
  return null;
}


export function buildTree(elementos) {
  const nodes = {};
  elementos.forEach(el => {
    const sufijo = extraerSufijo(el.marcaCompleta);
    const label  = sufijo
      ? `${sufijo}${el.descripcion ? ' - ' + el.descripcion : ''}`
      : (el.descripcion || el.num);
    nodes[el.num] = {
      num:      el.num,
      label,
      sufijo,
      mat:      el.mat || null,
      children: [],
    };
  });

  const roots = [];
  elementos.forEach(el => {
    const pNum = parentNum(el.num, nodes);
    if (pNum && nodes[pNum]) {
      nodes[pNum].children.push(nodes[el.num]);
    } else {
      roots.push(nodes[el.num]);
    }
  });

  return { label: 'A0', sufijo: 'A0', mat: null, children: roots };
}



export function parseLDM(rows, filename) {
  const { codigo_ot, codigo_equipo } = extraerCodigosDeArchivo(filename);

  const elementos = rows
    .slice(1)
    .filter(r => r && r.some(c => c !== null && c !== undefined && c !== ''))
    .map(r => ({
      num:           String(r[0] ?? '').trim(),
      marcaCompleta: normalizar(r[1]) ?? '',
      descripcion:   normalizar(r[2]) ?? '',
      planoNum:      (r[3] !== null && r[3] !== undefined && r[3] !== '') ? String(r[3]).trim() : null,
      mat:           normalizar(r[4]) ?? '',
      procesos:      normalizar(r[5]) ?? '',
      longitud:      (r[6] !== null && r[6] !== undefined && r[6] !== '') ? String(r[6]).trim() : null,
      cantidad:      Number(r[7]) || 0,
      peso:          (r[8] !== null && r[8] !== undefined) ? Number(r[8]) : null,
      comentarios:   normalizar(r[9]),
      material:      normalizar(r[10]),
    }))
    .filter(el => el.num)                             
    .filter(el => el.marcaCompleta || el.mat);        

	const elementMap = {};
  elementos.forEach(el => { elementMap[el.num] = el; });

  const pmt         = [];
  const componentes = [];
  const pernos      = [];
  const planos      = [];

  elementos.forEach((el) => {
    const { num, marcaCompleta, descripcion, planoNum, mat, procesos,
            longitud, cantidad, peso, comentarios, material } = el;

    const sufijo  = extraerSufijo(marcaCompleta);

    const esPadre = !mat || esEnsamblaje(sufijo);

    const conjunto = encontrarConjunto(num, elementMap);

    const cantTotal = calcularCantidadTotal(elementMap, num, cantidad);

    if (esPadre) {
      if (planoNum) {
        const area = mapearArea(procesos, sufijo);
        if (area && AREAS_VALIDAS.includes(area)) {
          planos.push({
            plano:       planoNum,
            area,
            componente:  marcaCompleta.trim(),
            conjunto:    sufijo,
            descripcion: '',
          });
        }
      }
      return;
    }

    if (MATERIAL_PMT.has(mat)) {
      const pesoTotal = peso !== null
        ? parseFloat((peso * cantTotal).toFixed(3))
        : null;

      pmt.push({
        marca:           sufijo,
        conjunto:        conjunto || 'A0',   
        plano:           planoNum ?? '',
        material:        mat,
        proceso:         procesos,
        caracteristicas: descripcion,
        largo:           longitud ?? '',
        requerido:       cantTotal,
        comentario:      comentarios,
        peso:            pesoTotal,
      });

      if (planoNum) {
        const area = mapearArea(procesos, sufijo);
        if (area && AREAS_VALIDAS.includes(area)) {
          planos.push({
            plano:       planoNum,
            area,
            componente:  marcaCompleta.trim(),
            conjunto,
            descripcion: '',
          });
        }
      }
      return;
    }

    if (MATERIAL_PERNERIA.has(mat)) {
      const { desc, tipo } = extraerTipoPerno(descripcion);
      pernos.push({
        descripcion: desc,
        tipo,
        longitud: longitud ?? '',
        cantidad: cantTotal,
        calidad:  material ?? '',
        conjunto: conjunto || 'A0',
      });
      return;
    }

    if (mat && !esEnsamblaje(sufijo)) {
      componentes.push({
        pieza:     sufijo,        
        categoria: mat,
        uso:       '',
        cantidad:  cantTotal,
        unidad:    'c/u',
        material:  descripcion,   
        marca:     '',
        conjunto,
      });
    }
  });

  return {
    codigo_ot,
    codigo_equipo,
    pmt,
    componentes,
    pernos,
    planos,
    arbol: buildTree(elementos),
  };
}