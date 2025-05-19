const express = require('express');
const app = express();
const mysql = require('mysql');

const db = mysql.createConnection({
    host: 'localhost',
    user: 'postgres',
    password: 'estebaan12',
    database: 'Smartek'
});

app.post("/create", (req, res)=>{
    const nombre = req.body.nombre;
    const edad = req.body.edad;
    const pais = req.body.pais;
    const cargo = req.body.cargo;
    const anios = req.body.anios;

    db.query("INSERT INTO empleados (nombre, edad, pais, cargo, anios) VALUES (?, ?, ?, ?, ?)", [nombre, edad, pais, cargo, anios],)
    (err,result);{
        if(err){
            console.log(err);
            res.status(500).send("Error inserting data");
        }else{
            res.status(200).send("Data inserted successfully");
        }
    }
});

app.listen(3001, () => {
    console.log('Server is running on port 3001');
});