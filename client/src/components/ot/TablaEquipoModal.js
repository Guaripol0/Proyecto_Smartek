import React from 'react';

const TablaEquipoModal = ({ equipoList, editarDatos, eliminarDatos, simple = false }) => {
  return (
    <table className="table table-bordered table-sm">
      <thead>
        <tr>
          <th>Nro Equipo</th>
          <th>Nombre Equipo</th>
          <th>Costo</th>
          {!simple && <th style={{ width: "220px" }}>Acciones</th>}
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
              <td>${equipo.costo}</td>
              {!simple && (
                <td className="d-flex gap-1 justify-content-center">
                  <button className="btn btn-info btn-sm" onClick={() => editarDatos(equipo)}>Editar</button>
                  <button className="btn btn-danger btn-sm" onClick={() => eliminarDatos(equipo)}>Eliminar</button>
                  <button className="btn btn-secondary btn-sm">Listado</button>
                </td>
              )}
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
};

export default TablaEquipoModal;