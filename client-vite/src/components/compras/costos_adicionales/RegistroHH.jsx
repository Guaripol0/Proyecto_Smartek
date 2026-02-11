import React, { useState, useEffect } from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const RegistroHH = () => {
	const [otsDisponibles, setOtsDisponibles] = useState([]);
	const [equiposPorOt, setEquiposPorOt] = useState({});
	const [otSeleccionada, setOtSeleccionada] = useState(null);
	const [equipoSeleccionado, setEquipoSeleccionado] = useState(null);
	const [registrosHH, setRegistrosHH] = useState([]);
	const [loading, setLoading] = useState(false);

	const AREAS = ["Eléctrico", "Estructura", "Integración", "M&h", "Pintura", "PMT", "Supervisión"];

	const [form, setForm] = useState({
		cantidad: "", area: "", precio_unitario: "",
		mes_anio: new Date().toISOString().slice(0, 7),
	});

	useEffect(() => {
		api.get("/ot/activas")
			.then((res) => setOtsDisponibles(res.data || []))
			.catch((err) => console.error("Error al cargar OTs", err));
	}, []);

	const handleOtChange = async (e) => {
		const id_ot = Number(e.target.value);
		if (!id_ot) { setOtSeleccionada(null); setEquipoSeleccionado(null); setRegistrosHH([]); return; }
		const ot = otsDisponibles.find((o) => o.id_ot === id_ot);
		setOtSeleccionada(ot); setEquipoSeleccionado(null); setRegistrosHH([]);
		if (!equiposPorOt[id_ot]) {
			try {
				const { data } = await api.get(`/equipo/ot/${id_ot}`);
				setEquiposPorOt((prev) => ({ ...prev, [id_ot]: data || [] }));
			} catch (err) { console.error("Error al cargar equipos", err); }
		}
	};

	const handleEquipoChange = async (e) => {
		const id_equipo = Number(e.target.value);
		if (!id_equipo) { setEquipoSeleccionado(null); setRegistrosHH([]); return; }
		const equipos = equiposPorOt[otSeleccionada.id_ot] || [];
		const equipo = equipos.find((eq) => eq.id_equipo === id_equipo);
		setEquipoSeleccionado(equipo);
		cargarRegistrosHH(id_equipo);
	};

	const cargarRegistrosHH = async (id_equipo) => {
		setLoading(true);
		try {
			const { data } = await api.get(`/hh/equipo/${id_equipo}`, { params: { limit: 100 } });
			setRegistrosHH(data.data || []);
		} catch (err) { console.error("Error al cargar registros HH", err); }
		finally { setLoading(false); }
	};

	const handleInputChange = (e) => {
		const { name, value } = e.target;
		setForm((prev) => ({ ...prev, [name]: value }));
	};

	const precioTotal = () => {
		const cant = Math.floor(Number(form.cantidad) || 0);
		const precio = Math.floor(Number(form.precio_unitario) || 0);
		return cant * precio;
	};

	const handleSubmit = async (e) => {
		e.preventDefault();
		if (!equipoSeleccionado) {
			await Swal.fire({ icon: "warning", title: "Equipo no seleccionado", text: "Debes seleccionar un equipo" });
			return;
		}
		if (!form.cantidad || !form.area || !form.precio_unitario || !form.mes_anio) {
			await Swal.fire({ icon: "warning", title: "Datos incompletos", text: "Completa todos los campos obligatorios" });
			return;
		}
		setLoading(true);
		try {
			await api.post("/hh", {
				id_equipo: equipoSeleccionado.id_equipo,
				cantidad: Math.floor(Number(form.cantidad)),
				area: form.area,
				precio_unitario: Math.floor(Number(form.precio_unitario)),
				mes_anio: form.mes_anio,
			});
			await Swal.fire({ icon: "success", title: "Registro exitoso", timer: 2000, showConfirmButton: false });
			setForm({ cantidad: "", area: "", precio_unitario: "", mes_anio: new Date().toISOString().slice(0, 7) });
			cargarRegistrosHH(equipoSeleccionado.id_equipo);
		} catch (err) {
			await Swal.fire({ icon: "error", title: "Error", text: err.response?.data || "No se pudo registrar las horas hombre" });
		} finally { setLoading(false); }
	};

	const handleEliminar = async (id_hh) => {
		const confirm = await Swal.fire({
			title: "¿Eliminar registro?", text: "Esta acción es irreversible", icon: "warning",
			showCancelButton: true, confirmButtonColor: "#d33", cancelButtonColor: "#3085d6",
			confirmButtonText: "Sí, eliminar", cancelButtonText: "Cancelar",
		});
		if (!confirm.isConfirmed) return;
		try {
			await api.delete(`/hh/${id_hh}`);
			await Swal.fire({ icon: "success", title: "Eliminado", timer: 2000, showConfirmButton: false });
			cargarRegistrosHH(equipoSeleccionado.id_equipo);
		} catch (err) {
			await Swal.fire({ icon: "error", title: "Error", text: "No se pudo eliminar el registro" });
		}
	};

	const formatCLP = (valor) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", minimumFractionDigits: 0 }).format(valor || 0);

	const formatMesAnio = (mesAnio) => {
		if (!mesAnio) return "";
		const [year, month] = mesAnio.split("-");
		const meses = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
		return `${meses[parseInt(month) - 1]} ${year}`;
	};

	const colWidths = {
		fecha: '80px', area: '18%', cantidad: '90px',
		precio: '100px', total: '110px', acciones: '50px'
	};

	return (
		<div className="container mt-2">
			<div className="card shadow">
				{/* Header unificado */}
				<div className="card-header">
					<div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
						<h5 className="my-0 font-weight-normal">Registro de Horas Hombre (HH)</h5>
						
						<div className="d-flex gap-2 flex-wrap">
							{/* Dropdown OT */}
							<div className="dropdown">
								<button
									className="btn btn-secondary dropdown-toggle btn-sm"
									type="button"
									data-bs-toggle="dropdown"
									aria-expanded="false"
								>
									{otSeleccionada ? `OT: ${otSeleccionada.ot}` : 'Seleccionar OT'}
								</button>
								<ul className="dropdown-menu" style={{ maxHeight: '200px', overflowY: 'auto' }}>
									{otsDisponibles.map((ot) => (
										<li key={ot.id_ot}>
											<button
												className="dropdown-item"
												onClick={() => {
													setOtSeleccionada(ot);
													setEquipoSeleccionado(null);
													setRegistrosHH([]);
													if (!equiposPorOt[ot.id_ot]) {
														api.get(`/equipo/ot/${ot.id_ot}`)
															.then(({ data }) => setEquiposPorOt(prev => ({ ...prev, [ot.id_ot]: data || [] })))
															.catch(console.error);
													}
												}}
											>
												OT {ot.ot} - {ot.nombre}
											</button>
										</li>
									))}
								</ul>
							</div>

							{/* Dropdown Equipo */}
							<div className="dropdown">
								<button
									className="btn btn-secondary dropdown-toggle btn-sm"
									type="button"
									data-bs-toggle="dropdown"
									aria-expanded="false"
									disabled={!otSeleccionada}
								>
									{equipoSeleccionado ? `Equipo: ${equipoSeleccionado.nro_equipo}` : 'Seleccionar Equipo'}
								</button>
								<ul className="dropdown-menu" style={{ maxHeight: '200px', overflowY: 'auto' }}>
									{(equiposPorOt[otSeleccionada?.id_ot] || []).map((eq) => (
										<li key={eq.id_equipo}>
											<button
												className="dropdown-item"
												onClick={() => {
													setEquipoSeleccionado(eq);
													cargarRegistrosHH(eq.id_equipo);
												}}
											>
												{eq.nro_equipo} - {eq.nombre_equipo}
											</button>
										</li>
									))}
								</ul>
							</div>
						</div>
					</div>

					{/* Formulario de registro */}
					{equipoSeleccionado && (
						<form onSubmit={handleSubmit}>
							<div className="row g-2 align-items-end">
								<div className="col-md-2">
									<label className="form-label small mb-1">Cantidad (hrs) *</label>
									<input type="number" className="form-control form-control-sm" name="cantidad" value={form.cantidad} onChange={handleInputChange} min="1" step="1" required />
								</div>
								<div className="col-md-2">
									<label className="form-label small mb-1">Área *</label>
									<select className="form-select form-select-sm" name="area" value={form.area} onChange={handleInputChange} required>
										<option value="">— Área —</option>
										{AREAS.map((area) => <option key={area} value={area}>{area}</option>)}
									</select>
								</div>
								<div className="col-md-2">
									<label className="form-label small mb-1">Precio/hr *</label>
									<input type="number" className="form-control form-control-sm" name="precio_unitario" value={form.precio_unitario} onChange={handleInputChange} min="0" step="1" required />
								</div>
								<div className="col-md-2">
									<label className="form-label small mb-1">Precio Total</label>
									<input type="text" className="form-control form-control-sm" value={formatCLP(precioTotal())} disabled />
								</div>
								<div className="col-md-2">
									<label className="form-label small mb-1">Fecha</label>
									<input type="month" className="form-control form-control-sm" name="mes_anio" value={form.mes_anio} onChange={handleInputChange} required />
								</div>
								<div className="col-md-2">
									<button type="submit" className="btn btn-primary btn-sm w-100" disabled={loading}>
										{loading ? "..." : "Registrar HH"}
									</button>
								</div>
							</div>
						</form>
					)}
				</div>

				{/* Tabla de registros */}
				{equipoSeleccionado ? (
					<div className="table-compact-wrap">
						<table className="table table-bordered table-sm table-compact">
							<thead>
								<tr>
									<th style={{ width: colWidths.fecha }}>Fecha</th>
									<th style={{ width: colWidths.area }}>Área</th>
									<th style={{ width: colWidths.cantidad }} className="text-end">Cant. (hrs)</th>
									<th style={{ width: colWidths.precio }} className="text-end">Precio</th>
									<th style={{ width: colWidths.total }} className="text-end">Total</th>
									<th style={{ width: colWidths.acciones }} className="col-acciones">Acc.</th>
								</tr>
							</thead>
							<tbody>
								{loading ? (
									<tr><td colSpan={6} className="text-center">Cargando...</td></tr>
								) : registrosHH.length === 0 ? (
									<tr><td colSpan={6} className="text-center">Sin registros</td></tr>
								) : registrosHH.map((r) => (
									<tr key={r.id_hh}>
										<td>{formatMesAnio(r.mes_anio)}</td>
										<td>{r.area}</td>
										<td className="text-end">{r.cantidad}</td>
										<td className="text-end">{formatCLP(r.precio_unitario)}</td>
										<td className="text-end">{formatCLP(r.precio_total)}</td>
										<td className="col-acciones">
											<div className="btn-group-h">
												<button className="btn btn-danger btn-sm btn-icon" onClick={() => handleEliminar(r.id_hh)} title="Eliminar">
													<i className="bi bi-trash3"></i>
												</button>
											</div>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				) : (
					<div className="text-center my-4">
						<span className="text-muted">Seleccione una OT y un Equipo para ver y registrar horas</span>
					</div>
				)}
			</div>
		</div>
	);
};

export default RegistroHH;