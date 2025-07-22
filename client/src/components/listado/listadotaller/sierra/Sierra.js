import React, { useEffect, useState } from "react";
import axios from "axios";
import SelectSierra from "./SelectSierra";

const Sierra = () => {
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [equiposPorOt, setEquiposPorOt] = useState({});
  const [combinaciones, setCombinaciones] = useState([{ ot: null, equipo: null }]);

  useEffect(() => {
    axios.get("http://localhost:3001/ot/activas")
      .then(res => setOtsDisponibles(res.data))
      .catch(err => console.error("Error al cargar OTs", err));
  }, []);

  const handleOtChange = async (index, selectedOt) => {
    const nuevas = [...combinaciones];
    nuevas[index].ot = selectedOt;
    nuevas[index].equipo = null;
    setCombinaciones(nuevas);

    if (!equiposPorOt[selectedOt.value]) {
      try {
        const res = await axios.get(`http://localhost:3001/equipo/ot/${selectedOt.value}`);
        setEquiposPorOt((prev) => ({ ...prev, [selectedOt.value]: res.data }));
      } catch (err) {
        console.error("Error al cargar equipos", err);
      }
    }
  };

  const handleEquipoChange = (index, selectedEquipo) => {
    const nuevas = [...combinaciones];
    nuevas[index].equipo = selectedEquipo;
    setCombinaciones(nuevas);
  };

  const agregarFila = () => {
    const ultimaOt = combinaciones[0]?.ot ?? null;
    setCombinaciones([...combinaciones, { ot: ultimaOt, equipo: null }]);
  };

  const eliminarFila = (index) => {
    setCombinaciones(combinaciones.filter((_, i) => i !== index));
  };

  const opcionesOt = otsDisponibles.map(ot => ({
    value: ot.id_ot,
    label: `OT ${ot.ot}`,
    raw: ot
  }));

  return (
    <div className="container">
      <div className="card text-center">
        <div className="card-header">
          <h5 className="card-title">Sierra</h5>
        </div>
        <div className="card-body">
          {combinaciones.map((combo, index) => (
            <SelectSierra
              key={index}
              index={index}
              ot={combo.ot}
              equipo={combo.equipo}
              opcionesOt={opcionesOt}
              opcionesEquipo={
                combo.ot
                  ? equiposPorOt[combo.ot.value]?.map(eq => ({
                      value: eq.id_equipo,
                      label: `${eq.nro_equipo} - ${eq.nombre_equipo}`,
                      raw: eq
                    })) || []
                  : []
              }
              onChangeOt={handleOtChange}
              onChangeEquipo={handleEquipoChange}
              onAgregar={index === 0 ? agregarFila : undefined}
              onEliminar={index !== 0 ? eliminarFila : undefined}
              mostrarAgregar={index === 0}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default Sierra;
