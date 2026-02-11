import React from "react";
import { getEstadoStyle } from "./TablaCotizaciones";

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

const TablaPlanchasCotizacion = ({
  planchasGrupos,
  setPlanchasGrupos,
  estadoPlanchasByEsp,
  togglePlanchaSeleccion
}) => {

  const colWidths = {
    check: '30px',
    ot: '55px',
    equipo: '70px',
    espesor: '18%',
    ancho: '15%',
    alto: '15%',
    cantidad: '60px',
    estado: '110px'
  };

  return (
    <div className="mt-4">
      <h6 className="mb-2">Planchas (L) para cotizar — selección rápida</h6>
      <div className="table-compact-wrap">
        <table className="table table-bordered table-sm table-compact">
          <thead>
            <tr>
              <th style={{ width: colWidths.check }} className="text-center"></th>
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
            {planchasGrupos.map((g, idx) => {
              const estadoPlancha = g.estado || estadoPlanchasByEsp[g.espesor_label] || 'Sin cotizar';
              const isDisabled = estadoPlancha.trim().toLowerCase() !== "sin cotizar";
              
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
                  <td className="text-center" style={{ ...getEstadoStyle(estadoPlancha), borderRadius: '4px', padding: '4px 6px' }}>
                    {estadoPlancha}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TablaPlanchasCotizacion;