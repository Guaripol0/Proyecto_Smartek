const express = require('express');
const app = express();
const { Pool } = require('pg');
const cors=require('cors');

app.use(cors());
app.use(express.json());

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'Smartek',
    password: 'estebaan12',
    port: 5432, 
});

app.post("/create-multiple", async (req, res) => {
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
    res.status(200).send("Registros insertados correctamente");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).send("Error al insertar registros");
  } finally {
    client.release();
  }
});

app.post("/create", async (req, res) => {
    const { ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto} = req.body;
    console.log(req.body);

    try {
        await pool.query(
            "INSERT INTO ot (ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto, coste_ot, estado_ot) VALUES ($1, $2, $3, $4, $5,$6, $7, $8)",
            [ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto, '0', true]
        );
        res.status(200).send("Data inserted successfully");
    } catch (err) {
        console.error(err);
        res.status(500).send("Error inserting data");
    }
});

app.get("/list/search", async (req, res) => {
  const { q = "", page = 1, limit = 10 } = req.query;
  const offset = (page - 1) * limit;
  const queryParam = `%${q.toLowerCase()}%`;

  try {
    // 1. Contar total de registros que cumplen la búsqueda
    const countResult = await pool.query(
      `SELECT COUNT(*) FROM ot
       WHERE LOWER(nombre) LIKE $1
          OR LOWER(ot) LIKE $1
          OR LOWER(cliente) LIKE $1`,
      [queryParam]
    );
    const totalRows = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalRows / limit);

    // 2. Obtener datos paginados
    const result = await pool.query(
      `SELECT * FROM ot
       WHERE LOWER(nombre) LIKE $1
          OR LOWER(ot) LIKE $1
          OR LOWER(cliente) LIKE $1
       ORDER BY "id_ot" ASC
       LIMIT $2 OFFSET $3`,
      [queryParam, limit, offset]
    );

    // 3. Devolver datos y totalPages
    res.status(200).json({
      data: result.rows,
      totalPages
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al buscar empleados");
  }
});



app.get("/list/paged", async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const offset = (page - 1) * limit;

  try {
    const total = await pool.query('SELECT COUNT(*) FROM ot');
    const totalRows = parseInt(total.rows[0].count);
    const totalPages = Math.ceil(totalRows / limit);

    const result = await pool.query(
      'SELECT * FROM ot ORDER BY "id_ot" ASC LIMIT $1 OFFSET $2',
      [limit, offset]
    );

    res.status(200).json({
      data: result.rows,
      totalPages
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error al obtener ots");
  }
});

  
  
app.put("/update/:id_ot", async (req, res) => {
    const id = req.params.id_ot;
    const { ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto, coste_ot, estado_ot} = req.body;
  
    if (isNaN(id)) {
        return res.status(400).send("ID inválido");
      }

    try {
      const result = await pool.query(
        `UPDATE ot 
         SET ot = $1, nombre = $2, cliente = $3, fecha_inicio = $4, fecha_fin = $5, presupuesto = $6, coste_ot = $7, estado_ot = $8
         WHERE "Id" = $9`,
        [ot, nombre, cliente, fecha_inicio, fecha_fin, presupuesto, coste_ot, estado_ot, id]
      );
  
      if (result.rowCount === 0) {
        res.status(404).send("Empleado no encontrado");
      } else {
        res.status(200).send("Empleado actualizado correctamente");
      }
    } catch (err) {
      console.error(err);
      res.status(500).send("Error actualizando empleado");
    }
  });
  
app.delete("/delete/:id_ot", async (req, res) => { 
    const id = req.params.id_ot;
    
    if (isNaN(id)) {
        return res.status(400).send("ID inválido");
    }

    try {
      const result = await pool.query(
        `DELETE FROM ot 
         WHERE "id_ot" = $1`,
        [id]
      );
  
      if (result.rowCount === 0) {
        res.status(404).send("Empleado no encontrado");
      } else {
        res.status(200).send("Empleado eliminado correctamente");
      }
    } catch (err) {
      console.error(err);
      res.status(500).send("Error eliminando empleado");
    }
  });


// Escuchar el servidor
app.listen(3001, () => {
    console.log('Server is running on port 3001');
});