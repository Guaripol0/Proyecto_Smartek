import pool from "../db.js";
import bcrypt from "bcrypt";

export const create = async (req, res) => {
  const { nombre_usuario, contrasena, rol, email } = req.body;

  try {
    const hash = await bcrypt.hash(contrasena, 12); 
    await pool.query(
      `INSERT INTO usuario (nombre_usuario, contrasena, rol, email)
       VALUES ($1, $2, $3, $4)`,
      [nombre_usuario, hash, rol, email]
    );
    res.status(201).send("Usuario registrado exitosamente");
  } catch (err) {
    console.error("create cuenta error:", err);
    // 23505 = unique_violation (por si email es único)
    if (err.code === '23505') return res.status(409).send("Ya existe una cuenta con esos datos");
    res.status(500).send("Error del servidor al crear la cuenta");
  }
};


