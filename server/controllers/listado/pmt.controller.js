// controllers/listado/pmt.controller.js
import pool from "../../db.js";

// crear
export const create_pmt = async (req, res) => {
  const { registros, id_equipo } = req.body;
  const usuario = 1;
  const tipo = "pmt";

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
        `INSERT INTO pmt (marca, plano, material, proceso, caracteristicas, largo, requerido, conjunto, id_listado, ingresa)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [r.marca, r.plano, r.material, r.proceso, r.caracteristicas, r.largo, r.requerido, r.conjunto, id_listado, usuario]
      );
    }

    await client.query("COMMIT");
    res.status(200).send("PMT registrado correctamente");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).send("Error al registrar PMT");
  } finally {
    client.release();
  }
};

export const get_pmtByEquipoIdPaged = async (req, res) => {
  const { id_equipo } = req.params;
  const { page = 1, limit = 10, conjunto = "" } = req.query;
  const tipo = "pmt";
  const offset = (page - 1) * limit;

  try {
    const filtros = [];
    const valores = [id_equipo, tipo];

    let queryFiltro = "";
    if (conjunto) {
      filtros.push(`LOWER(p.conjunto) LIKE LOWER($${valores.length + 1})`);
      valores.push(`%${conjunto}%`);
    }
    if (filtros.length > 0) queryFiltro = `AND ${filtros.join(" AND ")}`;

    const total = await pool.query(
      `SELECT COUNT(*) FROM pmt p
       JOIN listado l ON p.id_listado = l.id_listado
       WHERE l.id_equipo = $1 AND l.tipo = $2 ${queryFiltro}`,
      valores
    );

    const totalPages = Math.ceil(total.rows[0].count / limit);

    const result = await pool.query(
      `SELECT p.*, l.id_equipo
       FROM pmt p
       JOIN listado l ON p.id_listado = l.id_listado
       WHERE l.id_equipo = $1 AND l.tipo = $2 ${queryFiltro}
       ORDER BY p.id_pmt ASC
       LIMIT $${valores.length + 1} OFFSET $${valores.length + 2}`,
      [...valores, limit, offset]
    );

    res.status(200).json({ data: result.rows, totalPages });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener PMT paginado");
  }
};

export const delete_pmt = async (req, res) => {
  const { id_pmt } = req.params;

  try {
    const result = await pool.query("DELETE FROM pmt WHERE id_pmt = $1", [id_pmt]);
    if (result.rowCount === 0) return res.status(404).send("PMT no encontrado");
    res.status(200).send("PMT eliminado exitosamente");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al eliminar PMT");
  }
};

export const update_pmt = async (req, res) => {
  const { id_pmt } = req.params;
  const {
    marca,
    plano,
    material,
    proceso,
    caracteristicas,
    largo,
    requerido,
    conjunto,
    cortado,
    listo,
  } = req.body;

  try {
    await pool.query(
      `UPDATE pmt 
       SET marca = $1, plano = $2, material = $3, proceso = $4, caracteristicas = $5,
           largo = $6, requerido = $7, conjunto = $8,
           cortado = COALESCE($9, cortado),
           listo   = COALESCE($10, listo)
       WHERE id_pmt = $11`,
      [
        marca,
        plano,
        material,
        proceso,
        caracteristicas,
        largo,
        requerido,
        conjunto,
        cortado,
        listo,
        id_pmt,
      ]
    );
    res.status(200).send("PMT actualizado exitosamente");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al actualizar PMT");
  }
};

export const get_conjuntosUnicosByEquipo = async (req, res) => {
  const { id_equipo } = req.params;
  const tipo = "pmt";

  try {
    const result = await pool.query(
      `SELECT DISTINCT p.conjunto
       FROM pmt p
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
