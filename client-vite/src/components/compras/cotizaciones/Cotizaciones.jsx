import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../../context/api";
import SelectCotizaciones from "./SelectCotizaciones";
import TablaCotizaciones, { LeyendaEstados } from "./TablaCotizaciones";
import TablaPlanchasCotizacion from "./TablaPlanchaCotizacion";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const STORAGE_KEY_RECEPCIONES = 'smartek-recepciones-timestamp';
const STORAGE_KEY_COTIZACIONES = 'smartek-cotizaciones-timestamp';

const norm = (s) => String(s || "").trim().toLowerCase();

const formatLargoMM = (mm) => {
  if (!mm || mm <= 0) return "tira";
  const n = Number(mm);
  if (n < 1000) return `tira ${n}mm`;
  const m = n / 1000;
  return `tira ${m % 1 === 0 ? m : parseFloat(m.toFixed(3))}m`;
};

function estadoGrupo(estados) {
  const n = (estados || []).map(norm).filter(Boolean);
  if (n.length === 0) return "Sin cotizar";

  const allSin = n.every(x => x === "sin cotizar");
  const allRecComp = n.every(x => x === "recibido completo");
  const allComp = n.every(x => x === "comprado");
  const anyRecComp = n.includes("recibido completo");
  const anyRecParc = n.includes("recibido parcial");
  const anyEnCot = n.includes("en cotización");
  const anyCompr = n.includes("comprado");
  const anyIncomp = n.includes("compra incompleta");

  if (allSin) return "Sin cotizar";
  if (allRecComp) return "Recibido Completo";
  if (anyRecParc || (anyRecComp && !allRecComp)) return "Recibido Parcial";
  if (allComp) return "Comprado";
  if (anyIncomp) return "Compra Incompleta";
  if (anyCompr && !allComp) return "Compra Incompleta";
  if (anyEnCot) return "En cotización";
  return "En cotización";
}


const fmt = (x) => (x ?? "").toString();

const firstId = (o, candidates) => {
  for (const k of candidates) {
    const v = o?.[k];
    if (v !== undefined && v !== null && v !== "") return String(v);
  }
  return null;
};




const Cotizaciones = ({ combinaciones: combinacionesProp, setCombinaciones: setCombinacionesProp, equiposPorOt: equiposPorOtProp, setEquiposPorOt: setEquiposPorOtProp } = {}) => {

  const parseEspesor = (car) => {
    const m = String(car || "").toUpperCase().match(/PL\s*([0-9]+(?:\.[0-9]+)?)/);
    return m ? `PL ${m[1].replace(/\.0+$/, '')}` : null;
  };
  const [planchasGrupos, setPlanchasGrupos] = useState([]);
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [equiposPorOtLocal, setEquiposPorOtLocal] = useState({});
  const [combinacionesLocal, setCombinacionesLocal] = useState([{ ot: null, equipo: null }]);
  const [estadoPlanchasByEsp, setEstadoPlanchasByEsp] = useState({});

  const combinaciones = combinacionesProp ?? combinacionesLocal;
  const setCombinaciones = setCombinacionesProp ?? setCombinacionesLocal;
  const equiposPorOt = equiposPorOtProp ?? equiposPorOtLocal;
  const setEquiposPorOt = setEquiposPorOtProp ?? setEquiposPorOtLocal;

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [modoSeleccion, setModoSeleccion] = useState('ot_equipo');
  const [terminoBusqueda, setTerminoBusqueda] = useState('');
  const [sugerencias, setSugerencias] = useState([]);
  const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
  const [busquedaMaterialActiva, setBusquedaMaterialActiva] = useState('');
  const [loadingBusqueda, setLoadingBusqueda] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState(null);
  const debounceRef = useRef(null);
  const [cubicacion, setCubicacion] = useState([]);
  const [error, setError] = useState(null);

  const [selectedKeys, setSelectedKeys] = useState(new Set());
  const [selectedKeysMaterial, setSelectedKeysMaterial] = useState(new Set());
  const [rowsMaterial, setRowsMaterial] = useState([]); 
  const [filtroEstado, setFiltroEstado] = useState(null);

  const fetchAll = async (endpoint) => {
    const { data } = await api.get(endpoint);
    return data || [];
  };

  const exportarPDFSeleccionados = async () => {
    const inclMarcadas = planchasGrupos.filter(p => p.incluir);
    const planchasIncluidas = inclMarcadas.filter(
      p => Number(p.ancho_mm) > 0 && Number(p.alto_mm) > 0 && Number(p.cantidad) > 0
    );
    const inclMarcadasIdx = planchasGrupos
      .map((p, idx) => ({ ...p, idx }))
      .filter(p => p.incluir);

    if (planchasIncluidas.length > 0) {
      const payload = {
        items: planchasIncluidas.map(p => ({
          id_ot: p.id_ot,
          id_equipo: p.id_equipo,
          espesor_label: p.espesor_label,
          ancho_mm: Number(p.ancho_mm),
          alto_mm: Number(p.alto_mm),
          cantidad: Number(p.cantidad),
          ids_pmt: (p.ids_pmt || []).map(Number),
        })),
      };
      try {
        await api.post("/cotizacion/planchas", payload);
      } catch (e) {
        console.error("No se pudo crear planchas persistentes", e);
      }
    }

    const seleccionadas = [
      ...rowsMaterial.filter(r => selectedKeysMaterial.has(r.key)),
      ...rows.filter(r => selectedKeys.has(r.key)),
    ];

    if (seleccionadas.length === 0 && planchasIncluidas.length === 0) {
      const algunaMarcadaSinMedidas = inclMarcadas.length > 0;
      alert(
        algunaMarcadaSinMedidas
          ? "Hay planchas marcadas sin medidas válidas (Ancho, Alto y Cantidad). Complétalas o selecciona filas."
          : "Selecciona filas o marca alguna plancha para incluir en el PDF."
      );
      return;
    }

    try {
      const opsSet = new Set();
      for (const r of seleccionadas) {
        (r.ops || []).forEach((op) => {
          if (op?.table && op?.id != null) opsSet.add(`${op.table}|${op.id}`);
        });
      }
      for (const p of planchasIncluidas) {
        (p.ids_pmt || []).forEach((id) => opsSet.add(`pmt|${id}`));
      }

      const ops = Array.from(opsSet).map((s) => {
        const [table, id] = s.split("|");
        return { table, id };
      });

      const results = await Promise.allSettled(
        ops.map(({ table, id }) => {
          const idNum = Number(id);
          if (!Number.isFinite(idNum)) return Promise.resolve();
          if (table === "pmt") return api.put(`/listado/pmt/update-estado/${idNum}`, { estado_compra: "En cotización" });
          if (table === "perno") return api.put(`/listado/pernos/update-estado/${idNum}`, { estado_compra: "En cotización" });
          if (table === "componente") return api.put(`/listado/componente/update-estado/${idNum}`, { estado_compra: "En cotización" });
          if (table === "electrico") return api.put(`/listado/electrico/update-estado/${idNum}`, { estado_compra: "En cotización" });
          return Promise.resolve();
        })
      );

      const okPairSet = new Set();
      results.forEach((res, i) => {
        if (res.status === "fulfilled")
          okPairSet.add(`${ops[i].table}|${ops[i].id}`);
      });
      const actualizarEstadoRow = (r) => {
        const misOps = (r.ops || []).map((op) => ({ table: op.table, id: op.id }));
        const todasOk = misOps.length > 0 && misOps.every((op) => okPairSet.has(`${op.table}|${op.id}`));
        return todasOk ? { ...r, estado: "En cotización" } : r;
      };
      setRows(prev => prev.map(actualizarEstadoRow));
      setRowsMaterial(prev => prev.map(actualizarEstadoRow));
    } catch (e) {
      console.error("No se pudo actualizar estado_compra:", e);
    }

    setPlanchasGrupos(prev =>
      prev.map((x, i) => {
        const fueIncluida = inclMarcadasIdx.some(p =>
          p.idx === i &&
          Number(p.ancho_mm) > 0 &&
          Number(p.alto_mm) > 0 &&
          Number(p.cantidad) > 0
        );
        return fueIncluida
          ? { ...x, incluir: false, estado: 'En cotización' }
          : x;
      })
    );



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

    setCombinaciones((c) => [...c]);
  };


  const togglePlanchaSeleccion = (idx, checked) => {
    setPlanchasGrupos(prev => prev.map((x, i) => i === idx ? { ...x, incluir: checked } : x));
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

  const addKeysMaterial = (keys) => setSelectedKeysMaterial(prev => { const next = new Set(prev); for (const k of keys) if (k) next.add(k); return next; });
  const removeKeysMaterial = (keys) => setSelectedKeysMaterial(prev => { const next = new Set(prev); for (const k of keys) next.delete(k); return next; });
  const clearSelectionMaterial = () => setSelectedKeysMaterial(new Set());

  const materialesLockeados = useMemo(() => {
    const locked = new Set();
    rowsMaterial.forEach(r => { if (selectedKeysMaterial.has(r.key)) locked.add(r.mat_o_caract); });
    return locked;
  }, [rowsMaterial, selectedKeysMaterial]);

  const resumenSeleccionMaterial = useMemo(() => {
    if (selectedKeysMaterial.size === 0) return [];
    const selRows = rowsMaterial.filter(r => selectedKeysMaterial.has(r.key));
    const grupos = new Map();
    for (const r of selRows) {
      const k = r.mat_o_caract;
      if (!grupos.has(k)) grupos.set(k, { mat_o_caract: k, unidad: r.unidad, largo_total_mm_sum: 0, cantidad_sum: 0, largo_tira_mm: r.largo_tira_mm || 6000, esBarraF: r.unidad === 'barra 6m' });
      const g = grupos.get(k);
      if (r.unidad === 'barra 6m') g.largo_total_mm_sum += Number(r.largo_total_mm) || 0;
      else g.cantidad_sum += Number(r.cantidad) || 0;
    }
    return Array.from(grupos.values()).map(g => ({
      ...g,
      barrasConsolidadas: g.esBarraF ? Math.ceil(g.largo_total_mm_sum / (g.largo_tira_mm || 6000)) : null,
      metrosTotales: g.esBarraF ? (g.largo_total_mm_sum / 1000).toFixed(2) : null,
    }));
  }, [rowsMaterial, selectedKeysMaterial]);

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

  useEffect(() => {
    const equiposSel = (combinaciones || []).map(c => c?.equipo?.value).filter(Boolean);
    if (equiposSel.length !== 1) {
      setEstadoPlanchasByEsp({});
      return;
    }
    const id_equipo_sel = equiposSel[0];

    api.get(`/cotizacion/estado-por-equipo/${id_equipo_sel}`)
      .then(({ data }) => {
        const m = {};
        (data || []).forEach(r => { m[r.espesor_label] = r.estado; });
        setEstadoPlanchasByEsp(m);
      })
      .catch(() => { setEstadoPlanchasByEsp({}); });
  }, [combinaciones]);

  const mapCategoriaPMT = (m) => {
    const mm = String(m ?? "").trim().toUpperCase();
    if (mm === "F") return "Perfil Acero";
    if (mm === "M") return "Acero Redondo";
    if (mm === "L") return "Plancha Acero";
    return "Acero";
  };

  const buscarSugerencias = useCallback((q) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!q || q.trim().length < 2) { setSugerencias([]); setMostrarSugerencias(false); return; }
    debounceRef.current = setTimeout(async () => {
      try {
        const { data } = await api.get('/oc/buscar-material', { params: { q: q.trim() } });
        const seen = new Set();
        const sugs = (data || [])
          .map(r => r.caracteristicas)
          .filter(v => v && !seen.has(v) && seen.add(v))
          .slice(0, 10);
        setSugerencias(sugs);
        setMostrarSugerencias(sugs.length > 0);
      } catch {}
    }, 300);
  }, []);

  const buscarPorMaterial = async (termino = null) => {
    const q = (termino ?? terminoBusqueda).trim();
    if (!q) return;
    setMostrarSugerencias(false);
    setLoadingBusqueda(true);
    setErrorBusqueda(null);
    try {
      const { data } = await api.get('/oc/buscar-material', { params: { q } });
      const equiposMap = new Map();
      for (const it of (data || [])) {
        if (!equiposMap.has(it.id_equipo)) {
          equiposMap.set(it.id_equipo, {
            ot: { value: it.id_ot, label: `OT ${it.ot}`, raw: { id_ot: it.id_ot, ot: it.ot } },
            equipo: { value: it.id_equipo, label: `${it.nro_equipo} - ${it.nombre_equipo}`, raw: { id_equipo: it.id_equipo } }
          });
        }
      }
      if (equiposMap.size === 0) {
        setErrorBusqueda('No se encontraron materiales con ese nombre en las OTs activas.');
        return;
      }
      const combinacionesMaterial = Array.from(equiposMap.values());
      setBusquedaMaterialActiva(q);
      await generarCotizacion(combinacionesMaterial);
    } catch (e) {
      setErrorBusqueda('Error al buscar materiales.');
    } finally {
      setLoadingBusqueda(false);
    }
  };

  const generarCotizacion = async (combinacionesParam = null) => {
    setError(null);
    setLoading(true);
    clearSelection();
    const combosAUsar = Array.isArray(combinacionesParam) ? combinacionesParam : combinaciones;    try {
    const equiposSel = combosAUsar.map((c) => c?.equipo?.value).filter(Boolean);
      
      if (equiposSel.length === 0) {
        setRows([]);
        setCubicacion([]);
        setLoading(false);
        return;
      }

      const resultados = [];
      for (const id_equipo of equiposSel) {
        const combo = combosAUsar.find((c) => c?.equipo?.value === id_equipo);
        const otObj = combo?.ot;
        const equipoObj = combo?.equipo;
        const [pmt, componentes, pernos, electricos] = await Promise.all([
          fetchAll(`/listado/pmt/${id_equipo}/all`),
          fetchAll(`/listado/componentes/${id_equipo}/all`),
          fetchAll(`/listado/pernos/${id_equipo}/all`),
          fetchAll(`/listado/electricos/${id_equipo}/all`),
        ]);

        resultados.push({
          ot: otObj?.label ?? "",
          id_ot: otObj?.value ?? null,
          equipo: equipoObj?.label ?? "",
          id_equipo,
          pmt,
          componentes,
          pernos,
          electricos,
        });
      }

      const compradoMapPorEquipo = new Map();
      for (const r of resultados) {
        const id_equipo = r.id_equipo;
        const mapComprado = await api
          .get("/oc/comprado-por-pmt", { params: { id_equipo } })
          .then(res => res.data)
          .catch(() => ({}));
        compradoMapPorEquipo.set(id_equipo, mapComprado);
      }

      const gruposPend = new Map();   
      const gruposAll = new Map();   

      for (const r of resultados) {
        const mapComprado = compradoMapPorEquipo.get(r.id_equipo) || {};

        for (const p of r.pmt) {
          const mat = String(p?.material ?? "").trim().toUpperCase();
          if (mat !== "F" && mat !== "M") continue;

          const car = String(p?.caracteristicas ?? "").trim();
          const largo = Number(p?.largo ?? 0) || 0;
          const req = Number(p?.requerido ?? 1) || 1;

          const pmtId = firstId(p, ["id", "id_pmt", "id_listado_pmt", "id_pmt_mh", "id_material", "id_listado"]);
          const comprado = Number(mapComprado[String(pmtId)] || 0);
          const pendiente = Math.max(0, req - comprado);

          const key = mat === "M"
            ? `${r.id_equipo}||M||${car}||${largo}`
            : `${r.id_equipo}||${mat}||${car}`;

          const ga = gruposAll.get(key) ?? {
            id_equipo: r.id_equipo, id_ot: r.id_ot,
            ot: r.ot, equipo: r.equipo,
            material: mat, caracteristicas: car,
            largo_item_mm: mat === "M" ? largo : null,
            ids_all: new Set(),
            estados: new Set(),
          };
          if (pmtId) ga.ids_all.add(Number(pmtId));
          ga.estados.add(String(p?.estado_compra ?? "Sin cotizar"));
          gruposAll.set(key, ga);

          if (pendiente > 0) {
            const gp = gruposPend.get(key) ?? {
              id_equipo: r.id_equipo, id_ot: r.id_ot,
              ot: r.ot, equipo: r.equipo,
              material: mat, caracteristicas: car,
              largo_item_mm: mat === "M" ? largo : null,
              largo_total_mm: 0,
              cantidad_pendiente: 0,
              ids_pending: new Set(),
            };
            gp.largo_total_mm += largo * pendiente;
            if (mat === "M") gp.cantidad_pendiente += pendiente;
            if (pmtId) gp.ids_pending.add(Number(pmtId));
            gruposPend.set(key, gp);
          }
        }
      }

      const allKeys = new Set([...gruposAll.keys(), ...gruposPend.keys()]);

      const calcularLargoTiraM = (largo_mm) => {
        if (largo_mm <= 0) return 1000; 
        const metrosExactos = largo_mm / 1000;
        const metrosRedondeados = Math.ceil(metrosExactos);
        const metrosConMargen = (largo_mm % 1000 === 0) ? metrosRedondeados + 1 : metrosRedondeados;
        return Math.min(metrosConMargen, 6) * 1000;
      };

      const resumen = Array.from(allKeys).map(key => {
        const ga = gruposAll.get(key);
        const gp = gruposPend.get(key); 
        const largo_total_mm = gp?.largo_total_mm || 0;
        const material = ga?.material ?? gp?.material;
        
        let cantidad, unidad, largo_tira_mm;
        if (material === "M") {
          const largo_item = ga?.largo_item_mm ?? gp?.largo_item_mm ?? 0;
          const cant_pend = gp?.cantidad_pendiente || 0;
          cantidad = cant_pend;
          largo_tira_mm = largo_item;
          unidad = formatLargoMM(largo_item);
        } else {
          cantidad = Math.ceil(largo_total_mm / 6000);
          unidad = "barra 6m";
          largo_tira_mm = 6000;
        }
        
        const sobrante_mm = cantidad * largo_tira_mm - largo_total_mm;
        const estados = Array.from(ga?.estados || []);
        const estado = estadoGrupo(estados);

        return {
          id_ot: ga?.id_ot ?? gp?.id_ot,
          ot: ga?.ot ?? gp?.ot,
          id_equipo: ga?.id_equipo ?? gp?.id_equipo,
          equipo: ga?.equipo ?? gp?.equipo,
          material: material,
          caracteristicas: ga?.caracteristicas ?? gp?.caracteristicas,
          largo_total_mm,
          cantidad,
          unidad,
          largo_tira_mm,
          sobrante_mm,
          estado,
          ids_all: Array.from(ga?.ids_all || []),
          ids_pending: Array.from(gp?.ids_pending || []),
        };
      }).sort(
        (a, b) =>
          a.ot.localeCompare(b.ot) ||
          a.equipo.localeCompare(b.equipo) ||
          a.caracteristicas.localeCompare(b.caracteristicas) ||
          a.material.localeCompare(b.material)
      );

      const pmtsCubicadosRows = resumen.map(g => {
          const sinLargo = g.ids_pending.length > 0 && g.largo_total_mm === 0;
          const cantidadFinal = sinLargo ? 1 : g.cantidad;
          const mat_o_caract = sinLargo
            ? `${g.caracteristicas} ⚠️ (largo no registrado)`
            : g.caracteristicas;
          return {
            key: `CUBI|${g.id_equipo}|${g.material}|${g.caracteristicas}`,
            ot: g.ot,
            equipo: g.equipo,
            tipo: "Acero",
            categoria: mapCategoriaPMT(g.material),
            mat_o_caract,
            cantidad: cantidadFinal,
            unidad: g.unidad,
            largo_total_mm: g.largo_total_mm,
            largo_tira_mm: g.largo_tira_mm,
            estado: g.estado ?? "Sin cotizar",
            ops: cantidadFinal > 0 ? g.ids_pending.map(id => ({ table: "pmt", id })) : [],
            opsInfo: g.ids_all.length > 0 ? g.ids_all.map(id => ({ table: "pmt", id })) : undefined,
          };
        });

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
            mat_o_caract: p?.caracteristicas ?? "",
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
          
          const descripcion = pe?.descripcion ?? "";
          const calidad = pe?.calidad ?? "";
          const matOCaract = calidad 
            ? `${descripcion}${descripcion && calidad ? " - " : ""}${calidad}` 
            : descripcion;

          pernosRows.push({
            key: `PERN|${r.id_equipo}|${pernoIdNum ?? `GEN-${i}`}`,
            ot: r.ot,
            equipo: r.equipo,
            tipo: "Perno",
            categoria: pe?.tipo ?? "Pernos",
            mat_o_caract: matOCaract,
            cantidad: pe?.cantidad ?? "",
            unidad: pe?.longitud ?? "", 
            estado: pe?.estado_compra ?? "Sin cotizar",
            ops: pernoIdNum ? [{ table: "perno", id: pernoIdNum }] : [],
          });
        });
      }

      const electricosRows = [];
      for (const r of resultados) {
        (r.electricos || []).forEach((e, i) => {
          const anyId =
            firstId(e, ["id", "id_componente", "id_listado_componente"]) ??
            `${r.id_equipo}-ELEC-${i}`;
          const listIdElec = firstId(e, ["id_listado", "id_listado_componente"]);
          
          electricosRows.push({
            key: `ELEC|${r.id_equipo}|${anyId}${listIdElec ? `|L${listIdElec}` : ""}`,
            ot: r.ot,
            equipo: r.equipo,
            tipo: "Eléctrico",
            categoria: e?.categoria ?? e?.uso ?? "Eléctrico",
            mat_o_caract: e?.material ?? "",
            cantidad: e?.cantidad ?? "",
            unidad: e?.unidad ?? "",
            estado: e?.estado_compra ?? "Sin cotizar",
            ops: [{ table: "electrico", id: anyId }],
          });
        });
      }
      setRows(
        ensureUniqueRowKeys([
          ...pmtsCubicadosRows,
          ...pmtsNoFMRows,
          ...componentesRows,
          ...pernosRows,
          ...electricosRows,
        ])
      );
      localStorage.setItem(STORAGE_KEY_COTIZACIONES, Date.now().toString());

      try {
        const grupos = new Map();
        for (const r of resultados) {
          const id_equipo = r.id_equipo;
          const id_ot = r.id_ot;
          const otLabel = r.ot;
          const eqLabel = r.equipo;
          for (const p of (r.pmt || [])) {
            const mat = String(p?.material ?? "").trim().toUpperCase();
            if (mat !== "L") continue;
            const esp = parseEspesor(p?.caracteristicas);
            if (!esp) continue;
            const key = `${id_equipo}|${esp}`;
            const anyId = firstId(p, ["id", "id_pmt", "id_listado_pmt", "id_listado", "id_pmt_mh", "id_material"]);
            const prev = grupos.get(key) || {
              id_ot, id_equipo, ot: otLabel, equipo: eqLabel,
              espesor_label: esp, ids_pmt: new Set(), estados: new Set(),
              ancho_mm: "", alto_mm: "", cantidad: "", incluir: false,
            };
            if (anyId) prev.ids_pmt.add(Number(anyId));
            prev.estados.add(String(p?.estado_compra ?? "Sin cotizar"));
            grupos.set(key, prev);
          }
        }
        const arr = Array.from(grupos.values())
          .map(g => {
            const estados = Array.from(g.estados || []);
            return { ...g, incluir: false, ids_pmt: Array.from(g.ids_pmt), estado: estadoGrupo(estados) };
          })
          .sort((a, b) => a.ot.localeCompare(b.ot) || a.equipo.localeCompare(b.equipo) || a.espesor_label.localeCompare(b.espesor_label));
        setPlanchasGrupos(arr);
      } catch (e) {
        console.error("Error armando grupos de plancha:", e);
        setPlanchasGrupos([]);
      }
    } catch (e) {
      console.error(e);
      setError("Ocurrió un problema al generar la cotización.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (modoSeleccion === 'material' && rows.length > 0) {
      setRowsMaterial(prev => {
        const existingKeys = new Set(prev.map(r => r.key));
        const nuevas = rows.filter(r => !existingKeys.has(r.key));
        return nuevas.length > 0 ? [...prev, ...nuevas] : prev;
      });
      setRows([]); 
    }
  }, [rows, modoSeleccion]);



  useEffect(() => {
    if (modoSeleccion === 'material' && rows.length > 0) {
      setRowsMaterial(prev => {
        const existingKeys = new Set(prev.map(r => r.key));
        const nuevas = rows.filter(r => !existingKeys.has(r.key));
        return nuevas.length > 0 ? [...prev, ...nuevas] : prev;
      });
      setRows([]);  
    }
  }, [rows, modoSeleccion]);

  const limpiar = () => {
    setRows([]);
    setCubicacion([]);
    setPlanchasGrupos([]);
    setError(null);
    clearSelection();
    clearSelectionMaterial();
    setRowsMaterial([]);
    setBusquedaMaterialActiva('');
    setSugerencias([]);
    setMostrarSugerencias(false);
  };

  useEffect(() => {
    const interval = setInterval(() => {
      const lastRecepcion = localStorage.getItem(STORAGE_KEY_RECEPCIONES);
      const lastCotizacion = localStorage.getItem(STORAGE_KEY_COTIZACIONES);

      if (lastRecepcion && lastCotizacion &&
          Number(lastRecepcion) > Number(lastCotizacion)){
          const tieneEquipos = combinaciones.some(c => c?.equipo?.value);
          if (tieneEquipos && !loading) {
            generarCotizacion();
          }
        }
    }, 3000);

    return () => clearInterval(interval);
  }, [combinaciones, loading]);


  const canExport = selectedKeys.size > 0 || selectedKeysMaterial.size > 0 || planchasGrupos.some((p) => p.incluir);

  const esBusquedaPlancha = modoSeleccion === 'material' && busquedaMaterialActiva && /(^PL\s*\d+|^PLANCHA)/i.test(busquedaMaterialActiva);
  const planchasAMostrar = useMemo(() => {
    if (!esBusquedaPlancha) return planchasGrupos;
    const q = busquedaMaterialActiva.toLowerCase().replace('plancha', '').trim();
    return planchasGrupos.filter(g => g.espesor_label.toLowerCase().includes(q));
  }, [planchasGrupos, esBusquedaPlancha, busquedaMaterialActiva]);
  const estaCargando = loading || loadingBusqueda;
  const mostrarTablaNormal = estaCargando || modoSeleccion === 'ot_equipo' || (modoSeleccion === 'material' && !esBusquedaPlancha);
  const mostrarTablaPlanchas = !estaCargando && ((modoSeleccion === 'ot_equipo' && planchasGrupos.length > 0) || (esBusquedaPlancha && planchasAMostrar.length > 0));


    return (
      <div className="container-fluid py-3">
        <div className="card shadow">
          
          <div className="card-header">
            <h5 className="card-title mb-0">Cotizaciones</h5>
          </div>
          
          <div className="card-body">
            <div className="d-flex align-items-center mb-4 gap-2">
              <span className="small text-muted me-1">Buscar por:</span>
              <button
                className={`btn btn-sm ${modoSeleccion === 'ot_equipo' ? 'btn-primary' : 'btn-outline-primary'}`}
                onClick={() => { setModoSeleccion('ot_equipo'); setBusquedaMaterialActiva(''); setSugerencias([]); setMostrarSugerencias(false); setErrorBusqueda(null); setRows([]); setPlanchasGrupos([]); clearSelection(); }}
              >
                OT / Equipo
              </button>
              <button
                className={`btn btn-sm ${modoSeleccion === 'material' ? 'btn-primary' : 'btn-outline-primary'}`}
                onClick={() => { setModoSeleccion('material'); setRows([]); setPlanchasGrupos([]); clearSelection(); }}
              >
                <i className="bi bi-search me-1"></i>Material
              </button>
            </div>
  
            {modoSeleccion === 'material' && (
              <div className="mb-3">
                <div className="position-relative">
                  <div className="d-flex gap-2 align-items-center">
                    <div className="flex-grow-1 position-relative">
                      <label className="form-label small mb-1">Buscar material en todas las OTs activas</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Ej: tubular 100x100x4, perno M12..."
                        value={terminoBusqueda}
                        autoComplete="off"
                        onChange={e => { setTerminoBusqueda(e.target.value); buscarSugerencias(e.target.value); }}
                        onKeyDown={e => { if (e.key === 'Enter') buscarPorMaterial(); if (e.key === 'Escape') setMostrarSugerencias(false); }}
                        onBlur={() => setTimeout(() => setMostrarSugerencias(false), 150)}
                        onFocus={() => sugerencias.length > 0 && setMostrarSugerencias(true)}
                      />
                      {mostrarSugerencias && sugerencias.length > 0 && (
                        <ul className="list-group position-absolute w-100 shadow-sm" style={{ zIndex: 1050, top: '100%', maxHeight: '220px', overflowY: 'auto' }}>
                          {sugerencias.map((s, i) => (
                            <li key={i} className="list-group-item list-group-item-action py-1 px-2"
                              style={{ cursor: 'pointer', fontSize: '0.82rem' }}
                              onMouseDown={() => { setTerminoBusqueda(s); setMostrarSugerencias(false); buscarPorMaterial(s); }}
                            >
                              {s}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="d-flex gap-2 align-items-end" style={{ paddingTop: '22px' }}>
                      <button className="btn btn-primary btn-sm" onClick={() => buscarPorMaterial()} disabled={loadingBusqueda || terminoBusqueda.trim().length < 2}>
                        {loadingBusqueda ? <><span className="spinner-border spinner-border-sm me-1" />Buscando...</> : <><i className="bi bi-search me-1" />Buscar</>}
                      </button>
                      {(busquedaMaterialActiva || terminoBusqueda) && (
                        <button className="btn btn-outline-secondary btn-sm" onClick={() => { setTerminoBusqueda(''); setBusquedaMaterialActiva(''); setSugerencias([]); setMostrarSugerencias(false); setRowsMaterial([]); clearSelectionMaterial(); setErrorBusqueda(null); }}>
                          Limpiar
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                {errorBusqueda && <div className="alert alert-danger py-2 mt-2 small">{errorBusqueda}</div>}
                
                {!loadingBusqueda && terminoBusqueda.trim().length >= 2 && !errorBusqueda && rows.length === 0 && busquedaMaterialActiva && (
                  <div className="alert alert-info py-2 mt-2 small">No se encontraron materiales con ese nombre en las OTs activas.</div>
                )}
              </div>
            )}
  
            {modoSeleccion === 'ot_equipo' && (
              <>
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
              </>
            )}
  
            {error && <div className="alert alert-danger mt-3">{error}</div>}
            
            {(mostrarTablaNormal || mostrarTablaPlanchas) && (
            <div className="mt-3">
              <LeyendaEstados filtroEstado={filtroEstado} onSetFiltro={setFiltroEstado} />
            </div>
          )}

            {mostrarTablaNormal && (<>
            {modoSeleccion === 'material' && resumenSeleccionMaterial.length > 0 && (
              <div className="card border-success mb-3" style={{ fontSize: '0.82rem' }}>
                <div className="card-header bg-success text-white py-2 d-flex justify-content-between align-items-center">
                  <strong><i className="bi bi-calculator me-1" />Resumen de selección ({selectedKeysMaterial.size} ítem{selectedKeysMaterial.size !== 1 ? 's' : ''})</strong>
                  <span className="small opacity-75">Se actualiza al seleccionar/deseleccionar filas</span>
                </div>
                <div className="card-body p-0">
                  <table className="table table-sm mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Material / Características</th>
                        <th className="text-end" style={{ width: '120px' }}>Total necesario</th>
                        <th className="text-center" style={{ width: '130px' }}>Barras / Unidades</th>
                        <th className="text-end" style={{ width: '80px' }}>Unidad</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resumenSeleccionMaterial.map((g, i) => (
                        <tr key={i}>
                          <td>{g.mat_o_caract}</td>
                          <td className="text-end text-muted">
                            {g.esBarraF ? `${g.metrosTotales} m` : '—'}
                          </td>
                          <td className="text-center">
                            {g.esBarraF ? (
                              <strong className="text-success" style={{ fontSize: '0.9rem' }}>
                                {g.barrasConsolidadas}
                              </strong>
                            ) : (
                              <strong className="text-primary">{g.cantidad_sum}</strong>
                            )}
                          </td>
                          <td className="text-end text-muted">{g.unidad}</td>
                        </tr>
                      ))}
                    </tbody>
                    {resumenSeleccionMaterial.filter(g => g.esBarraF).length > 1 && (
                      <tfoot className="table-success">
                        <tr>
                          <td colSpan={2} className="text-end fw-semibold">Total barras de 6m:</td>
                          <td className="text-center">
                            <strong style={{ fontSize: '1rem' }}>
                              {resumenSeleccionMaterial.filter(g => g.esBarraF).reduce((s, g) => s + g.barrasConsolidadas, 0)}
                            </strong>
                          </td>
                          <td className="text-muted">barra 6m</td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>
            )}

            <TablaCotizaciones
              loading={estaCargando || loadingBusqueda}
              cubicacion={cubicacion}
              rows={modoSeleccion === 'material' ? rowsMaterial : rows}
              selectedKeys={modoSeleccion === 'material' ? selectedKeysMaterial : selectedKeys}
              onAddKeys={modoSeleccion === 'material' ? addKeysMaterial : addKeys}
              onRemoveKeys={modoSeleccion === 'material' ? removeKeysMaterial : removeKeys}
              onClear={modoSeleccion === 'material' ? clearSelectionMaterial : clearSelection}
              filtroEstado={filtroEstado}
              onSetFiltroEstado={setFiltroEstado}
              busquedaDefault={modoSeleccion === 'material' ? busquedaMaterialActiva : ''}
              modoSeleccion={modoSeleccion}
              materialesLockeados={modoSeleccion === 'ot_equipo' ? materialesLockeados : new Set()}
              selectedKeysMaterial={selectedKeysMaterial}
            />
          </>)}

          {mostrarTablaPlanchas && (
            <TablaPlanchasCotizacion
              planchasGrupos={planchasAMostrar}
              setPlanchasGrupos={setPlanchasGrupos}
              estadoPlanchasByEsp={estadoPlanchasByEsp}
              togglePlanchaSeleccion={togglePlanchaSeleccion}
              filtroEstado={filtroEstado}
            />
          )}
  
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
  
          </div> 
        </div>
      </div>
    );
};


export default Cotizaciones;