import React, { useMemo } from "react";

const numberOrEmpty = (v) =>
  v === "" || v === null || v === undefined ? "" : Number(v);

const fmtCL = (v) =>
  v == null || v === "" ? "" : Number(v).toLocaleString("es-CL");

const blockSigns = (e) => {
  if (['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault();
};
const positiveOrEmpty = (v) => {
  if (v === '' || v == null) return '';
  const n = Number(v);
  if (!Number.isFinite(n)) return '';
  return n <= 0 ? 1 : Math.floor(n);
};


const TablaOrdenesCompra = ({
  rows,
  loading,
  selectedKeys,
  onSelectionChange,
  onFieldChange,
  totalSeleccion,
}) => {
  const allChecked = useMemo(
    () => rows.length > 0 && rows.every(r => selectedKeys.has(r.key)),
    [rows, selectedKeys]
  );

  const toggleAll = (checked) => {
    const next = new Set(selectedKeys);
    if (checked) rows.forEach(r => next.add(r.key));
    else rows.forEach(r => next.delete(r.key));
    onSelectionChange(next);
  };

  const toggleOne = (key, checked) => {
    const next = new Set(selectedKeys);
    if (checked) next.add(key);
    else next.delete(key);
    onSelectionChange(next);
  };

  return (
    <div className="table-wrap">
      <table className="table table-sm table-bordered align-middle">
        <thead>
          <tr>
            <th style={{ width: 36 }} className="text-center">
              <input
                type="checkbox"
                checked={allChecked}
                onChange={(e) => toggleAll(e.target.checked)}
              />
            </th>
            <th>OT</th>
            <th>Equipo</th>
            <th>Material / Característica</th>
            <th className="text-end">Cantidad</th>
            <th>Unidad</th>
            {/* --- NUEVO: columnas para plancha --- */}
            <th className="text-end">Ancho (mm)</th>
            <th className="text-end">Alto (mm)</th>
            <th className="text-end">Precio unitario</th>
            <th className="text-end">Precio total</th>
            <th className="text-end">Kg totales (PMT)</th>
            <th className="text-end">$ / kg (PMT)</th>
          </tr>
        </thead>

        <tbody>
          {loading ? (
            <tr><td colSpan={12} className="text-center">Cargando...</td></tr>
          ) : rows.length === 0 ? (
            <tr><td colSpan={12} className="text-center">Sin datos</td></tr>
          ) : (
            rows.map((r, i) => {
              const checked = selectedKeys.has(r.key);
              const maxStable = Number(r.cantidad_original ?? r.cantidad) || 1;
              const value = Number(r.cantidad) || 1;
              const dimsUnchanged = r._isPlancha &&
                Number(r.ancho_mm) === Number(r.ancho_mm_original) &&
                Number(r.alto_mm) === Number(r.alto_mm_original);
              return (
                <tr key={r.key ?? `ROW|${i}`}>
                  <td className="text-center">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => toggleOne(r.key, e.target.checked)}
                    />
                  </td>
                  <td>{r.ot}</td>
                  <td>{r.equipo}</td>
                  <td>{r.mat_o_caract}</td>
                  <td style={{ width: 120 }}>
                    <input
                      type="number"
                      className="form-control form-control-sm text-end"
                      min={1}
                      max={(!r._isPlancha || dimsUnchanged) ? maxStable : undefined}
                      value={value}
                      onChange={(e) => onFieldChange(r.key, "cantidad", e.target.value)}
                    />
                    {(!r._isPlancha || dimsUnchanged) && (
                      <div className="form-text">máx: {maxStable}</div>
                    )}
                  </td>

                  <td>{r.unidad}</td>

                  {/* --- NUEVO: inputs plancha (solo si _isPlancha) --- */}
                  <td className="text-end">
                    {r._isPlancha ? (
                      <input
                        className="form-control form-control-sm text-end"
                        type="number"
                        min={1}
                        step={1}
                        onKeyDown={blockSigns}
                        value={numberOrEmpty(r.ancho_mm)}
                        onChange={(e) => onFieldChange(r.key, "ancho_mm", e.target.value)}
                        onBlur={(e) => onFieldChange(r.key, "ancho_mm", positiveOrEmpty(e.target.value))}
                        placeholder="Ancho"
                      />
                    ) : null}
                  </td>
                  <td className="text-end">
                    {r._isPlancha ? (
                      <input
                        className="form-control form-control-sm text-end"
                        type="number"
                        min={1}
                        step={1}
                        onKeyDown={blockSigns}
                        value={numberOrEmpty(r.alto_mm)}
                        onChange={(e) => onFieldChange(r.key, "alto_mm", e.target.value)}
                        onBlur={(e) => onFieldChange(r.key, "alto_mm", positiveOrEmpty(e.target.value))}
                        placeholder="Alto"
                      />
                    ) : null}
                  </td>
                  <td className="text-end">
                    <input
                      className="form-control form-control-sm text-end"
                      value={numberOrEmpty(r.precio_unit)}
                      onChange={(e) =>
                        onFieldChange(r.key, "precio_unit", e.target.value)
                      }
                    />
                  </td>

                  <td className="text-end">
                    <input
                      className="form-control form-control-sm text-end"
                      value={numberOrEmpty(r.precio_total)}
                      onChange={(e) =>
                        onFieldChange(r.key, "precio_total", e.target.value)
                      }
                    />
                  </td>

                  <td className="text-end">
                    <input
                      className="form-control form-control-sm text-end"
                      value={numberOrEmpty(r.kg_total)}
                      onChange={(e) =>
                        onFieldChange(r.key, "kg_total", e.target.value)
                      }
                    />
                  </td>

                  <td className="text-end">
                    <input
                      className="form-control form-control-sm text-end"
                      value={numberOrEmpty(r.precio_kg)}
                      onChange={(e) =>
                        onFieldChange(r.key, "precio_kg", e.target.value)
                      }
                    />
                  </td>
                </tr>
              );
            })
          )}
        </tbody>

        <tfoot>
          <tr>
            {/* colSpan para alinear bajo "Precio total" con las nuevas 3 columnas */}
            <td colSpan={10} />
            <th className="text-end">Total seleccionado</th>
            <th className="text-end">{fmtCL(totalSeleccion)}</th>
            <td />
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default TablaOrdenesCompra;
