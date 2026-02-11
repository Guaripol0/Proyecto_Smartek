import React, { useEffect, useState, useCallback } from "react";
import { api } from "../../../../context/api";
import TablaCNC from "./TablaCNC";
import SelectTriple from "../SelectTriple";
import { useAuth } from "../../../../context/AuthContext";

const CNC = ({
  combinaciones,
  setCombinaciones,
  equiposPorOt,
  setEquiposPorOt,
  titulo,
  trabajoDefinido,
  setTrabajoDefinido,
  pmtData,
  setPmtData
}) => {
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [conjuntosPorEquipo, setConjuntosPorEquipo] = useState({});
  const [opcionesConjuntoPorFila, setOpcionesConjuntoPorFila] = useState({});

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
    setLocalRows(Array.isArray(pmtData) ? pmtData : []);
  }, [esTaller, pmtData]);

  useEffect(() => {
    api.get("/ot/activas")
      .then(res => setOtsDisponibles(res.data))
      .catch(err => console.error("Error al cargar OTs:", err));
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

  const getOtLabel = useCallback((otId) => {
    const rec = otsDisponibles.find(ot => ot.id_ot === otId);
    return rec ? `OT ${rec.ot}` : `OT ${otId}`;
  }, [otsDisponibles]);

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
        const conjuntosUsados = combinaciones
          .filter((combo, i) => i !== index && combo.equipo?.value === equipoId && combo.conjuntos)
          .map(combo => combo.conjuntos.value);

        return conjuntosReales.some(cj => !conjuntosUsados.includes(cj));
      }).map(eq => ({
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
        if (!equipoId) {
          nuevasOpciones[index] = [];
          continue;
        }
        const conjuntosExistentes = conjuntosPorEquipo[equipoId] || [];
        
        const res = await api.get(`/listado/pmt/${equipoId}/all?materiales=L`);
        const datos = res.data || [];
        
        const conjuntosConDatos = conjuntosExistentes.filter(cj =>
          datos.some(pmt => pmt.conjunto === cj)
        );
        const conjuntosSeleccionados = combinaciones
          .filter((_, i) => i !== index)
          .filter(combo => combo.equipo?.value === equipoId && combo.conjuntos)
          .map(combo => combo.conjuntos.value);
        const opcionesDisponibles = conjuntosConDatos
          .filter(cj => !conjuntosSeleccionados.includes(cj))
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
        api.get(`/listado/pmt/${c.equipo.value}/all?materiales=L`)
          .then(r => ({ datos: r.data, otId: c.ot.value, eqId: c.equipo.value }))
      )
    );

    const datos = resps.flatMap(({ datos, otId, eqId }, idx) => {
      const combo = combosValid[idx];
      const nroEquipo = combo.equipo?.raw?.nro_equipo || 
                        combo.equipo?.label?.split(' - ')[0] || 
                        "";
      
      return datos
        .filter(p => !combo.conjuntos || p.conjunto === combo.conjuntos.value)
        .map(p => ({
          ...p,
          ot_id: otId,
          equipo_id: eqId,
          otNombre: getOtLabel(otId),
          nroEquipo: nroEquipo,  
        }));
    });

    if (esTaller) {
      setLocalRows(datos);
    } else {
      setPmtData(datos);
    }
  }, [combinaciones, esTaller, getOtLabel, setPmtData]);

  useEffect(() => {
    if (trabajoDefinido) obtenerPMTData();
  }, [trabajoDefinido, obtenerPMTData]);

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
            console.error(`Error cargando equipos para OT ${otId}:`, error);
          }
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
        {esTaller ? (
          <div className="p-3 bg-light border rounded">
            {trabajoDefinido ? (
              <TablaCNC
                pmtData={localRows}
                onLocalUpdate={(id, cortado, listo) =>
                  setLocalRows(prev => prev.map(r => (r.id_pmt === id ? { ...r, cortado, listo } : r)))
                }
                esTaller
              />
            ) : (
              <div className="text-muted mb-3">
                No tiene trabajo definido. Comuníquese con el supervisor.
              </div>
            )}
          </div>
        ) : (
          <>
            {combinaciones.map((combo, index) => (
              <SelectTriple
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
                  obtenerPMTData();
                }}
              >
                Definir Trabajo
              </button>
            </div>

            <div className="p-3 bg-light border rounder">
              {trabajoDefinido ? (
                <TablaCNC
                  pmtData={localRows}
                  onLocalUpdate={(id, cortado, listo) =>
                    setLocalRows(prev => prev.map(r => r.id_pmt === id ? { ...r, cortado, listo } : r))
                  }
                  esTaller={false}
                />
              ) : (
                <span className="text-muted">Defina OTs y equipos para el trabajo</span>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default React.memo(CNC);