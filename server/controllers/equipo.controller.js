import pool from "../db.js";
import * as otUtils from "../utils/ot.js"; 

const { actualizarPresupuestoOt } = otUtils;

// Validar si la OT está cerrada antes de permitir insertar
async function verificarOtActiva(client, id_ot) {
  const { rows } = await client.query("SELECT estado_ot FROM ot WHERE id_ot = $1", [id_ot]);
  if (!rows[0]?.estado_ot) {
    throw new Error("La OT está cerrada. No se pueden registrar equipos.");
  }
}

// Crear un solo equipo
export const create = async (req, res) => {
	const { nro_equipo, nombre_equipo, id_ot, presupuesto} = req.body;
	const client = await pool.connect();

	try {
		await verificarOtActiva(client, id_ot);

		await pool.query(
			"INSERT INTO equipo (nro_equipo, nombre_equipo, costo, id_ot, presupuesto) VALUES ($1, $2, 0, $3, $4)",
			[nro_equipo, nombre_equipo, id_ot, presupuesto]
		);
    await actualizarPresupuestoOt(id_ot);
    await client.query("COMMIT");
		res.status(200).send("Equipo registrado exitosamente");
	} catch (err) {
		if (err.code === "23505") {
			// Clave duplicada
			res.status(409).send("Ya existe un equipo con ese número");
		} else {
			// Otro error
			res.status(500).send("Error al crear el equipo");
		}
	}
};


//crear varios
export const createMultiple = async (req, res) => {
  const registros = req.body;
  const client = await pool.connect();
  const insertados = [];
  const duplicados = [];

  try {
    await client.query("BEGIN");

    for (const reg of registros) {
      try {
        await client.query(
          `INSERT INTO equipo (nro_equipo, nombre_equipo, costo, id_ot, presupuesto)
           VALUES ($1, $2, 0, $3, $4)`,
          [reg.nro_equipo, reg.nombre_equipo, reg.id_ot, reg.presupuesto]
        );
        insertados.push(reg.nro_equipo);
      } catch (err) {
        if (err.code === '23505') {
          duplicados.push(reg.nro_equipo);
        } else {
          throw err;
        }
      }
    }
		if (insertados.length > 0) {
      await actualizarPresupuestoOt(registros[0].id_ot);
    }
    await client.query("COMMIT");
    res.status(200).json({ mensaje: "Proceso completado", insertados, duplicados });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).send("Error al insertar múltiples equipos");
  } finally {
    client.release();
  }
};

export const findByOtId = async (req, res) => {
	const { id_ot } = req.params;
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

export const update = async (req, res) => {
	const { id_equipo } = req.params;
	const { nro_equipo, nombre_equipo, costo, presupuesto} = req.body;


  try {
    const result = await pool.query("SELECT id_ot FROM equipo WHERE id_equipo = $1", [id_equipo]);
    if (result.rowCount === 0) return res.status(404).send("Equipo no encontrado");

    const id_ot = result.rows[0].id_ot;

    await pool.query(
      "UPDATE equipo SET nro_equipo = $1, nombre_equipo = $2, costo = $3, presupuesto = $4 WHERE id_equipo = $5",
      [nro_equipo, nombre_equipo, costo, presupuesto, id_equipo]
    );

    await actualizarPresupuestoOt(id_ot);
    res.status(200).send("Equipo actualizado exitosamente");
  } catch (err) {
		console.error(err);
		res.status(500).send("Error al actualizar el equipo");
	}
}

// Nueva versión para eliminar equipo solo si no tiene listados
export const remove = async (req, res) => {
  const { id_equipo } = req.params;

 try {
    const eq = await pool.query('SELECT id_ot FROM equipo WHERE id_equipo = $1', [id_equipo]);
    if (eq.rowCount === 0) return res.status(404).send("Equipo no encontrado");
    const id_ot = eq.rows[0].id_ot; 

    const listados = await pool.query('SELECT 1 FROM listado WHERE id_equipo = $1 LIMIT 1', [id_equipo]);
    if (listados.rowCount > 0) {
      return res.status(400).send("No se puede eliminar el equipo porque tiene listados asociados");
    }

    const result = await pool.query('DELETE FROM equipo WHERE id_equipo = $1', [id_equipo]);
    if (result.rowCount === 0) return res.status(404).send("Equipo no encontrado");
		await actualizarPresupuestoOt(id_ot);
    res.status(200).send("Equipo eliminado exitosamente");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al eliminar el equipo");
  }
};


export const findByOtIdPaged = async (req, res) => {
	const {id_ot} = req.params;
	const { page = 1, limit = 10 } = req.query;
	const offset = (page - 1) * limit;

	try{
		const total = await pool.query("SELECT COUNT(*) FROM equipo WHERE id_ot = $1", [id_ot]);
		const totalPages = Math.ceil(total.rows[0].count / limit);

		const result = await pool.query(
			"SELECT * FROM equipo WHERE id_ot = $1 ORDER BY id_equipo ASC LIMIT $2 OFFSET $3",
			[id_ot, limit, offset]
		);

		res.status(200).json({ data: result.rows, totalPages});
	} catch(err){
		console.error(err);
		res.status(500).send("Error al obtener equipos por OT con paginación");
	}
}