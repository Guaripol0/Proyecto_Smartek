import React from "react";

const TablaPMT = ({ pmtPaginados, editarDatos, eliminarPMT, onDeleteSuccess, reverseSort, setReverseSort }) => {

	return (
		<table className="table table-bordered table-sm">
			<thead>
				<tr>
					<th>Marca</th>
					<th>Plano</th>
					<th>Material</th>
					<th>Proceso</th>
					<th>Caracteristicas</th>
					<th>Largo</th>
					<th>Requerido</th>
					<th>Conjunto</th>
					<th>Fecha ingreso</th>
					<th>Ingresa</th>
					<th>
						<span>Listo</span>
						<button
							type="button"
							className="btn btn-sm btn-light p-1 ms-1"
							style={{ width: "24px", height: "24px" }}
							onClick={() => setReverseSort(prev => !prev)}
							title="Ordenar por estado"
						>
							<i className={reverseSort ? "bi bi-caret-down-fill" : "bi bi-caret-up-fill"}></i>
						</button>
					</th>
					<th>Acciones</th>
				</tr>
			</thead>
			<tbody>
				{pmtPaginados.length === 0 ? (
					<tr>
						<td colSpan="12" className="text-center">No hay datos registrados</td>
					</tr>
				) : (
					pmtPaginados.map((pmt, i) => (
						<tr key={i}>
							<td>{pmt.marca}</td>
							<td>{pmt.plano}</td>
							<td>{pmt.material}</td>
							<td>{pmt.proceso}</td>
							<td>{pmt.caracteristicas}</td>
							<td>{pmt.largo}</td>
							<td>{pmt.requerido}</td>
							<td>{pmt.conjunto}</td>
							<td>{pmt.fecha_ingreso?.split("T")[0]}</td>
							<td>{pmt.ingresa}</td>
							<td className="text-center">
								<i className={pmt.listo ? "bi bi-check-lg text-success fw-bold" : "bi bi-x-lg text-danger"}></i>
							</td>
							<td className="d-flex gap-1 justify-content-center">
								<button className="btn btn-info btn-sm" onClick={() => editarDatos(pmt)}>Editar</button>
								<button className="btn btn-danger btn-sm" onClick={() => eliminarPMT(pmt.id_pmt, onDeleteSuccess)}>Eliminar</button>
							</td>
						</tr>
					))
				)}
			</tbody>
		</table>
	);
};

export default TablaPMT;
