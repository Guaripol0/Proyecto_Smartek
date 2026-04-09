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

const TablaPernos = ({ pernosPaginados, eliminarPernos, onDeleteSuccess }) => {
	const [editandoId, setEditandoId] = useState(null);
	const [datosEdicion, setDatosEdicion] = useState({});
	const [guardando, setGuardando] = useState(false);

	const iniciarEdicion = (perno) => {
		setEditandoId(perno.id_pernos);
		setDatosEdicion({
			descripcion: perno.descripcion || '', tipo: perno.tipo || '',
			longitud: perno.longitud || '', cantidad: perno.cantidad || '', calidad: perno.calidad || ''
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

	const handleKeyDown = (e) => {
		if (e.key === 'Enter') { e.preventDefault(); guardarEdicion(); }
		else if (e.key === 'Escape') { cancelarEdicion(); }
	};

	const inputStyle = { padding: '2px 4px', fontSize: '0.8rem', minWidth: '40px' };

	const colWidths = {
		descripcion: '32%', tipo: '14%', longitud: '10%',
		cantidad: '8%', calidad: '12%', fecha: '10%', ingresa: '6%', acciones: '48px'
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
						<th style={{width: colWidths.descripcion}}>Descripción</th>
						<th style={{width: colWidths.tipo}}>Tipo</th>
						<th style={{width: colWidths.longitud}}>Longitud</th>
						<th style={{width: colWidths.cantidad}}>Cantidad</th>
						<th style={{width: colWidths.calidad}}>Calidad</th>
						<th style={{width: colWidths.fecha}}>Fecha</th>
						<th style={{width: colWidths.ingresa}}>Ingresa</th>
						<th style={{width: colWidths.acciones}} className="col-acciones">Acc.</th>
					</tr>
				</thead>
				<tbody>
					{pernosPaginados.length === 0 ? (
						<tr><td colSpan="8" className="text-center">No hay datos</td></tr>
					) : pernosPaginados.map((perno, i) => (
						<tr key={perno.id_pernos ?? i} className={getRowClass(perno, editandoId, 'id_pernos')}>
							{editandoId === perno.id_pernos ? (
								<>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.descripcion} onChange={(e) => actualizarCampo('descripcion', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.tipo} onChange={(e) => actualizarCampo('tipo', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="number" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.longitud} onChange={(e) => actualizarCampo('longitud', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="number" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.cantidad} onChange={(e) => actualizarCampo('cantidad', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.calidad} onChange={(e) => actualizarCampo('calidad', e.target.value)} onKeyDown={handleKeyDown} /></td>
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
									<td>{perno.fecha_ingreso?.split("T")[0]}</td>
									<td>{perno.ingresa_iniciales || perno.ingresa}</td>
									<td className="col-acciones">
										<div className="btn-group-h">
											<button className="btn btn-info btn-sm btn-icon" title="Editar"
												disabled={editandoId !== null || estaBloqueado(perno)}
												onClick={async () => {
													if (estaEnCotizacion(perno)) {
														const r = await Swal.fire({ icon:"info", title:"Ítem en cotización", html:`Este ítem está siendo cotizado.<br>Si necesita editarlo, <b>notifique al supervisor</b> antes de continuar.`, showCancelButton:true, confirmButtonText:"Sí, editar", cancelButtonText:"Cancelar" });
														if (!r.isConfirmed) return;
													}
													iniciarEdicion(perno);
												}}
											>✎</button>
											<button className="btn btn-danger btn-sm btn-icon" title="Eliminar"
												disabled={editandoId !== null || estaBloqueado(perno)}
												onClick={async () => {
													if (estaEnCotizacion(perno)) {
														const r = await Swal.fire({ icon:"info", title:"Ítem en cotización", html:`Este ítem está siendo cotizado.<br>Si necesita eliminarlo, <b>notifique al supervisor</b> antes de continuar.`, showCancelButton:true, confirmButtonText:"Sí, eliminar", cancelButtonText:"Cancelar" });
														if (!r.isConfirmed) return;
													}
													eliminarPernos(perno.id_pernos, onDeleteSuccess);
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

export default TablaPernos;