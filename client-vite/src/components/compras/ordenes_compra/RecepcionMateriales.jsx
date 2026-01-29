import React, { useState, useEffect} from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const RecepcionMateriales = () => {
	const [ocsDisponibles, setOcsDisponibles] = useState([]);
	const [ocSeleccionada, setOcSeleccionada] = useState(null);
	const [detalleItems, setDetalleItems] = useState([]);
	const [loading, setLoading] = useState(false);

	const [tipoDocumento, setTipoDocumento] = useState("");
	const [numDocumento, setNumDocumento] = useState("");
	const [fecha, setFecha] = useState(() => new Date().toISOString().slice(0,10));
	const [obs, setObs] = useState("");
	const [recepcionadoPor, setRecepcionadoPor] = useState("");

	const [cantidadesRecibidas, setCantidadesRecibidas] = useState({});

	// Filtro por tipo de OC
	const [filtroTipo, setFiltroTipo] = useState("todos");

	const cargarOCsDisponibles = async () => {
		try{
			const { data } = await api.get("/oc/para-recepcion");
			setOcsDisponibles(data || []);
		} catch (err) {
			console.error("Error al cargar OCs:", err);
		}
	};

	useEffect(() => {
		cargarOCsDisponibles();
	}, []);

	// Filtrar OCs según tipo seleccionado
	const ocsFiltradas = ocsDisponibles.filter(oc => {
		if (filtroTipo === "todos") return true;
		return oc.tipo_oc === filtroTipo;
	});

	const handleSelectOC = async (idOc) => {
		if (!idOc){
			setOcSeleccionada(null);
			setDetalleItems([]);
			setCantidadesRecibidas({});
			return;
		}

		const oc = ocsDisponibles.find(o => o.id_oc === Number(idOc));
		setOcSeleccionada(oc);

		try{
			const { data } = await api.get(`/oc/${idOc}/detalle-recepcion`);
			setDetalleItems(data || []);

			const inicial = {};
			data.forEach(item => {
				inicial[item.id_detalle] = 0;
			});
			setCantidadesRecibidas(inicial);
		} catch (err) {
			console.error("Error al cargar detalle:", err);
			await Swal.fire({
				icon: 'error',
				title: 'Error',
				text: 'No se pudo cargar el detalle de la OC'
			});
		}
	};

	const incrementar = (idDetalle, max) => {
		setCantidadesRecibidas(prev => ({
			...prev,
			[idDetalle]: Math.min((prev[idDetalle] || 0) + 1, max)
		}));
	};

	const decrementar = (idDetalle) => {
		setCantidadesRecibidas(prev => ({
			...prev,
			[idDetalle]: Math.max((prev[idDetalle] || 0) - 1, 0)
		}));
	};

	const cambiarCantidad = (idDetalle, valor, max) => {
		const n = Number(valor);
		if (Number.isFinite(n) && n >= 0){
			setCantidadesRecibidas(prev => ({
				...prev,
				[idDetalle]: Math.min(n, max)
			}));
		}
	};

	const registrarRecepcion = async () => {
		if (!ocSeleccionada) {
			await Swal.fire({
				icon: 'warning',
				title: 'Sin OC seleccionada',
				text: 'Debes seleccionar una orden de compra'
			});
			return;
		}

		const itemsConCantidad = detalleItems
			.filter(item => (cantidadesRecibidas[item.id_detalle] || 0) > 0)
			.map(item => ({
				id_detalle: item.id_detalle,
				fecha,
				documento: numDocumento || null,
				tipoDocumento: tipoDocumento || null,
				obs: obs || null,
				recepcionado_por: recepcionadoPor || null,
				cantidad: cantidadesRecibidas[item.id_detalle], // Para servicios/importaciones
				items: (item.items && item.items.length > 0 && item.items[0].tipo) 
					? item.items.map(i => ({
							tipo: i.tipo,
							id_item: i.id_item,
							cantidad: cantidadesRecibidas[item.id_detalle]
						}))
					: []
			}));
		
		if (itemsConCantidad.length === 0){
			await Swal.fire({
				icon: 'warning',
				title: 'Sin items',
				text: 'Debes ingresar al menos una cantidad recibida'
			});
			return;
		}

		setLoading(true);

		try{
			await api.post(`/oc/${ocSeleccionada.id_oc}/recepciones`, {
				recepciones: itemsConCantidad
			});

			await Swal.fire({
				icon: 'success',
				title: 'Recepción registrada',
				text: ocSeleccionada.tipo_oc === 'servicio' 
					? 'El servicio ha sido recepcionado correctamente'
					: ocSeleccionada.tipo_oc === 'importacion'
					? 'Los productos de importación han sido recepcionados'
					: 'Los materiales han sido recepcionados correctamente',
				timer: 2000,
				showConfirmButton: false
			});

			localStorage.setItem('smartek-recepciones-timestamp', Date.now().toString());

			setOcSeleccionada(null);
			setDetalleItems([]);
			setCantidadesRecibidas({});
			setTipoDocumento("");
			setNumDocumento("");
			setObs("");
			setRecepcionadoPor("");

			cargarOCsDisponibles();
		} catch (err) {
			console.error(err);
			await Swal.fire({
				icon: 'error',
				title: 'Error',
				text: 'No se pudo registrar la recepción'
			});
		} finally {
			setLoading(false);
		}
	};

	const totalRecibiendo = Object.values(cantidadesRecibidas).reduce((sum, v) => sum + (Number(v) || 0), 0);

	// Helper para obtener badge de tipo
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

	return (
		<div className="container">
			<div className="card">
				<div className="card-header">
					<h5 className="card-title">Recepción de Materiales / Servicios</h5>
				</div>
				<div className="card-body">
					<div className="row g-3 mb-4">
						{/* Filtro por tipo */}
						<div className="col-md-2">
							<label className="form-label">Filtrar por tipo</label>
							<select 
								className="form-select form-select-sm"
								value={filtroTipo}
								onChange={(e) => {
									setFiltroTipo(e.target.value);
									setOcSeleccionada(null);
									setDetalleItems([]);
									setCantidadesRecibidas({});
								}}
							>
								<option value="todos">— Todos —</option>
								<option value="material">Material</option>
								<option value="servicio">Servicio</option>
								<option value="importacion">Importación</option>
							</select>
						</div>

						<div className="col-md-4">
							<label className="form-label">Orden de Compra *</label>
							<select 
								className="form-select form-select-sm"
								value= {ocSeleccionada?.id_oc || ""}
								onChange={(e) => handleSelectOC(e.target.value)}
							>
								<option value="">— Seleccionar OC —</option>
								{ocsFiltradas.map(oc => (
									<option key={oc.id_oc} value={oc.id_oc}>
										{oc.numero_oc} - {oc.proveedor} ({oc.estado_recepcion}) 
										{oc.tipo_oc !== 'material' ? ` [${oc.tipo_oc}]` : ''}
									</option>
								))}
							</select>
						</div>

						<div className="col-md-2">
							<label className="form-label">Tipo de documento</label>
							<select 
								className="form-select form-select-sm"
								value={tipoDocumento}
								onChange={(e) => setTipoDocumento(e.target.value)}
							>
								<option value="">Sin documento</option>
								<option value="guia">Guía de despacho</option>
								<option value="factura">Factura</option>
							</select>
						</div>

						<div className="col-md-2">
							<label className="form-label">N° Documento</label>
							<input 
								type="text"
								className="form-control form-control-sm"
								value={numDocumento}
								onChange={(e) => setNumDocumento(e.target.value)}
								disabled={!tipoDocumento}
							/>
						</div>

						<div className="col-md-2">
							<label className="form-label">Fecha</label>
							<input 
								type="date"
								className="form-control form-control-sm"
								value={fecha}
								onChange={(e) => setFecha(e.target.value)}
							/>
						</div>
					</div>

					{ocSeleccionada && (
						<>
							{/* Mostrar tipo de OC */}
							<div className="mb-3">
								<strong>Tipo de OC:</strong> {getTipoBadge(ocSeleccionada.tipo_oc)}
							</div>

							<div className="table-responsive">
								<table className="table table-sm table-bordered">
									<thead>
										<tr>
											<th style={{ width: '10%'}}>OT</th>
											<th style={{ width: '12%'}}>Equipo</th>
											<th style={{ width: '25%'}}>
												{ocSeleccionada.tipo_oc === 'servicio' ? 'Servicio' : 
												 ocSeleccionada.tipo_oc === 'importacion' ? 'Producto' : 'Material'} / Descripción
											</th>
											<th style={{ width: '8%'}}>Unidad</th>
											<th style={{ width: '10%'}} className="text-center">Ordenado</th>
											<th style={{ width: '10%'}} className="text-center">Recibido</th>
											<th style={{ width: '10%'}} className="text-center">Pendiente</th>
											<th style={{ width: '15%'}} className="text-center">Recibiendo</th>
										</tr>
									</thead>
									<tbody>
										{detalleItems.length === 0 ? (
											<tr>
												<td colSpan={8} className="text-center">Sin ítems</td>
											</tr>
										) : (
											detalleItems.map(item => {
												const desc = `${item.categoria ? item.categoria + " " : ""}${item.mat_o_caract}`.trim();
												const pendiente = Number(item.pendiente) || 0;
												const recibiendo = cantidadesRecibidas[item.id_detalle] || 0;

												return(
													<tr key={item.id_detalle}>
														<td>{item.ot}</td>
														<td>{item.equipo}</td>
														<td>{desc}</td>
														<td>{item.unidad}</td>
														<td className="text-center">{item.ordenado}</td>
														<td className="text-center">{item.recibido}</td>
														<td className="text-center">
															<span className={`badge ${pendiente > 0 ? 'bg-warning' : 'bg-success'}`}>
																{pendiente}
															</span>
														</td>
														<td>
															<div className="d-flex align-items-center gap-1">
																<button
																	className="btn btn-outline-secondary btn-sm"
																	onClick={() => decrementar(item.id_detalle)}
																	disabled={recibiendo <= 0}
																>
																	-
																</button>
																<input 
																	type="number"
																	className="form-control form-control-sm text-center"
																	style={{ width: '70px'}}
																	min= "0"
																	max= {pendiente}
																	value= {recibiendo}
																	onChange={(e) => cambiarCantidad(item.id_detalle, e.target.value, pendiente)}
																/>
																<button
																	className="btn btn-outline-secondary btn-sm"
																	onClick={() => incrementar(item.id_detalle, pendiente)}
																	disabled = {recibiendo >= pendiente}
																>
																	+
																</button>
															</div>
															<small className="text-muted">máx: {pendiente}</small>
														</td>													
													</tr>
												);
											})
										)}
									</tbody>
									<tfoot>
										<tr>
											<td colSpan={7} className="text-end">
												<strong>Total recibiendo:</strong>
											</td>
											<td className="text-center">
												<strong className="badge bg-primary">{totalRecibiendo}</strong>
											</td>
										</tr>
									</tfoot>
								</table>
							</div>

							<div className="row g-3 mt-2">
								<div className="col-md-6">
									<label className="form-label">Observaciones</label>
									<textarea 
										className="form-control form-control-sm" 
										rows="3"
										value={obs}
										onChange={(e) => setObs(e.target.value)}
									/>
								</div>
								<div className="col-md-6">
									<label className="form-label">Recepcionado por</label>
									<input 
										type="text" 
										className="form-control form-control-sm"
										value={recepcionadoPor}
										onChange={(e) => setRecepcionadoPor(e.target.value)}
									/>
								</div>
							</div>

							<div className="d-flex justify-content-center mt-3">
								<button
									className="btn btn-success"
									onClick={registrarRecepcion}
									disabled={loading || totalRecibiendo === 0}
								>
									{loading ? "Registrando..." : "Registrar Recepción"}
								</button>
							</div>
						</>
					)}
				</div>
			</div>
		</div>
	)
};

export default RecepcionMateriales;