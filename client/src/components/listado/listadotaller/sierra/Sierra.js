import React, { useEffect, useState, useCallback} from "react";
import axios from "axios";
import SelectSierra from "./SelectSierra";
import TablaSierra from "./TablaSierra";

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


  useEffect(() => {
    axios.get("http://localhost:3001/ot/activas")
      .then(res => setOtsDisponibles(res.data))
      .catch(err => console.error("Error al cargar OTs", err));
  }, []);

  const handleOtChange = async (index, selectedOt) => {
    const nuevas = [...combinaciones];
    nuevas[index].ot = selectedOt;
    nuevas[index].equipo = null;
    setTrabajoDefinido(false);
    setPmtData([]); // también puedes limpiar la tabla si deseas
    setCombinaciones(nuevas);

    if (!Array.isArray(equiposPorOt[selectedOt.value]) || equiposPorOt[selectedOt.value].length === 0) {
      try {
        const res = await axios.get(`http://localhost:3001/equipo/ot/${selectedOt.value}`);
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
    setCombinaciones(nuevas);
  
    // Si el trabajo ya estaba definido, se invalida al cambiar equipo
    if (trabajoDefinido) {
      setTrabajoDefinido(false);
      setPmtData([]);
    }
  };

  const agregarFila = () => {
    const nuevas = [...combinaciones, { ot: null, equipo: null }];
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

  const haySeleccionValida = combinaciones.some(combo => combo.ot && combo.equipo);

  const obtenerOpcionesEquipoFiltradas = (index, otId) => {
    if (!otId) return [];

    const equiposSeleccionados = combinaciones
      .filter((_, i) => i !== index) // excluye el index actual
      .filter((combo) => combo.ot?.value === otId && combo.equipo)
      .map((combo) => combo.equipo.value);


    const opcionesDisponibles = equiposPorOt[otId]?.filter(eq =>
      !equiposSeleccionados.includes(eq.id_equipo)
    ) || [];


    return opcionesDisponibles.map(eq => ({
      value: eq.id_equipo,
      label: `${eq.nro_equipo} - ${eq.nombre_equipo}`,
      raw: eq
    }));
  };


  const obtenerPMTData = useCallback(async () => {
    const combinacionesValidas = combinaciones.filter(combo => combo.ot && combo.equipo);
    if (combinacionesValidas.length === 0) return; // prevenir fetch innecesario
    
    try {
      const todasLasPeticiones = combinaciones
        .filter(combo => combo.ot && combo.equipo)
        .map(combo => {
          if (!combo.equipo?.value) return Promise.resolve({ datos: [], otNombre: combo.ot?.label ?? '' });
          return axios.get(`http://localhost:3001/listado/pmt/${combo.equipo.value}/paged?page=1&limit=100`)
            .then(res => ({
              datos: res.data.data,
              otNombre: combo.ot.label
            }));
        })
        
  
      const respuestas = await Promise.all(todasLasPeticiones);
      const datosConsolidados = respuestas.flatMap(({ datos, otNombre }) =>
        datos
          .filter(pmt => pmt.material === 'F' || pmt.material === 'M')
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
  
  useEffect(() => {
    const cargarEquiposFaltantes = async () => {
      for (const combo of combinaciones) {
        const otId = combo.ot?.value;
        if (otId && !equiposPorOt[otId]) {
          try {
            const res = await axios.get(`http://localhost:3001/equipo/ot/${otId}`);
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
        {combinaciones.map((combo, index) => (
          <SelectSierra
            key={index}
            index={index}
            ot={combo.ot}
            equipo={combo.equipo}
            opcionesOt={opcionesOt}
            opcionesEquipo={
              combo.ot
                ? obtenerOpcionesEquipoFiltradas(index, combo.ot.value)
                : []
            }
            onChangeOt={handleOtChange}
            onChangeEquipo={handleEquipoChange}
            onAgregar={index === 0 ? agregarFila : undefined}
            onEliminar={index !== 0 ? eliminarFila : undefined}
            mostrarAgregar={index === 0}
          />
        ))}

        <div className="mt-3 mb-3">
          <button
            className="btn btn-success btn-sm"
            disabled={!haySeleccionValida}
            onClick={() => {
              setTrabajoDefinido(true);
              obtenerPMTData();
            }}
          >
            Definir equipos y OTs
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
          )
          }
        </div>

      </div>
    </div>
  );
};

export default Sierra;
