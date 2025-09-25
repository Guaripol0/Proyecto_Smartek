import React, { useEffect, useMemo, useState } from "react";
import { api } from "../../../context/api"; 
import SelectCotizaciones from "./SelectCotizaciones";
import TablaCotizaciones from "./TablaCotizaciones";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const fmt = (x) => (x ?? "").toString();

const firstId = (o, candidates) => {
  for (const k of candidates) {
    const v = o?.[k];
    if (v !== undefined && v !== null && v !== "") return String(v);
  }
  return null;
};

// Extrae un ID usable desde la fila (ajústalo si tu key real es otra)
const getRowId = (r) =>
  r.id_listado ?? r.id_pmt ?? r.id_perno ?? r.id_componente ?? r.id ?? r.key;

// Decide la ruta correcta según el tipo de ítem (ajusta los nombres si difieren)
const getUpdateEstadoEndpoint = (r) => {
  const id = getRowId(r);
  const tipo = String(r.tipo || '').toLowerCase();
  if (tipo === 'pmt' || r.id_pmt != null) return `/listado/pmt/update-estado/${id}`;
  if (tipo === 'perno' || r.id_perno != null) return `/listado/pernos/update-estado/${id}`;
  return `/listado/componentes/update-estado/${id}`;
};

const Cotizaciones = () => {
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [equiposPorOt, setEquiposPorOt] = useState({});
  const [combinaciones, setCombinaciones] = useState([{ ot: null, equipo: null }]);

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);       
  const [cubicacion, setCubicacion] = useState([]);
  const [error, setError] = useState(null);

  const [selectedKeys, setSelectedKeys] = useState(new Set());
  
  const exportarPDFSeleccionados = async () => {
    const seleccionadas = rows.filter(r => selectedKeys.has(r.key));
    if (seleccionadas.length === 0) return;
  
    try {
      // 1) Construir set de operaciones únicas table|id desde las filas seleccionadas
      const opsSet = new Set();
      for (const r of seleccionadas) {
        (r.ops || []).forEach(op => {
          if (op?.table && op?.id) opsSet.add(`${op.table}|${op.id}`);
        });
      }
      const ops = Array.from(opsSet).map(s => {
        const [table, id] = s.split("|");
        return { table, id };
      });
  
      // 2) Disparar PUT en paralelo
      const results = await Promise.allSettled(
        ops.map(({ table, id }) => {
          if (table === "pmt") {
            return api.put(`/listado/pmt/update-estado/${id}`, { estado_compra: "En cotización" });
          } else if (table === "perno") {
            return api.put(`/listado/pernos/update-estado/${id}`, { estado_compra: "En cotización" });
          } else if (table === "componente") {
            // OJO: la ruta correcta es singular "componente"
            return api.put(`/listado/componente/update-estado/${id}`, { estado_compra: "En cotización" });
          }
          return Promise.resolve();
        })
      );
  
      // 3) Marcar cuáles operaciones fueron OK
      const okPairSet = new Set();
      results.forEach((res, i) => {
        if (res.status === "fulfilled") okPairSet.add(`${ops[i].table}|${ops[i].id}`);
      });
  
      const fallas = results.filter(r => r.status === "rejected");
      if (fallas.length) {
        console.warn("Algunas actualizaciones fallaron:", fallas);
      }
  
      // 4) Reflejar "En cotización" SOLO si TODAS sus ops salieron bien
      setRows(prev =>
        prev.map(r => {
          if (!selectedKeys.has(r.key)) return r;
          const misOps = r.ops || [];
          const todasOk =
            misOps.length > 0 && misOps.every(op => okPairSet.has(`${op.table}|${op.id}`));
          return todasOk ? { ...r, estado: "En cotización" } : r;
        })
      );
  
    } catch (e) {
      console.error("No se pudo actualizar estado_compra:", e);
    }
  
    // 5) Generar el PDF (sin cambios)
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    doc.setFontSize(12);
    doc.text("Cotización - Ítems seleccionados", 40, 40);
    const head = [["Tipo","Categoría","Material / Característica","Cantidad","Unidad"]];
    const body = seleccionadas.map(r => [
      fmt(r.tipo),
      fmt(r.categoria),
      fmt(r.mat_o_caract),
      fmt(r.cantidad),
      fmt(r.unidad),
    ]);
    autoTable(doc, {
      head, body, startY: 60,
      styles: { fontSize: 10, cellPadding: 6, halign: "left", valign: "middle" },
      headStyles: { fillColor: [33, 150, 243] },
      columnStyles: { 3: { halign: "right" } },
    });
    const fecha = new Date().toISOString().slice(0,10);
    doc.save(`cotizacion_seleccionados_${fecha}.pdf`);
  
    // 6) Si recargas la tabla luego, mantenlo
    await generarCotizacion();
  
    // 7) Limpia la selección para evitar re-exportar por error
    setSelectedKeys(new Set());
  };
  
  
  


  const ensureUniqueRowKeys = (arr) => {
    const seen = new Map(); // baseKey -> count
    return arr.map((r, idx) => {
      const base = r.key ?? `ROW|${idx}`;
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      return n === 1 ? r : { ...r, key: `${base}#${n}` };
    });
  };
  
  const addKeys = (keys) => setSelectedKeys(prev => {
    const next = new Set(prev);
    for (const k of keys) if (k) next.add(k);
    return next;
  });
  const removeKeys = (keys) => setSelectedKeys(prev => {
    const next = new Set(prev);
    for (const k of keys) next.delete(k);
    return next;
  });
  const clearSelection = () => setSelectedKeys(new Set());

  useEffect(() => {
    api
      .get("/ot/activas")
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
        const res = await api.get(`/equipo/ot/${selectedOt.value}`);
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

  const fetchPaged = async (endpoint) => {
    let page = 1;
    const limit = 1000;
    let all = [];
    for (let i = 0; i < 80; i++) {
      const { data } = await api.get(endpoint, { params: { page, limit } });
      const chunk = data?.data ?? [];
      all = all.concat(chunk);
      const totalPages = Number(data?.totalPages ?? 1);
      if (!totalPages || page >= totalPages) break;
      page++;
    }
    return all;
  };

  const mapCategoriaPMT = (m) => {
    const mm = String(m ?? "").trim().toUpperCase();
    if (mm === "F") return "Perfil Acero";
    if (mm === "M") return "Acero Redondo";
    if (mm === "L") return "Plancha Acero";
    return "Acero";
  };

  const generarCotizacion = async () => {
    setError(null);
    setLoading(true);
    clearSelection(); 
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
          fetchPaged(`/listado/pmt/${id_equipo}/paged`),
          fetchPaged(`/listado/componentes/${id_equipo}/paged`),
          fetchPaged(`/listado/pernos/${id_equipo}/paged`),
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
          const estadoCompra = p?.estado_compra ?? "Sin cotizar";

          const pmtId = firstId(p, ["id", "id_pmt", "id_listado_pmt", "id_pmt_mh", "id_material", "id_listado"]);

          const key = `${r.id_equipo}||${mat}||${car}`;
          const prev =
            grupos.get(key) ??
            {
              id_equipo: r.id_equipo,
              id_ot: r.id_ot,
              ot: r.ot,
              equipo: r.equipo,
              material: mat,
              caracteristicas: car,
              largo_total_mm: 0,
              estados: new Set(),
              ids: new Set(),
            };

          prev.largo_total_mm += largo * req;
          prev.estados.add(estadoCompra);
          if (pmtId) prev.ids.add(pmtId);
          grupos.set(key, prev);
        }
      }

      const resumen = Array.from(grupos.values())
        .map((g) => {
          const barras_6m = Math.ceil(g.largo_total_mm / 6000);
          const sobrante_mm = barras_6m * 6000 - g.largo_total_mm;
          const estados = Array.from(g.estados ?? []);
          const estado = estados.length === 1 ? estados[0] : "Mixto";
          return {
            id_ot: g.id_ot,
            ot: g.ot,
            id_equipo: g.id_equipo,
            equipo: g.equipo,
            material: g.material,
            caracteristicas: g.caracteristicas,
            largo_total_mm: g.largo_total_mm,
            barras_6m,
            sobrante_mm,
            estado,
            ids: Array.from(g.ids ?? []),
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
        key: `CUBI|${g.id_equipo}|${g.material}|${g.caracteristicas}`,
        ot: g.ot,
        equipo: g.equipo,
        tipo: "Acero",
        categoria: mapCategoriaPMT(g.material),
        mat_o_caract: g.caracteristicas,
        cantidad: g.barras_6m,
        unidad: "barra 6m",
        estado: g.estado ?? "Sin cotizar",
        ops: (g.ids || []).map((id) => ({table: "pmt", id }))
      }));

      const pmtsNoFMRows = [];
      for (const r of resultados) {
        r.pmt.forEach((p, i) => {
          const mat = String(p?.material ?? "").trim().toUpperCase();
          if (mat === "F" || mat === "M") return;

          const anyId =
            firstId(p, ["id", "id_pmt", "id_listado_pmt", "id_pmt_mh", "id_material"]) ??
            `${r.id_equipo}-L-${i}`;
          const listIdPmt = firstId(p, ["id_listado", "id_listado_pmt"]);

          pmtsNoFMRows.push({
            key: `PMT|${r.id_equipo}|${anyId}${listIdPmt ? `|L${listIdPmt}` : ""}`,
            ot: r.ot,
            equipo: r.equipo,
            tipo: "Acero",
            categoria: mapCategoriaPMT(mat),        
            mat_o_caract:  p?.caracteristicas ?? "",
            cantidad: p?.requerido ?? "",
            unidad: "",
            estado: p?.estado_compra ?? "Sin cotizar",
            ops: [{ table: "pmt", id: anyId }]
          });
        });
      }

       const componentesRows = [];
      for (const r of resultados) {
        r.componentes.forEach((c, i) => {
          const anyId =
            firstId(c, ["id", "id_componente", "id_listado_componente"]) ??
            `${r.id_equipo}-COMP-${i}`;
          const listIdComp = firstId(c, ["id_listado", "id_listado_componente"]);
          componentesRows.push({
            key: `COMP|${r.id_equipo}|${anyId}${listIdComp ? `|L${listIdComp}` : ""}`,
            ot: r.ot,
            equipo: r.equipo,
            tipo: "Componente",
            categoria: c?.categoria ?? c?.uso ?? "",
            mat_o_caract: `${c?.material ?? ""} / ${c?.caracteristica ?? c?.especificacion ?? ""}`.replace(/ \/ $/, ""),
            cantidad: c?.cantidad ?? "",
            unidad: c?.unidad ?? "",
            estado: c?.estado_compra ?? "Sin cotizar",
            ops: [{ table: "componente", id: anyId }],
          });
        });
      }

      const pernosRows = [];
      for (const r of resultados) {
        r.pernos.forEach((pe, i) => {
          const anyId =
            firstId(pe, ["id", "id_perno", "id_listado_perno"]) ??
            `${r.id_equipo}-PERN-${i}`;
          const listIdPerno = firstId(pe, ["id_listado", "id_listado_perno"]);
          pernosRows.push({
            key: `PERN|${r.id_equipo}|${anyId}${listIdPerno ? `|L${listIdPerno}` : ""}`,
            ot: r.ot,
            equipo: r.equipo,
            tipo: "Perno",
            categoria: "Pernos",
            mat_o_caract: pe?.descripcion ?? pe?.calidad ?? "",
            cantidad: pe?.cantidad ?? "",
            unidad: "",
            estado: pe?.estado_compra ?? "Sin cotizar",
            ops: [{ table: "perno", id: anyId }],
          });
        });
      }

      setRows(
        ensureUniqueRowKeys([
        ...pmtsCubicadosRows,
        ...pmtsNoFMRows,
        ...componentesRows,
        ...pernosRows,
        ])
      );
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
    clearSelection();
  };

  return (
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

        <div className="d-flex gap-2 justify-content-center mt-3 mb-3">
          <button className="btn btn-outline-secondary btn-sm" onClick={limpiar} disabled={loading}>
            Limpiar
          </button>
          <button className="btn btn-primary btn-sm" onClick={generarCotizacion} disabled={loading}>
            {loading ? "Cargando..." : "Mostrar materiales a cotizar"}
          </button>
        </div>

        {error && <div className="alert alert-danger mt-3">{error}</div>}

        <TablaCotizaciones
          loading={loading}
          cubicacion={cubicacion}
          rows={rows}
          selectedKeys={selectedKeys}
          onAddKeys={addKeys}
          onRemoveKeys={removeKeys}
          onClear={clearSelection}
        />

<div className="d-flex justify-content-center mt-3">
  <button
    className="btn btn-outline-dark"
    onClick={exportarPDFSeleccionados}
    disabled={selectedKeys.size === 0}
    title={selectedKeys.size === 0 ? "Selecciona filas en la tabla" : ""}
  >
    Exportar PDF para cotizar
  </button>
</div>

      </div>
    </div>
  );
};

export default Cotizaciones;
