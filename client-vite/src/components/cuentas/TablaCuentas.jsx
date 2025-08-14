import React from "react";

const TablaCuentas = ({ cuentaList, editarDatos, eliminarDatos }) => {
  return (
    <div className="table-wrap">
      <table className="table table-bordered table-sm table-wide">
        <thead>
          <tr>
            <th>Nombre de usuario</th>
            <th>Rol</th>
            <th>Email</th>
            <th style={{width:'220px'}}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {cuentaList.length === 0 ? (
            <tr>
              <td colSpan="3" className="text-center">No hay usuarios</td>
            </tr>
          ) : (
            cuentaList.map((u) => (
              <tr key={u.id_usuario}>
                <td>{u.nombre_usuario}</td>
                <td>{u.rol}</td>
                <td>{u.email}</td>
								<td className="d-flex gap1 justify-content-center">
									<button className="btn btn-info btn-sm" onClick={() => editarDatos(u)}>Editar</button>
                  <button className="btn btn-danger btn-sm ms-1" onClick={() => eliminarDatos(u)}>Eliminar</button>
								</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export default TablaCuentas;
