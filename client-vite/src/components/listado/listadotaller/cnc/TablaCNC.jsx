import React, { useState } from "react";
import { api } from "../../../../context/api";

const TablaCNC = ({ pmtData = [], onLocalUpdate, esTaller }) => {
  const rows = Array.isArray(pmtData) ? pmtData : [];
  const [ordenDescendente, setOrdenDescendente] = useState(false);

  const actualizarCortado = async (pmt, nuevoCortado) => {
    const requerido = pmt.requerido ?? 0;
    const cortado = Math.min(Math.max(nuevoCortado, 0), requerido);
    const listo = cortado >= requerido;

    const prevC = pmt.cortado;
    const prevL = pmt.listo;

    // update optimista
    onLocalUpdate?.(pmt.id_pmt, cortado, listo);

    try {
      await api.put(`/listado/pmt/update/${pmt.id_pmt}`, { ...pmt, cortado, listo });

      // ping silencioso para recalcular estados en backend
      api.post("/trabajo-taller/sync-por-pmt", {
        ot_id: pmt.ot_id,
        equipo_id: pmt.equipo_id,
        conjunto: pmt.conjunto,
      }).catch(() => {});
    } catch (error) {
      // revertir si falla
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

  return (
    <div className="table-responsive-lg">
      <table className="table table-bordered table-sm table-wide-sm">
        <thead>
          <tr>
            <th>OT</th>
            <th>Marca</th>
            <th onClick={handleOrdenar} style={{ cursor: "pointer" }}>
              Características {ordenDescendente ? "↓" : "↑"}
            </th>
            <th>Largo</th>
            <th>Requerido</th>
            <th>Conjunto</th>
            <th>Cortado</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {rows.length > 0 ? (
            pmtDataOrdenado.map(pmt => (
              <tr key={pmt.id_pmt}>
                <td>{pmt.otNombre}</td>
                <td>{pmt.marca}</td>
                <td>{pmt.caracteristicas}</td>
                <td>{pmt.largo}</td>
                <td>{pmt.requerido}</td>
                <td>{pmt.conjunto}</td>
                <td>
                  {esTaller ? (
                    <div className="d-flex align-items-center gap-1 justify-content-center">
                      <button
                        className="btn btn-outline-secondary btn-sm bi bi-arrow-down"
                        onClick={() => actualizarCortado(pmt, Math.max(0, pmt.cortado - 1))}
                      />
                      <span>{pmt.cortado}</span>
                      <button
                        className="btn btn-outline-secondary btn-sm bi bi-arrow-up"
                        onClick={() => actualizarCortado(pmt, pmt.cortado + 1)}
                      />
                    </div>
                  ) : (
                    <span>{pmt.cortado}</span>
                  )}
                </td>
                <td className={pmt.listo ? "text-success fw-bold" : "text-danger"}>
                  {pmt.listo ? "Listo" : "Pendiente"}
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="8" className="text-center">
                No hay datos
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default React.memo(TablaCNC);
