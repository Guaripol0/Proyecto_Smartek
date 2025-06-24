import React from "react";

const TablaComponentes = ({ componentesPaginados}) => {
  return (
    <table className="table table-bordered table-sm">
      <thead>
        <tr>
          <th>Pieza</th>
          <th>Categoría</th>
          <th>Uso</th>
          <th>Cantidad</th>
          <th>Unidad</th>
          <th>Material</th>
          <th>Fecha Ingreso</th>
          <th>Ingresa</th>
          <th>Acciones</th>
        </tr>
      </thead>
      <tbody>
        {componentesPaginados.length === 0 ? (
          <tr>
            <td colSpan="9" className="text-center">No hay datos</td>
          </tr>
        ) : (
          componentesPaginados.map((comp, i) => (
            <tr key={i}>
              <td>{comp.pieza}</td>
              <td>{comp.categoria}</td>
              <td>{comp.uso}</td>
              <td>{comp.cantidad}</td>
              <td>{comp.unidad}</td>
              <td>{comp.material}</td>
              <td>{comp.fecha_ingreso?.split("T")[0]}</td>
              <td>{comp.ingresa}</td>
              <td>
                <button className="btn btn-info btn-sm me-1" >Editar</button>
                <button className="btn btn-danger btn-sm" >Eliminar</button>
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
};


export default TablaComponentes;