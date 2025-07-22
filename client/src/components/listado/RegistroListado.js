import React, { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import 'bootstrap/dist/css/bootstrap.min.css'
import { useParams } from 'react-router-dom'
import AccionesListado from './AccionesListado'
import * as accionesComponente from './componente/FuncionesComponentes'
import * as accionesPMT from './pmt/FuncionesPMT'
import * as accionesPernos from './pernos/FuncionesPernos'
import * as accionesPlanos from './planos/FuncionesPlanos'
import FormularioComponentes from './componente/FormularioComponentes'
import FormularioPMT from './pmt/FormularioPMT'
import FormularioPernos from './pernos/FormularioPernos'
import FormularioPlanos from './planos/FormularioPlanos'
import TablaComponentes from './componente/TablaComponentes'
import TablaPMT from './pmt/TablaPMT'
import TablaPernos from './pernos/TablaPernos'
import TablaPlanos from './planos/TablaPlanos'
import PaginacionListado from './PaginacionListado'


const RegistroListado = () => {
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
  const [pernosPaginados, setPernosPaginados] = useState([]);
  const [planosPaginados, setPlanosPaginados] = useState([]);
  const [totalPaginasListado, setTotalPaginasListado] = useState(1);
  const [paginaActual, setPaginaActual] = useState(1);
  const [limite] = useState(10);
  const [reverseSort, setReverseSort] = useState(true);
  const [pmtTotalData, setPmtTotalData] = useState([]);

  const acciones =
    pestanaActiva === "componentes"
      ? accionesComponente
      : pestanaActiva === "pmt"
        ? accionesPMT
        : pestanaActiva === "pernos"
          ? accionesPernos
          : accionesPlanos;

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
          : pestanaActiva === "pernos"
            ? `pernos/${equipoSeleccionado.id_equipo}/paged`
            : `planos/${equipoSeleccionado.id_equipo}/paged`;
  
    try {
      const res = await axios.get(`http://localhost:3001/listado/${endpoint}?page=1&limit=10000`); // límite alto para traer todo
  
      if (pestanaActiva === "componentes") {
        setComponentesPaginados(res.data.data);
        setTotalPaginasListado(res.data.totalPages);
      } else if (pestanaActiva === "pmt") {
        setPmtTotalData(res.data.data); // ✅ guardas toda la data PMT
        const totalPaginas = Math.ceil(res.data.data.length / limite);
        setTotalPaginasListado(totalPaginas);
      } else if (pestanaActiva === "pernos") {
        setPernosPaginados(res.data.data);
        setTotalPaginasListado(res.data.totalPages);
      } else if (pestanaActiva === "planos") {
        setPlanosPaginados(res.data.data);
        setTotalPaginasListado(res.data.totalPages);
      }
    } catch (err) {
      console.error("Error al obtener listado paginado:", err);
    }
  }, [equipoSeleccionado, pestanaActiva, limite]);
  

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const pmtOrdenado = [...pmtTotalData].sort((a, b) => {
    const listoA = a.listo ? 1 : 0;
    const listoB = b.listo ? 1 : 0;
    return reverseSort ? listoB - listoA : listoA - listoB;
  });
  
  const pmtPaginados = pmtOrdenado.slice((paginaActual - 1) * limite, paginaActual * limite);
  

  return (
    <div className="container">
      <div className="card text-center">
        <div className="card-header">
          <h5 className="card-title">Registro de Listado de Materiales</h5>
        </div>
        <div className="card-body">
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
              >
                Pernos
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link ${pestanaActiva === "planos" ? "active" : ""}`}
                onClick={() => setPestanaActiva("planos")}
              >
                Planos
              </button>
            </li>
          </ul>

          {pestanaActiva === "componentes" && (
            <FormularioComponentes
              otSeleccionada={otSeleccionada}
              equipoSeleccionado={equipoSeleccionado}
              registros={registros}
              masivo={masivo}
              actualizarCampo={(index, campo, value) => acciones.actualizarCampo(index, campo, value, setRegistros)}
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
              actualizarCampo={(index, campo, value) => acciones.actualizarCampo(index, campo, value, setRegistros)}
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
              actualizarCampo={(index, campo, value) => acciones.actualizarCampo(index, campo, value, setRegistros)}
              setRegistros={setRegistros}
              registroVacio={acciones.registroVacio}
              setMasivo={setMasivo}
            />
          )}
          {pestanaActiva === "planos" && (
            <FormularioPlanos
              otSeleccionada={otSeleccionada}
              equipoSeleccionado={equipoSeleccionado}
              registros={registros}
              masivo={masivo}
              actualizarCampo={(index, campo, value) => acciones.actualizarCampo(index, campo, value, setRegistros)}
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
            actualizarDatos={() => acciones.actualizarDatos(registros, setRegistros, setRegistroEditando, registroEditando, fetchData)}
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
                reverseSort={reverseSort}
                setReverseSort={setReverseSort}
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
            {pestanaActiva === "planos" && (
              <TablaPlanos
                planosPaginados={planosPaginados}
                editarDatos={(planos) =>
                  acciones.editarDatos(planos, setMasivo, setRegistroEditando, setRegistros)
                }
                eliminarPlano={acciones.eliminarPlano}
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

export default RegistroListado