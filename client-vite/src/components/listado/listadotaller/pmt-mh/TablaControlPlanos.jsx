import React from "react";
import { api } from "../../../../context/api";

const TablaControlPlanos = ({ rows = [], setRows }) => {
  const toggleEstado = async (row) => {
    const nuevo = !row.estado;
    setRows(prev => prev.map(r => r.id_plano === row.id_plano ? { ...r, estado: nuevo } : r));
    try {
      await api.put(`/listado/planos/update-estado/${row.id_plano}`, { estado: nuevo });
    } catch (e) {
      setRows(prev => prev.map(r => r.id_plano === row.id_plano ? { ...r, estado: !nuevo } : r));
      console.error(e);
    }
  };

  const renderEstado = (row) => (
    <div className="check-centered">
      <input
        className="form-check-input"
        type="checkbox"
        checked={!!row.estado}
        onChange={() => toggleEstado(row)}
      />
    </div>
  );

  const colWidths = {
    ot: '60px', equipo: '60px', conjunto: '75px', plano: '65px',
    area: '55px', componente: '20%', descripcion: '24%', estado: '45px'
  };

  return (
    <div className="table-compact-wrap mt-3">
      <table className="table table-bordered table-sm table-compact">
        <thead>
          <tr>
            <th style={{width: colWidths.ot}}>OT</th>
            <th style={{width: colWidths.equipo}}>Equipo</th>
            <th style={{width: colWidths.conjunto}}>Conjunto</th>
            <th style={{width: colWidths.plano}}>Plano</th>
            <th style={{width: colWidths.area}}>Área</th>
            <th style={{width: colWidths.componente}}>Componente</th>
            <th style={{width: colWidths.descripcion}}>Descripción</th>
            <th style={{width: colWidths.estado}}>Estado</th>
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
              <td>{renderEstado(r)}</td>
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