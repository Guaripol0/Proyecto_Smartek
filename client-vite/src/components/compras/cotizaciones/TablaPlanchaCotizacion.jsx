import React, { useState } from "react";
import { getEstadoStyle } from "./TablaCotizaciones";
import ModalInfoCompra from "./ModalInfoCompra";

const blockNumSigns = (e) => {
  if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
};

const posIntOrEmpty = (v) => {
  if (v === '' || v == null) return '';
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return '';
  return n <= 0 ? 1 : n;
};

const blockPasteNonDigits = (e) => {
  const txt = (e.clipboardData || window.clipboardData).getData('text');
  if (!/^\d+$/.test(txt)) e.preventDefault();
};

const ESTADOS_CON_OC = ["comprado", "compra incompleta", "recibido parcial", "recibido completo"];

const TablaPlanchasCotizacion = ({
  planchasGrupos,
  setPlanchasGrupos,
  estadoPlanchasByEsp,
  togglePlanchaSeleccion,
  filtroEstado = null,
}) => {
  const [modalGrupo, setModalGrupo] = useState(null);

  const colWidths = {
    check: '30px',
    ot: '55px',
    equipo: '70px',
    espesor: '18%',
    ancho: '15%',
    alto: '15%',
    cantidad: '60px',
    estado: '120px'
  };

  const gruposFiltrados = filtroEstado
    ? planchasGrupos.filter(g => {
        const ep = g.estado || estadoPlanchasByEsp[g.espesor_label] || 'Sin cotizar';
        return ep.trim().toLowerCase() === filtroEstado;
      })
    : planchasGrupos;

    const elegibles = gruposFiltrados.filter(g => {
      const ep = g.estado || estadoPlanchasByEsp[g.espesor_label] || 'Sin cotizar';
      return ep.trim().toLowerCase() === "sin cotizar";
    });
    
    const allElegiblesSelected = elegibles.length > 0 && elegibles.every(g => g.incluir);
    const cantSeleccionados = planchasGrupos.filter(p => p.incluir).length;
  
    const seleccionarVisibles = () => setPlanchasGrupos(prev => prev.map(p => elegibles.includes(p) ? { ...p, incluir: true } : p));
    const quitarVisibles = () => setPlanchasGrupos(prev => prev.map(p => gruposFiltrados.includes(p) ? { ...p, incluir: false } : p));
    const limpiar = () => setPlanchasGrupos(prev => prev.map(p => ({ ...p, incluir: false })));

  return (
    <div className="mt-4">
      <h6 className="mb-2">
        Planchas (L) para cotizar — selección rápida
        {filtroEstado && (
          <span className="ms-2 text-muted" style={{ fontSize: '0.78rem' }}>
            ({gruposFiltrados.length} de {planchasGrupos.length} visibles)
          </span>
        )}
      </h6>

      <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
        <button className="btn btn-outline-primary btn-sm" onClick={seleccionarVisibles} disabled={elegibles.length === 0}>
          Seleccionar visibles ({elegibles.length})
        </button>
        <button className="btn btn-outline-secondary btn-sm" onClick={quitarVisibles} disabled={gruposFiltrados.length === 0}>
          Quitar visibles
        </button>
        <button className="btn btn-outline-danger btn-sm" onClick={limpiar} disabled={cantSeleccionados === 0}>
          Limpiar ({cantSeleccionados})
        </button>
      </div>

      <div className="table-compact-wrap">
        <table className="table table-bordered table-sm table-compact">
          <thead>
            <tr>
              <th style={{ width: colWidths.check }} className="text-center">
                <input 
                  type="checkbox" 
                  checked={allElegiblesSelected}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setPlanchasGrupos(prev => prev.map(p => elegibles.includes(p) ? { ...p, incluir: checked } : p));
                  }}
                />
              </th>              
              <th style={{ width: colWidths.ot }}>OT</th>
              <th style={{ width: colWidths.equipo }}>Equipo</th>
              <th style={{ width: colWidths.espesor }}>Espesor</th>
              <th style={{ width: colWidths.ancho }} className="text-end">Ancho (mm)</th>
              <th style={{ width: colWidths.alto }} className="text-end">Alto (mm)</th>
              <th style={{ width: colWidths.cantidad }} className="text-end">Cant.</th>
              <th style={{ width: colWidths.estado }}>Estado</th>
            </tr>
          </thead>
          <tbody>
            {gruposFiltrados.length === 0 ? (
              <tr><td colSpan="8" className="text-center text-muted">No hay planchas con ese estado</td></tr>
            ) : gruposFiltrados.map((g) => {
              const idx = planchasGrupos.indexOf(g);
              const estadoPlancha = g.estado || estadoPlanchasByEsp[g.espesor_label] || 'Sin cotizar';
              const isDisabled = estadoPlancha.trim().toLowerCase() !== "sin cotizar";
              const conOC = ESTADOS_CON_OC.includes(String(estadoPlancha || "").trim().toLowerCase()) && (g.ids_pmt || []).length > 0;

              return (
                <tr key={`${g.id_equipo}|${g.espesor_label}`}>
                  <td className="text-center">
                    <input
                      type="checkbox"
                      checked={!!g.incluir}
                      disabled={isDisabled}
                      title={isDisabled ? 'No seleccionable: estado ≠ "Sin cotizar"' : ""}
                      onChange={(e) => togglePlanchaSeleccion(idx, e.target.checked)}
                    />
                  </td>
                  <td>{g.ot}</td>
                  <td>{g.equipo}</td>
                  <td>{g.espesor_label}</td>
                  <td className="text-end">
                    <input
                      className="form-control form-control-sm text-end"
                      style={{ padding: '2px 4px', fontSize: '0.75rem' }}
                      type="number"
                      min={1}
                      step={1}
                      onKeyDown={blockNumSigns}
                      onPaste={blockPasteNonDigits}
                      value={g.ancho_mm}
                      onChange={(e) =>
                        setPlanchasGrupos(prev =>
                          prev.map((x, i) => i === idx ? { ...x, ancho_mm: e.target.value } : x)
                        )
                      }
                      onBlur={(e) =>
                        setPlanchasGrupos(prev =>
                          prev.map((x, i) => i === idx ? { ...x, ancho_mm: posIntOrEmpty(e.target.value) } : x)
                        )
                      }
                      placeholder="Ancho"
                    />
                  </td>
                  <td className="text-end">
                    <input
                      className="form-control form-control-sm text-end"
                      style={{ padding: '2px 4px', fontSize: '0.75rem' }}
                      type="number"
                      min={1}
                      step={1}
                      onKeyDown={blockNumSigns}
                      onPaste={blockPasteNonDigits}
                      value={g.alto_mm}
                      onChange={(e) =>
                        setPlanchasGrupos(prev =>
                          prev.map((x, i) => i === idx ? { ...x, alto_mm: e.target.value } : x)
                        )
                      }
                      onBlur={(e) =>
                        setPlanchasGrupos(prev =>
                          prev.map((x, i) => i === idx ? { ...x, alto_mm: posIntOrEmpty(e.target.value) } : x)
                        )
                      }
                      placeholder="Alto"
                    />
                  </td>
                  <td className="text-end">
                    <input
                      className="form-control form-control-sm text-end"
                      style={{ padding: '2px 4px', fontSize: '0.75rem' }}
                      type="number"
                      min={1}
                      step={1}
                      onKeyDown={blockNumSigns}
                      onPaste={blockPasteNonDigits}
                      value={g.cantidad}
                      onChange={(e) =>
                        setPlanchasGrupos(prev =>
                          prev.map((x, i) => i === idx ? { ...x, cantidad: e.target.value } : x)
                        )
                      }
                      onBlur={(e) =>
                        setPlanchasGrupos(prev =>
                          prev.map((x, i) => i === idx ? { ...x, cantidad: posIntOrEmpty(e.target.value) } : x)
                        )
                      }
                      placeholder="Cant."
                    />
                  </td>
                  <td style={{ padding: '2px 4px' }}>
                    <div className="d-flex align-items-center justify-content-between gap-1">
                      <span
                        style={{
                          ...getEstadoStyle(estadoPlancha),
                          borderRadius: '4px',
                          padding: '2px 5px',
                          fontSize: '0.75rem',
                          flex: 1,
                          textAlign: 'center',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {estadoPlancha}
                      </span>
                      {conOC && (
                        <button
                          className="btn btn-link p-0"
                          title="Ver info de compra"
                          style={{ lineHeight: 1, color: '#0c5460', flexShrink: 0 }}
                          onClick={() => setModalGrupo(g)}
                        >
                          <i className="bi bi-info-circle" style={{ fontSize: '0.88rem' }} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modalGrupo && (
        <ModalInfoCompra
          tipo="plancha"
          ids={modalGrupo.ids_pmt || []}
          titulo={modalGrupo.espesor_label}
          subtitulo={`${modalGrupo.ot} · ${modalGrupo.equipo} · Plancha Acero`}
          estadoLabel={modalGrupo.estado || 'Sin cotizar'}
          onClose={() => setModalGrupo(null)}
        />
      )}
    </div>
  );
};

export default TablaPlanchasCotizacion;