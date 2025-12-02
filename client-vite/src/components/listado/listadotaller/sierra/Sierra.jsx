import React, { useEffect, useState, useCallback, useRef } from "react";
import { api } from "../../../../context/api";
import SelectTriple from "../SelectTriple";
import TablaSierra from "./TablaSierra";
import { useAuth } from "../../../../context/AuthContext";
import Swal from "sweetalert2";

const Sierra = ({
  areaKey,
  refreshToken = 0,
  combinaciones,
  setCombinaciones,
  equiposPorOt,
  setEquiposPorOt,
  titulo,
  trabajoDefinido,
  setTrabajoDefinido,
  pmtData,
  setPmtData,
  reverseCaracteristicas,
  setReverseCaracteristicas,
  campoOrdenSecundario,
  setCampoOrdenSecundario,
  reverseSecundario,
  setReverseSecundario,
  puedeVer = false,
  trabajoId,
  estadoTrabajo,
  setEstadoTrabajo,
}) => {
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [conjuntosPorEquipo, setConjuntosPorEquipo] = useState({});
  const [opcionesConjuntoPorFila, setOpcionesConjuntoPorFila] = useState({});

  const { hasRole } = useAuth();
  const esTaller = hasRole && hasRole("taller");
  const [localRows, setLocalRows] = useState(Array.isArray(pmtData) ? pmtData : []);

  const todosListos = React.useMemo(
    () => localRows.length > 0 && localRows.every(r => r.listo),
    [localRows]
  );

  const aliveRef = useRef(true);
  const areaRef = useRef(areaKey);

  const setPmtDataRef = useRef(setPmtData);
  useEffect(() => { setPmtDataRef.current = setPmtData; }, [setPmtData]);

  const haySeleccionValida = combinaciones.every((combo, _, arr) => {
    if (!combo.ot || !combo.equipo) return false;
    const equipoId = combo.equipo.value;
    const filasMismoEquipo = arr.filter(c => c.equipo?.value === equipoId);
    const algunTieneConjunto = filasMismoEquipo.some(c => c.conjuntos);
    const todasTienenConjunto = filasMismoEquipo.every(c => c.conjuntos);
    return !algunTieneConjunto || todasTienenConjunto;
  });

  useEffect(() => {
    setLocalRows(Array.isArray(pmtData) ? pmtData : []);
  }, [pmtData]);

  useEffect(() => {
    api.get("/ot/activas")
      .then(res => setOtsDisponibles(res.data))
      .catch(() => { });
  }, []);

  const getOtLabel = useCallback((otId) => {
    const rec = otsDisponibles.find(o => o.id_ot === otId);
    return rec ? `OT ${rec.ot}` : `OT ${otId}`;
  }, [otsDisponibles]);

  const getEquipoLabel = React.useCallback((otId, equipoId, formatoTabla = false) => {
    const lista = equiposPorOt?.[otId] || [];
    const rec = lista.find(e => e.id_equipo === equipoId);
    if (!rec) return `EQ ${equipoId}`;

    return formatoTabla
      ? `EQ ${rec.nro_equipo}`
      : `${rec.nro_equipo} - ${rec.nombre_equipo}`;
  }, [equiposPorOt]);

  const handleOtChange = async (index, selectedOt) => {
    const nuevas = [...combinaciones];
    nuevas[index].ot = selectedOt;
    nuevas[index].equipo = null;
    nuevas[index].conjuntos = null;
    if (!esTaller) {
      setTrabajoDefinido(false);
      setPmtData([]);
    }
    setCombinaciones(nuevas);

    if (!Array.isArray(equiposPorOt[selectedOt.value]) || equiposPorOt[selectedOt.value].length === 0) {
      try {
        const res = await api.get(`/equipo/ot/${selectedOt.value}`);
        setEquiposPorOt(prev => ({
          ...prev,
          [selectedOt.value]: res.data
        }));
      } catch (err) {
        console.error("Error al cargar equipos", err);
      }
    }
  };

  const handleEquipoChange = (index, selectedEquipo) => {
    const nuevas = [...combinaciones];
    nuevas[index].equipo = selectedEquipo;
    nuevas[index].conjuntos = null;
    if (!esTaller && trabajoDefinido) {
      setTrabajoDefinido(false);
      setPmtData([]);
    }
    setCombinaciones(nuevas);
  };

  const handleConjuntoChange = (index, selectedConjunto) => {
    const nuevas = [...combinaciones];
    nuevas[index].conjuntos = selectedConjunto?.value === "_ALL_" ? null : selectedConjunto;
    if (!esTaller && trabajoDefinido) {
      setTrabajoDefinido(false);
      setPmtData([]);
    }
    setCombinaciones(nuevas);
  };

  const agregarFila = () => {
    const nuevas = [...combinaciones, { ot: null, equipo: null, conjuntos: null }];
    setCombinaciones(nuevas);
    if (!esTaller) {
      setTrabajoDefinido(false);
      setPmtData([]);
    }
  };

  const eliminarFila = (index) => {
    const nuevas = combinaciones.filter((_, i) => i !== index);
    setCombinaciones(nuevas);
    if (!esTaller) {
      setTrabajoDefinido(false);
      setPmtData([]);
    }
  };

  const opcionesOt = otsDisponibles.map(ot => ({
    value: ot.id_ot,
    label: `OT ${ot.ot}`,
    raw: ot
  }));

  const obtenerOpcionesEquipoFiltradas = (index, otId) => {
    if (!otId) return [];

    return (equiposPorOt[otId] || [])
      .filter(eq => {
        const equipoId = eq.id_equipo;
        const conjuntosReales = (conjuntosPorEquipo[equipoId] || []).filter(cj => cj !== "_ALL_");
        if (!conjuntosPorEquipo[equipoId]) return true;
        if (conjuntosReales.length === 0) return false;
        const otraFila = combinaciones.find((combo, i) => i !== index && combo.equipo?.value === equipoId);
        if (!otraFila) return true;
        if (!otraFila.conjuntos) return false;
        const usados = combinaciones
          .filter((combo, i) => i !== index && combo.equipo?.value === equipoId && combo.conjuntos)
          .map(combo => combo.conjuntos.value);
        return conjuntosReales.some(cj => !usados.includes(cj));
      })
      .map(eq => ({
        value: eq.id_equipo,
        label: `${eq.nro_equipo} - ${eq.nombre_equipo}`,
        raw: eq
      }));
  };

  useEffect(() => {
    const fetchOpciones = async () => {
      const nuevasOpciones = {};
      for (let index = 0; index < combinaciones.length; index++) {
        const equipoId = combinaciones[index].equipo?.value;
        if (!equipoId) { nuevasOpciones[index] = []; continue; }
        const conjuntosExistentes = conjuntosPorEquipo[equipoId] || [];
        const res = await api.get(`/listado/pmt/${equipoId}/paged?page=1&limit=100`);
        const conjuntosConDatos = conjuntosExistentes.filter(cj =>
          res.data.data.some(pmt => (pmt.material === 'F' || pmt.material === 'M') && pmt.conjunto === cj)
        );
        const seleccionados = combinaciones
          .filter((_, i) => i !== index)
          .filter(combo => combo.equipo?.value === equipoId && combo.conjuntos)
          .map(combo => combo.conjuntos.value);
        const opcionesDisponibles = conjuntosConDatos
          .filter(cj => !seleccionados.includes(cj))
          .map(cj => ({ value: cj, label: cj }));
        nuevasOpciones[index] = [{ value: "_ALL_", label: "Todos" }, ...opcionesDisponibles];
      }
      setOpcionesConjuntoPorFila(nuevasOpciones);
    };
    fetchOpciones();
  }, [combinaciones, conjuntosPorEquipo]);

  useEffect(() => { areaRef.current = areaKey; }, [areaKey]);
  useEffect(() => () => { aliveRef.current = false; }, []);

  const obtenerPMTData = useCallback(async () => {
    const myArea = areaRef.current;
    try {
      const combosValid = combinaciones.filter(c => c.ot && c.equipo);
      if (!combosValid.length) return;

      const resps = await Promise.all(
        combosValid.map(c =>
          api.get(`/listado/pmt/${c.equipo.value}/paged?page=1&limit=100`)
            .then(r => ({ datos: r.data.data, otId: c.ot.value, eqId: c.equipo.value }))
        )
      );

      if (!aliveRef.current || areaRef.current !== myArea) return;

      const datos = resps.flatMap(({ datos, otId, eqId }, idx) => {
        const combo = combosValid[idx];
        return datos
          .filter(p => p.material === 'F' || p.material === 'M')
          .filter(p => !combo.conjuntos || p.conjunto === combo.conjuntos.value)
          .map(p => ({ ...p, ot_id: otId, equipo_id: eqId, otNombre: getOtLabel(otId) }));
      });

      setLocalRows(datos);
      setPmtDataRef.current(datos);
    } catch (e) {
      console.error(e);
    }
  }, [combinaciones, esTaller, getOtLabel]);

  useEffect(() => {
    if (!trabajoDefinido) return;
    obtenerPMTData();
  }, [trabajoDefinido, obtenerPMTData, refreshToken]);

  const actualizarLista = async () => {
    await obtenerPMTData({ showSpinner: "none" });
  };

  useEffect(() => {
    const fetchConjuntosPorEquipo = async () => {
      const nuevosConjuntos = {};
      for (const combo of combinaciones) {
        const equipoId = combo.equipo?.value;
        if (equipoId) {
          try {
            const res = await api.get(`/listado/pmt/${equipoId}/conjuntos`);
            nuevosConjuntos[equipoId] = res.data || [];
          } catch (err) {
            console.error(`Error al obtener conjuntos para equipo ${equipoId}:`, err);
            nuevosConjuntos[equipoId] = [];
          }
        }
      }
      setConjuntosPorEquipo(nuevosConjuntos);
    };
    fetchConjuntosPorEquipo();
  }, [combinaciones]);


  useEffect(() => {
    const cargarEquiposFaltantes = async () => {
      for (const combo of combinaciones) {
        const otId = combo.ot?.value;
        if (otId && !equiposPorOt[otId]) {
          try {
            const res = await api.get(`/equipo/ot/${otId}`);
            setEquiposPorOt(prev => ({
              ...prev,
              [otId]: res.data
            }));
          } catch (error) {
            console.error(`Error al cargar equipos para OT ${otId}:`, error);
          }
        }
      }
    };
    cargarEquiposFaltantes();
  }, [combinaciones, equiposPorOt, setEquiposPorOt]);

  const handleTerminarTrabajo = async () => {
    if (!trabajoId) return;

    const result = await Swal.fire({
      title: esTaller ? '¿Enviar a revisión?' : '¿Terminar trabajo?',
      text: esTaller 
            ? "El trabajo será enviado a revisión y los botones se bloquearán."
            : "El trabajo será marcado como completado.",
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: esTaller ? 'Enviar a revisión' : 'Sí, completar',
      cancelButtonText: 'Cancelar'
    });

    if (!result.isConfirmed) return;

    try {

      const nuevoEstado = esTaller ? 'en_revision' : 'completado';

      await api.patch(`/trabajo-taller/${trabajoId}/estado`, { estado: nuevoEstado });

      setEstadoTrabajo(nuevoEstado);

      Swal.fire({
        icon: 'success',
        title: esTaller ? '¡Enviado a Revisión!' : '¡Trabajo Completado!',
        text: esTaller 
          ? 'El trabajo ha sido enviado a revisión' 
          : 'El trabajo ha sido completado',
        timer: 2000,
        showConfirmButton: false
      });
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: `No se pudo ${esTaller ? 'enviar a revisión' : 'completar'} el trabajo`,
        confirmButtonText: 'Entendido'
      })
    }
  };

  const botonesDeshabilitados = esTaller && ['completado', 'en_revision'].includes(estadoTrabajo);


  return (
    <div className="border rounded">
      <div className="p-3 bg-light border rounded">
        <h5 className="fw-bold mb-0">{titulo}</h5>
        {trabajoDefinido && estadoTrabajo && (
          <>
            {estadoTrabajo === 'completado' && (
              <span className="badge bg-success">Trabajo Completado</span>
            )}
            {estadoTrabajo === 'en_revision' &&(
              <span className="badge bg-warning text-dark">En revisión</span>
            )}
            {estadoTrabajo === 'en_progreso' && (
              <span className="badge bg-primary">En Progreso</span>
            )}
            {estadoTrabajo === 'pendiente' && (
              <span className="badge bg-secondary">Pendiente</span>
            )}
          </>
        )}
      </div>

      <div className="rounded-bottom mt-3">
        {!esTaller && (
          <div>
            {puedeVer && (
              <>
                {combinaciones.map((combo, index) => {
                  const otNormalizado = combo.ot
                    ? { ...combo.ot, label: getOtLabel(combo.ot.value) }
                    : null;
                  const equipoNormalizado = combo.equipo
                    ? { ...combo.equipo, label: getEquipoLabel(combo.ot.value, combo.equipo.value) }
                    : null;
                  return (
                    <SelectTriple
                      key={index}
                      index={index}
                      ot={otNormalizado}
                      equipo={equipoNormalizado}
                      opcionesOt={opcionesOt}
                      opcionesEquipo={
                        combo.ot ? obtenerOpcionesEquipoFiltradas(index, combo.ot.value) : []
                      }
                      onChangeOt={handleOtChange}
                      onChangeEquipo={handleEquipoChange}
                      onAgregar={index === 0 ? agregarFila : undefined}
                      onEliminar={index !== 0 ? eliminarFila : undefined}
                      mostrarAgregar={index === 0}
                      conjuntos={combo.conjuntos}
                      opcionesConjunto={opcionesConjuntoPorFila[index] || []}
                      onChangeConjunto={handleConjuntoChange}
                    />
                  )
                })}

                <div className="align-items-center mb-2">
                  <button
                    className="btn btn-success btn-sm"
                    disabled={!haySeleccionValida}
                    onClick={() => {
                      setTrabajoDefinido(true);
                      obtenerPMTData({ showSpinner: "force" });
                    }}
                  >
                    Previsualizar Trabajo
                  </button>
                </div>
              </>
            )}

            <div className="p-3 bg-light border rounded">
              {trabajoDefinido ? (
              <>
                <TablaSierra
                  pmtData={localRows}
                  onLocalUpdate={(id, cortado, listo) => {
                    setLocalRows(prev => prev.map(r => r.id_pmt === id ? { ...r, cortado, listo } : r));
                    setPmtData(prev => (Array.isArray(prev)
                      ? prev.map(r => r.id_pmt === id ? { ...r, cortado, listo } : r)
                      : prev));
                  }}
                  esTaller={esTaller}
                  actualizarLista={actualizarLista}
                  reverseCaracteristicas={reverseCaracteristicas}
                  setReverseCaracteristicas={setReverseCaracteristicas}
                  campoOrdenSecundario={campoOrdenSecundario}
                  setCampoOrdenSecundario={setCampoOrdenSecundario}
                  reverseSecundario={reverseSecundario}
                  setReverseSecundario={setReverseSecundario}
                  getOtLabel={getOtLabel}
                  getEquipoLabel={getEquipoLabel}
                  estadoTrabajo={estadoTrabajo}
                />

                {estadoTrabajo === 'en_revision' &&(
                  <div className="mt-3 d-flex justify-content-end gap-2">
                    <button
                      type="button"
                      className="btn btn-warning"
                      onClick={async ()=>{
                        try {
                          await api.patch(`/trabajo-taller/${trabajoId}/estado`, {estado: 'en_progreso'});
                          setEstadoTrabajo('en_progreso');
                          Swal.fire({
                            icon: 'info',
                            title: 'Trabajo Devuelto',
                            text: 'El trabajo ha sido devuelto a "En progreso"',
                            timer: 2000,
                            showConfirmButton: false
                          });
                        } catch (err){
                          console.error(err);
                          Swal.fire({
                            icon: 'error',
                            title: 'Error',
                            text: 'No se pudo devolver el trabajo',
                            confirmButtonText: 'Entendido'
                          });
                        }
                      }}
                      >
                      Devolver a Taller
                    </button>
                    <button
                      type= "button"
                      className="btn btn-success"
                      onClick={handleTerminarTrabajo}
                    >
                      Confirmar Completado
                    </button>
                  </div>
                )}              
              </>

              ) : (
                <span className="text-muted">
                  {puedeVer ? "Defina OTs y equipos para el trabajo" : "Seleccione un operario para continuar"}
                </span>
              )}
            </div>
          </div>
        )}

        {esTaller && (
          <div className="p-3 bg-light border rounded position-relative">
            {trabajoDefinido ? (
              <>
                <TablaSierra
                  pmtData={localRows}
                  onLocalUpdate={(id, cortado, listo) => {
                    setLocalRows(prev => prev.map(r => r.id_pmt === id ? { ...r, cortado, listo } : r));
                    setPmtData(prev => (Array.isArray(prev)
                      ? prev.map(r => r.id_pmt === id ? { ...r, cortado, listo } : r)
                      : prev));
                  }}
                  esTaller={esTaller}
                  actualizarLista={actualizarLista}
                  reverseCaracteristicas={reverseCaracteristicas}
                  setReverseCaracteristicas={setReverseCaracteristicas}
                  campoOrdenSecundario={campoOrdenSecundario}
                  setCampoOrdenSecundario={setCampoOrdenSecundario}
                  reverseSecundario={reverseSecundario}
                  setReverseSecundario={setReverseSecundario}
                  getOtLabel={getOtLabel}
                  getEquipoLabel={getEquipoLabel}
                  estadoTrabajo={estadoTrabajo}
                />

                <div className="mt-3 d-flex justify-content-end">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!todosListos || estadoTrabajo === 'completado' || estadoTrabajo === 'en_revision'}
                    onClick={handleTerminarTrabajo}
                  >
                    {estadoTrabajo === 'en_revision' ? 'En Revisión':
                     estadoTrabajo === 'completado' ? 'Trabajo Completado':
                     'Enviar a Revisión'}
                  </button>
                </div>
              </>
            ) : (
              <div className="text-muted">Aún no hay trabajo asignado para esta sección.</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default React.memo(Sierra);
