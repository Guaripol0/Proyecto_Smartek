import React from "react";
import InformacionOtModal from "./InformacionOtModal";

const TablaOT = ({ OTList, editarDatos, eliminarDatos, esAdmin, onVerEquipos}) => {
  return (
    <div className="table-wrap">
      <table className="table table-bordered table-sm table-wide">
        <thead>
          <tr>
            <th>OT</th>
            <th>Nombre</th>
            <th>Cliente</th>
            <th>Fecha de Venta</th>
            <th>Fecha de Entrega</th>
            <th style={{width:'220px'}}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {OTList.length === 0 ? (
            <tr>
              <td colSpan="6" className="text-center">No hay datos registrados</td>
            </tr>
          ) : (
            OTList.map((val) => (
              <tr key={val.id_ot}>
                <td>{val.ot}</td>
                <td>{val.nombre}</td>
                <td>{val.cliente}</td>
                <td>{val.fecha_inicio?.split("T")[0]}</td>
                <td>{val.fecha_fin?.split("T")[0]}</td>
                <td className="d-flex gap1 justify-content-center">
                  {val.estado_ot ? (
                    <>
            {esAdmin && (                          
              <>
                <button className="btn btn-info btn-sm" onClick={() => editarDatos(val)}>Editar</button>
                <button className="btn btn-danger btn-sm ms-1" onClick={() => eliminarDatos(val)}>Eliminar</button>
              </>
            )}
                      <InformacionOtModal ot={val}  onVerEquipos={onVerEquipos}/>
                    </>
                  ) : (
                    <InformacionOtModal ot={val} onVerEquipos={onVerEquipos}/> 
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default TablaOT;
