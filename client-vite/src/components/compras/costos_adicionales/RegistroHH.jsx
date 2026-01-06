import React, { useState, useEffect} from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const RegistroHH = () => {
	const [otsDisponibles, setOtsDisponibles] = useState([]);
	const [equiposPorOt, setEquiposPorOt] = useState({});

	const [otSeleccionada, setOtSeleccionada] = useState(null);
	const [equipoSeleccionado, setEquipoSeleccionado] = useState(null);

	const [registrosHH, setRegistrosHH] = useState([]);
	const [loading, setLoading] = useState(false);

	const AREAS = [
    "Eléctrico",
    "Estructura",
    "Integración",
    "M&h",
    "Pintura",
    "PMT",
    "Supervisión"
  ];

	const [form, setForm] = useState({
		cantidad: "", 
		area: "",
		precio_unitario: "",
		mes_anio: new Date().toISOString().slice(0,7),
	});

	useEffect(() => {
		api
			.get("/ot/activas")
			.then((res) => setOtsDisponibles(res.data || []))
			.catch((err) => console.error("Error al cargas OTs", err));
	}, []);

	const handleOtChange = async (e) => {
		const id_ot = Number(e.target.value);
		if(!id_ot){
			setOtSeleccionada(null);
			setEquipoSeleccionado(null);
			setRegistrosHH([]);
			return;
		}

		const ot = otsDisponibles.find((o) => o.id_ot === id_ot);
		setOtSeleccionada(ot);
		setEquipoSeleccionado(null);
		setRegistrosHH([]);

		if(!equiposPorOt[id_ot]){
			try {
				const { data } = await api.get(`/equipo/ot/${id_ot}`);
				setEquiposPorOt((prev) => ({...prev, [id_ot]: data || [] }));
			} catch (err) {
				console.error("Error al cargar equipos", err);
			}
		}
	};

	const handleEquipoChange = async (e) => {
		const id_equipo = Number(e.target.value);
		if (!id_equipo){
			setEquipoSeleccionado(null);
			setRegistrosHH([]);
			return;
		}

		const equipos = equiposPorOt[otSeleccionada.id_ot] || [];
		const equipo = equipos.find((eq) => eq.id_equipo === id_equipo);
		setEquipoSeleccionado(equipo);

		cargarRegistrosHH(id_equipo);
	};

	const cargarRegistrosHH = async (id_equipo) => {
		setLoading(true);
		try{
			const { data } = await api.get(`/hh/equipo/${id_equipo}`, {
				params: { limit: 100},
			});
			setRegistrosHH(data.data || []);
		} catch (err){
			console.error("Error al cargar registros HH", err);
		} finally {
			setLoading(false);
		}
	};

	const handleInputChange = (e) => {
		const { name, value } = e.target;
		setForm((prev) => ({ ...prev, [name]: value}));
	};

	const precioTotal = () => {
		const cant = Math.floor(Number(form.cantidad) || 0);
		const precio = Math.floor(Number(form.precio_unitario) || 0);
		return cant * precio;
	};

	const handleSubmit = async (e) => {
		e.preventDefault();

		if (!equipoSeleccionado) {
			await Swal.fire({
				icon: "warning",
				title: "Equipo no seleccionado",
				text: "Debes seleccionar un equipo",
			});
			return;
		}

		if (!form.cantidad || !form.area || !form.precio_unitario || !form.mes_anio) {
			await Swal.fire({
				icon: "warning",
				title: "Datos incompletos",
				text: "Completa todos los campos obligatorios",
			});
			return;
		}
		setLoading(true);
		try{
			await api.post("/hh", {
				id_equipo: equipoSeleccionado.id_equipo,
				cantidad: Math.floor(Number(form.cantidad)),
				area: form.area,
				precio_unitario: Math.floor(Number(form.precio_unitario)),
				mes_anio: form.mes_anio,
			});

			await Swal.fire({
				icon: "success",
				title: "Registro exitoso",
				text: "Las horas hombre se registraron correctamente",
				timer: 2000,
				showConfirmButton: false,
			});

			setForm({
				cantidad: "",
				area: "",
				precio_unitario: "",
				mes_anio: new Date().toISOString().slice(0,7),
			});

			cargarRegistrosHH(equipoSeleccionado.id_equipo);

		} catch (err) {
			console.error(err);
			await Swal.fire({
				icon: "error",
				title: "Error",
				text: err.response?.data || "No se pudo registrar las horas hombre",
			});
		} finally {
			setLoading(false);
		}
	};

	const handleEliminar = async (id_hh) => {
		const confirm = await Swal.fire({
			title: "¿Eliminar registro?",
			text: "Esta acción es irrevertible",
			icon: "warning",
			showCancelButton: true,
			confirmButtonColor: "#d33",
			cancelButtonColor: "#3085d6",
			confirmButtonText: "Sí, eliminar",
			cancelButtonText: "Cancelar",
		});

		if(!confirm.isConfirmed) return;

		try {
			await api.delete(`/hh/${id_hh}`);
			await Swal.fire({
				icon: "success",
				title: "Eliminado",
				text: "Registro eliminado correctamente",
				timer: 2000,
				showConfirmButton: false,
			});
			cargarRegistrosHH(equipoSeleccionado.id_equipo);
		} catch (err){
			console.error(err);
			await Swal.fire({
				icon:"error",
				title: "Error",
				text: "No se pudo eliminar el registro",
			});
		}
	};

	const formatCLP = (valor) =>
	new Intl.NumberFormat("es-CL", {
		style: "currency",
		currency: "CLP",
		minimumFractionDigits: 0,
	}).format(valor || 0);

	const formatMesAnio = (mesAnio) => {
		if (!mesAnio) return "";
		const [year, month] = mesAnio.split("-");
		const meses = [
			"Ene", "Feb", "Mar", "Abr", "May", "Jun",
			"Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
		];
		return `${meses[parseInt(month) - 1]} ${year}`;
	};
	
	return (
		<div className="container mt-4">
			<div className="card">
				<div className="card-header">
					<h5 className="card-title">Registro de Horas Hombre (HH)</h5>
				</div>
				<div className="card-body">
					<div className="row g-3 mb-4">
						<div className="col-md-6">
							<label className="form-label">Orden de Trabajo *</label>
							<select 
								className="form-select"
								value={otSeleccionada?.id_ot || ""}
								onChange={handleOtChange}
								>
									<option value="">— Seleccionar OT —</option>
									{otsDisponibles.map((ot) => (
										<option key={ot.id_ot} value={ot.id_ot}>
											OT {ot.ot} - {ot.nombre}
										</option>									
									))}
								</select>
						</div>

						<div className="col-md-6">
							<label className="form-label">Equipo *</label>
              <select
                className="form-select"
                value={equipoSeleccionado?.id_equipo || ""}
                onChange={handleEquipoChange}
                disabled={!otSeleccionada}
              >
                <option value="">— Seleccionar Equipo —</option>
                {(equiposPorOt[otSeleccionada?.id_ot] || []).map((eq) => (
                  <option key={eq.id_equipo} value={eq.id_equipo}>
                    {eq.nro_equipo} - {eq.nombre_equipo}
                  </option>
                ))}
              </select>
						</div>
					</div>

					{equipoSeleccionado && (
						<form onSubmit={handleSubmit}>
							<div className="row g-3 mb-3">
								<div className="col-md-2">
									<label className="form-label">Cantidad (hrs) *</label>
									<input
										type="number"
										className="form-control"
										name="cantidad"
										value={form.cantidad}
										onChange={handleInputChange}
										min="1"
										step="1"
										required
									/>
								</div>

								<div className="col-md-3">
                  <label className="form-label">Área *</label>
                  <select
                    className="form-select"
                    name="area"
                    value={form.area}
                    onChange={handleInputChange}
                    required
                  >
                    <option value="">— Seleccionar Área —</option>
                    {AREAS.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>
								
								<div className="col-md-2">
									<label className="form-label">Precio/hr *</label>
									<input
										type="number"
										className="form-control"
										name="precio_unitario"
										value={form.precio_unitario}
										onChange={handleInputChange}
										min="0"
										step="1"
										required
									/>
								</div>

								<div className="col-md-2">
									<label className="form-label">Precio Total</label>
									<input
										type="text"
										className="form-control"
										value={formatCLP(precioTotal())}
										disabled
									/>
								</div>

								<div className="col-md-3">
									<label className="form-label">Fecha</label>
									<input
										type="month"
										className="form-control"
										name="mes_anio"
										value={form.mes_anio}
										onChange={handleInputChange}
										required
									/>
								</div>
							</div>

							<div className="d-flex justify-content-center">
								<button
									type="submit"
									className="btn btn-primary"
									disabled={loading}
								>
									{loading ? "Registrando..." :  "Registrar HH"}
								</button>
							</div>
						</form>
					)}

					{equipoSeleccionado &&(
						<div className="mt-4">
							<h6>Registros anteriores</h6>
							<div className="table-responsive">
								<table className="table table-sm table-bordered">
									<thead>
										<tr>
											<th>Fecha</th>
											<th>Área</th>
											<th className="text-end">Cantidad (hrs)</th>
											<th className="text-end">Precio</th>
											<th className="text-end">Total</th>
											<th style={{width: "80px"}}>Acciones</th>
										</tr>
									</thead>
									<tbody>
										{loading ? (
											<tr>
												<td colSpan={6} className="text-center">
													Cargando...
												</td>
											</tr>
										) : registrosHH.length === 0 ? (
											<tr>
												<td colSpan={6} className="text-center">
													Sin registros
												</td>
											</tr>
										):(
											registrosHH.map((r) => (
												<tr key={r.id_hh}>
													<td>{formatMesAnio(r.mes_anio)}</td>
													<td>{r.area}</td>
													<td className="text-end">{r.cantidad}</td>
													<td className="text-end">{formatCLP(r.precio_unitario)}</td>
													<td className="text-end">{formatCLP(r.precio_total)}</td>
													<td className="text-center">
														<button
															className="btn btn-sm btn-outline-danger"
															onClick={() => handleEliminar(r.id_hh)}
															title="Eliminar"
														>
															<i className="bi bi-trash3"></i>
														</button>
													</td>
												</tr>
											))
										)}
									</tbody>
								</table>
							</div>
						</div>
					)}
				</div>
			</div>
		</div>
	)
};

export default RegistroHH;