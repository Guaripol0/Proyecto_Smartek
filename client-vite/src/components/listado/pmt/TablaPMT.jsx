import React, { useState } from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const TablaPMT = ({ pmtPaginados, eliminarPMT, onDeleteSuccess }) => {
	const [editandoId, setEditandoId] = useState(null);
	const [datosEdicion, setDatosEdicion] = useState({});
	const [guardando, setGuardando] = useState(false);

	const iniciarEdicion = (pmt) => {
		setEditandoId(pmt.id_pmt);
		setDatosEdicion({
			marca: pmt.marca || '', conjunto: pmt.conjunto || '', plano: pmt.plano || '',
			material: pmt.material || '', proceso: pmt.proceso || '', caracteristicas: pmt.caracteristicas || '',
			largo: pmt.largo || '', requerido: pmt.requerido || '', comentario: pmt.comentario || '', peso: pmt.peso || ''
		});
	};

	const cancelarEdicion = () => { setEditandoId(null); setDatosEdicion({}); };

	const actualizarCampo = (campo, valor) => setDatosEdicion(prev => ({ ...prev, [campo]: valor }));

	const guardarEdicion = async () => {
		const material = datosEdicion.material?.trim().toUpperCase();
		if (material !== 'F' && material !== 'M' && material !== 'L') {
			Swal.fire({ icon: 'error', title: 'Material inválido', text: 'Solo se permiten F, M o L' });
			return;
		}
		setGuardando(true);
		try {
			const pesoStr = datosEdicion.peso?.toString().trim();
			const peso = pesoStr ? Number(pesoStr.replace(",", ".")) : null;
			await api.put(`/listado/pmt/update/${editandoId}`, { ...datosEdicion, material, comentario: datosEdicion.comentario?.trim() || null, peso });
			Swal.fire({ icon: 'success', title: 'PMT actualizado', timer: 1200, showConfirmButton: false });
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

	const inputStyle = { padding: '2px 4px', fontSize: '0.75rem', minWidth: '25px' };

	const colWidths = {
		marca: '50px', conjunto: '55px', plano: '45px', material: '30px', proceso: '75px',
		caracteristicas: '18%', largo: '55px', requerido: '35px', comentario: '15%',
		peso: '40px', fecha: '68px', ingresa: '35px', listo: '30px', acciones: '55px'
	};

	return (
		<div className="table-compact-wrap">
			<table className="table table-bordered table-sm table-compact">
				<thead>
					<tr>
						<th style={{width: colWidths.marca}}>Marca</th>
						<th style={{width: colWidths.conjunto}}>Conj.</th>
						<th style={{width: colWidths.plano}}>Plano</th>
						<th style={{width: colWidths.material}}>Mat.</th>
						<th style={{width: colWidths.proceso}}>Proceso</th>
						<th style={{width: colWidths.caracteristicas}}>Características</th>
						<th style={{width: colWidths.largo}}>Largo</th>
						<th style={{width: colWidths.requerido}}>Req.</th>
						<th style={{width: colWidths.comentario}}>Comentario</th>
						<th style={{width: colWidths.peso}}>Peso</th>
						<th style={{width: colWidths.fecha}}>Fecha</th>
						<th style={{width: colWidths.ingresa}}>Ing.</th>
						<th style={{width: colWidths.listo}}>✓</th>
						<th style={{width: colWidths.acciones}} className="col-acciones">Acc.</th>
					</tr>
				</thead>
				<tbody>
					{pmtPaginados.length === 0 ? (
						<tr><td colSpan="14" className="text-center">No hay datos registrados</td></tr>
					) : pmtPaginados.map((pmt, i) => (
						<tr key={pmt.id_pmt ?? i} className={editandoId === pmt.id_pmt ? 'table-warning' : ''}>
							{editandoId === pmt.id_pmt ? (
								<>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.marca} onChange={(e) => actualizarCampo('marca', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.conjunto} onChange={(e) => actualizarCampo('conjunto', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.plano} onChange={(e) => actualizarCampo('plano', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.material} onChange={(e) => actualizarCampo('material', e.target.value)} onKeyDown={handleKeyDown} maxLength={1} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.proceso} onChange={(e) => actualizarCampo('proceso', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.caracteristicas} onChange={(e) => actualizarCampo('caracteristicas', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.largo} onChange={(e) => actualizarCampo('largo', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.requerido} onChange={(e) => actualizarCampo('requerido', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.comentario} onChange={(e) => actualizarCampo('comentario', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.peso} onChange={(e) => actualizarCampo('peso', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td>{pmt.fecha_ingreso?.split("T")[0]}</td>
									<td>{pmt.ingresa_iniciales || pmt.ingresa}</td>
									<td className="text-center"><i className={pmt.listo ? "bi bi-check-lg text-success fw-bold" : "bi bi-x-lg text-danger"}></i></td>
									<td className="col-acciones">
										<div className="btn-group-h">
											<button className="btn btn-success btn-sm btn-icon" onClick={guardarEdicion} disabled={guardando}>{guardando ? '...' : '✓'}</button>
											<button className="btn btn-secondary btn-sm btn-icon" onClick={cancelarEdicion} disabled={guardando}>✕</button>
										</div>
									</td>
								</>
							) : (
								<>
									<td>{pmt.marca}</td>
									<td>{pmt.conjunto}</td>
									<td>{pmt.plano}</td>
									<td>{pmt.material}</td>
									<td>{pmt.proceso}</td>
									<td>{pmt.caracteristicas}</td>
									<td>{pmt.largo}</td>
									<td>{pmt.requerido}</td>
									<td>{pmt.comentario}</td>
									<td>{pmt.peso}</td>
									<td>{pmt.fecha_ingreso?.split("T")[0]}</td>
									<td>{pmt.ingresa_iniciales || pmt.ingresa}</td>
									<td className="text-center"><i className={pmt.listo ? "bi bi-check-lg text-success fw-bold" : "bi bi-x-lg text-danger"}></i></td>
									<td className="col-acciones">
										<div className="btn-group-h">
											<button className="btn btn-info btn-sm btn-icon" onClick={() => iniciarEdicion(pmt)} disabled={editandoId !== null} title="Editar">✎</button>
											<button className="btn btn-danger btn-sm btn-icon" onClick={() => eliminarPMT(pmt.id_pmt, onDeleteSuccess)} disabled={editandoId !== null} title="Eliminar">🗑</button>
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

export default TablaPMT;