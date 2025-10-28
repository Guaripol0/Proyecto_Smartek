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



const Cotizaciones = () => {

  const parseEspesor = (car) => {
    const m = String(car || "").toUpperCase().match(/PL\s*([0-9]+(?:\.[0-9]+)?)/);
    return m ? `PL ${m[1].replace(/\.0+$/,'')}` : null;
  };
  const [planchasGrupos, setPlanchasGrupos] = useState([]); 
  const [planchasAbiertasUI, setPlanchasAbiertasUI] = useState([]);
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [equiposPorOt, setEquiposPorOt] = useState({});
  const [combinaciones, setCombinaciones] = useState([{ ot: null, equipo: null }]);

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);       
  const [cubicacion, setCubicacion] = useState([]);
  const [error, setError] = useState(null);

  const [selectedKeys, setSelectedKeys] = useState(new Set());
  
  const exportarPDFSeleccionados = async () => {
    // plancas marcadas en UI
    const planchasIncluidas = planchasAbiertasUI.filter(p => p.incluir);
  
    // filas seleccionadas de la tabla
    const seleccionadas = rows.filter((r) => selectedKeys.has(r.key));
  
    if (seleccionadas.length === 0 && planchasIncluidas.length === 0) {
      alert("Selecciona filas o marca alguna plancha para incluir en el PDF.");
      return;
    }
  
    try {
      // 1) Construir set de operaciones únicas "table|id" (seleccionadas + pmt de planchas incluidas)
      const opsSet = new Set();
  
      // de seleccionadas
      for (const r of seleccionadas) {
        (r.ops || []).forEach((op) => {
          if (op?.table && op?.id != null) opsSet.add(`${op.table}|${op.id}`);
        });
      }
      // de planchas incluidas (sus PMT asociados)
      for (const p of planchasIncluidas) {
        (p.ids_pmt || []).forEach((id) => opsSet.add(`pmt|${id}`));
      }
  
      const ops = Array.from(opsSet).map((s) => {
        const [table, id] = s.split("|");
        return { table, id };
      });
  
      // 2) Marcar "En cotización" (sólo IDs numéricos válidos)
      const results = await Promise.allSettled(
        ops.map(({ table, id }) => {
          const idNum = Number(id);
          if (!Number.isFinite(idNum)) return Promise.resolve();
          if (table === "pmt")       return api.put(`/listado/pmt/update-estado/${idNum}`, { estado_compra: "En cotización" });
          if (table === "perno")     return api.put(`/listado/pernos/update-estado/${idNum}`, { estado_compra: "En cotización" });
          if (table === "componente")return api.put(`/listado/componente/update-estado/${idNum}`, { estado_compra: "En cotización" });
          return Promise.resolve();
        })
      );
  
      // 3) Reflejar en UI: filas seleccionadas que quedaron OK
      const okPairSet = new Set();
      results.forEach((res, i) => {
        if (res.status === "fulfilled")
          okPairSet.add(`${ops[i].table}|${ops[i].id}`);
      });
      setRows((prev) =>
        prev.map((r) => {
          const misOps = (r.ops || []).map((op) => ({ table: op.table, id: op.id }));
          const todasOk = misOps.length > 0 && misOps.every((op) => okPairSet.has(`${op.table}|${op.id}`));
          return todasOk ? { ...r, estado: "En cotización" } : r;
        })
      );
    } catch (e) {
      console.error("No se pudo actualizar estado_compra:", e);
    }
  
    // 4) PDF: seleccionadas + planchas incluidas
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    doc.setFontSize(12);
    doc.text("Cotización - Ítems seleccionados y planchas", 40, 40);
  
    const planchasRows = planchasIncluidas.map((p) => ({
      tipo: "Acero",
      categoria: "Plancha Acero",
      mat_o_caract: `${p.espesor_label} — ${p.ancho_mm} x ${p.alto_mm} mm`,
      cantidad: p.cantidad,
      unidad: "plancha",
    }));
  
    const filasPDF = [
      ...seleccionadas.map((r) => ({
        tipo: r.tipo,
        categoria: r.categoria,
        mat_o_caract: r.mat_o_caract,
        cantidad: r.cantidad,
        unidad: r.unidad,
      })),
      ...planchasRows,
    ];
  
    const head = [["Tipo", "Categoría", "Material / Característica", "Cantidad", "Unidad"]];
    const body = filasPDF.map((r) => [
      fmt(r.tipo),
      fmt(r.categoria),
      fmt(r.mat_o_caract),
      fmt(r.cantidad),
      fmt(r.unidad),
    ]);
  
    autoTable(doc, {
      head,
      body,
      startY: 60,
      styles: { fontSize: 10, cellPadding: 6, halign: "left", valign: "middle" },
      headStyles: { fillColor: [33, 150, 243] },
      columnStyles: { 3: { halign: "right" } },
    });
  
    const fecha = new Date().toISOString().slice(0, 10);
    doc.save(`cotizacion_${fecha}.pdf`);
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
          if (mat === "F" || mat === "M" || mat === "L") return;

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
          const pernoId = firstId(pe, ["id_pernos", "id", "id_listado_perno"]);
          const pernoIdNum = pernoId && !isNaN(Number(pernoId)) ? Number(pernoId) : null;
      
          pernosRows.push({
            key: `PERN|${r.id_equipo}|${pernoIdNum ?? `GEN-${i}`}`,
            ot: r.ot,
            equipo: r.equipo,
            tipo: "Perno",
            categoria: "Pernos",
            mat_o_caract: pe?.descripcion ?? pe?.calidad ?? "",
            cantidad: pe?.cantidad ?? "",
            unidad: "",
            estado: pe?.estado_compra ?? "Sin cotizar",
            ops: pernoIdNum ? [{ table: "perno", id: pernoIdNum }] : [],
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


  // --- Armar grupos de PMT tipo L por espesor para crear solicitudes persistentes ---
useEffect(() => {
  let abort = false;

  async function buildPlanchasGroups() {
    try {
      const combos = (combinaciones || []).filter(c => c?.equipo?.value && c?.ot?.value);
      if (combos.length === 0) { setPlanchasGrupos([]); return; }

      const grupos = new Map(); // key = id_equipo|espesor
      for (const combo of combos) {
        const id_equipo = combo.equipo.value;
        const id_ot = combo.ot.value;
        const otLabel = combo.ot.label;
        const eqLabel = combo.equipo.label;

        const pmt = await fetchPaged(`/listado/pmt/${id_equipo}/paged`);

        for (const p of (pmt || [])) {
          const mat = String(p?.material ?? "").trim().toUpperCase();
          if (mat !== "L") continue;
          const esp = parseEspesor(p?.caracteristicas);
          if (!esp) continue;

          const key = `${id_equipo}|${esp}`;
          const anyId = firstId(p, ["id", "id_pmt", "id_listado_pmt","id_listado","id_pmt_mh","id_material"]);
          const prev = grupos.get(key) || {
            id_ot, id_equipo, ot: otLabel, equipo: eqLabel,
            espesor_label: esp,
            ids_pmt: new Set(),
            // inputs por defecto vacíos
            ancho_mm: "", alto_mm: "", cantidad: ""
          };
          if (anyId) prev.ids_pmt.add(Number(anyId));
          grupos.set(key, prev);
        }
      }

      const arr = Array.from(grupos.values())
        .map(g => ({ ...g, ids_pmt: Array.from(g.ids_pmt) }))
        .sort((a,b) => a.ot.localeCompare(b.ot) || a.equipo.localeCompare(b.equipo) || a.espesor_label.localeCompare(b.espesor_label));

      if (!abort) setPlanchasGrupos(arr);
    } catch (e) {
      console.error("Error armando grupos de plancha:", e);
      if (!abort) setPlanchasGrupos([]);
    }
  }

  buildPlanchasGroups();
  return () => { abort = true; }
}, [combinaciones]);


const crearSolicitudPlancha = async (idx) => {
  const g = planchasGrupos[idx];
  if (!g) return;
  const ancho = Number(g.ancho_mm), alto = Number(g.alto_mm), cant = Number(g.cantidad);
  if (!ancho || !alto || !cant) { alert("Completa Ancho, Alto y Cantidad"); return; }

  const payload = {
    items: [{
      id_ot: g.id_ot,
      id_equipo: g.id_equipo,
      espesor_label: g.espesor_label,
      ancho_mm: ancho,
      alto_mm: alto,
      cantidad: cant,
      ids_pmt: g.ids_pmt
    }]
  };

  try {
    const { data } = await api.post("/cotizacion/planchas", payload);
    if (data?.ok) {
      alert(`Solicitud creada: ${g.espesor_label} — ${ancho} x ${alto} mm (x${cant})`);
      // limpia inputs del grupo para que puedas crear otra si quieres
      setPlanchasGrupos(prev => prev.map((x,i) => i===idx ? { ...x, ancho_mm:"", alto_mm:"", cantidad:"" } : x));
    } else {
      alert("No se pudo crear la solicitud");
    }
  } catch (e) {
    console.error(e);
    alert("Error creando la solicitud");
  }
};

useEffect(() => {
  let alive = true;
  (async () => {
    const arr = [];
    for (const combo of (combinaciones || [])) {
      const id_ot = combo?.ot?.value;
      const id_equipo = combo?.equipo?.value;
      if (!id_ot || !id_equipo) continue;
      try {
        const { data } = await api.get("/cotizacion/planchas", {
          params: { id_ot, id_equipo, estado: "abierta" },
        });
        for (const p of (data?.data || [])) {
          arr.push({
            ...p,
            otLabel: combo?.ot?.label,
            equipoLabel: combo?.equipo?.label,
            incluir: false, // <- por defecto NO se incluyen
          });
        }
      } catch (e) {
        console.warn("GET planchas abiertas", id_ot, id_equipo, e);
      }
    }
    if (alive) setPlanchasAbiertasUI(arr);
  })();
  return () => { alive = false; };
}, [combinaciones]);

const togglePlanchaIncluir = (idx, checked) => {
  setPlanchasAbiertasUI(prev => prev.map((x,i) => i===idx ? { ...x, incluir: checked } : x));
};
const canExport = selectedKeys.size > 0 || planchasAbiertasUI.some(p => p.incluir);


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
    disabled={!canExport}
    title={!canExport ? "Selecciona filas o marca alguna plancha" : ""}
  >
    Exportar PDF para cotizar
  </button>
</div>
{planchasAbiertasUI.length > 0 && (
  <div className="mt-3">
    <h6 className="mb-2">Planchas abiertas (persistentes) – marcar para incluir en PDF</h6>
    <div className="table-wrap">
      <table className="table table-sm table-bordered align-middle">
        <thead>
          <tr>
            <th>Incluir</th>
            <th>OT</th>
            <th>Equipo</th>
            <th>Espesor</th>
            <th className="text-end">Ancho (mm)</th>
            <th className="text-end">Alto (mm)</th>
            <th className="text-end">Cantidad</th>
          </tr>
        </thead>
        <tbody>
          {planchasAbiertasUI.map((p, idx) => (
            <tr key={`PLA_ABIERTA|${p.id_cotiz_plancha}`}>
              <td className="text-center">
                <input
                  type="checkbox"
                  checked={!!p.incluir}
                  onChange={(e) => togglePlanchaIncluir(idx, e.target.checked)}
                />
              </td>
              <td>{p.otLabel}</td>
              <td>{p.equipoLabel}</td>
              <td>{p.espesor_label}</td>
              <td className="text-end">{p.ancho_mm}</td>
              <td className="text-end">{p.alto_mm}</td>
              <td className="text-end">{p.cantidad}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <small className="text-muted">* Sólo se incluirán en el PDF las planchas marcadas.</small>
  </div>
)}

{planchasGrupos.length > 0 && (
  <div className="mt-4">
    <h6 className="mb-2">Planchas (L) por espesor – Crear solicitudes persistentes</h6>
    <div className="table-wrap">
      <table className="table table-sm table-bordered align-middle">
        <thead>
          <tr>
            <th>OT</th>
            <th>Equipo</th>
            <th>Espesor</th>
            <th className="text-end">Ancho (mm)</th>
            <th className="text-end">Alto (mm)</th>
            <th className="text-end">Cantidad</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody>
          {planchasGrupos.map((g, idx) => (
            <tr key={`${g.id_equipo}|${g.espesor_label}`}>
              <td>{g.ot}</td>
              <td>{g.equipo}</td>
              <td>{g.espesor_label}</td>
              <td className="text-end">
                <input
                  className="form-control form-control-sm text-end"
                  value={g.ancho_mm}
                  onChange={(e)=>setPlanchasGrupos(prev=>prev.map((x,i)=> i===idx?{...x, ancho_mm:e.target.value}:x))}
                  placeholder="Ancho"
                  type="number"
                />
              </td>
              <td className="text-end">
                <input
                  className="form-control form-control-sm text-end"
                  value={g.alto_mm}
                  onChange={(e)=>setPlanchasGrupos(prev=>prev.map((x,i)=> i===idx?{...x, alto_mm:e.target.value}:x))}
                  placeholder="Alto"
                  type="number"
                />
              </td>
              <td className="text-end">
                <input
                  className="form-control form-control-sm text-end"
                  value={g.cantidad}
                  onChange={(e)=>setPlanchasGrupos(prev=>prev.map((x,i)=> i===idx?{...x, cantidad:e.target.value}:x))}
                  placeholder="Cant."
                  type="number"
                />
              </td>
              <td>
                <button className="btn btn-sm btn-primary" onClick={()=>crearSolicitudPlancha(idx)}>
                  Crear solicitud
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <small className="text-muted">
      * Estas solicitudes quedan guardadas y luego aparecerán en Ordenes de Compra como filas editables.
    </small>
  </div>
)}

      </div>
    </div>
  );
};


export default Cotizaciones;
