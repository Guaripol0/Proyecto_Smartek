import React, { useState } from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const TablaComponentes = ({ componentesPaginados, eliminarComponente, onDeleteSuccess }) => {
	const [editandoId, setEditandoId] = useState(null);
	const [datosEdicion, setDatosEdicion] = useState({});
	const [guardando, setGuardando] = useState(false);

	const iniciarEdicion = (comp) => {
		setEditandoId(comp.id_componente);
		setDatosEdicion({
			pieza: comp.pieza || '',
			categoria: comp.categoria || '',
			uso: comp.uso || '',
			cantidad: comp.cantidad || '',
			unidad: comp.unidad || '',
			material: comp.material || '',
			conjunto: comp.conjunto || ''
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
			await api.put(`/listado/componente/update/${editandoId}`, datosEdicion);
			
			Swal.fire({
				icon: 'success',
				title: 'Componente actualizado',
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
						<th>Pieza</th>
						<th>Categoría</th>
						<th style={{width: '80px'}}>Uso</th>
						<th style={{width: '70px'}}>Cantidad</th>
						<th style={{width: '70px'}}>Unidad</th>
						<th>Material</th>
						<th style={{width: '80px'}}>Conjunto</th>
						<th style={{width: '90px'}}>Fecha</th>
						<th style={{width: '70px'}}>Ingresa</th>
						<th style={{width: '140px'}}>Acciones</th>
					</tr>
				</thead>
				<tbody>
					{componentesPaginados.length === 0 ? (
						<tr>
							<td colSpan="10" className="text-center">No hay datos</td>
						</tr>
					) : (
						componentesPaginados.map((comp, i) => (
							<tr key={i} className={editandoId === comp.id_componente ? 'table-warning' : ''}>
								{editandoId === comp.id_componente ? (
									<>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.pieza} onChange={(e) => actualizarCampo('pieza', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.categoria} onChange={(e) => actualizarCampo('categoria', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.uso} onChange={(e) => actualizarCampo('uso', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td><input type="number" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.cantidad} onChange={(e) => actualizarCampo('cantidad', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.unidad} onChange={(e) => actualizarCampo('unidad', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.material} onChange={(e) => actualizarCampo('material', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.conjunto} onChange={(e) => actualizarCampo('conjunto', e.target.value)} onKeyDown={handleKeyDown} /></td>
										<td>{comp.fecha_ingreso?.split("T")[0]}</td>
										<td>{comp.ingresa_iniciales || comp.ingresa}</td>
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
										<td>{comp.pieza}</td>
										<td>{comp.categoria}</td>
										<td>{comp.uso}</td>
										<td>{comp.cantidad}</td>
										<td>{comp.unidad}</td>
										<td>{comp.material}</td>
										<td>{comp.conjunto}</td>
										<td>{comp.fecha_ingreso?.split("T")[0]}</td>
										<td>{comp.ingresa_iniciales || comp.ingresa}</td>
										<td>
											<div className="d-flex gap-1 justify-content-center">
												<button className="btn btn-info btn-sm" onClick={() => iniciarEdicion(comp)} disabled={editandoId !== null}>
													Editar
												</button>
												<button className="btn btn-danger btn-sm" onClick={() => eliminarComponente(comp.id_componente, onDeleteSuccess)} disabled={editandoId !== null}>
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

export default TablaComponentes;