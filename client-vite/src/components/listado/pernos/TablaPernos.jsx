import React from "react";

const TablaPernos = ({ pernosPaginados, editarDatos, eliminarPernos, onDeleteSuccess}) => {
	return(
		<div className="table-wrap">
			<table className="table table-bordered table-sm table-wide">
				<thead>
					<tr>
						<th>Descripcion</th>
						<th>Tipo</th>
						<th>Longitud</th>
						<th>Cantidad</th>
						<th>Calidad</th>
						<th>Fecha Ingreso</th>
						<th>Ingresa</th>
						<th>Acciones</th>
					</tr>
				</thead>
				<tbody>
					{pernosPaginados.length ===0?(
						<tr>
							<td colSpan="9" className="text-center">No hay datos</td>
						</tr>
					):(
						pernosPaginados.map((perno, i)=>(
						<tr key={i}>
							<td>{perno.descripcion}</td>
							<td>{perno.tipo}</td>
							<td>{perno.longitud}</td>
							<td>{perno.cantidad}</td>
							<td>{perno.calidad}</td>
							<td>{perno.fecha_ingreso?.split("T")[0]}</td>
							<td>{perno.ingresa_iniciales || perno.ingresa}</td>
							<td style={{ width: "150px", whiteSpace: "nowrap" }}>
									<button className="btn btn-info btn-sm me-1" onClick={() => editarDatos(perno)}>Editar</button>
									<button className="btn btn-danger btn-sm" onClick={() => eliminarPernos(perno.id_pernos, onDeleteSuccess)}>Eliminar</button>
							</td>
						</tr>
						))
					)}
				</tbody>
			</table>
		</div>
	);
};

export default TablaPernos;