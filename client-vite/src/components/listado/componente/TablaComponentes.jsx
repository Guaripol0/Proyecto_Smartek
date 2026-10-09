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


const TablaComponentes = ({ componentesPaginados, eliminarComponente, onDeleteSuccess }) => {
	const [editandoId, setEditandoId] = useState(null);
	const [datosEdicion, setDatosEdicion] = useState({});
	const [guardando, setGuardando] = useState(false);
	const [editandoBloqueado, setEditandoBloqueado] = useState(false);

	const iniciarEdicion = (comp, bloqueado = false) => {
		setEditandoId(comp.id_componente);
		setEditandoBloqueado(bloqueado);
		setDatosEdicion({
			pieza: comp.pieza || '', categoria: comp.categoria || '', uso: comp.uso || '',
			cantidad: comp.cantidad || '', unidad: comp.unidad || '', material: comp.material || '',
			marca: comp.marca || '', conjunto: comp.conjunto || '', plano: comp.plano || ''
		});
	};

	const cancelarEdicion = () => { setEditandoId(null); setDatosEdicion({}); setEditandoBloqueado(false); };

	const actualizarCampo = (campo, valor) => setDatosEdicion(prev => ({ ...prev, [campo]: valor }));

	const guardarEdicion = async () => {
		setGuardando(true);
		try {
			const payload = editandoBloqueado
				? { conjunto: datosEdicion.conjunto }
				: datosEdicion;
			await api.put(`/listado/componente/update/${editandoId}`, payload);
			Swal.fire({ icon: 'success', title: 'Componente actualizado', timer: 1200, showConfirmButton: false });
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

	const inputStyle = { padding: '2px 4px', fontSize: '0.75rem', minWidth: '30px' };

	const colWidths = {
		pieza: '5%', categoria: '10%', uso: '9%', cantidad: '35px', unidad: '35px',
		material: '25%', marca: '8%', conjunto: '5%', plano: '5%', fecha: '55px', ingresa: '30px', acciones: '48px'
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
						<th style={{width: colWidths.pieza}}>Pieza</th>
						<th style={{width: colWidths.categoria}}>Categoría</th>
						<th style={{width: colWidths.uso}}>Uso</th>
						<th style={{width: colWidths.cantidad}}>Cant.</th>
						<th style={{width: colWidths.unidad}}>Unidad</th>
						<th style={{width: colWidths.material}}>Material/Caract.</th>
						<th style={{width: colWidths.marca}}>Marca</th>
						<th style={{width: colWidths.conjunto}}>Conj.</th>
						<th style={{width: colWidths.plano}}>Plano</th>
						<th style={{width: colWidths.fecha}}>Fecha</th>
						<th style={{width: colWidths.ingresa}}>Ing.</th>
						<th style={{width: colWidths.acciones}} className="col-acciones">Acc.</th>
					</tr>
				</thead>
				<tbody>
					{componentesPaginados.length === 0 ? (
						<tr><td colSpan="12" className="text-center">No hay datos</td></tr>
					) : componentesPaginados.map((comp, i) => (
						<tr key={comp.id_componente ?? i} className={getRowClass(comp, editandoId, 'id_componente')}>
							{editandoId === comp.id_componente ? (
								<>
									<td>{editandoBloqueado ? comp.pieza : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.pieza} onChange={(e) => actualizarCampo('pieza', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td>{editandoBloqueado ? comp.categoria : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.categoria} onChange={(e) => actualizarCampo('categoria', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td>{editandoBloqueado ? comp.uso : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.uso} onChange={(e) => actualizarCampo('uso', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td>{editandoBloqueado ? comp.cantidad : <input type="number" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.cantidad} onChange={(e) => actualizarCampo('cantidad', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td>{editandoBloqueado ? comp.unidad : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.unidad} onChange={(e) => actualizarCampo('unidad', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td>{editandoBloqueado ? comp.material : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.material} onChange={(e) => actualizarCampo('material', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td>{editandoBloqueado ? comp.marca : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.marca} onChange={(e) => actualizarCampo('marca', e.target.value)} onKeyDown={handleKeyDown} />}</td>
									<td><input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.conjunto} onChange={(e) => actualizarCampo('conjunto', e.target.value)} onKeyDown={handleKeyDown} /></td>
									<td>{editandoBloqueado ? comp.plano : <input type="text" className="form-control form-control-sm" style={inputStyle} value={datosEdicion.plano} onChange={(e) => actualizarCampo('plano', e.target.value)} onKeyDown={handleKeyDown} />}</td>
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
									<td>{comp.plano}</td>
									<td>{comp.fecha_ingreso?.split("T")[0]}</td>
									<td>{comp.ingresa_iniciales || comp.ingresa}</td>
									<td className="col-acciones">
										<div className="btn-group-h">
											<button className="btn btn-info btn-sm btn-icon" title="Editar"
												disabled={editandoId !== null}
												onClick={async () => {
													if (estaEnCotizacion(comp)) {
														const r = await Swal.fire({ icon:"info", title:"Ítem en cotización", html:`Este ítem está siendo cotizado.<br>Si necesita editarlo, <b>notifique al supervisor</b> antes de continuar.`, showCancelButton:true, confirmButtonText:"Sí, editar", cancelButtonText:"Cancelar" });
														if (!r.isConfirmed) return;
													}
													if (estaBloqueado(comp)) {
														const r = await Swal.fire({ icon:"warning", title:"Ítem comprado", html:`Este ítem ya fue comprado.<br>Solo se permite modificar el <b>conjunto</b>.`, showCancelButton:true, confirmButtonText:"Sí, editar conjunto", cancelButtonText:"Cancelar" });
														if (!r.isConfirmed) return;
														iniciarEdicion(comp, true);
														return;
													}
													iniciarEdicion(comp);
												}}
											>✎</button>
											<button className="btn btn-danger btn-sm btn-icon" title="Eliminar"
												disabled={editandoId !== null || estaBloqueado(comp)}
												onClick={async () => {
													if (estaEnCotizacion(comp)) {
														const r = await Swal.fire({ icon:"info", title:"Ítem en cotización", html:`Este ítem está siendo cotizado.<br>Si necesita eliminarlo, <b>notifique al supervisor</b> antes de continuar.`, showCancelButton:true, confirmButtonText:"Sí, eliminar", cancelButtonText:"Cancelar" });
														if (!r.isConfirmed) return;
													}
													eliminarComponente(comp.id_componente, onDeleteSuccess);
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

export default TablaComponentes;