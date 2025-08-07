const pool = require("../db");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const JWT_SECRET = process.env.JWT_SECRET;

exports.register = async (req, res) => {
  const { nombre_usuario, email, contrasena, rol } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(contrasena, 10);
    await pool.query(
      "INSERT INTO usuario (nombre_usuario, email, contrasena, rol) VALUES ($1, $2, $3, $4)",
      [nombre_usuario, email, hashedPassword, rol]
    );
    res.status(201).json({ mensaje: "Usuario registrado con rol: " + rol });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al registrar" });
  }
};

exports.login = async (req, res) => {
  const { email, contrasena } = req.body;
  try {
    const result = await pool.query("SELECT * FROM usuario WHERE email = $1", [email]);
    if (result.rows.length === 0) return res.status(401).json({ error: "Usuario no encontrado" });

    const usuario = result.rows[0];
    const esValida = await bcrypt.compare(contrasena, usuario.contrasena);
    if (!esValida) return res.status(401).json({ error: "Contraseña incorrecta" });

    const token = jwt.sign(
      { id: usuario.id_usuario, email: usuario.email, rol: usuario.rol },
      JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.json({
      token,
      usuario: {
        nombre_usuario: usuario.nombre_usuario,
        email: usuario.email,
        rol: usuario.rol
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al iniciar sesión" });
  }
};
