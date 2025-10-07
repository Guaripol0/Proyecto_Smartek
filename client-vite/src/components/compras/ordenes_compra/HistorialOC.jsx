import React,{useState, useEffect} from "react";
import {api} from "../../../context/api";

const HistorialOC=({ proveedores }) => {
  const [provId, setProvId] = useState("");
  const [search, setSearch] = useState("");
  const [estado, setEstado] = useState(""); // '', 'Emitida', 'Anulada'
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/oc/list", {
        params: {
          proveedor: provId || undefined,
          search: search || undefined,
          estado: estado || undefined,
          page, limit: 25
        }
      });
      setRows(data?.data || []);
      setTotalPages(data?.totalPages || 1);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [provId, estado, page]);

  const verPDF = async (oc) => {
    const resp = await api.get(`/oc/${oc.id_oc}/pdf`, { responseType: "blob" });
    const blob = new Blob([resp.data], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${oc.numero_oc} ${(oc.proveedor||"").toUpperCase()}.pdf`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  const anular = async (oc) => {
    const { value: motivo } = await Swal.fire({
      icon: "warning",
      title: `Anular OC ${oc.numero_oc}?`,
      input: "text",
      inputPlaceholder: "Motivo de anulación (opcional)",
      showCancelButton: true,
      confirmButtonText: "Sí, anular",
      cancelButtonText: "Cancelar"
    });
    if (motivo === undefined) return; // cancelado
    try {
      await api.post(`/oc/${oc.id_oc}/anular`, { motivo });
      await Swal.fire({ icon: "success", title: "OC anulada", timer: 1400, showConfirmButton: false });
      load();
    } catch (e) {
      let msg = "No se pudo anular";
      if (e?.response?.status === 409) msg = await e.response.data;
      await Swal.fire({ icon: "error", title: "Error", text: msg });
    }
  };

  return (
    <>
      <div className="row g-2 align-items-end mb-2">
        <div className="col-12 col-md-4">
          <label className="form-label mb-1">Proveedor</label>
          <select className="form-select form-select-sm" value={provId} onChange={e=>{ setProvId(e.target.value); setPage(1); }}>
            <option value="">— Todos —</option>
            {proveedores.map(p => <option key={p.id_proveedor} value={p.id_proveedor}>{p.nombre}</option>)}
          </select>
        </div>
        <div className="col-6 col-md-3">
          <label className="form-label mb-1">Estado</label>
          <select className="form-select form-select-sm" value={estado} onChange={e=>{ setEstado(e.target.value); setPage(1); }}>
            <option value="">— Todos —</option>
            <option value="Emitida">Emitida</option>
            <option value="Anulada">Anulada</option>
          </select>
        </div>
        <div className="col-6 col-md-3">
          <label className="form-label mb-1">Buscar Nº OC</label>
          <input className="form-control form-control-sm" value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={(e)=>{ if(e.key==='Enter'){ setPage(1); load(); }}} />
        </div>
        <div className="col-12 col-md-2">
          <button className="btn btn-primary btn-sm w-100" onClick={()=>{ setPage(1); load(); }}>
            Buscar
          </button>
        </div>
      </div>

      <div className="table-responsive">
        <table className="table table-sm table-bordered align-middle">
          <thead>
            <tr>
              <th>Nº OC</th><th>Fecha</th><th>Proveedor</th>
              <th className="text-end">Total</th>
              <th>Estado</th>
              <th>Recepciones</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center">Cargando…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="text-center">Sin resultados</td></tr>
            ) : rows.map(oc => (
              <tr key={oc.id_oc}>
                <td>{oc.numero_oc}</td>
                <td>{new Date(oc.fecha_compra).toLocaleDateString("es-CL")}</td>
                <td>{oc.proveedor}</td>
                <td className="text-end">{(Number(oc.total)||0).toLocaleString("es-CL")}</td>
                <td>
                  <span className={`badge ${oc.estado==='Anulada'?'bg-danger':'bg-success'}`}>
                    {oc.estado}
                  </span>
                </td>
                <td>{oc.recepciones}</td>
                <td className="d-flex gap-2">
                  <button className="btn btn-outline-primary btn-sm" onClick={()=>verPDF(oc)}>PDF</button>
                  <button
                    className="btn btn-outline-danger btn-sm"
                    onClick={()=>anular(oc)}
                    disabled={oc.estado==='Anulada' || (oc.recepciones||0)>0}
                    title={(oc.recepciones||0)>0 ? "No se puede anular: tiene recepciones" : ""}
                  >
                    Anular
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="d-flex justify-content-between align-items-center mt-2">
        <div>Página {page} de {totalPages}</div>
        <div className="btn-group">
          <button className="btn btn-outline-secondary btn-sm" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>«</button>
          <button className="btn btn-outline-secondary btn-sm" disabled={page>=totalPages} onClick={()=>setPage(p=>p+1)}>»</button>
        </div>
      </div>
    </>
  );
}

export default HistorialOC;