import React, { useState, useEffect, useCallback } from 'react'
import { api } from '../../context/api'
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
import '../../css/Tables.css';
import '../../css/Forms.css';


const RegistroListado = ({ estadoRegistro, setEstadoRegistro }) => {
  //seleccion de ot y equipo
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [equiposDisponibles, setEquiposDisponibles] = useState([]);
  //control pestañas y registros
  const [pestanaActiva, setPestanaActiva] = useState("componentes");
  const [masivo, setMasivo] = useState(false);
  const [registros, setRegistros] = useState([]);
  const [registroEditando, setRegistroEditando] = useState(null);
  //filtro conjunto
  const [filtroConjunto, setFiltroConjunto] = useState("");
  const permiteFiltrarConjunto = ["componentes", "pmt", "planos"].includes(pestanaActiva);
  const [conjuntosDisponibles, setConjuntosDisponibles] = useState([]);
  //paginacion
  const [componentesPaginados, setComponentesPaginados] = useState([]);
  const [pernosPaginados, setPernosPaginados] = useState([]);
  const [planosPaginados, setPlanosPaginados] = useState([]);
  const [pmtPaginados, setPmtPaginados] = useState([]);
  const [totalPaginasListado, setTotalPaginasListado] = useState(1);
  const [paginaActual, setPaginaActual] = useState(1);
  const [limite] = useState(10);

  const acciones =
    pestanaActiva === "componentes"
      ? accionesComponente
      : pestanaActiva === "pmt"
        ? accionesPMT
        : pestanaActiva === "pernos"
          ? accionesPernos
          : accionesPlanos;

  const { id_ot, id_equipo } = useParams();

  const actualizarOT = useCallback((ot) => {
    setEstadoRegistro(prev => ({ ...prev, otSeleccionada: ot, equipoSeleccionado: null }));
  }, [setEstadoRegistro]);

  const actualizarEquipo = useCallback((equipo) => {
    setEstadoRegistro(prev => ({ ...prev, equipoSeleccionado: equipo }));
  }, [setEstadoRegistro]);


  useEffect(() => {
    api.get("/ot/activas")
      .then(res => {
        setOtsDisponibles(res.data);
        const ot = res.data.find(o => o.id_ot === parseInt(id_ot));
        if (ot) actualizarOT(ot);
      })
      .catch(err => console.error("Error al cargar OTs", err));
  }, [id_ot, actualizarOT]);

  useEffect(() => {
    if (estadoRegistro.otSeleccionada) {
      api.get(`/equipo/ot/${estadoRegistro.otSeleccionada.id_ot}`)
        .then(res => {
          setEquiposDisponibles(res.data);

          // Prioridad: equipo en URL → equipo ya seleccionado → ninguno
          const equipoDesdeURL = res.data.find(e => e.id_equipo === parseInt(id_equipo));
          let equipoSeleccionadoFinal = null;
          if (equipoDesdeURL) {
            equipoSeleccionadoFinal = equipoDesdeURL;
          } else if (estadoRegistro.equipoSeleccionado) {
            const equipoAunValido = res.data.find(e => e.id_equipo === estadoRegistro.equipoSeleccionado.id_equipo);
            if (equipoAunValido) {
              equipoSeleccionadoFinal = equipoAunValido;
            }
          }
          if (
            !estadoRegistro.equipoSeleccionado ||
            equipoSeleccionadoFinal?.id_equipo !== estadoRegistro.equipoSeleccionado.id_equipo
          ) {
            // Solo si cambia realmente el equipo
            actualizarEquipo(equipoSeleccionadoFinal);
            setFiltroConjunto("");
          }
        })
        .catch(err => console.error("Error al cargar equipos", err));
    } else {
      setEquiposDisponibles([]);
      actualizarEquipo(null);
    }
  }, [estadoRegistro.otSeleccionada, id_equipo, estadoRegistro.equipoSeleccionado, actualizarEquipo]);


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
    if (!estadoRegistro.equipoSeleccionado) return;

    const endpoint =
      pestanaActiva === "componentes"
        ? `componentes/${estadoRegistro.equipoSeleccionado.id_equipo}/paged`
        : pestanaActiva === "pmt"
          ? `pmt/${estadoRegistro.equipoSeleccionado.id_equipo}/paged`
          : pestanaActiva === "pernos"
            ? `pernos/${estadoRegistro.equipoSeleccionado.id_equipo}/paged`
            : `planos/${estadoRegistro.equipoSeleccionado.id_equipo}/paged`;

    try {
      const conjuntoParam = filtroConjunto ? `&conjunto=${encodeURIComponent(filtroConjunto)}` : '';
      const res = await api.get(`/listado/${endpoint}?page=${paginaActual}&limit=${limite}${conjuntoParam}`);
      if (pestanaActiva === "componentes") {
        setComponentesPaginados(res.data.data);
        setTotalPaginasListado(res.data.totalPages);
      } else if (pestanaActiva === "pmt") {
        setPmtPaginados(res.data.data);
        setTotalPaginasListado(res.data.totalPages);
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
  }, [estadoRegistro.equipoSeleccionado, pestanaActiva, paginaActual, limite, filtroConjunto]);



  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const fetchConjuntos = useCallback(async () => {
    if (!estadoRegistro.equipoSeleccionado || !permiteFiltrarConjunto) {
      setConjuntosDisponibles([]);
      return;
    }
    const endpoint =
      pestanaActiva === "componentes" ? "componentes" :
      pestanaActiva === "pmt"         ? "pmt"         :
      pestanaActiva === "planos"      ? "planos"      : null;
    if (!endpoint) return;
  
    try {
      const res = await api.get(`/listado/${endpoint}/${estadoRegistro.equipoSeleccionado.id_equipo}/conjuntos`);
      setConjuntosDisponibles(res.data || []);
    } catch (err) {
      console.error("Error al obtener conjuntos únicos:", err);
      setConjuntosDisponibles([]);
    }
  }, [estadoRegistro.equipoSeleccionado, pestanaActiva, permiteFiltrarConjunto]);
  
  useEffect(() => { fetchConjuntos(); }, [fetchConjuntos]);
  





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
                  className="btn btn-secondary dropdown-toggle btn-sm"
                  type="button"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                >
                  {estadoRegistro.otSeleccionada ? `OT: ${estadoRegistro.otSeleccionada.ot}` : 'OTs'}
                </button>
                <ul className="dropdown-menu">
                  {otsDisponibles.map((ot) => (
                    <li key={ot.id_ot}>
                      <button className="dropdown-item" onClick={() => actualizarOT(ot)}>
                        OT {ot.ot}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="dropdown">
                <button
                  className="btn btn-secondary dropdown-toggle btn-sm"
                  type="button"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                  disabled={!estadoRegistro.otSeleccionada}
                >
                  {estadoRegistro.equipoSeleccionado
                    ? `Equipo: ${estadoRegistro.equipoSeleccionado.nro_equipo}`
                    : 'Equipos'}
                </button>
                <ul className="dropdown-menu">
                  {equiposDisponibles.map((equipo) => (
                    <li key={equipo.id_equipo}>
                      <button
                        className="dropdown-item"
                        onClick={() => actualizarEquipo(equipo)}
                      >
                        {equipo.nro_equipo} - {equipo.nombre_equipo}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              {permiteFiltrarConjunto && (
                <div className="dropdown">
                  <button
                    className="btn btn-secondary dropdown-toggle btn-sm"
                    type="button"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                    disabled={!estadoRegistro.equipoSeleccionado}
                  >
                    {filtroConjunto ? `Conjunto: ${filtroConjunto}` : 'Conjuntos'}
                  </button>
                  <ul className="dropdown-menu">
                    <li>
                      <button className="dropdown-item" onClick={() => setFiltroConjunto("")}>
                        Todos
                      </button>
                    </li>
                    {conjuntosDisponibles.map((conj, idx) => (
                      <li key={idx}>
                        <button
                          className="dropdown-item"
                          onClick={() => setFiltroConjunto(conj)}
                        >
                          {conj}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
          <ul className="nav nav-tabs">
            {['componentes', 'pmt', 'pernos', 'planos'].map((key) => (
              <li className="nav-item" key={key}>
                <button
                  className={`nav-link ${pestanaActiva === key ? "active" : ""}`}
                  onClick={() => setPestanaActiva(key)}
                >
                  {key.charAt(0).toUpperCase() + key.slice(1)}
                </button>
              </li>
            ))}
          </ul>

          {pestanaActiva === "componentes" && (
            <FormularioComponentes {...formularioProps()} />
          )}
          {pestanaActiva === "pmt" && (
            <FormularioPMT {...formularioProps()} />
          )}
          {pestanaActiva === "pernos" && (
            <FormularioPernos {...formularioProps()} />
          )}
          {pestanaActiva === "planos" && (
            <FormularioPlanos {...formularioProps()} />
          )}
        </div>
        <div className="card-footer text-muted">
          <AccionesListado
            masivo={masivo}
            registroEditando={registroEditando}
            registrar={() => acciones.registrar({ registros, equipoSeleccionado: estadoRegistro.equipoSeleccionado, setRegistros, setMasivo,
            onRegistroExitoso: async () => {
              await fetchData();
              await fetchConjuntos();
            } })}
            actualizarDatos={() => acciones.actualizarDatos(registros, setRegistros, setRegistroEditando, registroEditando,
              async () => {
                await fetchData();
                await fetchConjuntos();   // ← aquí refrescas el dropdown
              })}
            limpiarCampos={limpiarCampos}
            registros={registros}
            setMasivo={setMasivo}
            setRegistros={setRegistros}
            registroVacio={acciones.registroVacio}
            otSeleccionada={estadoRegistro.otSeleccionada}
            equipoSeleccionado={estadoRegistro.equipoSeleccionado}
          />
        </div>
        {estadoRegistro.equipoSeleccionado ? (
          <>
            {pestanaActiva === "componentes" && (
              <TablaComponentes
                componentesPaginados={componentesPaginados}
                editarDatos={(componente) =>
                  acciones.editarDatos(componente, setMasivo, setRegistroEditando, setRegistros)
                }
                eliminarComponente={acciones.eliminarComponente}
                onDeleteSuccess={async () => {
                  await fetchData();
                  await fetchConjuntos();
                }}              />
            )}
            {pestanaActiva === "pmt" && (
              <TablaPMT
                pmtPaginados={pmtPaginados}
                editarDatos={(pmt) =>
                  acciones.editarDatos(pmt, setMasivo, setRegistroEditando, setRegistros)
                }
                eliminarPMT={acciones.eliminarPMT}
                onDeleteSuccess={async () => {
                  await fetchData();
                  await fetchConjuntos();
                }}              />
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
                onDeleteSuccess={async () => {
                  await fetchData();
                  await fetchConjuntos();
                }}              />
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
  function formularioProps() {
    return {
      otSeleccionada: estadoRegistro.otSeleccionada,
      equipoSeleccionado: estadoRegistro.equipoSeleccionado,
      registros,
      masivo,
      actualizarCampo: (index, campo, value) => acciones.actualizarCampo(index, campo, value, setRegistros),
      setRegistros,
      registroVacio: acciones.registroVacio,
      setMasivo
    };
  }
};

export default RegistroListado