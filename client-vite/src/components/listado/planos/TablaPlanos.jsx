import React from "react";

const TablaPlanos = ({planosPaginados, editarDatos, eliminarPlano, onDeleteSuccess}) => {
	return (
		<div className="table-wrap">
			<table className="table table-bordered table-sm table-wide">
				<thead>
					<tr>
						<th>Plano</th>
						<th>Área</th>
						<th>Componente</th>
						<th>Conjunto</th>
						<th>Descripción</th>
						<th>Fecha Ingreso</th>
						<th>Ingresa</th>
						<th>Acciones</th>
					</tr>
				</thead>
				<tbody>
					{planosPaginados.length === 0 ? (
						<tr>
							<td colSpan="8" className="text-center">No hay datos</td>
						</tr>
					):(
						planosPaginados.map((plano, i)=>(
							<tr key={i}>
								<td>{plano.plano}</td>
								<td>{plano.area}</td>
								<td>{plano.componente}</td>
								<td>{plano.conjunto}</td>
								<td>{plano.descripcion}</td>
								<td>{plano.fecha_ingreso?.split("T")[0]}</td>
								<td>{plano.ingresa_iniciales || plano.ingresa}</td>
								<td style={{ width: "150px", whiteSpace: "nowrap" }}>
									<button className="btn btn-info btn-sm me-1" onClick={() => editarDatos(plano)}>Editar</button>
									<button className="btn btn-danger btn-sm" onClick={() => eliminarPlano(plano.id_plano, onDeleteSuccess)}>Eliminar</button>
								</td>
							</tr>
						))
					)}
				</tbody>
			</table>
		</div>
	)
}

export default TablaPlanos;