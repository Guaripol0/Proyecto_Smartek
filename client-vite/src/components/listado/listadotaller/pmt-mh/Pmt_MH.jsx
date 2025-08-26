// src/components/.../listadotaller/pmt-mh/Pmt_MH.jsx
import React, { useEffect, useState } from "react";
import { api } from "../../../../context/api";
import SelectTriple from "../SelectTriple";

const Pmt_MH = () => {
  const [pestanaActiva, setPestanaActiva] = useState("pmt");

  // Catálogo común (OTs)
  const [otsDisponibles, setOtsDisponibles] = useState([]);

  // --- Estado para PMT ---
  const [combPMT, setCombPMT] = useState([{ ot: null, equipo: null, conjuntos: null }]);
  const [equiposPorOtPMT, setEquiposPorOtPMT] = useState({});
  const [conjPorEqPMT, setConjPorEqPMT] = useState({});
  const [opcConjuntoFilaPMT, setOpcConjuntoFilaPMT] = useState({});

  // --- Estado para M&H ---
  const [combMH, setCombMH] = useState([{ ot: null, equipo: null, conjuntos: null }]);
  const [equiposPorOtMH, setEquiposPorOtMH] = useState({});
  const [conjPorEqMH, setConjPorEqMH] = useState({});
  const [opcConjuntoFilaMH, setOpcConjuntoFilaMH] = useState({});

  // Cargar OTs activas (catálogo)
  useEffect(() => {
    let stop = false;
    (async () => {
      try {
        const { data } = await api.get("/ot/activas");
        if (!stop) setOtsDisponibles(data || []);
      } catch {}
    })();
    return () => { stop = true; };
  }, []);

  const opcionesOt = otsDisponibles.map(ot => ({
    value: ot.id_ot,
    label: `OT ${ot.ot}`,
    raw: ot,
  }));

  // --------------------------
  // Helpers genéricos por pestaña
  // --------------------------
  const agregarFila = (tab) => {
    if (tab === "pmt") setCombPMT(prev => [...prev, { ot: null, equipo: null, conjuntos: null }]);
    else setCombMH(prev => [...prev, { ot: null, equipo: null, conjuntos: null }]);
  };
  const eliminarFila = (tab, index) => {
    if (tab === "pmt") setCombPMT(prev => prev.filter((_, i) => i !== index));
    else setCombMH(prev => prev.filter((_, i) => i !== index));
  };

  const handleOtChange = async (tab, index, selectedOt) => {
    if (tab === "pmt") {
      const nuevas = [...combPMT];
      nuevas[index] = { ot: selectedOt, equipo: null, conjuntos: null };
      setCombPMT(nuevas);
      if (selectedOt && !equiposPorOtPMT[selectedOt.value]) {
        try {
          const { data } = await api.get(`/equipo/ot/${selectedOt.value}`);
          setEquiposPorOtPMT(prev => ({ ...prev, [selectedOt.value]: data || [] }));
        } catch {}
      }
    } else {
      const nuevas = [...combMH];
      nuevas[index] = { ot: selectedOt, equipo: null, conjuntos: null };
      setCombMH(nuevas);
      if (selectedOt && !equiposPorOtMH[selectedOt.value]) {
        try {
          const { data } = await api.get(`/equipo/ot/${selectedOt.value}`);
          setEquiposPorOtMH(prev => ({ ...prev, [selectedOt.value]: data || [] }));
        } catch {}
      }
    }
  };

  const handleEquipoChange = (tab, index, selectedEquipo) => {
    if (tab === "pmt") {
      const nuevas = [...combPMT];
      nuevas[index] = { ...nuevas[index], equipo: selectedEquipo, conjuntos: null };
      setCombPMT(nuevas);
    } else {
      const nuevas = [...combMH];
      nuevas[index] = { ...nuevas[index], equipo: selectedEquipo, conjuntos: null };
      setCombMH(nuevas);
    }
  };

  const handleConjuntoChange = (tab, index, selectedConjunto) => {
    const value = selectedConjunto?.value === "_ALL_" ? null : selectedConjunto;
    if (tab === "pmt") {
      const nuevas = [...combPMT];
      nuevas[index] = { ...nuevas[index], conjuntos: value };
      setCombPMT(nuevas);
    } else {
      const nuevas = [...combMH];
      nuevas[index] = { ...nuevas[index], conjuntos: value };
      setCombMH(nuevas);
    }
  };

  // Equipos “se restan” si otra fila ya tomó todos sus conjuntos
  const obtenerOpcionesEquipoFiltradas = (tab, index, otId) => {
    if (!otId) return [];
    const combos = tab === "pmt" ? combPMT : combMH;
    const porOt = tab === "pmt" ? equiposPorOtPMT : equiposPorOtMH;
    const conjuntosPorEq = tab === "pmt" ? conjPorEqPMT : conjPorEqMH;

    return (porOt[otId] || [])
      .filter(eq => {
        const equipoId = eq.id_equipo;
        const conjuntosReales = (conjuntosPorEq[equipoId] || []).filter(cj => cj !== "_ALL_");
        if (!conjuntosPorEq[equipoId]) return true;                 // aún no sabemos conjuntos → mostrar
        if (conjuntosReales.length === 0) return false;             // no hay conjuntos útiles
        const otraFila = combos.find((c, i) => i !== index && c.equipo?.value === equipoId);
        if (!otraFila) return true;
        if (!otraFila.conjuntos) return false;                       // otra fila tomó "Todos"
        const usados = combos
          .filter((c, i) => i !== index && c.equipo?.value === equipoId && c.conjuntos)
          .map(c => c.conjuntos.value);
        return conjuntosReales.some(cj => !usados.includes(cj));
      })
      .map(eq => ({ value: eq.id_equipo, label: `${eq.nro_equipo} - ${eq.nombre_equipo}`, raw: eq }));
  };

  // Cargar conjuntos por equipo cuando cambian las combinaciones (PMT)
  useEffect(() => {
    let stop = false;
    (async () => {
      const nuevos = {};
      for (const combo of combPMT) {
        const equipoId = combo.equipo?.value;
        if (!equipoId) continue;
        try {
          const res = await api.get(`/listado/pmt/${equipoId}/conjuntos`);
          nuevos[equipoId] = res.data || [];
        } catch { nuevos[equipoId] = []; }
      }
      if (!stop) setConjPorEqPMT(nuevos);
    })();
    return () => { stop = true; };
  }, [combPMT]);

  // Cargar conjuntos por equipo cuando cambian las combinaciones (M&H)
  useEffect(() => {
    let stop = false;
    (async () => {
      const nuevos = {};
      for (const combo of combMH) {
        const equipoId = combo.equipo?.value;
        if (!equipoId) continue;
        try {
          const res = await api.get(`/listado/pmt/${equipoId}/conjuntos`);
          nuevos[equipoId] = res.data || [];
        } catch { nuevos[equipoId] = []; }
      }
      if (!stop) setConjPorEqMH(nuevos);
    })();
    return () => { stop = true; };
  }, [combMH]);

  // Opciones de conjunto por fila (PMT): aplica “Todos” y descarta los ya tomados por otra fila
  useEffect(() => {
    let stop = false;
    (async () => {
      const out = {};
      for (let index = 0; index < combPMT.length; index++) {
        const equipoId = combPMT[index].equipo?.value;
        if (!equipoId) { out[index] = []; continue; }
        const existentes = conjPorEqPMT[equipoId] || [];
        const res = await api.get(`/listado/pmt/${equipoId}/paged?page=1&limit=100`);
        const conDatos = existentes.filter(cj =>
          res.data?.data?.some(p => (p.material === "F" || p.material === "M") && p.conjunto === cj)
        );
        const usados = combPMT
          .filter((_, i) => i !== index)
          .filter(c => c.equipo?.value === equipoId && c.conjuntos)
          .map(c => c.conjuntos.value);
        const disponibles = conDatos
          .filter(cj => !usados.includes(cj))
          .map(cj => ({ value: cj, label: cj }));
        out[index] = [{ value: "_ALL_", label: "Todos" }, ...disponibles];
      }
      if (!stop) setOpcConjuntoFilaPMT(out);
    })();
    return () => { stop = true; };
  }, [combPMT, conjPorEqPMT]);

  // Opciones de conjunto por fila (M&H): misma lógica (puedes cambiar endpoints si M&H usa otros)
  useEffect(() => {
    let stop = false;
    (async () => {
      const out = {};
      for (let index = 0; index < combMH.length; index++) {
        const equipoId = combMH[index].equipo?.value;
        if (!equipoId) { out[index] = []; continue; }
        const existentes = conjPorEqMH[equipoId] || [];
        const res = await api.get(`/listado/pmt/${equipoId}/paged?page=1&limit=100`);
        const conDatos = existentes.filter(cj =>
          res.data?.data?.some(p => (p.material === "F" || p.material === "M") && p.conjunto === cj)
        );
        const usados = combMH
          .filter((_, i) => i !== index)
          .filter(c => c.equipo?.value === equipoId && c.conjuntos)
          .map(c => c.conjuntos.value);
        const disponibles = conDatos
          .filter(cj => !usados.includes(cj))
          .map(cj => ({ value: cj, label: cj }));
        out[index] = [{ value: "_ALL_", label: "Todos" }, ...disponibles];
      }
      if (!stop) setOpcConjuntoFilaMH(out);
    })();
    return () => { stop = true; };
  }, [combMH, conjPorEqMH]);

  return (
    <>
      {/* Tabs */}
      <ul className="nav nav-tabs">
        <li className="nav-item">
          <button
            className={`nav-link ${pestanaActiva === "pmt" ? "active" : ""}`}
            onClick={() => setPestanaActiva("pmt")}
          >
            PMT
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${pestanaActiva === "mh" ? "active" : ""}`}
            onClick={() => setPestanaActiva("mh")}
          >
            M&amp;H
          </button>
        </li>
      </ul>

      <div className="border rounded">
        <div className="p-3 bg-light border rounded">
          <h5 className="fw-bold mb-1">
            {pestanaActiva === "pmt" ? "Control Avance PMT" : "Control Avance M&H"}
          </h5>
        </div>

        {/* PMT: selector triple (múltiples filas) */}
        {pestanaActiva === "pmt" && (
          <div className="mt-3">
            {combPMT.map((combo, index) => (
              <SelectTriple
                key={`pmt-${index}`}
                index={index}
                ot={combo.ot}
                equipo={combo.equipo}
                conjuntos={combo.conjuntos}
                opcionesOt={opcionesOt}
                opcionesEquipo={combo.ot ? obtenerOpcionesEquipoFiltradas("pmt", index, combo.ot.value) : []}
                opcionesConjunto={opcConjuntoFilaPMT[index] || []}
                onChangeOt={(i, sel) => handleOtChange("pmt", i, sel)}
                onChangeEquipo={(i, sel) => handleEquipoChange("pmt", i, sel)}
                onChangeConjunto={(i, sel) => handleConjuntoChange("pmt", i, sel)}
                mostrarAgregar={index === 0}
                onAgregar={() => agregarFila("pmt")}
                onEliminar={(i) => eliminarFila("pmt", i)}
              />
            ))}
          </div>
        )}

        {/* M&H: mismo selector triple, con estado independiente */}
        {pestanaActiva === "mh" && (
          <div className="mt-3">
            {combMH.map((combo, index) => (
              <SelectTriple
                key={`mh-${index}`}
                index={index}
                ot={combo.ot}
                equipo={combo.equipo}
                conjuntos={combo.conjuntos}
                opcionesOt={opcionesOt}
                opcionesEquipo={combo.ot ? obtenerOpcionesEquipoFiltradas("mh", index, combo.ot.value) : []}
                opcionesConjunto={opcConjuntoFilaMH[index] || []}
                onChangeOt={(i, sel) => handleOtChange("mh", i, sel)}
                onChangeEquipo={(i, sel) => handleEquipoChange("mh", i, sel)}
                onChangeConjunto={(i, sel) => handleConjuntoChange("mh", i, sel)}
                mostrarAgregar={index === 0}
                onAgregar={() => agregarFila("mh")}
                onEliminar={(i) => eliminarFila("mh", i)}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default Pmt_MH;
