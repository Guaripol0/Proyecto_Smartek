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
        </tr>
      </thead>
      <tbody>
        {equipoList.length === 0 ? (
          <tr>
            <td colSpan={simple ? 3 : 4} className="text-center">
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
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
};

export default TablaEquipoModal;