import React, { useState, useEffect, useMemo, useRef } from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const RecepcionMateriales = () => {
	const [ocsDisponibles, setOcsDisponibles] = useState([]);
	const [ocSeleccionada, setOcSeleccionada] = useState(null);
	const [detalleItems, setDetalleItems] = useState([]);
	const [loading, setLoading] = useState(false);
	const [tipoDocumento, setTipoDocumento] = useState("");
	const [numDocumento, setNumDocumento] = useState("");
	const [fecha, setFecha] = useState(() => new Date().toISOString().slice(0, 10));
	const [obs, setObs] = useState("");
	const [recepcionadoPor, setRecepcionadoPor] = useState("");
	const [cantidadesRecibidas, setCantidadesRecibidas] = useState({});
	const [filtroTipo, setFiltroTipo] = useState("todos");
	
	// Estados para búsqueda de OC
	const [busquedaOC, setBusquedaOC] = useState("");
	const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
	const inputRef = useRef(null);
	const sugerenciasRef = useRef(null);

	const cargarOCsDisponibles = async () => {
		try {
			const { data } = await api.get("/oc/para-recepcion");
			setOcsDisponibles(data || []);
		} catch (err) { console.error("Error al cargar OCs:", err); }
	};

	useEffect(() => { cargarOCsDisponibles(); }, []);

	// Filtrar OCs por tipo y búsqueda
	const ocsFiltradas = useMemo(() => {
		let resultado = ocsDisponibles;
		
		// Filtrar por tipo
		if (filtroTipo !== "todos") {
			resultado = resultado.filter(oc => oc.tipo_oc === filtroTipo);
		}
		
		// Filtrar por búsqueda (número de OC o proveedor)
		if (busquedaOC.trim()) {
			const termino = busquedaOC.toLowerCase().trim();
			resultado = resultado.filter(oc => 
				oc.numero_oc?.toLowerCase().includes(termino) ||
				oc.proveedor?.toLowerCase().includes(termino)
			);
		}
		
		return resultado;
	}, [ocsDisponibles, filtroTipo, busquedaOC]);

	const handleSelectOC = async (idOc) => {
		if (!idOc) { 
			setOcSeleccionada(null); 
			setDetalleItems([]); 
			setCantidadesRecibidas({}); 
			return; 
		}
		const oc = ocsDisponibles.find(o => o.id_oc === Number(idOc));
		setOcSeleccionada(oc);
		setBusquedaOC(oc ? `${oc.numero_oc} - ${oc.proveedor}` : "");
		setMostrarSugerencias(false);
		
		try {
			const { data } = await api.get(`/oc/${idOc}/detalle-recepcion`);
			setDetalleItems(data || []);
			const inicial = {};
			data.forEach(item => { inicial[item.id_detalle] = 0; });
			setCantidadesRecibidas(inicial);
		} catch (err) {
			console.error("Error al cargar detalle:", err);
			await Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo cargar el detalle de la OC' });
		}
	};

	// Manejar cambios en el input de búsqueda
	const handleBusquedaChange = (e) => {
		const valor = e.target.value;
		setBusquedaOC(valor);
		setMostrarSugerencias(true);
		
		// Si se borra el campo, limpiar selección
		if (!valor.trim()) {
			setOcSeleccionada(null);
			setDetalleItems([]);
			setCantidadesRecibidas({});
		}
	};

	// Manejar click en sugerencia
	const handleClickSugerencia = (oc) => {
		handleSelectOC(oc.id_oc);
	};

	// Cerrar sugerencias al hacer click fuera
	useEffect(() => {
		const handleClickOutside = (event) => {
			if (
				inputRef.current && !inputRef.current.contains(event.target) &&
				sugerenciasRef.current && !sugerenciasRef.current.contains(event.target)
			) {
				setMostrarSugerencias(false);
			}
		};
		document.addEventListener('mousedown', handleClickOutside);
		return () => document.removeEventListener('mousedown', handleClickOutside);
	}, []);

	// Limpiar búsqueda al cambiar filtro de tipo
	const handleFiltroTipoChange = (e) => {
		setFiltroTipo(e.target.value);
		setBusquedaOC("");
		setOcSeleccionada(null);
		setDetalleItems([]);
		setCantidadesRecibidas({});
	};

	const incrementar = (idDetalle, max) => {
		setCantidadesRecibidas(prev => ({ ...prev, [idDetalle]: Math.min((prev[idDetalle] || 0) + 1, max) }));
	};

	const decrementar = (idDetalle) => {
		setCantidadesRecibidas(prev => ({ ...prev, [idDetalle]: Math.max((prev[idDetalle] || 0) - 1, 0) }));
	};

	const cambiarCantidad = (idDetalle, valor, max) => {
		const n = Number(valor);
		if (Number.isFinite(n) && n >= 0) {
			setCantidadesRecibidas(prev => ({ ...prev, [idDetalle]: Math.min(n, max) }));
		}
	};

	const registrarRecepcion = async () => {
		if (!ocSeleccionada) {
			await Swal.fire({ icon: 'warning', title: 'Sin OC seleccionada', text: 'Debes seleccionar una orden de compra' });
			return;
		}
		const itemsConCantidad = detalleItems
			.filter(item => (cantidadesRecibidas[item.id_detalle] || 0) > 0)
			.map(item => ({
				id_detalle: item.id_detalle, 
				fecha, 
				documento: numDocumento || null,
				tipo_documento: tipoDocumento || null, 
				obs: obs || null, 
				recepcionado_por: recepcionadoPor || null,
				cantidad: cantidadesRecibidas[item.id_detalle],
				items: (item.items && item.items.length > 0 && item.items[0].tipo)
					? item.items.map(i => ({ tipo: i.tipo, id_item: i.id_item, cantidad: cantidadesRecibidas[item.id_detalle] }))
					: []
			}));

		if (itemsConCantidad.length === 0) {
			await Swal.fire({ icon: 'warning', title: 'Sin items', text: 'Debes ingresar al menos una cantidad recibida' });
			return;
		}

		setLoading(true);
		try {
			await api.post(`/oc/${ocSeleccionada.id_oc}/recepciones`, { recepciones: itemsConCantidad });
			await Swal.fire({
				icon: 'success', title: 'Recepción registrada',
				text: ocSeleccionada.tipo_oc === 'servicio' ? 'El servicio ha sido recepcionado correctamente'
					: ocSeleccionada.tipo_oc === 'importacion' ? 'Los productos de importación han sido recepcionados'
						: 'Los materiales han sido recepcionados correctamente',
				timer: 2000, showConfirmButton: false
			});
			localStorage.setItem('smartek-recepciones-timestamp', Date.now().toString());
			setOcSeleccionada(null); 
			setDetalleItems([]); 
			setCantidadesRecibidas({});
			setBusquedaOC("");
			setTipoDocumento(""); 
			setNumDocumento(""); 
			setObs(""); 
			setRecepcionadoPor("");
			cargarOCsDisponibles();
		} catch (err) {
			await Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo registrar la recepción' });
		} finally { setLoading(false); }
	};

	const totalRecibiendo = Object.values(cantidadesRecibidas).reduce((sum, v) => sum + (Number(v) || 0), 0);

	const getTipoBadge = (tipo) => {
		switch (tipo) {
			case 'servicio': return <span className="badge bg-info">Servicio</span>;
			case 'importacion': return <span className="badge bg-warning text-dark">Importación</span>;
			default: return <span className="badge bg-primary">Material</span>;
		}
	};

	const colWidths = {
		ot: '55px', equipo: '70px', material: '22%', unidad: '50px',
		ordenado: '65px', recibido: '65px', pendiente: '65px', recibiendo: '100px'
	};

	return (
		<div className="container">
			<div className="card">
				<div className="card-header"><h5 className="card-title mb-0">Recepción de Materiales / Servicios</h5></div>
				<div className="card-body">
					<div className="row g-3 mb-4">
						<div className="col-md-2">
							<label className="form-label">Filtrar por tipo</label>
							<select 
								className="form-select form-select-sm" 
								value={filtroTipo}
								onChange={handleFiltroTipoChange}
							>
								<option value="todos">— Todos —</option>
								<option value="material">Material</option>
								<option value="servicio">Servicio</option>
								<option value="importacion">Importación</option>
							</select>
						</div>
						<div className="col-md-4">
							<label className="form-label">Buscar Orden de Compra *</label>
							<div className="position-relative">
								<input
									ref={inputRef}
									type="text"
									className="form-control form-control-sm"
									placeholder="Escriba N° OC o proveedor..."
									value={busquedaOC}
									onChange={handleBusquedaChange}
									onFocus={() => setMostrarSugerencias(true)}
									autoComplete="off"
								/>
								{/* Lista de sugerencias */}
								{mostrarSugerencias && ocsFiltradas.length > 0 && !ocSeleccionada && (
									<div 
										ref={sugerenciasRef}
										className="position-absolute w-100 bg-white border rounded shadow-sm mt-1"
										style={{ 
											maxHeight: '250px', 
											overflowY: 'auto', 
											zIndex: 1050 
										}}
									>
										{ocsFiltradas.slice(0, 15).map(oc => (
											<div
												key={oc.id_oc}
												className="px-3 py-2 border-bottom"
												style={{ cursor: 'pointer' }}
												onClick={() => handleClickSugerencia(oc)}
												onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f8f9fa'}
												onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'white'}
											>
												<div className="d-flex justify-content-between align-items-center">
													<div>
														<strong>{oc.numero_oc}</strong>
														<span className="text-muted ms-2">- {oc.proveedor}</span>
													</div>
													<div>
														{getTipoBadge(oc.tipo_oc)}
														<span className={`badge ms-1 ${
															oc.estado_recepcion === 'Recibido' ? 'bg-success' :
															oc.estado_recepcion === 'Parcial' ? 'bg-warning text-dark' :
															'bg-secondary'
														}`}>
															{oc.estado_recepcion}
														</span>
													</div>
												</div>
											</div>
										))}
										{ocsFiltradas.length > 15 && (
											<div className="px-3 py-2 text-muted text-center small bg-light">
												... y {ocsFiltradas.length - 15} más (escriba para filtrar)
											</div>
										)}
									</div>
								)}
								{/* Mensaje si no hay resultados */}
								{mostrarSugerencias && busquedaOC.trim() && ocsFiltradas.length === 0 && (
									<div 
										className="position-absolute w-100 bg-white border rounded shadow-sm mt-1 px-3 py-2 text-muted"
										style={{ zIndex: 1050 }}
									>
										No se encontraron OCs con ese criterio
									</div>
								)}
							</div>
							{ocSeleccionada && (
								<small className="text-success">
									<i className="bi bi-check-circle me-1"></i>
									OC seleccionada: {ocSeleccionada.numero_oc}
									<button 
										type="button" 
										className="btn btn-link btn-sm p-0 ms-2 text-danger"
										onClick={() => {
											setOcSeleccionada(null);
											setBusquedaOC("");
											setDetalleItems([]);
											setCantidadesRecibidas({});
										}}
									>
										(cambiar)
									</button>
								</small>
							)}
						</div>
						<div className="col-md-2">
							<label className="form-label">Tipo de documento</label>
							<select className="form-select form-select-sm" value={tipoDocumento} onChange={(e) => setTipoDocumento(e.target.value)}>
								<option value="">Sin documento</option>
								<option value="guia">Guía de despacho</option>
								<option value="factura">Factura</option>
							</select>
						</div>
						<div className="col-md-2">
							<label className="form-label">N° Documento</label>
							<input type="text" className="form-control form-control-sm" value={numDocumento} onChange={(e) => setNumDocumento(e.target.value)} disabled={!tipoDocumento} />
						</div>
						<div className="col-md-2">
							<label className="form-label">Fecha</label>
							<input type="date" className="form-control form-control-sm" value={fecha} onChange={(e) => setFecha(e.target.value)} />
						</div>
					</div>

					{ocSeleccionada && (
						<>
							<div className="mb-3"><strong>Tipo de OC:</strong> {getTipoBadge(ocSeleccionada.tipo_oc)}</div>
							<div className="table-compact-wrap">
								<table className="table table-bordered table-sm table-compact">
									<thead>
										<tr>
											<th style={{ width: colWidths.ot }}>OT</th>
											<th style={{ width: colWidths.equipo }}>Equipo</th>
											<th style={{ width: colWidths.material }}>
												{ocSeleccionada.tipo_oc === 'servicio' ? 'Servicio' : ocSeleccionada.tipo_oc === 'importacion' ? 'Producto' : 'Material'} / Desc.
											</th>
											<th style={{ width: colWidths.unidad }}>Unid.</th>
											<th style={{ width: colWidths.ordenado }} className="text-center">Pedidos</th>
											<th style={{ width: colWidths.recibido }} className="text-center">Recib.</th>
											<th style={{ width: colWidths.pendiente }} className="text-center">Pend.</th>
											<th style={{ width: colWidths.recibiendo }} className="text-center">Recibiendo</th>
										</tr>
									</thead>
									<tbody>
										{detalleItems.length === 0 ? (
											<tr><td colSpan={8} className="text-center">Sin ítems</td></tr>
										) : detalleItems.map(item => {
											const desc = `${item.categoria ? item.categoria + " " : ""}${item.mat_o_caract}`.trim();
											const pendiente = Math.round(Number(item.pendiente) || 0);
											const recibiendo = cantidadesRecibidas[item.id_detalle] || 0;
											return (
												<tr key={item.id_detalle}>
													<td>{item.ot}</td>
													<td>{item.equipo}</td>
													<td>{desc}</td>
													<td>{item.unidad}</td>
													<td className="text-center">{Math.round(item.ordenado)}</td>
													<td className="text-center">{Math.round(item.recibido)}</td>
													<td className="text-center">
														<span className={`badge ${pendiente > 0 ? 'bg-warning' : 'bg-success'}`}>{pendiente}</span>
													</td>
													<td>
														<div className="btn-group-h">
															<button className="btn btn-outline-secondary btn-sm btn-icon" onClick={() => decrementar(item.id_detalle)} disabled={recibiendo <= 0}>
																<i className="bi bi-dash"></i>
															</button>
															<input type="number" className="form-control form-control-sm text-center" style={{ width: '50px', padding: '2px' }}
																min="0" max={pendiente} value={recibiendo}
																onChange={(e) => cambiarCantidad(item.id_detalle, e.target.value, pendiente)} />
															<button className="btn btn-outline-secondary btn-sm btn-icon" onClick={() => incrementar(item.id_detalle, pendiente)} disabled={recibiendo >= pendiente}>
																<i className="bi bi-plus"></i>
															</button>
														</div>
													</td>
												</tr>
											);
										})}
									</tbody>
									<tfoot>
										<tr>
											<td colSpan={7} className="text-end"><strong>Total recibiendo:</strong></td>
											<td className="text-center"><strong className="badge bg-primary">{totalRecibiendo}</strong></td>
										</tr>
									</tfoot>
								</table>
							</div>

							<div className="row g-3 mt-2">
								<div className="col-md-6">
									<label className="form-label">Observaciones</label>
									<textarea className="form-control form-control-sm" rows="2" value={obs} onChange={(e) => setObs(e.target.value)} />
								</div>
								<div className="col-md-6">
									<label className="form-label">Recepcionado por</label>
									<input type="text" className="form-control form-control-sm" value={recepcionadoPor} onChange={(e) => setRecepcionadoPor(e.target.value)} />
								</div>
							</div>

							<div className="d-flex justify-content-center mt-3">
								<button className="btn btn-success btn-sm" onClick={registrarRecepcion} disabled={loading || totalRecibiendo === 0}>
									{loading ? "Registrando..." : "Registrar Recepción"}
								</button>
							</div>
						</>
					)}
				</div>
			</div>
		</div>
	);
};

export default RecepcionMateriales;