import React, {useState, useEffect} from "react";
import { api } from '../../../context/api';
import Swal from 'sweetalert2';

const OrdenesCompraServicios = ({ proveedores, onNuevoProveedor }) => {
	const [ots, setOts] = useState([]);
	const [equipos, setEquipos] = useState([]);
	const [proveedorSeleccionado, setProveedorSeleccionado] = useState('');
	const [dirKey, setDirKey] = useState("taller_1");
	const [numCotizacion, setNumCotizacion] = useState('');
	const [fechaCompra, setFechaCompra] = useState(new Date().toISOString().split('T')[0]);
	const [generatingOC, setGeneratingOC] = useState(false);
	
	// NUEVO: Tipo de OC (servicio o importacion)
	const [tipoOC, setTipoOC] = useState('servicio');
	
	const [items, setItems]	= useState([{
		ot_id: '',
		ot_nombre: '',
		equipo_id: '',
		equipo_nombre: '',
		descripcion: '',
		cantidad: 1,
		unidad: 'Servicio',
		precio_unit: '',
		precio_total: ''
	}]);

	useEffect(() => {
		cargarOTs();
	}, []);
  
	const cargarOTs = async () => {
		try {
			const { data } = await api.get('/ot/activas');
			setOts(data || []);
		} catch (err) {
			console.error('Error al cargar OTs:', err);
		}
	};

	const cargarEquipos = async (otId, itemIndex) => {
		try {
			const { data } = await api.get(`/equipo/ot/${otId}`);
			setEquipos(data);

			const ot = ots.find(o => o.id_ot === Number(otId));
			if (ot) {
				actualizarItem(itemIndex, 'ot_id', otId);
				actualizarItem(itemIndex, 'ot_nombre', `OT ${ot.ot}`);
			}
		} catch (err) {
			console.error('Error al cargar equipos:', err);
		}
	};

	const agregarItem = () => {
		setItems([...items, {
			ot_id: '',
			ot_nombre: '',
			equipo_id: '',
			equipo_nombre: '',
			descripcion: '',
			cantidad: 1,
			unidad: tipoOC === 'importacion' ? 'Unidad' : 'Servicio',
			precio_unit: '',
			precio_total: ''
		}]);
	};

	const eliminarItem = (index) => {
		if (items.length === 1) return;
		setItems(items.filter((_, i) => i !== index));
	};

	const actualizarItem = (index, campo, valor) => {
		const nuevosItems = [...items];
		nuevosItems[index][campo] = valor;

		if (campo === 'equipo_id') {
			const equipo = equipos.find(e => e.id_equipo === Number(valor));
			if (equipo) {
				nuevosItems[index].equipo_nombre = `${equipo.nro_equipo} - ${equipo.nombre_equipo}`;
			}
		}

		if (campo === 'cantidad' || campo === 'precio_unit') {
			const cant = Number(nuevosItems[index].cantidad) || 0;
			const precio = Number(nuevosItems[index].precio_unit) || 0;
			nuevosItems[index].precio_total = cant * precio;
		}

		setItems(nuevosItems);
	};

	useEffect(() => {
		setItems(prev => prev.map(item => ({
			...item,
			unidad: tipoOC === 'importacion' ? 'Unidad' : 'Servicio'
		})));
	}, [tipoOC]);

	const crearOC = async () => {
		if (generatingOC) return;

		if (!proveedorSeleccionado) {
			Swal.fire({
				icon: 'warning',
				title: 'Falta información',
				text: 'Debe seleccionar un proveedor',
			});
			return;
		}

		const itemsValidos = items.filter(i =>
			i.descripcion.trim() &&
			Number(i.cantidad) > 0 &&
			Number(i.precio_total) > 0
		);

		if (itemsValidos.length === 0){
			Swal.fire({
				icon: 'warning',
				title: tipoOC === 'importacion' ? 'Sin productos' : 'Sin servicios',
				text: tipoOC === 'importacion' 
					? 'Debe agregar al menos un producto válido'
					: 'Debe agregar al menos un servicio válido',
			});
			return;
		}

		setGeneratingOC(true);

		try {
			const payload = {
				id_proveedor: Number(proveedorSeleccionado),
				dir_key: dirKey,
				num_cotizacion: numCotizacion,
				fecha_compra: fechaCompra,
				tipo_oc: tipoOC, 
				items: itemsValidos
			};

			const { data } = await api.post('/oc/crear-servicio', payload);

			const resp = await api.get(`/oc/${data?.id_oc}/pdf`,{
				responseType: "blob",
				params: { dir: dirKey },
			});

			const blob = new Blob([resp.data], { type: 'application/pdf' });
			const url = window.URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.href = url;

			const prov = proveedores.find(p => p.id_proveedor === Number(proveedorSeleccionado));
			const provNombre = prov?.nombre || "PROVEEDOR";

			a.download = `${data.numero_oc} ${provNombre.toUpperCase()}.pdf`;
			document.body.appendChild(a);
			a.click();
			a.remove();
			window.URL.revokeObjectURL(url);

			const num = data?.numero_oc ?? "(sin número)";
			const neto = data?.neto ?? 0;
			const iva = data?.iva_monto ?? 0;
			const tot = data?.total ?? 0;

			Swal.fire({
				icon: 'success',
				title: '¡OC Creada!',
				html:`
					<div style="font-size: 1.05rem">N° <b>${num}</b></div>
					<div class="mt-1">
						<span class="badge ${tipoOC === 'importacion' ? 'bg-warning text-dark' : 'bg-info'}">${tipoOC === 'importacion' ? 'Importación' : 'Servicio'}</span>
					</div>
					<div class="mt-2" style="text-align: left">
						<div><b>Neto:</b> ${neto.toLocaleString("es-CL")}</div>
						<div><b>IVA (19%):</b> ${iva.toLocaleString("es-CL")}</div>
						<hr style="margin: 6px 0"/>
						<div><b>Total</b> ${tot.toLocaleString("es-CL")}</div>
					</div>
				`,
				timer: 4000,
				timerProgressBar: true,
				showConfirmButton: false
			});

			setItems([{
				ot_id: '',
				ot_nombre: '',
				equipo_id: '',
				equipo_nombre: '',
				descripcion: '',
				cantidad: 1,
				unidad: tipoOC === 'importacion' ? 'Unidad' : 'Servicio',
				precio_unit: '',
				precio_total: ''
			}]);
			setProveedorSeleccionado('');
			setNumCotizacion('');

		} catch (err) {
			console.error(err);
			let msg = "Error desconocido";
			try {
				if (err?.response?.data instanceof Blob){
					msg = await err.response.data.text();
				} else if (typeof err?.response?.data === "string"){
					msg = err.response.data;
				}
			} catch{}
			Swal.fire({
				icon: 'error',
				title: 'No se pudo crear la OC',
				text: msg,
			});
		}
		finally{
			setGeneratingOC(false);
		}
	};

	const subtotal = items.reduce((sum, item) => sum + (Number(item.precio_total) || 0), 0);
	const iva = Math.round(subtotal * 0.19);
	const total = subtotal + iva;


	return (
		<>
			<div className="row g-3 mb-3">
				<div className="col-12">
					<div className="btn-group" role="group">
						<input 
							type="radio" 
							className="btn-check" 
							name="tipoOC" 
							id="tipoServicio" 
							checked={tipoOC === 'servicio'}
							onChange={() => setTipoOC('servicio')}
						/>
						<label className="btn btn-outline-info" htmlFor="tipoServicio">
							Servicio
						</label>
						
						<input 
							type="radio" 
							className="btn-check" 
							name="tipoOC" 
							id="tipoImportacion" 
							checked={tipoOC === 'importacion'}
							onChange={() => setTipoOC('importacion')}
						/>
						<label className="btn btn-outline-warning" htmlFor="tipoImportacion">
							Importación
						</label>
					</div>
				</div>
			</div>

			<div className="row g-3 mb-4">
				<div className="col-md-3">
					<label className="form-label">Proveedor *</label>
					<div className="input-group input-group-sm">
						<select
							className="form-select form-select-sm"
							value={proveedorSeleccionado}
							onChange={(e) => setProveedorSeleccionado(e.target.value)}
						>
							<option value="">Seleccionar...</option>
							{proveedores.map(p => (
								<option key={p.id_proveedor} value={p.id_proveedor}>
									{p.nombre}
								</option>
							))}
						</select>
						<button
							type="button"
							className="btn btn-outline-primary"
							onClick={onNuevoProveedor}
						>
							+ Nuevo
						</button>
					</div>
				</div>

				<div className="col-md-3">
					<label className="form-label">Dirección de despacho</label>
					<select
						className="form-select form-select-sm"
						value={dirKey}
						onChange={(e) => setDirKey(e.target.value)}
					>
						<option value="taller_1">Parque industrial</option>
						<option value="taller_2">Villa italia</option>
					</select>
				</div>

				<div className="col-md-3">
					<label className="form-label">Fecha</label>
					<input
						type="date"
						className="form-control form-control-sm"
						value={fechaCompra}
						onChange={(e) => setFechaCompra(e.target.value)}
					/>
				</div>
				
				<div className="col-md-3">
					<label className="form-label">N° Cotización</label>
					<input
						type="text"
						className="form-control form-control-sm"
						value={numCotizacion}
						onChange={(e) => setNumCotizacion(e.target.value)}
					/>
				</div>
			</div>

			<div className="table-responsive">
				<table className="table table-sm table-bordered">
					<thead>
						<tr>
							<th style={{ width: '12%' }}>OT</th>
							<th style={{ width: '15%' }}>Equipo</th>
							<th style={{ width: '28%' }}>
								{tipoOC === 'importacion' ? 'Descripción del Producto *' : 'Descripción del Servicio *'}
							</th>
							<th style={{ width: '8%' }}>Cantidad</th>
							<th style={{ width: '12%' }}>Unidad</th>
							<th style={{ width: '10%' }}>P. Unit.</th>
							<th style={{ width: '10%' }}>P. Total</th>
							<th style={{ width: '5%' }}></th>
						</tr>
					</thead>
					<tbody>
						{items.map((item, idx) => (
							<tr key={idx}>
								<td>
									<select
										className="form-select form-select-sm"
										value={item.ot_id}
										onChange={(e) => {
											const otId = e.target.value;
											if (otId) cargarEquipos(otId, idx);
										}}
									>
										<option value="">OT...</option>
										{ots.map(ot => (
											<option key={ot.id_ot} value={ot.id_ot}>
												OT {ot.ot}
											</option>
										))}
									</select>
								</td>
								<td>
									<select
										className="form-select form-select-sm"
										value={item.equipo_id}
										onChange={(e) => actualizarItem(idx, 'equipo_id', e.target.value)}
										disabled={!item.ot_id}
									>
										<option value="">Equipo...</option>
										{equipos.map(eq => (
											<option key={eq.id_equipo} value={eq.id_equipo}>
												{eq.nro_equipo} - {eq.nombre_equipo}
											</option>
										))}
									</select>
								</td>
								<td>
									<input
										type="text"
										className="form-control form-control-sm"
										value={item.descripcion}
										onChange={(e) => actualizarItem(idx, 'descripcion', e.target.value)}
									/>
								</td>
								<td>
									<input
										type="number"
										className="form-control form-control-sm text-end"
										min="1"
										value={item.cantidad}
										onChange={(e) => actualizarItem(idx, 'cantidad', e.target.value)}
									/>
								</td>
								<td>
									<input
										type="text"
										className="form-control form-control-sm"
										value={item.unidad}
										onChange={(e) => actualizarItem(idx, 'unidad', e.target.value)}
									/>
								</td>
								<td>
									<input
										type="number"
										className="form-control form-control-sm text-end"
										value={item.precio_unit}
										onChange={(e) => actualizarItem(idx, 'precio_unit', e.target.value)}
									/>
								</td>
								<td>
									<input
										type="number"
										className="form-control form-control-sm text-end"
										value={item.precio_total}
										readOnly
									/>
								</td>
								<td>
									<button
										className="btn btn-sm btn-danger"
										onClick={() => eliminarItem(idx)}
										disabled={items.length === 1}
									>
										×
									</button>
								</td>
							</tr>
						))}
					</tbody>
					<tfoot>
						<tr>
							<td colSpan="6" className="text-end"><strong>Subtotal:</strong></td>
							<td className="text-end"><strong>{subtotal.toLocaleString('es-CL')}</strong></td>
							<td></td>
						</tr>
						<tr>
							<td colSpan="6" className="text-end"><strong>IVA (19%):</strong></td>
							<td className="text-end"><strong>{iva.toLocaleString('es-CL')}</strong></td>
							<td></td>
						</tr>
						<tr>
							<td colSpan="6" className="text-end"><strong>Total:</strong></td>
							<td className="text-end"><strong>{total.toLocaleString('es-CL')}</strong></td>
							<td></td>
						</tr>
					</tfoot>
				</table>
			</div>

			<div className="d-flex justify-content-between mt-3">
				<button
					className="btn btn-outline-primary"
					onClick={agregarItem}
				>
					+ Agregar {tipoOC === 'importacion' ? 'Producto' : 'Servicio'}
				</button>

				<button
					className={`btn ${tipoOC === 'importacion' ? 'btn-warning' : 'btn-success'}`}
					onClick={crearOC}
					disabled={!proveedorSeleccionado || generatingOC}
				>
					{generatingOC ? "Generando Orden..." : `Generar OC de ${tipoOC === 'importacion' ? 'Importación' : 'Servicio'}`}
				</button>
			</div>
		</>
	);
};

export default OrdenesCompraServicios;