import React, { useEffect, useMemo, useState } from "react";
import SelectCotizaciones from "../cotizaciones/SelectCotizaciones";
import { api } from "../../../context/api";
import TablaOrdenesCompra from "./TablaOrdenesCompra";
import ModalProveedor from "./ModalProveedor";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";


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

  const [proveedores, setProveedores] = useState([]);
  const [proveedorSel, setProveedorSel] = useState(null);
  const [showModalProv, setShowModalProv] = useState(false);
  const [fechaCompra, setFechaCompra] = useState(() => new Date().toISOString().slice(0, 10));

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [selectedKeys, setSelectedKeys] = useState(new Set());
  const [error, setError] = useState(""); const IVA_RATE = 0.19;


  const fmtCLP = (n) => (Number(n) || 0).toLocaleString("es-CL");
  const fmtCLPRightDollar = (n) => `${fmtCLP(n)}$`; // moneda a la derecha como en tu Excel
  const toDDMMYYYY = (iso) => {
    if (!iso) return "-";
    const [y, m, d] = iso.split("-");
    return `${d}-${m}-${y}`;
  };

  function exportarOCpdf({ numero_oc, neto, iva_monto, total }, proveedor, fechaCompra, items) {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const W = doc.internal.pageSize.getWidth();
    const M = 40; // margen izquierdo base

    // --- Tipografías ---
    // Por defecto jsPDF usa Helvetica; si quieres Arial exacto,
    // debes registrar la fuente TTF (doc.addFileToVFS + doc.addFont) y luego:
    // doc.setFont("arial", "normal");
    doc.setFont("helvetica", "normal");

    // --- Encabezado empresa ---
    // "SMARTEK SPA" con T y K en rojo como tu Excel
    doc.setFontSize(24);
    doc.setFont("helvetica", "bold");
    const baseY = 36;
    const x0 = M;
    doc.setTextColor(0, 0, 0);
    doc.text("SMAR", x0, baseY);
    const w1 = doc.getTextWidth("SMAR");
    doc.setTextColor(220, 20, 60); // rojo
    doc.text("T", x0 + w1 + 2, baseY);
    const w2 = doc.getTextWidth("T");
    doc.setTextColor(0, 0, 0);
    doc.text("EK SPA", x0 + w1 + w2 + 4, baseY);

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    let y = baseY + 18;
    doc.text("Rut:   77.011.724-0", x0, y); y += 16;
    doc.text("Direccion:  Avda. Carbonifera # 947 LT 3 MZ 4 Parque Ind. Coronel", x0, y); y += 16;
    doc.text("Comuna: Coronel   Ciudad:  Concepcion - VIII Region - Chile", x0, y); y += 16;
    doc.text("Giro:  Venta al por Mayor de Maquinaria, Equipo y Materiales Agropecuarios", x0, y);

    // --- Caja ORDEN DE COMPRA + Nº ---
    const boxW = 260, boxH = 70;
    const boxX = W / 2 - boxW / 2;
    const boxY = baseY + 10;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(1.2);
    doc.rect(boxX, boxY, boxW, boxH); // caja
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("ORDEN DE COMPRA", boxX + boxW / 2, boxY + 22, { align: "center" });
    doc.setFontSize(16);
    doc.text(numero_oc || "-", boxX + boxW / 2, boxY + 46, { align: "center" });

    // --- Bloque proveedor / fecha / contacto (mismo orden del Excel) ---
    y = boxY + boxH + 30;
    const prov = (proveedor?.nombre || "").toUpperCase();
    doc.setFont("helvetica", "bold"); doc.text("Provedor:", x0, y);
    doc.setFont("helvetica", "normal"); doc.text(` ${prov || "-"}`, x0 + 70, y);
    doc.setFont("helvetica", "bold"); doc.text("Fecha:", W - 200, y);
    doc.setFont("helvetica", "normal"); doc.text(` ${toDDMMYYYY(fechaCompra)}`, W - 140, y);
    y += 16;
    doc.setFont("helvetica", "bold"); doc.text("Rut:", x0, y);
    doc.setFont("helvetica", "normal"); doc.text(` ${proveedor?.rut || "-"}`, x0 + 70, y);
    doc.setFont("helvetica", "bold"); doc.text("Contacto:", W - 200, y);
    doc.setFont("helvetica", "normal"); doc.text(` ${proveedor?.contacto || "-"}`, W - 120, y);

    const head = [["Item", "Descripción", "Cant.", "Precio unit.($)", "Precio Total unit.($)", "OT"]];
    const colStyles = {
      0: { cellWidth: 50, halign: "center" },
      1: { cellWidth: 280, halign: "left", overflow: "linebreak" },
      2: { cellWidth: 50, halign: "right" },
      3: { cellWidth: 100, halign: "right" },
      4: { cellWidth: 120, halign: "right" },
      5: { cellWidth: 70, halign: "center" },
    };

    const body = items.map((r, i) => {
      const desc = `${r.categoria ? r.categoria + " " : ""}${r.mat_o_caract || ""}`.trim();
      const qty = Number(r.cantidad) || 0;
      const pu = Number(r.precio_unit ?? (Number(r.precio_total) / (qty || 1))) || 0;
      const pt = Number(r.precio_total ?? (pu * qty)) || 0;
      const ot = (r.ot || "").toString().replace(/^OT\s*/i, "");
      return [
        String(i + 1),
        desc,
        fmtCLP(qty),
        fmtCLPRightDollar(pu),
        fmtCLPRightDollar(pt),
        ot
      ];
    });

    autoTable(doc, {
      head,
      body,
      startY: y + 22,
      margin: { left: M, right: M },
      styles: { fontSize: 10, cellPadding: 6, lineWidth: 0.4, valign: "middle" },
      headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], lineWidth: 0.8 },
      theme: "grid",
      columnStyles: colStyles,
    });

    const yBot = (doc.lastAutoTable?.finalY || y + 22) + 12;

    doc.setFont("helvetica", "normal");
    doc.text("Forma de Pago: Transferencia", M, yBot);
    doc.text("Incluir N° de OC en Factura", M, yBot + 16);
    doc.text("Según Cotizacion N°", M, yBot + 32);

    const tx = W - (M + 220);
    doc.setFont("helvetica", "bold");
    doc.text("Precio Neto", tx, yBot);
    doc.text("19 % IVA", tx, yBot + 16);
    doc.text("Sub-Total", tx, yBot + 32);

    doc.setFont("helvetica", "normal");
    const vx = tx + 130;
    doc.text(fmtCLPRightDollar(neto), vx, yBot, { align: "right" });
    doc.text(fmtCLPRightDollar(iva_monto), vx, yBot + 16, { align: "right" });
    doc.text(fmtCLPRightDollar(total), vx, yBot + 32, { align: "right" });

    const fileName = `${numero_oc} ${prov}`.trim();
    doc.save(`${fileName}.pdf`);
  }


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

      const resultados = [];
      for (const id_equipo of equiposSel) {
        const combo = combinaciones.find(c => c?.equipo?.value === id_equipo);
        const otObj = combo?.ot; const equipoObj = combo?.equipo;

        const [pmt, componentes, pernos] = await Promise.all([
          fetchPaged(`/listado/pmt/${id_equipo}/paged`),
          fetchPaged(`/listado/componentes/${id_equipo}/paged`),
          fetchPaged(`/listado/pernos/${id_equipo}/paged`),
        ]);

        const pmtCot = (pmt || []).filter(x => x?.estado_compra === "En cotización");
        const compCot = (componentes || []).filter(x => x?.estado_compra === "En cotización");
        const pernosCot = (pernos || []).filter(x => x?.estado_compra === "En cotización");

        resultados.push({
          ot: otObj?.label ?? "", id_ot: otObj?.value ?? null,
          equipo: equipoObj?.label ?? "", id_equipo,
          pmt: pmtCot, componentes: compCot, pernos: pernosCot,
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
          const pmtId = firstId(p, ["id", "id_pmt", "id_listado_pmt", "id_pmt_mh", "id_material", "id_listado"]);

          const key = `${r.id_equipo}||${mat}||${car}`;
          const prev = grupos.get(key) ?? {
            id_equipo: r.id_equipo, id_ot: r.id_ot,
            ot: r.ot, equipo: r.equipo, material: mat, caracteristicas: car,
            largo_total_mm: 0, ids: new Set(),
          };
          prev.largo_total_mm += largo * req;
          if (pmtId) prev.ids.add(pmtId);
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

      const pmtsOtros = [];
      for (const r of resultados) {
        r.pmt.forEach((p, i) => {
          const mat = String(p?.material ?? "").trim().toUpperCase();
          if (mat === "F" || mat === "M") return;
          const anyId = firstId(p, ["id", "id_pmt", "id_listado_pmt", "id_pmt_mh", "id_material"]) ?? `${r.id_equipo}-L-${i}`;
          const listIdPmt = firstId(p, ["id_listado", "id_listado_pmt"]);
          pmtsOtros.push({
            key: `OC-PMT|${r.id_equipo}|${anyId}${listIdPmt ? `|L${listIdPmt}` : ""}`,
            ot: r.ot, equipo: r.equipo,
            tipo: "Acero",
            categoria: mapCategoriaPMT(mat),
            mat_o_caract: p?.caracteristicas ?? "",
            cantidad: p?.requerido ?? "",
            unidad: "",
            precio_unit: "",
            precio_total: "",
            kg_total: "",
            precio_kg: "",
            ops: [{ table: "pmt", id: anyId }],
          });
        });
      }

      const compRows = [];
      for (const r of resultados) {
        r.componentes.forEach((c, i) => {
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

      const pernosRows = [];
      for (const r of resultados) {
        r.pernos.forEach((pe, i) => {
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

      setRows(ensureUniqueRowKeys([...pmtFMRows, ...pmtsOtros, ...compRows, ...pernosRows]));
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
      let next = { ...r, [field]: rawValue };

      const isPMT = r.tipo === "Acero";
      const precioUnit = toNumberSafe(field === "precio_unit" ? rawValue : r.precio_unit);
      const precioTotal = toNumberSafe(field === "precio_total" ? rawValue : r.precio_total);
      const kgTotal = toNumberSafe(field === "kg_total" ? rawValue : r.kg_total);
      const precioKg = toNumberSafe(field === "precio_kg" ? rawValue : r.precio_kg);
      const cantidad = toNumberSafe(r.cantidad) ?? 0;

      if (field === "precio_unit" && precioUnit != null) {
        next.precio_total = precioUnit * cantidad;
      }
      if (field === "precio_total" && precioTotal != null && cantidad > 0) {
        next.precio_unit = precioTotal / cantidad;
      }
      if (isPMT && field === "kg_total" && kgTotal != null && kgTotal > 0) {
        const total = toNumberSafe(next.precio_total);
        if (total != null) next.precio_kg = total / kgTotal;
      }
      if (isPMT && field === "precio_kg" && precioKg != null && kgTotal != null) {
        next.precio_total = precioKg * kgTotal;
        if (cantidad > 0) next.precio_unit = next.precio_total / cantidad;
      }

      return next;
    }));
  };

  const addKeys = (keys) => setSelectedKeys(prev => {
    const next = new Set(prev); for (const k of keys) if (k) next.add(k); return next;
  });
  const removeKeys = (keys) => setSelectedKeys(prev => {
    const next = new Set(prev); for (const k of keys) next.delete(k); return next;
  });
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
      if (toNumberSafe(r.cantidad) == null) { setError("Hay filas sin cantidad válida."); return; }
      if (toNumberSafe(r.precio_total) == null && toNumberSafe(r.precio_unit) == null) {
        setError("Hay filas sin precio. Completa precio unitario o total."); return;
      }
      if (r.tipo === "Acero" && r._isPMTGroup) {
        if (toNumberSafe(r.kg_total) == null) {
        }
      }
    }

    const norm = (v) => (toNumberSafe(v) ?? 0);

    const items = seleccionadas.map(r => ({
      tipo: r.tipo === "Perno" ? "perno" : (r.tipo === "Componente" ? "componente" : "pmt"),
      id_item: r._isPMTGroup ? null : (r.ops?.[0]?.id ?? null),
      ids_asociados: r._isPMTGroup ? (r.ops || []).map(op => op.id) : undefined,
      ot: r.ot,
      equipo: r.equipo,
      categoria: r.categoria,
      mat_o_caract: r.mat_o_caract,
      unidad: r.unidad || "",
      cantidad: norm(r.cantidad),
      precio_unit: toNumberSafe(r.precio_unit) ?? (norm(r.precio_total) / (norm(r.cantidad) || 1)),
      precio_total: norm(r.precio_total) || (norm(r.precio_unit) * norm(r.cantidad)),
      kg_total: r.tipo === "Acero" ? toNumberSafe(r.kg_total) : null,
      precio_kg: r.tipo === "Acero" ? toNumberSafe(r.precio_kg) : null,
    }));

    const payload = {
      id_proveedor: proveedorSel.id_proveedor,
      fecha_compra: fechaCompra,
      items,
    };

    try {
      const { data } = await api.post("/oc/create", payload);

      exportarOCpdf(
        {
          numero_oc: data?.numero_oc,
          neto: data?.neto ?? 0,
          iva_monto: data?.iva_monto ?? 0,
          total: data?.total ?? 0,
        },
        proveedorSel,
        fechaCompra,
        items
      );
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
      await Swal.fire({
        icon: "error",
        title: "No se pudo crear la OC",
        text: e?.response?.data || "Inténtalo nuevamente.",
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
          <div className="row g-2 align-items-end mb-3">
            <div className="col-12 col-md-7 col-lg-6">
              <label className="form-label mb-1">Proveedor</label>
              {/* flex-nowrap evita que el botón salte a la línea de abajo */}
              <div className="input-group input-group-sm flex-nowrap">
                {/* flex-grow-1 hace que el select ocupe “casi todo”, pero deja espacio al botón */}
                <select
                  className="form-select form-select-sm flex-grow-1"
                  style={{ minWidth: 240 }}   // ajusta este mínimo si quieres “un poco menos ancho”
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

            <div className="col-12 col-md-4 col-lg-3 ms-md-auto">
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
