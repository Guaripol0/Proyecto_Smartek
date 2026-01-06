import pool from "../db.js";

export const crearHH = async (req, res) => {
	const{
		id_equipo,
		cantidad,
		area,precio_unitario,
		mes_anio,
	} = req.body;

	if (!id_equipo || !cantidad || !area || !precio_unitario || !mes_anio){
		return res.status(400).send("Faltan datos requeridos");
	}

	const cant = Math.floor(Number(cantidad));
	const precio_unit = Math.floor(Number(precio_unitario));

	if(!Number.isFinite(cant) || cant <= 0){
		return res.status(400).send("Cantidad inválida");
	}
	if(!Number.isFinite(precio_unit) || precio_unit < 0){
		return res.status(400).send("Precio unitario inválido");
	}

	if(!/^\d{4}-\d{2}$/.test(mes_anio)){
		return res.status(400).send("Formato de mes/año inválido. Use YYYY-MM");
	}

	const precio_total = cant * precio_unit;

	const client = await pool.connect();

	try{
		await client.query("BEGIN");

		const { rows } = await client.query(
			`INSERT INTO hh (id_equipo, cantidad, area, precio_unitario, precio_total, mes_anio)
			VALUES ($1, $2, $3, $4, $5, $6)
			RETURNING id_hh, precio_total`,
			[id_equipo, cant, area, precio_unit, precio_total, mes_anio]
		);

		await client.query("COMMIT");
		res.status(201).json({
			id_hh: rows[0].id_hh,
			precio_total: rows[0].precio_total,
			mensaje: "Horas hombre registradas correctamente",
		});
	} catch (err){
		await client.query("ROLLBACK");
		console.error(err);
		res.status(500).send("Error al registrar horas hombre");
	} finally {
		client.release();
	}
};

export const listarHHPorEquipo = async (req, res) => {
	const { id_equipo } = req.params;
	const { page = 1, limit = 50 } = req.query;
	const offset = (page - 1) * limit;

	try {
		const { rows: data } = await pool.query(
			`SELECT
				h.id_hh,
				h.cantidad,
				h.area,
				h.precio_unitario,
				h.precio_total,
				h.mes_anio,
				h.created_at,
				e.nro_equipo || ' - ' || e.nombre_equipo AS equipo
			FROM hh h
			JOIN equipo e ON e.id_equipo = h.id_equipo
			WHERE h.id_equipo = $1
			ORDER BY h.mes_anio DESC, h.created_at DESC
			LIMIT $2 OFFSET $3`,
			[id_equipo, limit, offset]
		);

		const { rows: [{ total }] } = await pool.query(
			`SELECT COUNT(*)::int AS total FROM hh WHERE id_equipo = $1`,
			[id_equipo]
		);

		res.json({
			data,
			total,
			page: Number(page),
			totalPages: Math.ceil(total / limit),
		});
	} catch (err) {
		console.error(err);
		res.status(500).send("Error al listar horas hombre");
	}
};

export const listarHHPorOT = async (req, res) => {
  const { id_ot } = req.params;
  const { page = 1, limit = 50 } = req.query;
  const offset = (page - 1) * limit;

  try {
    const { rows: data } = await pool.query(
      `SELECT 
        h.id_hh,
        h.cantidad,
        h.area,
        h.precio_unitario,
        h.precio_total,
        h.mes_anio,
        h.created_at,
        e.nro_equipo || ' - ' || e.nombre_equipo AS equipo,
        e.id_equipo
       FROM hh h
       JOIN equipo e ON e.id_equipo = h.id_equipo
       WHERE e.id_ot = $1
       ORDER BY e.nro_equipo, h.mes_anio DESC, h.created_at DESC
       LIMIT $2 OFFSET $3`,
      [id_ot, limit, offset]
    );

    const { rows: [{ total }] } = await pool.query(
      `SELECT COUNT(*)::int AS total 
       FROM hh h
       JOIN equipo e ON e.id_equipo = h.id_equipo
       WHERE e.id_ot = $1`,
      [id_ot]
    );

    res.json({
      data,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / limit),
    });
  } catch (e) {
    console.error(e);
    res.status(500).send("Error al listar horas hombre");
  }
};

export const actualizarHH = async (req, res) => {
	const { id_hh } = req.params;
	const { cantidad, area, precio_unitario, mes_anio} = req.body;

	const cant = Math.floor(Number(cantidad));
	const precio_unit = Math.floor(Number(precio_unitario));

	if(!Number.isFinite(cant) || cant <= 0){
		return res.status(400).send("Cantidad inválida");
	}
	if(!Number.isFinite(precio_unit) || precio_unit < 0){
		return res.status(400).send("Precio unitario inválido");
	}

	const precio_total = cant * precio_unit;

	const client = await pool.connect();
	try {
		await client.query("BEGIN");
		await client.query(
			`UPDATE hh
			SET cantidad = $1, area = $2, precio_unitario = $3, precio_total = $4, mes_anio = $5
			WHERE id_hh = $6`,
			[cant, area, precio_unit, precio_total, mes_anio, id_hh]
		);

		await client.query("COMMIT");
		res.json({mensaje:  "Horas hombre actualizadas correctamente"});
	} catch (err) {
		await client.query("ROLLBACK");
		console.error(err);
		res.status(500).send("Error al actualizar horas hombre");
	} finally {
		client.release();
	}
};

export const eliminarHH = async (req, res) => {
	const { id_hh } = req.params;

	const client = await pool.connect();
	try{
		await client.query("BEGIN");

		const result = await client.query("DELETE FROM hh WHERE id_hh = $1", [id_hh]);

		if (result.rowCount === 0){
			await client.query("ROLLBACK");
			return res.status(404).send("Registro de HH no encontrado");
		}

		await client.query("COMMIT");
		res.json({mensaje: "Horas hombre eliminadas correctamente" });
	} catch (err) {
		await client.query("ROLLBACK");
		console.error(err);
		res.status(500).send("Error al eliminar horas hombre");
	} finally {
		client.release();
	}
}

export const resumenHHPorOT = async (req, res) => {
	const { id_ot } = req.params;

	try{
		const { rows } = await pool.query(
			`SELECT 
				e.id_equipo,
				e.nro_equipo || ' - ' || e.nombre_equipo AS equipo,
				COUNT(h.id_hh)::int AS total_registros,
				COALESCE(SUM(h.cantidad), 0)::int AS total_horas,
				COALESCE(SUM(h.precio_total), 0)::int AS total_costo
			FROM equipo e
			LEFT JOIN hh h ON h.id_equipo = e.id_equipo
			WHERE e.id_ot = $1
			GROUP BY e.id_equipo, e.nro_equipo, e.nombre_equipo
			ORDER BY e.nro_equipo`,
			[id_ot]
		);

		res.json(rows);
	} catch (err) {
		console.error(err);
		res.status(500).send("Error al obtener resumen de HH");
	}
};