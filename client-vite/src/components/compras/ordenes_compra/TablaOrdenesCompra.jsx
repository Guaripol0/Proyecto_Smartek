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

const OPCIONES_LARGO_TIRA = [
  { value: 1000, label: "1m" },
  { value: 2000, label: "2m" },
  { value: 3000, label: "3m" },
  { value: 4000, label: "4m" },
  { value: 5000, label: "5m" },
  { value: 6000, label: "6m" },
];

const TablaOrdenesCompra = ({
  rows,
  loading,
  selectedKeys,
  onSelectionChange,
  onFieldChange,
  totalSeleccion,
  mostrarColumnaKG = true,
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

  const calcularPrecioKg = (precioTotal, kgTotal) => {
    const pt = Number(precioTotal);
    const kg = Number(kgTotal);
    if (Number.isFinite(pt) && Number.isFinite(kg) && kg > 0) {
      return Math.ceil(pt / kg);
    }
    return null;
  };

  const colWidths = mostrarColumnaKG ? {
    check: '30px', ot: '55px', equipo: '70px', material: '16%',
    cantidad: '60px', unidad: '55px', largo: '65px', ancho: '55px', alto: '55px',
    pUnit: '70px', pTotal: '75px', kgTotal: '60px', precioKg: '55px'
  } : {
    check: '30px', ot: '60px', equipo: '80px', material: '22%',
    cantidad: '65px', unidad: '60px', largo: '70px', ancho: '55px', alto: '55px',
    pUnit: '85px', pTotal: '90px'
  };

  const inputStyle = { padding: '2px 4px', fontSize: '0.75rem' };

  const totalCols = mostrarColumnaKG ? 13 : 11;

  return (
    <div className="table-compact-wrap">
      <table className="table table-bordered table-sm table-compact">
        <thead>
          <tr>
            <th style={{ width: colWidths.check }} className="text-center">
              <input type="checkbox" checked={allChecked} onChange={(e) => toggleAll(e.target.checked)} />
            </th>
            <th style={{ width: colWidths.ot }}>OT</th>
            <th style={{ width: colWidths.equipo }}>Equipo</th>
            <th style={{ width: colWidths.material }}>Material / Caract.</th>
            <th style={{ width: colWidths.cantidad }}>Cant.</th>
            <th style={{ width: colWidths.unidad }}>Unid.</th>
            <th style={{ width: colWidths.largo }}>Largo</th>
            <th style={{ width: colWidths.ancho }}>Ancho</th>
            <th style={{ width: colWidths.alto }}>Alto</th>
            <th style={{ width: colWidths.pUnit }}>P. Unit.</th>
            <th style={{ width: colWidths.pTotal }}>P. Total</th>
            {mostrarColumnaKG && (
              <>
                <th style={{ width: colWidths.kgTotal }}>Kg</th>
                <th style={{ width: colWidths.precioKg }}>$/Kg</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan={totalCols} className="text-center">Cargando...</td></tr>
          ) : rows.length === 0 ? (
            <tr><td colSpan={totalCols} className="text-center">Sin datos</td></tr>
          ) : rows.map((r, i) => {
            const checked = selectedKeys.has(r.key);
            const maxStable = Number(r.cantidad_original ?? r.cantidad) || 1;
            const value = Number(r.cantidad) || 1;
            const dimsUnchanged = r._isPlancha &&
              Number(r.ancho_mm) === Number(r.ancho_mm_original) &&
              Number(r.alto_mm) === Number(r.alto_mm_original);
            const precioKgCalculado = calcularPrecioKg(r.precio_total, r.kg_total);

            const esAcero = r.tipo === "Acero";
            const esTiraM = r._isTiraM;

            return (
              <tr key={r.key ?? `ROW|${i}`}>
                <td className="text-center">
                  <input type="checkbox" checked={checked} onChange={(e) => toggleOne(r.key, e.target.checked)} />
                </td>
                <td>{r.ot}</td>
                <td>{r.equipo}</td>
                <td>
                  {r.mat_o_caract}
                  {esTiraM && r.largo_total_mm && (
                    <small className="d-block text-muted" style={{ fontSize: '0.7rem' }}>
                      Total: {(r.largo_total_mm / 1000).toFixed(2)}m
                    </small>
                  )}
                </td>
                <td>
                  <input type="number" className="form-control form-control-sm text-end" style={inputStyle}
                    min={1} max={(!r._isPlancha && !esTiraM || dimsUnchanged) ? maxStable : undefined}
                    value={value} onChange={(e) => onFieldChange(r.key, "cantidad", e.target.value)} />
                  {(!r._isPlancha && !esTiraM || dimsUnchanged) && <small className="text-muted">máx: {maxStable}</small>}
                </td>
                <td>{r.unidad}</td>
                <td className="text-center">
                  {esTiraM ? (
                    <div style={{ minWidth: '90px' }}>
                      {r._largoExacto ? (
                        // Modo exacto: muestra el largo en mm, botón para pasar a metro
                        <>
                          <div className="d-flex align-items-center gap-1">
                            <input
                              type="number"
                              className="form-control form-control-sm text-end"
                              style={{ ...inputStyle, width: '56px' }}
                              min={1}
                              value={r.largo_tira_mm || ''}
                              onChange={(e) => onFieldChange(r.key, "largo_tira_mm", e.target.value)}
                              title="Largo exacto en mm"
                            />
                            <span style={{ fontSize: '0.68rem', color: '#888' }}>mm</span>
                          </div>
                          {r.largo_tira_mm_metro && (
                            <button
                              className="btn btn-link p-0 mt-1 text-secondary"
                              style={{ fontSize: '0.65rem', lineHeight: '1.2', textDecoration: 'none' }}
                              title={`Ver en metros: ${r.largo_tira_mm_metro / 1000}m`}
                              onClick={() => onFieldChange(r.key, "_toggleModo", "metro")}
                            >
                              ↕ al metro más cercano
                            </button>
                          )}
                        </>
                      ) : (
                        // Modo metro: selector 1m-6m, botón para volver al exacto
                        <>
                          <select
                            className="form-select form-select-sm"
                            style={inputStyle}
                            value={r.largo_tira_mm || 6000}
                            onChange={(e) => onFieldChange(r.key, "largo_tira_mm", e.target.value)}
                          >
                            {OPCIONES_LARGO_TIRA.map(op => (
                              <option key={op.value} value={op.value}>{op.label}</option>
                            ))}
                          </select>
                          <button
                            className="btn btn-link p-0 mt-1 text-secondary"
                            style={{ fontSize: '0.65rem', lineHeight: '1.2', textDecoration: 'none' }}
                            title={`Volver al largo exacto: ${r.largo_tira_mm_original}mm`}
                            onClick={() => onFieldChange(r.key, "_toggleModo", "exacto")}
                          >
                            ↕ largo exacto
                          </button>
                        </>
                      )}
                    </div>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="text-end">
                  {r._isPlancha && (
                    <input className="form-control form-control-sm text-end" style={inputStyle}
                      type="number" min={1} step={1} onKeyDown={blockSigns}
                      value={numberOrEmpty(r.ancho_mm)}
                      onChange={(e) => onFieldChange(r.key, "ancho_mm", e.target.value)}
                      onBlur={(e) => onFieldChange(r.key, "ancho_mm", positiveOrEmpty(e.target.value))} />
                  )}
                </td>
                <td className="text-end">
                  {r._isPlancha && (
                    <input className="form-control form-control-sm text-end" style={inputStyle}
                      type="number" min={1} step={1} onKeyDown={blockSigns}
                      value={numberOrEmpty(r.alto_mm)}
                      onChange={(e) => onFieldChange(r.key, "alto_mm", e.target.value)}
                      onBlur={(e) => onFieldChange(r.key, "alto_mm", positiveOrEmpty(e.target.value))} />
                  )}
                </td>
                <td className="text-end">
                  <input type="number" className="form-control form-control-sm text-end" style={inputStyle}
                    value={numberOrEmpty(r.precio_unit)} onChange={(e) => onFieldChange(r.key, "precio_unit", e.target.value)} />
                </td>
                <td className="text-end">
                  <input type="number" className="form-control form-control-sm text-end" style={inputStyle}
                    value={numberOrEmpty(r.precio_total)} onChange={(e) => onFieldChange(r.key, "precio_total", e.target.value)} />
                </td>
                {mostrarColumnaKG && (
                  <>
                    <td className="text-end">
                      {esAcero ? (
                        <input type="number" className="form-control form-control-sm text-end" style={inputStyle}
                          value={numberOrEmpty(r.kg_total)} onChange={(e) => onFieldChange(r.key, "kg_total", e.target.value)} />
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className="text-end">
                      {esAcero ? (
                        <input type="number" className="form-control form-control-sm text-end" style={{...inputStyle, backgroundColor: precioKgCalculado ? '#e9ecef' : 'white'}}
                          value={numberOrEmpty(precioKgCalculado ?? r.precio_kg)}
                          onChange={(e) => onFieldChange(r.key, "precio_kg", e.target.value)}
                          title={precioKgCalculado ? 'Calculado automáticamente' : 'Manual'} />
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={mostrarColumnaKG ? 11 : 9} className="text-end"><strong>Total seleccionado:</strong></td>
            <td colSpan={2} className="text-end"><strong>{fmtCL(totalSeleccion)}</strong></td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default TablaOrdenesCompra;