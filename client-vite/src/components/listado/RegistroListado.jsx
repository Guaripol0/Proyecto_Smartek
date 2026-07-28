import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { api } from '../../context/api'
import 'bootstrap/dist/css/bootstrap.min.css'
import { useParams } from 'react-router-dom'
import AccionesListado from './AccionesListado'
import * as accionesComponente from './componente/FuncionesComponentes'
import * as accionesElectrico from './electrico/FuncionesElectrico'
import * as accionesPMT from './pmt/FuncionesPMT'
import * as accionesPernos from './pernos/FuncionesPernos'
import * as accionesPlanos from './planos/FuncionesPlanos'
import FormularioComponentes from './componente/FormularioComponentes'
import FormularioElectrico from './electrico/FormularioElectrico'
import FormularioPMT from './pmt/FormularioPMT'
import FormularioPernos from './pernos/FormularioPernos'
import FormularioPlanos from './planos/FormularioPlanos'
import TablaComponentes from './componente/TablaComponentes'
import TablaElectrico from './electrico/TablaElectrico'
import TablaPMT from './pmt/TablaPMT'
import TablaPernos from './pernos/TablaPernos'
import TablaPlanos from './planos/TablaPlanos'
import ImportarLDM, { TreeNode } from './listadoexcel/Importarldm';
import '../../css/Tables.css';
import '../../css/Forms.css';


const RegistroListado = ({ estadoRegistro, setEstadoRegistro }) => {
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [equiposDisponibles, setEquiposDisponibles] = useState([]);
  const [pestanaActiva, setPestanaActiva] = useState("ldm");
  const [masivo, setMasivo] = useState(false);
  const [registrando, setRegistrando] = useState(false);
  const [registros, setRegistros] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroConjunto, setFiltroConjunto] = useState("");
  const permiteFiltrarConjunto = ["componentes", "electrico", "pmt", "planos"].includes(pestanaActiva);
  const [conjuntosDisponibles, setConjuntosDisponibles] = useState([]);
  const [componentesTodos, setComponentesTodos] = useState([]);
  const [electricosTodos, setElectricosTodos] = useState([]);
  const [pmtTodos, setPmtTodos] = useState([]);
  const [pernosTodos, setPernosTodos] = useState([]);
  const [planosTodos, setPlanosTodos] = useState([]);
  const [arbolEquipo, setArbolEquipo] = useState(null);

  const acciones =
    pestanaActiva === "componentes"
      ? accionesComponente
      : pestanaActiva === "electrico"
        ? accionesElectrico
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
    setMasivo(false);
  }, [pestanaActiva, acciones.registroVacio]);


  const fetchData = useCallback(async () => {
    if (!estadoRegistro.equipoSeleccionado) return;

    const equipoId = estadoRegistro.equipoSeleccionado.id_equipo;

    try {
      if (pestanaActiva === "componentes") {
        const res = await api.get(`/listado/componentes/${equipoId}/all`);
        setComponentesTodos(res.data);
      } else if (pestanaActiva === "electrico") {
        const res = await api.get(`/listado/electricos/${equipoId}/all`);
        setElectricosTodos(res.data);
      } else if (pestanaActiva === "pmt") {
        const res = await api.get(`/listado/pmt/${equipoId}/all`);
        setPmtTodos(res.data);
      } else if (pestanaActiva === "pernos") {
        const res = await api.get(`/listado/pernos/${equipoId}/all`);
        setPernosTodos(res.data);
      } else if (pestanaActiva === "planos") {
        const res = await api.get(`/listado/planos/${equipoId}/all`);
        setPlanosTodos(res.data);
      }
    } catch (err) {
      console.error("Error al obtener listado:", err);
    }
  }, [estadoRegistro.equipoSeleccionado, pestanaActiva]);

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
      pestanaActiva === "electrico"   ? "electricos"  :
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
  
  const componentesFiltrados = useMemo(() => {
    let datos = componentesTodos;
    
    if (filtroConjunto) {
      datos = datos.filter(c => c.conjunto?.toLowerCase().includes(filtroConjunto.toLowerCase()));
    }
    
    if (busqueda.trim()) {
      const termino = busqueda.toLowerCase();
      datos = datos.filter(c =>
        c.pieza?.toLowerCase().includes(termino) ||
        c.categoria?.toLowerCase().includes(termino) ||
        c.uso?.toLowerCase().includes(termino) ||
        c.material?.toLowerCase().includes(termino) ||
        c.marca?.toLowerCase().includes(termino) ||
        c.conjunto?.toLowerCase().includes(termino)
      );
    }
    
    return datos;
  }, [componentesTodos, filtroConjunto, busqueda]);

  const electricosFiltrados = useMemo(() => {
    let datos = electricosTodos;
    
    if (filtroConjunto) {
      datos = datos.filter(c => c.conjunto?.toLowerCase().includes(filtroConjunto.toLowerCase()));
    }
    
    if (busqueda.trim()) {
      const termino = busqueda.toLowerCase();
      datos = datos.filter(c =>
        c.pieza?.toLowerCase().includes(termino) ||
        c.categoria?.toLowerCase().includes(termino) ||
        c.uso?.toLowerCase().includes(termino) ||
        c.material?.toLowerCase().includes(termino) ||
        c.marca?.toLowerCase().includes(termino) ||
        c.conjunto?.toLowerCase().includes(termino)
      );
    }
    
    return datos;
  }, [electricosTodos, filtroConjunto, busqueda]);


  const pmtFiltrados = useMemo(() => {
    let datos = pmtTodos;
    
    if (filtroConjunto) {
      datos = datos.filter(p => p.conjunto?.toLowerCase().includes(filtroConjunto.toLowerCase()));
    }
    
    if (busqueda.trim()) {
      const termino = busqueda.toLowerCase();
      datos = datos.filter(p =>
        p.marca?.toLowerCase().includes(termino) ||
        p.conjunto?.toLowerCase().includes(termino) ||
        p.plano?.toLowerCase().includes(termino) ||
        p.material?.toLowerCase().includes(termino) ||
        p.caracteristicas?.toLowerCase().includes(termino) ||
        p.proceso?.toLowerCase().includes(termino)
      );
    }
    
    return datos;
  }, [pmtTodos, filtroConjunto, busqueda]);

  const pernosFiltrados = useMemo(() => {
    let datos = pernosTodos;
    
    if (busqueda.trim()) {
      const termino = busqueda.toLowerCase();
      datos = datos.filter(p =>
        p.descripcion?.toLowerCase().includes(termino) ||
        p.tipo?.toLowerCase().includes(termino) ||
        p.calidad?.toLowerCase().includes(termino)
      );
    }
    
    return datos;
  }, [pernosTodos, busqueda]);

  const planosFiltrados = useMemo(() => {
    let datos = planosTodos;
    
    if (filtroConjunto) {
      datos = datos.filter(p => p.conjunto?.toLowerCase().includes(filtroConjunto.toLowerCase()));
    }
    
    if (busqueda.trim()) {
      const termino = busqueda.toLowerCase();
      datos = datos.filter(p =>
        p.plano?.toLowerCase().includes(termino) ||
        p.area?.toLowerCase().includes(termino) ||
        p.componente?.toLowerCase().includes(termino) ||
        p.conjunto?.toLowerCase().includes(termino) ||
        p.descripcion?.toLowerCase().includes(termino)
      );
    }
    
    return datos;
  }, [planosTodos, filtroConjunto, busqueda]);

  const getDatosFiltrados = () => {
    switch (pestanaActiva) {
      case 'componentes': return componentesFiltrados;
      case 'electrico': return electricosFiltrados;
      case 'pmt': return pmtFiltrados;
      case 'pernos': return pernosFiltrados;
      case 'planos': return planosFiltrados;
      default: return [];
    }
  };

  const getTotalDatos = () => {
    switch (pestanaActiva) {
      case 'componentes': return componentesTodos.length;
      case 'electrico': return electricosTodos.length;
      case 'pmt': return pmtTodos.length;
      case 'pernos': return pernosTodos.length;
      case 'planos': return planosTodos.length;
      default: return 0;
    }
  };

  const onRefreshData = useCallback(() => {
    fetchData();
    fetchConjuntos();
    if (estadoRegistro.equipoSeleccionado) {
      api.get(`/listado/arbol/${estadoRegistro.equipoSeleccionado.id_equipo}`)
        .then(res => setArbolEquipo(res.data))
        .catch(() => {});
    }
  }, [fetchData, fetchConjuntos, estadoRegistro.equipoSeleccionado]);

  const tabLabels = {
    ldm: '🌳 Árbol',
    componentes: 'Componentes',
    electrico: 'Eléctrico',
    pmt: 'PMT',
    pernos: 'Pernos',
    planos: 'Planos',
  };

  useEffect(() => {
    if (!estadoRegistro.equipoSeleccionado) { setArbolEquipo(null); return; }
    api.get(`/listado/arbol/${estadoRegistro.equipoSeleccionado.id_equipo}`)
      .then(res => setArbolEquipo(res.data))
      .catch(() => setArbolEquipo(null));
  }, [estadoRegistro.equipoSeleccionado]);

  return (
    <div className="container-fluid py-3">
      <div className="card shadow">
        <div className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
          <h5 className="my-0 font-weight-normal">Registro de Listado</h5>

          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div className="d-flex gap-2 flex-wrap">
              <div className="dropdown">
                <button
                  className="btn btn-secondary dropdown-toggle btn-sm"
                  type="button"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                >
                  {estadoRegistro.otSeleccionada
                    ? `OT: ${estadoRegistro.otSeleccionada.ot}`
                    : 'OTs'}
                </button>
                <ul className="dropdown-menu">
                  {[...otsDisponibles].sort((a, b) => Number(a.ot) - Number(b.ot)).map((ot) => (
                    <li key={ot.id_ot}>
                      <button
                        className="dropdown-item"
                        onClick={() => actualizarOT(ot)}
                      >
                        {ot.ot} - {ot.nombre}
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
                  {[...equiposDisponibles].sort((a, b) => Number(a.nro_equipo) - Number(b.nro_equipo)).map((equipo) => (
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

          <ImportarLDM onImportSuccess={onRefreshData}/>

          <ul className="nav nav-tabs">
            {[ 'ldm', 'componentes', 'electrico', 'pmt', 'pernos', 'planos'].map((key) => (
              <li className="nav-item" key={key}>
                <button
                  className={`nav-link ${pestanaActiva === key ? "active" : ""}`}
                  onClick={() => setPestanaActiva(key)}
                >
                  {tabLabels[key]}
                </button>
              </li>
            ))}
          </ul>

          {pestanaActiva === "componentes" && (
            <FormularioComponentes {...formularioProps()} />
          )}
          {pestanaActiva === "electrico" && (
            <FormularioElectrico {...formularioProps()} />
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

        {/* Footer con acciones de registro — solo en pestañas que no son LDM */}
        {pestanaActiva !== "ldm" && (
          <div className="card-footer text-muted">
            <AccionesListado
              masivo={masivo}
              registrar={async () => {
                setRegistrando(true);
                try {
                  await acciones.registrar({
                    registros,
                    equipoSeleccionado: estadoRegistro.equipoSeleccionado,
                    setRegistros,
                    setMasivo,
                    onRegistroExitoso: onRefreshData
                  });
                } finally {
                  setRegistrando(false);
                }
              }}
              registros={registros}
              setMasivo={setMasivo}
              setRegistros={setRegistros}
              registroVacio={acciones.registroVacio}
              otSeleccionada={estadoRegistro.otSeleccionada}
              equipoSeleccionado={estadoRegistro.equipoSeleccionado}
              registrando={registrando}
            />
          </div>
        )}

        {/* Pestaña LDM: árbol del equipo */}
        {pestanaActiva === "ldm" && estadoRegistro.equipoSeleccionado && (
          <div className="px-3 py-3">
            {!arbolEquipo?.arbol ? (
              <div className="text-center my-4 text-muted">
                <i className="bi bi-tree fs-3 d-block mb-2"></i>
                <p className="mb-1">Este equipo no tiene un árbol LDM importado aún.</p>
                <p style={{ fontSize: '0.85rem' }}>
                  Usa el botón <strong>Importar LDM desde Excel</strong> para generarlo.
                </p>
              </div>
            ) : (
              <>
                <div className="d-flex align-items-center gap-2 mb-3">
                  <span className="badge bg-success">LDM importado</span>
                  <span className="text-muted" style={{ fontSize: '0.82rem' }}>
                    Equipo {arbolEquipo.nro_equipo} — {arbolEquipo.nombre_equipo}
                  </span>
                </div>
                <div style={{ fontFamily: 'monospace', maxHeight: '60vh', overflowY: 'auto', border: '1px solid #dee2e6', borderRadius: 6, padding: '12px 16px', background: '#fafafa' }}>
                  <TreeNode
                    node={{ ...arbolEquipo.arbol, label: `A0 - ${arbolEquipo.nombre_equipo}` }}
                    depth={0}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* Tablas de listado — solo en pestañas que no son LDM */}
        {pestanaActiva !== "ldm" && estadoRegistro.equipoSeleccionado && (
          <>
            <div className="px-3 pb-2">
              <div className="row align-items-center">
                <div className="col-md-6">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Buscar..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                  />
                </div>
                <div className="col-md-6 text-md-end mt-2 mt-md-0">
                  <small className="text-muted">
                    Mostrando {getDatosFiltrados().length} de {getTotalDatos()} registros
                  </small>
                </div>
              </div>
            </div>
            {pestanaActiva === "componentes" && (
              <TablaComponentes
                componentesPaginados={componentesFiltrados}
                eliminarComponente={acciones.eliminarComponente}
                onDeleteSuccess={onRefreshData}
              />
            )}
            {pestanaActiva === "electrico" && (
              <TablaElectrico
                electricosPaginados={electricosFiltrados}
                eliminarElectrico={acciones.eliminarElectrico}
                onDeleteSuccess={onRefreshData}
              />
            )}
            {pestanaActiva === "pmt" && (
              <TablaPMT
                pmtPaginados={pmtFiltrados}
                eliminarPMT={acciones.eliminarPMT}
                onDeleteSuccess={onRefreshData}
              />
            )}
            {pestanaActiva === "pernos" && (
              <TablaPernos
                pernosPaginados={pernosFiltrados}
                eliminarPernos={acciones.eliminarPernos}
                onDeleteSuccess={onRefreshData}
              />
            )}
            {pestanaActiva === "planos" && (
              <TablaPlanos
                planosPaginados={planosFiltrados}
                eliminarPlano={acciones.eliminarPlano}
                onDeleteSuccess={onRefreshData}
              />
            )}
          </>
        )}

        {/* Mensaje cuando no hay equipo seleccionado — aplica a todas las pestañas */}
        {!estadoRegistro.equipoSeleccionado && (
          <div className="text-center my-3">
            <span className="text-muted">Seleccione una OT y un Equipo para ver el listado asociado</span>
          </div>
        )}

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