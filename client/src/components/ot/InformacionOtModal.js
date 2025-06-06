import React, {useState} from "react";
import Swal from "sweetalert2";
import axios from "axios";
import FormularioEquipo from "../equipo/FormularioEquipo";

function InformacionOtModal({ ot }) {
  const restante = ot.presupuesto - ot.coste_ot;
  const registroVacioEquipo = { nro_equipo: "", nombre_equipo: "" };
  const [registrosEquipo, setRegistrosEquipo] = useState([registroVacioEquipo]);

  const actualizarCampoEquipo = (index, campo, valor) => {
    setRegistrosEquipo((prev) => {
      const actualizados = [...prev];
      actualizados[index][campo] = valor;
      return actualizados;
    });
  };

  const handlePasteEnCampoEquipo = (e, startIndex = 0) => {
    e.preventDefault();
    const texto = e.clipboardData.getData("Text");
    const filas = texto.trim().split("\n");

    const nuevos = filas.map((fila) => {
      const cols = fila.split("\t");
      return {
        nro_equipo: cols[0]?.trim() || "",
        nombre_equipo: cols[1]?.trim() || "",
      };
    });

    setRegistrosEquipo((prev) => {
      const actualizados = [...prev];
      while (actualizados.length < startIndex + nuevos.length) {
        actualizados.push(registroVacioEquipo);
      }
      for (let i = 0; i < nuevos.length; i++) {
        actualizados[startIndex + i] = nuevos[i];
      }
      return actualizados;
    });
  };

  const guardarEquipos = () => {
    const payload = registrosEquipo.map((r) => ({ ...r, id_ot: ot.id_ot }));
    axios.post("http://localhost:3001/equipo/create-multiple", payload)
      .then(() => {
        Swal.fire("Equipos registrados exitosamente", "", "success").then(() => {
          window.location.reload();
        });
      })
      .catch(() => {
        Swal.fire("Error al registrar equipos", "Intenta nuevamente", "error");
      });
  };

  const confirmarCierreOT = (ot) => {
    Swal.fire({
      icon: "warning",
      title: `¿<Estás seguro que quieres cerrar la OT <b>${ot.ot}</b>?`,
      text: 'Cuando una OT se cierra, no se puede volver a abrir',
      showCancelButton: true,
      confirmButtonText: "Si, cerrar OT",
      cancelButtonText: "No",
    }).then((result) => {
      if (result.isConfirmed) {
        axios.put(`http://localhost:3001/ot/update/${ot.id_ot}`, {
          ...ot,
          estado_ot: false
        })
          .then(() => {
            Swal.fire("OT cerrada correctamente", "", "success").then(() => {
              window.location.reload();
            });
          })
          .catch(() => {
            Swal.fire("Error al cerrar OT", "Intenta nuevamente", "error");
          });
      }
    });
  };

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
              {ot.estado_ot && (
                <FormularioEquipo
                  registros={registrosEquipo}
                  masivo={true}
                  actualizarCampo={actualizarCampoEquipo}
                  handlePasteEnCampo={handlePasteEnCampoEquipo}
                  setRegistros={setRegistrosEquipo}
                  registroVacio={registroVacioEquipo}
                />
              )}
            </div>
            {ot.estado_ot ? (
              <>
                <div className="modal-footer d-flex justify-content-between">
                  <button
                    type="button"
                    className="btn btn-outline-danger"
                    onClick={() => confirmarCierreOT(ot)}
                  >
                    Cerrar OT
                  </button>
                  <div>
                    <button type="button" className="btn btn-outline-secondary" data-bs-dismiss="modal">
                      Salir
                    </button>
                    <button type="button" className="btn btn-outline-primary ms-2">
                      Guardar
                    </button>
                  </div>
                </div>
              </>)
              : (
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" data-bs-dismiss="modal">
                    Salir
                  </button>
                </div>
              )}
          </div>
        </div>
      </div>
    </>
  );
}

export default InformacionOtModal;
