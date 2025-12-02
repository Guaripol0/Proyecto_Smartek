import React from "react";

const TablaComponentes = ({ componentesPaginados , editarDatos, eliminarComponente, onDeleteSuccess}) => {
	return (
		<div className="table-wrap">
			<table className="table table-bordered table-sm table-wide">
				<thead>
					<tr>
						<th>Pieza</th>
						<th>Categoría</th>
						<th>Uso</th>
						<th>Cantidad</th>
						<th>Unidad</th>
						<th>Material</th>
						<th>Conjunto</th>
						<th>Fecha Ingreso</th>
						<th>Ingresa</th>
						<th>Acciones</th>
					</tr>
				</thead>
				<tbody>
					{componentesPaginados.length === 0 ? (
						<tr>
							<td colSpan="10" className="text-center">No hay datos</td>
						</tr>
					) : (
						componentesPaginados.map((comp, i) => (
							<tr key={i}>
								<td>{comp.pieza}</td>
								<td>{comp.categoria}</td>
								<td>{comp.uso}</td>
								<td>{comp.cantidad}</td>
								<td>{comp.unidad}</td>
								<td>{comp.material}</td>
								<td>{comp.conjunto}</td>
								<td>{comp.fecha_ingreso?.split("T")[0]}</td>
								<td>{comp.ingresa_iniciales || comp.ingresa}</td>
								<td style={{ width: "150px", whiteSpace: "nowrap" }}>
									<button className="btn btn-info btn-sm me-1" onClick={() => editarDatos(comp)}>Editar</button>
									<button className="btn btn-danger btn-sm" onClick={() => eliminarComponente(comp.id_componente, onDeleteSuccess)}>Eliminar</button>
								</td>
							</tr>
						))
					)}
				</tbody>
			</table>
		</div>
	);
};


export default TablaComponentes;