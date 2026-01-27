import React, { useState } from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const TablaPernos = ({ pernosPaginados, eliminarPernos, onDeleteSuccess }) => {
	const [editandoId, setEditandoId] = useState(null);
	const [datosEdicion, setDatosEdicion] = useState({});
	const [guardando, setGuardando] = useState(false);

	const iniciarEdicion = (perno) => {
		setEditandoId(perno.id_pernos);
		setDatosEdicion({
			descripcion: perno.descripcion || '',
			tipo: perno.tipo || '',
			longitud: perno.longitud || '',
			cantidad: perno.cantidad || '',
			calidad: perno.calidad || ''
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
		setGuardando(true);
		try {
			await api.put(`/listado/pernos/update/${editandoId}`, datosEdicion);
			
			Swal.fire({
				icon: 'success',
				title: 'Perno actualizado',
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
						<th>Descripción</th>
						<th style={{width: '100px'}}>Tipo</th>
						<th style={{width: '80px'}}>Longitud</th>
						<th style={{width: '80px'}}>Cantidad</th>
						<th style={{width: '100px'}}>Calidad</th>
						<th style={{width: '90px'}}>Fecha</th>
						<th style={{width: '70px'}}>Ingresa</th>
						<th style={{width: '140px'}}>Acciones</th>
					</tr>
				</thead>
				<tbody>
					{pernosPaginados.length === 0 ? (
						<tr>
							<td colSpan="8" className="text-center">No hay datos</td>
						</tr>
					) : (
						pernosPaginados.map((perno, i) => (
							<tr key={i} className={editandoId === perno.id_pernos ? 'table-warning' : ''}>
								{editandoId === perno.id_pernos ? (
									<>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.descripcion} onChange={(e) => actualizarCampo('descripcion', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.tipo} onChange={(e) => actualizarCampo('tipo', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td><input type="number" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.longitud} onChange={(e) => actualizarCampo('longitud', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td><input type="number" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.cantidad} onChange={(e) => actualizarCampo('cantidad', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.calidad} onChange={(e) => actualizarCampo('calidad', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td>{perno.fecha_ingreso?.split("T")[0]}</td>
										<td>{perno.ingresa_iniciales || perno.ingresa}</td>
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
										<td>{perno.descripcion}</td>
										<td>{perno.tipo}</td>
										<td>{perno.longitud}</td>
										<td>{perno.cantidad}</td>
										<td>{perno.calidad}</td>
										<td>{perno.fecha_ingreso?.split("T")[0]}</td>
										<td>{perno.ingresa_iniciales || perno.ingresa}</td>
										<td>
											<div className="d-flex gap-1 justify-content-center">
												<button className="btn btn-info btn-sm" onClick={() => iniciarEdicion(perno)} disabled={editandoId !== null}>
													Editar
												</button>
												<button className="btn btn-danger btn-sm" onClick={() => eliminarPernos(perno.id_pernos, onDeleteSuccess)} disabled={editandoId !== null}>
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

export default TablaPernos;