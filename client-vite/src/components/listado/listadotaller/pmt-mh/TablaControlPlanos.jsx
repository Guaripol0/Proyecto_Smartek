import React from "react";
import { api } from "../../../../context/api";

const TablaControlPlanos = ({ rows = [], setRows }) => {
  const toggleEstado = async (row) => {
    const nuevo = !row.estado;
    // optimista
    setRows(prev => prev.map(r => r.id_plano === row.id_plano ? { ...r, estado: nuevo } : r));
    try {
      await api.put(`/listado/planos/update-estado/${row.id_plano}`, { estado: nuevo });
    } catch (e) {
      // revertir si falla
      setRows(prev => prev.map(r => r.id_plano === row.id_plano ? { ...r, estado: !nuevo } : r));
      console.error(e);
    }
  };

  const renderEstado = (row) => (
    <div className="form-check d-flex justify-content-center">
      <input
        className="form-check-input"
        type="checkbox"
        checked={!!row.estado}
        onChange={() => toggleEstado(row)}
      />
    </div>
  );

  return (
    <div className="table-wrap mt-3">
      <table className="table table-bordered table-sm table-wide">
        <thead>
          <tr>
            <th>OT</th>
            <th>Equipo</th>
            <th>Conjunto</th>
            <th>Plano</th>
            <th>Área</th>
            <th>Componente</th>
            <th>Descripción</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((r) => (
            <tr key={r.id_plano}>
              <td>{r.nro_ot ?? r.ot ?? r.ot_id}</td>
              <td>{r.nro_equipo ?? r.equipo ?? r.id_equipo}</td>
              <td>{r.conjunto}</td>
              <td>{r.plano}</td>
              <td>{r.area}</td>
              <td>{r.componente}</td>
              <td>{r.descripcion}</td>
              <td className="text-center">{renderEstado(r)}</td>
            </tr>
          )) : (
            <tr><td colSpan={8} className="text-center">Sin datos de planos</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default React.memo(TablaControlPlanos);
