import React, { useState } from "react";
import { api } from "../../../context/api";
import Swal from "sweetalert2";

const ESTADOS_BLOQUEADOS = ["compra incompleta", "comprado", "recibido parcial", "recibido completo"];
const ESTADO_EN_COTIZACION = "en cotización";
const getEstadoCompra = (item) => String(item?.estado_compra || "sin cotizar").trim().toLowerCase();
const estaBloqueado = (item) => ESTADOS_BLOQUEADOS.includes(getEstadoCompra(item));
const estaEnCotizacion = (item) => getEstadoCompra(item) === ESTADO_EN_COTIZACION;

const getRowClass = (item, editandoId, idField) => {
  if (editandoId === item[idField]) return 'table-warning';
  if (estaBloqueado(item)) return 'table-secondary';
  if (estaEnCotizacion(item)) return 'table-info';
  return '';
};

const TablaPMT = ({ pmtPaginados, eliminarPMT, onDeleteSuccess }) => {
	const [editandoId, setEditandoId] = useState(null);
	const [datosEdicion, setDatosEdicion] = useState({});
	const [guardando, setGuardando] = useState(false);
	const [editandoBloqueado, setEditandoBloqueado] = useState(false);

	const iniciarEdicion = (pmt, bloqueado = false) => {
		setEditandoId(pmt.id_pmt);
		setEditandoBloqueado(bloqueado);
		setDatosEdicion({
			marca: pmt.marca || '', conjunto: pmt.conjunto || '', plano: pmt.plano || '',
			material: pmt.material || '', proceso: pmt.proceso || '', caracteristicas: pmt.caracteristicas || '',
			largo: pmt.largo || '', requerido: pmt.requerido || '', comentario: pmt.comentario || '', peso: pmt.peso || ''
		});
	};

	const cancelarEdicion = () => { setEditandoId(null); setDatosEdicion({}); setEditandoBloqueado(false); };

	const actualizarCampo = (campo, valor) => setDatosEdicion(prev => ({ ...prev, [campo]: valor }));

	const guardarEdicion = async () => {
		if (!editandoBloqueado) {
			const material = datosEdicion.material?.trim().toUpperCase();
			if (material !== 'F' && material !== 'M' && material !== 'L') {
				Swal.fire({ icon: 'error', title: 'Material inválido', text: 'Solo se permiten F, M o L' });
				return;
			}
		}
		setGuardando(true);
		try {
			let payload;
			if (editandoBloqueado) {
				payload = {
					conjunto: datosEdicion.conjunto,
					comentario: datosEdicion.comentario?.trim() || null
				};
			} else {
				const material = datosEdicion.material?.trim().toUpperCase();
				const pesoStr = datosEdicion.peso?.toString().trim();
				const peso = pesoStr ? Number(pesoStr.replace(",", ".")) : null;
				payload = { ...datosEdicion, material, comentario: datosEdicion.comentario?.trim() || null, peso };
			}
			await api.put(`/listado/pmt/update/${editandoId}`, payload);
			Swal.fire({ icon: 'success', title: 'PMT actualizado', timer: 1200, showConfirmButton: false });
			setEditandoId(null); setDatosEdicion({}); setEditandoBloqueado(false);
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
		<>
		<div className="d-flex ms-3 gap-3 align-items-center mb-2 flex-wrap" style={{ fontSize: "0.75rem" }}>
			<span className="text-muted">Leyenda:</span>
			<span className="d-flex align-items-center gap-1">
				<span style={{ display:"inline-block", width:12, height:12, backgroundColor:"#adb5bd", borderRadius:2 }}></span>
				Comprado / en recepción
			</span>
			<span className="d-flex align-items-center gap-1">
				<span style={{ display:"inline-block", width:12, height:12, backgroundColor:"#0dcaf0", borderRadius:2, opacity:0.6 }}></span>
				En cotización
			</span>
		</div>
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
						<tr key={pmt.id_pmt ?? i} className={getRowClass(pmt, editandoId, 'id_pmt')}>
							{editandoId === pmt.id_pmt ? (
								<>
									<td>{editandoBloqueado ? pmt.marca : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.marca} onChange={(e) => actualizarCampo('marca', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.conjunto} onChange={(e) => actualizarCampo('conjunto', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td>{editandoBloqueado ? pmt.plano : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.plano} onChange={(e) => actualizarCampo('plano', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td>{editandoBloqueado ? pmt.material : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.material} onChange={(e) => actualizarCampo('material', e.target.value)} onKeyDown={handleKeyDown} maxLength={1} />}</td>
									<td>{editandoBloqueado ? pmt.proceso : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.proceso} onChange={(e) => actualizarCampo('proceso', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td>{editandoBloqueado ? pmt.caracteristicas : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.caracteristicas} onChange={(e) => actualizarCampo('caracteristicas', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td>{editandoBloqueado ? pmt.largo : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.largo} onChange={(e) => actualizarCampo('largo', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td>{editandoBloqueado ? pmt.requerido : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.requerido} onChange={(e) => actualizarCampo('requerido', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.comentario} onChange={(e) => actualizarCampo('comentario', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td>{editandoBloqueado ? pmt.peso : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.peso} onChange={(e) => actualizarCampo('peso', e.target.value)} onKeyDown={handleKeyDown} />}</td>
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
											<button className="btn btn-info btn-sm btn-icon" title="Editar"
												disabled={editandoId !== null}
												onClick={async () => {
													if (estaEnCotizacion(pmt)) {
														const r = await Swal.fire({ icon:"info", title:"Ítem en cotización", html:`Este ítem está siendo cotizado.<br>Si necesita editarlo, <b>notifique al supervisor</b> antes de continuar.`, showCancelButton:true, confirmButtonText:"Sí, editar", cancelButtonText:"Cancelar" });
														if (!r.isConfirmed) return;
													}
													if (estaBloqueado(pmt)) {
														const r = await Swal.fire({ icon:"warning", title:"Ítem comprado", html:`Este ítem ya fue comprado.<br>Solo se permite modificar el <b>conjunto</b> y el <b>comentario</b>.`, showCancelButton:true, confirmButtonText:"Sí, editar", cancelButtonText:"Cancelar" });
														if (!r.isConfirmed) return;
														iniciarEdicion(pmt, true);
														return;
													}
													iniciarEdicion(pmt);
												}}
											>✎</button>
											<button className="btn btn-danger btn-sm btn-icon" title="Eliminar"
												disabled={editandoId !== null || estaBloqueado(pmt)}
												onClick={async () => {
													if (estaEnCotizacion(pmt)) {
														const r = await Swal.fire({ icon:"info", title:"Ítem en cotización", html:`Este ítem está siendo cotizado.<br>Si necesita eliminarlo, <b>notifique al supervisor</b> antes de continuar.`, showCancelButton:true, confirmButtonText:"Sí, eliminar", cancelButtonText:"Cancelar" });
														if (!r.isConfirmed) return;
													}
													eliminarPMT(pmt.id_pmt, onDeleteSuccess);
												}}
											>🗑</button>
										</div>
									</td>
								</>
							)}
						</tr>
					))}
				</tbody>
			</table>
		</div>
		</>
	);
};

export default TablaPMT;