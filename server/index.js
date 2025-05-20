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

app.post("/create", async (req, res) => {
    const { nombre, edad, pais, cargo, anios } = req.body;

    try {
        await pool.query(
            "INSERT INTO empleados (nombre, edad, pais, cargo, anios) VALUES ($1, $2, $3, $4, $5)",
            [nombre, edad, pais, cargo, anios]
        );
        res.status(200).send("Data inserted successfully");
    } catch (err) {
        console.error(err);
        res.status(500).send("Error inserting data");
    }
});

app.get("/list", async (req, res) => {
    try {
      const resultado = await pool.query('SELECT * FROM empleados ORDER BY "Id" ASC');
      res.status(200).json(resultado.rows);
    } catch (err) {
      console.error(err);
      res.status(500).send("Error al obtener los empleados");
    }
  });
  

app.put("/update/:id", async (req, res) => {
    const id = req.params.id;
    const { nombre, edad, pais, cargo, anios } = req.body;
  
    if (isNaN(id)) {
        return res.status(400).send("ID inválido");
      }

    try {
      const result = await pool.query(
        `UPDATE empleados 
         SET nombre = $1, edad = $2, pais = $3, cargo = $4, anios = $5 
         WHERE "Id" = $6`,
        [nombre, edad, pais, cargo, anios, id]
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
  
app.delete("/delete/:id", async (req, res) => { 
    const id = req.params.id;
    
    if (isNaN(id)) {
        return res.status(400).send("ID inválido");
    }

    try {
      const result = await pool.query(
        `DELETE FROM empleados 
         WHERE "Id" = $1`,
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