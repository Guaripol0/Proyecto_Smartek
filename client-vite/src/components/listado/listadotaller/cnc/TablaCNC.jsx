import React, { useState } from "react";
import { api } from "../../../../context/api";
import "../../../../css/Tables.css"

const TablaCNC = ({ pmtData = [], onLocalUpdate, esTaller }) => {
  const rows = Array.isArray(pmtData) ? pmtData : [];
  const [ordenDescendente, setOrdenDescendente] = useState(false);

  const actualizarCortado = async (pmt, nuevoCortado) => {
    const requerido = pmt.requerido ?? 0;
    const cortado = Math.min(Math.max(nuevoCortado, 0), requerido);
    const listo = cortado >= requerido;

    const prevC = pmt.cortado;
    const prevL = pmt.listo;

    onLocalUpdate?.(pmt.id_pmt, cortado, listo);

    try {
      await api.put(`/listado/pmt/update/${pmt.id_pmt}`, { ...pmt, cortado, listo });

      api.post("/trabajo-taller/sync-por-pmt", {
        ot_id: pmt.ot_id,
        equipo_id: pmt.equipo_id,
        conjunto: pmt.conjunto,
      }).catch(() => {});
    } catch (error) {
      onLocalUpdate?.(pmt.id_pmt, prevC, prevL);
      console.error("Error actualizando cortado:", error);
    }
  };

  const handleOrdenar = () => setOrdenDescendente(prev => !prev);

  const pmtDataOrdenado = rows.slice().sort((a, b) => {
    const carA = a.caracteristicas?.toLowerCase() || "";
    const carB = b.caracteristicas?.toLowerCase() || "";
    return ordenDescendente ? carB.localeCompare(carA) : carA.localeCompare(carB);
  });

  const formatOtEq = (pmt) => {
    const otNum = (pmt.otNombre || "").replace(/^OT\s*/i, "").trim();
    const eqNum = pmt.nroEquipo || "";
    
    if (otNum && eqNum) {
      return `${otNum}-${eqNum}`;
    }
    return otNum || pmt.otNombre || "";
  };

  const colWidths = {
    otEq: '75px', marca: '55px', caracteristicas: '25%', largo: '55px',
    requerido: '55px', conjunto: '70px', cortado: '85px', estado: '70px'
  };

  return (
    <div className="table-compact-wrap">
      <table className="table table-bordered table-sm table-compact">
        <thead>
          <tr>
            <th style={{width: colWidths.otEq}}>OT-EQ</th>
            <th style={{width: colWidths.marca}}>Marca</th>
            <th style={{width: colWidths.caracteristicas, cursor: "pointer"}} onClick={handleOrdenar}>
              Características {ordenDescendente ? "↓" : "↑"}
            </th>
            <th style={{width: colWidths.largo}}>Largo</th>
            <th style={{width: colWidths.requerido}}>Requerido</th>
            <th style={{width: colWidths.conjunto}}>Conjunto</th>
            <th style={{width: colWidths.cortado}}>Cortado</th>
            <th style={{width: colWidths.estado}}>Estado</th>
          </tr>
        </thead>
        <tbody>
          {rows.length > 0 ? pmtDataOrdenado.map(pmt => (
            <tr key={pmt.id_pmt}>
              <td>{formatOtEq(pmt)}</td>
              <td>{pmt.marca}</td>
              <td>{pmt.caracteristicas}</td>
              <td>{pmt.largo}</td>
              <td>{pmt.requerido}</td>
              <td>{pmt.conjunto}</td>
              <td style={{padding: '2px 3px'}}>
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px', flexWrap: 'nowrap'}}>
                  <button
                    className="btn btn-outline-secondary btn-icon"
                    style={{padding: '1px 5px', fontSize: '0.75rem', lineHeight: 1.2, flexShrink: 0}}
                    onClick={() => actualizarCortado(pmt, Math.max(0, pmt.cortado - 1))}
                  >
                    <i className="bi bi-dash"></i>
                  </button>
                  <span style={{minWidth: '18px', textAlign: 'center', fontSize: '0.8rem', flexShrink: 0}}>{pmt.cortado}</span>
                  <button
                    className="btn btn-outline-secondary btn-icon"
                    style={{padding: '1px 5px', fontSize: '0.75rem', lineHeight: 1.2, flexShrink: 0}}
                    onClick={() => actualizarCortado(pmt, pmt.cortado + 1)}
                  >
                    <i className="bi bi-plus"></i>
                  </button>
                </div>
              </td>
              <td 
                className="text-center"
                style={{ 
                  color: pmt.listo ? '#198754' : '#dc3545', 
                  fontWeight: pmt.listo ? 600 : 500 
                }}
              >
                {pmt.listo ? "Listo" : "Pendiente"}
              </td>
            </tr>
          )) : (
            <tr><td colSpan="8" className="text-center">No hay datos</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default React.memo(TablaCNC);