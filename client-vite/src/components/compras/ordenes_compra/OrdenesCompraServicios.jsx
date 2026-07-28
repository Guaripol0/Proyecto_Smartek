import React, { useState, useEffect, useMemo } from "react";
import { api } from '../../../context/api';
import Swal from 'sweetalert2';


const ProveedorSearch = ({ proveedores, value, onChange, placeholder = "— Seleccionar proveedor —", hasWarning = false }) => {
	const [text, setText] = React.useState("");
	const [open, setOpen] = React.useState(false);
	const [typing, setTyping] = React.useState(false);
	const selected = proveedores.find(p => String(p.id_proveedor) === String(value));
	React.useEffect(() => {
		setText(selected ? selected.nombre : "");
		setTyping(false);
	}, [value, proveedores.length]);
	const filtered = (typing && text.trim())
		? proveedores.filter(p => p.nombre.toLowerCase().includes(text.toLowerCase()))
		: proveedores;
	return (
		<div style={{ position: "relative", flex: 1 }}>
			<input
				className={`form-control form-control-sm${hasWarning && !value ? " border-warning" : ""}`}
				placeholder={placeholder}
				value={text}
				onChange={e => { setText(e.target.value); setTyping(true); setOpen(true); if (!e.target.value) onChange(null); }}
				onFocus={() => { setTyping(false); setOpen(true); }}
				onBlur={() => setTimeout(() => setOpen(false), 150)}
			/>
			{open && (
				<ul className="list-group" style={{ position:"absolute", zIndex:1055, width:"100%", maxHeight:"220px", overflowY:"auto", top:"100%", left:0, boxShadow:"0 2px 8px rgba(0,0,0,0.15)" }}>
					<li className="list-group-item list-group-item-action py-1 px-2" style={{ fontSize:"0.8rem", cursor:"pointer" }}
						onMouseDown={() => { onChange(null); setText(""); setTyping(false); setOpen(false); }}>{placeholder}</li>
					{filtered.map(p => (
						<li key={p.id_proveedor} 
							className="list-group-item list-group-item-action py-1 px-2"
							style={{ fontSize:"0.8rem", cursor:"pointer", fontWeight: String(p.id_proveedor)===String(value)?"bold":"normal" }}
							onMouseDown={() => { onChange(p); setText(p.nombre); setTyping(false); setOpen(false); }}>
							{p.nombre}
						</li>
					))}
					{filtered.length === 0 && <li className="list-group-item py-1 px-2 text-muted" style={{ fontSize:"0.8rem" }}>Sin resultados</li>}
				</ul>
			)}
		</div>
	);
};

const OrdenesCompraServicios = ({ proveedores, onNuevoProveedor, combinaciones: combinacionesProp, setCombinaciones: setCombinacionesProp, equiposPorOt: equiposPorOtProp, setEquiposPorOt: setEquiposPorOtProp }) => {
	const [ots, setOts] = useState([]);
	const [equiposPorOtLocal, setEquiposPorOtLocal] = useState({});
	const equiposPorOt = equiposPorOtProp ?? equiposPorOtLocal;
	const setEquiposPorOt = setEquiposPorOtProp ?? setEquiposPorOtLocal;
	const [proveedorSeleccionado, setProveedorSeleccionado] = useState('');
	const [formaPago, setFormaPago] = useState('');
	const [dirKey, setDirKey] = useState("taller_1");
	const [numCotizacion, setNumCotizacion] = useState('');
	const [fechaCompra, setFechaCompra] = useState(new Date().toISOString().split('T')[0]);
	const [fechaEntrega, setFechaEntrega] = useState("");
	const [generatingOC, setGeneratingOC] = useState(false);
	const [tipoOC, setTipoOC] = useState('servicio');
	
	const [items, setItems] = useState([{
		ot_id: '', ot_nombre: '', equipo_id: '', equipo_nombre: '',
		descripcion: '', cantidad: 1, unidad: 'Servicio', precio_unit: '', precio_total: ''
	}]);

	useEffect(() => { cargarOTs(); }, []);
	
	const [itemsInicializados, setItemsInicializados] = useState(false);

	useEffect(() => {
		if (!combinacionesProp?.length) return;
		if (itemsInicializados) return; 
		const nuevosItems = combinacionesProp.map(combo => ({
			ot_id: combo?.ot?.value ? String(combo.ot.value) : '',
			ot_nombre: combo?.ot?.label || '',
			equipo_id: combo?.equipo?.value ? String(combo.equipo.value) : '',
			equipo_nombre: combo?.equipo?.label || '',
			descripcion: '',
			cantidad: 1,
			unidad: tipoOC === 'importacion' ? 'Unidad' : 'Servicio',
			precio_unit: '',
			precio_total: ''
		}));

		nuevosItems.forEach(item => {
			if (item.ot_id && !equiposPorOt[item.ot_id]) {
				api.get(`/equipo/ot/${item.ot_id}`)
					.then(({ data }) => {
						setEquiposPorOt(prev => ({
							...prev,
							[item.ot_id]: data || []
						}));
					})
					.catch(() => {});
			}
		});
	
		setItems(nuevosItems);
		setItemsInicializados(true); 
	}, [combinacionesProp, itemsInicializados, tipoOC]);
	
	const cargarOTs = async () => {
		try {
			const { data } = await api.get('/ot/activas');
			setOts(data || []);
		} catch (err) { console.error('Error al cargar OTs:', err); }
	};

	const cargarEquipos = async (otId, itemIndex) => {
		try {
			if (!equiposPorOt[otId]) {
				const { data } = await api.get(`/equipo/ot/${otId}`);
				setEquiposPorOt(prev => ({ ...prev, [otId]: data || [] }));
			}
			
			const ot = ots.find(o => o.id_ot === Number(otId));
			if (ot) {
				const nuevosItems = [...items];
				nuevosItems[itemIndex].ot_id = otId;
				nuevosItems[itemIndex].ot_nombre = `OT ${ot.ot}`;
				nuevosItems[itemIndex].equipo_id = '';
				nuevosItems[itemIndex].equipo_nombre = '';
				setItems(nuevosItems);

				if (setCombinacionesProp) {
					setCombinacionesProp(prev => {
						const nuevas = [...prev];
						if (!nuevas[itemIndex]) nuevas[itemIndex] = { ot: null, equipo: null };
						nuevas[itemIndex] = {
							...nuevas[itemIndex],
							ot: { value: Number(otId), label: `OT ${ot.ot}`, raw: ot },
							equipo: null
						};
						return nuevas;
					});
				}
			}
		} catch (err) { console.error('Error al cargar equipos:', err); }
	};

	const getEquiposForItem = (otId) => equiposPorOt[otId] || [];

	const agregarItem = () => {
		const lastItem = items[items.length - 1];
		const nuevoItem = {
			ot_id: lastItem?.ot_id || '',
			ot_nombre: lastItem?.ot_nombre || '',
			equipo_id: lastItem?.equipo_id || '',
			equipo_nombre: lastItem?.equipo_nombre || '',
			descripcion: '',
			cantidad: 1,
			unidad: tipoOC === 'importacion' ? 'Unidad' : 'Servicio',
			precio_unit: '',
			precio_total: ''
		};
		setItems(prev => [...prev, nuevoItem]);
	};
	const eliminarItem = (index) => {
		if (items.length === 1) return;
		setItems(items.filter((_, i) => i !== index));
	};

	const actualizarItem = (index, campo, valor) => {
		const nuevosItems = [...items];
		nuevosItems[index][campo] = valor;
		
		if (campo === 'equipo_id') {
			const equipos = getEquiposForItem(nuevosItems[index].ot_id);
			const equipo = equipos.find(e => e.id_equipo === Number(valor));
			nuevosItems[index].equipo_nombre = equipo 
				? `${equipo.nro_equipo} - ${equipo.nombre_equipo}` 
				: '';

			if (setCombinacionesProp && equipo) {
				setCombinacionesProp(prev => {
					const nuevas = [...prev];
					if (!nuevas[index]) nuevas[index] = { ot: nuevas[0]?.ot ?? null, equipo: null };
					nuevas[index] = {
						...nuevas[index],
						equipo: { value: equipo.id_equipo, label: `${equipo.nro_equipo} - ${equipo.nombre_equipo}`, raw: equipo }
					};
					return nuevas;
				});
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
			...item, unidad: tipoOC === 'importacion' ? 'Unidad' : 'Servicio'
		})));
	}, [tipoOC]);


	const validacionItems = useMemo(() => {
		const errores = [];
		const tipoLabel = tipoOC === 'importacion' ? 'producto' : 'servicio';
		
		items.forEach((item, idx) => {
			const itemNum = idx + 1;
			
			if (!item.ot_id) {
				errores.push({ item: itemNum, campo: 'OT', mensaje: `Ítem ${itemNum}: Falta seleccionar OT` });
			}
			
			if (!item.equipo_id) {
				errores.push({ item: itemNum, campo: 'Equipo', mensaje: `Ítem ${itemNum}: Falta seleccionar Equipo` });
			}
			
			if (!item.descripcion || !item.descripcion.trim()) {
				errores.push({ item: itemNum, campo: 'Descripción', mensaje: `Ítem ${itemNum}: Falta descripción del ${tipoLabel}` });
			}
			
			const cant = Number(item.cantidad);
			if (!cant || cant <= 0) {
				errores.push({ item: itemNum, campo: 'Cantidad', mensaje: `Ítem ${itemNum}: Cantidad debe ser mayor a 0` });
			}
			
			const precio = Number(item.precio_unit);
			if (!precio || precio <= 0) {
				errores.push({ item: itemNum, campo: 'Precio', mensaje: `Ítem ${itemNum}: Falta precio unitario` });
			}
		});
		
		return errores;
	}, [items, tipoOC]);

	const puedeGenerarOC = useMemo(() => {
		return proveedorSeleccionado && validacionItems.length === 0;
	}, [proveedorSeleccionado, validacionItems]);

	const crearOC = async () => {
		if (generatingOC) return;
		
		if (!proveedorSeleccionado) {
			Swal.fire({ 
				icon: 'warning', 
				title: 'Falta información', 
				text: 'Debe seleccionar un proveedor' 
			});
			return;
		}
		
		if (validacionItems.length > 0) {
			const tipoLabel = tipoOC === 'importacion' ? 'Importación' : 'Servicio';
			const mensajesUnicos = [...new Set(validacionItems.map(e => e.mensaje))];
			
			await Swal.fire({
				icon: 'error',
				title: `OC de ${tipoLabel} inválida`,
				html: `
					<div style="text-align: left; max-height: 300px; overflow-y: auto;">
						<p><strong>Corrige los siguientes errores:</strong></p>
						<ul style="margin: 0; padding-left: 20px;">
							${mensajesUnicos.slice(0, 10).map(m => `<li>${m}</li>`).join('')}
							${mensajesUnicos.length > 10 ? `<li>... y ${mensajesUnicos.length - 10} errores más</li>` : ''}
						</ul>
					</div>
				`,
			});
			return;
		}

		const itemsValidos = items.filter(i => 
			i.ot_id && i.equipo_id && i.descripcion?.trim() && 
			Number(i.cantidad) > 0 && Number(i.precio_unit) > 0
		);

		if (itemsValidos.length === 0) {
			const tipoLabel = tipoOC === 'importacion' ? 'productos' : 'servicios';
			Swal.fire({
				icon: 'warning',
				title: `Sin ${tipoLabel} válidos`,
				text: `Debe completar todos los campos obligatorios: OT, Equipo, Descripción, Cantidad y Precio.`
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
				fecha_entrega: fechaEntrega || null,
				forma_pago: formaPago,
				tipo_oc: tipoOC, 
				items: itemsValidos
			};
			const { data } = await api.post('/oc/crear-servicio', payload);
			const resp = await api.get(`/oc/${data?.id_oc}/pdf`, { responseType: "blob", params: { dir: dirKey } });

			const blob = new Blob([resp.data], { type: 'application/pdf' });
			const url = window.URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.href = url;
			const prov = proveedores.find(p => p.id_proveedor === Number(proveedorSeleccionado));
			a.download = `${data.numero_oc} ${(prov?.nombre || "PROVEEDOR").toUpperCase()}.pdf`;
			document.body.appendChild(a);
			a.click();
			a.remove();
			window.URL.revokeObjectURL(url);

			Swal.fire({
				icon: 'success', 
				title: '¡OC Creada!',
				html: `<div style="font-size: 1.05rem">N° <b>${data?.numero_oc ?? "(sin número)"}</b></div>
					<div class="mt-1"><span class="badge ${tipoOC === 'importacion' ? 'bg-warning text-dark' : 'bg-info'}">${tipoOC === 'importacion' ? 'Importación' : 'Servicio'}</span></div>
					<div class="mt-2" style="text-align: left">
						<div><b>Neto:$ </b> ${(data?.neto ?? 0).toLocaleString("es-CL")}</div>
						<div><b>IVA (19%):$ </b> ${(data?.iva_monto ?? 0).toLocaleString("es-CL")}</div>
						<hr style="margin: 6px 0"/><div><b>Total:$</b> ${(data?.total ?? 0).toLocaleString("es-CL")}</div>
					</div>`,
				timer: 4000, 
				timerProgressBar: true, 
				showConfirmButton: false
			});

			setItems([{
				ot_id: '', ot_nombre: '', equipo_id: '', equipo_nombre: '', descripcion: '',
				cantidad: 1, unidad: tipoOC === 'importacion' ? 'Unidad' : 'Servicio', precio_unit: '', precio_total: ''
			}]);
			setProveedorSeleccionado('');
			setFormaPago('');
			setNumCotizacion('');
		} catch (err) {
			let msg = "Error desconocido";
			try {
				if (err?.response?.data instanceof Blob) msg = await err.response.data.text();
				else if (typeof err?.response?.data === "string") msg = err.response.data;
			} catch {}
			Swal.fire({ icon: 'error', title: 'No se pudo crear la OC', text: msg });
		} finally { 
			setGeneratingOC(false); 
		}
	};

	const subtotal = items.reduce((sum, item) => sum + (Number(item.precio_total) || 0), 0);
	const iva = Math.round(subtotal * 0.19);
	const total = subtotal + iva;

	const colWidths = {
		ot: '10%', equipo: '13%', descripcion: '25%',
		cantidad: '70px', unidad: '10%', pUnit: '90px', pTotal: '90px', acc: '45px'
	};

	const itemTieneError = (index, campo) => {
		return validacionItems.some(e => e.item === index + 1 && e.campo === campo);
	};

	return (
		<>
			<div className="row g-3 mb-3">
				<div className="col-12">
					<div className="btn-group" role="group">
						<input type="radio" className="btn-check" name="tipoOC" id="tipoServicio" checked={tipoOC === 'servicio'} onChange={() => setTipoOC('servicio')} />
						<label className="btn btn-outline-info btn-sm" htmlFor="tipoServicio">Servicio</label>
						<input type="radio" className="btn-check" name="tipoOC" id="tipoImportacion" checked={tipoOC === 'importacion'} onChange={() => setTipoOC('importacion')} />
						<label className="btn btn-outline-warning btn-sm" htmlFor="tipoImportacion">Importación</label>
					</div>
				</div>
			</div>

			<div className="row g-2 align-items-end mb-3">
				<div className="col" style={{ maxWidth: "400px" }}>
					<label className="form-label small">Proveedor *</label>
					<div className="input-group input-group-sm">
						<ProveedorSearch
							proveedores={proveedores}
							value={proveedorSeleccionado}
							onChange={(sel) => {
								setProveedorSeleccionado(sel ? String(sel.id_proveedor) : '');
								setFormaPago(sel?.forma_pago || '');
							}}
							placeholder="Seleccionar..."
							hasWarning={true}
						/>
						<button type="button" className="btn btn-outline-primary" onClick={onNuevoProveedor}>+ Nuevo</button>
					</div>
				</div>
				<div className="col" style={{ maxWidth: "200px" }}>
					<label className="form-label small">Forma de Pago</label>
					<input 
						type="text"
						className="form-control form-control-sm"
						value={formaPago}
						onChange={(e) => setFormaPago(e.target.value)}
					/>
				</div>
				<div className="col" style={{ maxWidth: "200px" }}>
					<label className="form-label small">Dirección de despacho</label>
					<select 
						className="form-select form-select-sm" 
						value={dirKey} 
						onChange={(e) => setDirKey(e.target.value)}
					>
						<option value="taller_1">Parque industrial</option>
						<option value="taller_2">Villa italia</option>
					</select>
				</div>
				<div className="col" style={{ maxWidth: "200px" }}>
					<label className="form-label small">N° Cotización</label>
					<input 
							type="text" 
							className="form-control form-control-sm" 
							value={numCotizacion} 
							onChange={(e) => setNumCotizacion(e.target.value)} 
					/>
				</div>
				<div className="col" style={{ maxWidth: "150px" }}>
					<label className="form-label small">Fecha de compra</label>
					<input 
							type="date" 
							className="form-control form-control-sm" 
							value={fechaCompra} 
							onChange={(e) => setFechaCompra(e.target.value)} 
					/>
				</div>
				<div className="col" style={{ maxWidth: "150px" }}>
					<label className="form-label small">Fecha est. entrega</label>
					<input 
							type="date" 
							className="form-control form-control-sm" 
							value={fechaEntrega}
							min={fechaCompra}
							onChange={(e) => setFechaEntrega(e.target.value)} 
					/>
				</div>
			</div>

			<div className="table-compact-wrap">
				<table className="table table-bordered table-sm table-compact">
					<thead>
						<tr>
							<th style={{ width: colWidths.ot }}>OT *</th>
							<th style={{ width: colWidths.equipo }}>Equipo *</th>
							<th style={{ width: colWidths.descripcion }}>{tipoOC === 'importacion' ? 'Descripción Producto *' : 'Descripción Servicio *'}</th>
							<th style={{ width: colWidths.cantidad }}>Cant. *</th>
							<th style={{ width: colWidths.unidad }}>Unidad</th>
							<th style={{ width: colWidths.pUnit }}>P. Unit. *</th>
							<th style={{ width: colWidths.pTotal }}>P. Total</th>
							<th style={{ width: colWidths.acc }}></th>
						</tr>
					</thead>
					<tbody>
						{items.map((item, idx) => {
							const equiposDisponibles = getEquiposForItem(item.ot_id);
							return (
								<tr key={idx}>
									<td>
										<select 
											className={`form-select form-select-sm ${itemTieneError(idx, 'OT') ? 'border-danger' : ''}`}
											style={{ padding: '2px 4px', fontSize: '0.75rem' }}
											value={item.ot_id} 
											onChange={(e) => e.target.value && cargarEquipos(e.target.value, idx)}
										>
											<option value="">OT... *</option>
											{[...ots].sort((a, b) => Number(a.ot) - Number(b.ot)).map(ot => <option key={ot.id_ot} value={ot.id_ot}>OT {ot.ot}</option>)}
										</select>
									</td>
									<td>
										<select 
											className={`form-select form-select-sm ${itemTieneError(idx, 'Equipo') ? 'border-danger' : ''}`}
											style={{ padding: '2px 4px', fontSize: '0.75rem' }}
											value={item.equipo_id} 
											onChange={(e) => actualizarItem(idx, 'equipo_id', e.target.value)} 
											disabled={!item.ot_id}
										>
											<option value="">Equipo... *</option>
											{[...equiposDisponibles].sort((a, b) => Number(a.nro_equipo) - Number(b.nro_equipo)).map(eq => (
												<option key={eq.id_equipo} value={eq.id_equipo}>
													{eq.nro_equipo} - {eq.nombre_equipo}
												</option>
											))}
										</select>
									</td>
									<td>
										<input 
											type="text" 
											className={`form-control form-control-sm ${itemTieneError(idx, 'Descripción') ? 'border-danger' : ''}`}
											style={{ padding: '2px 4px', fontSize: '0.75rem' }}
											value={item.descripcion} 
											onChange={(e) => actualizarItem(idx, 'descripcion', e.target.value)} 
											placeholder="Descripción..."
										/>
									</td>
									<td>
										<input 
											type="number" 
											className={`form-control form-control-sm text-end ${itemTieneError(idx, 'Cantidad') ? 'border-danger' : ''}`}
											style={{ padding: '2px 4px', fontSize: '0.75rem' }}
											min="1" 
											value={item.cantidad} 
											onChange={(e) => actualizarItem(idx, 'cantidad', e.target.value)} 
										/>
									</td>
									<td>
										<input 
											type="text" 
											className="form-control form-control-sm" 
											style={{ padding: '2px 4px', fontSize: '0.75rem' }}
											value={item.unidad} 
											onChange={(e) => actualizarItem(idx, 'unidad', e.target.value)} 
										/>
									</td>
									<td>
										<input 
											type="number" 
											className={`form-control form-control-sm text-end ${itemTieneError(idx, 'Precio') ? 'border-danger' : ''}`}
											style={{ padding: '2px 4px', fontSize: '0.75rem' }}
											value={item.precio_unit} 
											onChange={(e) => actualizarItem(idx, 'precio_unit', e.target.value)} 
										/>
									</td>
									<td>
										<input 
											type="number" 
											className="form-control form-control-sm text-end" 
											style={{ padding: '2px 4px', fontSize: '0.75rem' }}
											value={item.precio_total} 
											readOnly 
										/>
									</td>
									<td className="col-acciones">
										<div className="btn-group-h">
											<button 
												className="btn btn-danger btn-sm"
												style={{ padding: '2px 8px', height: '30px', flexShrink: 0 }} 
												onClick={() => eliminarItem(idx)} 
												disabled={items.length === 1}
											>
												×
											</button>
										</div>
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>

			<div className="d-flex justify-content-end gap-4 mt-2">
				<div><b>Neto: $</b> {subtotal.toLocaleString("es-CL")}</div>
				<div><b>IVA (19%): $</b> {iva.toLocaleString("es-CL")}</div>
				<div><b>Total: $</b> {total.toLocaleString("es-CL")}</div>
			</div>			

			{validacionItems.length > 0 && (
				<div className="alert alert-warning py-2 mt-2">
					<small>
						<strong>⚠️ Campos incompletos:</strong>{' '}
						{[...new Set(validacionItems.map(e => e.campo))].join(', ')} faltantes en algunos ítems.
					</small>
				</div>
			)}

			<div className="d-flex justify-content-between mt-3">
				<button className="btn btn-outline-primary btn-sm" onClick={agregarItem}>
					+ Agregar {tipoOC === 'importacion' ? 'Producto' : 'Servicio'}
				</button>
				<button 
					className={`btn btn-sm ${tipoOC === 'importacion' ? 'btn-warning' : 'btn-success'}`}
					onClick={crearOC} 
					disabled={!puedeGenerarOC || generatingOC}
					title={!puedeGenerarOC ? 'Completa todos los campos obligatorios' : ''}
				>
					{generatingOC ? "Generando Orden..." : `Generar OC de ${tipoOC === 'importacion' ? 'Importación' : 'Servicio'}`}
				</button>
			</div>
		</>
	);
};

export default OrdenesCompraServicios;