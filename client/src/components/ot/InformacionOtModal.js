import React from "react";

function InformacionOtModal({ ot }) {
  const restante = ot.presupuesto - ot.coste_ot;

  return (
    <>
      {/* Botón que abre el modal */}
      <button
        type="button"
        className="btn btn-secondary"
        data-bs-toggle="modal"
        data-bs-target={`#modalOT-${ot.id_ot}`}
      >
        <i className="bi bi-search"></i>
      </button>

      {/* Modal Bootstrap */}
      <div
        className="modal fade"
        id={`modalOT-${ot.id_ot}`}
        data-bs-backdrop="static"
        data-bs-keyboard="false"
        tabIndex="-1"
        aria-labelledby={`modalOTLabel-${ot.id_ot}`}
        aria-hidden="true"
      >
        <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title" id={`modalOTLabel-${ot.id_ot}`}>
                Información OT {ot.ot}
              </h5>
              <button
                type="button"
                className="btn-close"
                data-bs-dismiss="modal"
                aria-label="Cerrar"
              ></button>
            </div>
            <div className="modal-body">
              <ul className="list-group list-group-horizontal w-100 justify-content-around text-start mb-3">
                <li className="list-group-item flex-fill">
                  <strong>Costo: $</strong> {ot.coste_ot}
                </li>
                <li className="list-group-item flex-fill">
                  <strong>Presupuesto: $</strong> {ot.presupuesto}
                </li>
                <li className="list-group-item flex-fill">
                  <strong>Restante: $</strong> {restante}
                </li>
              </ul>
              <div className="input-group">
                <span className="input-group-text">Ingresar Equipo</span>
                <input type="text" placeholder="Nro equipo" className="form-control" />
                <input type="text" placeholder="Nombre" className="form-control" />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">
                Cerrar
              </button>
              <button type="button" className="btn btn-primary">
                Guardar
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default InformacionOtModal;
