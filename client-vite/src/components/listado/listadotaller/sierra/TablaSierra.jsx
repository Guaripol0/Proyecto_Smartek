import React, { useState } from "react";
import { api } from "../../../../context/api";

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
        ot_id: pmt.ot_id,
        equipo_id: pmt.equipo_id,
        conjunto: pmt.conjunto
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

  return (
    <div className="table-wrap">
      <table className="table table-bordered table-sm table-wide">
        <thead>
          <tr>
            <th>OT</th>
            <th>Equipo</th>
            <th>Conjunto</th>
            <th>Marca</th>
            <th onClick={() => handleOrdenarColumna('caracteristicas')} style={{ cursor: 'pointer' }}>
              Característica {ordenDescendentePrincipal ? '↓' : '↑'}
            </th>
            <th onClick={() => handleOrdenarColumna('largo')} style={{ cursor: 'pointer' }}>
              Largo {columnaSecundaria === 'largo' && (ordenDescendenteSecundario ? '↓' : '↑')}
            </th>
            <th onClick={() => handleOrdenarColumna('requerido')} style={{ cursor: 'pointer' }}>
              Requerido {columnaSecundaria === 'requerido' && (ordenDescendenteSecundario ? '↓' : '↑')}
            </th>
            <th>Cortado</th>
            <th>Material</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {rows.length > 0 ? (
            pmtDataOrdenado.map((pmt) => (
              <tr key={pmt.id_pmt}>
                <td>{getOtLabel ? getOtLabel(pmt.ot_id) : (pmt.otNombre ?? `OT ${pmt.ot_id}`)}</td>
                <td>
                  {getEquipoLabel
                    ? getEquipoLabel(pmt.ot_id, pmt.equipo_id, true)
                    : `EQ ${pmt.equipo_id}`}
                </td>                
                <td>{pmt.conjunto}</td>
                <td>{pmt.marca}</td>
                <td>{pmt.caracteristicas}</td>
                <td>{pmt.largo}</td>
                <td>{pmt.requerido}</td>
                <td>
                  <div className="d-flex align-items-center gap-1 justify-content-center">
                    <button
                      className="btn btn-outline-secondary btn-sm bi bi-arrow-down"
                      onClick={() => actualizarCortado(pmt, Math.max(0, pmt.cortado - 1))}
                      disabled={botonesDeshabilitados}
                    />
                    <span>{pmt.cortado}</span>
                    <button
                      className="btn btn-outline-secondary btn-sm bi bi-arrow-up"
                      onClick={() => actualizarCortado(pmt, pmt.cortado + 1)}
                      disabled={botonesDeshabilitados}
                    />
                  </div>
                </td>
                <td>{pmt.material}</td>
                <td className={pmt.listo ? "text-success fw-bold" : "text-danger"}>
                  {pmt.listo ? "Listo" : "Pendiente"}
                </td>
              </tr>
            ))
          ) : (
            <tr><td colSpan="10" className="text-center">No hay datos</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default React.memo(TablaSierra);
