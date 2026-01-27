import React, { useState } from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const AREAS_VALIDAS = ["PMT", "M&H", "EST", "INT", "ISO", "MONTAJE"];

const TablaPlanos = ({ planosPaginados, eliminarPlano, onDeleteSuccess }) => {
	const [editandoId, setEditandoId] = useState(null);
	const [datosEdicion, setDatosEdicion] = useState({});
	const [guardando, setGuardando] = useState(false);

	const iniciarEdicion = (plano) => {
		setEditandoId(plano.id_plano);
		setDatosEdicion({
			plano: plano.plano || '',
			area: plano.area || '',
			componente: plano.componente || '',
			conjunto: plano.conjunto || '',
			descripcion: plano.descripcion || ''
		});
	};

	const cancelarEdicion = () => {
		setEditandoId(null);
		setDatosEdicion({});
	};

	const actualizarCampo = (campo, valor) => {
		setDatosEdicion(prev => ({ ...prev, [campo]: valor }));
	};

	const guardarEdicion = async () => {
		const area = datosEdicion.area?.trim().toUpperCase();
		if (!AREAS_VALIDAS.includes(area)) {
			Swal.fire({
				icon: 'warning',
				title: 'Área inválida',
				html: `El área "<b>${datosEdicion.area}</b>" no es válida.<br/>Valores permitidos: <b>${AREAS_VALIDAS.join(", ")}</b>`
			});
			return;
		}

		setGuardando(true);
		try {
			await api.put(`/listado/planos/update/${editandoId}`, {
				...datosEdicion,
				area
			});
			
			Swal.fire({
				icon: 'success',
				title: 'Plano actualizado',
				timer: 1200,
				showConfirmButton: false
			});
			setEditandoId(null);
			setDatosEdicion({});
			if (onDeleteSuccess) onDeleteSuccess();
		} catch (error) {
			Swal.fire({
				icon: 'error',
				title: 'Error al actualizar',
				text: error.response?.data || 'Error de conexión'
			});
		} finally {
			setGuardando(false);
		}
	};

	const handleKeyDown = (e) => {
		if (e.key === 'Enter') {
			e.preventDefault();
			guardarEdicion();
		} else if (e.key === 'Escape') {
			cancelarEdicion();
		}
	};

	const inputStyle = { 
		padding: '2px 4px', 
		fontSize: '0.8rem',
		minWidth: '50px'
	};

	return (
		<div className="table-wrap">
			<table className="table table-bordered table-sm table-wide">
				<thead>
					<tr>
						<th style={{width: '100px'}}>Plano</th>
						<th style={{width: '90px'}}>Área</th>
						<th>Componente</th>
						<th style={{width: '80px'}}>Conjunto</th>
						<th>Descripción</th>
						<th style={{width: '90px'}}>Fecha</th>
						<th style={{width: '70px'}}>Ingresa</th>
						<th style={{width: '140px'}}>Acciones</th>
					</tr>
				</thead>
				<tbody>
					{planosPaginados.length === 0 ? (
						<tr>
							<td colSpan="8" className="text-center">No hay datos</td>
						</tr>
					) : (
						planosPaginados.map((plano, i) => (
							<tr key={i} className={editandoId === plano.id_plano ? 'table-warning' : ''}>
								{editandoId === plano.id_plano ? (
									<>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.plano} onChange={(e) => actualizarCampo('plano', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td>
											<select
												className="form-select form-select-sm"
												style={{ padding: '2px 4px', fontSize: '0.8rem' }}
												value={datosEdicion.area?.toUpperCase() || ''}
												onChange={(e) => actualizarCampo('area', e.target.value)}
												onKeyDown={handleKeyDown}
											>
												<option value="">Seleccionar</option>
												{AREAS_VALIDAS.map(a => (
													<option key={a} value={a}>{a}</option>
												))}
											</select>
										</td>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.componente} onChange={(e) => actualizarCampo('componente', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.conjunto} onChange={(e) => actualizarCampo('conjunto', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.descripcion} onChange={(e) => actualizarCampo('descripcion', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td>{plano.fecha_ingreso?.split("T")[0]}</td>
										<td>{plano.ingresa_iniciales || plano.ingresa}</td>
										<td>
											<div className="d-flex gap-1 justify-content-center">
												<button className="btn btn-success btn-sm" onClick={guardarEdicion} disabled={guardando}>
													{guardando ? <span className="spinner-border spinner-border-sm"></span> : 'Guardar'}
												</button>
												<button className="btn btn-secondary btn-sm" onClick={cancelarEdicion} disabled={guardando}>
													Cancelar
												</button>
											</div>
										</td>
									</>
								) : (
									<>
										<td>{plano.plano}</td>
										<td>{plano.area}</td>
										<td>{plano.componente}</td>
										<td>{plano.conjunto}</td>
										<td>{plano.descripcion}</td>
										<td>{plano.fecha_ingreso?.split("T")[0]}</td>
										<td>{plano.ingresa_iniciales || plano.ingresa}</td>
										<td>
											<div className="d-flex gap-1 justify-content-center">
												<button className="btn btn-info btn-sm" onClick={() => iniciarEdicion(plano)} disabled={editandoId !== null}>
													Editar
												</button>
												<button className="btn btn-danger btn-sm" onClick={() => eliminarPlano(plano.id_plano, onDeleteSuccess)} disabled={editandoId !== null}>
													Eliminar
												</button>
											</div>
										</td>
									</>
								)}
							</tr>
						))
					)}
				</tbody>
			</table>
		</div>
	);
};

export default TablaPlanos;