import React, { useState } from "react";
import { api } from "../../../../context/api";
import "../../../../css/Tables.css"

const TablaSierra = ({ 
  pmtData = [], 
  onLocalUpdate, 
  getOtLabel, 
  getEquipoLabel, 
  esTaller, 
  estadoTrabajo,
}) => {
  const rows = Array.isArray(pmtData) ? pmtData : [];
  const [ordenDescendentePrincipal, setOrdenDescendentePrincipal] = useState(false);
  const [columnaSecundaria, setColumnaSecundaria] = useState(null);
  const [ordenDescendenteSecundario, setOrdenDescendenteSecundario] = useState(false);

  const actualizarCortado = async (pmt, nuevoCortado) => {
    const requerido = pmt.requerido ?? 0;
    const cortado = Math.min(Math.max(nuevoCortado, 0), requerido);
    const listo = cortado >= requerido;
    const prevC = pmt.cortado, prevL = pmt.listo;

    onLocalUpdate?.(pmt.id_pmt, cortado, listo);

    try {
      await api.put(`/listado/pmt/update/${pmt.id_pmt}`, { ...pmt, cortado, listo });
      api.post('/trabajo-taller/sync-por-pmt', {
        ot_id: pmt.ot_id, equipo_id: pmt.equipo_id, conjunto: pmt.conjunto
      }).catch(() => { });
    } catch (e) {
      onLocalUpdate?.(pmt.id_pmt, prevC, prevL);
      console.error(e);
    }
  };

  const handleOrdenarColumna = (col) => {
    if (col === 'caracteristicas') {
      setColumnaSecundaria(null);
      setOrdenDescendentePrincipal(p => !p);
    } else {
      if (columnaSecundaria === col) setOrdenDescendenteSecundario(p => !p);
      else { setColumnaSecundaria(col); setOrdenDescendenteSecundario(false); }
    }
  };

  const pmtDataOrdenado = rows.slice().sort((a, b) => {
    const carA = a.caracteristicas?.toLowerCase() || "";
    const carB = b.caracteristicas?.toLowerCase() || "";
    const compCar = ordenDescendentePrincipal ? carB.localeCompare(carA) : carA.localeCompare(carB);
    if (compCar !== 0) return compCar;
    if (columnaSecundaria) {
      const numA = Number(a[columnaSecundaria]), numB = Number(b[columnaSecundaria]);
      if (!isNaN(numA) && !isNaN(numB)) return ordenDescendenteSecundario ? numB - numA : numA - numB;
      const strA = (a[columnaSecundaria] ?? "").toString().toLowerCase();
      const strB = (b[columnaSecundaria] ?? "").toString().toLowerCase();
      return ordenDescendenteSecundario ? strB.localeCompare(strA) : strA.localeCompare(strB);
    }
    return 0;
  });

  const botonesDeshabilitados = esTaller && ['completado', 'en_revision'].includes(estadoTrabajo);

  const extractOtNumber = (otId) => {
    if (getOtLabel) {
      const label = getOtLabel(otId);
      const match = String(label).match(/\d+/);
      return match ? match[0] : otId;
    }
    return otId;
  };
  
  const extractEquipoNumber = (otId, equipoId) => {
    if (getEquipoLabel) {
      const label = getEquipoLabel(otId, equipoId, true);
      const match = String(label).match(/\d+/);
      return match ? match[0] : equipoId;
    }
    return equipoId;
  };

  const colWidths = {
    otEq: '55px', conjunto: '70px', marca: '55px', caracteristicas: '25%',
    largo: '55px', requerido: '40px', cortado: '80px', material: '35px', estado: '70px'
  };

  return (
    <div className="table-compact-wrap">
      <table className="table table-bordered table-sm table-compact">
        <thead>
          <tr>
            <th style={{width: colWidths.otEq}}>OT-EQ</th>
            <th style={{width: colWidths.conjunto}}>Conjunto</th>
            <th style={{width: colWidths.marca}}>Marca</th>
            <th style={{width: colWidths.caracteristicas, cursor: 'pointer'}} onClick={() => handleOrdenarColumna('caracteristicas')}>
              Característica {ordenDescendentePrincipal ? '↓' : '↑'}
            </th>
            <th style={{width: colWidths.largo, cursor: 'pointer'}} onClick={() => handleOrdenarColumna('largo')}>
              Largo {columnaSecundaria === 'largo' && (ordenDescendenteSecundario ? '↓' : '↑')}
            </th>
            <th style={{width: colWidths.requerido, cursor: 'pointer'}} onClick={() => handleOrdenarColumna('requerido')} title="Requerido">
              Req {columnaSecundaria === 'requerido' && (ordenDescendenteSecundario ? '↓' : '↑')}
            </th>
            <th style={{width: colWidths.cortado}}>Cortado</th>
            <th style={{width: colWidths.material}} title="Material">Mat</th>
            <th style={{width: colWidths.estado}}>Estado</th>
          </tr>
        </thead>
        <tbody>
          {rows.length > 0 ? pmtDataOrdenado.map((pmt) => (
            <tr key={pmt.id_pmt}>
              <td className="text-center">{extractOtNumber(pmt.ot_id)}-{extractEquipoNumber(pmt.ot_id, pmt.equipo_id)}</td>
              <td>{pmt.conjunto}</td>
              <td>{pmt.marca}</td>
              <td>{pmt.caracteristicas}</td>
              <td>{pmt.largo}</td>
              <td>{pmt.requerido}</td>
              <td style={{padding: '2px 3px'}}>
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2px', flexWrap: 'nowrap'}}>
                  <button
                    className="btn btn-outline-secondary btn-icon"
                    style={{padding: '1px 5px', fontSize: '0.75rem', lineHeight: 1.2, flexShrink: 0}}
                    onClick={() => actualizarCortado(pmt, Math.max(0, pmt.cortado - 1))}
                    disabled={botonesDeshabilitados}
                  >
                    <i className="bi bi-dash"></i>
                  </button>
                  <span style={{minWidth: '18px', textAlign: 'center', fontSize: '0.8rem', flexShrink: 0}}>{pmt.cortado}</span>
                  <button
                    className="btn btn-outline-secondary btn-icon"
                    style={{padding: '1px 5px', fontSize: '0.75rem', lineHeight: 1.2, flexShrink: 0}}
                    onClick={() => actualizarCortado(pmt, pmt.cortado + 1)}
                    disabled={botonesDeshabilitados}
                  >
                    <i className="bi bi-plus"></i>
                  </button>
                </div>
              </td>
              <td className="text-center">{pmt.material}</td>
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
            <tr><td colSpan="9" className="text-center">No hay datos</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default React.memo(TablaSierra);