import React, { useEffect, useMemo, useState } from "react";
import SelectCotizaciones from "../cotizaciones/SelectCotizaciones";
import { api } from "../../../context/api";

/** Helpers */
const numberOrEmpty = (v) => (v === "" || v === null || v === undefined ? "" : Number(v));
const toNumberSafe = (v) => {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(String(v).replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const fmtCL = (v) => (v == null || v === "" ? "" : Number(v).toLocaleString("es-CL"));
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

/** Modal simple para crear proveedor */
const ModalProveedor = ({ show, onClose, onCreated }) => {
  const [nombre, setNombre] = useState("");
  const [rut, setRut] = useState("");
  const [contacto, setContacto] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setNombre(""); setRut(""); setContacto(""); setError("");
  };

  const crear = async () => {
    setError("");
    if (!nombre.trim()) {
      setError("El nombre es obligatorio");
      return;
    }
    try {
      setSaving(true);
      const { data } = await api.post("/proveedor/create", { nombre, rut, contacto });
      onCreated?.(data);   // espera { id_proveedor, nombre, ... }
      reset();
      onClose?.();
    } catch (e) {
      console.error(e);
      setError("No se pudo crear el proveedor");
    } finally {
      setSaving(false);
    }
  };

  if (!show) return null;
  return (
    <div className="modal d-block" tabIndex="-1" style={{ background: "rgba(0,0,0,.5)" }}>
      <div className="modal-dialog">
        <div className="modal-content">
          <div className="modal-header">
            <h6 className="modal-title">Nuevo proveedor</h6>
            <button type="button" className="btn-close" onClick={onClose} />
          </div>
          <div className="modal-body">
            {error && <div className="alert alert-danger py-1">{error}</div>}
            <div className="mb-2">
              <label className="form-label">Nombre *</label>
              <input className="form-control form-control-sm" value={nombre} onChange={(e)=>setNombre(e.target.value)} />
            </div>
            <div className="mb-2">
              <label className="form-label">RUT</label>
              <input className="form-control form-control-sm" value={rut} onChange={(e)=>setRut(e.target.value)} />
            </div>
            <div className="mb-2">
              <label className="form-label">Contacto</label>
              <input className="form-control form-control-sm" value={contacto} onChange={(e)=>setContacto(e.target.value)} />
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-outline-secondary btn-sm" onClick={onClose} disabled={saving}>Cancelar</button>
            <button className="btn btn-primary btn-sm" onClick={crear} disabled={saving}>
              {saving ? "Creando..." : "Crear proveedor"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/** Vista principal */
const OrdenesCompra = () => {
  // Selects de OT/Equipo (multi) – mismo patrón que en Cotizaciones
  const [otsDisponibles, setOtsDisponibles] = useState([]);
  const [equiposPorOt, setEquiposPorOt] = useState({});
  const [combinaciones, setCombinaciones] = useState([{ ot: null, equipo: null }]);

  // Proveedor / cabecera OC
  const [proveedores, setProveedores] = useState([]);
  const [proveedorSel, setProveedorSel] = useState(null); // { id_proveedor, nombre }
  const [showModalProv, setShowModalProv] = useState(false);
  const [fechaCompra, setFechaCompra] = useState(() => new Date().toISOString().slice(0,10));
  const [moneda, setMoneda] = useState("CLP");
  const [numeroOC, setNumeroOC] = useState("");
  const [observacion, setObservacion] = useState("");

  // Tabla
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);         // filas editables en la tabla
  const [selectedKeys, setSelectedKeys] = useState(new Set());
  const [error, setError] = useState("");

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
    setCombinaciones(prev => prev.filter((_, i)=> i !== index));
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

      /** 1) PMT F/M → AGRUPAR por (equipo, material, caracteristicas) y convertir a barras 6m */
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
          // inputs editables
          precio_unit: "",
          precio_total: "",
          kg_total: "",
          precio_kg: "",
          // para backend
          ops: Array.from(g.ids).map((id) => ({ table: "pmt", id })), // ids subyacentes
          _isPMTGroup: true,
        };
      });

      /** 2) PMT no F/M (ej. L) + Componentes + Pernos → una fila por ítem */
      const pmtsOtros = [];
      for (const r of resultados) {
        r.pmt.forEach((p, i) => {
          const mat = String(p?.material ?? "").trim().toUpperCase();
          if (mat === "F" || mat === "M") return; // ya considerados
          const anyId = firstId(p, ["id", "id_pmt", "id_listado_pmt", "id_pmt_mh", "id_material"]) ?? `${r.id_equipo}-L-${i}`;
          const listIdPmt = firstId(p, ["id_listado", "id_listado_pmt"]);
          pmtsOtros.push({
            key: `OC-PMT|${r.id_equipo}|${anyId}${listIdPmt ? `|L${listIdPmt}` : ""}`,
            ot: r.ot, equipo: r.equipo,
            tipo: "Acero",
            categoria: mapCategoriaPMT(mat),
            mat_o_caract: p?.caracteristicas ?? "",
            cantidad: p?.requerido ?? "",
            unidad: "", // si aplica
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
            kg_total: "", // no aplica, pero lo dejamos vacío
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

  /** Edición de inputs por fila */
  const setRowField = (key, field, rawValue) => {
    setRows(prev => prev.map(r => {
      if (r.key !== key) return r;
      let next = { ...r, [field]: rawValue };

      // Reglas de cálculo:
      const isPMT = r.tipo === "Acero"; // tus PMT caen en tipo Acero
      const precioUnit = toNumberSafe(field === "precio_unit" ? rawValue : r.precio_unit);
      const precioTotal = toNumberSafe(field === "precio_total" ? rawValue : r.precio_total);
      const kgTotal    = toNumberSafe(field === "kg_total" ? rawValue : r.kg_total);
      const precioKg   = toNumberSafe(field === "precio_kg" ? rawValue : r.precio_kg);
      const cantidad   = toNumberSafe(r.cantidad) ?? 0;

      // 1) Si cambia precio_unit y hay cantidad → recalcula precio_total
      if (field === "precio_unit" && precioUnit != null) {
        next.precio_total = precioUnit * cantidad;
      }
      // 2) Si cambia precio_total y hay cantidad → recalcula precio_unit
      if (field === "precio_total" && precioTotal != null && cantidad > 0) {
        next.precio_unit = precioTotal / cantidad;
      }
      // 3) PMT: si cambia kg_total y hay precio_total → recalcular precio_kg
      if (isPMT && field === "kg_total" && kgTotal != null && kgTotal > 0) {
        const total = toNumberSafe(next.precio_total);
        if (total != null) next.precio_kg = total / kgTotal;
      }
      // 4) PMT: si cambia precio_kg y hay kg_total → recalcular precio_total + precio_unit
      if (isPMT && field === "precio_kg" && precioKg != null && kgTotal != null) {
        next.precio_total = precioKg * kgTotal;
        if (cantidad > 0) next.precio_unit = next.precio_total / cantidad;
      }

      return next;
    }));
  };

  /** Selección por fila */
  const addKeys = (keys) => setSelectedKeys(prev => {
    const next = new Set(prev); for (const k of keys) if (k) next.add(k); return next;
  });
  const removeKeys = (keys) => setSelectedKeys(prev => {
    const next = new Set(prev); for (const k of keys) next.delete(k); return next;
  });
  const clearSelection = () => setSelectedKeys(new Set());

  /** Totales (solo filas seleccionadas) */
  const seleccionadas = useMemo(() => rows.filter(r => selectedKeys.has(r.key)), [rows, selectedKeys]);
  const totalSeleccion = useMemo(
    () => seleccionadas.reduce((acc, r) => acc + (Number(r.precio_total) || 0), 0),
    [seleccionadas]
  );

  /** Crear OC (payload mínimo) */
  const generarOC = async () => {
    setError("");
    if (!proveedorSel) { setError("Debes seleccionar un proveedor."); return; }
    if (!numeroOC.trim()) { setError("Debes indicar Nº OC."); return; }
    if (seleccionadas.length === 0) { setError("Selecciona al menos un ítem."); return; }

    // Validaciones simples
    for (const r of seleccionadas) {
      if (toNumberSafe(r.cantidad) == null) { setError("Hay filas sin cantidad válida."); return; }
      if (toNumberSafe(r.precio_total) == null && toNumberSafe(r.precio_unit) == null) {
        setError("Hay filas sin precio. Completa precio unitario o total."); return;
      }
      if (r.tipo === "Acero" && r._isPMTGroup) {
        // sugerimos kg_total para calcular $/kg
        if (toNumberSafe(r.kg_total) == null) {
          // no bloqueamos, pero puedes exigirlo si tu flujo lo requiere
          // setError("Ingresa Kg totales para PMT.");
          // return;
        }
      }
    }

    // Normaliza números
    const norm = (v) => (toNumberSafe(v) ?? 0);

    // Armado de líneas
    const items = seleccionadas.map(r => ({
      tipo: r.tipo === "Perno" ? "perno" : (r.tipo === "Componente" ? "componente" : "pmt"),
      // id_item: si es una fila agrupada de PMT, opcionalmente puedes enviar null y acompañar ids_asociados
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
      numero_oc: numeroOC.trim(),
      id_proveedor: proveedorSel.id_proveedor,
      fecha_compra: fechaCompra,
      moneda,
      observacion,
      items,
    };

    try {
      // POST /oc  (ajusta la URL según tu router)
      await api.post("/oc/create", payload);
      // Tras crear OC, ideal: refrescar la tabla para que esos ítems desaparezcan (de “En cotización” pasan a “Comprado”).
      await generarTablaOC();
      clearSelection();
    } catch (e) {
      console.error(e);
      setError("No se pudo crear la Orden de Compra.");
    }
  };

  /** Proveedor creado desde el modal */
  const onProveedorCreado = (prov) => {
    if (!prov) return;
    // asegura forma { id_proveedor, nombre, ... }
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
          {/* Selector de proveedor y cabecera OC */}
          <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
            <div>
              <label className="form-label mb-1">Proveedor</label>
              <div className="d-flex gap-2">
                <select
                  className="form-select form-select-sm"
                  style={{ minWidth: 260 }}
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
                <button className="btn btn-outline-primary btn-sm" onClick={()=>setShowModalProv(true)}>
                  + Nuevo proveedor
                </button>
              </div>
            </div>

            <div>
              <label className="form-label mb-1">Nº OC</label>
              <input className="form-control form-control-sm" value={numeroOC} onChange={(e)=>setNumeroOC(e.target.value)} />
            </div>

            <div>
              <label className="form-label mb-1">Fecha compra</label>
              <input type="date" className="form-control form-control-sm" value={fechaCompra} onChange={(e)=>setFechaCompra(e.target.value)} />
            </div>

            <div>
              <label className="form-label mb-1">Moneda</label>
              <select className="form-select form-select-sm" value={moneda} onChange={(e)=>setMoneda(e.target.value)}>
                <option value="CLP">CLP</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </div>

            <div className="flex-grow-1">
              <label className="form-label mb-1">Observación</label>
              <input className="form-control form-control-sm" value={observacion} onChange={(e)=>setObservacion(e.target.value)} />
            </div>
          </div>

          {/* Selects de OT/Equipo (multi) */}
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
            <button className="btn btn-outline-secondary btn-sm" onClick={()=>{ setRows([]); setSelectedKeys(new Set()); setError(""); }}>
              Limpiar
            </button>
            <button className="btn btn-primary btn-sm" onClick={generarTablaOC} disabled={loading}>
              {loading ? "Cargando..." : "Mostrar elegibles (En cotización)"}
            </button>
          </div>

          {error && <div className="alert alert-danger py-2">{error}</div>}

          {/* Tabla interactiva */}
          <div className="table-wrap">
            <table className="table table-sm table-bordered align-middle">
              <thead>
                <tr>
                  <th style={{ width: 36 }} className="text-center">
                    <input
                      type="checkbox"
                      checked={rows.length>0 && rows.every(r => selectedKeys.has(r.key))}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedKeys(new Set(rows.map(r => r.key)));
                        else setSelectedKeys(new Set());
                      }}
                    />
                  </th>
                  <th>OT</th>
                  <th>Equipo</th>
                  <th>Material / Característica</th>
                  <th className="text-end">Cantidad</th>
                  <th>Unidad</th>
                  <th className="text-end">Precio unitario</th>
                  <th className="text-end">Precio total</th>
                  <th className="text-end">Kg totales (PMT)</th>
                  <th className="text-end">$ / kg (PMT)</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={10} className="text-center">Cargando…</td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={10} className="text-center">Sin datos para mostrar</td></tr>
                ) : (
                  rows.map((r, i) => {
                    const checked = selectedKeys.has(r.key);
                    const isPMT = r.tipo === "Acero";
                    return (
                      <tr key={r.key ?? `ROW|${i}`}>
                        <td className="text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e)=> {
                              const next = new Set(selectedKeys);
                              if (e.target.checked) next.add(r.key); else next.delete(r.key);
                              setSelectedKeys(next);
                            }}
                          />
                        </td>
                        <td>{r.ot}</td>
                        <td>{r.equipo}</td>
                        <td>{r.mat_o_caract}</td>
                        <td className="text-end">{fmtCL(r.cantidad)}</td>
                        <td>{r.unidad}</td>
                        <td className="text-end">
                          <input
                            className="form-control form-control-sm text-end"
                            value={numberOrEmpty(r.precio_unit)}
                            onChange={(e)=> setRowField(r.key, "precio_unit", e.target.value)}
                          />
                        </td>
                        <td className="text-end">
                          <input
                            className="form-control form-control-sm text-end"
                            value={numberOrEmpty(r.precio_total)}
                            onChange={(e)=> setRowField(r.key, "precio_total", e.target.value)}
                          />
                        </td>
                        <td className="text-end">
                          <input
                            className="form-control form-control-sm text-end"
                            value={isPMT ? numberOrEmpty(r.kg_total) : ""}
                            onChange={(e)=> setRowField(r.key, "kg_total", e.target.value)}
                            disabled={!isPMT}
                            placeholder={isPMT ? "" : "—"}
                          />
                        </td>
                        <td className="text-end">
                          <input
                            className="form-control form-control-sm text-end"
                            value={isPMT ? numberOrEmpty(r.precio_kg) : ""}
                            onChange={(e)=> setRowField(r.key, "precio_kg", e.target.value)}
                            disabled={!isPMT}
                            placeholder={isPMT ? "" : "—"}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={7} />
                  <th className="text-end">Total seleccionado</th>
                  <th className="text-end">{fmtCL(totalSeleccion)}</th>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Botón crear OC */}
          <div className="d-flex justify-content-center mt-3">
            <button className="btn btn-success" onClick={generarOC} disabled={selectedKeys.size === 0}>
              Generar Orden de Compra
            </button>
          </div>
        </div>
      </div>

      <ModalProveedor
        show={showModalProv}
        onClose={()=>setShowModalProv(false)}
        onCreated={onProveedorCreado}
      />
    </div>
  );
};

export default OrdenesCompra;
