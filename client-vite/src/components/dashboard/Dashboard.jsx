import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { api } from '../../context/api';
import Swal from 'sweetalert2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const COLORES_EQUIPOS = [
  { bg: 'rgba(54, 162, 235, 0.7)', border: 'rgba(54, 162, 235, 1)' },
  { bg: 'rgba(255, 99, 132, 0.7)', border: 'rgba(255, 99, 132, 1)' },
  { bg: 'rgba(75, 192, 192, 0.7)', border: 'rgba(75, 192, 192, 1)' },
  { bg: 'rgba(255, 159, 64, 0.7)', border: 'rgba(255, 159, 64, 1)' },
  { bg: 'rgba(153, 102, 255, 0.7)', border: 'rgba(153, 102, 255, 1)' },
  { bg: 'rgba(255, 205, 86, 0.7)', border: 'rgba(255, 205, 86, 1)' },
  { bg: 'rgba(201, 203, 207, 0.7)', border: 'rgba(201, 203, 207, 1)' },
  { bg: 'rgba(0, 128, 128, 0.7)', border: 'rgba(0, 128, 128, 1)' },
];

const Dashboard = () => {
  const location = useLocation();
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [selecciones, setSelecciones] = useState([{ ot: null, equiposOT: [], equiposSeleccionados: [] }]);
  
  const [datosReporte, setDatosReporte] = useState([]);
  const [totalesOT, setTotalesOT] = useState({});
  const [loading, setLoading] = useState(false);

  const [valoresManuales, setValoresManuales] = useState({});

  // Cargar OTs disponibles
  useEffect(() => {
    api.get('/ot/activas')
      .then(res => {
        setOtsDisponibles(res.data);
      })
      .catch(err => console.error('Error cargando OTs:', err));
  }, []);

  // Cargar valores manuales desde el backend
  const cargarValoresManuales = useCallback(async (equipoIds) => {
    if (!equipoIds || equipoIds.length === 0) return {};
    
    try {
      const ids = equipoIds.join(',');
      const res = await api.get(`/avance-manual/equipos?equipos=${ids}`);
      return res.data || {};
    } catch (error) {
      console.error('Error cargando valores manuales:', error);
      return {};
    }
  }, []);

  // Guardar valor manual en el backend
  const guardarValorManual = useCallback(async (idEquipo, estructura, integracion, electrico) => {
    try {
      await api.put(`/avance-manual/equipo/${idEquipo}`, {
        estructura,
        integracion,
        electrico
      });
    } catch (error) {
      console.error('Error guardando valor manual:', error);
    }
  }, []);

  // Manejar navegación desde el modal con equipo preseleccionado
  useEffect(() => {
    const state = location.state;
    if (state?.otPreseleccionada && state?.equipoPreseleccionado) {
      const { otPreseleccionada, equipoPreseleccionado } = state;
      
      const preseleccionar = async () => {
        try {
          const res = await api.get(`/equipo/ot/${otPreseleccionada.id_ot}`);
          const equiposOT = res.data || [];
          
          const equipoEncontrado = equiposOT.find(e => e.id_equipo === equipoPreseleccionado.id_equipo);
          
          if (equipoEncontrado) {
            setSelecciones([{
              ot: otPreseleccionada,
              equiposOT: equiposOT,
              equiposSeleccionados: [equipoEncontrado]
            }]);
            
            setLoading(true);
            const resReporte = await api.get(`/reportes/avance-equipos?equipos=${equipoEncontrado.id_equipo}`);
            setDatosReporte(resReporte.data.equipos || resReporte.data);
            setTotalesOT(resReporte.data.totalesOT || {});
            
            // Cargar valores manuales desde el backend
            const manuales = await cargarValoresManuales([equipoEncontrado.id_equipo]);
            setValoresManuales(manuales);
            setLoading(false);
          }
        } catch (error) {
          console.error('Error preseleccionando equipo:', error);
          setLoading(false);
        }
      };
      
      preseleccionar();
      window.history.replaceState({}, document.title);
    }
  }, [location.state, cargarValoresManuales]);

  const handleOtChange = async (index, ot) => {
    const nuevasSelecciones = [...selecciones];
    nuevasSelecciones[index] = { 
      ot, 
      equiposOT: [], 
      equiposSeleccionados: [] 
    };
    setSelecciones(nuevasSelecciones);

    if (ot) {
      try {
        const res = await api.get(`/equipo/ot/${ot.id_ot}`);
        const updated = [...nuevasSelecciones];
        updated[index].equiposOT = res.data || [];
        setSelecciones(updated);
      } catch (err) {
        console.error('Error cargando equipos:', err);
      }
    }
  };

  const toggleEquipo = (index, equipo) => {
    setSelecciones(prev => {
      const updated = [...prev];
      const existe = updated[index].equiposSeleccionados.find(e => e.id_equipo === equipo.id_equipo);
      if (existe) {
        updated[index].equiposSeleccionados = updated[index].equiposSeleccionados.filter(e => e.id_equipo !== equipo.id_equipo);
      } else {
        updated[index].equiposSeleccionados = [...updated[index].equiposSeleccionados, equipo];
      }
      return updated;
    });
  };

  const seleccionarTodos = (index) => {
    setSelecciones(prev => {
      const updated = [...prev];
      if (updated[index].equiposSeleccionados.length === updated[index].equiposOT.length) {
        updated[index].equiposSeleccionados = [];
      } else {
        updated[index].equiposSeleccionados = [...updated[index].equiposOT];
      }
      return updated;
    });
  };

  const agregarOT = () => {
    setSelecciones(prev => [...prev, { ot: null, equiposOT: [], equiposSeleccionados: [] }]);
  };

  const eliminarOT = (index) => {
    if (selecciones.length === 1) return;
    setSelecciones(prev => prev.filter((_, i) => i !== index));
  };

  const totalEquiposSeleccionados = selecciones.reduce((acc, s) => acc + s.equiposSeleccionados.length, 0);

  const generarReporte = async () => {
    if (totalEquiposSeleccionados === 0) {
      Swal.fire('Atención', 'Debe seleccionar al menos un equipo', 'warning');
      return;
    }

    setLoading(true);
    try {
      const todosLosIds = selecciones
        .flatMap(s => s.equiposSeleccionados.map(e => e.id_equipo));
      
      const ids = todosLosIds.join(',');
      const res = await api.get(`/reportes/avance-equipos?equipos=${ids}`);
      
      setDatosReporte(res.data.equipos || res.data);
      setTotalesOT(res.data.totalesOT || {});
      
      // Cargar valores manuales desde el backend
      const manuales = await cargarValoresManuales(todosLosIds);
      setValoresManuales(manuales);
    } catch (error) {
      console.error('Error generando reporte:', error);
      Swal.fire('Error', 'No se pudo generar el reporte', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Actualizar valor manual localmente y en el backend
  const actualizarManual = useCallback(async (idEquipo, campo, valor) => {
    const valorNumerico = Math.min(100, Math.max(0, parseFloat(valor) || 0));
    
    // Actualizar estado local inmediatamente para UI responsiva
    setValoresManuales(prev => {
      const nuevosValores = {
        ...prev,
        [idEquipo]: {
          ...(prev[idEquipo] || { estructura: 0, integracion: 0, electrico: 0 }),
          [campo]: valorNumerico
        }
      };
      
      // Guardar en backend (con los valores actualizados)
      const datosEquipo = nuevosValores[idEquipo];
      guardarValorManual(
        idEquipo, 
        datosEquipo.estructura, 
        datosEquipo.integracion, 
        datosEquipo.electrico
      );
      
      return nuevosValores;
    });
  }, [guardarValorManual]);

  // Calcular fabricación incluyendo valores manuales
  const calcularFabricacion = useCallback((equipo) => {
    const manuales = valoresManuales[equipo.id_equipo] || { estructura: 0, integracion: 0, electrico: 0 };
    const pmt = equipo.fabricacion.pmt.total;
    const estructura = parseFloat(manuales.estructura) || 0;
    const mh = equipo.fabricacion.mh;
    const integracion = parseFloat(manuales.integracion) || 0;
    const electrico = parseFloat(manuales.electrico) || 0;
    
    return ((pmt + estructura + mh + integracion + electrico) / 5).toFixed(1);
  }, [valoresManuales]);

  // Calcular general incluyendo valores manuales
  const calcularGeneral = useCallback((equipo) => {
    const fabricacion = parseFloat(calcularFabricacion(equipo));
    const compras = equipo.compras.total;
    return ((fabricacion + compras) / 2).toFixed(1);
  }, [calcularFabricacion]);

  const datosAgrupadosPorOT = useMemo(() => {
    const grupos = {};
    datosReporte.forEach(equipo => {
      const key = equipo.id_ot || equipo.ot;
      if (!grupos[key]) {
        grupos[key] = {
          id_ot: equipo.id_ot,
          ot: equipo.ot,
          nombre_ot: equipo.nombre_ot,
          equipos: []
        };
      }
      grupos[key].equipos.push(equipo);
    });
    return Object.values(grupos);
  }, [datosReporte]);

  // Recalcular totales de OT incluyendo valores manuales
  const totalesOTRecalculados = useMemo(() => {
    const recalculados = {};
    
    datosAgrupadosPorOT.forEach(grupo => {
      const equiposDelGrupo = grupo.equipos;
      const n = equiposDelGrupo.length;
      
      if (n === 0) return;
      
      let sumaFab = 0;
      let sumaCompras = 0;
      
      equiposDelGrupo.forEach(eq => {
        sumaFab += parseFloat(calcularFabricacion(eq));
        sumaCompras += eq.compras.total;
      });
      
      const fabricacion = sumaFab / n;
      const compras = sumaCompras / n;
      const general = (fabricacion + compras) / 2;
      
      const totalEquiposOT = totalesOT[grupo.id_ot]?.totalEquipos || n;
      
      recalculados[grupo.id_ot] = {
        avanceGeneral: parseFloat(general.toFixed(1)),
        fabricacion: parseFloat(fabricacion.toFixed(1)),
        compras: parseFloat(compras.toFixed(1)),
        totalEquipos: totalEquiposOT,
        equiposSeleccionados: n
      };
    });
    
    return recalculados;
  }, [datosAgrupadosPorOT, totalesOT, calcularFabricacion]);

  const calcularPromediosSeleccionados = (equiposSeleccionados) => {
    if (equiposSeleccionados.length === 0) return null;

    const sumaFab = equiposSeleccionados.reduce((acc, eq) => acc + parseFloat(calcularFabricacion(eq)), 0);
    const sumaCompras = equiposSeleccionados.reduce((acc, eq) => acc + eq.compras.total, 0);

    const n = equiposSeleccionados.length;
    return {
      fabricacion: (sumaFab / n).toFixed(1),
      compras: (sumaCompras / n).toFixed(1),
      general: ((sumaFab / n + sumaCompras / n) / 2).toFixed(1),
    };
  };

  const calcularPromediosGlobal = useCallback(() => {
    if (datosReporte.length === 0) return null;
    if (datosReporte.length === 1) return null;

    const sumaFab = datosReporte.reduce((acc, eq) => acc + parseFloat(calcularFabricacion(eq)), 0);
    const sumaCompras = datosReporte.reduce((acc, eq) => acc + eq.compras.total, 0);

    const n = datosReporte.length;
    return {
      fabricacion: (sumaFab / n).toFixed(1),
      compras: (sumaCompras / n).toFixed(1),
      general: ((sumaFab / n + sumaCompras / n) / 2).toFixed(1),
    };
  }, [datosReporte, calcularFabricacion]);

  const promediosGlobal = calcularPromediosGlobal();

  const getNombreOT = (ot) => {
    if (!ot) return '';
    return ot.nombre || ot.nombre_ot || ot.name || ot.descripcion || '';
  };


  return (
    <div className="container mt-3">
      <h4 className="mb-4">Reportes de Avance</h4>

      <div className="card mb-4">
        <div className="card-body">
          {selecciones.map((seleccion, index) => (
            <div key={index} className={`row g-3 align-items-end ${index > 0 ? 'mt-2 pt-3 border-top' : ''}`}>
              <div className="col-md-4">
                <label className="form-label fw-semibold">
                  Orden de Trabajo {selecciones.length > 1 && `#${index + 1}`}
                </label>
                <div className="dropdown">
                  <button
                    className="btn btn-outline-secondary dropdown-toggle w-100 text-start"
                    type="button"
                    data-bs-toggle="dropdown"
                  >
                    {seleccion.ot 
                      ? `OT ${seleccion.ot.ot} - ${getNombreOT(seleccion.ot)}` 
                      : 'Seleccione una OT'}
                  </button>
                  <ul className="dropdown-menu w-100" style={{ maxHeight: '250px', overflowY: 'auto' }}>
                    {otsDisponibles.map(ot => (
                      <li key={ot.id_ot}>
                        <button
                          className="dropdown-item"
                          onClick={() => handleOtChange(index, ot)}
                        >
                          OT {ot.ot} - {getNombreOT(ot)}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="col-md-5">
                <label className="form-label fw-semibold">
                  Equipos 
                  {seleccion.equiposSeleccionados.length > 0 && (
                    <span className="badge bg-primary ms-2">{seleccion.equiposSeleccionados.length} seleccionados</span>
                  )}
                </label>
                <div className="dropdown">
                  <button
                    className="btn btn-outline-secondary dropdown-toggle w-100 text-start"
                    type="button"
                    data-bs-toggle="dropdown"
                    disabled={!seleccion.ot}
                  >
                    {seleccion.equiposSeleccionados.length === 0 
                      ? 'Seleccione equipos' 
                      : seleccion.equiposSeleccionados.length === 1
                        ? `${seleccion.equiposSeleccionados[0].nro_equipo} - ${seleccion.equiposSeleccionados[0].nombre_equipo}`
                        : `${seleccion.equiposSeleccionados.length} equipos seleccionados`
                    }
                  </button>
                  <ul className="dropdown-menu w-100" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                    <li>
                      <button 
                        className="dropdown-item fw-semibold border-bottom"
                        onClick={() => seleccionarTodos(index)}
                      >
                        {seleccion.equiposSeleccionados.length === seleccion.equiposOT.length 
                          ? '✓ Deseleccionar todos' 
                          : 'Seleccionar todos'}
                      </button>
                    </li>
                    {seleccion.equiposOT.map(eq => (
                      <li key={eq.id_equipo}>
                        <button
                          className={`dropdown-item d-flex align-items-center ${
                            seleccion.equiposSeleccionados.find(e => e.id_equipo === eq.id_equipo) ? 'active' : ''
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleEquipo(index, eq);
                          }}
                        >
                          <input
                            type="checkbox"
                            className="form-check-input me-2"
                            checked={!!seleccion.equiposSeleccionados.find(e => e.id_equipo === eq.id_equipo)}
                            onChange={() => {}}
                          />
                          {eq.nro_equipo} - {eq.nombre_equipo}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="col-md-3 d-flex gap-2">
                {index === 0 ? (
                  <>
                    <button
                      className="btn btn-outline-secondary"
                      onClick={agregarOT}
                      title="Agregar otra OT"
                    >
                      <i className="bi bi-plus-lg"></i>
                    </button>
                    <button
                      className="btn btn-primary flex-grow-1"
                      onClick={generarReporte}
                      disabled={loading || totalEquiposSeleccionados === 0}
                    >
                      {loading ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-2"></span>
                          Generando...
                        </>
                      ) : (
                        <>
                          <i className="bi bi-bar-chart-fill me-2"></i>
                          Generar Reporte
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  <button
                    className="btn btn-outline-danger"
                    onClick={() => eliminarOT(index)}
                    title="Eliminar esta OT"
                  >
                    <i className="bi bi-trash"></i>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {promediosGlobal && datosAgrupadosPorOT.length > 0 && (
        <div className="card mb-4 border-primary">
          <div className="card-header bg-primary text-white">
            <h5 className="mb-0">
              Resumen Global - {datosReporte.length} Equipos en {datosAgrupadosPorOT.length} OT{datosAgrupadosPorOT.length > 1 ? 's' : ''}
            </h5>
          </div>
          <div className="card-body">
            <div className="row g-3">
              <div className="col-md-4">
                <div className="text-center">
                  <h6 className="text-muted">% Avance General</h6>
                  <h2 className={`mb-0 ${parseFloat(promediosGlobal.general) >= 70 ? 'text-success' : parseFloat(promediosGlobal.general) >= 40 ? 'text-warning' : 'text-danger'}`}>
                    {promediosGlobal.general}%
                  </h2>
                  <div className="progress mt-2" style={{ height: '10px' }}>
                    <div 
                      className={`progress-bar ${parseFloat(promediosGlobal.general) >= 70 ? 'bg-success' : parseFloat(promediosGlobal.general) >= 40 ? 'bg-warning' : 'bg-danger'}`}
                      style={{ width: `${promediosGlobal.general}%` }}
                    ></div>
                  </div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="text-center">
                  <h6 className="text-muted">% Fabricación Promedio</h6>
                  <h3 className="mb-0 text-info">{promediosGlobal.fabricacion}%</h3>
                </div>
              </div>
              <div className="col-md-4">
                <div className="text-center">
                  <h6 className="text-muted">% Compras Promedio</h6>
                  <h3 className="mb-0 text-info">{promediosGlobal.compras}%</h3>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {datosAgrupadosPorOT.map(grupoOT => {
        const totalesRecalculados = totalesOTRecalculados[grupoOT.id_ot];
        const totalesBackend = totalesOT[grupoOT.id_ot];
        const mostrarPromedioSeleccionados = totalesBackend && grupoOT.equipos.length < totalesBackend.totalEquipos;
        
        return (
          <div key={grupoOT.ot} className="card mb-4">
            <div className="card-header bg-light">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <h5 className="mb-0 fw-bold">OT {grupoOT.ot} - {grupoOT.nombre_ot}</h5>
                  <small className="text-muted">
                    {grupoOT.equipos.length} de {totalesBackend?.totalEquipos || grupoOT.equipos.length} equipos
                  </small>
                </div>
                <div className="d-flex gap-2 flex-wrap">
                  {totalesRecalculados && (
                    <div className="text-center px-3">
                      <small className="text-muted d-block">Avance OT</small>
                      <span className={`badge fs-6 ${
                        totalesRecalculados.avanceGeneral >= 70 ? 'bg-success' : 
                        totalesRecalculados.avanceGeneral >= 40 ? 'bg-warning' : 'bg-danger'
                      }`}>
                        {totalesRecalculados.avanceGeneral}%
                      </span>
                    </div>
                  )}
                  {mostrarPromedioSeleccionados && totalesBackend && (
                    <div className="text-center px-3 border-start">
                      <small className="text-muted d-block">Sin manuales</small>
                      <span className="badge fs-6 bg-secondary">
                        {totalesBackend.avanceGeneral}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="card-body">
              {grupoOT.equipos.map((equipo, idx) => (
                <DetalleEquipo 
                  key={equipo.id_equipo}
                  equipo={equipo}
                  colorIndex={idx}
                  valoresManuales={valoresManuales[equipo.id_equipo] || {}}
                  actualizarManual={actualizarManual}
                  calcularFabricacion={() => calcularFabricacion(equipo)}
                  calcularGeneral={() => calcularGeneral(equipo)}
                  isLast={idx === grupoOT.equipos.length - 1}
                />
              ))}

              <ResumenVisualConsolidado 
                equipos={grupoOT.equipos}
                valoresManuales={valoresManuales}
                calcularFabricacion={calcularFabricacion}
              />
            </div>
          </div>
        );
      })}

      {datosReporte.length === 0 && !loading && (
        <div className="text-center text-muted py-5">
          <i className="bi bi-graph-up fs-1"></i>
          <p className="mt-2">Seleccione una OT y equipos para generar el reporte</p>
        </div>
      )}
    </div>
  );
};

const DetalleEquipo = ({ equipo, colorIndex, valoresManuales, actualizarManual, calcularFabricacion, calcularGeneral, isLast }) => {
  const fmt = (n) => Number(n).toLocaleString('es-CL');
  const color = COLORES_EQUIPOS[colorIndex % COLORES_EQUIPOS.length];

  const pctGeneral = calcularGeneral();
  const pctFabricacion = calcularFabricacion();

  return (
    <div className={`${!isLast ? 'border-bottom pb-4 mb-4' : 'mb-4'}`}>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div className="d-flex align-items-center gap-2">
          <div 
            style={{ 
              width: '16px', 
              height: '16px', 
              borderRadius: '4px', 
              backgroundColor: color.bg,
              border: `2px solid ${color.border}`
            }} 
          />
          <div>
            <h6 className="mb-0 fw-semibold">
              Equipo {equipo.nro_equipo} - {equipo.nombre_equipo}
            </h6>
          </div>
        </div>
        <span className={`badge fs-6 ${
          parseFloat(pctGeneral) >= 70 ? 'bg-success' : 
          parseFloat(pctGeneral) >= 40 ? 'bg-warning' : 'bg-danger'
        }`}>
          Avance: {pctGeneral}%
        </span>
      </div>

      <div className="row">
        <div className="col-md-6">
          <h6 className="border-bottom pb-2 mb-3">
            % Fabricación <span className="badge bg-info">{pctFabricacion}%</span>
          </h6>

          <div className="mb-2">
            <div className="d-flex justify-content-between">
              <span>PMT (Cortes + Planos)</span>
              <span className="fw-bold">{equipo.fabricacion.pmt.total}%</span>
            </div>
            <div className="progress" style={{ height: '6px' }}>
              <div className="progress-bar bg-info" style={{ width: `${equipo.fabricacion.pmt.total}%` }}></div>
            </div>
            <small className="text-muted ps-2">
              Cortes: {equipo.fabricacion.pmt.cortes}% | Planos: {equipo.fabricacion.pmt.planos}%
            </small>
          </div>

          <div className="mb-2">
            <div className="d-flex justify-content-between align-items-center">
              <span>Estructura</span>
              <div className="d-flex align-items-center gap-2">
                <input
                  type="number"
                  className="form-control form-control-sm"
                  style={{ width: '70px' }}
                  min="0"
                  max="100"
                  value={valoresManuales.estructura || 0}
                  onChange={(e) => actualizarManual(equipo.id_equipo, 'estructura', e.target.value)}
                />
                <span>%</span>
              </div>
            </div>
            <div className="progress" style={{ height: '6px' }}>
              <div className="progress-bar bg-warning" style={{ width: `${valoresManuales.estructura || 0}%` }}></div>
            </div>
          </div>

          <div className="mb-2">
            <div className="d-flex justify-content-between">
              <span>M&H (Planos)</span>
              <span className="fw-bold">{equipo.fabricacion.mh}%</span>
            </div>
            <div className="progress" style={{ height: '6px' }}>
              <div className="progress-bar bg-success" style={{ width: `${equipo.fabricacion.mh}%` }}></div>
            </div>
          </div>

          <div className="mb-2">
            <div className="d-flex justify-content-between align-items-center">
              <span>Integración</span>
              <div className="d-flex align-items-center gap-2">
                <input
                  type="number"
                  className="form-control form-control-sm"
                  style={{ width: '70px' }}
                  min="0"
                  max="100"
                  value={valoresManuales.integracion || 0}
                  onChange={(e) => actualizarManual(equipo.id_equipo, 'integracion', e.target.value)}
                />
                <span>%</span>
              </div>
            </div>
            <div className="progress" style={{ height: '6px' }}>
              <div className="progress-bar" style={{ width: `${valoresManuales.integracion || 0}%`, backgroundColor: '#9966ff' }}></div>
            </div>
          </div>

          <div className="mb-2">
            <div className="d-flex justify-content-between align-items-center">
              <span>Eléctrico</span>
              <div className="d-flex align-items-center gap-2">
                <input
                  type="number"
                  className="form-control form-control-sm"
                  style={{ width: '70px' }}
                  min="0"
                  max="100"
                  value={valoresManuales.electrico || 0}
                  onChange={(e) => actualizarManual(equipo.id_equipo, 'electrico', e.target.value)}
                />
                <span>%</span>
              </div>
            </div>
            <div className="progress" style={{ height: '6px' }}>
              <div className="progress-bar bg-secondary" style={{ width: `${valoresManuales.electrico || 0}%` }}></div>
            </div>
          </div>
        </div>

        <div className="col-md-6">
          <h6 className="border-bottom pb-2 mb-3">
            % Compras <span className="badge bg-info">{equipo.compras.total}%</span>
            <small className="text-muted ms-2">({fmt(equipo.totales.unidades)} uds totales)</small>
          </h6>

          <div className="mb-2">
            <div className="d-flex justify-content-between">
              <span>% Cotizados</span>
              <span className="fw-bold">
                {equipo.compras.cotizados}%
                <small className="text-muted ms-1">({fmt(equipo.conteos.unidadesCotizadas)})</small>
              </span>
            </div>
            <div className="progress" style={{ height: '6px' }}>
              <div className="progress-bar bg-secondary" style={{ width: `${equipo.compras.cotizados}%` }}></div>
            </div>
          </div>

          <div className="mb-2">
            <div className="d-flex justify-content-between">
              <span>% Comprados</span>
              <span className="fw-bold">
                {equipo.compras.comprados}%
                <small className="text-muted ms-1">({fmt(equipo.conteos.unidadesCompradas)})</small>
              </span>
            </div>
            <div className="progress" style={{ height: '6px' }}>
              <div className="progress-bar bg-primary" style={{ width: `${equipo.compras.comprados}%` }}></div>
            </div>
          </div>

          <div className="mb-2">
            <div className="d-flex justify-content-between">
              <span>% Recepcionados</span>
              <span className="fw-bold">
                {equipo.compras.recepcionados}%
                <small className="text-muted ms-1">({fmt(equipo.conteos.unidadesRecepcionadas)})</small>
              </span>
            </div>
            <div className="progress" style={{ height: '6px' }}>
              <div className="progress-bar bg-success" style={{ width: `${equipo.compras.recepcionados}%` }}></div>
            </div>
          </div>

          <div className="mt-3 pt-2 border-top">
            <small className="text-muted">Eficiencia Adquisiciones:</small>
            <div className="d-flex gap-3 mt-1">
              <small>Cotiz→Compra: <strong>{equipo.eficienciaAdquisiciones.cotizacionACompra}%</strong></small>
              <small>Compra→Recep: <strong>{equipo.eficienciaAdquisiciones.compraARecepcion}%</strong></small>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ResumenVisualConsolidado = ({ equipos, valoresManuales, calcularFabricacion }) => {
  const fmt = (n) => Number(n).toLocaleString('es-CL');

  if (equipos.length === 0) return null;

  const barDataComparativo = {
    labels: ['PMT', 'Estructura', 'M&H', 'Integración', 'Eléctrico', 'Cotizados', 'Comprados', 'Recepcionados'],
    datasets: equipos.map((equipo, idx) => {
      const manuales = valoresManuales[equipo.id_equipo] || { estructura: 0, integracion: 0, electrico: 0 };
      const color = COLORES_EQUIPOS[idx % COLORES_EQUIPOS.length];
      
      return {
        label: `${equipo.nro_equipo}`,
        data: [
          equipo.fabricacion.pmt.total,
          parseFloat(manuales.estructura) || 0,
          equipo.fabricacion.mh,
          parseFloat(manuales.integracion) || 0,
          parseFloat(manuales.electrico) || 0,
          equipo.compras.cotizados,
          equipo.compras.comprados,
          equipo.compras.recepcionados,
        ],
        backgroundColor: color.bg,
        borderColor: color.border,
        borderWidth: 1,
      };
    })
  };

  const barOptions = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { 
        position: 'top',
        labels: {
          boxWidth: 12,
          padding: 10
        }
      },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${ctx.raw.toFixed(1)}%`
        }
      }
    },
    scales: {
      x: {
        beginAtZero: true,
        max: 100,
        ticks: { callback: (v) => `${v}%` }
      }
    }
  };

  const doughnutDataAvance = {
    labels: equipos.map(eq => `EQ ${eq.nro_equipo}`),
    datasets: [{
      data: equipos.map(eq => {
        const fab = parseFloat(calcularFabricacion(eq));
        const compras = eq.compras.total;
        return parseFloat(((fab + compras) / 2).toFixed(1));
      }),
      backgroundColor: equipos.map((_, idx) => COLORES_EQUIPOS[idx % COLORES_EQUIPOS.length].bg),
      borderColor: equipos.map((_, idx) => COLORES_EQUIPOS[idx % COLORES_EQUIPOS.length].border),
      borderWidth: 2,
    }]
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { 
        position: 'right',
        labels: {
          boxWidth: 12,
          padding: 8,
          generateLabels: (chart) => {
            const data = chart.data;
            return data.labels.map((label, i) => ({
              text: `${label}: ${data.datasets[0].data[i]}%`,
              fillStyle: data.datasets[0].backgroundColor[i],
              strokeStyle: data.datasets[0].borderColor[i],
              lineWidth: 2,
              index: i
            }));
          }
        }
      },
      tooltip: {
        callbacks: {
          label: (ctx) => {
            const equipo = equipos[ctx.dataIndex];
            return `${equipo.nombre_equipo}: ${ctx.raw}%`;
          }
        }
      }
    }
  };

  const doughnutDataEficiencia = {
    labels: equipos.flatMap(eq => [
      `EQ ${eq.nro_equipo} Cotiz→Compra`,
      `EQ ${eq.nro_equipo} Compra→Recep`
    ]),
    datasets: [{
      data: equipos.flatMap(eq => [
        eq.eficienciaAdquisiciones.cotizacionACompra,
        eq.eficienciaAdquisiciones.compraARecepcion
      ]),
      backgroundColor: equipos.flatMap((_, idx) => {
        const color = COLORES_EQUIPOS[idx % COLORES_EQUIPOS.length];
        return [color.bg, color.bg.replace('0.7', '0.4')];
      }),
      borderColor: equipos.flatMap((_, idx) => {
        const color = COLORES_EQUIPOS[idx % COLORES_EQUIPOS.length];
        return [color.border, color.border];
      }),
      borderWidth: 1,
    }]
  };

  const doughnutEficienciaOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { 
        position: 'right',
        labels: {
          boxWidth: 10,
          padding: 6,
          font: { size: 10 }
        }
      },
      tooltip: {
        callbacks: {
          label: (ctx) => `${ctx.label}: ${ctx.raw.toFixed(1)}%`
        }
      }
    }
  };

  const alturaBarras = Math.max(300, equipos.length * 40 + 100);

  return (
    <div className="mt-4 pt-4 border-top">
      <h6 className="border-bottom pb-2 mb-3">
        <i className="bi bi-bar-chart-fill me-2"></i>
        Resumen Visual Comparativo - {equipos.length} Equipo{equipos.length > 1 ? 's' : ''}
      </h6>
      
      <div className="row">
        <div className="col-12 mb-4">
          <div className="card">
            <div className="card-header py-2">
              <small className="fw-semibold">Comparativa por Área</small>
            </div>
            <div className="card-body">
              <div style={{ height: `${alturaBarras}px` }}>
                <Bar data={barDataComparativo} options={barOptions} />
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-6 mb-4">
          <div className="card h-100">
            <div className="card-header py-2">
              <small className="fw-semibold">Avance General por Equipo</small>
            </div>
            <div className="card-body">
              <div style={{ height: '250px' }}>
                <Doughnut data={doughnutDataAvance} options={doughnutOptions} />
              </div>
            </div>
          </div>
        </div>

        <div className="col-md-6 mb-4">
          <div className="card h-100">
            <div className="card-header py-2">
              <small className="fw-semibold">Eficiencia Adquisiciones</small>
            </div>
            <div className="card-body">
              <div style={{ height: '250px' }}>
                <Doughnut data={doughnutDataEficiencia} options={doughnutEficienciaOptions} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;