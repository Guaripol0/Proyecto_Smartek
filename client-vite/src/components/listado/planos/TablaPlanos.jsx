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
			plano: plano.plano || '', area: plano.area || '', componente: plano.componente || '',
			conjunto: plano.conjunto || '', descripcion: plano.descripcion || ''
		});
	};

	const cancelarEdicion = () => { setEditandoId(null); setDatosEdicion({}); };

	const actualizarCampo = (campo, valor) => setDatosEdicion(prev => ({ ...prev, [campo]: valor }));

	const guardarEdicion = async () => {
		const area = datosEdicion.area?.trim().toUpperCase();
		if (!AREAS_VALIDAS.includes(area)) {
			Swal.fire({ icon: 'warning', title: 'Área inválida', html: `Valores permitidos: <b>${AREAS_VALIDAS.join(", ")}</b>` });
			return;
		}
		setGuardando(true);
		try {
			await api.put(`/listado/planos/update/${editandoId}`, { ...datosEdicion, area });
			Swal.fire({ icon: 'success', title: 'Plano actualizado', timer: 1200, showConfirmButton: false });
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

	const inputStyle = { padding: '2px 4px', fontSize: '0.8rem', minWidth: '40px' };

	const colWidths = {
		plano: '10%', area: '8%', componente: '20%',
		conjunto: '10%', descripcion: '26%', fecha: '10%', ingresa: '8%', acciones: '48px'
	};

	return (
		<div className="table-compact-wrap">
			<table className="table table-bordered table-sm table-compact">
				<thead>
					<tr>
						<th style={{width: colWidths.plano}}>Plano</th>
						<th style={{width: colWidths.area}}>Área</th>
						<th style={{width: colWidths.componente}}>Componente</th>
						<th style={{width: colWidths.conjunto}}>Conjunto</th>
						<th style={{width: colWidths.descripcion}}>Descripción</th>
						<th style={{width: colWidths.fecha}}>Fecha</th>
						<th style={{width: colWidths.ingresa}}>Ingresa</th>
						<th style={{width: colWidths.acciones}} className="col-acciones">Acc.</th>
					</tr>
				</thead>
				<tbody>
					{planosPaginados.length === 0 ? (
						<tr><td colSpan="8" className="text-center">No hay datos</td></tr>
					) : planosPaginados.map((plano, i) => (
						<tr key={plano.id_plano ?? i} className={editandoId === plano.id_plano ? 'table-warning' : ''}>
							{editandoId === plano.id_plano ? (
								<>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.plano} onChange={(e) => actualizarCampo('plano', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td>
										<select className="form-select form-select-sm" style={{ padding: '2px 4px', fontSize: '0.8rem' }} value={datosEdicion.area?.toUpperCase() || ''} onChange={(e) => actualizarCampo('area', e.target.value)} onKeyDown={handleKeyDown}>
											<option value="">-</option>
											{AREAS_VALIDAS.map(a => <option key={a} value={a}>{a}</option>)}
										</select>
									</td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.componente} onChange={(e) => actualizarCampo('componente', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.conjunto} onChange={(e) => actualizarCampo('conjunto', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.descripcion} onChange={(e) => actualizarCampo('descripcion', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td>{plano.fecha_ingreso?.split("T")[0]}</td>
									<td>{plano.ingresa_iniciales || plano.ingresa}</td>
									<td className="col-acciones">
										<div className="btn-group-h">
											<button className="btn btn-success btn-sm btn-icon" onClick={guardarEdicion} disabled={guardando}>{guardando ? '...' : '✓'}</button>
											<button className="btn btn-secondary btn-sm btn-icon" onClick={cancelarEdicion} disabled={guardando}>✕</button>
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
									<td className="col-acciones">
										<div className="btn-group-h">
											<button className="btn btn-info btn-sm btn-icon" onClick={() => iniciarEdicion(plano)} disabled={editandoId !== null} title="Editar">✎</button>
											<button className="btn btn-danger btn-sm btn-icon" onClick={() => eliminarPlano(plano.id_plano, onDeleteSuccess)} disabled={editandoId !== null} title="Eliminar">🗑</button>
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

export default TablaPlanos;