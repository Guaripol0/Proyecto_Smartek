import React, { useEffect, useMemo, useState } from "react";


export const getEstadoStyle = (estado) => {
  const estadoNorm = String(estado || "").trim().toLowerCase();
  
  switch (estadoNorm) {
    case "sin cotizar":
      return { 
        backgroundColor: "#f8d7da",
        color: "#721c24",
        fontWeight: "500"
      };
    case "en cotización":
      return { 
        backgroundColor: "#fff3cd",
        color: "#856404",
        fontWeight: "500"
      };
    case "compra incompleta":
      return { 
        backgroundColor: "#ffe0b2",
        color: "#e65100",
        fontWeight: "500"
      };
    case "comprado":
      return { 
        backgroundColor: "#d1ecf1",
        color: "#0c5460",
        fontWeight: "500"
      };
    case "recibido parcial":
      return { 
        backgroundColor: "#ffe0b2",
        color: "#e65100",
        fontWeight: "500"
      };
    case "recibido completo":
      return { 
        backgroundColor: "#c3e6cb",
        color: "#155724",
        fontWeight: "600"
      };
    default:
      return { 
        backgroundColor: "#e2e3e5",
        color: "#383d41",
        fontWeight: "500"
      };
  }
};

export const LeyendaEstados = () => (
  <div className="mb-3 d-flex flex-wrap gap-2 align-items-center small">
    <span className="text-muted me-2">Leyenda:</span>
    <span className="badge" style={{ ...getEstadoStyle("sin cotizar"), border: '1px solid #ccc' }}>Sin cotizar</span>
    <span className="badge" style={{ ...getEstadoStyle("en cotización"), border: '1px solid #ccc' }}>En cotización</span>
    <span className="badge" style={{ ...getEstadoStyle("compra incompleta"), border: '1px solid #ccc' }}>Compra Incompleta</span>
    <span className="badge" style={{ ...getEstadoStyle("comprado"), border: '1px solid #ccc' }}>Comprado</span>
    <span className="badge" style={{ ...getEstadoStyle("recibido parcial"), border: '1px solid #ccc' }}>Recibido Parcial</span>
    <span className="badge" style={{ ...getEstadoStyle("recibido completo"), border: '1px solid #ccc' }}>Recibido Completo</span>
  </div>
);

const TablaCotizaciones = ({
  loading = false,
  rows = [],
  selectedKeys = new Set(),
  onAddKeys = () => {},
  onRemoveKeys = () => {},
  onClear = () => {},
}) => {
  const [filtroTipo, setFiltroTipo] = useState("TODOS");
  const [filtroCategoria, setFiltroCategoria] = useState("TODAS");
  const [busqueda, setBusqueda] = useState("");

  const estadoLabel = (e) => (e || "").toString();

  const isSinCotizar = (e = "") =>
  String(e || "").trim().toLowerCase() === "sin cotizar";
  const getEstado = (row) =>
  (row?.estado_compra ?? row?.estado ?? "Sin cotizar");

  const isDisabledRow = (row) => !isSinCotizar(getEstado(row))


  const valoresTipo = useMemo(
    () => ["TODOS", ...Array.from(new Set(rows.map((r) => r.tipo).filter(Boolean)))],
    [rows]
  );

  const valoresCategoria = useMemo(
    () => ["TODAS", ...Array.from(new Set(rows.map((r) => r.categoria).filter(Boolean)))],
    [rows]
  );

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return rows.filter((r) => {
      const pasaTipo = filtroTipo === "TODOS" || r.tipo === filtroTipo;
      const pasaCat = filtroCategoria === "TODAS" || r.categoria === filtroCategoria;

      const texto = `${r.ot} ${r.equipo} ${r.tipo} ${r.categoria} ${r.mat_o_caract} ${r.cantidad} ${r.unidad} ${estadoLabel(getEstado(r))}`
      .toLowerCase();

      const pasaTexto = !q || texto.includes(q);
      return pasaTipo && pasaCat && pasaTexto;
    });
  }, [rows, filtroTipo, filtroCategoria, busqueda]);

  const visiblesKeys = useMemo(
    () => filtrados.map((r, i) => r.key ?? `ROW|${i}`),
    [filtrados]
  );

  const elegibles = useMemo(
    () => filtrados.filter((r) => !isDisabledRow(r)),
    [filtrados]
  );

  const elegibleKeys = useMemo(
    () => elegibles.map((r, i) => r.key ?? `ROW|${i}`),
    [elegibles]
  );

  const allElegiblesSelected = useMemo(
    () => elegibleKeys.length > 0 && elegibleKeys.every((k) => selectedKeys.has(k)),
    [elegibleKeys, selectedKeys]
  );

  const toggleFila = (key, checked) => {
    if (!key) return;
    const row = filtrados.find((r) => (r.key ?? "") === key);
    if (row && isDisabledRow(row)) return;
    if (checked) onAddKeys([key]);
    else onRemoveKeys([key]);
  };

  const seleccionarVisibles = () => onAddKeys(elegibleKeys);
  const quitarVisibles = () => onRemoveKeys(visiblesKeys);

  const onChangeTipo = (e) => {
    setFiltroTipo(e.target.value);
    setFiltroCategoria("TODAS");
  };

  const onChangeCategoria = (e) => {
    setFiltroCategoria(e.target.value);
    setFiltroTipo("TODOS");
  };

  useEffect(() => {
    const toRemove = rows
    .filter((r) => !isSinCotizar(getEstado(r)) && selectedKeys.has(r.key))
    .map((r) => r.key);
    if (toRemove.length > 0) onRemoveKeys(toRemove);
  }, [rows, selectedKeys, onRemoveKeys]);



  return (
    <div>
      <LeyendaEstados/>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
        <select
          className="form-select form-select-sm"
          style={{ width: 170 }}
          value={filtroTipo}
          onChange={onChangeTipo}
        >
          {valoresTipo.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>

        <select
          className="form-select form-select-sm"
          style={{ width: 170 }}
          value={filtroCategoria}
          onChange={onChangeCategoria}
        >
          {valoresCategoria.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>

        <input
          className="form-control form-control-sm"
          style={{ maxWidth: 280 }}
          placeholder="Buscar Material/Caract…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />

        <button
          className="btn btn-outline-primary btn-sm"
          onClick={seleccionarVisibles}
          disabled={elegibles.length === 0}
        >
          Seleccionar visibles ({elegibles.length})
        </button>
        <button
          className="btn btn-outline-secondary btn-sm"
          onClick={quitarVisibles}
          disabled={filtrados.length === 0}
        >
          Quitar visibles
        </button>
        <button
          className="btn btn-outline-danger btn-sm"
          onClick={onClear}
          disabled={selectedKeys.size === 0}
        >
          Limpiar selección ({selectedKeys.size})
        </button>
      </div>

      <div className="table-wrap">
        <table className="table table-sm table-bordered table-wide">
          <thead>
            <tr>
              <th style={{ width: 36 }} className="text-center">
                <input
                  type="checkbox"
                  checked={allElegiblesSelected}
                  onChange={(e) =>
                    e.target.checked
                      ? onAddKeys(elegibleKeys)
                      : onRemoveKeys(elegibleKeys)
                  }
                />
              </th>
              <th>OT</th>
              <th>Equipo</th>
              <th>Tipo</th>
              <th>Categoría</th>
              <th>Material / Característica</th>
              <th className="text-end">Cantidad</th>
              <th>Unidad</th>
              <th>Estado</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} className="text-center">Cargando materiales…</td>
              </tr>
            ) : filtrados.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center">Sin materiales para mostrar</td>
              </tr>
            ) : (
              filtrados.map((r, i) => {
                const key = r.key ?? `ROW|${i}`;
                const checked = selectedKeys.has(key);
                const disabled = isDisabledRow(r);
                return (
                  <tr key={key}>
                    <td className="text-center">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        title={disabled ? 'No seleccionable: estado ≠ "Sin cotizar"' : ""}
                        onChange={(e) => toggleFila(key, e.target.checked)}
                      />
                    </td>
                    <td>{r.ot}</td>
                    <td>{r.equipo}</td>
                    <td>{r.tipo}</td>
                    <td>{r.categoria}</td>
                    <td>{r.mat_o_caract}</td>
                    <td className="text-end">{r.cantidad}</td>
                    <td>{r.unidad}</td>
                    <td 
                      className="align-middle text-center"
                      style={{
                        ...getEstadoStyle(getEstado(r)),
                        borderRadius: '4px',
                        padding: '4px 8px',
                      }}
                    >
                      {getEstado(r)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>


      <div className="mt-2 small text-muted">
        Seleccionados: <b>{selectedKeys.size}</b>.
      </div>
    </div>
  );
};

export default TablaCotizaciones;
