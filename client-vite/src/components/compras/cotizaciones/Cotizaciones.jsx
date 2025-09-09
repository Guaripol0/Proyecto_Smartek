import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import SelectCotizaciones from "./SelectCotizaciones";
import TablaCotizaciones from "./TablaCotizaciones";

const API = "http://localhost:3001";
const LISTADO = `${API}/listado`;

const Cotizaciones = () => {
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [equiposPorOt, setEquiposPorOt] = useState({});
  const [combinaciones, setCombinaciones] = useState([{ ot: null, equipo: null }]);

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [cubicacion, setCubicacion] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    axios
      .get(`${API}/ot/activas`)
      .then((res) => setOtsDisponibles(res.data))
      .catch((err) => console.error("Error al cargar OTs", err));
  }, []);

  const opcionesOt = useMemo(
    () =>
      (otsDisponibles || []).map((ot) => ({
        value: ot.id_ot,
        label: `OT ${ot.ot}`,
        raw: ot,
      })),
    [otsDisponibles]
  );

  const handleOtChange = async (index, selectedOt) => {
    const nuevas = [...combinaciones];
    nuevas[index].ot = selectedOt;
    nuevas[index].equipo = null;
    setCombinaciones(nuevas);

    if (selectedOt && !equiposPorOt[selectedOt.value]) {
      try {
        const res = await axios.get(`${API}/equipo/ot/${selectedOt.value}`);
        setEquiposPorOt((prev) => ({ ...prev, [selectedOt.value]: res.data || [] }));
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
    setCombinaciones((prev) => prev.filter((_, i) => i !== index));
  };

  const fetchPaged = async (urlBase) => {
    let page = 1;
    const limit = 1000;
    let all = [];
    for (let i = 0; i < 80; i++) {
      const { data } = await axios.get(`${urlBase}?page=${page}&limit=${limit}`);
      const chunk = data?.data ?? [];
      all = all.concat(chunk);
      const totalPages = Number(data?.totalPages ?? 1);
      if (!totalPages || page >= totalPages) break;
      page++;
    }
    return all;
  };

  const joinPair = (a, b) => {
    const A = (a ?? "").toString().trim();
    const B = (b ?? "").toString().trim();
    if (A && B) return `${A} / ${B}`;
    return A || B || "";
  };

  const generarCotizacion = async () => {
    setError(null);
    setLoading(true);
    try {
      const equiposSel = combinaciones.map((c) => c?.equipo?.value).filter(Boolean);
      if (equiposSel.length === 0) {
        setRows([]);
        setCubicacion([]);
        setLoading(false);
        return;
      }

      const resultados = [];
      for (const id_equipo of equiposSel) {
        const combo = combinaciones.find((c) => c?.equipo?.value === id_equipo);
        const otObj = combo?.ot;
        const equipoObj = combo?.equipo;

        const [pmt, componentes, pernos] = await Promise.all([
          fetchPaged(`${LISTADO}/pmt/${id_equipo}/paged`),
          fetchPaged(`${LISTADO}/componentes/${id_equipo}/paged`),
          fetchPaged(`${LISTADO}/pernos/${id_equipo}/paged`),
        ]);

        resultados.push({
          ot: otObj?.label ?? "",
          id_ot: otObj?.value ?? null,
          equipo: equipoObj?.label ?? "",
          id_equipo,
          pmt,
          componentes,
          pernos,
        });
      }

      const grupos = new Map();
      for (const r of resultados) {
        for (const p of r.pmt) {
          const mat = String(p?.material ?? "").trim().toUpperCase();
          if (mat !== "F" && mat !== "M") continue;

          const car = String(p?.caracteristicas ?? "").trim();
          const largo = Number(p?.largo ?? 0) || 0;
          const req = Number(p?.requerido ?? 1) || 1;

          const key = `${r.id_equipo}||${mat}||${car}`;
          const prev =
            grupos.get(key) ??
            {
              id_equipo: r.id_equipo,
              ot: r.ot,
              equipo: r.equipo,
              material: mat,
              caracteristicas: car,
              largo_total_mm: 0,
            };

          prev.largo_total_mm += largo * req;
          grupos.set(key, prev);
        }
      }

      const resumen = Array.from(grupos.values())
        .map((g) => {
          const barras_6m = Math.ceil(g.largo_total_mm / 6000);
          const sobrante_mm = barras_6m * 6000 - g.largo_total_mm;
          return {
            ot: g.ot,
            equipo: g.equipo,
            material: g.material,
            caracteristicas: g.caracteristicas,
            largo_total_mm: g.largo_total_mm,
            barras_6m,
            sobrante_mm,
          };
        })
        .sort(
          (a, b) =>
            a.ot.localeCompare(b.ot) ||
            a.equipo.localeCompare(b.equipo) ||
            a.caracteristicas.localeCompare(b.caracteristicas) ||
            a.material.localeCompare(b.material)
        );

      setCubicacion(resumen);

      const pmtsCubicadosRows = resumen.map((g) => ({
        tipo: "PMT",
        ot: g.ot,
        equipo: g.equipo,
        conjunto: "",
        detalle: "",
        mat_o_caract: joinPair(g.material, g.caracteristicas),
        cat_o_tipo: "Barra 6m",
        cantidad: g.barras_6m,
        extra: "Cubicación",
      }));


      const pmtsNoFMRows = [];
      for (const r of resultados) {
        for (const p of r.pmt) {
          const mat = String(p?.material ?? "").trim().toUpperCase();
          if (mat === "F" || mat === "M") continue;
          pmtsNoFMRows.push({
            tipo: "PMT",
            ot: r.ot,
            equipo: r.equipo,
            conjunto: p?.conjunto ?? "",
            detalle: p?.marca ?? "",
            mat_o_caract: joinPair(p?.material, p?.caracteristicas),
            cat_o_tipo: p?.proceso ?? "",
            cantidad: p?.requerido ?? "",
            extra: "",
          });
        }
      }

      const componentesRows = [];
      for (const r of resultados) {
        for (const c of r.componentes) {
          componentesRows.push({
            tipo: "Componente",
            ot: r.ot,
            equipo: r.equipo,
            conjunto: c?.conjunto ?? "",
            detalle: c?.pieza ?? "",
            // NUEVO
            mat_o_caract: joinPair(c?.material, c?.caracteristica ?? c?.especificacion),
            cat_o_tipo: c?.categoria ?? c?.uso ?? "",
            cantidad: c?.cantidad ?? "",
            extra: c?.unidad ?? "",
          });
        }
      }
      const pernosRows = [];
      for (const r of resultados) {
        for (const pe of r.pernos) {
          pernosRows.push({
            tipo: "Perno",
            ot: r.ot,
            equipo: r.equipo,
            conjunto: "",
            detalle: pe?.descripcion ?? "",
            mat_o_caract: pe?.calidad ?? "",
            cat_o_tipo: pe?.tipo ?? "",
            cantidad: pe?.cantidad ?? "",
            extra: "",
          });
        }
      }

      const unificados = [
        ...pmtsCubicadosRows,
        ...pmtsNoFMRows,
        ...componentesRows,
        ...pernosRows,
      ];

      setRows(unificados);
    } catch (e) {
      console.error(e);
      setError("Ocurrió un problema al generar la cotización.");
    } finally {
      setLoading(false);
    }
  };



  const limpiar = () => {
    setRows([]);
    setCubicacion([]);
    setError(null);
  };

  return (
    <div className="container">
      <div className="card text-center">
        <div className="card-header">
          <h5 className="card-title">Cotizaciones</h5>
        </div>
        <div className="card-body">

          {combinaciones.length > 0 && (
            <SelectCotizaciones
              index={0}
              ot={combinaciones[0].ot}
              equipo={combinaciones[0].equipo}
              opcionesOt={opcionesOt}
              opcionesEquipo={
                combinaciones[0].ot
                  ? (equiposPorOt[combinaciones[0].ot.value] || []).map((eq) => ({
                    value: eq.id_equipo,
                    label: `${eq.nro_equipo} - ${eq.nombre_equipo}`,
                    raw: eq,
                  }))
                  : []
              }
              onChangeOt={handleOtChange}
              onChangeEquipo={handleEquipoChange}
              onAgregar={agregarFila}
              mostrarAgregar={true}
            />
          )}

          {combinaciones.slice(1).map((combo, i) => (
            <SelectCotizaciones
              key={i + 1}
              index={i + 1}
              ot={combo.ot}
              equipo={combo.equipo}
              opcionesOt={opcionesOt}
              opcionesEquipo={
                combo.ot
                  ? (equiposPorOt[combo.ot.value] || []).map((eq) => ({
                    value: eq.id_equipo,
                    label: `${eq.nro_equipo} - ${eq.nombre_equipo}`,
                    raw: eq,
                  }))
                  : []
              }
              onChangeOt={handleOtChange}
              onChangeEquipo={handleEquipoChange}
              onEliminar={eliminarFila}
            />
          ))}

          <div className="d-flex gap-2 justify-content-end mt-3">
            <button className="btn btn-outline-secondary" onClick={limpiar} disabled={loading}>
              Limpiar
            </button>
            <button className="btn btn-primary" onClick={generarCotizacion} disabled={loading}>
              {loading ? "Generando..." : "Generar cotización"}
            </button>
          </div>

          {error && <div className="alert alert-danger mt-3">{error}</div>}

          <hr className="my-3" />

          <TablaCotizaciones loading={loading} cubicacion={cubicacion} rows={rows} />
        </div>
      </div>
    </div>
  );
};

export default Cotizaciones;
