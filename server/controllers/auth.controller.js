import pool from "../db.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import "dotenv/config";

const JWT_SECRET = process.env.JWT_SECRET;

export const register = async (req, res) => {
  const { nombre_usuario, email, contrasena, rol } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(contrasena, 10);

    const rolNorm = normalizeRole(rol);

    await pool.query(
      "INSERT INTO usuario (nombre_usuario, email, contrasena, rol) VALUES ($1, $2, $3, $4)",
      [nombre_usuario, email, hashedPassword, rol]
    );
    res.status(201).json({ mensaje: "Usuario registrado con rol: " + rolNorm });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al registrar" });
  }
};

export const login = async (req, res) => {
  const { email, contrasena, remember } = req.body; // ← remember opcional
  try {
    const result = await pool.query("SELECT * FROM usuario WHERE email = $1", [email]);
    if (result.rows.length === 0) return res.status(401).json({ error: "Usuario no encontrado" });

    const usuario = result.rows[0];
    const esValida = await bcrypt.compare(contrasena, usuario.contrasena);
    if (!esValida) return res.status(401).json({ error: "Contraseña incorrecta" });

    // 🔹 normaliza y construye roles[]
    const rolNorm = normalizeRole(usuario.rol);
    const roles = [rolNorm];

    const payload = {
      sub: usuario.id_usuario,   // estándar JWT para "subject"
      email: usuario.email,
      roles,                     // array
      rol: rolNorm               // string (conveniencia)
    };

    // 🔹 si envías remember=true desde el front, extiende la sesión
    const expiresIn = remember ? "30d" : "8h";

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn });

    res.json({
      token,
      usuario: {
        nombre_usuario: usuario.nombre_usuario,
        email: usuario.email,
        roles,
        rol: rolNorm
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al iniciar sesión" });
  }
};

const normalizeRole = (r) => {
  const x = String(r || '').toLowerCase().trim();
  if (x === 'administrador') return 'admin';
  return x;
};



