import React, { useState, useEffect} from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const HistorialOC = ({ proveedores }) => {
	const [provId, setProvId] = useState("");
	const [search, setSearch] = useState("");
	const [estado, setEstado] = useState("");
	const [page, setPage] = useState(1);
	const [rows, setRows] = useState([]);
	const [totalPages, setTotalPages] = useState(1);
	const [loading, setLoading] = useState(false);

	const [showOC, setShowOC] = useState(false);
	const [modalOC, setModalOC] = useState({ oc: null, items: [], pdfUrl: null });
	const [loadingOC, setLoadingOC] = useState(false);
	const [tipoOC, setTipoOC] = useState("");

	const cerrarOC = () => {
		try {
			if (modalOC.pdfUrl) URL.revokeObjectURL(modalOC.pdfUrl);
		} catch { }
		setModalOC({ oc: null, items: [], pdfUrl: null });
		setShowOC(false);
		setLoadingOC(false);
	};

	const abrirOC = async (oc) => {
		setLoadingOC(true);
		setModalOC({ oc, items: [], pdfUrl: null });
		setShowOC(true);

		try {
			const [pdfResp, detResp] = await Promise.all([
				api.get(`/oc/${oc.id_oc}/pdf`, { responseType: "blob" }),
				api.get(`/oc/${oc.id_oc}/detalle`)
			]);

			const pdfUrl = URL.createObjectURL(
				new Blob([pdfResp.data], { type: "application/pdf" })
			);

			setModalOC({
				oc: detResp.data.oc,
				items: detResp.data.items,
				pdfUrl
			});
		} catch (e) {
			console.error(e);
			Swal.fire({
				icon: "error",
				title: "No se pudo cargar el PDF/detalle de la OC"
			});
			cerrarOC();
		} finally {
			setLoadingOC(false);
		}
	};

	const load = async () => {
		setLoading(true);
		try {
			const { data } = await api.get("/oc/list", {
				params: {
					proveedor: provId || undefined,
					search: search || undefined,
					estado: estado || undefined,
					tipo: tipoOC || undefined,
					page, 
					limit: 25
				}
			});
			setRows(data?.data || []);
			setTotalPages(data?.totalPages || 1);
		} finally { 
			setLoading(false); 
		}
	};

	useEffect(() => { 
		load(); 
	}, [provId, estado, tipoOC, page]);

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
		if (motivo === undefined) return;
		try {
			await api.post(`/oc/${oc.id_oc}/anular`, { motivo });
			await Swal.fire({ 
				icon: "success", 
				title: "OC anulada", 
				timer: 1400, 
				showConfirmButton: false });
			load();
		} catch (e) {
			let msg = "No se pudo anular";
			if (e?.response?.status === 409) msg = await e.response.data;
			await Swal.fire({ icon: "error", 
			title: "Error", 
			text: msg });
		}
	};

	return (
		<>
			<div className="row g-2 align-items-end mb-2">
				<div className="col-12 col-md-4">
					<label className="form-label mb-1">Proveedor</label>
					<select className="form-select form-select-sm" value={provId} onChange={e => { setProvId(e.target.value); setPage(1); }}>
						<option value="">— Todos —</option>
						{proveedores.map(p => <option key={p.id_proveedor} value={p.id_proveedor}>{p.nombre}</option>)}
					</select>
				</div>
				<div className="col-6 col-md-2">
					<label className="form-label mb-1">Estado</label>
					<select className="form-select form-select-sm" value={estado} onChange={e => { setEstado(e.target.value); setPage(1); }}>
						<option value="">— Todos —</option>
						<option value="Emitida">Emitida</option>
						<option value="Anulada">Anulada</option>
					</select>
				</div>
				<div className="col-6 col-md-2">
					<label className="form-label mb-1">Tipo</label>
					<select className="form-select form-select-sm" value={tipoOC} onChange={e => {setTipoOC(e.target.value); setPage(1); }}>
						<option value="">— Todos —</option>
						<option value="material">Material</option>
						<option value="servicio">Servicio</option>
					</select>
				</div>
				<div className="col-6 col-md-3">
					<label className="form-label mb-1">Buscar Nº OC</label>
					<input className="form-control form-control-sm" value={search} onChange={e => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); load(); } }} />
				</div>
				<div className="col-12 col-md-2">
					<button className="btn btn-primary btn-sm w-100" onClick={() => { setPage(1); load(); }}>
						Buscar
					</button>
				</div>
			</div>

			<div className="table-responsive">
				<table className="table table-sm table-bordered align-middle">
					<thead>
						<tr>
							<th>Nº OC</th><th>Fecha</th><th>Proveedor</th>
							<th>Tipo</th>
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
								<td>
									<span className={`badge ${oc.tipo_oc === 'servicio' ? 'bg-info' : 'bg-primary'}`}>
										{oc.tipo_oc === 'servicio' ? 'Servicio' : 'Material'}
									</span>
								</td>
								<td className="text-end">{(Number(oc.total) || 0).toLocaleString("es-CL")}</td>
								<td>
									<span className={`badge ${oc.estado === 'Anulada' ? 'bg-danger' : 'bg-success'}`}>
										{oc.estado}
									</span>
								</td>
								<td>
									{oc.estado === 'Anulada' ? (
										<span className="badge bg-secondary">—</span>
									): oc.tipo_oc ==='servicio' ?(
										<span className="badge bg-secondary">N/A</span>
									):(
										<span className={`badge ${
											!oc.estado_recepcion || oc.estado_recepcion === 'Sin recibir' ? 'bg-warning text-dark' :
											oc.estado_recepcion === 'Recibido Parcial' ? 'bg-info' :
											'bg-success'
										}`}>
											{oc.estado_recepcion || 'Sin recibir'}
										</span>
									)}
								</td>
								<td className="d-flex justify-content-center align-items-center gap-2">
									<button className="btn btn-outline-secondary btn-sm" onClick={() => abrirOC(oc)}>
										Detalle
									</button>
									<button
										className="btn btn-outline-danger btn-sm"
										onClick={() => anular(oc)}
										disabled={oc.estado === 'Anulada' || (oc.recepciones || 0) > 0}
										title={(oc.recepciones || 0) > 0 ? "No se puede anular: tiene recepciones" : ""}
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
					<button className="btn btn-outline-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>«</button>
					<button className="btn btn-outline-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>»</button>
				</div>
			</div>
			{showOC && (
				<ModalOC data={modalOC} onClose={cerrarOC} loading={loadingOC} />
			)}

		</>
	);
}

export default HistorialOC;

function ModalOC({ data, onClose, loading }) {
	const { oc, items, pdfUrl } = data || {};
	const [tab, setTab] = React.useState("pdf"); // 'pdf' | 'items'

	const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("es-CL"));
	const fmt2 = (n) => (n == null ? "" : Number(n).toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

	const descargar = () => {
		if (!pdfUrl || !oc) return;
		const a = document.createElement("a");
		a.href = pdfUrl;
		a.download = `${oc.numero_oc} ${(oc.proveedor || "").toUpperCase()}.pdf`;
		document.body.appendChild(a); a.click(); a.remove();
	};

	return (
		<div className="modal d-block" tabIndex="-1" style={{ background: "rgba(0,0,0,.5)" }}>
			<div className="modal-dialog modal-xl modal-dialog-scrollable">
				<div className="modal-content">
					<div className="modal-header">
						<h6 className="modal-title">
							OC {oc?.numero_oc} — {oc?.proveedor} ({oc?.fecha_compra ? new Date(oc.fecha_compra).toLocaleDateString("es-CL") : ""})
							{" · "}
							<span className={`badge ${oc?.estado === "Anulada" ? "bg-danger" : "bg-success"}`}>{oc?.estado}</span>
						</h6>
						<button type="button" className="btn-close" onClick={onClose} />
					</div>

					<div className="modal-body">
						{loading ? (
							<div
								className="d-flex flex-column align-items-center justify-content-center"
								style={{ minHeight: "200px" }}
							>
								<div className="spinner-border" role="status">
									<span className="visually-hidden">Cargando...</span>
								</div>
								<div className="mt-2">Cargando detalle de la OC…</div>
							</div>
						) : (
							<>
								<ul className="nav nav-tabs mb-3">
									<li className="nav-item">
										<button
											className={`nav-link ${tab === 'pdf' ? 'active' : ''}`}
											onClick={() => setTab('pdf')}
										>
											PDF
										</button>
									</li>
									<li className="nav-item">
										<button
											className={`nav-link ${tab === 'items' ? 'active' : ''}`}
											onClick={() => setTab('items')}
										>
											Ítems
										</button>
									</li>
								</ul>

								{tab === 'pdf' ? (
									pdfUrl ? (
										<div style={{ height: "80vh" }}>
											<object data={pdfUrl} type="application/pdf" width="100%" height="100%">
												<p className="text-center mt-3">
													No se pudo previsualizar el PDF en el navegador.{" "}
													<a href={pdfUrl} download>Descargar</a>
												</p>
											</object>
										</div>
									) : (
										<div className="text-center">Cargando PDF…</div>
									)
								) : (
									<div className="table-responsive">
										<table className="table table-sm table-bordered align-middle">
											<thead>
												<tr>
													<th>#</th>
													<th>OT/Equipo</th>
													<th>Descripción</th>
													<th>Unidad</th>
													<th className="text-end">Cant.</th>
													<th className="text-end">Recibido</th>
													<th className="text-end">Pendiente</th>
													<th className="text-end">P.Unit</th>
													<th className="text-end">P.Total</th>
													<th className="text-end">Kg/Unit</th>
													<th className="text-end">$ / Kg</th>
												</tr>
											</thead>
											<tbody>
												{items?.length ? items.map((it, i) => {
													const otEq = [it.ot, it.equipo].filter(Boolean).join(" / ");
													const desc = `${it.categoria ? it.categoria + " " : ""}${it.mat_o_caract || ""}`.trim();
													return (
														<tr key={it.id_detalle || i}>
															<td>{i + 1}</td>
															<td>{otEq}</td>
															<td>{desc}</td>
															<td>{it.unidad}</td>
															<td className="text-end">{fmt(it.cantidad)}</td>
															<td className="text-end">{fmt(it.recepcionado)}</td>
															<td className="text-end">{fmt(it.pendiente)}</td>
															<td className="text-end">{fmt(it.precio_unit)}</td>
															<td className="text-end">{fmt(it.precio_total)}</td>
															<td className="text-end">{it.kg_unitario != null ? fmt2(it.kg_unitario) : "—"}</td>
															<td className="text-end">{it.precio_kg != null ? fmt(Math.ceil(it.precio_kg)) : "—"}</td>
														</tr>
													);
												}) : (
													<tr>
														<td colSpan={11} className="text-center">Sin ítems</td>
													</tr>
												)}
											</tbody>
										</table>
									</div>
								)}
							</>
						)}
					</div>
					<div className="modal-footer">
						<div className="me-auto">
							{oc?.total != null && <><b>Total OC:</b> {fmt(oc.total)}</>}
						</div>
						<button className="btn btn-outline-primary btn-sm" onClick={descargar} disabled={!pdfUrl}>
							Descargar PDF
						</button>
						<button className="btn btn-primary btn-sm" onClick={onClose}>
							Cerrar
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
