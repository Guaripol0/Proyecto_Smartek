import React from 'react';


const TablaEquipoModal = ({ equipoList, editarDatos, eliminarDatos, simple = false }) => {

  const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("es-CL"));

  return (
    <table className="table table-bordered table-sm">
      <thead>
        <tr>
          <th>Nro Equipo</th>
          <th>Nombre Equipo</th>
          <th>Presupuesto</th>
          <th>Costo</th>
          <th>% PMT</th>
        </tr>
      </thead>
      <tbody>
        {equipoList.length === 0 ? (
          <tr>
            <td colSpan={5} className="text-center">
              No hay equipos registrados para esta OT.
            </td>
          </tr>
        ) : (
          equipoList.map((equipo, i) => (
            <tr key={i}>
              <td>{equipo.nro_equipo}</td>
              <td>{equipo.nombre_equipo}</td>
              <td className='text-end'>${fmt(equipo.presupuesto)}</td>
              <td className='text-end'>${fmt(equipo.costo)}</td>
              <td style={{ minWidth: 90 }}>
                {(() => {
                  const p = Math.max(0, Math.min(100, Number(equipo.avance_pmt ?? 0)));
                  return (
                    <div className="progress" style={{ height: 16 }}>
                      <div
                        className={`progress-bar ${p === 100 ? 'bg-success' : 'bg-info'}`}
                        role="progressbar"
                        style={{ width: `${p}%` }}
                        aria-valuenow={p}
                        aria-valuemin="0"
                        aria-valuemax="100"
                      >
                        {p}%
                      </div>
                    </div>
                  );
                })()}
              </td>

            </tr>
          ))
        )}
      </tbody>
    </table>
  );
};

export default TablaEquipoModal;