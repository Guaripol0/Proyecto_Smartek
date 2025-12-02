import pool from "../../db.js";


export const create_componente = async (req, res) => {
  const { registros, id_equipo } = req.body;
  const usuario = 1; 
  const tipo = "componente";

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
        `INSERT INTO componente (pieza, categoria, uso, cantidad, unidad, material, conjunto, id_listado, ingresa)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [r.pieza, r.categoria, r.uso, r.cantidad, r.unidad, r.material, r.conjunto, id_listado, usuario]
      );
    }

    await client.query("COMMIT");
    res.status(200).send("Componentes registrados correctamente");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).send("Error al registrar componentes");
  } finally {
    client.release();
  }
};

export const get_componentesByEquipoIdPaged = async (req, res) => {
  const { id_equipo } = req.params;
  const { page = 1, limit = 10, conjunto = "" } = req.query;
  const tipo = "componente";
  const offset = (page - 1) * limit;

  try {
    const filtros = [];
    const valores = [id_equipo, tipo];

    let queryFiltro = "";
    if (conjunto) {
      filtros.push(`LOWER(c.conjunto) LIKE LOWER($${valores.length + 1})`);
      valores.push(`%${conjunto}%`);
    }
    if (filtros.length > 0) queryFiltro = `AND ${filtros.join(" AND ")}`;

    const total = await pool.query(
      `SELECT COUNT(*) FROM componente c
       JOIN listado l ON c.id_listado = l.id_listado
       WHERE l.id_equipo = $1 AND l.tipo = $2 ${queryFiltro}`,
      valores
    );

    const totalPages = Math.ceil(total.rows[0].count / limit);

    const result = await pool.query(
      `SELECT 
       c.*, 
       l.id_equipo,
       COALESCE(
        UPPER(
          CONCAT(
            SUBSTRING(SPLIT_PART(u.nombre_usuario, ' ', 1), 1, 1),
            SUBSTRING(SPLIT_PART(u.nombre_usuario, ' ', 2), 1, 1)
          )
        ),
        'N/A'
       ) AS ingresa_iniciales
       FROM componente c
       JOIN listado l ON c.id_listado = l.id_listado
       LEFT JOIN usuario u ON u.id_usuario = c.ingresa
       WHERE l.id_equipo = $1 AND l.tipo = $2 ${queryFiltro}
       ORDER BY c.id_componente ASC
       LIMIT $${valores.length + 1} OFFSET $${valores.length + 2}`,
      [...valores, limit, offset]
    );

    res.status(200).json({ data: result.rows, totalPages });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener componentes paginados");
  }
};

export const delete_componente = async (req, res) => {
  const { id_componente } = req.params;

  try {
    const result = await pool.query("DELETE FROM componente WHERE id_componente = $1", [id_componente]);
    if (result.rowCount === 0) return res.status(404).send("Componente no encontrado");
    res.status(200).send("Componente eliminado correctamente");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al eliminar componente");
  }
};

export const update_componente = async (req, res) => {
  const { id_componente } = req.params;
  const { pieza, categoria, uso, cantidad, unidad, material, conjunto } = req.body;

  try {
    await pool.query(
      `UPDATE componente SET pieza = $1, categoria = $2, uso = $3, cantidad = $4, unidad = $5, material = $6, conjunto = $7 WHERE id_componente = $8`,
      [pieza, categoria, uso, cantidad, unidad, material, conjunto, id_componente]
    );
    res.status(200).send("Componente actualizado correctamente");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al actualizar componente");
  }
};

export const get_conjuntosUnicosByEquipo = async (req, res) => {
  const { id_equipo } = req.params;
  const tipo = "componente";

  try {
    const result = await pool.query(
      `SELECT DISTINCT c.conjunto
       FROM componente c
       JOIN listado l ON c.id_listado = l.id_listado
       WHERE l.id_equipo = $1 AND l.tipo = $2
       AND c.conjunto IS NOT NULL AND c.conjunto <> ''`,
      [id_equipo, tipo]
    );

    const conjuntos = result.rows.map((r) => r.conjunto);
    res.status(200).json(conjuntos);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener conjuntos únicos");
  }
};

export const update_estado_componente = async (req, res) => {
  const { id_componente } = req.params;
  const { estado_compra } = req.body;

  const ALLOWED = ['Sin cotizar', 'En cotización', 'Comprado', 'Recibido'];
  if (!ALLOWED.includes(estado_compra)) {
    return res.status(400).send("estado_compra inválido");
  }

  try {
    await pool.query(
      `UPDATE componente SET estado_compra = $1 WHERE id_componente = $2`,
      [estado_compra, id_componente]
    );
    res.status(200).send("Estado de compra de Componente actualizado");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al actualizar estado de Componente");
  }
};
