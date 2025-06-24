const pool = require("../db");
//componentes
exports.create_componente = async (req, res) => {
  const { registros, id_equipo } = req.body;
  const usuario = 1; // temporalmente por defecto
  const tipo = 'componente';

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Buscar listado existente
    const result = await client.query(
      `SELECT id_listado FROM listado WHERE id_equipo = $1 AND tipo = $2 LIMIT 1`,
      [id_equipo, tipo]
    );

    let id_listado;
    if (result.rows.length > 0) {
      id_listado = result.rows[0].id_listado;
    } else {
      // 2. Si no existe, crear listado
      const nuevoListado = await client.query(
        `INSERT INTO listado (id_equipo, tipo)
         VALUES ($1, $2) RETURNING id_listado`,
        [id_equipo, tipo]
      );
      id_listado = nuevoListado.rows[0].id_listado;
    }

    // 3. Insertar componentes
    for (const r of registros) {
      await client.query(
        `INSERT INTO componente (pieza, categoria, uso, cantidad, unidad, material, id_listado, ingresa)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [r.pieza, r.categoria, r.uso, r.cantidad, r.unidad, r.material, id_listado, usuario]
      );
    }

    await client.query('COMMIT');
    res.status(200).send("Componentes registrados correctamente");
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).send("Error al registrar componentes");
  } finally {
    client.release();
  }
};


//PMT

exports.create_pmt = async (req, res) => {
  const { registros, id_equipo } = req.body;
  const usuario = 1;
  const tipo = 'pmt';

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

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

    await client.query('COMMIT');
    res.status(200).send("PMT registrado correctamente");
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).send("Error al registrar PMT");
  } finally {
    client.release();
  }
};
