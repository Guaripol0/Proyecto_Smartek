const pool = require("../../db");

//Planos

exports.create_plano = async(req, res)=>{
	const {registros, id_equipo} = req.body;
	const usuario = 1;
	const tipo = 'plano';

	const client = await pool.connect();
	try{
		await client.query('BEGIN');

		const result = await client.query(
			`SELECT id_listado FROM listado WHERE id_equipo = $1 AND tipo = $2 LIMIT 1`,
			[id_equipo, tipo]
		);

		let id_listado;
		if(result.rows.length > 0){
			id_listado = result.rows[0].id_listado;
		} else {
			const nuevoListado = await client.query(
				`INSERT INTO listado (id_equipo, tipo) VALUES ($1, $2) RETURNING id_listado`,
				[id_equipo, tipo]
			);
			id_listado = nuevoListado.rows[0].id_listado;
		}

		for (const r of registros){
			await client.query(
				`INSERT INTO planos(plano, area, componente, subconjunto, descripcion, id_listado, ingresa)
				VALUES ($1, $2, $3, $4, $5, $6, $7)`,
				[r.plano, r.area, r.componente, r.subconjunto, r.descripcion, id_listado, usuario]
			);
		}
		await client.query('COMMIT');
		res.status(200).send("Plano registrado correctamente");
	} catch (err) {
		await client.query('ROLLBACK');
		console.error(err);
		res.status(500).send("Error al registrar Plano");
	} finally {
		client.release();
	}
};

exports.get_planoByEquipoIdPaged = async(req, res) => {
	const {id_equipo} = req.params;
	const {page = 1, limit = 10}= req.query;
	const tipo = 'plano';
	const offset = (page-1) * limit;

	try{
		const total = await pool.query(
			`SELECT COUNT(*) FROM planos p
			JOIN listado l ON p.id_listado = l.id_listado
			WHERE l.id_equipo = $1 AND l.tipo = $2`,
			[id_equipo, tipo]
		);

		const totalPages = Math.ceil(total.rows[0].count / limit);

		const result = await pool.query(
			`SELECT p.*, l.id_listado
			FROM planos p
			JOIN listado l ON p.id_listado = l.id_listado
			WHERE l.id_equipo = $1 AND l.tipo = $2
			ORDER BY p.id_plano ASC
			LIMIT $3 OFFSET $4`,
			[id_equipo, tipo, limit, offset]
		);

		res.status(200).json({ data: result.rows, totalPages });
	} catch (err){
		console.error(err);
		res.status(500).send("Error al obtener Planos paginados");
	}
};

exports.delete_plano = async(req, res) => {
	const {id_plano} = req.params;

	try{
		const result = await pool.query(`DELETE FROM planos WHERE id_plano = $1`, [id_plano]);
		if (result.rowCount === 0) return res.status(404).send("Plano no encontrado");
		res.status(200).send("Plano eliminado exitosamente");
	}catch (err){
		console.error(err);
		res.status(500).send("Error al eliminar Plano");
	}
};

exports.update_plano = async(req, res) => {
	const {id_plano} = req.params;
	const { plano, area, componente, subconjunto, descripcion } = req.body;

	try{
		await pool.query(
			`UPDATE planos SET plano = $1, area = $2, componente = $3, subconjunto = $4, descripcion = $5 WHERE id_plano = $6`,
			[plano, area, componente, subconjunto, descripcion, id_plano]
		);
		res.status(200).send("Plano actualizado correctamente");
	} catch (err) {
		console.error(err);
		res.status(500).send("Error al actualiza plano")
	}
};