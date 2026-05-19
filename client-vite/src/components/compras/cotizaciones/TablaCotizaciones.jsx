import React, { useEffect, useMemo, useState } from "react";
import ModalInfoCompra from "./ModalInfoCompra";

export const getEstadoStyle = (estado) => {
  const estadoNorm = String(estado || "").trim().toLowerCase();
  switch (estadoNorm) {
    case "sin cotizar":
      return { backgroundColor: "#f8d7da", color: "#721c24", fontWeight: "500" };
    case "en cotización":
      return { backgroundColor: "#fff3cd", color: "#856404", fontWeight: "500" };
    case "compra incompleta":
      return { backgroundColor: "#ffe0b2", color: "#e65100", fontWeight: "500" };
    case "comprado":
      return { backgroundColor: "#d1ecf1", color: "#0c5460", fontWeight: "500" };
    case "recibido parcial":
      return { backgroundColor: "#ffe0b2", color: "#e65100", fontWeight: "500" };
    case "recibido completo":
      return { backgroundColor: "#c3e6cb", color: "#155724", fontWeight: "600" };
    default:
      return { backgroundColor: "#e2e3e5", color: "#383d41", fontWeight: "500" };
  }
};

export const LeyendaEstados = ({ filtroEstado, onSetFiltro }) => {
  const items = [
    { key: "sin cotizar",       label: "Sin cotizar" },
    { key: "en cotización",     label: "En cotización" },
    { key: "compra incompleta", label: "Compra Incompleta" },
    { key: "comprado",          label: "Comprado" },
    { key: "recibido parcial",  label: "Recibido Parcial" },
    { key: "recibido completo", label: "Recibido Completo" },
  ];

  return (
    <div className="mb-3 d-flex flex-wrap gap-2 align-items-center small">
      <span className="text-muted me-1">Filtrar:</span>
      {items.map(({ key, label }) => {
        const activo = filtroEstado === key;
        return (
          <span
            key={key}
            className="badge"
            role="button"
            title={activo ? "Quitar filtro" : `Filtrar por "${label}"`}
            onClick={() => onSetFiltro(activo ? null : key)}
            style={{
              ...getEstadoStyle(key),
              border: activo ? "2px solid #333" : "1px solid #ccc",
              cursor: "pointer",
              opacity: filtroEstado && !activo ? 0.5 : 1,
              transition: "opacity 0.15s, border 0.15s",
            }}
          >
            {label}
          </span>
        );
      })}
      <span
        className="badge bg-warning text-dark"
        style={{ border: "1px solid #ccc" }}
        title="Largo no ingresado en listado"
      >
        0 ⚠ Largo sin registrar
      </span>
      {filtroEstado && (
        <button
          className="btn btn-link btn-sm p-0 text-muted ms-1"
          style={{ fontSize: "0.78rem" }}
          onClick={() => onSetFiltro(null)}
        >
          × Limpiar filtro
        </button>
      )}
    </div>
  );
};

const TablaCotizaciones = ({
  loading = false,
  rows = [],
  selectedKeys = new Set(),
  onAddKeys = () => {},
  onRemoveKeys = () => {},
  onClear = () => {},
  filtroEstado: filtroEstadoProp = null,
  onSetFiltroEstado: onSetFiltroEstadoProp = null,
  busquedaDefault = '',
  modoSeleccion = 'ot_equipo',
  materialesLockeados = new Set(),
  selectedKeysMaterial = new Set(),
}) => {
  const [filtroTipo, setFiltroTipo] = useState("TODOS");
  const [filtroCategoria, setFiltroCategoria] = useState("TODAS");
  const [busqueda, setBusqueda] = useState(busquedaDefault);
  useEffect(() => { setBusqueda(busquedaDefault); }, [busquedaDefault]);
  const [filtroEstadoInterno, setFiltroEstadoInterno] = useState(null);
  const filtroEstado = onSetFiltroEstadoProp !== null ? filtroEstadoProp : filtroEstadoInterno;
  const setFiltroEstado = onSetFiltroEstadoProp !== null ? onSetFiltroEstadoProp : setFiltroEstadoInterno;
  const [modalRow, setModalRow] = useState(null);

  const isSinCotizar = (e = "") => String(e || "").trim().toLowerCase() === "sin cotizar";
  const getEstado = (row) => (row?.estado_compra ?? row?.estado ?? "Sin cotizar");
  const isLockedByMaterial = (row) => materialesLockeados.has(row.mat_o_caract);
  const isDisabledRow = (row) => !isSinCotizar(getEstado(row)) || isLockedByMaterial(row);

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
      const texto = `${r.ot} ${r.equipo} ${r.tipo} ${r.categoria} ${r.mat_o_caract} ${r.cantidad} ${r.unidad} ${getEstado(r)}`.toLowerCase();
      const pasaTexto = !q || texto.includes(q);
      const pasaEstado = !filtroEstado || String(getEstado(r)).trim().toLowerCase() === filtroEstado;
      return pasaTipo && pasaCat && pasaTexto && pasaEstado;
    });
  }, [rows, filtroTipo, filtroCategoria, busqueda, filtroEstado]);

  const visiblesKeys = useMemo(() => filtrados.map((r, i) => r.key ?? `ROW|${i}`), [filtrados]);
  const elegibles = useMemo(() => filtrados.filter((r) => !isDisabledRow(r)), [filtrados]);
  const elegibleKeys = useMemo(() => elegibles.map((r, i) => r.key ?? `ROW|${i}`), [elegibles]);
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

  const onChangeTipo = (e) => { setFiltroTipo(e.target.value); setFiltroCategoria("TODAS"); };
  const onChangeCategoria = (e) => { setFiltroCategoria(e.target.value); setFiltroTipo("TODOS"); };

  useEffect(() => {
    const toRemove = rows
      .filter((r) => !isSinCotizar(getEstado(r)) && selectedKeys.has(r.key))
      .map((r) => r.key);
    if (toRemove.length > 0) onRemoveKeys(toRemove);
  }, [rows, selectedKeys, onRemoveKeys]);

  const colWidths = {
    check: '30px', ot: '55px', equipo: '70px', tipo: '10%',
    categoria: '12%', material: '20%', cantidad: '60px', unidad: '50px', estado: '125px'
  };

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
      {modoSeleccion === 'ot_equipo' && (
          <>
            <select className="form-select form-select-sm" style={{ width: 150 }} value={filtroTipo} onChange={onChangeTipo}>
              {valoresTipo.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
            <select className="form-select form-select-sm" style={{ width: 150 }} value={filtroCategoria} onChange={onChangeCategoria}>
              {valoresCategoria.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
            <input
              className="form-control form-control-sm"
              style={{ maxWidth: 240 }}
              placeholder="Buscar Material/Caract…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </>
        )}
        <button className="btn btn-outline-primary btn-sm" onClick={() => onAddKeys(elegibleKeys)} disabled={elegibles.length === 0}>
          Seleccionar visibles ({elegibles.length})
        </button>
        <button className="btn btn-outline-secondary btn-sm" onClick={() => onRemoveKeys(visiblesKeys)} disabled={filtrados.length === 0}>
          Quitar visibles
        </button>
        <button className="btn btn-outline-danger btn-sm" onClick={onClear} disabled={selectedKeys.size === 0}>
          Limpiar ({selectedKeys.size})
        </button>
      </div>

      <div className="table-compact-wrap">
        <table className="table table-bordered table-sm table-compact">
          <thead>
            <tr>
              <th style={{ width: colWidths.check }} className="text-center">
                <input
                  type="checkbox"
                  checked={allElegiblesSelected}
                  onChange={(e) => e.target.checked ? onAddKeys(elegibleKeys) : onRemoveKeys(elegibleKeys)}
                />
              </th>
              <th style={{ width: colWidths.ot }}>OT</th>
              <th style={{ width: colWidths.equipo }}>Equipo</th>
              <th style={{ width: colWidths.tipo }}>Tipo</th>
              <th style={{ width: colWidths.categoria }}>Categoría</th>
              <th style={{ width: colWidths.material }}>Material / Caract.</th>
              <th style={{ width: colWidths.cantidad }} className="text-end">Cant.</th>
              <th style={{ width: colWidths.unidad }}>Unid.</th>
              <th style={{ width: colWidths.estado }}>Estado</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} className="text-center">Cargando materiales…</td></tr>
            ) : filtrados.length === 0 ? (
              <tr><td colSpan={9} className="text-center">Sin materiales para mostrar</td></tr>
            ) : filtrados.map((r, i) => {
              const key = r.key ?? `ROW|${i}`;
              const checked = selectedKeys.has(key);
              const disabled = isDisabledRow(r);
              const estadoVal = getEstado(r);
              const opsForInfo = r.opsInfo || r.ops || [];
              const ESTADOS_CON_OC = ["comprado", "compra incompleta", "recibido parcial", "recibido completo"];
              const conOC = ESTADOS_CON_OC.includes(String(estadoVal || "").trim().toLowerCase()) && opsForInfo.length > 0;

              return (
                <tr key={key} style={isLockedByMaterial(r) ? { backgroundColor: '#f0fff4' } : undefined}>
                  <td className="text-center">
                    <input
                      type="checkbox"
                      checked={checked || selectedKeysMaterial.has(key)}
                      disabled={disabled}
                      title={isLockedByMaterial(r) ? '✓ Ya seleccionado en búsqueda por material' : (disabled ? 'No seleccionable: estado ≠ "Sin cotizar"' : "")}
                      onChange={(e) => toggleFila(key, e.target.checked)}
                      style={isLockedByMaterial(r) ? { accentColor: '#198754' } : undefined}
                    />
                  </td>
                  <td>{r.ot}</td>
                  <td>{r.equipo}</td>
                  <td>{r.tipo}</td>
                  <td>{r.categoria}</td>
                  <td>{r.mat_o_caract}</td>
                  <td className="text-end">
                    {(() => {
                      const cant = r.cantidad;
                      const sinCot = isSinCotizar(estadoVal);
                      if ((cant === 0 || cant === "" || cant == null) && !sinCot)
                        return <span className="text-muted">—</span>;
                      if ((cant === 0 || cant === "" || cant == null) && sinCot)
                        return <span className="text-warning" title="Cantidad no calculada (largo no registrado)">0 ⚠</span>;
                      return cant;
                    })()}
                  </td>
                  <td>{r.unidad}</td>
                  <td style={{ padding: '2px 4px' }}>
                    <div className="d-flex align-items-center justify-content-between gap-1">
                      <span
                        style={{
                          ...getEstadoStyle(estadoVal),
                          borderRadius: '4px',
                          padding: '2px 5px',
                          fontSize: '0.75rem',
                          flex: 1,
                          textAlign: 'center',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {estadoVal}
                      </span>
                      {conOC && (
                        <button
                          className="btn btn-link p-0"
                          title="Ver info de compra"
                          style={{ lineHeight: 1, color: '#0c5460', flexShrink: 0 }}
                          onClick={() => setModalRow(r)}
                        >
                          <i className="bi bi-info-circle" style={{ fontSize: '0.88rem' }} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-2 small text-muted">Seleccionados: <b>{selectedKeys.size}</b>.</div>

      {modalRow && (() => {
        const opsForInfo = modalRow.opsInfo || modalRow.ops || [];
        const tipo = opsForInfo[0]?.table;
        const ids = opsForInfo.map(o => o.id);
        const estadoVal = modalRow.estado ?? modalRow.estado_compra;
        return (
          <ModalInfoCompra
            tipo={tipo}
            ids={ids}
            titulo={`${modalRow.mat_o_caract}${modalRow.cantidad ? ` · Cant: ${modalRow.cantidad} ${modalRow.unidad || ''}` : ''}`}
            subtitulo={`${modalRow.ot} · ${modalRow.equipo} · ${modalRow.tipo} / ${modalRow.categoria}`}
            estadoLabel={estadoVal}
            onClose={() => setModalRow(null)}
          />
        );
      })()}
    </div>
  );
};

export default TablaCotizaciones;