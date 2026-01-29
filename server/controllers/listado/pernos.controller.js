import pool from "../../db.js";

// Función helper para obtener iniciales desde nombre_usuario
const getInicialesQuery = () => `
  COALESCE(
    CASE 
      WHEN POSITION(' ' IN u.nombre_usuario) > 0 THEN
        UPPER(LEFT(u.nombre_usuario, 1)) || 
        UPPER(LEFT(SUBSTRING(u.nombre_usuario FROM POSITION(' ' IN u.nombre_usuario) + 1), 1))
      ELSE
        UPPER(LEFT(u.nombre_usuario, 2))
    END,
    ''
  ) AS ingresa_iniciales
`;

// crear
export const create_pernos = async (req, res) => {
  const { registros, id_equipo } = req.body;
  const usuario = req.user?.id_usuario || 1;
  const tipo = "perno";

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
        `INSERT INTO pernos (descripcion, tipo, longitud, cantidad, calidad, id_listado, ingresa)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [r.descripcion, r.tipo, r.longitud, r.cantidad, r.calidad, id_listado, usuario]
      );
    }

    await client.query("COMMIT");
    res.status(200).send("Pernos registrados correctamente");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).send("Error al registrar Pernos");
  } finally {
    client.release();
  }
};

export const get_pernosByEquipoIdAll = async (req, res) => {
  const { id_equipo } = req.params;
  const tipo = "perno";

  try {
    const result = await pool.query(
      `SELECT p.*, l.id_equipo,
              ${getInicialesQuery()}
       FROM pernos p
       JOIN listado l ON p.id_listado = l.id_listado
       LEFT JOIN usuario u ON p.ingresa = u.id_usuario
       WHERE l.id_equipo = $1 AND l.tipo = $2
       ORDER BY p.id_pernos ASC`,
      [id_equipo, tipo]
    );

    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener pernos");
  }
};

export const delete_perno = async (req, res) => {
  const { id_pernos } = req.params;

  try {
    const result = await pool.query("DELETE FROM pernos WHERE id_pernos = $1", [id_pernos]);
    if (result.rowCount === 0) return res.status(404).send("Perno no encontrado");
    res.status(200).send("Perno eliminado correctamente");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al eliminar perno");
  }
};

export const update_perno = async (req, res) => {
  const { id_pernos } = req.params;
  const { descripcion, tipo, longitud, cantidad, calidad } = req.body;

  try {
    await pool.query(
      `UPDATE pernos SET descripcion = $1, tipo = $2, longitud = $3, cantidad = $4, calidad = $5
       WHERE id_pernos = $6`,
      [descripcion, tipo, longitud, cantidad, calidad, id_pernos]
    );
    res.status(200).send("Perno actualizado exitosamente");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al actualizar perno");
  }
};

export const update_estado_perno = async (req, res) => {
  const { id_pernos } = req.params;
  const { estado_compra } = req.body;

  const ALLOWED = ['Sin cotizar', 'En cotización', 'Comprado', 'Recibido'];
  if (!ALLOWED.includes(estado_compra)) {
    return res.status(400).send("estado_compra inválido");
  }

  try {
    await pool.query(
      `UPDATE pernos SET estado_compra = $1 WHERE id_pernos = $2`,
      [estado_compra, id_pernos]
    );
    res.status(200).send("Estado de compra de Perno actualizado");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al actualizar estado de Perno");
  }
};