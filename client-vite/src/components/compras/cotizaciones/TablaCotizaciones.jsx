import React, { useMemo, useState } from "react";


const TablaCotizaciones = ({ loading = false, cubicacion = [], rows = [] }) => {
	const [filtroTipo, setFiltroTipo] = useState("TODOS");
	const [busqueda, setBusqueda] = useState("");

	const filtrados = useMemo(() => {
		const q = busqueda.trim().toLowerCase();
		return rows.filter((r) => {
			const pasaTipo = filtroTipo === "TODOS" || r.tipo === filtroTipo;
			const texto =
				`${r.tipo} ${r.ot} ${r.equipo} ${r.conjunto} ${r.detalle} ${r.mat_o_caract} ${r.cat_o_tipo} ${r.cantidad} ${r.extra}`.toLowerCase();
			const pasaTexto = !q || texto.includes(q);
			return pasaTipo && pasaTexto;
		});
	}, [rows, filtroTipo, busqueda]);

	return (
		<div>
			<div className="border rounded mt-3">
				<div className="row my-3">
				<div className="col-md-8 offset-md-2">
				<div className="d-flex gap-2 align-items-center">
					<label className="me-2">Filtrar por tipo:</label>
					<select
						className="form-select form-select-sm"
						style={{ width: 180 }}
						value={filtroTipo}
						onChange={(e) => setFiltroTipo(e.target.value)}
					>
						<option value="TODOS">Todos</option>
						<option value="PMT">PMT</option>
						<option value="Componente">Componentes</option>
						<option value="Perno">Pernos</option>
					</select>

					<input
						className="form-control form-control-sm"
						style={{ maxWidth: 320 }}
						placeholder="Buscar en la tabla…"
						value={busqueda}
						onChange={(e) => setBusqueda(e.target.value)}
					/>
				</div>

				</div>
				</div>
				<div className="table-wrap">
					{loading ? (
						<div className="text-center my-3">Cargando materiales…</div>
					) : filtrados.length === 0 ? (
						<div className="text-center my-3">Sin materiales para mostrar</div>
					) : (
						<table className="table table-sm table-bordered table-wide">
							<thead>
								<tr>
									<th className="text-center">Tipo</th>
									<th>OT</th>
									<th>Equipo</th>
									<th>Conjunto</th>
									<th>Detalle</th>
									<th>Material / Característica</th>
									<th>Categoría / Tipo</th>

									<th className="text-end">Cantidad</th>
									<th>Extra</th>
								</tr>
							</thead>
							<tbody>
								{filtrados.map((r, i) => (
									<tr key={i}>
										<td className="text-center">{r.tipo}</td>
										<td>{r.ot}</td>
										<td>{r.equipo}</td>
										<td>{r.conjunto}</td>
										<td>{r.detalle}</td>
										<td>{r.mat_o_caract}</td>
										<td>{r.cat_o_tipo}</td>
										<td className="text-end">{r.cantidad}</td>
										<td>{r.extra}</td>
									</tr>
								))}
							</tbody>
						</table>
					)}
				</div>
			</div>
		</div>
	);
};

export default TablaCotizaciones;
