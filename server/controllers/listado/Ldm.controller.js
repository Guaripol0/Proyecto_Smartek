import pool from "../../db.js";

export const validar_equipo_ldm = async (req, res) => {
  const { ot, equipo } = req.query;
  if (!ot || !equipo) {
    return res.status(400).send("Se requieren los parámetros 'ot' y 'equipo'");
  }
  try {
    const result = await pool.query(
      `SELECT e.id_equipo, e.nro_equipo, e.nombre_equipo, o.id_ot, o.ot AS nro_ot
       FROM equipo e
       JOIN ot o ON e.id_ot = o.id_ot
       WHERE o.ot::text = $1 AND e.nro_equipo::text = $2
       LIMIT 1`,
      [String(ot).trim(), String(equipo).trim()]
    );
    if (result.rows.length === 0) {
      return res.status(404).send(
        `No se encontró el equipo "${equipo}" en la OT "${ot}". ` +
        `Verifique que el nombre del archivo corresponda a una OT y equipo existentes.`
      );
    }
    res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error("Error validar_equipo_ldm:", err);
    res.status(500).send("Error al validar OT/Equipo");
  }
};


export const import_ldm = async (req, res) => {
  const { id_equipo, pmt = [], componentes = [], pernos = [], planos = [], arbol } = req.body;
  const usuario = req.user?.id_usuario || 1;

  if (!id_equipo) return res.status(400).send("Falta id_equipo");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const getOrCreateListado = async (tipo) => {
      const r = await client.query(
        `SELECT id_listado FROM listado WHERE id_equipo = $1 AND tipo = $2 LIMIT 1`,
        [id_equipo, tipo]
      );
      if (r.rows.length > 0) return r.rows[0].id_listado;
      const n = await client.query(
        `INSERT INTO listado (id_equipo, tipo) VALUES ($1, $2) RETURNING id_listado`,
        [id_equipo, tipo]
      );
      return n.rows[0].id_listado;
    };

    if (pmt.length > 0) {
      const id_listado = await getOrCreateListado('pmt');
      for (const r of pmt) {
        await client.query(
          `INSERT INTO pmt (marca, conjunto, plano, material, proceso, caracteristicas,
              largo, requerido, comentario, peso, id_listado, ingresa)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            r.marca      || null,
            r.conjunto   || null,
            r.plano      || null,
            r.material   || null,
            r.proceso    || null,
            r.caracteristicas || null,
            r.largo      || null,
            r.requerido  ?? null,
            r.comentario || null,
            r.peso       ?? null,
            id_listado,
            usuario,
          ]
        );
      }
    }

    if (componentes.length > 0) {
      const id_listado = await getOrCreateListado('componente');
      for (const r of componentes) {
        await client.query(
          `INSERT INTO componente (pieza, categoria, uso, cantidad, unidad, material,
              conjunto, marca, tipo_componente, id_listado, ingresa)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            r.pieza      || null,
            r.categoria  || null,
            r.uso        || null,
            r.cantidad   ?? null,
            r.unidad     || 'c/u',
            r.material   || null,
            r.conjunto   || null,
            r.marca      || null,
            'material',
            id_listado,
            usuario,
          ]
        );
      }
    }

    if (pernos.length > 0) {
      const id_listado = await getOrCreateListado('perno');
      for (const r of pernos) {
        await client.query(
          `INSERT INTO pernos (descripcion, tipo, longitud, cantidad, calidad, id_listado, ingresa)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            r.descripcion || null,
            r.tipo        || null,
            r.longitud    || null,
            r.cantidad    ?? null,
            r.calidad     || null,
            id_listado,
            usuario,
          ]
        );
      }
    }

    if (planos.length > 0) {
      const id_listado = await getOrCreateListado('plano');
      for (const r of planos) {
        await client.query(
          `INSERT INTO planos (plano, area, componente, conjunto, descripcion, id_listado, ingresa)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            r.plano      || null,
            r.area       || null,
            r.componente || null,
            r.conjunto   || null,
            r.descripcion|| null,
            id_listado,
            usuario,
          ]
        );
      }
    }

    if (arbol) {
      await client.query(
        `UPDATE equipo SET arbol = $1 WHERE id_equipo = $2`,
        [JSON.stringify(arbol), id_equipo]
      );
    }

    await client.query("COMMIT");
    res.status(200).send(
      `Importación exitosa: ${pmt.length} PMT, ${componentes.length} componentes, ` +
      `${pernos.length} pernos, ${planos.length} planos.`
    );
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Error import_ldm:", err.message, err.detail || '');
    res.status(500).send("Error al importar LDM: " + (err.message || "Error interno"));
  } finally {
    client.release();
  }
};


export const get_arbol_equipo = async (req, res) => {
  const { id_equipo } = req.params;
  try {
    const result = await pool.query(
      `SELECT arbol, nombre_equipo, nro_equipo FROM equipo WHERE id_equipo = $1`,
      [id_equipo]
    );
    if (result.rows.length === 0) return res.status(404).send("Equipo no encontrado");
    res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error("Error get_arbol_equipo:", err);
    res.status(500).send("Error al obtener árbol");
  }
};