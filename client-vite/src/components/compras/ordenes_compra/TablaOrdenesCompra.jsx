import React, { useMemo } from "react";

const numberOrEmpty = (v) =>
  v === "" || v === null || v === undefined ? "" : Number(v);

const fmtCL = (v) =>
  v == null || v === "" ? "" : Number(v).toLocaleString("es-CL");

const TablaOrdenesCompra = ({
  rows,
  loading,
  selectedKeys,              // Set<string>
  onSelectionChange,         // (nextSet:Set<string>) => void
  onFieldChange,             // (key:string, field:string, value:any) => void
  totalSeleccion,
}) => {
  const allChecked = useMemo(
    () => rows.length > 0 && rows.every((r) => selectedKeys.has(r.key)),
    [rows, selectedKeys]
  );

  const toggleAll = (checked) => {
    if (checked) onSelectionChange(new Set(rows.map((r) => r.key)));
    else onSelectionChange(new Set());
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
            <th className="text-end">Precio unitario</th>
            <th className="text-end">Precio total</th>
            <th className="text-end">Kg totales (PMT)</th>
            <th className="text-end">$ / kg (PMT)</th>
          </tr>
        </thead>

        <tbody>
          {loading ? (
            <tr>
              <td colSpan={10} className="text-center">
                Cargando…
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={10} className="text-center">
                Sin datos para mostrar
              </td>
            </tr>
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
                      onChange={(e) => toggleOne(r.key, e.target.checked)}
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
                      value={isPMT ? numberOrEmpty(r.kg_total) : ""}
                      onChange={(e) =>
                        onFieldChange(r.key, "kg_total", e.target.value)
                      }
                      disabled={!isPMT}
                      placeholder={isPMT ? "" : "—"}
                    />
                  </td>

                  <td className="text-end">
                    <input
                      className="form-control form-control-sm text-end"
                      value={isPMT ? numberOrEmpty(r.precio_kg) : ""}
                      onChange={(e) =>
                        onFieldChange(r.key, "precio_kg", e.target.value)
                      }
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
  );
};

export default TablaOrdenesCompra;
