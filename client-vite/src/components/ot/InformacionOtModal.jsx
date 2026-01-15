import React, { useState, useEffect, useCallback, useRef } from "react";
import Swal from "sweetalert2";
import { api } from "../../context/api";
import { useNavigate } from "react-router-dom";
import TablaEquipoModal from "../ot/TablaEquipoModal";
import PaginacionEquipo from "../equipo/PaginacionEquipo";
import { useAuth } from "../../context/AuthContext";

function InformacionOtModal({ ot, onVerEquipos }) {
  const restante = ot.presupuesto - ot.coste_ot;
  const [equipos, setEquipos] = useState([]);
  const [paginaEquipos, setPaginaEquipos] = useState(1);
  const [totalPaginasEquipos, setTotalPaginasEquipos] = useState(1);
  const limiteEquipos = 10;
  const modalRef = useRef(null);
  const navigate = useNavigate();
  const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("es-CL"));
  const { hasRole } = useAuth();
  const esAdmin = !!(hasRole && hasRole("admin"));

  const cargarEquipos = useCallback(() => {
    api.get(`/equipo/ot/paged/${ot.id_ot}?page=${paginaEquipos}&limit=${limiteEquipos}`)
      .then(async (res) => {
        const equiposBase = res.data.data || [];
        setTotalPaginasEquipos(res.data.totalPages);
        try {
          const av = await api.get(`/listado/pmt/avance-por-ot/${ot.id_ot}`);
          const map = new Map((av.data || []).map(r => [Number(r.id_equipo), Number(r.porcentaje)]));
          const merged = equiposBase.map(eq => ({
            ...eq,
            avance_pmt: map.get(Number(eq.id_equipo)) ?? 0
          }));
          setEquipos(merged);
        } catch {
          setEquipos(equiposBase);
        }
      })
      .catch(() => {
        setEquipos([]);
        setTotalPaginasEquipos(1);
      });
  }, [ot.id_ot, paginaEquipos, limiteEquipos]);

  useEffect(() => {
    if (ot?.id_ot) {
      cargarEquipos();
    }
  }, [ot, cargarEquipos]);

  useEffect(() => {
    const modalNode = modalRef.current;
    const handler = () => setPaginaEquipos(1);

    if (modalNode) {
      modalNode.addEventListener("hidden.bs.modal", handler);
    }

    return () => {
      if (modalNode) {
        modalNode.removeEventListener("hidden.bs.modal", handler);
      }
    };
  }, []);

  const confirmarCierreOT = () => {
    if (!esAdmin) {
      Swal.fire("Permiso insuficiente", "Solo administradores pueden cerrar una OT.", "warning");
      return;
    }
    Swal.fire({
      icon: "warning",
      title: `¿Estás seguro que quieres cerrar la OT <b>${ot.ot}</b>?`,
      html: 'Cuando una OT se cierra, no se puede volver a abrir',
      showCancelButton: true,
      confirmButtonText: "Sí, cerrar OT",
      cancelButtonText: "No",
    }).then((result) => {
      if (result.isConfirmed) {
        api
          .put(`/ot/update/${ot.id_ot}`, {
            ...ot,
            estado_ot: false,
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

  // Función para cerrar el modal correctamente
  const cerrarModal = () => {
    const modalElement = document.getElementById(`modalOT-${ot.id_ot}`);
    if (modalElement && window.bootstrap) {
      const modalInstance = window.bootstrap.Modal.getInstance(modalElement);
      if (modalInstance) {
        modalInstance.hide();
      }
    }
    
    // Limpiar backdrop y clases del body manualmente por si acaso
    setTimeout(() => {
      document.body.classList.remove('modal-open');
      document.body.style.removeProperty('overflow');
      document.body.style.removeProperty('padding-right');
      const backdrops = document.querySelectorAll('.modal-backdrop');
      backdrops.forEach(backdrop => backdrop.remove());
    }, 150);
  };

  // Manejar clic en "Gestionar equipos"
  const handleGestionarEquipos = () => {
    // Cerrar el modal primero
    cerrarModal();

    // Esperar a que el modal se cierre antes de cambiar de vista
    setTimeout(() => {
      if (onVerEquipos) {
        onVerEquipos(ot);
      } else {
        navigate("/proyectos", { state: { otSeleccionada: ot, tab: 'equipos' } });
      }
    }, 200);
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary btn-sm ms-1"
        data-bs-toggle="modal"
        data-bs-target={`#modalOT-${ot.id_ot}`}
      >
        <i className="bi bi-search"></i>
      </button>

      <div
        className="modal fade"
        id={`modalOT-${ot.id_ot}`}
        data-bs-backdrop="static"
        data-bs-keyboard="false"
        tabIndex="-1"
        aria-labelledby={`modalOTLabel-${ot.id_ot}`}
        aria-hidden="true"
        ref={modalRef}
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
              <ul className="list-group list-group-horizontal w-100 justify-content-around text-start mb-2">
                <li className="list-group-item flex-fill">
                  <strong>Costo: $</strong> {fmt(ot.coste_ot)}
                </li>
                <li className="list-group-item flex-fill">
                  <strong>Presupuesto: $</strong> {fmt(ot.presupuesto)}
                </li>
                <li className="list-group-item flex-fill">
                  <strong>Restante: $</strong> {fmt(restante)}
                </li>
              </ul>
              <div className="d-flex justify-content-between align-items-center">
                <h6 className="mb-2 ms-2">Equipos registrados</h6>
                {ot.estado_ot && (
                  <button
                    className="btn btn-sm btn-outline-primary mb-2"
                    onClick={handleGestionarEquipos}
                  >
                    Gestionar equipos
                  </button>
                )}
              </div>
              {equipos.length > 0 ? (
                <>
                  <TablaEquipoModal equipoList={equipos} simple />
                  <PaginacionEquipo
                    paginaActual={paginaEquipos}
                    totalPaginas={totalPaginasEquipos}
                    setPaginaActual={setPaginaEquipos}
                  />
                </>
              ) : (
                <p className="text-muted text-center">No hay equipos registrados para esta OT.</p>
              )}
            </div>

            <div className="modal-footer d-flex justify-content-between">
              {ot.estado_ot && esAdmin ? (
                <button
                  type="button"
                  className="btn btn-outline-danger"
                  onClick={confirmarCierreOT}
                >
                  Cerrar OT
                </button>
              ) : (
                <div />
              )}
              <button type="button" className="btn btn-outline-secondary" data-bs-dismiss="modal">
                Salir
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default InformacionOtModal;