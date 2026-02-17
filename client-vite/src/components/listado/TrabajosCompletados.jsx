import React, {useEffect, useState} from 'react';
import { api } from '../../context/api';

const TrabajosCompletados = () => {
	const [trabajos, setTrabajos] = useState([]);
	const [filtroArea, setFiltroArea] = useState('');
	const [loading, setLoading] = useState(true);

	const cargarTrabajos = async() => {
		try {
			setLoading(true);
			const params = new URLSearchParams();
			if (filtroArea) params.append('area', filtroArea);
			params.append('limit', '100');

			const { data } = await api.get(`/trabajo-taller/completados?${params}`);
			setTrabajos(data.trabajos);
		} catch (err){
			console.error('Error al cargar trabajos completados:', err);
		} finally {
			setLoading(false);
		}
	}

	useEffect(()=>{
		cargarTrabajos();
	}, [filtroArea]);

	const formatearFecha = (fecha) => {
		return new Date(fecha).toLocaleString('es-CL',{
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit'
		});
	};

	return(
		<div className="container-fluid py-3">
			<div className="card shadow">
				<div className="card-header">
					<div className="d-flex justify-content-between align-items-center">
						<h5 className="mb-0">Trabajos Completados</h5>
						<div className="d-flex gap-2">
							<select 
								className="form-select form-select-sm"
								value={filtroArea}
								onChange={(e) => setFiltroArea(e.target.value)}
								style={{ width: '200px'}}
								>
									<option value="">Todas las áreas</option>
									<option value="sierra1">Sierra 1</option>
									<option value="sierra2">Sierra 2</option>
									<option value="CNC">CNC</option>
							</select>
							<button
								className="btn btn-sm btn-primary"
								onClick={cargarTrabajos}
							>
								Actualizar
							</button>
						</div>
					</div>
				</div>

				<div className="card-body">
					{loading ? (
						<div className="text-center">
							<div className="spinner-border" role="status">
								<span className="visually-hidden">Cargando...</span>
							</div>
						</div>
					) : trabajos.length === 0 ? (
						<div className="alert alert-info">No hay trabajos completados</div>
					) : (
						<div className="accordion" id="trabajosAccordion">
							{trabajos.map((t, idx) => (
								<div className="accordion-item" key={t.trabajo.id_trabajo}>
									<h2 className="accordion-header">
										<button
											className="accordion-button collapsed"
											type="button"
											data-bs-toggle="collapse"
											data-bs-target={`#trabajo${idx}`}
										>
											<div className="w-100 d-flex justify-content-between pe-3">
												<span>
													<strong>{t.trabajo.nombre_usuario}</strong> - {t.trabajo.area_legible}
												</span>
												<span className="text-muted">
													Completado: {formatearFecha(t.trabajo.updated_at)}
												</span>
											</div>
										</button>
									</h2>
									<div 
										id={`trabajo${idx}`}
										className="accordion-collapse collapse"
										data-bs-parent="#trabajosAccordion"
									>
										<div className="accordion-body">
											<table className="table table-sm table-bordered">
												<thead>
													<tr>
														<th>OT</th>
														<th>Equipo</th>
														<th>Conjunto</th>
														<th>Estado</th>
													</tr>
												</thead>
												<tbody>
													{t.items.map((item, i) => (
														<tr key={i}>
															<td>OT {item.ot_numero}</td>
															<td>Equipo {item.nro_equipo}</td>
															<td>
																{item.todos_conjuntos ? 'Todos los Conjuntos' : item.conjunto}
															</td>
															<td>
																<span className={`badge ${
																	item.estado === 'completado' ? 'bg-success' : 'bg-secondary'
																}`}>
																	{item.estado}
																</span>
															</td>
														</tr>
													))}
												</tbody>
											</table>
											<div className="mt-2 text-muted small">
												<strong>Iniciado:</strong> {formatearFecha(t.trabajo.created_at)}
											</div>
										</div>
									</div>
								</div>
							))}
						</div>
					)}
				</div>
			</div>
		</div>
	);
};

export default TrabajosCompletados;