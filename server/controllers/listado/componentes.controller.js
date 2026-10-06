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

async function getEquipoIdFromListado(db, table, idCol, idValue) {
  const { rows } = await db.query(
    `SELECT l.id_equipo FROM ${table} t
     JOIN listado l ON t.id_listado = l.id_listado
     WHERE t.${idCol} = $1 LIMIT 1`,
    [idValue]
  );
  return rows[0]?.id_equipo || null;
}

export const create_componente = async (req, res) => {
  const { registros, id_equipo, tipo_componente = 'material' } = req.body;
  const usuario = req.user?.id_usuario || 1;
  const tipoListado = tipo_componente === 'electrico' ? 'electrico' : 'componente';

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT id_listado FROM listado WHERE id_equipo = $1 AND tipo = $2 LIMIT 1`,
      [id_equipo, tipoListado]
    );

    let id_listado;
    if (result.rows.length > 0) {
      id_listado = result.rows[0].id_listado;
    } else {
      const nuevoListado = await client.query(
        `INSERT INTO listado (id_equipo, tipo) VALUES ($1, $2) RETURNING id_listado`,
        [id_equipo, tipoListado]
      );
      id_listado = nuevoListado.rows[0].id_listado;
    }

    for (const r of registros) {
      await client.query(
        `INSERT INTO componente (pieza, categoria, uso, cantidad, unidad, material, conjunto, marca, tipo_componente, id_listado, ingresa)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [r.pieza, r.categoria, r.uso, r.cantidad, r.unidad, r.material, r.conjunto, r.marca || null, tipo_componente, id_listado, usuario]
      );
    }

    await reconstruirArbol(client, id_equipo);

    await client.query("COMMIT");
    res.status(200).send(`${tipo_componente === 'electrico' ? 'Componentes eléctricos' : 'Componentes'} registrados correctamente`);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).send("Error al registrar componentes");
  } finally {
    client.release();
  }
};

export const get_componentesByEquipoIdAll = async (req, res) => {
  const { id_equipo } = req.params;
  const tipo = "componente";

  try {
    const result = await pool.query(
      `SELECT c.*, l.id_equipo,
              ${getInicialesQuery()}
       FROM componente c
       JOIN listado l ON c.id_listado = l.id_listado
       LEFT JOIN usuario u ON c.ingresa = u.id_usuario
       WHERE l.id_equipo = $1 AND l.tipo = $2 AND COALESCE(c.tipo_componente, 'material') = 'material'
       ORDER BY c.id_componente ASC`,
      [id_equipo, tipo]
    );

    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener componentes");
  }
};

export const get_electricosByEquipoIdAll = async (req, res) => {
  const { id_equipo } = req.params;
  const tipo = "electrico";

  try {
    const result = await pool.query(
      `SELECT c.*, l.id_equipo,
              ${getInicialesQuery()}
       FROM componente c
       JOIN listado l ON c.id_listado = l.id_listado
       LEFT JOIN usuario u ON c.ingresa = u.id_usuario
       WHERE l.id_equipo = $1 AND l.tipo = $2 AND c.tipo_componente = 'electrico'
       ORDER BY c.id_componente ASC`,
      [id_equipo, tipo]
    );

    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener componentes eléctricos");
  }
};


export const delete_componente = async (req, res) => {
  const { id_componente } = req.params;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const id_equipo = await getEquipoIdFromListado(client, 'componente', 'id_componente', id_componente);

    const result = await client.query("DELETE FROM componente WHERE id_componente = $1", [id_componente]);
    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).send("Componente no encontrado");
    }

    if (id_equipo) await reconstruirArbol(client, id_equipo);

    await client.query("COMMIT");
    res.status(200).send("Componente eliminado correctamente");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).send("Error al eliminar componente");
  } finally {
    client.release();
  }
};

export const update_componente = async (req, res) => {
  const { id_componente } = req.params;
  const { pieza, categoria, uso, cantidad, unidad, material, conjunto, marca } = req.body;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(
      `UPDATE componente SET pieza = $1, categoria = $2, uso = $3, cantidad = $4, unidad = $5, material = $6, conjunto = $7, marca = $8 WHERE id_componente = $9`,
      [pieza, categoria, uso, cantidad, unidad, material, conjunto, marca || null, id_componente]
    );

    const id_equipo = await getEquipoIdFromListado(client, 'componente', 'id_componente', id_componente);
    if (id_equipo) await reconstruirArbol(client, id_equipo);

    await client.query("COMMIT");
    res.status(200).send("Componente actualizado correctamente");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).send("Error al actualizar componente");
  } finally {
    client.release();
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
       WHERE l.id_equipo = $1 AND l.tipo = $2 AND COALESCE(c.tipo_componente, 'material') = 'material'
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

export const get_conjuntosUnicosElectricoByEquipo = async (req, res) => {
  const { id_equipo } = req.params;
  const tipo = "electrico";

  try {
    const result = await pool.query(
      `SELECT DISTINCT c.conjunto
       FROM componente c
       JOIN listado l ON c.id_listado = l.id_listado
       WHERE l.id_equipo = $1 AND l.tipo = $2 AND c.tipo_componente = 'electrico'
       AND c.conjunto IS NOT NULL AND c.conjunto <> ''`,
      [id_equipo, tipo]
    );

    const conjuntos = result.rows.map((r) => r.conjunto);
    res.status(200).json(conjuntos);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener conjuntos únicos de eléctricos");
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