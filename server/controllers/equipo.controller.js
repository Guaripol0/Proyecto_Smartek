const pool = require("../db");

// Crear un solo equipo
exports.create = async (req, res) => {
	const { nro_equipo, nombre_equipo, id_ot } = req.body;
	try {
		await pool.query(
			"INSERT INTO equipo (nro_equipo, nombre_equipo, costo, id_ot) VALUES ($1, $2, 0, $3)",
			[nro_equipo, nombre_equipo, id_ot]
		);
		res.status(200).send("Equipo registrado exitosamente");
	} catch (err) {
		console.error(err);
		res.status(500).send("Error al registrar el equipo");
	}
};


//crear varios

exports.createMultiple = async (req, res) => {
	const registros = req.body;
	const client = await pool.connect();
	try {
		await client.query("BEGIN");

		for (const reg of registros){
			await client.query(
				`INSERT INTO equipo (nro_equipo, nombre_equipo, costo, id_ot) VALUES ($1, $2, 0, $3)`,
				[reg.nro_equipo, reg.nombre_equipo, reg.id_ot]
			);
		}

		await client.query("COMMIT");
		res.status(200).send("Equipos insertados correctamente");
	} catch(err){
		await client.query("ROLLBACK");
		console.error(err);
		res.status(500).send("Error al insertar múltiples equipos");
	}finally {
		client.release();
	}
}

exports.findByOtId = async (req, res) => {
	const id_ot = req.params;
	try {
		const result = await pool.query(
			"SELECT * FROM equipo WHERE id_ot = $1 ORDER BY id_equipo ASC",
			[id_ot]
		);
		res.status(200).json(result.rows);
	} catch (err) {
		console.error(err);
		res.status(500).send("Error al obtener equipos por OT");
	}
}

exports.findAll = async (req, res) => {
	try {
		const result = await pool.query("SELECT * FROM equipo ORDER BY id_equipo ASC");
		res.status(200).json(result.rows);
	} catch (err) {
		console.error(err);
		res.status(500).send("Error al obtener equipos");
	}
};

exports.update = async (req, res) => {
	const { id_equipo } = req.params;
	const { nro_equipo, nombre_equipo, costo, id_ot } = req.body;

	try {
		await pool.query(
			"UPDATE equipo SET nro_equipo = $1, nombre_equipo = $2, costo = $3 WHERE id_equipo = $4",
			[nro_equipo, nombre_equipo, costo, id_equipo]
		);
		res.status(200).send("Equipo actualizado exitosamente");
	} catch (err) {
		console.error(err);
		res.status(500).send("Error al actualizar el equipo");
	}
}

exports.remove = async (req, res) => {
	const { id_equipo } = req.params;

	try {
		const result = await pool.query("DELETE FROM equipo WHERE id_equipo = $1", [id_equipo]);
		if (result.rowCount === 0) return res.status(404).send("Equipo no encontrado");
		res.status(200).send("Equipo eliminado exitosamente");
	} catch (err) {
		console.error(err);
		res.status(500).send("Error al eliminar el equipo");
	}
}