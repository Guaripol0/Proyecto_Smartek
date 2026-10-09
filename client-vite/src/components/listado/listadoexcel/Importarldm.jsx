import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { parseLDM } from './parseLDM';
import { api } from '../../../context/api';
import Swal from 'sweetalert2';

const MAT_COLOR = {
  F: { bg: '#0d6efd', text: '#fff' },
  M: { bg: '#198754', text: '#fff' },
  L: { bg: '#ffc107', text: '#000' },
};
const PERNERIA = new Set(['Pernos', 'Tuercas', 'Golillas']);

const DEPTH_COLORS = [
  '#0d6efd', 
  '#495057', 
  '#0d6efd', 
  '#0e8a6a', 
  '#7c3aed', 
  '#c2410c', 
  '#0891b2', 
];
function getDepthColor(depth) {
  return DEPTH_COLORS[depth % DEPTH_COLORS.length];
}

const TH = ({ children, style }) => (
  <th style={{ fontSize: '0.7rem', padding: '3px 5px', whiteSpace: 'nowrap', ...style }}>{children}</th>
);
const TD = ({ children }) => (
  <td style={{ fontSize: '0.75rem', padding: '2px 5px' }}>{children ?? '—'}</td>
);
const MatBadge = ({ mat }) => {
  if (!mat) return null;
  const c = MAT_COLOR[mat] || { bg: '#6c757d', text: '#fff' };
  return (
    <span style={{ backgroundColor: c.bg, color: c.text, borderRadius: 3, padding: '1px 5px', fontSize: '0.68rem', fontWeight: 600 }}>
      {mat}
    </span>
  );
};

function TablaPrevPMT({ rows }) {
  return (
    <table className="table table-bordered table-sm mb-0">
      <thead className="table-light sticky-top">
        <tr><TH>Marca</TH><TH>Conj.</TH><TH>Plano</TH><TH>Mat.</TH><TH>Proceso</TH><TH>Características</TH><TH>Largo</TH><TH>Req.</TH><TH>Peso</TH><TH>Comentario</TH></tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            <TD>{r.marca}</TD><TD>{r.conjunto}</TD><TD>{r.plano}</TD>
            <TD><MatBadge mat={r.material} /></TD>
            <TD>{r.proceso}</TD><TD>{r.caracteristicas}</TD><TD>{r.largo}</TD>
            <TD>{r.requerido}</TD><TD>{r.peso}</TD><TD>{r.comentario}</TD>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
function TablaPrevComponentes({ rows }) {
  return (
    <table className="table table-bordered table-sm mb-0">
      <thead className="table-light sticky-top"><tr><TH>Pieza</TH><TH>Categoría</TH><TH>Cantidad</TH><TH>Material</TH><TH>Conjunto</TH></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><TD>{r.pieza}</TD><TD>{r.categoria}</TD><TD>{r.cantidad}</TD><TD>{r.material}</TD><TD>{r.conjunto}</TD></tr>)}</tbody>
    </table>
  );
}
function TablaPrevPernos({ rows }) {
  return (
    <table className="table table-bordered table-sm mb-0">
      <thead className="table-light sticky-top"><tr><TH>Descripción</TH><TH>Tipo</TH><TH>Longitud</TH><TH>Cantidad</TH><TH>Calidad</TH><TH>Conjunto</TH></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><TD>{r.descripcion}</TD><TD>{r.tipo}</TD><TD>{r.longitud}</TD><TD>{r.cantidad}</TD><TD>{r.calidad}</TD><TD>{r.conjunto}</TD></tr>)}</tbody>
    </table>
  );
}
function TablaPrevPlanos({ rows }) {
  return (
    <table className="table table-bordered table-sm mb-0">
      <thead className="table-light sticky-top"><tr><TH>Plano</TH><TH>Área</TH><TH>Componente</TH><TH>Conjunto</TH></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><TD>{r.plano}</TD><TD>{r.area}</TD><TD>{r.componente}</TD><TD>{r.conjunto}</TD></tr>)}</tbody>
    </table>
  );
}

export function TreeNode({ node, depth }) {
  const [open, setOpen] = useState(true);
  const hasChildren = node.children && node.children.length > 0;
  const matColor = MAT_COLOR[node.mat];
  const esPerneria = PERNERIA.has(node.mat);

  const displayLabel = node.label
    || (node.sufijo
      ? `${node.sufijo}${node.descripcion ? ' - ' + node.descripcion : ''}`
      : (node.descripcion || node.marcaCompleta || ''));

  const leafDotColor = node.mat
    ? (matColor?.bg || (esPerneria ? '#dc3545' : '#6c757d'))
    : '#adb5bd';

  const depthColor = getDepthColor(depth);
  const accentColor = hasChildren ? depthColor : leafDotColor;
  const childLineColor = hasChildren ? depthColor : '#e9ecef';
  const bgAlpha = depth <= 1 ? '0a' : '08';
  const bgColor = hasChildren ? `${depthColor}${bgAlpha}` : 'transparent';

  if (depth === 0) {
    return (
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          <span style={{ color: depthColor, fontSize: '0.9rem' }}>◉</span>
          <span style={{ fontSize: '0.9rem', fontWeight: 700, color: depthColor }}>{displayLabel}</span>
        </div>
        <div style={{ marginLeft: 12, borderLeft: `2px solid ${depthColor}`, paddingLeft: 8 }}>
          {node.children.map((child, i) => <TreeNode key={i} node={child} depth={1} />)}
        </div>
      </div>
    );
  }

  if (depth === 1) {
    return (
      <div style={{ marginTop: 10 }}>
        <div style={{ borderTop: '1px solid #dee2e6', marginBottom: 6 }} />

        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '4px 8px',
          borderLeft: `3px solid ${accentColor}`,
          backgroundColor: bgColor,
          borderRadius: '0 4px 4px 0',
          userSelect: 'none',
        }}>
          {hasChildren ? (
            <button onClick={() => setOpen(o => !o)} title={open ? 'Colapsar' : 'Expandir'}
              style={{
                flexShrink: 0, width: 18, height: 18,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: `1.5px solid ${accentColor}`, borderRadius: 3,
                backgroundColor: open ? accentColor : '#fff',
                color: open ? '#fff' : accentColor,
                fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', padding: 0,
              }}>{open ? '−' : '+'}</button>
          ) : (
            <span style={{ color: leafDotColor, fontSize: '0.8rem', flexShrink: 0, width: 18, textAlign: 'center' }}>⬤</span>
          )}

          <span onClick={() => hasChildren && setOpen(o => !o)}
            style={{ fontSize: '0.85rem', fontWeight: 600, color: '#212529', cursor: hasChildren ? 'pointer' : 'default' }}>
            {displayLabel}
          </span>

          {node.mat && (
            matColor ? <MatBadge mat={node.mat} /> :
            esPerneria
              ? <span style={{ backgroundColor: '#dc3545', color: '#fff', borderRadius: 3, padding: '1px 5px', fontSize: '0.65rem' }}>{node.mat}</span>
              : <span style={{ backgroundColor: '#6c757d', color: '#fff', borderRadius: 3, padding: '1px 5px', fontSize: '0.65rem' }}>{node.mat}</span>
          )}

          {hasChildren && !open && (
            <span style={{ backgroundColor: '#e9ecef', color: '#6c757d', borderRadius: 10, padding: '0 6px', fontSize: '0.68rem' }}>
              {node.children.length} {node.children.length === 1 ? 'hijo' : 'hijos'}
            </span>
          )}
        </div>

        {open && hasChildren && (
          <div style={{ marginLeft: 20, borderLeft: `2px solid ${childLineColor}40`, paddingLeft: 6, marginTop: 2 }}>
            {node.children.map((child, i) => <TreeNode key={i} node={child} depth={2} />)}
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ marginTop: hasChildren ? 4 : 1 }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 6,
        padding: hasChildren ? '3px 6px' : '2px 4px',
        borderLeft: hasChildren ? `2px solid ${accentColor}` : 'none',
        backgroundColor: bgColor,
        borderRadius: hasChildren ? '0 3px 3px 0' : 0,
        userSelect: 'none',
      }}>
        {hasChildren ? (
          <button onClick={() => setOpen(o => !o)} title={open ? 'Colapsar' : 'Expandir'}
            style={{
              flexShrink: 0, width: 16, height: 16,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: `1.5px solid ${depthColor}`, borderRadius: 3,
              backgroundColor: open ? depthColor : '#fff',
              color: open ? '#fff' : depthColor,
              fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', padding: 0,
            }}>{open ? '−' : '+'}</button>
        ) : (
          <span style={{ color: leafDotColor, fontSize: '0.55rem', flexShrink: 0, width: 16, textAlign: 'center' }}>⬤</span>
        )}

        <span onClick={() => hasChildren && setOpen(o => !o)}
          style={{
            fontSize: '0.78rem',
            fontWeight: hasChildren ? 600 : 400,
            color: hasChildren ? depthColor : '#495057',
            cursor: hasChildren ? 'pointer' : 'default',
          }}>
          {displayLabel}
        </span>

        {node.mat && (
          matColor ? <MatBadge mat={node.mat} /> :
          esPerneria
            ? <span style={{ backgroundColor: '#dc3545', color: '#fff', borderRadius: 3, padding: '1px 5px', fontSize: '0.65rem' }}>{node.mat}</span>
            : <span style={{ backgroundColor: '#6c757d', color: '#fff', borderRadius: 3, padding: '1px 5px', fontSize: '0.65rem' }}>{node.mat}</span>
        )}

        {hasChildren && !open && (
          <span style={{ backgroundColor: '#e9ecef', color: '#6c757d', borderRadius: 10, padding: '0 6px', fontSize: '0.68rem' }}>
            {node.children.length} {node.children.length === 1 ? 'hijo' : 'hijos'}
          </span>
        )}
      </div>

      {open && hasChildren && (
        <div style={{ marginLeft: 18, borderLeft: `2px solid ${childLineColor}40`, paddingLeft: 6 }}>
          {node.children.map((child, i) => <TreeNode key={i} node={child} depth={depth + 1} />)}
        </div>
      )}
    </div>
  );
}

function TablaArbol({ arbol, nombreEquipo }) {
  const root = { ...arbol, label: `A0${nombreEquipo ? ' - ' + nombreEquipo : ''}` };
  return (
    <div style={{ padding: '12px 16px', fontFamily: 'monospace' }}>
      <TreeNode node={root} depth={0} />
    </div>
  );
}

const TABS = [
	{ key: 'arbol',       label: '🌳 Árbol'     },
	{ key: 'pmt',         label: 'PMT'         },
  { key: 'componentes', label: 'Componentes'  },
  { key: 'pernos',      label: 'Pernos'       },
  { key: 'planos',      label: 'Planos'       },
];

const ESTADO = { IDLE: 'idle', VALIDANDO: 'validando', OK: 'ok', ERROR: 'error' };

const ImportarLDM = ({ onImportSuccess }) => {
  const [preview,    setPreview]    = useState(null);
  const [equipoInfo, setEquipoInfo] = useState(null);   
  const [validacion, setValidacion] = useState(ESTADO.IDLE);
  const [errorMsg,   setErrorMsg]   = useState('');
  const [tabActiva,  setTabActiva]  = useState('arbol');
  const [importando, setImportando] = useState(false);
  const [visible,    setVisible]    = useState(false);
  const inputRef = useRef();

  const handleFile = async (file) => {
    if (!file || !/\.xlsx?$/i.test(file.name)) {
      Swal.fire({ icon: 'warning', title: 'Formato incorrecto', text: 'Solo se aceptan archivos .xlsx' });
      return;
    }

    let resultado;
    try {
      const buffer = await file.arrayBuffer();
      const wb   = XLSX.read(new Uint8Array(buffer), { type: 'array' });
      const ws   = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null });
      resultado  = parseLDM(rows, file.name);
        console.group('%c===== LDM Parseado: ' + file.name + ' =====', 'color:#0d6efd;font-weight:bold');
        console.log('OT:', resultado.codigo_ot, '| Equipo:', resultado.codigo_equipo);
        console.log(`PMT (${resultado.pmt.length}):`, resultado.pmt);
        console.log(`Componentes (${resultado.componentes.length}):`, resultado.componentes);
        console.log(`Pernos (${resultado.pernos.length}):`, resultado.pernos);
        console.log(`Planos (${resultado.planos.length}):`, resultado.planos);
        console.groupEnd();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error al leer el archivo', text: err.message });
      return;
    }

    if (!resultado.codigo_ot || !resultado.codigo_equipo) {
      Swal.fire({ icon: 'warning', title: 'Nombre de archivo inválido', text: 'Formato esperado: LDM_{OT}-{EQUIPO}-*.xlsx' });
      return;
    }

    setValidacion(ESTADO.VALIDANDO);
    setErrorMsg('');
    setVisible(true);

    try {
      const res = await api.get('/listado/import/validar-equipo', {
        params: { ot: resultado.codigo_ot, equipo: resultado.codigo_equipo }
      });
      const info = res.data; 
      setEquipoInfo(info);
      setPreview(resultado);
      setTabActiva('arbol');
      setValidacion(ESTADO.OK);
    } catch (err) {
      const msg = err.response?.data || 'Error de conexión al validar';
      setErrorMsg(msg);
      setValidacion(ESTADO.ERROR);
    }
  };

  const handleDrop = (e) => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); };
  const handleInputChange = (e) => handleFile(e.target.files[0]);

  const confirmarImportacion = async () => {
    if (!preview || !equipoInfo) return;
    setImportando(true);
    try {
      const { arbol, codigo_ot: _ot, codigo_equipo: _eq, ...datos } = preview;
      const payload = { ...datos, arbol, id_equipo: equipoInfo.id_equipo };
      const previewRes = await api.post('/listado/import/ldm/preview', payload);
      const { totalNuevos, totalExcel, nuevos } = previewRes.data;

      if (totalNuevos === 0 && totalExcel > 0) {
        setImportando(false);
        const r = await Swal.fire({
          icon: 'info',
          title: 'Sin registros nuevos',
          html: `Todos los <b>${totalExcel}</b> registros del archivo ya existen en el listado.<br><br>Es posible que esté subiendo el mismo archivo sin modificaciones.`,
          showCancelButton: true,
          confirmButtonText: 'Importar de todas formas',
          cancelButtonText: 'Cancelar',
        });
        if (!r.isConfirmed) return;
        setImportando(true);
      } else if (totalNuevos < totalExcel) {
        setImportando(false);
        const omitidos = totalExcel - totalNuevos;
        const n = nuevos || {};
        let detalle = '';
        if (n.pmt > 0) detalle += `${n.pmt} PMT, `;
        if (n.componentes > 0) detalle += `${n.componentes} componentes, `;
        if (n.pernos > 0) detalle += `${n.pernos} pernos, `;
        if (n.planos > 0) detalle += `${n.planos} planos, `;
        detalle = detalle.replace(/, $/, '');

        const r = await Swal.fire({
          icon: 'question',
          title: 'Registros parcialmente nuevos',
          html: `De <b>${totalExcel}</b> registros en el archivo, solo <b>${totalNuevos}</b> son nuevos (${detalle}).<br><b>${omitidos}</b> serán omitidos por ya existir.<br><br>¿Desea continuar?`,
          showCancelButton: true,
          confirmButtonText: 'Sí, importar nuevos',
          cancelButtonText: 'Cancelar',
        });
        if (!r.isConfirmed) return;
        setImportando(true);
      }

      const res = await api.post('/listado/import/ldm', payload);
      const { insertados, totalOmitidos } = res.data;
      const ins = insertados || {};
      let html = `${ins.pmt || 0} PMT, ${ins.componentes || 0} componentes, ${ins.pernos || 0} pernos, ${ins.planos || 0} planos importados.`;
      if (totalOmitidos > 0) {
        html += `<br><br><small class="text-muted">${totalOmitidos} registro(s) omitido(s) por ya existir en el listado.</small>`;
      }
      Swal.fire({ icon: 'success', title: 'Importación exitosa', html });
      cerrarModal();
      if (onImportSuccess) onImportSuccess();
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error al importar', text: err.response?.data || 'Error de conexión' });
    } finally {
      setImportando(false);
    }
  };

  const cerrarModal = () => {
    if (importando) return;
    setPreview(null); setEquipoInfo(null);
    setValidacion(ESTADO.IDLE); setErrorMsg('');
    setVisible(false);
    if (inputRef.current) inputRef.current.value = '';
  };

  const totalRegistros = preview
    ? preview.pmt.length + preview.componentes.length + preview.pernos.length + preview.planos.length
    : 0;

  const renderTabContent = () => {
    if (!preview) return null;
    switch (tabActiva) {
			case 'arbol':       return <TablaArbol arbol={preview.arbol} nombreEquipo={equipoInfo?.nombre_equipo} />;
      case 'pmt':         return <TablaPrevPMT         rows={preview.pmt}         />;
      case 'componentes': return <TablaPrevComponentes rows={preview.componentes} />;
      case 'pernos':      return <TablaPrevPernos      rows={preview.pernos}      />;
      case 'planos':      return <TablaPrevPlanos      rows={preview.planos}      />;
      default:            return null;
    }
  };

  return (
    <>
      <button className="btn btn-outline-secondary btn-sm" onClick={() => setVisible(true)}>
        <i className="bi bi-file-earmark-excel me-1"></i>Importar LDM desde Excel
      </button>
      <input ref={inputRef} type="file" accept=".xlsx,.xls" style={{ display: 'none' }} onChange={handleInputChange} />

      {visible && (
        <div
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.55)', zIndex: 1050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
          onClick={(e) => { if (e.target === e.currentTarget) cerrarModal(); }}
        >
          <div style={{ backgroundColor: '#fff', borderRadius: 8, width: '95vw', maxWidth: 1100, maxHeight: '92vh', display: 'flex', flexDirection: 'column', boxShadow: '0 8px 32px rgba(0,0,0,0.3)', overflow: 'hidden' }}>

            <div style={{ padding: '12px 20px', borderBottom: '1px solid #dee2e6', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
              <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>
                <i className="bi bi-file-earmark-excel me-2 text-success"></i>
                Importar LDM desde Excel
              </span>
              <button className="btn-close" onClick={cerrarModal} disabled={importando} />
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>

              {validacion !== ESTADO.OK && (
                <div
                  onDrop={handleDrop} onDragOver={(e) => e.preventDefault()}
                  onClick={() => inputRef.current?.click()}
                  style={{ border: '2px dashed #adb5bd', borderRadius: 8, padding: '48px 32px', textAlign: 'center', cursor: 'pointer', background: '#f8f9fa', transition: 'border-color 0.2s', marginBottom: 16 }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = '#0d6efd'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = '#adb5bd'}
                >
                  <i className="bi bi-cloud-upload" style={{ fontSize: '2.5rem', color: '#adb5bd' }}></i>
                  <p className="mb-1 mt-3 text-muted" style={{ fontSize: '0.9rem' }}>Arrastra el archivo Excel aquí, o haz clic para seleccionar</p>
                  <p className="text-muted mb-0" style={{ fontSize: '0.78rem' }}>Formato esperado: <code>LDM_OT-EQUIPO-*.xlsx</code></p>
                </div>
              )}

              {validacion === ESTADO.VALIDANDO && (
                <div className="d-flex align-items-center gap-2 text-muted py-2">
                  <span className="spinner-border spinner-border-sm" />
                  Verificando OT y equipo en el sistema...
                </div>
              )}

              {validacion === ESTADO.ERROR && (
                <div className="alert alert-danger d-flex align-items-start gap-2 mt-2" role="alert">
                  <i className="bi bi-exclamation-triangle-fill mt-1"></i>
                  <div>
                    <strong>No se puede importar</strong>
                    <div style={{ fontSize: '0.85rem' }}>{errorMsg}</div>
                    <button className="btn btn-outline-danger btn-sm mt-2" onClick={() => { setValidacion(ESTADO.IDLE); setErrorMsg(''); }}>
                      Intentar con otro archivo
                    </button>
                  </div>
                </div>
              )}

              {validacion === ESTADO.OK && preview && (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', padding: '8px 14px', backgroundColor: '#f0fff4', border: '1px solid #c3e6cb', borderRadius: 6, marginBottom: 14 }}>
                    <i className="bi bi-check-circle-fill text-success"></i>
                    <span style={{ fontSize: '0.85rem' }}>
                      <strong>OT:</strong> {equipoInfo.nro_ot}
                    </span>
                    <span style={{ fontSize: '0.85rem' }}>
                      <strong>Equipo:</strong> {equipoInfo.nro_equipo} — {equipoInfo.nombre_equipo}
                    </span>
                    <span style={{ marginLeft: 'auto', fontSize: '0.85rem' }}>
                      <strong>Total a importar:</strong>{' '}
                      <span className="badge bg-secondary">{totalRegistros} registros</span>
                    </span>
                  </div>

                  <ul className="nav nav-tabs mb-0" style={{ fontSize: '0.82rem' }}>
                    {TABS.map(({ key, label }) => {
                      const count = key !== 'arbol' ? (preview[key]?.length ?? 0) : null;
                      return (
                        <li key={key} className="nav-item">
                          <button className={`nav-link py-1 px-3 ${tabActiva === key ? 'active' : ''}`} onClick={() => setTabActiva(key)}>
                            {label}
                            {count !== null && (
                              <span className={`ms-1 badge ${count > 0 ? 'bg-primary' : 'bg-secondary'}`}>{count}</span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  <div style={{ border: '1px solid #dee2e6', borderTop: 'none', borderRadius: '0 0 6px 6px', minHeight: 200, maxHeight: '52vh', overflowY: 'auto', overflowX: tabActiva === 'arbol' ? 'hidden' : 'auto' }}>
                    {tabActiva !== 'arbol' && preview[tabActiva]?.length === 0 ? (
                      <div className="text-center text-muted py-5" style={{ fontSize: '0.85rem' }}>No hay registros de este tipo en el archivo</div>
                    ) : renderTabContent()}
                  </div>

                  <p className="text-muted mt-2 mb-0" style={{ fontSize: '0.72rem' }}>
                    <i className="bi bi-info-circle me-1"></i>
                    Los campos <em>Uso</em> y <em>Descripción</em> (planos) quedan vacíos para ingreso manual. Verifique los datos antes de confirmar.
                  </p>
                </>
              )}
            </div>

            <div style={{ padding: '10px 20px', borderTop: '1px solid #dee2e6', display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0, backgroundColor: '#f8f9fa' }}>
              {validacion === ESTADO.OK && preview ? (
                <>
                  <button className="btn btn-success btn-sm" onClick={confirmarImportacion} disabled={importando || totalRegistros === 0}>
                    {importando ? <><span className="spinner-border spinner-border-sm me-1" />Importando...</> : <><i className="bi bi-check-lg me-1"></i>Confirmar importación</>}
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={cerrarModal} disabled={importando}>Cancelar</button>
                  <button className="btn btn-outline-secondary btn-sm ms-auto" onClick={() => { setPreview(null); setEquipoInfo(null); setValidacion(ESTADO.IDLE); if (inputRef.current) inputRef.current.value = ''; }} disabled={importando}>
                    <i className="bi bi-arrow-left me-1"></i>Cambiar archivo
                  </button>
                </>
              ) : (
                <button className="btn btn-secondary btn-sm" onClick={cerrarModal} disabled={importando}>Cerrar</button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ImportarLDM;