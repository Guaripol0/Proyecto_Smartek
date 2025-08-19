import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { api } from "../../../../context/api";
import SelectSierra from "./SelectSierra";
import TablaSierra from "./TablaSierra";
import { useAuth } from "../../../../context/AuthContext";

const Sierra = ({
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
  setReverseSecundario
}) => {
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [conjuntosPorEquipo, setConjuntosPorEquipo] = useState({});
  const [opcionesConjuntoPorFila, setOpcionesConjuntoPorFila] = useState({});
  const [cargandoPMT, setCargandoPMT] = useState(false);

  // 🔸 refs para controlar spinner y evitar solapamientos
  const loadingTimerRef = useRef(null);
  const inFlightRef = useRef(0);

  const { hasRole } = useAuth();
  const esTaller = hasRole && hasRole("taller");
  const [localRows, setLocalRows] = useState(Array.isArray(pmtData) ? pmtData : []);

  const haySeleccionValida = combinaciones.every((combo, _, arr) => {
    if (!combo.ot || !combo.equipo) return false;
    const equipoId = combo.equipo.value;
    const filasMismoEquipo = arr.filter(c => c.equipo?.value === equipoId);
    const algunTieneConjunto = filasMismoEquipo.some(c => c.conjuntos);
    const todasTienenConjunto = filasMismoEquipo.every(c => c.conjuntos);
    return !algunTieneConjunto || todasTienenConjunto;
  });

  useEffect(() => {
    if (esTaller) setLocalRows(Array.isArray(pmtData) ? pmtData : []);
  }, [esTaller, pmtData]);

  useEffect(() => {
    api.get("/ot/activas").then(res => setOtsDisponibles(res.data)).catch(() => { });
  }, []);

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
        setEquiposPorOt(prev => ({ ...prev, [selectedOt.value]: res.data }));
      } catch { }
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
    setCombinaciones([...combinaciones, { ot: null, equipo: null, conjuntos: null }]);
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
      .map(eq => ({ value: eq.id_equipo, label: `${eq.nro_equipo} - ${eq.nombre_equipo}`, raw: eq }));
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

  const obtenerPMTData = useCallback(async () => {
    const combosValid = combinaciones.filter(c => c.ot && c.equipo);
    if (!combosValid.length) return;

    const resps = await Promise.all(
      combosValid.map(c =>
        api.get(`/listado/pmt/${c.equipo.value}/paged?page=1&limit=100`)
          .then(r => ({ datos: r.data.data, otNombre: c.ot.label }))
      )
    );

    const datos = resps.flatMap(({ datos, otNombre }, idx) =>
      datos
        .filter(p => p.material === 'F' || p.material === 'M')
        .filter(p => {
          const combo = combosValid[idx];
          return !combo.conjuntos || p.conjunto === combo.conjuntos.value;
        })
        .map(p => ({ ...p, otNombre }))
    );

    if (esTaller) {
      setLocalRows(datos);
    } else {
      setPmtData(datos);
    }
  }, [combinaciones, esTaller, setPmtData]);

  useEffect(() => {
    if (trabajoDefinido) obtenerPMTData({ showSpinner: "auto" });
  }, [refreshVersion, trabajoDefinido]);

  useEffect(() => {
    if (esTaller && trabajoDefinido) {
      obtenerPMTData({ showSpinner: "auto" });
    }
  }, [esTaller, trabajoDefinido, obtenerPMTData]);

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
          } catch {
            nuevosConjuntos[equipoId] = [];
          }
        }
      }
      setConjuntosPorEquipo(nuevosConjuntos);
    };
    fetchConjuntosPorEquipo();
  }, [combinaciones]);

  useEffect(() => {
    if (trabajoDefinido) obtenerPMTData();
  }, [trabajoDefinido, obtenerPMTData]);

  useEffect(() => {
    const cargarEquiposFaltantes = async () => {
      for (const combo of combinaciones) {
        const otId = combo.ot?.value;
        if (otId && !equiposPorOt[otId]) {
          try {
            const res = await api.get(`/equipo/ot/${otId}`);
            setEquiposPorOt(prev => ({ ...prev, [otId]: res.data }));
          } catch { }
        }
      }
    };
    cargarEquiposFaltantes();
  }, [combinaciones, equiposPorOt, setEquiposPorOt]);

  return (
    <div className="border rounded">
      <div className="p-3 bg-light border rounded">
        <h5 className="fw-bold mb-1">{titulo}</h5>
      </div>

      <div className="rounded-bottom mt-3">
        {!esTaller && (
          <div>
            {combinaciones.map((combo, index) => (
              <SelectSierra
                key={index}
                index={index}
                ot={combo.ot}
                equipo={combo.equipo}
                opcionesOt={opcionesOt}
                opcionesEquipo={combo.ot ? obtenerOpcionesEquipoFiltradas(index, combo.ot.value) : []}
                onChangeOt={handleOtChange}
                onChangeEquipo={handleEquipoChange}
                onAgregar={index === 0 ? agregarFila : undefined}
                onEliminar={index !== 0 ? eliminarFila : undefined}
                mostrarAgregar={index === 0}
                conjuntos={combo.conjuntos}
                opcionesConjunto={opcionesConjuntoPorFila[index] || []}
                onChangeConjunto={handleConjuntoChange}
              />
            ))}

            <div className="align-items-center mb-2">
              <button
                className="btn btn-success btn-sm"
                disabled={!haySeleccionValida}
                onClick={() => {
                  setTrabajoDefinido(true);
                  obtenerPMTData({ showSpinner: "force" });
                }}
              >
                Definir Trabajo
              </button>
            </div>

            <div className="p-3 bg-light border rounded">
              {trabajoDefinido ? (
                <TablaSierra
                  pmtData={pmtData}
                  onLocalUpdate={(id, cortado, listo) =>
                    setPmtData(prev => prev.map(r => r.id_pmt === id ? { ...r, cortado, listo } : r))
                  }
                  esTaller={esTaller}
                  actualizarLista={actualizarLista}
                  setRefreshVersion={setRefreshVersion}
                  reverseCaracteristicas={reverseCaracteristicas}
                  setReverseCaracteristicas={setReverseCaracteristicas}
                  campoOrdenSecundario={campoOrdenSecundario}
                  setCampoOrdenSecundario={setCampoOrdenSecundario}
                  reverseSecundario={reverseSecundario}
                  setReverseSecundario={setReverseSecundario}
                />

              ) : (
                <span className="text-muted">Defina OTs y equipos para el trabajo</span>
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
                  onLocalUpdate={(id, cortado, listo) =>
                    setLocalRows(prev =>
                      prev.map(r => (r.id_pmt === id ? { ...r, cortado, listo } : r))
                    )
                  }
                  esTaller={esTaller}
                  actualizarLista={actualizarLista}
                  setRefreshVersion={setRefreshVersion}
                  reverseCaracteristicas={reverseCaracteristicas}
                  setReverseCaracteristicas={setReverseCaracteristicas}
                  campoOrdenSecundario={campoOrdenSecundario}
                  setCampoOrdenSecundario={setCampoOrdenSecundario}
                  reverseSecundario={reverseSecundario}
                  setReverseSecundario={setReverseSecundario}
                />

                {cargandoPMT && (
                  <div
                    className="position-absolute top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
                    style={{ background: "rgba(255,255,255,.45)" }}
                  >
                    <div className="spinner-border" role="status" />
                  </div>
                )}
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
