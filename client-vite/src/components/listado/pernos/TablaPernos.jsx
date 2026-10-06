import React, { useState } from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const ESTADOS_BLOQUEADOS = ['compra incompleta', 'comprado', 'recibido parcial', 'recibido completo'];

const TablaPernos = ({ pernosPaginados, eliminarPerno, onDeleteSuccess }) => {
	const [editandoId, setEditandoId] = useState(null);
	const [datosEdicion, setDatosEdicion] = useState({});
	const [guardando, setGuardando] = useState(false);

	const iniciarEdicion = (perno) => {
		const estadoLower = (perno.estado_compra || '').toLowerCase();
		if (ESTADOS_BLOQUEADOS.includes(estadoLower)) {
			Swal.fire({ icon: 'warning', title: 'No se puede editar', text: `El perno está en estado "${perno.estado_compra}"` });
			return;
		}
		if (estadoLower === 'en cotización') {
			Swal.fire({
				title: 'Perno en cotización',
				text: '¿Desea editar un perno que está en cotización?',
				icon: 'warning',
				showCancelButton: true,
				confirmButtonText: 'Sí, editar',
				cancelButtonText: 'Cancelar'
			}).then((result) => {
				if (result.isConfirmed) {
					setEditandoId(perno.id_pernos);
					setDatosEdicion({
						descripcion: perno.descripcion || '', tipo: perno.tipo || '',
						longitud: perno.longitud || '', cantidad: perno.cantidad || '',
						calidad: perno.calidad || '', conjunto: perno.conjunto || ''
					});
				}
			});
			return;
		}
		setEditandoId(perno.id_pernos);
		setDatosEdicion({
			descripcion: perno.descripcion || '', tipo: perno.tipo || '',
			longitud: perno.longitud || '', cantidad: perno.cantidad || '',
			calidad: perno.calidad || '', conjunto: perno.conjunto || ''
		});
	};

	const cancelarEdicion = () => { setEditandoId(null); setDatosEdicion({}); };

	const actualizarCampo = (campo, valor) => setDatosEdicion(prev => ({ ...prev, [campo]: valor }));

	const guardarEdicion = async () => {
		setGuardando(true);
		try {
			await api.put(`/listado/pernos/update/${editandoId}`, datosEdicion);
			Swal.fire({ icon: 'success', title: 'Perno actualizado', timer: 1200, showConfirmButton: false });
			setEditandoId(null); setDatosEdicion({});
			if (onDeleteSuccess) onDeleteSuccess();
		} catch (error) {
			Swal.fire({ icon: 'error', title: 'Error al actualizar', text: error.response?.data || 'Error de conexión' });
		} finally { setGuardando(false); }
	};

	const handleEliminar = (perno) => {
		const estadoLower = (perno.estado_compra || '').toLowerCase();
		if (ESTADOS_BLOQUEADOS.includes(estadoLower)) {
			Swal.fire({ icon: 'warning', title: 'No se puede eliminar', text: `El perno está en estado "${perno.estado_compra}"` });
			return;
		}
		if (estadoLower === 'en cotización') {
			Swal.fire({
				title: 'Perno en cotización',
				text: '¿Desea eliminar un perno que está en cotización?',
				icon: 'warning',
				showCancelButton: true,
				confirmButtonText: 'Sí, eliminar',
				cancelButtonText: 'Cancelar'
			}).then((result) => {
				if (result.isConfirmed) eliminarPerno(perno.id_pernos, onDeleteSuccess);
			});
			return;
		}
		eliminarPerno(perno.id_pernos, onDeleteSuccess);
	};

	const handleKeyDown = (e) => {
		if (e.key === 'Enter') { e.preventDefault(); guardarEdicion(); }
		else if (e.key === 'Escape') { cancelarEdicion(); }
	};

	const inputStyle = { padding: '2px 4px', fontSize: '0.8rem', minWidth: '40px' };

	const colWidths = {
		descripcion: '22%', tipo: '10%', longitud: '8%',
		cantidad: '8%', calidad: '10%', conjunto: '10%',
		fecha: '10%', ingresa: '8%', acciones: '48px'
	};

	return (
		<div className="table-compact-wrap">
			<table className="table table-bordered table-sm table-compact">
				<thead>
					<tr>
						<th style={{width: colWidths.descripcion}}>Descripción</th>
						<th style={{width: colWidths.tipo}}>Tipo</th>
						<th style={{width: colWidths.longitud}}>Longitud</th>
						<th style={{width: colWidths.cantidad}}>Cantidad</th>
						<th style={{width: colWidths.calidad}}>Calidad</th>
						<th style={{width: colWidths.conjunto}}>Conjunto</th>
						<th style={{width: colWidths.fecha}}>Fecha</th>
						<th style={{width: colWidths.ingresa}}>Ingresa</th>
						<th style={{width: colWidths.acciones}} className="col-acciones">Acc.</th>
					</tr>
				</thead>
				<tbody>
					{pernosPaginados.length === 0 ? (
						<tr><td colSpan="9" className="text-center">No hay datos</td></tr>
					) : pernosPaginados.map((perno, i) => (
						<tr key={perno.id_pernos ?? i} className={editandoId === perno.id_pernos ? 'table-warning' : ''}>
							{editandoId === perno.id_pernos ? (
								<>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.descripcion} onChange={(e) => actualizarCampo('descripcion', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.tipo} onChange={(e) => actualizarCampo('tipo', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="number" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.longitud} onChange={(e) => actualizarCampo('longitud', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="number" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.cantidad} onChange={(e) => actualizarCampo('cantidad', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.calidad} onChange={(e) => actualizarCampo('calidad', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.conjunto} onChange={(e) => actualizarCampo('conjunto', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td>{perno.fecha_ingreso?.split("T")[0]}</td>
									<td>{perno.ingresa_iniciales || perno.ingresa}</td>
									<td className="col-acciones">
										<div className="btn-group-h">
											<button className="btn btn-success btn-sm btn-icon" onClick={guardarEdicion} disabled={guardando}>{guardando ? '...' : '✓'}</button>
											<button className="btn btn-secondary btn-sm btn-icon" onClick={cancelarEdicion} disabled={guardando}>✕</button>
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
									<td>{perno.conjunto}</td>
									<td>{perno.fecha_ingreso?.split("T")[0]}</td>
									<td>{perno.ingresa_iniciales || perno.ingresa}</td>
									<td className="col-acciones">
										<div className="btn-group-h">
											<button className="btn btn-info btn-sm btn-icon" onClick={() => iniciarEdicion(perno)} disabled={editandoId !== null} title="Editar">✎</button>
											<button className="btn btn-danger btn-sm btn-icon" onClick={() => handleEliminar(perno)} disabled={editandoId !== null} title="Eliminar">🗑</button>
										</div>
									</td>
								</>
							)}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
};

export default TablaPernos;