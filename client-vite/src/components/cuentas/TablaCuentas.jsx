import React from "react";

const toLabel = (s) =>
  s ? s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) : "";

const TablaCuentas = ({ cuentaList, editarDatos, eliminarDatos, usuarioActual, esAdmin }) => {
  const colWidths = {
    nombre: "30%",
    rol: "15%",
    email: "35%",
    acciones: "120px"
  };

  return (
    <div className="table-compact-wrap">
      <table className="table table-bordered table-sm table-compact">
        <thead>
          <tr>
            <th style={{ width: colWidths.nombre }}>Nombre de usuario</th>
            <th style={{ width: colWidths.rol }}>Rol</th>
            <th style={{ width: colWidths.email }}>Email</th>
            <th style={{ width: colWidths.acciones }} className="col-acciones-3">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {cuentaList.length === 0 ? (
            <tr>
              <td colSpan="4" className="text-center text-muted">No hay usuarios</td>
            </tr>
          ) : (
            cuentaList.map((u) => {
              const esMiCuenta = usuarioActual?.sub === u.id_usuario;
              const puedeEditar = esAdmin || esMiCuenta;
              const puedeEliminar = esAdmin && !esMiCuenta;

              return (
                <tr key={u.id_usuario} className={esMiCuenta ? "table-info" : ""}>
                  <td>
                    {u.nombre_usuario}
                    {esMiCuenta && <span className="badge bg-primary ms-2">Tú</span>}
                  </td>
                  <td>
                    <span className={`badge ${
                      u.rol === 'admin' ? 'bg-danger' :
                      u.rol === 'supervisor' ? 'bg-warning text-dark' :
                      u.rol === 'taller' ? 'bg-success' :
                      u.rol === 'compras' ? 'bg-info' :
                      'bg-secondary'
                    }`}>
                      {toLabel(u.rol)}
                    </span>
                  </td>
                  <td>{u.email}</td>
                  <td className="col-acciones-3">
                    <div className="btn-group-h">
                      {puedeEditar && (
                        <button
                          className="btn btn-outline-primary btn-sm btn-icon"
                          onClick={() => editarDatos(u, esMiCuenta)}
                          title={esMiCuenta ? "Editar mi perfil" : "Editar usuario"}
                        >
                          <i className="bi bi-pencil"></i>
                        </button>
                      )}
                      {puedeEliminar && (
                        <button
                          className="btn btn-outline-danger btn-sm btn-icon"
                          onClick={() => eliminarDatos(u)}
                          title="Eliminar usuario"
                        >
                          <i className="bi bi-trash"></i>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
};

export default TablaCuentas;