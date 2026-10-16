import React, { useState, useEffect } from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const ProveedorSearch = ({ proveedores, value, onChange }) => {
	const [text, setText] = React.useState("");
	const [open, setOpen] = React.useState(false);
	const selected = proveedores.find(p => String(p.id_proveedor) === String(value));

	React.useEffect(() => {
		setText(selected ? selected.nombre : "");
	}, [value, proveedores.length]);

	const filtered = text.trim()
		? proveedores.filter(p => p.nombre.toLowerCase().includes(text.toLowerCase()))
		: proveedores;

	return (
		<div style={{ position: 'relative' }}>
			<input
				className="form-control form-control-sm"
				placeholder="— Todos —"
				value={text}
				onChange={e => { setText(e.target.value); setOpen(true); if (!e.target.value) onChange(""); }}
				onFocus={() => setOpen(true)}
				onBlur={() => setTimeout(() => setOpen(false), 150)}
			/>
			{open && (
				<ul className="list-group" style={{ position:'absolute', zIndex:1050, width:'100%', maxHeight:'220px', overflowY:'auto', top:'100%', left:0, boxShadow:'0 2px 8px rgba(0,0,0,0.15)' }}>
					<li className="list-group-item list-group-item-action py-1 px-2" style={{ fontSize:'0.8rem', cursor:'pointer' }}
						onMouseDown={() => { onChange(""); setText(""); setOpen(false); }}>— Todos —</li>
					{filtered.map(p => (
						<li key={p.id_proveedor}
							className="list-group-item list-group-item-action py-1 px-2"
							style={{ fontSize:'0.8rem', cursor:'pointer', fontWeight: String(p.id_proveedor)===String(value)?'bold':'normal' }}
							onMouseDown={() => { onChange(String(p.id_proveedor)); setText(p.nombre); setOpen(false); }}>
							{p.nombre}
						</li>
					))}
					{filtered.length === 0 && <li className="list-group-item py-1 px-2 text-muted" style={{ fontSize:'0.8rem' }}>Sin resultados</li>}
				</ul>
			)}
		</div>
	);
};

const HistorialOC = ({ proveedores, abrirOcId = null, onOcAbierta = null, otFilterInicial = null }) => {
	const [provId, setProvId] = useState("");
	const [search, setSearch] = useState("");
	const [estado, setEstado] = useState("");
	const [otFilter, setOtFilter] = useState(otFilterInicial ?? "");
	const [equipoFilter, setEquipoFilter] = useState("");
	const [tipoOC, setTipoOC] = useState("");
	const [tipoMaterial, setTipoMaterial] = useState("");
	const [estadoRecepcion, setEstadoRecepcion] = useState("");
	const [materialSearch, setMaterialSearch] = useState("");
	const [page, setPage] = useState(1);
	const [rows, setRows] = useState([]);
	const [totalPages, setTotalPages] = useState(1);
	const [loading, setLoading] = useState(false);

	const [showOC, setShowOC] = useState(false);
	const [modalOC, setModalOC] = useState({ oc: null, items: [], pdfUrl: null, recepciones: [], anulacion: null });
	const [loadingOC, setLoadingOC] = useState(false);

	const TIPOS_MATERIAL = [
		"Perfil Acero",
		"Acero Redondo",
		"Plancha Acero",
		"Componente",
		"Perno",
		"Eléctrico"
	];

	const cerrarOC = () => {
		try {
			if (modalOC.pdfUrl) URL.revokeObjectURL(modalOC.pdfUrl);
		} catch { }
		setModalOC({ oc: null, items: [], pdfUrl: null, recepciones: [], anulacion: null });
		setShowOC(false);
		setLoadingOC(false);
	};

	const abrirOC = async (oc) => {
		setLoadingOC(true);
		setModalOC({ oc, items: [], pdfUrl: null, recepciones: [], anulacion: null });
		setShowOC(true);

		try {
			const promises = [
				api.get(`/oc/${oc.id_oc}/pdf`, { responseType: "blob" }),
				api.get(`/oc/${oc.id_oc}/detalle`),
				api.get(`/oc/${oc.id_oc}/recepciones-historial`),
			];
			
			if (oc.estado === 'Anulada') {
				promises.push(api.get(`/oc/${oc.id_oc}/anulacion`));
			}

			const results = await Promise.all(promises);
			const [pdfResp, detResp, recepResp] = results;
			const anulResp = oc.estado === 'Anulada' ? results[3] : null;

			const pdfUrl = URL.createObjectURL(
				new Blob([pdfResp.data], { type: "application/pdf" })
			);

			setModalOC({
				oc: detResp.data.oc,
				items: detResp.data.items,
				pdfUrl,
				recepciones: recepResp.data || [],
				anulacion: anulResp?.data || null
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

	const recargarOC = async (oc) => {
		if (!oc) return;
		try {
			const [detResp, recepResp] = await Promise.all([
				api.get(`/oc/${oc.id_oc}/detalle`),
				api.get(`/oc/${oc.id_oc}/recepciones-historial`),
			]);
			setModalOC(prev => ({
				...prev,
				oc: detResp.data.oc,
				items: detResp.data.items,
				recepciones: recepResp.data || [],
			}));
			load();
		} catch (e) {
			console.error("Error recargando OC:", e);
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
					ot: otFilter || undefined,
					equipo: equipoFilter || undefined,
					categoria: tipoMaterial || undefined,
					estado_recepcion: estadoRecepcion || undefined,
					material: materialSearch || undefined,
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
	}, [provId, estado, tipoOC, tipoMaterial, estadoRecepcion, otFilter, equipoFilter, page]);

	useEffect(() => {
		if (!abrirOcId) return;
		const ocEnLista = rows.find(r => r.id_oc === abrirOcId);
		if (ocEnLista) {
			abrirOC(ocEnLista);
			onOcAbierta?.();
		} else {
			api.get(`/oc/${abrirOcId}/detalle`)
				.then(res => {
					if (res.data?.oc) {
						abrirOC(res.data.oc);
						onOcAbierta?.();
					}
				})
				.catch(() => {});
		}
	}, [abrirOcId, rows]);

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
			await api.post(`/oc/${oc.id_oc}/anular`, { motivo, anulada_por: null });
			await Swal.fire({ 
				icon: "success", 
				title: "OC anulada", 
				timer: 1400, 
				showConfirmButton: false 
			});
			load();
		} catch (e) {
			let msg = "No se pudo anular";
			if (e?.response?.status === 409) msg = await e.response.data;
			await Swal.fire({ 
				icon: "error", 
				title: "Error", 
				text: msg 
			});
		}
	};

	const getTipoBadge = (tipo) => {
		switch(tipo) {
			case 'servicio':
				return <span className="badge bg-info">Servicio</span>;
			case 'importacion':
				return <span className="badge bg-warning text-dark">Importación</span>;
			default:
				return <span className="badge bg-primary">Material</span>;
		}
	};

	const getDireccion = (dirKey) => {
		switch(dirKey) {
			case 'taller_1':
				return 'Parque Industrial';
			case 'taller_2':
				return 'Villa Italia';
			default:
				return dirKey || '—';
		}
	};

	const limpiarFiltros = () => {
		setProvId("");
		setEstado("");
		setTipoOC("");
		setTipoMaterial("");
		setEstadoRecepcion("");
		setMaterialSearch("");
		setOtFilter("");
		setEquipoFilter("");
		setSearch("");
		setPage(1);
	};

	const filtrosActivos = [provId, estado, tipoOC, tipoMaterial, estadoRecepcion, materialSearch, otFilter, equipoFilter, search].filter(Boolean).length;

	const colWidths = {
		nroOC: '80px',
		fecha: '75px',
		proveedor: '100px',
		tipo: '50px',
		direccion: '90px',
		total: '90px',
		estado: '40px',
		recepciones: '70px',
		acciones: '70px'
	};

	return (
		<>
			<div className="row g-2 align-items-end mb-2">
				<div className="col-6 col-md-2">
					<label className="form-label mb-1 small">Proveedor</label>
					<ProveedorSearch
						proveedores={proveedores}
						value={provId}
						onChange={id => { setProvId(id); setPage(1); }}
					/>
				</div>
				<div className="col-6 col-md-1">
					<label className="form-label mb-1 small">Estado</label>
					<select className="form-select form-select-sm" value={estado} onChange={e => { setEstado(e.target.value); setPage(1); }}>
						<option value="">Todos</option>
						<option value="Emitida">Emitida</option>
						<option value="Anulada">Anulada</option>
					</select>
				</div>
				<div className="col-6 col-md-1">
					<label className="form-label mb-1 small">Tipo OC</label>
					<select className="form-select form-select-sm" value={tipoOC} onChange={e => { setTipoOC(e.target.value); setPage(1); }}>
						<option value="">Todos</option>
						<option value="material">Material</option>
						<option value="servicio">Servicio</option>
						<option value="importacion">Importación</option>
					</select>
				</div>
				<div className="col-6 col-md-2">
					<label className="form-label mb-1 small">Tipo Material</label>
					<select className="form-select form-select-sm" value={tipoMaterial} onChange={e => { setTipoMaterial(e.target.value); setPage(1); }}>
						<option value="">— Todos —</option>
						{TIPOS_MATERIAL.map(t => <option key={t} value={t}>{t}</option>)}
					</select>
				</div>
				<div className="col-6 col-md-2">
					<label className="form-label mb-1 small">Estado Recepción</label>
					<select className="form-select form-select-sm" value={estadoRecepcion} onChange={e => { setEstadoRecepcion(e.target.value); setPage(1); }}>
						<option value="">Todos</option>
						<option value="recibido_completo">Recibido Completo</option>
						<option value="recibido_parcial">Recibido Parcial</option>
						<option value="sin_recibir">Sin recibir</option>
						<option value="retrasada">Retrasada</option>
					</select>
				</div>
				<div className="col-6 col-md-2">
					<label className="form-label mb-1 small">Material</label>
					<input
						className="form-control form-control-sm"
						placeholder="Ej: pletina 10x50"
						value={materialSearch}
						onChange={e => setMaterialSearch(e.target.value)}
						onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); load(); } }}
					/>
				</div>
				<div className="col-4 col-md-1">
					<label className="form-label mb-1 small">OT</label>
					<input
						className="form-control form-control-sm"
						placeholder="Ej: 123"
						value={otFilter}
						onChange={e => setOtFilter(e.target.value)}
						onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); load(); } }}
					/>
				</div>
				<div className="col-4 col-md-1">
					<label className="form-label mb-1 small">Equipo</label>
					<input 
						className="form-control form-control-sm" 
						placeholder="Ej: 01"
						value={equipoFilter} 
						onChange={e => setEquipoFilter(e.target.value)} 
						onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); load(); } }} 
					/>
				</div>
				<div className="col-4 col-md-2">
					<label className="form-label mb-1 small">Buscar N° OC</label>
					<input 
						className="form-control form-control-sm" 
						value={search} 
						onChange={e => setSearch(e.target.value)} 
						onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); load(); } }} 
					/>
				</div>
				<div className="col-4 col-md-1 d-flex gap-1">
					<button className="btn btn-primary btn-sm flex-grow-1" onClick={() => { setPage(1); load(); }}>
						Buscar
					</button>
					{filtrosActivos > 0 && (
						<button 
							className="btn btn-outline-secondary btn-sm" 
							onClick={limpiarFiltros}
							title="Limpiar filtros"
						>
							×
						</button>
					)}
				</div>
			</div>

			{filtrosActivos > 0 && (
				<div className="mb-2">
					<small className="text-muted">
						{filtrosActivos} filtro{filtrosActivos > 1 ? 's' : ''} activo{filtrosActivos > 1 ? 's' : ''}
					</small>
				</div>
			)}

			<div className="table-compact-wrap">
				<table className="table table-bordered table-sm table-compact">
					<thead>
						<tr>
							<th style={{ width: colWidths.nroOC }}>N° OC</th>
							<th style={{ width: colWidths.fecha }}>Fecha Compra</th>
							<th style={{ width: colWidths.fecha }}>Fecha Estimada</th>
							<th style={{ width: colWidths.proveedor }}>Proveedor</th>
							<th style={{ width: colWidths.tipo }}>Tipo</th>
							<th style={{ width: colWidths.direccion }}>Dirección</th>
							<th style={{ width: colWidths.total }} className="text-end">Neto</th>
							<th style={{ width: colWidths.estado }}>Estado</th>
							<th style={{ width: colWidths.recepciones }}>Recepc.</th>
							<th style={{ width: colWidths.acciones }}>Acciones</th>
						</tr>
					</thead>
					<tbody>
						{loading ? (
							<tr><td colSpan={10} className="text-center">Cargando…</td></tr>
						) : rows.length === 0 ? (
							<tr><td colSpan={10} className="text-center">Sin resultados</td></tr>
						) : rows.map(oc => (
							<tr key={oc.id_oc}>
								<td>{oc.numero_oc}</td>
								<td>{new Date(oc.fecha_compra).toLocaleDateString("es-CL")}</td>
								<td>{oc.fecha_entrega === null ? (
									<span>—</span>
								):(new Date(oc.fecha_entrega).toLocaleDateString("es-CL"))}</td>
								<td>{oc.proveedor}</td>
								<td>{getTipoBadge(oc.tipo_oc)}</td>
								<td>{getDireccion(oc.dir_key)}</td>
								<td className="text-end">$ {(Number(oc.neto) || 0).toLocaleString("es-CL")}</td>
								<td>
									<span className={`badge ${oc.estado === 'Anulada' ? 'bg-danger' : 'bg-success'}`}>
										{oc.estado || 'Emitida'}
									</span>
								</td>
								<td>
									{oc.estado === 'Anulada' ? (
										<span className="badge bg-secondary">—</span>
									) : oc.estado_recepcion === 'Recibido Completo' ? (
										<span className="badge bg-success">Recibido Completo</span>
									) : oc.estado_recepcion === 'Recibido Parcial' ? (
										<span className="badge bg-info">Recibido Parcial</span>
									) : (() => {
										if (!oc.fecha_entrega) {
											return <span className="badge bg-warning text-dark">Sin recibir</span>;
										}
										const hoy = new Date(); hoy.setHours(0,0,0,0);
										const entrega = new Date(oc.fecha_entrega); entrega.setHours(0,0,0,0);
										if (entrega < hoy) {
											return <span className="badge bg-danger" title={`Debía llegar el ${entrega.toLocaleDateString("es-CL")}`}>⚠ Retrasada</span>;
										}
										if (entrega.getTime() === hoy.getTime()) {
											return <span className="badge bg-orange text-dark" style={{backgroundColor:'#fd7e14'}} title="Entrega esperada para hoy">📦 Llega hoy</span>;
										}
										return <span className="badge bg-warning text-dark" title={`Entrega estimada: ${entrega.toLocaleDateString("es-CL")}`}>En espera</span>;
									})()}
								</td>
								<td className="col-acciones">
									<div className="btn-group-h">
										<button className="btn btn-outline-secondary btn-sm btn-icon" onClick={() => abrirOC(oc)}>
											Detalle
										</button>
										<button
											className="btn btn-outline-danger btn-sm btn-icon"
											onClick={() => anular(oc)}
											disabled={oc.estado === 'Anulada' || (oc.recepciones || 0) > 0}
											title={(oc.recepciones || 0) > 0 ? "No se puede anular: tiene recepciones" : ""}
										>
											Anular
										</button>
									</div>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>

			<div className="d-flex justify-content-between align-items-center mt-2 flex-wrap gap-2">
				<div className="small text-muted">Página {page} de {totalPages}</div>
				<div className="d-flex align-items-center gap-1 flex-wrap">
					<button className="btn btn-outline-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(1)} title="Primera">««</button>
					<button className="btn btn-outline-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>«</button>
					{(() => {
						const pages = [];
						for (let i = 1; i <= totalPages; i++) {
							if (i === 1 || i === totalPages || Math.abs(i - page) <= 2) pages.push(i);
							else if (pages[pages.length - 1] !== '...') pages.push('...');
						}
						return pages.map((p, i) => p === '...' ? (
							<span key={"d" + i} className="px-1 text-muted">…</span>
						) : (
							<button key={p} className={"btn btn-sm " + (p === page ? "btn-primary" : "btn-outline-secondary")}
								onClick={() => setPage(p)}>{p}</button>
						));
					})()}
					<button className="btn btn-outline-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>»</button>
					<button className="btn btn-outline-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage(totalPages)} title="Última">»»</button>
				</div>
			</div>
			
			{showOC && (
				<ModalOC 
					data={modalOC} 
					onClose={cerrarOC} 
					loading={loadingOC}
					onItemsUpdated={() => abrirOC(modalOC.oc)}
					onRecepcionEliminada={() => recargarOC(modalOC.oc)}
				/>
			)}
		</>
	);
}

export default HistorialOC;


function ModalOC({ data, onClose, loading, onItemsUpdated, onRecepcionEliminada }) {
	const { oc, items, pdfUrl, recepciones, anulacion } = data || {};
	const [tab, setTab] = useState("pdf");
	const [eliminandoRecep, setEliminandoRecep] = useState(null);
	const [eliminandoTodas, setEliminandoTodas] = useState(false);
	
	const [saving, setSaving] = useState(false);
	const [editandoDetalleId, setEditandoDetalleId] = useState(null);
	const [datosEdicion, setDatosEdicion] = useState({});
	const [eliminandoDetalleId, setEliminandoDetalleId] = useState(null);

	const [detalleRecep, setDetalleRecep] = useState([]);
	const [loadingRecep, setLoadingRecep] = useState(false);
	const [cantidadesRecibidas, setCantidadesRecibidas] = useState({});
	const [tipoDocumento, setTipoDocumento] = useState("");
	const [numDocumento, setNumDocumento] = useState("");
	const [fechaRecep, setFechaRecep] = useState(() => new Date().toISOString().slice(0, 10));
	const [obsRecep, setObsRecep] = useState("");
	const [recepcionadoPor, setRecepcionadoPor] = useState("");
	const [registrandoRecep, setRegistrandoRecep] = useState(false);
	const [cantidadesRechazadas, setCantidadesRechazadas] = useState({});
	const [motivosRechazo, setMotivosRechazo] = useState({});


	useEffect(() => {
		if (tab !== 'nueva_recepcion' || !oc?.id_oc) return;
		setLoadingRecep(true);
		api.get(`/oc/${oc.id_oc}/detalle-recepcion`)
			.then(({ data }) => {
				setDetalleRecep(data || []);
				const inicial = {};
				(data || []).forEach(it => { inicial[it.id_detalle] = 0; });
				setCantidadesRecibidas(inicial);
				setCantidadesRechazadas({...inicial});
				setMotivosRechazo({});
			})
			.catch(() => Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo cargar el detalle' }))
			.finally(() => setLoadingRecep(false));
	}, [tab, oc?.id_oc]);

	const incrementar = (id, max) => setCantidadesRecibidas(prev => ({ ...prev, [id]: Math.min((prev[id] || 0) + 1, max) }));
	const decrementar = (id) => setCantidadesRecibidas(prev => ({ ...prev, [id]: Math.max((prev[id] || 0) - 1, 0) }));
	const cambiarCantidad = (id, val, max) => {
		const n = Number(val);
		if (Number.isFinite(n) && n >= 0) setCantidadesRecibidas(prev => ({ ...prev, [id]: Math.min(n, max) }));
	};
	const incrementarRechazo = (id, max) => setCantidadesRechazadas(prev => ({ ...prev, [id]: Math.min((prev[id] || 0) + 1, max) }));
	const decrementarRechazo = (id) => setCantidadesRechazadas(prev => ({ ...prev, [id]: Math.max((prev[id] || 0) - 1, 0) }));
	const cambiarCantidadRechazo = (id, val, max) => {
		const n = Number(val);
		if (Number.isFinite(n) && n >= 0) setCantidadesRechazadas(prev => ({ ...prev, [id]: Math.min(n, max) }));
	};
	const cambiarMotivoRechazo = (id, val) => setMotivosRechazo(prev => ({ ...prev, [id]: val }));

	const totalRecibiendo = Object.values(cantidadesRecibidas).reduce((s, v) => s + (Number(v) || 0), 0);
	const totalRechazando = Object.values(cantidadesRechazadas).reduce((s, v) => s + (Number(v) || 0), 0);

	const registrarRecepcion = async () => {
		const itemsConCantidad = detalleRecep
			.filter(it => (cantidadesRecibidas[it.id_detalle] || 0) > 0 || (cantidadesRechazadas[it.id_detalle] || 0) > 0)
			.map(it => {
				const cantRecibida  = cantidadesRecibidas[it.id_detalle]  || 0;
				const cantRechazada = cantidadesRechazadas[it.id_detalle] || 0;
				return {
					id_detalle: it.id_detalle,
					fecha: fechaRecep,
					documento: numDocumento || null,
					tipo_documento: tipoDocumento || null,
					obs: obsRecep || null,
					recepcionado_por: recepcionadoPor || null,
					cantidad: cantRecibida,
					cantidad_rechazada: cantRechazada > 0 ? cantRechazada : null,
					motivo_rechazo: cantRechazada > 0 ? (motivosRechazo[it.id_detalle] || null) : null,
					items: (it.items?.length > 0 && it.items[0]?.tipo && cantRecibida > 0)
						? (() => {
							const frac = it.ordenado > 0 ? cantRecibida / it.ordenado : 1;
							return it.items.map(i => ({ tipo: i.tipo, id_item: i.id_item, cantidad: Math.round(i.cantidad * frac) })).filter(i => i.cantidad > 0);
						})()
						: []
				};
			});

		if (itemsConCantidad.length === 0) {
			await Swal.fire({ icon: 'warning', title: 'Sin ítems', text: 'Ingresa al menos una cantidad recibida o rechazada' });
			return;
		}
		setRegistrandoRecep(true);
		try {
			await api.post(`/oc/${oc.id_oc}/recepciones`, { recepciones: itemsConCantidad });
			localStorage.setItem('smartek-recepciones-timestamp', Date.now().toString());
			await Swal.fire({ icon: 'success', title: 'Recepción registrada', timer: 1800, showConfirmButton: false });
			setTipoDocumento(""); setNumDocumento(""); setObsRecep(""); setRecepcionadoPor("");
			setCantidadesRechazadas({}); setMotivosRechazo({});
			if (onRecepcionEliminada) onRecepcionEliminada();
			setTab('recepciones');
		} catch (e) {
			Swal.fire({ icon: 'error', title: 'Error', text: e?.response?.data || 'No se pudo registrar la recepción' });
		} finally { setRegistrandoRecep(false); }
	};

	const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("es-CL"));
	const fmt2 = (n) => (n == null ? "" : Number(n).toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

	const esAnulada = oc?.estado === 'Anulada';
	
	const tieneKG = items?.some(it => it.kg_unitario != null || it.precio_kg != null);

	const descargar = () => {
		if (!pdfUrl || !oc) return;
		const a = document.createElement("a");
		a.href = pdfUrl;
		a.download = `${oc.numero_oc} ${(oc.proveedor || "").toUpperCase()}.pdf`;
		document.body.appendChild(a); a.click(); a.remove();
	};

	const iniciarEdicion = (it) => {
		setEditandoDetalleId(it.id_detalle);
		setDatosEdicion({ cantidad: it.cantidad, precio_unit: it.precio_unit });
	};
	const cancelarEdicion = () => { setEditandoDetalleId(null); setDatosEdicion({}); };

	const guardarEdicion = async (id_detalle) => {
		setSaving(true);
		try {
			await api.put(`/oc/${oc.id_oc}/detalle`, {
				items: [{ id_detalle, cantidad: Number(datosEdicion.cantidad) || 0, precio_unit: Number(datosEdicion.precio_unit) || 0 }]
			});
			setEditandoDetalleId(null); setDatosEdicion({});
			if (onItemsUpdated) onItemsUpdated();
		} catch (e) {
			Swal.fire({ icon: 'error', title: 'Error', text: e?.response?.data || 'No se pudo guardar' });
		} finally { setSaving(false); }
	};

	const eliminarDetalle = async (it) => {
		const confirm = await Swal.fire({
			icon: 'warning',
			title: '¿Eliminar ítem?',
			html: `<b>${it.mat_o_caract || it.equipo || '—'}</b><br><small class="text-muted">Los materiales asociados volverán a estado "En cotización"</small>`,
			showCancelButton: true,
			confirmButtonText: 'Sí, eliminar',
			cancelButtonText: 'Cancelar',
			confirmButtonColor: '#d33'
		});
		if (!confirm.isConfirmed) return;
		setEliminandoDetalleId(it.id_detalle);
		try {
			await api.delete(`/oc/detalle/${it.id_detalle}`);
			if (onItemsUpdated) onItemsUpdated();
		} catch (e) {
			Swal.fire({ icon: 'error', title: 'Error', text: e?.response?.data || 'No se pudo eliminar' });
		} finally { setEliminandoDetalleId(null); }
	};

	const calcTotal = () => Math.ceil((items || []).reduce((s, it) => s + (Number(it.precio_total) || 0), 0));

	const eliminarRecepcion = async (rec) => {
		const confirm = await Swal.fire({
			icon: 'warning',
			title: '¿Eliminar esta recepción?',
			html: `
				<p class="mb-1">Ítem: <strong>${rec.mat_o_caract || rec.equipo || '—'}</strong></p>
				<p class="mb-1">Fecha: <strong>${new Date(rec.fecha).toLocaleDateString("es-CL")}</strong></p>
				<p class="mb-0 text-danger">Los materiales volverán al estado <strong>Comprado</strong>.<br/>
				Una vez eliminadas <u>todas</u> las recepciones podrás anular la OC.</p>
			`,
			showCancelButton: true,
			confirmButtonText: 'Sí, eliminar',
			cancelButtonText: 'Cancelar',
			confirmButtonColor: '#d33',
		});

		if (!confirm.isConfirmed) return;

		setEliminandoRecep(rec.id_recep);
		try {
			await api.delete(`/oc/recepcion/${rec.id_recep}`);
			await Swal.fire({
				icon: 'success',
				title: 'Recepción eliminada',
				text: 'Los materiales han vuelto al estado Comprado.',
				timer: 1800,
				showConfirmButton: false
			});
			if (onRecepcionEliminada) onRecepcionEliminada();
		} catch (e) {
			console.error(e);
			Swal.fire({
				icon: 'error',
				title: 'Error',
				text: e?.response?.data || 'No se pudo eliminar la recepción'
			});
		} finally {
			setEliminandoRecep(null);
		}
	};

	const eliminarTodasRecepciones = async () => {
		const confirm = await Swal.fire({
			icon: "warning",
			title: "¿Eliminar todas las recepciones?",
			html: `
				<p class="mb-1">OC: <strong>${oc?.numero_oc}</strong></p>
				<p class="mb-0 text-danger">
					Se eliminarán <strong>${recepciones?.length}</strong> recepción(es).<br/>
					Todos los materiales volverán al estado <strong>Comprado</strong>.<br/>
					Luego podrás anular la OC normalmente.
				</p>
			`,
			showCancelButton: true,
			confirmButtonText: "Sí, eliminar todas",
			cancelButtonText: "Cancelar",
			confirmButtonColor: "#d33",
		});

		if (!confirm.isConfirmed) return;

		setEliminandoTodas(true);
		try {
			await api.delete(`/oc/${oc.id_oc}/recepciones`);
			await Swal.fire({
				icon: "success",
				title: "Recepciones eliminadas",
				text: "Todos los materiales han vuelto al estado Comprado. Ya puedes anular la OC.",
				timer: 2000,
				showConfirmButton: false
			});
			if (onRecepcionEliminada) onRecepcionEliminada();
		} catch (e) {
			console.error(e);
			Swal.fire({
				icon: "error",
				title: "Error",
				text: e?.response?.data || "No se pudieron eliminar las recepciones"
			});
		} finally {
			setEliminandoTodas(false);
		}
	};

	return (
		<div className="modal d-block" tabIndex="-1" style={{ background: "rgba(0,0,0,.5)" }}>
			<div className="modal-dialog modal-xl modal-dialog-scrollable">
				<div className="modal-content">
					<div className="modal-header">
						<h6 className="modal-title">
							OC {oc?.numero_oc} — {oc?.proveedor} ({oc?.fecha_compra ? new Date(oc.fecha_compra).toLocaleDateString("es-CL") : ""})
							{" · "}
							<span className={`badge ${oc?.estado === "Anulada" ? "bg-danger" : "bg-success"}`}>
								{oc?.estado || 'Emitida'}
							</span>
							{" "}
							{oc?.tipo_oc === 'importacion' && <span className="badge bg-warning text-dark">Importación</span>}
							{oc?.tipo_oc === 'servicio' && <span className="badge bg-info">Servicio</span>}
						</h6>
						<button type="button" className="btn-close" onClick={onClose} />
					</div>

					<div className="modal-body">
						<ul className="nav nav-tabs mb-3">
							<li className="nav-item">
								<button className={`nav-link ${tab === 'pdf' ? 'active' : ''}`} onClick={() => setTab('pdf')}>
									PDF
								</button>
							</li>
							<li className="nav-item">
								<button className={`nav-link ${tab === 'items' ? 'active' : ''}`} onClick={() => setTab('items')}>
									Ítems {!loading && !esAnulada && <span className="badge bg-info text-dark ms-1">Editable</span>}
								</button>
							</li>
							{!esAnulada && (
							<li className="nav-item">
								<button className={`nav-link ${tab === 'recepciones' ? 'active' : ''}`} onClick={() => setTab('recepciones')}>
									Recepciones {!loading && recepciones?.length > 0 && <span className="badge bg-primary ms-1">{recepciones.length}</span>}
								</button>
							</li>
							)}
							{ !esAnulada && (
							<li className="nav-item">
								<button className={`nav-link ${tab === 'nueva_recepcion' ? 'active' : ''}`} onClick={() => setTab('nueva_recepcion')}>
									<i className="bi bi-plus-circle me-1"></i>Registrar Recepción
								</button>
							</li>
							)}
							{esAnulada && (
								<li className="nav-item">
									<button className={`nav-link ${tab === 'anulacion' ? 'active' : ''}`} onClick={() => setTab('anulacion')}>
										Anulación
									</button>
								</li>
							)}
						</ul>

						{loading ? (
							<div className="d-flex flex-column align-items-center justify-content-center" style={{ minHeight: "200px" }}>
								<div className="spinner-border" role="status">
									<span className="visually-hidden">Cargando...</span>
								</div>
								<div className="mt-2">Cargando detalle de la OC…</div>
							</div>
						) : (
							<>
								{tab === 'pdf' && (
									pdfUrl ? (
										<div style={{ height: "70vh" }}>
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
								)}

								{tab === 'items' && (
									<div className="table-compact-wrap">
										{!esAnulada && (
											<div className="alert alert-info py-2 mb-2 d-flex align-items-center gap-2">
												<i className="bi bi-pencil-square"></i>
												<small>Puede editar cantidades y precios haciendo click en ✎. Al eliminar un ítem, los materiales vuelven a "En cotización".</small>
											</div>
										)}
										<table className="table table-bordered table-sm table-compact">
											<thead>
												<tr>
													<th style={{ width: '30px' }}>#</th>
													<th style={{ width: '12%' }}>OT/Equipo</th>
													<th>Descripción</th>
													<th style={{ width: '70px' }}>Unid.</th>
													<th style={{ width: '70px' }} className="text-end">Cant.</th>
													<th style={{ width: '65px' }} className="text-end">Recib.</th>
													<th style={{ width: '65px' }} className="text-end">Pend.</th>
													<th style={{ width: '85px' }} className="text-end">P.Unit</th>
													<th style={{ width: '110px', whiteSpace: 'nowrap' }} className="text-end">P.Total</th>
													{tieneKG && (
														<>
															<th style={{ width: '65px' }} className="text-end">Kg/Unit</th>
															<th style={{ width: '65px' }} className="text-end">$/Kg</th>
														</>
													)}
													{!esAnulada && <th style={{ width: '60px' }} className="text-center">Acc.</th>}
												</tr>
											</thead>
											<tbody>
												{!items?.length ? (
													<tr><td colSpan={tieneKG ? 12 : 10} className="text-center">Sin ítems</td></tr>
												) : items.map((it, i) => {
													const otEq = [it.ot, it.equipo].filter(Boolean).join(" / ");
													const desc = `${it.categoria ? it.categoria + " " : ""}${it.mat_o_caract || ""}`.trim();
													const enEdicion = editandoDetalleId === it.id_detalle;
													const eliminando = eliminandoDetalleId === it.id_detalle;
													const inputStyle = { padding: '2px 4px', fontSize: '0.75rem', width: '100%' };
													return (
														<tr key={it.id_detalle || i} className={enEdicion ? 'table-warning' : ''}>
															<td>{i + 1}</td>
															<td><small>{otEq || "—"}</small></td>
															<td>{desc}</td>
															<td>{it.unidad}</td>
															<td className="text-end">
																{enEdicion
																	? <input type="number" className="form-control form-control-sm text-end" style={inputStyle} value={datosEdicion.cantidad} onChange={e => setDatosEdicion(p => ({ ...p, cantidad: e.target.value }))} min="0" />
																	: fmt(it.cantidad)}
															</td>
															<td className="text-end">{fmt(it.recepcionado)}</td>
															<td className="text-end">{fmt(it.pendiente)}</td>
															<td className="text-end">
																{enEdicion
																	? <input type="number" className="form-control form-control-sm text-end" style={inputStyle} value={datosEdicion.precio_unit} onChange={e => setDatosEdicion(p => ({ ...p, precio_unit: e.target.value }))} min="0" />
																	: `$${fmt(it.precio_unit)}`}
															</td>
															<td className="text-end">
																{enEdicion
																	? `$${fmt(Math.ceil((Number(datosEdicion.cantidad) || 0) * (Number(datosEdicion.precio_unit) || 0)))}`
																	: `$${fmt(Math.ceil(it.precio_total))}`}
															</td>
															{tieneKG && (
																<>
																	<td className="text-end">{it.kg_unitario != null ? fmt2(it.kg_unitario) : "—"}</td>
																	<td className="text-end">{it.precio_kg != null ? fmt(Math.ceil(it.precio_kg)) : "—"}</td>
																</>
															)}
															{!esAnulada && (
																<td className="text-center">
																	{enEdicion ? (
																		<div className="btn-group-h">
																			<button className="btn btn-success btn-sm btn-icon" onClick={() => guardarEdicion(it.id_detalle)} disabled={saving} title="Guardar">
																				{saving ? <span className="spinner-border spinner-border-sm" /> : '✓'}
																			</button>
																			<button className="btn btn-secondary btn-sm btn-icon" onClick={cancelarEdicion} disabled={saving} title="Cancelar">✕</button>
																		</div>
																	) : (
																		<div className="btn-group-h">
																			<button className="btn btn-info btn-sm btn-icon" onClick={() => iniciarEdicion(it)} disabled={editandoDetalleId !== null || eliminando} title="Editar">✎</button>
																			<button className="btn btn-danger btn-sm btn-icon" onClick={() => eliminarDetalle(it)} disabled={editandoDetalleId !== null || eliminando} title="Eliminar">
																				{eliminando ? <span className="spinner-border spinner-border-sm" /> : '🗑'}
																			</button>
																		</div>
																	)}
																</td>
															)}
														</tr>
													);
												})}
											</tbody>
											<tfoot>
												<tr>
													<td colSpan={8} className="text-end"><strong>Total:</strong></td>
													<td className="text-end" style={{ whiteSpace: 'nowrap' }}><strong>${fmt(calcTotal())}</strong></td>
													{tieneKG && <td colSpan={2}></td>}
													{!esAnulada && <td></td>}
												</tr>
											</tfoot>
										</table>
									</div>
								)}

								{tab === 'recepciones' && (
									<div>
										{recepciones?.length > 0 && !esAnulada && (
											<div className="alert alert-warning py-2 mb-3 d-flex align-items-center justify-content-between gap-2">
												<div className="d-flex align-items-center gap-2">
													<i className="bi bi-exclamation-triangle-fill"></i>
													<small>
														Para anular esta OC primero debes eliminar todas sus recepciones.
														Los materiales volverán al estado <strong>Comprado</strong> y podrás anular normalmente.
													</small>
												</div>
												<button
													className="btn btn-danger btn-sm text-nowrap"
													onClick={eliminarTodasRecepciones}
													disabled={eliminandoTodas}
													title="Eliminar todas las recepciones de esta OC"
												>
													{eliminandoTodas ? (
														<><span className="spinner-border spinner-border-sm me-1"></span>Eliminando...</>
													) : (
														<><i className="bi bi-trash-fill me-1"></i>Eliminar todas ({recepciones.length})</>
													)}
												</button>
											</div>
										)}

										{recepciones?.length === 0 ? (
											<div className="alert alert-info">
												No hay recepciones registradas para esta OC
											</div>
										) : (
											<div className="table-compact-wrap">
												<table className="table table-bordered table-sm table-compact">
													<thead>
														<tr>
															<th style={{ width: '85px' }}>Fecha</th>
															<th>Ítem</th>
															<th style={{ width: '70px' }} className="text-center">Recibido / Rechazado</th>
															<th style={{ width: '14%' }}>Documento</th>
															<th style={{ width: '14%' }}>Recepcionado por</th>
															<th>Observaciones</th>
															{!esAnulada && (
																<th style={{ width: '80px' }} className="text-center">Acc.</th>
															)}
														</tr>
													</thead>
													<tbody>
														{recepciones.map((rec, i) => (
															<tr key={rec.id_recep || i}>
																<td>{new Date(rec.fecha).toLocaleDateString("es-CL")}</td>
																<td>
																	<small>
																		{rec.ot && <span className="text-muted">OT {rec.ot} / </span>}
																		{rec.mat_o_caract || rec.equipo || '—'}
																	</small>
																</td>
																<td className="text-center">
																	{rec.cantidad_recibida > 0 && <span className="badge bg-success me-1">{Math.round(rec.cantidad_recibida)}</span>}
																	{rec.cantidad_rechazada > 0 && <span className="badge bg-danger">{Math.round(rec.cantidad_rechazada)}</span>}
																	{!rec.cantidad_recibida && !rec.cantidad_rechazada && <span className="text-muted">—</span>}
																</td>
																<td>
																	{rec.tipo_documento ? (
																		<span>
																			{rec.tipo_documento === 'guia' ? 'Guía' : 'Factura'} 
																			{rec.documento && ` #${rec.documento}`}
																		</span>
																	) : (
																		<span className="text-muted">—</span>
																	)}
																</td>
																<td>{rec.recepcionado_por || <span className="text-muted">—</span>}</td>
																<td>
																	{rec.obs && <small className="d-block">{rec.obs}</small>}
																	{rec.motivo_rechazo && (
																		<small className="d-block text-danger">
																			<i className="bi bi-x-circle me-1"></i>Rechazo: {rec.motivo_rechazo}
																		</small>
																	)}
																	{!rec.obs && !rec.motivo_rechazo && <span className="text-muted">—</span>}
																</td>
																{!esAnulada && (
																	<td className="text-center">
																		<button
																			className="btn btn-outline-danger btn-sm"
																			style={{ padding: '2px 6px', fontSize: '0.7rem' }}
																			onClick={() => eliminarRecepcion(rec)}
																			disabled={eliminandoRecep === rec.id_recep}
																			title="Eliminar esta recepción"
																		>
																			{eliminandoRecep === rec.id_recep ? (
																				<span className="spinner-border spinner-border-sm" />
																			) : (
																				<i className="bi bi-trash"></i>
																			)}
																		</button>
																	</td>
																)}
															</tr>
														))}
													</tbody>
												</table>
											</div>
										)}
									</div>
								)}

								{tab === 'nueva_recepcion' && !esAnulada && (
									<div>
										{loadingRecep ? (
											<div className="text-center py-4"><span className="spinner-border spinner-border-sm me-2"></span>Cargando ítems…</div>
										) : (
											<>
												<div className="row g-2 mb-3">
													<div className="col-md-2">
														<label className="form-label small">Tipo documento</label>
														<select className="form-select form-select-sm" value={tipoDocumento} onChange={e => setTipoDocumento(e.target.value)}>
															<option value="">Sin documento</option>
															<option value="guia">Guía de despacho</option>
															<option value="factura">Factura</option>
														</select>
													</div>
													<div className="col-md-2">
														<label className="form-label small">N° Documento</label>
														<input type="text" className="form-control form-control-sm" value={numDocumento} onChange={e => setNumDocumento(e.target.value)} disabled={!tipoDocumento} />
													</div>
													<div className="col-md-2">
														<label className="form-label small">Fecha recepción</label>
														<input type="date" className="form-control form-control-sm" value={fechaRecep} onChange={e => setFechaRecep(e.target.value)} />
													</div>
													<div className="col-md-3">
														<label className="form-label small">Recepcionado por</label>
														<input type="text" className="form-control form-control-sm" value={recepcionadoPor} onChange={e => setRecepcionadoPor(e.target.value)} />
													</div>
													<div className="col-md-3">
														<label className="form-label small">Observaciones</label>
														<input type="text" className="form-control form-control-sm" value={obsRecep} onChange={e => setObsRecep(e.target.value)} />
													</div>
												</div>

												<div className="table-compact-wrap">
													<table className="table table-bordered table-sm table-compact">
														<thead>
															<tr>
																<th>OT/Equipo</th>
																<th>Descripción</th>
																<th style={{ width: '70px' }}>Unid.</th>
																<th style={{ width: '60px' }} className="text-center">Pedido</th>
																<th style={{ width: '60px' }} className="text-center">Recib.</th>
																<th style={{ width: '60px' }} className="text-center">Pend.</th>
																<th style={{ width: '110px' }} className="text-center">Cant. a recibir</th>
																<th style={{ width: '110px' }} className="text-center text-danger">Cant. rechazada</th>
																<th style={{ width: '150px' }}>Motivo rechazo</th>
															</tr>
														</thead>
														<tbody>
															{detalleRecep.length === 0 ? (
																<tr><td colSpan={7} className="text-center text-muted">Sin ítems pendientes</td></tr>
															) : detalleRecep.map(it => {
																const otEq = [it.ot, it.equipo].filter(Boolean).join(" / ");
																const desc = `${it.categoria ? it.categoria + " " : ""}${it.mat_o_caract || ""}`.trim();
																const pendiente = Math.round(Number(it.pendiente) || 0);
																const recibiendo = cantidadesRecibidas[it.id_detalle] || 0;
																return (
																	<tr key={it.id_detalle}>
																		<td><small>{otEq || "—"}</small></td>
																		<td>{desc}</td>
																		<td>{it.unidad}</td>
																		<td className="text-center">{Math.round(it.ordenado)}</td>
																		<td className="text-center">{Math.round(it.recibido)}</td>
																		<td className="text-center">
																			<span className={`badge ${pendiente > 0 ? 'bg-warning text-dark' : 'bg-success'}`}>{pendiente}</span>
																		</td>
																		<td>
																			<div className="btn-group-h">
																				<button className="btn btn-outline-secondary btn-sm btn-icon" onClick={() => decrementar(it.id_detalle)} disabled={recibiendo <= 0}>
																					<i className="bi bi-dash"></i>
																				</button>
																				<input type="number" className="form-control form-control-sm text-center" style={{ width: '46px', padding: '2px' }}
																					min={0} max={pendiente} value={recibiendo}
																					onChange={e => cambiarCantidad(it.id_detalle, e.target.value, pendiente)} />
																				<button className="btn btn-outline-secondary btn-sm btn-icon" onClick={() => incrementar(it.id_detalle, pendiente)} disabled={recibiendo >= pendiente}>
																					<i className="bi bi-plus"></i>
																				</button>
																			</div>
																		</td>
																		<td>
																			<div className="btn-group-h">
																				<button className="btn btn-outline-danger btn-sm btn-icon" onClick={() => decrementarRechazo(it.id_detalle)} disabled={(cantidadesRechazadas[it.id_detalle] || 0) <= 0}>
																					<i className="bi bi-dash"></i>
																				</button>
																				<input type="number" className="form-control form-control-sm text-center" style={{ width: '46px', padding: '2px' }}
																					min={0} max={pendiente} value={cantidadesRechazadas[it.id_detalle] || 0}
																					onChange={e => cambiarCantidadRechazo(it.id_detalle, e.target.value, pendiente)} />
																				<button className="btn btn-outline-danger btn-sm btn-icon" onClick={() => incrementarRechazo(it.id_detalle, pendiente)} disabled={(cantidadesRechazadas[it.id_detalle] || 0) >= pendiente}>
																					<i className="bi bi-plus"></i>
																				</button>
																			</div>
																		</td>
																		<td>
																			{(cantidadesRechazadas[it.id_detalle] || 0) > 0 && (
																				<input
																					type="text"
																					className="form-control form-control-sm"
																					placeholder="Motivo del rechazo..."
																					value={motivosRechazo[it.id_detalle] || ''}
																					onChange={e => cambiarMotivoRechazo(it.id_detalle, e.target.value)}
																					style={{ fontSize: '0.75rem', padding: '2px 6px' }}
																				/>
																			)}
																		</td>
																	</tr>
																);
															})}
														</tbody>
														<tfoot>
															<tr>
																<td colSpan={6} className="text-end"><strong>Total recibiendo:</strong></td>
																<td className="text-center"><strong className="badge bg-primary">{totalRecibiendo}</strong></td>
																<td className="text-center">{totalRechazando > 0 && <strong className="badge bg-danger">{totalRechazando}</strong>}</td>
																<td></td>
															</tr>
														</tfoot>
													</table>
												</div>

												<div className="d-flex justify-content-end mt-2">
													<button className="btn btn-success btn-sm" onClick={registrarRecepcion} disabled={registrandoRecep || (totalRecibiendo === 0 && totalRechazando === 0)}>
														{registrandoRecep ? <><span className="spinner-border spinner-border-sm me-1"></span>Registrando...</> : "Registrar Recepción"}
													</button>
												</div>
											</>
										)}
									</div>
								)}

								{tab === 'anulacion' && esAnulada && (
									<div className="card border-danger">
										<div className="card-header bg-danger text-white">
											<strong>Información de Anulación</strong>
										</div>
										<div className="card-body">
											{anulacion ? (
												<dl className="row mb-0">
													<dt className="col-sm-3">Fecha de anulación:</dt>
													<dd className="col-sm-9">
														{anulacion.anulada_at 
															? new Date(anulacion.anulada_at).toLocaleString("es-CL")
															: '—'
														}
													</dd>
													
													<dt className="col-sm-3">Anulada por:</dt>
													<dd className="col-sm-9">
														{anulacion.anulada_por_nombre || anulacion.anulada_por || <span className="text-muted">No registrado</span>}
													</dd>
													
													<dt className="col-sm-3">Motivo:</dt>
													<dd className="col-sm-9">
														{anulacion.motivo || <span className="text-muted">Sin motivo especificado</span>}
													</dd>
												</dl>
											) : (
												<p className="text-muted mb-0">No hay información detallada de la anulación</p>
											)}
										</div>
									</div>
								)}
							</>
						)}
					</div>

					<div className="modal-footer">
						<div className="me-auto">
							{oc?.neto != null && <><b>Neto OC:</b> ${fmt(oc.neto)}</>}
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