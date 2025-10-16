import React from "react";
import { useNavigate } from "react-router-dom";

const TablaEquipo = ({ equipoList, editarDatos, eliminarDatos, esAdmin }) => {
	const navigate = useNavigate();
	const fmt = (n) => (n == null ? "" : Number(n).toLocaleString("es-CL"));

	return (
		<div className="table-responsive-md">
			<table className="table table-bordered table-sm">
				<thead>
					<tr>
						<th>Nro Equipo</th>
						<th>Nombre Equipo</th>
						<th>Presupuesto</th>
						<th>Costo</th>
						<th style={{ width: '220px' }}>Acciones</th>
					</tr>
				</thead>
				<tbody>
					{equipoList.length === 0 ? (
						<tr>
							<td colSpan="5" className="text-center">No hay equipos resgistrado para esta OT</td>
						</tr>
					) : (
						equipoList.map((equipo, i) => (
							<tr key={i}>
								<td>{equipo.nro_equipo}</td>
								<td>{equipo.nombre_equipo}</td>
								<td>${fmt(equipo.presupuesto)}</td>
								<td>${fmt(equipo.costo)}</td>
								<td className="d-flex gap-1 justify-content-center">
									{esAdmin && (<>
										<button className="btn btn-info btn-sm" onClick={() => editarDatos(equipo)}>Editar</button>
										<button className="btn btn-danger btn-sm" onClick={() => eliminarDatos(equipo)}>Eliminar</button></>
									)}
									<button
										className="btn btn-secondary btn-sm"
										onClick={() => navigate(`/listado/${equipo.id_ot}/${equipo.id_equipo}`)}
									>
										Listado
									</button>
								</td>
							</tr>
						))
					)}
				</tbody>
			</table>
		</div>
	);
};

export default TablaEquipo;