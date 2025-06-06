import React from "react";
import InformacionOtModal from "./InformacionOtModal";

const TablaOT = ({ OTList, editarDatos, eliminarDatos, abrirModalEquipo }) => {
  return (
    <table className="table table-bordered table-sm">
      <thead>
        <tr>
          <th>OT</th>
          <th>Nombre</th>
          <th>Cliente</th>
          <th>Fecha de Venta</th>
          <th>Fecha de Entrega</th>
          <th>Presupuesto</th>
          <th>Acciones</th>
        </tr>
      </thead>
      <tbody>
        {OTList.length === 0 ? (
          <tr>
            <td colSpan="7" className="text-center">No hay datos registrados</td>
          </tr>
        ) : (
          OTList.map((val) => (
            <tr key={val.id_ot}>
              <td>{val.ot}</td>
              <td>{val.nombre}</td>
              <td>{val.cliente}</td>
              <td>{val.fecha_inicio?.split("T")[0]}</td>
              <td>{val.fecha_fin?.split("T")[0]}</td>
              <td>${val.presupuesto}</td>
              <td>
                {val.estado_ot ? (
                  <>
                    <button className="btn btn-info" onClick={() => editarDatos(val)}>Editar</button>
                    <button className="btn btn-danger" onClick={() => eliminarDatos(val)}>Eliminar</button>
                    <InformacionOtModal ot={val} />
                  </>
                ) : (
                  <InformacionOtModal ot={val} />
                )}
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
};

export default TablaOT;
