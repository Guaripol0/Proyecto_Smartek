import React, { useMemo, useState } from "react";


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
  const [filtroOt, setFiltroOt] = useState("TODAS");
  const [filtroEquipo, setFiltroEquipo] = useState("TODOS");
  const [busqueda, setBusqueda] = useState("");

  const valoresTipo = useMemo(() => ["TODOS", ...Array.from(new Set(rows.map(r => r.tipo)))], [rows]);
  const valoresCategoria = useMemo(
    () => ["TODAS", ...Array.from(new Set(rows.map(r => r.categoria).filter(Boolean)))],
    [rows]
  );
  const valoresOT = useMemo(() => ["TODAS", ...Array.from(new Set(rows.map(r => r.ot).filter(Boolean)))], [rows]);
  const valoresEquipo = useMemo(
    () => ["TODOS", ...Array.from(new Set(rows.map(r => r.equipo).filter(Boolean)))],
    [rows]
  );

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return rows.filter((r) => {
      const pasaTipo = filtroTipo === "TODOS" || r.tipo === filtroTipo;
      const pasaCat = filtroCategoria === "TODAS" || r.categoria === filtroCategoria;
      const pasaOt = filtroOt === "TODAS" || r.ot === filtroOt;
      const pasaEquipo = filtroEquipo === "TODOS" || r.equipo === filtroEquipo;

			const texto = `${r.ot} ${r.equipo} ${r.tipo} ${r.categoria} ${r.mat_o_caract} ${r.cantidad} ${r.unidad} ${r.estado}`.toLowerCase();
      const pasaTexto = !q || texto.includes(q);

      return pasaTipo && pasaCat && pasaOt && pasaEquipo && pasaTexto;
    });
  }, [rows, filtroTipo, filtroCategoria, filtroOt, filtroEquipo, busqueda]);

	const visiblesKeys = useMemo(() => filtrados.map((r, i) => r.key ?? `ROW|${i}`), [filtrados]);
  const allVisiblesSelected = useMemo(
    () => visiblesKeys.length > 0 && visiblesKeys.every(k => selectedKeys.has(k)),
    [visiblesKeys, selectedKeys]
  );

  const toggleFila = (key, checked) => {
    if (!key) return;
    if (checked) onAddKeys([key]); else onRemoveKeys([key]);
  };

  const seleccionarVisibles = () => onAddKeys(visiblesKeys);
  const quitarVisibles = () => onRemoveKeys(visiblesKeys);

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
        <select
          className="form-select form-select-sm"
          style={{ width: 170 }}
          value={filtroTipo}
          onChange={(e) => setFiltroTipo(e.target.value)}
        >
          {valoresTipo.map(v => <option key={v} value={v}>{v}</option>)}
        </select>

        <select
          className="form-select form-select-sm"
          style={{ width: 170 }}
          value={filtroCategoria}
          onChange={(e) => setFiltroCategoria(e.target.value)}
        >
          {valoresCategoria.map(v => <option key={v} value={v}>{v}</option>)}
        </select>

        <select
          className="form-select form-select-sm"
          style={{ width: 170 }}
          value={filtroOt}
          onChange={(e) => setFiltroOt(e.target.value)}
        >
          {valoresOT.map(v => <option key={v} value={v}>{v}</option>)}
        </select>

        <select
          className="form-select form-select-sm"
          style={{ width: 170 }}
          value={filtroEquipo}
          onChange={(e) => setFiltroEquipo(e.target.value)}
        >
          {valoresEquipo.map(v => <option key={v} value={v}>{v}</option>)}
        </select>

        <input
          className="form-control form-control-sm"
          style={{ maxWidth: 280 }}
          placeholder="Buscar Material/Caract…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />

        <button className="btn btn-outline-primary btn-sm" onClick={seleccionarVisibles} disabled={filtrados.length === 0}>
          Seleccionar visibles ({filtrados.length})
        </button>
        <button className="btn btn-outline-secondary btn-sm" onClick={quitarVisibles} disabled={filtrados.length === 0}>
          Quitar visibles
        </button>
        <button className="btn btn-outline-danger btn-sm" onClick={onClear} disabled={selectedKeys.size === 0}>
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
                  checked={allVisiblesSelected}
                  onChange={(e) => (e.target.checked ? seleccionarVisibles() : quitarVisibles())}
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
              <tr><td colSpan={9} className="text-center">Cargando materiales…</td></tr>
            ) : filtrados.length === 0 ? (
              <tr><td colSpan={9} className="text-center">Sin materiales para mostrar</td></tr>
            ) : (
              filtrados.map((r, i) => {
                const key = r.key ?? `idx-${i}`;
                const checked = selectedKeys.has(key);
                return (
                  <tr key={key}>
                    <td className="text-center">
                      <input
                        type="checkbox"
                        checked={checked}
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
										<td>{r.estado}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-2 small text-muted">
        Seleccionados: <b>{selectedKeys.size}</b>. Puedes usar los filtros para “capturar” por atributo y luego afinar desmarcando filas específicas.
      </div>
    </div>
  );
};

export default TablaCotizaciones;
