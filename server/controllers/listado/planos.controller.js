import pool from "../../db.js";

// crear
export const create_plano = async (req, res) => {
  const { registros, id_equipo } = req.body;
  const usuario = 1;
  const tipo = "plano";

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT id_listado FROM listado WHERE id_equipo = $1 AND tipo = $2 LIMIT 1`,
      [id_equipo, tipo]
    );

    let id_listado;
    if (result.rows.length > 0) {
      id_listado = result.rows[0].id_listado;
    } else {
      const nuevoListado = await client.query(
        `INSERT INTO listado (id_equipo, tipo) VALUES ($1, $2) RETURNING id_listado`,
        [id_equipo, tipo]
      );
      id_listado = nuevoListado.rows[0].id_listado;
    }

    for (const r of registros) {
      await client.query(
        `INSERT INTO planos(plano, area, componente, conjunto, descripcion, id_listado, ingresa)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [r.plano, r.area, r.componente, r.conjunto, r.descripcion, id_listado, usuario]
      );
    }
    await client.query("COMMIT");
    res.status(200).send("Plano registrado correctamente");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).send("Error al registrar Plano");
  } finally {
    client.release();
  }
};

export const get_planoByEquipoIdPaged = async (req, res) => {
  const { id_equipo } = req.params;
  const { page = 1, limit = 10, conjunto = "" } = req.query;
  const tipo = "plano";
  const offset = (page - 1) * limit;

  try {
    const filtros = [];
    const valores = [id_equipo, tipo];

    let queryFiltro = "";
    if (conjunto) {
      filtros.push(` LOWER(p.conjunto) LIKE LOWER($${valores.length + 1})`);
      valores.push(conjunto);
    }
    if (filtros.length > 0) queryFiltro = " AND " + filtros.join(" AND ");

    const total = await pool.query(
      `SELECT COUNT(*)
       FROM planos p
       JOIN listado l ON p.id_listado = l.id_listado
       WHERE l.id_equipo = $1 AND l.tipo = $2 ${queryFiltro}`,
      valores
    );

    const totalPages = Math.ceil(total.rows[0].count / limit);

    const result = await pool.query(
      `SELECT
          p.*,
          l.id_listado,
          e.id_equipo,
          e.nro_equipo,
          o.id_ot,
          o.ot AS nro_ot,
          COALESCE(
            UPPER(
              CONCAT(
                SUBSTRING(SPLIT_PART(u.nombre_usuario, ' ', 1), 1, 1),
                SUBSTRING(SPLIT_PART(u.nombre_usuario, ' ', 2), 1, 1)
              )
            ),
            'N/A'
          ) AS ingresa_iniciales
       FROM planos p
       JOIN listado l ON p.id_listado = l.id_listado
       JOIN equipo  e ON l.id_equipo = e.id_equipo
       JOIN ot      o ON e.id_ot = o.id_ot
       LEFT JOIN usuario u ON u.id_usuario = p.ingresa
       WHERE l.id_equipo = $1 AND l.tipo = $2 ${queryFiltro}
       ORDER BY p.id_plano ASC
       LIMIT $${valores.length + 1} OFFSET $${valores.length + 2}`,
      [...valores, limit, offset]
    );

    res.status(200).json({ data: result.rows, totalPages });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener Planos paginados");
  }
};

export const delete_plano = async (req, res) => {
  const { id_plano } = req.params;

  try {
    const result = await pool.query(`DELETE FROM planos WHERE id_plano = $1`, [id_plano]);
    if (result.rowCount === 0) return res.status(404).send("Plano no encontrado");
    res.status(200).send("Plano eliminado exitosamente");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al eliminar Plano");
  }
};

export const update_plano = async (req, res) => {
  const { id_plano } = req.params;
  const { plano, area, componente, conjunto, descripcion } = req.body;

  try {
    await pool.query(
      `UPDATE planos SET plano = $1, area = $2, componente = $3, conjunto = $4, descripcion = $5 WHERE id_plano = $6`,
      [plano, area, componente, conjunto, descripcion, id_plano]
    );
    res.status(200).send("Plano actualizado correctamente");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al actualiza plano");
  }
};

export const get_conjuntosUnicosByEquipo = async (req, res) => {
  const { id_equipo } = req.params;
  const tipo = "plano";

  try {
    const result = await pool.query(
      `SELECT DISTINCT p.conjunto
       FROM planos p
       JOIN listado l ON p.id_listado = l.id_listado
       WHERE l.id_equipo = $1 AND l.tipo = $2
       AND p.conjunto IS NOT NULL AND p.conjunto <> ''`,
      [id_equipo, tipo]
    );

    const conjuntos = result.rows.map((r) => r.conjunto);
    res.status(200).json(conjuntos);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener conjuntos únicos");
  }
};

export const update_estado_plano = async (req, res) => {
  const { id_plano } = req.params;
  const { estado } = req.body;
  try {
    await pool.query(
      `UPDATE planos SET estado = $1 WHERE id_plano = $2`,
      [!!estado, id_plano]
    );
    res.status(200).send("Estado de plano actualizado");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al actualizar estado de plano");
  }
};