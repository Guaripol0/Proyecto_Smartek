import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../../context/api";
import { getEstadoStyle } from "./TablaCotizaciones";


const ModalInfoCompra = ({ tipo, ids = [], titulo, subtitulo, estadoLabel, onClose }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filtroOC, setFiltroOC] = useState("emitida");
  const navigate = useNavigate();

  useEffect(() => {
    if (!tipo || !ids.length) { setLoading(false); return; }
    const idsStr = ids.join(",");
    api.get("/oc/por-item", { params: { tipo, ids: idsStr } })
      .then(res => setData(res.data || []))
      .catch(() => setError("No se pudo cargar la información de compra."))
      .finally(() => setLoading(false));
  }, [tipo, ids.join(",")]);

  const dataFiltrada = (data || []).filter(oc => {
    if (filtroOC === "todas") return true;
    return String(oc.estado_oc || "").trim().toLowerCase() === filtroOC;
  });

  const fmt = (v) => v ?? "—";
  const fmtDate = (v) => {
    if (!v) return "—";
    try { return new Date(v).toLocaleDateString("es-CL"); } catch { return v; }
  };
  const fmtMoney = (v) => {
    if (v == null || v === "") return "—";
    return Number(v).toLocaleString("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 });
  };

  const getEstadoOcStyle = (estado) => {
    const e = String(estado || "").trim().toLowerCase();
    if (e === "emitida" || e === "vigente") return { backgroundColor: "#c3e6cb", color: "#155724", fontWeight: "600" };
    if (e === "anulada") return { backgroundColor: "#f8d7da", color: "#721c24", fontWeight: "600" };
    return { backgroundColor: "#e2e3e5", color: "#383d41", fontWeight: "500" };
  };

  const irAHistorial = (ocId) => {
    onClose();
    navigate("/compras", { state: { seccion: "ordenes_compra", tab: "historial", abrirOcId: ocId } });
  };

  return (
    <div className="modal fade show d-block" tabIndex="-1" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div className="modal-dialog modal-lg modal-dialog-scrollable" onClick={e => e.stopPropagation()}>
        <div className="modal-content">
          <div className="modal-header py-2">
            <h6 className="modal-title fw-bold mb-0">Información de Compra</h6>
            <button type="button" className="btn-close btn-sm" onClick={onClose} />
          </div>
          <div className="modal-body">
            {/* Resumen del ítem */}
            <div className="mb-3 p-2 rounded" style={{ background: "#f8f9fa", fontSize: "0.82rem" }}>
              {subtitulo && <div className="text-muted mb-1">{subtitulo}</div>}
              <div className="fw-semibold">{titulo}</div>
              {estadoLabel && (
                <span className="badge mt-1" style={{ ...getEstadoStyle(estadoLabel), fontSize: "0.75rem" }}>
                  {estadoLabel}
                </span>
              )}
            </div>

            {loading && <div className="text-center py-3 text-muted">Cargando...</div>}
            {error && <div className="alert alert-danger py-2 small">{error}</div>}

            {!loading && !error && data?.length > 0 && (
              <div className="d-flex gap-2 mb-3">
                {[
                  { key: "emitida",  label: "Emitidas" },
                  { key: "anulada",  label: "Anuladas" },
                  { key: "todas",    label: "Todas" },
                ].map(({ key, label }) => (
                  <button
                    key={key}
                    className={`btn btn-sm ${filtroOC === key ? "btn-secondary" : "btn-outline-secondary"}`}
                    style={{ fontSize: "0.75rem", padding: "2px 10px" }}
                    onClick={() => setFiltroOC(key)}
                  >
                    {label}
                    <span className="ms-1 badge" style={{ fontSize: "0.65rem", background: "rgba(0,0,0,0.15)" }}>
                      {(data || []).filter(oc =>
                        key === "todas" ? true : String(oc.estado_oc || "").trim().toLowerCase() === key
                      ).length}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {!loading && !error && (!data || data.length === 0) && (
              <div className="text-muted small text-center py-2">No se encontraron OCs asociadas.</div>
            )}

            {!loading && !error && data?.length > 0 && dataFiltrada.length === 0 && (
              <div className="text-muted small text-center py-2">No hay OCs con ese estado.</div>
            )}

            {!loading && !error && dataFiltrada.map((oc, i) => (
              <div key={i} className="border rounded p-3 mb-3" style={{ fontSize: "0.82rem" }}>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <span className="fw-bold">OC #{fmt(oc.nro_oc ?? oc.id_oc)}</span>
                  <div className="d-flex align-items-center gap-2">
                    <span className="badge" style={{ ...getEstadoOcStyle(oc.estado_oc), fontSize: "0.72rem" }}>
                      {fmt(oc.estado_oc)}
                    </span>
                    <button
                      className="btn btn-outline-primary btn-sm py-0 px-2"
                      style={{ fontSize: "0.72rem" }}
                      onClick={() => irAHistorial(oc.id_oc)}
                      title="Ver OC completa en Historial"
                    >
                      <i className="bi bi-box-arrow-up-right me-1" />
                      Ver OC
                    </button>
                  </div>
                </div>

                <div className="row g-2 mb-2">
                  <div className="col-6 col-md-4">
                    <div className="text-muted" style={{ fontSize: "0.72rem" }}>Proveedor</div>
                    <div className="fw-semibold">{fmt(oc.proveedor)}</div>
                  </div>
                  <div className="col-6 col-md-4">
                    <div className="text-muted" style={{ fontSize: "0.72rem" }}>Fecha compra</div>
                    <div>{fmtDate(oc.fecha_oc ?? oc.fecha_emision)}</div>
                  </div>
                  <div className="col-6 col-md-4">
                    <div className="text-muted" style={{ fontSize: "0.72rem" }}>Precio unitario</div>
                    <div>{fmtMoney(oc.precio_unitario)}</div>
                  </div>
                  <div className="col-6 col-md-4">
                    <div className="text-muted" style={{ fontSize: "0.72rem" }}>Cantidad comprada</div>
                    <div>{oc.cantidad_comprada != null ? Math.round(Number(oc.cantidad_comprada)) : "—"}</div>
                  </div>
                  <div className="col-6 col-md-4">
                    <div className="text-muted" style={{ fontSize: "0.72rem" }}>Total ítem</div>
                    <div className="fw-semibold">{fmtMoney(oc.total_item)}</div>
                  </div>
                </div>

                {oc.recepciones?.length > 0 && (
                  <>
                    <div className="text-muted mb-1" style={{ fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                      Recepciones
                    </div>
                    <div className="table-responsive">
                      <table className="table table-sm table-bordered mb-0" style={{ fontSize: "0.78rem" }}>
                        <thead className="table-light">
                          <tr>
                            <th>Fecha</th>
                            <th className="text-end">Cant. recibida</th>
                            <th>Observación</th>
                          </tr>
                        </thead>
                        <tbody>
                          {oc.recepciones.map((rec, j) => (
                            <tr key={j}>
                              <td>{fmtDate(rec.fecha_recepcion)}</td>
                              <td className="text-end">{rec.cantidad_recibida != null ? Math.round(Number(rec.cantidad_recibida)) : "—"}</td>
                              <td>{fmt(rec.observacion)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
                {(!oc.recepciones || oc.recepciones.length === 0) && (
                  <div className="text-muted small mt-1">Sin recepciones registradas.</div>
                )}
              </div>
            ))}
          </div>
          <div className="modal-footer py-2">
            <button className="btn btn-secondary btn-sm" onClick={onClose}>Cerrar</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ModalInfoCompra;