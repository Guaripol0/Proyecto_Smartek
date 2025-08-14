import pool from "../db.js";

// Crear un solo registro
export const createOne = async (req, res) => {
  const {
    ot,
    nombre,
    cliente,
    fecha_inicio,
    fecha_fin,
    presupuesto = 0,
    coste_ot = 0,
    estado_ot = true,
  } = req.body;  try {
    await pool.query(
      `INSERT INTO ot (ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto, coste_ot, estado_ot)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
       [ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto, coste_ot, estado_ot]
    );
    res.status(200).send("OT registrada exitosamente");
  } catch (err) {
		if (err.code === "23505") {
			// Clave duplicada
			res.status(409).send("Ya existe una OT con ese número");
		} else {
			// Otro error
			res.status(500).send("Error al crear la OT");
		}
	}
};

// Crear múltiples registros en una transacción
export const createMultiple = async (req, res) => {
  const registros = req.body;
  const client = await pool.connect();
  const insertados = [];
  const duplicados = [];

  try {
    await client.query("BEGIN");
    for (const reg of registros) {
      const {
        ot,
        nombre,
        cliente,
        fecha_inicio,
        fecha_fin,
        presupuesto = null,
        coste_ot = 0,
        estado_ot = true,
      } = reg;

      try {
        await client.query(
          `INSERT INTO ot (ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto, estado_ot, coste_ot)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto, estado_ot, coste_ot]
        );
        insertados.push(ot);
      } catch (err) {
        if (err.code === "23505") {
          duplicados.push(ot);
        } else {
          throw err; // aborta el batch por errores no-duplicado
        }
      }
    }
    await client.query("COMMIT");
    res.status(200).json({ mensaje: "Proceso completado", insertados, duplicados });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("createMultiple error:", err);
    res.status(500).send("Error al insertar múltiples OTs");
  } finally {
    client.release();
  }
};

// Obtener con paginación
export const getPaged = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const offset = (page - 1) * limit;

  try {
    const total = await pool.query('SELECT COUNT(*) FROM ot');
    const totalPages = Math.ceil(total.rows[0].count / limit);

    const result = await pool.query(
      'SELECT * FROM ot ORDER BY id_ot ASC LIMIT $1 OFFSET $2',
      [limit, offset]
    );

    res.status(200).json({ data: result.rows, totalPages });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener OTs");
  }
};

// Buscar OTs
export const search = async (req, res) => {
  const { q = "",estado="", page = 1, limit = 10 } = req.query;
  const offset = (page - 1) * limit;
  const queryParam = `%${q.toLowerCase()}%`;

  let whereClause = ` 
  (LOWER(nombre) LIKE $1 OR LOWER(ot) LIKE $1 OR LOWER(cliente) LIKE $1)
  `;

  const params= [queryParam];

  if (estado === "true" || estado === "false") {
    whereClause += ` AND estado_ot = $${params.length + 1}`;
    params.push(estado === "true");
  }

  try {
    // Total
    const totalQuery = `SELECT COUNT(*) FROM ot WHERE ${whereClause}`;
    const totalResult = await pool.query(totalQuery, params);
    const totalPages = Math.ceil(totalResult.rows[0].count / limit);

    // Datos
    const dataQuery = `SELECT * FROM ot WHERE ${whereClause} ORDER BY id_ot ASC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    const dataParams = [...params, limit, offset];
    const dataResult = await pool.query(dataQuery, dataParams);

    res.status(200).json({ data: dataResult.rows, totalPages });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al buscar OTs");
  }
};

// Actualizar
export const update = async (req, res) => {
  const { id_ot } = req.params;
  const { ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto, coste_ot, estado_ot } = req.body;

  try {
    const result = await pool.query(
      `UPDATE ot
       SET ot = $1, nombre = $2, cliente = $3, fecha_inicio = $4, fecha_fin = $5,
           presupuesto = $6, coste_ot = $7, estado_ot = $8
       WHERE id_ot = $9`,
      [ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto, coste_ot, estado_ot, id_ot]
    );

    if (result.rowCount === 0) return res.status(404).send("OT no encontrada");
    res.status(200).send("OT actualizada correctamente");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al actualizar la OT");
  }
};

// Nueva versión para eliminar OT solo si no tiene equipos
export const remove = async (req, res) => {
  const { id_ot } = req.params;

  try {
    const equipos = await pool.query('SELECT 1 FROM equipo WHERE id_ot = $1 LIMIT 1', [id_ot]);
    if (equipos.rowCount > 0) {
      return res.status(400).send("No se puede eliminar la OT porque tiene equipos asociados");
    }

    const result = await pool.query('DELETE FROM ot WHERE id_ot = $1', [id_ot]);
    if (result.rowCount === 0) return res.status(404).send("OT no encontrada");
    res.status(200).send("OT eliminada");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al eliminar OT");
  }
};


export const findActive = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id_ot, ot FROM ot WHERE estado_ot = true ORDER BY id_ot ASC'
    );
    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener OTs activas");
  }
};
