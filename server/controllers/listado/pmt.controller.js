import pool from "../../db.js";
import { reconstruirArbol } from './Ldm.controller.js';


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

// Helper: obtiene id_equipo a partir de un id de material via listado
async function getEquipoIdFromListado(db, table, idCol, idValue) {
  const { rows } = await db.query(
    `SELECT l.id_equipo FROM ${table} t
     JOIN listado l ON t.id_listado = l.id_listado
     WHERE t.${idCol} = $1 LIMIT 1`,
    [idValue]
  );
  return rows[0]?.id_equipo || null;
}

export const create_pmt = async (req, res) => {
  const { registros, id_equipo } = req.body;
  const usuario = req.user?.id_usuario || 1;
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
        `INSERT INTO pmt (marca, conjunto, plano, material, proceso, caracteristicas, largo, requerido, comentario, peso, id_listado, ingresa)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          r.marca, r.conjunto, r.plano, r.material, r.proceso, r.caracteristicas,
          r.largo, r.requerido, r.comentario ?? null, r.peso ?? null,
          id_listado, usuario
        ]
      );
    }

    // Reconstruir árbol después de crear PMTs
    await reconstruirArbol(client, id_equipo);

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

export const get_pmtByEquipoIdAll = async (req, res) => {
  const { id_equipo } = req.params;
  const { materiales = "" } = req.query;
  const tipo = "pmt";

  try {
    const filtros = [];
    const valores = [id_equipo, tipo];

    if (materiales) {
      const materialesArray = materiales.split(',').map(m => m.trim().toUpperCase());
      const placeholders = materialesArray.map((_, i) => `$${valores.length + 1 + i}`).join(',');
      filtros.push(`UPPER(p.material) IN (${placeholders})`);
      valores.push(...materialesArray);
    }

    const queryFiltro = filtros.length > 0 ? `AND ${filtros.join(" AND ")}` : "";

    const result = await pool.query(
      `SELECT p.*, l.id_equipo,
              ${getInicialesQuery()}
       FROM pmt p
       JOIN listado l ON p.id_listado = l.id_listado
       LEFT JOIN usuario u ON p.ingresa = u.id_usuario
       WHERE l.id_equipo = $1 AND l.tipo = $2 ${queryFiltro}
       ORDER BY p.id_pmt ASC`,
      valores
    );

    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener PMT");
  }
};

export const delete_pmt = async (req, res) => {
  const { id_pmt } = req.params;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const id_equipo = await getEquipoIdFromListado(client, 'pmt', 'id_pmt', id_pmt);

    const result = await client.query("DELETE FROM pmt WHERE id_pmt = $1", [id_pmt]);
    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).send("PMT no encontrado");
    }

    if (id_equipo) await reconstruirArbol(client, id_equipo);

    await client.query("COMMIT");
    res.status(200).send("PMT eliminado exitosamente");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).send("Error al eliminar PMT");
  } finally {
    client.release();
  }
};

export const update_pmt = async (req, res) => {
  const { id_pmt } = req.params;
  const {
    marca, conjunto, plano, material, proceso,
    caracteristicas, largo, requerido, comentario, peso,
    cortado, listo,
  } = req.body;

  const comentarioNorm =
    comentario === undefined || comentario === null || String(comentario).trim() === ""
      ? null
      : String(comentario).trim();

  let pesoNorm = null;
  if (!(peso === undefined || peso === null || String(peso).trim() === "")) {
    const parsed = Number(String(peso).replace(",", "."));
    pesoNorm = Number.isFinite(parsed) ? parsed : null;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(
      `UPDATE pmt
         SET marca           = COALESCE($1,  marca),
             conjunto        = COALESCE($2,  conjunto),
             plano           = COALESCE($3,  plano),
             material        = COALESCE($4,  material),
             proceso         = COALESCE($5,  proceso),
             caracteristicas = COALESCE($6,  caracteristicas),
             largo           = COALESCE($7,  largo),
             requerido       = COALESCE($8,  requerido),
             comentario      = $9,
             peso            = $10,
             cortado         = COALESCE($11, cortado),
             listo           = COALESCE($12, listo)
       WHERE id_pmt = $13`,
      [
        marca || null, conjunto || null, plano || null,
        material || null, proceso || null,
        caracteristicas || null, largo || null,
        requerido ?? null,
        comentarioNorm, pesoNorm,
        cortado, listo,
        id_pmt
      ]
    );

    const id_equipo = await getEquipoIdFromListado(client, 'pmt', 'id_pmt', id_pmt);
    if (id_equipo) await reconstruirArbol(client, id_equipo);

    await client.query("COMMIT");
    res.status(200).send("PMT actualizado exitosamente");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).send("Error al actualizar PMT");
  } finally {
    client.release();
  }
};


export const get_conjuntosUnicosByEquipo = async (req, res) => {
  const { id_equipo } = req.params;
  const { materiales } = req.query;
  const tipo = "pmt";

  try {

    let filtroMaterial = '';
    const params = [id_equipo, tipo];

    if (materiales) {
      const materialesArray = materiales.split(',').map(m => m.trim().toUpperCase());
      const placeholders = materialesArray.map((_, i) => `$${i + 3}`).join(',');
      filtroMaterial = `AND UPPER(p.material) IN (${placeholders})`;
      params.push(...materialesArray);
    }

    const result = await pool.query(
      `SELECT DISTINCT
        CASE
          WHEN p.conjunto IS NULL OR TRIM(p.conjunto) = '' THEN 'SIN CONJUNTO'
          ELSE TRIM(p.conjunto)
        END as conjunto
       FROM pmt p
       JOIN listado l ON p.id_listado = l.id_listado
       WHERE l.id_equipo = $1
         AND l.tipo = $2
         ${filtroMaterial}
       ORDER BY conjunto`,
      params
    );

    const conjuntos = result.rows.map((r) => r.conjunto);
    res.status(200).json(conjuntos);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener conjuntos únicos");
  }
};

export const update_estado_pmt = async (req, res) => {
  const { id_pmt } = req.params;
  const { estado_compra } = req.body;

  const ALLOWED = ['Sin cotizar', 'En cotización', 'Comprado', 'Recibido'];
  if (!ALLOWED.includes(estado_compra)) {
    return res.status(400).send("estado_compra inválido");
  }

  try {
    await pool.query(
      `UPDATE pmt SET estado_compra = $1 WHERE id_pmt = $2`,
      [estado_compra, id_pmt]
    );
    res.status(200).send("Estado de compra de PMT actualizado");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al actualizar estado de PMT");
  }
};

export const get_avance_pmt_por_ot = async (req, res) => {
  const { id_ot } = req.params;
  try {
    const q = `
      SELECT
        e.id_equipo,
        COALESCE(
          ROUND(
            100.0 * SUM(LEAST(COALESCE(p.cortado,0), COALESCE(p.requerido,0)))
            / NULLIF(SUM(COALESCE(p.requerido,0)), 0)
          ), 0
        ) AS porcentaje
      FROM equipo e
      LEFT JOIN listado l ON l.id_equipo = e.id_equipo AND l.tipo = 'pmt'
      LEFT JOIN pmt p ON p.id_listado = l.id_listado
      WHERE e.id_ot = $1
      GROUP BY e.id_equipo
      ORDER BY e.id_equipo;
    `;
    const { rows } = await pool.query(q, [id_ot]);
    res.status(200).json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al calcular avance PMT");
  }
};