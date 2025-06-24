import React, { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import 'bootstrap/dist/css/bootstrap.min.css'
import { useParams } from 'react-router-dom'
import AccionesListado from '../listado/AccionesListado'
import * as accionesComponente from '../listado/componente/FuncionesComponentes'
import * as accionesPMT from '../listado/pmt/FuncionesPMT'
import * as accionesPernos from '../listado/pernos/FuncionesPernos'
import FormularioComponentes from '../listado/componente/FormularioComponentes'
import FormularioPMT from '../listado/pmt/FormularioPMT'
import FormularioPernos from '../listado/pernos/FormularioPernos'
import TablaComponentes from '../listado/componente/TablaComponentes'
import TablaPMT from '../listado/pmt/TablaPMT'
import TablaPernos from '../listado/pernos/TablaPernos'
import PaginacionListado from '../listado/PaginacionListado'

const ListadoMaterial = () => {
  //seleccion de ot y equipo
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [otSeleccionada, setOtSeleccionada] = useState(null);
  const [equiposDisponibles, setEquiposDisponibles] = useState([]);
  const [equipoSeleccionado, setEquipoSeleccionado] = useState(null);
  //equipo seleccionado por url
  const [equipoInicialAsignado, setEquipoInicialAsignado] = useState(false);
  //control pestañas y registros
  const [pestanaActiva, setPestanaActiva] = useState("componentes");
  const [masivo, setMasivo] = useState(false);
  const [registros, setRegistros] = useState([]);
  const [registroEditando, setRegistroEditando] = useState(null);
  //paginacion
  const [componentesPaginados, setComponentesPaginados] = useState([]);
  const [pmtPaginados, setPmtPaginados] = useState([]);
  const [pernosPaginados, setPernosPaginados] = useState([]);
  const [totalPaginasListado, setTotalPaginasListado] = useState(1);
  const [paginaActual, setPaginaActual] = useState(1);
  const [limite] = useState(10);

  const acciones =
  pestanaActiva === "componentes"
    ? accionesComponente
    : pestanaActiva === "pmt"
    ? accionesPMT
    : accionesPernos;

  const { id_ot, id_equipo } = useParams();

  useEffect(() => {
    axios.get("http://localhost:3001/ot/activas")
      .then(res => {
        setOtsDisponibles(res.data);
        const ot = res.data.find(o => o.id_ot === parseInt(id_ot));
        if (ot) setOtSeleccionada(ot);
      })
      .catch(err => console.error("Error al cargar OTs", err));
  }, [id_ot]);

  useEffect(() => {
    if (otSeleccionada) {
      axios.get(`http://localhost:3001/equipo/ot/${otSeleccionada.id_ot}`)
        .then(res => {
          setEquiposDisponibles(res.data);
          if (!equipoInicialAsignado && id_equipo) {
            const equipo = res.data.find(e => e.id_equipo === parseInt(id_equipo));
            if (equipo) {
              setEquipoSeleccionado(equipo);
              setEquipoInicialAsignado(true);
            }
          }
        })
        .catch(err => console.error("Error al cargar equipos", err));
    } else {
      setEquiposDisponibles([]);
      setEquipoSeleccionado(null);
    }
  }, [otSeleccionada, id_equipo, equipoInicialAsignado]);

  useEffect(() => {
    setRegistros([acciones.registroVacio]);
    setRegistroEditando(null);
    setMasivo(false);
    setPaginaActual(1);
  }, [pestanaActiva, acciones.registroVacio]);

  const limpiarCampos = () => {
    setRegistroEditando(null);
    setRegistros([acciones.registroVacio]);
    setMasivo(false);
  };

  const fetchData = useCallback(async () => {
    if (!equipoSeleccionado) return;

    const endpoint = 
    pestanaActiva === "componentes"
      ? `componentes/${equipoSeleccionado.id_equipo}/paged`
      : pestanaActiva === "pmt"
      ? `pmt/${equipoSeleccionado.id_equipo}/paged`
      : `pernos/${equipoSeleccionado.id_equipo}/paged`;

    try {
      const res = await axios.get(`http://localhost:3001/listado/${endpoint}?page=${paginaActual}&limit=${limite}`);
      if (pestanaActiva === "componentes") {
        setComponentesPaginados(res.data.data);
      } else if (pestanaActiva === "pmt") {
        setPmtPaginados(res.data.data);
      } else {
        setPernosPaginados(res.data.data);
      }
      setTotalPaginasListado(res.data.totalPages);
    } catch (err) {
      console.error("Error al obtener listado paginado:", err);
    }
  }, [equipoSeleccionado, pestanaActiva, paginaActual, limite]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <div className="container">
      <div className="card text-center">
        <div className="card-header">
          <h5 className="card-title">Listado de Materiales</h5>
        </div>
        <div className="card-body">
          <div className="text-start border-bottom pb-2 mb-3">
            <h5 className="text-center">Registro de Listado de Materiales</h5>
          </div>
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap">
            <div className="d-flex gap-2">
              <div className="dropdown">
                <button
                  className="btn btn-secondary dropdown-toggle"
                  type="button"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                >
                  {otSeleccionada ? `OT: ${otSeleccionada.ot}` : 'OTs'}
                </button>
                <ul className="dropdown-menu">
                  {otsDisponibles.map((ot) => (
                    <li key={ot.id_ot}>
                      <button className="dropdown-item" onClick={() => { setOtSeleccionada(ot); setEquipoSeleccionado(null) }}>
                        OT {ot.ot}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="dropdown">
                <button
                  className="btn btn-secondary dropdown-toggle"
                  type="button"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                  disabled={!otSeleccionada}
                >
                  {equipoSeleccionado
                    ? `Equipo: ${equipoSeleccionado.nro_equipo}`
                    : 'Equipos'}
                </button>
                <ul className="dropdown-menu">
                  {equiposDisponibles.map((equipo) => (
                    <li key={equipo.id_equipo}>
                      <button
                        className="dropdown-item"
                        onClick={() => setEquipoSeleccionado(equipo)}
                      >
                        {equipo.nro_equipo} - {equipo.nombre_equipo}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          <ul className="nav nav-tabs">
            <li className="nav-item">
              <button
                className={`nav-link ${pestanaActiva === "componentes" ? "active" : ""}`}
                onClick={() => setPestanaActiva("componentes")}
              >
                Componentes
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link ${pestanaActiva === "pmt" ? "active" : ""}`}
                onClick={() => setPestanaActiva("pmt")}
              >
                PMT
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link ${pestanaActiva === "pernos" ? "active" : ""}`}
                onClick={() => setPestanaActiva("pernos")}
                disabled={true}
              >
                Pernos
              </button>
            </li>
          </ul>

          {pestanaActiva === "componentes" && (
            <FormularioComponentes
              otSeleccionada={otSeleccionada}
              equipoSeleccionado={equipoSeleccionado}
              registros={registros}
              masivo={masivo}
              actualizarDatos={() => acciones.actualizarDatos({ registros, setRegistros, setRegistroEditando, registroEditando, onRegistroExitoso: fetchData })}
              setRegistros={setRegistros}
              registroVacio={acciones.registroVacio}
              setMasivo={setMasivo}
            />
          )}
          {pestanaActiva === "pmt" && (
            <FormularioPMT
              otSeleccionada={otSeleccionada}
              equipoSeleccionado={equipoSeleccionado}
              registros={registros}
              masivo={masivo}
              actualizarDatos={() => acciones.actualizarDatos({ registros, setRegistros, setRegistroEditando, registroEditando, onRegistroExitoso: fetchData })}
              setRegistros={setRegistros}
              registroVacio={acciones.registroVacio}
              setMasivo={setMasivo}
            />
          )}
          {pestanaActiva === "pernos" && (
            <FormularioPernos
              otSeleccionada={otSeleccionada}
              equipoSeleccionado={equipoSeleccionado}
              registros={registros}
              masivo={masivo}
              actualizarDatos={() => acciones.actualizarDatos({ registros, setRegistros, setRegistroEditando, registroEditando, onRegistroExitoso: fetchData })}
              setRegistros={setRegistros}
              registroVacio={acciones.registroVacio}
              setMasivo={setMasivo}
            />
          )}
        </div>
        <div className="card-footer text-muted">
          <AccionesListado
            masivo={masivo}
            registroEditando={registroEditando}
            registrar={() => acciones.registrar({ registros, equipoSeleccionado, setRegistros, setMasivo, onRegistroExitoso: fetchData })}
            actualizarDatos={() => acciones.actualizarDatos({ registros, setRegistros, setRegistroEditando, registroEditando, onRegistroExitoso: fetchData })}
            limpiarCampos={limpiarCampos}
            registros={registros}
            setMasivo={setMasivo}
            setRegistros={setRegistros}
            registroVacio={acciones.registroVacio}
            otSeleccionada={otSeleccionada}
            equipoSeleccionado={equipoSeleccionado}

          />
        </div>
        {equipoSeleccionado ? (
          <>
            {pestanaActiva === "componentes" && (
              <TablaComponentes
                componentesPaginados={componentesPaginados}
                editarDatos={(componente) =>
                  acciones.editarDatos(componente, setMasivo, setRegistroEditando, setRegistros)
                }
                eliminarComponente={acciones.eliminarComponente}
                onDeleteSuccess={fetchData}
              />
            )}
            {pestanaActiva === "pmt" && (
              <TablaPMT
                pmtPaginados={pmtPaginados}
                editarDatos={(pmt) =>
                  acciones.editarDatos(pmt, setMasivo, setRegistroEditando, setRegistros)
                }
                eliminarPMT={acciones.eliminarPMT}
                onDeleteSuccess={fetchData}
              />
            )}
            {pestanaActiva === "pernos" && (
              <TablaPernos
                pernosPaginados={pernosPaginados}
                editarDatos={(pernos) =>
                  acciones.editarDatos(pernos, setMasivo, setRegistroEditando, setRegistros)
                }
                eliminarPernos={acciones.eliminarPernos}
                onDeleteSuccess={fetchData}
              />
            )}
            <PaginacionListado
              paginaActual={paginaActual}
              totalPaginas={totalPaginasListado}
              setPaginaActual={setPaginaActual}
            />
          </>
        ) : (
          <div className="text-center my-3">
            <span className="text-muted">Seleccione una OT y un Equipo para ver el listado asociado</span>
          </div>
        )
        }

      </div>
    </div>
  );
};

export default ListadoMaterial