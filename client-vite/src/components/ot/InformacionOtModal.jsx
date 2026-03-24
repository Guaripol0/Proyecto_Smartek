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
  const [avanceOT, setAvanceOT] = useState(null);
  const [loadingAvance, setLoadingAvance] = useState(false);
  const limiteEquipos = 10;
  const modalRef = useRef(null);
  const navigate = useNavigate();
  const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("es-CL"));
  const { hasRole } = useAuth();
  const esAdmin = !!(hasRole && hasRole("admin"));

  const cargarAvanceOT = useCallback(async () => {
    if (!ot?.id_ot) return;
    
    setLoadingAvance(true);
    try {
      const resEquipos = await api.get(`/equipo/ot/${ot.id_ot}`);
      const todosEquipos = resEquipos.data || [];
      
      if (todosEquipos.length === 0) {
        setAvanceOT({ general: 0, fabricacion: 0, compras: 0, totalEquipos: 0 });
        return;
      }

      const ids = todosEquipos.map(e => e.id_equipo).join(',');
      const resAvance = await api.get(`/reportes/avance-equipos?equipos=${ids}`);
      const equiposData = resAvance.data.equipos || resAvance.data || [];
      
      let valoresManuales = {};
      try {
        const resManuales = await api.get(`/avance-manual/equipos?equipos=${ids}`);
        valoresManuales = resManuales.data || {};
      } catch (e) {
        console.warn('No se pudieron cargar valores manuales:', e);
      }

      if (equiposData.length > 0) {
        let sumaFab = 0;
        let sumaCompras = 0;
        
        equiposData.forEach(eq => {
          const manuales = valoresManuales[eq.id_equipo] || { estructura: 0, integracion: 0, electrico: 0 };
          
          const pmt = eq.fabricacion?.pmt?.total ?? 0;
          const estructura = parseFloat(manuales.estructura) || 0;
          const mh = eq.fabricacion?.mh ?? 0;
          const integracion = parseFloat(manuales.integracion) || 0;
          const electrico = parseFloat(manuales.electrico) || 0;
          
          const fabricacionEquipo = (pmt + estructura + mh + integracion + electrico) / 5;
          sumaFab += fabricacionEquipo;
          sumaCompras += eq.compras?.total ?? 0;
        });
        
        const n = equiposData.length;
        const fabricacion = sumaFab / n;
        const compras = sumaCompras / n;
        const general = (fabricacion + compras) / 2;
        
        setAvanceOT({
          general: parseFloat(general.toFixed(1)),
          fabricacion: parseFloat(fabricacion.toFixed(1)),
          compras: parseFloat(compras.toFixed(1)),
          totalEquipos: n
        });
      }
    } catch (error) {
      console.error('Error cargando avance OT:', error);
      setAvanceOT(null);
    } finally {
      setLoadingAvance(false);
    }
  }, [ot?.id_ot]);

  const cargarEquipos = useCallback(() => {
    api.get(`/equipo/ot/paged/${ot.id_ot}?page=${paginaEquipos}&limit=${limiteEquipos}`)
      .then(async (res) => {
        const equiposBase = res.data.data || [];
        setTotalPaginasEquipos(res.data.totalPages);
        try {
          const av = await api.get(`/listado/pmt/avance-por-ot/${ot.id_ot}`);
          const mapPmt = new Map((av.data || []).map(r => [Number(r.id_equipo), Number(r.porcentaje)]));
          
          let mapCompras = new Map();
          let valoresManuales = {};
          
          try {
            const ids = equiposBase.map(e => e.id_equipo).join(',');
            if (ids) {
              const avCompras = await api.get(`/reportes/avance-equipos?equipos=${ids}`);
              const equiposConAvance = avCompras.data.equipos || avCompras.data || [];
              equiposConAvance.forEach(eq => {
                mapCompras.set(Number(eq.id_equipo), {
                  compras: eq.compras?.total ?? 0,
                  mh: eq.fabricacion?.mh ?? 0
                });
              });
              
              const resManuales = await api.get(`/avance-manual/equipos?equipos=${ids}`);
              valoresManuales = resManuales.data || {};
            }
          } catch (e) {
            console.warn('Error cargando datos adicionales:', e);
          }
          
          const merged = equiposBase.map(eq => {
            const avanceExtra = mapCompras.get(Number(eq.id_equipo)) || {};
            const manuales = valoresManuales[eq.id_equipo] || {};
            return {
              ...eq,
              avance_pmt: mapPmt.get(Number(eq.id_equipo)) ?? 0,
              avance_compras: avanceExtra.compras ?? 0,
              avance_mh: avanceExtra.mh ?? 0,
              avance_estructura: parseFloat(manuales.estructura) || 0,
              avance_integracion: parseFloat(manuales.integracion) || 0,
              avance_electrico: parseFloat(manuales.electrico) || 0
            };
          });
          setEquipos(merged);
        } catch {
          setEquipos(equiposBase.map(eq => ({
            ...eq,
            avance_pmt: 0,
            avance_compras: 0,
            avance_mh: 0,
            avance_estructura: 0,
            avance_integracion: 0,
            avance_electrico: 0
          })));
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
      cargarAvanceOT();
    }
  }, [ot, cargarEquipos, cargarAvanceOT]);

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

  const cerrarModal = () => {
    const modalElement = document.getElementById(`modalOT-${ot.id_ot}`);
    if (modalElement && window.bootstrap) {
      const modalInstance = window.bootstrap.Modal.getInstance(modalElement);
      if (modalInstance) {
        modalInstance.hide();
      }
    }
    
    setTimeout(() => {
      document.body.classList.remove('modal-open');
      document.body.style.removeProperty('overflow');
      document.body.style.removeProperty('padding-right');
      const backdrops = document.querySelectorAll('.modal-backdrop');
      backdrops.forEach(backdrop => backdrop.remove());
    }, 150);
  };

  const handleGestionarEquipos = () => {
    cerrarModal();

    setTimeout(() => {
      if (onVerEquipos) {
        onVerEquipos(ot);
      } else {
        navigate("/proyectos", { state: { otSeleccionada: ot, tab: 'equipos' } });
      }
    }, 200);
  };

  const getColorClase = (porcentaje) => {
    if (porcentaje >= 70) return 'success';
    if (porcentaje >= 40) return 'warning';
    return 'danger';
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
              <div className="card mb-3 border-primary">
                <div className="card-header bg-primary bg-opacity-10 py-2">
                  <h6 className="mb-0 text-primary">
                    <i className="bi bi-graph-up me-2"></i>
                    Avance General de la OT
                  </h6>
                </div>
                <div className="card-body py-2">
                  {loadingAvance ? (
                    <div className="text-center py-2">
                      <span className="spinner-border spinner-border-sm me-2"></span>
                      Calculando avance...
                    </div>
                  ) : avanceOT ? (
                    <div className="row align-items-center">
                      <div className="col-md-4 text-center">
                        <small className="text-muted d-block">Avance Total</small>
                        <span className={`badge bg-${getColorClase(avanceOT.general)} fs-5`}>
                          {avanceOT.general}%
                        </span>
                        <div className="progress mt-1" style={{ height: '8px' }}>
                          <div 
                            className={`progress-bar bg-${getColorClase(avanceOT.general)}`}
                            style={{ width: `${avanceOT.general}%` }}
                          ></div>
                        </div>
                      </div>
                      <div className="col-md-4 text-center border-start">
                        <small className="text-muted d-block">Fabricación</small>
                        <span className="fw-bold text-info">{avanceOT.fabricacion}%</span>
                        <div className="progress mt-1" style={{ height: '6px' }}>
                          <div 
                            className="progress-bar bg-info"
                            style={{ width: `${avanceOT.fabricacion}%` }}
                          ></div>
                        </div>
                      </div>
                      <div className="col-md-4 text-center border-start">
                        <small className="text-muted d-block">Compras</small>
                        <span className="fw-bold text-info">{avanceOT.compras}%</span>
                        <div className="progress mt-1" style={{ height: '6px' }}>
                          <div 
                            className="progress-bar bg-info"
                            style={{ width: `${avanceOT.compras}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center text-muted py-2">
                      <small>No hay datos de avance disponibles</small>
                    </div>
                  )}
                </div>
              </div>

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
                <h6 className="mb-2 ms-2">
                  Equipos registrados
                  {avanceOT?.totalEquipos > 0 && (
                    <small className="text-muted ms-2">({avanceOT.totalEquipos} total)</small>
                  )}
                </h6>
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
                  <TablaEquipoModal equipoList={equipos} simple otData={ot} />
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
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-info btn-sm"
                  onClick={() => {
                    cerrarModal();
                    setTimeout(() => navigate("/compras", {
                      state: { seccion: "ordenes_compra", tab: "historial", otFilter: String(ot.ot) }
                    }), 200);
                  }}
                  title="Ver órdenes de compra de esta OT"
                >
                  <i className="bi bi-cart3 me-1" />
                  Ver OCs
                </button>
                <button type="button" className="btn btn-outline-secondary" data-bs-dismiss="modal">
                  Salir
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default InformacionOtModal;