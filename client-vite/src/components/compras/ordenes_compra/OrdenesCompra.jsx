import React, { useEffect, useMemo, useState } from "react";
import SelectCotizaciones from "../cotizaciones/SelectCotizaciones";
import { api } from "../../../context/api";
import TablaOrdenesCompra from "./TablaOrdenesCompra";
import ModalProveedor from "./ModalProveedor";
import Swal from "sweetalert2";
import HistorialOC from "./HistorialOC";

const toNumberSafe = (v) => {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(String(v).replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const firstId = (o, candidates) => {
  for (const k of candidates) {
    const v = o?.[k];
    if (v !== undefined && v !== null && v !== "") return String(v);
  }
  return null;
};
const ensureUniqueRowKeys = (arr) => {
  const seen = new Map();
  return arr.map((r, idx) => {
    const base = r.key ?? `ROW|${idx}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? r : { ...r, key: `${base}#${n}` };
  });
};

const OrdenesCompra = () => {
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [equiposPorOt, setEquiposPorOt] = useState({});
  const [combinaciones, setCombinaciones] = useState([{ ot: null, equipo: null }]);
  const [numCotizacion, setNumCotizacion] = useState("");

  const [proveedores, setProveedores] = useState([]);
  const [proveedorSel, setProveedorSel] = useState(null);
  const [showModalProv, setShowModalProv] = useState(false);
  const [fechaCompra, setFechaCompra] = useState(() => new Date().toISOString().slice(0, 10));
  const [dirKey, setDirKey] = useState("taller_1");
  const [tab, setTab] = useState("generar");

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [selectedKeys, setSelectedKeys] = useState(new Set());
  const [error, setError] = useState(""); const IVA_RATE = 0.19;



  useEffect(() => {
    api.get("/ot/activas").then(res => setOtsDisponibles(res.data || [])).catch(console.error);
    api.get("/proveedor/get").then(res => setProveedores(res.data || [])).catch(console.error);
  }, []);

  const opcionesOt = useMemo(
    () => (otsDisponibles || []).map(ot => ({ value: ot.id_ot, label: `OT ${ot.ot}`, raw: ot })),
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
        setEquiposPorOt(prev => ({ ...prev, [selectedOt.value]: res.data || [] }));
      } catch (err) { console.error("Error al cargar equipos", err); }
    }
  };
  const handleEquipoChange = (index, selectedEquipo) => {
    const nuevas = [...combinaciones];
    nuevas[index].equipo = selectedEquipo;
    setCombinaciones(nuevas);
  };
  const agregarFilaCombo = () => {
    const ultimaOt = combinaciones[0]?.ot ?? null;
    setCombinaciones([...combinaciones, { ot: ultimaOt, equipo: null }]);
  };
  const eliminarFilaCombo = (index) => {
    setCombinaciones(prev => prev.filter((_, i) => i !== index));
  };

  const mapCategoriaPMT = (m) => {
    const mm = String(m ?? "").trim().toUpperCase();
    if (mm === "F") return "Perfil Acero";
    if (mm === "M") return "Acero Redondo";
    if (mm === "L") return "Plancha Acero";
    return "Acero";
  };

  const fetchPaged = async (endpoint) => {
    let page = 1; const limit = 1000; let all = [];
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

  const generarTablaOC = async () => {
    setError("");
    setLoading(true);
    setSelectedKeys(new Set());
    try {
      const equiposSel = combinaciones.map(c => c?.equipo?.value).filter(Boolean);
      if (equiposSel.length === 0) { setRows([]); setLoading(false); return; }
  
      const firstId = (o, cands) => {
        for (const k of cands) {
          const v = o?.[k];
          if (v !== undefined && v !== null && v !== "") return v;
        }
        return null;
      };
      const mapCategoriaPMT = (m) => {
        const mm = String(m ?? "").trim().toUpperCase();
        if (mm === "F") return "Perfil Acero";
        if (mm === "M") return "Acero Redondo";
        if (mm === "L") return "Plancha Acero";
        return "Acero";
      };
      const ensureUniqueRowKeys = (arr) => {
        const seen = new Map();
        return arr.map((r, idx) => {
          const base = r.key ?? `ROW|${idx}`;
          const n = (seen.get(base) ?? 0) + 1;
          seen.set(base, n);
          return n === 1 ? r : { ...r, key: `${base}#${n}` };
        });
      };
      const fetchPaged = async (endpoint) => {
        let page = 1, all = [];
        const limit = 1000;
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
  
      const resultados = [];
      // acumulamos mapas {id_pmt: comprado} y {id_cotiz_plancha: comprado} por equipo
      const compradoPmtPorEquipo = new Map();
      const compradoPlanchaPorEquipo = new Map();
  
      for (const id_equipo of equiposSel) {
        const combo = combinaciones.find(c => c?.equipo?.value === id_equipo);
        const otObj = combo?.ot; const equipoObj = combo?.equipo;
  
        const [pmt, componentes, pernos] = await Promise.all([
          fetchPaged(`/listado/pmt/${id_equipo}/paged`),
          fetchPaged(`/listado/componentes/${id_equipo}/paged`),
          fetchPaged(`/listado/pernos/${id_equipo}/paged`),
        ]);
  
        // comprado por PMT (excluye planchas) y por plancha
        const [mapCompradoPmt, mapCompradoPlancha] = await Promise.all([
          api.get("/oc/comprado-por-pmt", { params: { id_equipo } }).then(r => r.data).catch(() => ({})),
          api.get("/oc/comprado-por-plancha", { params: { id_equipo } }).then(r => r.data).catch(() => ({})),
        ]);
        compradoPmtPorEquipo.set(id_equipo, mapCompradoPmt);
        compradoPlanchaPorEquipo.set(id_equipo, mapCompradoPlancha);
  
        resultados.push({
          ot: otObj?.label ?? "", id_ot: otObj?.value ?? null,
          equipo: equipoObj?.label ?? "", id_equipo,
          pmt, componentes, pernos,
        });
      }
  
      const grupos = new Map();
      for (const r of resultados) {
        const mapComprado = compradoPmtPorEquipo.get(r.id_equipo) || {};
        const elegible = (s) => s === 'En cotización' || s === 'Compra Incompleta';
      
        for (const p of r.pmt) {
          if (!elegible(String(p?.estado_compra ?? ''))) continue;
      
          const mat  = String(p?.material ?? "").trim().toUpperCase();
          if (mat !== "F" && mat !== "M") continue;
      
          const car   = String(p?.caracteristicas ?? "").trim();
          const largo = Number(p?.largo ?? 0) || 0;
          const req   = Number(p?.requerido ?? 1) || 1;
      
          const pmtId    = firstId(p, ["id","id_pmt","id_listado_pmt","id_pmt_mh","id_material","id_listado"]);
          const comprado = Number(mapComprado[String(pmtId)] || 0);
          const pendiente = Math.max(0, req - comprado);
          if (pendiente <= 0) continue;
      
          const key = `${r.id_equipo}||${mat}||${car}`;
          const prev = grupos.get(key) ?? {
            id_equipo: r.id_equipo, id_ot: r.id_ot,
            ot: r.ot, equipo: r.equipo, material: mat, caracteristicas: car,
            largo_total_mm: 0, ids: new Set(),
          };
          prev.largo_total_mm += largo * pendiente; // ← usar PENDIENTE
          if (pmtId) prev.ids.add(Number(pmtId));
          grupos.set(key, prev);
        }
      }
      

      const pmtFMRows = Array.from(grupos.values()).map(g => {
        const barras_6m = Math.ceil(g.largo_total_mm / 6000);
        return {
          key: `OC-PMTG|${g.id_equipo}|${g.material}|${g.caracteristicas}`,
          ot: g.ot,
          equipo: g.equipo,
          tipo: "Acero",
          categoria: mapCategoriaPMT(g.material),
          mat_o_caract: g.caracteristicas,
          cantidad: barras_6m,
          unidad: "barra 6m",
          precio_unit: "",
          precio_total: "",
          kg_total: "",
          precio_kg: "",
          ops: Array.from(g.ids).map((id) => ({ table: "pmt", id })),
          _isPMTGroup: true,
        };
      });
  
      // === PMT NO F/M (excluye L) con sugerencia según estado ===
      const pmtsOtros = [];
      for (const r of resultados) {
        const mapComprado = compradoPmtPorEquipo.get(r.id_equipo) || {};
        // elegibles = en cotización o compra incompleta
        const elegible = (s) => s === 'En cotización' || s === 'Compra Incompleta';
        const pmtCot = (r.pmt || []).filter(x => elegible(x?.estado_compra));
      
        pmtCot.forEach((p, i) => {
          const mat = String(p?.material ?? "").trim().toUpperCase();
          if (mat === "F" || mat === "M" || mat === "L") return; // ← “otros” = no F/M ni L
      
          // >>> AQUÍ el cálculo explícito que pediste <<<
          const cantidadRequerida = Number(p?.requerido ?? 1);
          const idPMT = firstId(p, ["id","id_pmt","id_listado_pmt","id_pmt_mh","id_material"]);
          const yaComprado = Number(mapComprado[String(idPMT)] || 0);
          const pendiente = Math.max(0, cantidadRequerida - yaComprado);
      
          const listIdPmt = firstId(p, ["id_listado", "id_listado_pmt"]);
          const cantidadSug =
            (String(p?.estado_compra ?? '') === 'Compra Incompleta')
              ? Math.min(1, pendiente || 1)
              : (pendiente || 0);
      
          pmtsOtros.push({
            key: `OC-PMT|${r.id_equipo}|${idPMT}${listIdPmt ? `|L${listIdPmt}` : ""}`,
            ot: r.ot, equipo: r.equipo,
            tipo: "Acero",
            categoria: mapCategoriaPMT(mat),
            mat_o_caract: p?.caracteristicas ?? "",
            cantidad: cantidadSug,           // sugerida según pendiente/estado
            unidad: "",
            precio_unit: "",
            precio_total: "",
            kg_total: "",
            precio_kg: "",
            ops: [{ table: "pmt", id: idPMT }],
            cantidad_original: pendiente,    // tope del input = PENDIENTE REAL
          });
        });
      }
      
  
      // === Componentes ===
      const compRows = [];
      for (const r of resultados) {
        const elegible = (s) => s === 'En cotización' || s === 'Compra Incompleta';
        (r.componentes || []).filter(x => elegible(x?.estado_compra))
          .forEach((c, i) => {
            const anyId = firstId(c, ["id", "id_componente", "id_listado_componente"]) ?? `${r.id_equipo}-COMP-${i}`;
            const listIdComp = firstId(c, ["id_listado", "id_listado_componente"]);
            compRows.push({
              key: `OC-COMP|${r.id_equipo}|${anyId}${listIdComp ? `|L${listIdComp}` : ""}`,
              ot: r.ot, equipo: r.equipo,
              tipo: "Componente",
              categoria: c?.categoria ?? c?.uso ?? "",
              mat_o_caract: `${c?.material ?? ""} / ${c?.caracteristica ?? c?.especificacion ?? ""}`.replace(/ \/ $/, ""),
              cantidad: c?.cantidad ?? "",
              unidad: c?.unidad ?? "",
              precio_unit: "",
              precio_total: "",
              kg_total: "",
              precio_kg: "",
              ops: [{ table: "componente", id: anyId }],
            });
          });
      }
  
      // === Pernos ===
      const pernosRows = [];
      for (const r of resultados) {
        const elegible = (s) => s === 'En cotización' || s === 'Compra Incompleta';
        (r.pernos || []).filter(x => elegible(x?.estado_compra))
          .forEach((pe, i) => {
            const anyId = firstId(pe, ["id", "id_perno", "id_listado_perno"]) ?? `${r.id_equipo}-PERN-${i}`;
            const listIdPerno = firstId(pe, ["id_listado", "id_listado_perno"]);
            pernosRows.push({
              key: `OC-PERN|${r.id_equipo}|${anyId}${listIdPerno ? `|L${listIdPerno}` : ""}`,
              ot: r.ot, equipo: r.equipo,
              tipo: "Perno",
              categoria: "Pernos",
              mat_o_caract: pe?.descripcion ?? pe?.calidad ?? "",
              cantidad: pe?.cantidad ?? "",
              unidad: "",
              precio_unit: "",
              precio_total: "",
              kg_total: "",
              precio_kg: "",
              ops: [{ table: "perno", id: anyId }],
            });
          });
      }
  
      // === Planchas: usar PENDIENTE (comprado-por-plancha) ===
      const planchasRows = [];
      for (const r of resultados) {
        const { data: dataPl } = await api.get("/cotizacion/planchas", {
          params: { id_ot: r.id_ot, id_equipo: r.id_equipo, estado: "abierta" },
        });
        const planchas = dataPl?.data ?? [];
        const mapCompradoPlancha = compradoPlanchaPorEquipo.get(r.id_equipo) || {};
  
        for (const p of planchas) {
          const compradoPl = Number(mapCompradoPlancha[String(p.id_cotiz_plancha)] || 0);
          const pendientePl = Math.max(0, Number(p.cantidad) - compradoPl);
          if (pendientePl <= 0) continue;
  
          planchasRows.push({
            key: `OC-PLANCHA|${p.id_cotiz_plancha}`,
            ot: r.ot,
            equipo: r.equipo,
            tipo: "Acero",
            categoria: "Plancha Acero",
            mat_o_caract: `${p.espesor_label} — ${p.ancho_mm} x ${p.alto_mm} mm`,
            cantidad: pendientePl,
            unidad: "plancha",
            precio_unit: "",
            precio_total: "",
            kg_total: "",
            precio_kg: "",
            ops: (p.ids_pmt || []).map(id => ({ table: "pmt", id })),
            _isPlancha: true,
            ancho_mm: p.ancho_mm,
            alto_mm: p.alto_mm,
            espesor_label: p.espesor_label,
            ancho_mm_original: p.ancho_mm,
            alto_mm_original: p.alto_mm,
            ref_cotiz_plancha: p.id_cotiz_plancha,
            cantidad_original: pendientePl,
          });
        }
      }
  
      const addMaxOriginal = (arr) => arr.map(r => ({
        ...r,
        cantidad_original: Number(r.cantidad) || 1,
      }));
  
      setRows(
        ensureUniqueRowKeys(
          addMaxOriginal([
            ...pmtFMRows,
            ...pmtsOtros,
            ...compRows,
            ...pernosRows,
            ...planchasRows,
          ])
        )
      );
    } catch (e) {
      console.error(e);
      setError("No se pudo cargar los materiales en 'En cotización'.");
    } finally {
      setLoading(false);
    }
  };
  
  
  const setRowField = (key, field, rawValue) => {
    setRows(prev => prev.map(r => {
      if (r.key !== key) return r;
  
      const dimsUnchanged = r._isPlancha &&
        Number(r.ancho_mm) === Number(r.ancho_mm_original) &&
        Number(r.alto_mm)  === Number(r.alto_mm_original);
  
      // 1) Cantidad
      if (field === "cantidad") {
        const n = Number(rawValue);
        let cantidad;
        if (r._isPlancha) {
          if (dimsUnchanged) {
            const max = Number(r.cantidad_original ?? r.cantidad ?? 0);
            cantidad = Number.isFinite(n) ? Math.max(1, Math.min(n, max || n)) : "";
          } else {
            cantidad = Number.isFinite(n) ? Math.max(1, n) : "";
          }
        } else {
          const max = Number(r.cantidad_original ?? r.cantidad ?? 0);
          cantidad = Number.isFinite(n) ? Math.max(1, Math.min(n, max || n)) : "";
        }
        const next = { ...r, cantidad };
        const q = Number(next.cantidad) || 0;
        const pu = Number(next.precio_unit) || 0;
        return { ...next, precio_total: q * pu };
      }
  
      // 2) Cambia Ancho/Alto de plancha → actualiza descripción
      if (field === "ancho_mm" || field === "alto_mm") {
        const next = { ...r, [field]: Number(rawValue) || "" };
        if (next._isPlancha) {
          const a = Number(next.ancho_mm) || 0;
          const b = Number(next.alto_mm) || 0;
          const esp = String(next.espesor_label || "").trim();
          next.mat_o_caract = `${esp} — ${a} x ${b} mm`;
  
          // si NO cambió (volvió al original) y cantidad supera el máx, recorta
          const nowUnchanged =
            Number(next.ancho_mm) === Number(next.ancho_mm_original) &&
            Number(next.alto_mm)  === Number(next.alto_mm_original);
          if (nowUnchanged) {
            const max = Number(next.cantidad_original ?? next.cantidad ?? 0);
            if (Number(next.cantidad) > max) next.cantidad = max;
          }
        }


        return next;
      }
  
      // 3) Precio unitario recalcula total
      if (field === "precio_unit") {
        const pu = Number(rawValue) || 0;
        const q = Number(r.cantidad) || 0;
        return { ...r, precio_unit: pu, precio_total: q * pu };
      }

      if (field === "ancho_mm" || field === "alto_mm") {
        const n = toNumberSafe(rawValue);
        // vacía si no es número; fuerza a 1 si es <= 0
        return { ...r, [field]: (n == null ? "" : (n <= 0 ? 1 : Math.floor(n))) };
      }
      
  
      return { ...r, [field]: rawValue };
    }));
  };
  
  

  const clearSelection = () => setSelectedKeys(new Set());

  const seleccionadas = useMemo(() => rows.filter(r => selectedKeys.has(r.key)), [rows, selectedKeys]);
  const totalSeleccion = useMemo(
    () => seleccionadas.reduce((acc, r) => acc + (Number(r.precio_total) || 0), 0),
    [seleccionadas]
  );

  const netoSel = totalSeleccion;
  const ivaSel = Math.round(netoSel * IVA_RATE);
  const totalSel = netoSel + ivaSel;

  const generarOC = async () => {
    setError("");
    if (!proveedorSel) { setError("Debes seleccionar un proveedor."); return; }
    if (seleccionadas.length === 0) { setError("Selecciona al menos un ítem."); return; }

    for (const r of seleccionadas) {
      const cant = toNumberSafe(r.cantidad);
      if (cant == null || cant <= 0) {
        setError("Hay filas sin cantidad válida.");
        return;
      }
      const pu = toNumberSafe(r.precio_unit);
      const pt = toNumberSafe(r.precio_total);
      if (pu == null && pt == null) {
        setError("Hay filas sin precio. Completa precio unitario o total.");
        return;
      }
      if (r._isPlancha) {
        const ancho = toNumberSafe(r.ancho_mm);
        const alto = toNumberSafe(r.alto_mm);
        if (ancho == null || alto == null || ancho <= 0 || alto <= 0) {
          setError("Plancha sin dimensiones válidas (Ancho/Alto).");
          return;
        }
        if (!r.espesor_label) {
          setError("Plancha sin espesor (PL xx).");
          return;
        }
      }
    }

    const norm = (v) => (toNumberSafe(v) ?? 0);

    const items = seleccionadas.map(r => {
      const esPlancha = !!r._isPlancha;
      const tipoPayload =
        r.tipo === "Perno" ? "perno" :
          r.tipo === "Componente" ? "componente" :
            "pmt";

      const idsAsociados =
        r._isPMTGroup ? (r.ops || []).map(op => Number(op.id)) :
          esPlancha ? (r.ops || []).map(op => Number(op.id)) :
            undefined;

      const idItem =
        (r._isPMTGroup || esPlancha) ? null : (r.ops?.[0]?.id ?? null);

      return {
        tipo: tipoPayload,
        id_item: idItem != null ? Number(idItem) : null,
        ids_asociados: idsAsociados,
        ot: r.ot,
        equipo: r.equipo,
        categoria: r.categoria,
        mat_o_caract: r.mat_o_caract || "",
        unidad: r.unidad || "",
        cantidad: norm(r.cantidad),
        precio_unit: toNumberSafe(r.precio_unit) ?? (norm(r.precio_total) / (norm(r.cantidad) || 1)),
        precio_total: norm(r.precio_total) || (norm(r.precio_unit) * norm(r.cantidad)),
        kg_total: r.tipo === "Acero" ? toNumberSafe(r.kg_total) : null,
        precio_kg: r.tipo === "Acero" ? toNumberSafe(r.precio_kg) : null,
        ancho_mm: esPlancha ? toNumberSafe(r.ancho_mm) : null,
        alto_mm: esPlancha ? toNumberSafe(r.alto_mm) : null,
        espesor_label: esPlancha ? (r.espesor_label || null) : null,
        ref_cotiz_plancha: esPlancha ? (r.ref_cotiz_plancha || null) : null,
      };
    });

    const payload = {
      id_proveedor: proveedorSel.id_proveedor,
      fecha_compra: fechaCompra,
      num_cotizacion: numCotizacion,
      dir_key: dirKey,
      items,
    };

    try {
      const { data } = await api.post("/oc/create", payload);

      const resp = await api.get(`/oc/${data?.id_oc}/pdf`, {
        responseType: "blob",
        params: { dir: dirKey },
      });
      const blob = new Blob([resp.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${data.numero_oc} ${(proveedorSel?.nombre || "").toUpperCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      const num = data?.numero_oc ?? "(sin número)";
      const neto = data?.neto ?? 0;
      const iva = data?.iva_monto ?? 0;
      const tot = data?.total ?? 0;

      await Swal.fire({
        icon: "success",
        title: "OC creada",
        html: `
    <div style="font-size:1.05rem">Nº <b>${num}</b></div>
    <div class="mt-2" style="text-align:left">
      <div><b>Neto:</b> ${neto.toLocaleString("es-CL")}</div>
      <div><b>IVA (19%):</b> ${iva.toLocaleString("es-CL")}</div>
      <hr style="margin:6px 0" />
      <div><b>Total:</b> ${tot.toLocaleString("es-CL")}</div>
    </div>`,
        timer: 4000,
        timerProgressBar: true,
        showConfirmButton: false,
      });

      await generarTablaOC();
      clearSelection();
    } catch (e) {
      console.error(e);
      let msg = "Error desconocido";
      try {
        if (e?.response?.data instanceof Blob) {
          msg = await e.response.data.text();
        } else if (typeof e?.response?.data === "string") {
          msg = e.response.data;
        }
      } catch { }
      await Swal.fire({
        icon: "error",
        title: "No se pudo crear la OC",
        text: msg,
      });
    }
  };

  const onProveedorCreado = (prov) => {
    if (!prov) return;
    setProveedores(prev => [prov, ...prev]);
    setProveedorSel(prov);
  };

  return (
    <div className="container">
      <div className="card text-center">
        <div className="card-header">
          <h5 className="card-title">Órdenes de compra</h5>
        </div>
        <div className="card-body">
          <ul className="nav nav-tabs mb-3">
            <li className="nav-item">
              <button className={`nav-link ${tab === 'generar' ? 'active' : ''}`} onClick={() => setTab('generar')}>
                Generar OC
              </button>
            </li>
            <li className="nav-item">
              <button className={`nav-link ${tab === 'historial' ? 'active' : ''}`} onClick={() => setTab('historial')}>
                Historial
              </button>
            </li>
          </ul>
          {tab === 'generar' ? (
            <>
              <div className="row g-2 align-items-end mb-3">
                <div className="col-12 col-md-6 col-lg-6">
                  <label className="form-label mb-1">Proveedor</label>
                  <div className="input-group input-group-sm flex-nowrap">
                    <select
                      className="form-select form-select-sm flex-grow-1"
                      style={{ minWidth: 240 }}
                      value={proveedorSel?.id_proveedor ?? ""}
                      onChange={(e) => {
                        const sel = proveedores.find(p => String(p.id_proveedor) === e.target.value);
                        setProveedorSel(sel || null);
                      }}
                    >
                      <option value="">— Seleccionar proveedor —</option>
                      {proveedores.map(p => (
                        <option key={p.id_proveedor} value={p.id_proveedor}>{p.nombre}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-outline-primary"
                      onClick={() => setShowModalProv(true)}
                    >
                      + Nuevo proveedor
                    </button>
                  </div>
                </div>

                <div>
                  <label className="form-label mb-1">Dirección de despacho</label>
                  <select
                    className="form-select form-select-sm"
                    style={{ minWidth: 260 }}
                    value={dirKey}
                    onChange={(e) => setDirKey(e.target.value)}
                  >
                    <option value="taller_1">Parque industrial</option>
                    <option value="taller_2">Villa italia</option>
                  </select>
                </div>

                <div className="col-12 col-md-3 col-lg-3">
                  <label className="form-label mb-1">N° cotización (proveedor)</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={numCotizacion}
                    onChange={(e) => setNumCotizacion(e.target.value)}
                    placeholder="Ej: 2458-2025"
                  />
                </div>

                <div className="col-12 col-md-3 col-lg-3 ms-md-auto">
                  <label className="form-label mb-1">Fecha compra</label>
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    value={fechaCompra}
                    onChange={(e) => setFechaCompra(e.target.value)}
                  />
                </div>
              </div>

              {combinaciones.length > 0 && (
                <SelectCotizaciones
                  index={0}
                  ot={combinaciones[0].ot}
                  equipo={combinaciones[0].equipo}
                  opcionesOt={opcionesOt}
                  opcionesEquipo={
                    combinaciones[0].ot
                      ? (equiposPorOt[combinaciones[0].ot.value] || []).map((eq) => ({
                        value: eq.id_equipo, label: `${eq.nro_equipo} - ${eq.nombre_equipo}`, raw: eq
                      }))
                      : []
                  }
                  onChangeOt={handleOtChange}
                  onChangeEquipo={handleEquipoChange}
                  onAgregar={agregarFilaCombo}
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
                        value: eq.id_equipo, label: `${eq.nro_equipo} - ${eq.nombre_equipo}`, raw: eq
                      }))
                      : []
                  }
                  onChangeOt={handleOtChange}
                  onChangeEquipo={handleEquipoChange}
                  onEliminar={eliminarFilaCombo}
                />
              ))}

              <div className="d-flex gap-2 justify-content-center mt-2 mb-3">
                <button className="btn btn-outline-secondary btn-sm" onClick={() => { setRows([]); setSelectedKeys(new Set()); setError(""); }}>
                  Limpiar
                </button>
                <button className="btn btn-primary btn-sm" onClick={generarTablaOC} disabled={loading}>
                  {loading ? "Cargando..." : "Mostrar elegibles (En cotización)"}
                </button>
              </div>

              {error && <div className="alert alert-danger py-2">{error}</div>}

              <TablaOrdenesCompra
                rows={rows}
                loading={loading}
                selectedKeys={selectedKeys}
                onSelectionChange={setSelectedKeys}
                onFieldChange={setRowField}
                totalSeleccion={totalSeleccion}
              />

              <div className="d-flex justify-content-end gap-4 mt-2">
                <div><b>Neto:</b> {netoSel.toLocaleString("es-CL")}</div>
                <div><b>IVA (19%):</b> {ivaSel.toLocaleString("es-CL")}</div>
                <div><b>Total:</b> {totalSel.toLocaleString("es-CL")}</div>
              </div>

              <div className="d-flex justify-content-center mt-3">
                <button
                  className="btn btn-success"
                  onClick={generarOC}
                  disabled={selectedKeys.size === 0}
                >
                  Generar Orden de Compra
                </button>
              </div>
            </>) : (
            <>
              <HistorialOC proveedores={proveedores} />
            </>
          )}
        </div>
      </div>
      <ModalProveedor
        show={showModalProv}
        onClose={() => setShowModalProv(false)}
        onCreated={onProveedorCreado}
      />
    </div>
  );
};

export default OrdenesCompra;
