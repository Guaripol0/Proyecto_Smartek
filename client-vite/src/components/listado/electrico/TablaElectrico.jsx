import React, { useState } from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const TablaElectrico = ({ electricosPaginados, eliminarElectrico, onDeleteSuccess }) => {
	const [editandoId, setEditandoId] = useState(null);
	const [datosEdicion, setDatosEdicion] = useState({});
	const [guardando, setGuardando] = useState(false);

	const iniciarEdicion = (comp) => {
		setEditandoId(comp.id_componente);
		setDatosEdicion({
			pieza: comp.pieza || '', categoria: comp.categoria || '', uso: comp.uso || '',
			cantidad: comp.cantidad || '', unidad: comp.unidad || '', material: comp.material || '',
			marca: comp.marca || '', conjunto: comp.conjunto || ''
		});
	};

	const cancelarEdicion = () => { setEditandoId(null); setDatosEdicion({}); };

	const actualizarCampo = (campo, valor) => setDatosEdicion(prev => ({ ...prev, [campo]: valor }));

	const guardarEdicion = async () => {
		setGuardando(true);
		try {
			await api.put(`/listado/electrico/update/${editandoId}`, datosEdicion);
			Swal.fire({ icon: 'success', title: 'Componente eléctrico actualizado', timer: 1200, showConfirmButton: false });
			setEditandoId(null); setDatosEdicion({});
			if (onDeleteSuccess) onDeleteSuccess();
		} catch (error) {
			Swal.fire({ icon: 'error', title: 'Error al actualizar', text: error.response?.data || 'Error de conexión' });
		} finally { setGuardando(false); }
	};

	const handleKeyDown = (e) => {
		if (e.key === 'Enter') { e.preventDefault(); guardarEdicion(); }
		else if (e.key === 'Escape') { cancelarEdicion(); }
	};

	const inputStyle = { padding: '2px 4px', fontSize: '0.75rem', minWidth: '30px' };

	const colWidths = {
		pieza: '5%', categoria: '10%', uso: '10%', cantidad: '35px', unidad: '35px',
		material: '28%', marca: '9%', conjunto: '5%', fecha: '55px', ingresa: '30px', acciones: '48px'
	};

	return (
		<div className="table-compact-wrap">
			<table className="table table-bordered table-sm table-compact">
				<thead>
					<tr>
						<th style={{width: colWidths.pieza}}>Pieza</th>
						<th style={{width: colWidths.categoria}}>Categoría</th>
						<th style={{width: colWidths.uso}}>Uso</th>
						<th style={{width: colWidths.cantidad}}>Cant.</th>
						<th style={{width: colWidths.unidad}}>Unidad</th>
						<th style={{width: colWidths.material}}>Material/Caract.</th>
						<th style={{width: colWidths.marca}}>Marca</th>
						<th style={{width: colWidths.conjunto}}>Conj.</th>
						<th style={{width: colWidths.fecha}}>Fecha</th>
						<th style={{width: colWidths.ingresa}}>Ing.</th>
						<th style={{width: colWidths.acciones}} className="col-acciones">Acc.</th>
					</tr>
				</thead>
				<tbody>
					{electricosPaginados.length === 0 ? (
						<tr><td colSpan="11" className="text-center">No hay datos</td></tr>
					) : electricosPaginados.map((comp, i) => (
						<tr key={comp.id_componente ?? i} className={editandoId === comp.id_componente ? 'table-warning' : ''}>
							{editandoId === comp.id_componente ? (
								<>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.pieza} onChange={(e) => actualizarCampo('pieza', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.categoria} onChange={(e) => actualizarCampo('categoria', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.uso} onChange={(e) => actualizarCampo('uso', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="number" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.cantidad} onChange={(e) => actualizarCampo('cantidad', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.unidad} onChange={(e) => actualizarCampo('unidad', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.material} onChange={(e) => actualizarCampo('material', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.marca} onChange={(e) => actualizarCampo('marca', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.conjunto} onChange={(e) => actualizarCampo('conjunto', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td>{comp.fecha_ingreso?.split("T")[0]}</td>
									<td>{comp.ingresa_iniciales || comp.ingresa}</td>
									<td className="col-acciones">
										<div className="btn-group-h">
											<button className="btn btn-success btn-sm btn-icon" onClick={guardarEdicion} disabled={guardando}>{guardando ? '...' : '✓'}</button>
											<button className="btn btn-secondary btn-sm btn-icon" onClick={cancelarEdicion} disabled={guardando}>✕</button>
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
									<td>{comp.marca}</td>
									<td>{comp.conjunto}</td>
									<td>{comp.fecha_ingreso?.split("T")[0]}</td>
									<td>{comp.ingresa_iniciales || comp.ingresa}</td>
									<td className="col-acciones">
										<div className="btn-group-h">
											<button className="btn btn-info btn-sm btn-icon" onClick={() => iniciarEdicion(comp)} disabled={editandoId !== null} title="Editar">✎</button>
											<button className="btn btn-danger btn-sm btn-icon" onClick={() => eliminarElectrico(comp.id_componente, onDeleteSuccess)} disabled={editandoId !== null} title="Eliminar">🗑</button>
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

export default TablaElectrico;