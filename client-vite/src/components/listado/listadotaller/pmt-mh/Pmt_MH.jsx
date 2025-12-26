import React, { useEffect, useState } from "react";
import { api } from "../../../../context/api";
import SelectTriple from "../SelectTriple";
import TablaControlPlanos from "./TablaControlPlanos";

const Pmt_MH = () => {
  const [opcionesArea, setOpcionesArea] = useState([{ value: "_ALL_", label: "Todas" }]);
  const [areaSeleccionada, setAreaSeleccionada] = useState({ value: "_ALL_", label: "Todas" });
  const [defTrabajo, setDefTrabajo] = useState(false);
  
  // Catálogo común (OTs)
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [combinaciones, setCombinaciones] = useState([{ ot: null, equipo: null, conjuntos: null }]);
  const [equiposPorOt, setEquiposPorOt] = useState({});
  const [conjPorEq, setConjPorEq] = useState({});
  const [opcConjuntoFila, setOpcConjuntoFila] = useState({});
  const [planos, setPlanos] = useState([]);

  // Actualizar opciones de área basándose en planos cargados
  useEffect(() => {
    const set = new Set(
      (planos || [])
        .map(p => (p.area ?? "").toString().trim().toUpperCase())
        .filter(Boolean)
    );
    const opts = [{ value: "_ALL_", label: "Todas" }, ...Array.from(set).map(a => ({ value: a, label: a }))];
    setOpcionesArea(opts);
    if (!areaSeleccionada || !opts.find(o => o.value === areaSeleccionada.value)) {
      setAreaSeleccionada(opts[0] || null);
    }
  }, [planos]);

  // Cargar OTs activas (catálogo)
  useEffect(() => {
    let stop = false;
    (async () => {
      try {
        const { data } = await api.get("/ot/activas");
        if (!stop) setOtsDisponibles(data || []);
      } catch { }
    })();
    return () => { stop = true; };
  }, []);

  const opcionesOt = otsDisponibles.map(ot => ({
    value: ot.id_ot,
    label: `OT ${ot.ot}`,
    raw: ot,
  }));

  // Cargar áreas disponibles cuando cambian las combinaciones (usando /all)
  useEffect(() => {
    if (defTrabajo) return;
    let stop = false;
    (async () => {
      const set = new Set();
      for (const c of combinaciones) {
        const eqId = c.equipo?.value;
        if (!eqId) continue;
        try {
          const { data } = await api.get(`/listado/planos/${eqId}/all`);
          const planosFiltrados = c.conjuntos
            ? data.filter(r => r.conjunto === c.conjuntos.value)
            : data;
          
          for (const r of planosFiltrados) {
            const a = (r.area ?? "").toString().trim().toUpperCase();
            if (a) set.add(a);
          }
        } catch { }
      }
      if (stop) return;
      const opts = [{ value: "_ALL_", label: "Todas" }, ...Array.from(set).map(a => ({ value: a, label: a }))];
      setOpcionesArea(opts);
      if (!areaSeleccionada || !opts.some(o => o.value === areaSeleccionada.value)) {
        setAreaSeleccionada(opts[0] || null);
      }
    })();
    return () => { stop = true; };
  }, [combinaciones, defTrabajo]);

  const eliminarFila = (index) => {
    setCombinaciones(prev => prev.filter((_, i) => i !== index));
  };

  const handleOtChange = async (index, selectedOt) => {
    const nuevas = [...combinaciones];
    nuevas[index] = { ot: selectedOt, equipo: null, conjuntos: null };
    setCombinaciones(nuevas);
    if (selectedOt && !equiposPorOt[selectedOt.value]) {
      try {
        const { data } = await api.get(`/equipo/ot/${selectedOt.value}`);
        setEquiposPorOt(prev => ({ ...prev, [selectedOt.value]: data || [] }));
      } catch { }
    }
  };

  const haySeleccionValida = (combos = []) => {
    if (!combos.length) return false;
    return combos.every((c, _, arr) => {
      if (!c.ot || !c.equipo) return false;
      const eq = c.equipo.value;
      const mismas = arr.filter(x => x.equipo?.value === eq);
      const algunoConConjunto = mismas.some(x => x.conjuntos);
      const todosConConjunto = mismas.every(x => x.conjuntos);
      return !algunoConConjunto || todosConConjunto;
    });
  };

  const handleEquipoChange = (index, selectedEquipo) => {
    const nuevas = [...combinaciones];
    nuevas[index] = { ...nuevas[index], equipo: selectedEquipo, conjuntos: null };
    setCombinaciones(nuevas);
  };

  const handleConjuntoChange = (index, selectedConjunto) => {
    const value = selectedConjunto?.value === "_ALL_" ? null : selectedConjunto;
    const nuevas = [...combinaciones];
    nuevas[index] = { ...nuevas[index], conjuntos: value };
    setCombinaciones(nuevas);
  };

  // Cargar planos cuando se define trabajo (usando /all)
  useEffect(() => {
    if (!defTrabajo) {
      setPlanos([]);
      return;
    }
    let stop = false;
    (async () => {
      const acumulado = [];
      for (const c of combinaciones) {
        const eqId = c.equipo?.value;
        if (!eqId) continue;
        try {
          const { data } = await api.get(`/listado/planos/${eqId}/all`);
          
          // Filtrar por conjunto si está seleccionado
          const planosFiltrados = c.conjuntos
            ? data.filter(r => r.conjunto === c.conjuntos.value)
            : data;
          
          acumulado.push(...planosFiltrados);
        } catch { }
      }
      if (!stop) setPlanos(acumulado);
    })();
    return () => { stop = true; };
  }, [combinaciones, defTrabajo]);

  const obtenerOpcionesEquipoFiltradas = (_tab, index, otId) => {
    if (!otId) return [];
    const combos = combinaciones;
    const porOt = equiposPorOt;
    const conjuntosPorEq = conjPorEq;

    return (porOt[otId] || [])
      .filter(eq => {
        const equipoId = eq.id_equipo;
        const conjuntosReales = (conjuntosPorEq[equipoId] || []).filter(cj => cj !== "_ALL_");
        if (!conjuntosPorEq[equipoId]) return true;
        if (conjuntosReales.length === 0) return false;
        const otraFila = combos.find((c, i) => i !== index && c.equipo?.value === equipoId);
        if (!otraFila) return true;
        if (!otraFila.conjuntos) return false;
        const usados = combos
          .filter((c, i) => i !== index && c.equipo?.value === equipoId && c.conjuntos)
          .map(c => c.conjuntos.value);
        return conjuntosReales.some(cj => !usados.includes(cj));
      })
      .map(eq => ({ value: eq.id_equipo, label: `${eq.nro_equipo} - ${eq.nombre_equipo}`, raw: eq }));
  };

  // Cargar conjuntos por equipo
  useEffect(() => {
    let stop = false;
    (async () => {
      const nuevos = {};
      for (const combo of combinaciones) {
        const equipoId = combo.equipo?.value;
        if (!equipoId) continue;
        try {
          const res = await api.get(`/listado/planos/${equipoId}/conjuntos`);
          nuevos[equipoId] = res.data || [];
        } catch {
          nuevos[equipoId] = [];
        }
      }
      if (!stop) setConjPorEq(nuevos);
    })();
    return () => { stop = true; };
  }, [combinaciones]);

  // Opciones de conjunto por fila
  useEffect(() => {
    let stop = false;
    (async () => {
      const out = {};
      for (let index = 0; index < combinaciones.length; index++) {
        const equipoId = combinaciones[index].equipo?.value;
        if (!equipoId) {
          out[index] = [];
          continue;
        }
        const existentes = conjPorEq[equipoId] || [];
        const usados = combinaciones
          .filter((_, i) => i !== index)
          .filter(c => c.equipo?.value === equipoId && c.conjuntos)
          .map(c => c.conjuntos.value);
        const disponibles = existentes
          .filter(cj => !usados.includes(cj))
          .map(cj => ({ value: cj, label: cj }));
        out[index] = [{ value: "_ALL_", label: "Todos" }, ...disponibles];
      }
      if (!stop) setOpcConjuntoFila(out);
    })();
    return () => { stop = true; };
  }, [combinaciones, conjPorEq]);

  return (
    <>
      <div className="border rounded">
        <div className="p-3 bg-light border rounded">
          <h5 className="fw-bold mb-1">Control Avance PMT - M&H</h5>
        </div>
        <div className="p-3 mt-1">
          {combinaciones.map((c, index) => {
            const opcionesEquipo = obtenerOpcionesEquipoFiltradas
              ? obtenerOpcionesEquipoFiltradas("pmt", index, c.ot?.value)
              : (equiposPorOt[c.ot?.value] || [])
                .map(eq => ({ value: eq.id_equipo, label: `${eq.nro_equipo} - ${eq.nombre_equipo}`, raw: eq }));

            return (
              <SelectTriple
                key={index}
                index={index}
                ot={c.ot}
                equipo={c.equipo}
                conjuntos={c.conjuntos}
                opcionesOt={opcionesOt}
                opcionesEquipo={opcionesEquipo}
                opcionesConjunto={opcConjuntoFila[index] || []}
                onChangeOt={handleOtChange}
                onChangeEquipo={handleEquipoChange}
                onChangeConjunto={handleConjuntoChange}
                onEliminar={eliminarFila}
                mostrarAgregar={false}
                ocultarEliminar={true}
                area={areaSeleccionada}
                opcionesArea={opcionesArea}
                onChangeArea={(_i, sel) => setAreaSeleccionada(sel)}
              />
            );
          })}
        </div>
        <div className="align-items-center mb-2">
          {!defTrabajo && (
            <button
              className="btn btn-success btn-sm"
              disabled={!haySeleccionValida(combinaciones)}
              onClick={() => setDefTrabajo(true)}
            >
              Definir trabajo
            </button>
          )}
        </div>

        {defTrabajo && (
          <TablaControlPlanos
            rows={(planos || []).filter(r =>
              !areaSeleccionada ||
              areaSeleccionada.value === "_ALL_" ||
              (r.area ?? "").toString().trim().toUpperCase() === areaSeleccionada.value
            )}
            setRows={(updater) => {
              setPlanos(prev => (typeof updater === 'function' ? updater(prev) : updater));
            }}
          />
        )}
      </div>
    </>
  );
};

export default Pmt_MH;