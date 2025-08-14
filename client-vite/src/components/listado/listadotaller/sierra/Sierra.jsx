import React, { useEffect, useState, useCallback } from "react";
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
  setReverseSecundario,
}) => {

  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [conjuntosPorEquipo, setConjuntosPorEquipo] = useState({});
  const [opcionesConjuntoPorFila, setOpcionesConjuntoPorFila] = useState({});

  const { hasRole } = useAuth();
  const esTaller = hasRole && hasRole("taller");


  // Validación de selección
  const haySeleccionValida = combinaciones.every((combo, _, arr) => {
    if (!combo.ot || !combo.equipo) return false; // Debe haber OT y equipo

    const equipoId = combo.equipo.value;
    const filasMismoEquipo = arr.filter(c => c.equipo?.value === equipoId);

    const algunTieneConjunto = filasMismoEquipo.some(c => c.conjuntos);
    const todasTienenConjunto = filasMismoEquipo.every(c => c.conjuntos);

    return !algunTieneConjunto || todasTienenConjunto;
  })

  //Cargar OTs activas
  useEffect(() => {
    api.get("/ot/activas")
      .then(res => setOtsDisponibles(res.data))
      .catch(err => console.error("Error al cargar OTs", err));
  }, []);

  const handleOtChange = async (index, selectedOt) => {
    const nuevas = [...combinaciones];
    nuevas[index].ot = selectedOt;
    nuevas[index].equipo = null;
    nuevas[index].conjuntos = null; // Resetear conjuntos al cambiar OT
    setTrabajoDefinido(false);
    setPmtData([]);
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
    setCombinaciones(nuevas);


    // Si el trabajo ya estaba definido, se invalida al cambiar equipo
    if (trabajoDefinido) {
      setTrabajoDefinido(false);
      setPmtData([]);
    }
  };

  const handleConjuntoChange = (index, selectedConjunto) => {
    const nuevas = [...combinaciones];
    if (selectedConjunto?.value === "_ALL_") {
      // Reset a null para mostrar todos
      nuevas[index].conjuntos = null;
    } else {
      nuevas[index].conjuntos = selectedConjunto;
    }
    setCombinaciones(nuevas);


    // Si trabajo ya estaba definido, puedes decidir si reseteas
    if (trabajoDefinido) {
      setTrabajoDefinido(false);
      setPmtData([]);
    }
  };

  const agregarFila = () => {
    const nuevas = [...combinaciones, { ot: null, equipo: null, conjuntos: null }];
    setCombinaciones(nuevas);
    setTrabajoDefinido(false); // nueva fila incompleta => desactivar trabajo
    setPmtData([]);
  };



  const eliminarFila = (index) => {
    const nuevas = combinaciones.filter((_, i) => i !== index);
    setCombinaciones(nuevas);
    setTrabajoDefinido(false); // nueva fila incompleta => desactivar trabajo
    setPmtData([]);
  };


  const opcionesOt = otsDisponibles.map(ot => ({
    value: ot.id_ot,
    label: `OT ${ot.ot}`,
    raw: ot
  }));


  const obtenerOpcionesEquipoFiltradas = (index, otId) => {
    if (!otId) return [];

    return (equiposPorOt[otId] || []).filter(eq => {
      const equipoId = eq.id_equipo;

      // Conjuntos reales cargados para este equipo
      const conjuntosReales = (conjuntosPorEquipo[equipoId] || []).filter(cj => cj !== "_ALL_");
      // Si aún no hay conjuntos cargados, mostramos el equipo para permitir selección
      if (!conjuntosPorEquipo[equipoId]) return true;
      // Si ya no quedan conjuntos reales -> ocultar
      if (conjuntosReales.length === 0) return false;
      // Verificar si el equipo está usado en otra fila
      const otraFila = combinaciones.find((combo, i) => i !== index && combo.equipo?.value === equipoId);
      if (!otraFila) return true; // Equipo aún no se usa -> disponible
      // Si ya se usa sin conjunto en otra fila -> no disponible
      if (!otraFila.conjuntos) return false;
      // Si ya se usa con conjunto, mostrarlo solo si quedan conjuntos reales libres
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
        const res = await api.get(`/listado/pmt/${equipoId}/paged?page=1&limit=100`);

        const conjuntosConDatos = conjuntosExistentes.filter(cj =>
          res.data.data.some(
            pmt =>
              (pmt.material === 'F' || pmt.material === 'M') &&
              pmt.conjunto === cj
          )
        );

        // Evitar conjuntos repetidos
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
    const combinacionesValidas = combinaciones.filter(combo => combo.ot && combo.equipo);
    if (combinacionesValidas.length === 0) return; // prevenir fetch innecesario

    try {
      const todasLasPeticiones = combinaciones
        .filter(combo => combo.ot && combo.equipo)
        .map(combo => {
          if (!combo.equipo?.value) return Promise.resolve({ datos: [], otNombre: combo.ot?.label ?? '' });
          return api.get(`/listado/pmt/${combo.equipo.value}/paged?page=1&limit=100`)
            .then(res => ({
              datos: res.data.data,
              otNombre: combo.ot.label
            }));
        })


      const respuestas = await Promise.all(todasLasPeticiones);
      const datosConsolidados = respuestas.flatMap(({ datos, otNombre }, comboIndex) =>
        datos
          .filter(pmt => pmt.material === 'F' || pmt.material === 'M')
          .filter(pmt => {
            const combo = combinaciones[comboIndex];
            return !combo.conjuntos || pmt.conjunto === combo.conjuntos.value;
          })
          .map(pmt => ({ ...pmt, otNombre }))
      );
      setPmtData(datosConsolidados);
    } catch (error) {
      console.error("Error al obtener datos PMT:", error);
    }
  }, [combinaciones, setPmtData]);

  useEffect(() => {
    if (trabajoDefinido) obtenerPMTData();
  }, [refreshVersion, trabajoDefinido, obtenerPMTData]);

  const actualizarLista = async () => {
    await obtenerPMTData();
  };

  // Carga conjuntos por equipo seleccionado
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


  // Carga equipos para OTs seleccionadas que no tengan equipos cargados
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
          <div >
            {trabajoDefinido ? (
              <TablaSierra
                pmtData={pmtData}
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
              <div className="text-muted mb-3">
                No tiene trabajo definido. Comuniquese con el supervisor.
              </div>
            )}
          </div>
        ) : (
          <>
            {combinaciones.map((combo, index) => (
              <SelectSierra
                key={index}
                index={index}
                ot={combo.ot}
                equipo={combo.equipo}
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

            <div className="p-3 bg-light border rounded">
              {trabajoDefinido ? (
                <TablaSierra
                  pmtData={pmtData}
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
          </>
        )}
      </div>

    </div>
  );
};

export default Sierra;
