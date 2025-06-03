const pool = require('../db');

// Crear un solo registro
exports.createOne = async (req, res) => {
  const { ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto } = req.body;
  try {
    await pool.query(
      `INSERT INTO ot (ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto, coste_ot, estado_ot)
       VALUES ($1, $2, $3, $4, $5, $6, 0, true)`,
      [ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto]
    );
    res.status(200).send("OT registrada exitosamente");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al registrar la OT");
  }
};

// Crear múltiples registros en una transacción
exports.createMultiple = async (req, res) => {
  const registros = req.body;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const reg of registros) {
      await client.query(
        `INSERT INTO ot (ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto, estado_ot, coste_ot)
         VALUES ($1, $2, $3, $4, $5, $6, true, 0)`,
        [reg.ot, reg.nombre, reg.cliente, reg.fecha_inicio, reg.fecha_fin, reg.presupuesto]
      );
    }

    await client.query("COMMIT");
    res.status(200).send("OTs insertadas correctamente");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).send("Error al insertar múltiples OTs");
  } finally {
    client.release();
  }
};

// Obtener con paginación
exports.getPaged = async (req, res) => {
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
exports.search = async (req, res) => {
  const { q = "", page = 1, limit = 10 } = req.query;
  const offset = (page - 1) * limit;
  const queryParam = `%${q.toLowerCase()}%`;

  try {
    const total = await pool.query(
      `SELECT COUNT(*) FROM ot
       WHERE LOWER(nombre) LIKE $1 OR LOWER(ot) LIKE $1 OR LOWER(cliente) LIKE $1`,
      [queryParam]
    );
    const totalPages = Math.ceil(total.rows[0].count / limit);

    const result = await pool.query(
      `SELECT * FROM ot
       WHERE LOWER(nombre) LIKE $1 OR LOWER(ot) LIKE $1 OR LOWER(cliente) LIKE $1
       ORDER BY id_ot ASC
       LIMIT $2 OFFSET $3`,
      [queryParam, limit, offset]
    );

    res.status(200).json({ data: result.rows, totalPages });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al buscar OTs");
  }
};

// Actualizar
exports.update = async (req, res) => {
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

// Eliminar
exports.remove = async (req, res) => {
  const { id_ot } = req.params;

  try {
    const result = await pool.query('DELETE FROM ot WHERE id_ot = $1', [id_ot]);
    if (result.rowCount === 0) return res.status(404).send("OT no encontrada");
    res.status(200).send("OT eliminada");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al eliminar OT");
  }
};
