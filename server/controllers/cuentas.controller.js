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
    if (err.code === "23505") {
      return res.status(409).json({ code: "UNIQUE_VIOLATION", message: "Ya existe una cuenta con ese email" });
    }
    res.status(500).send("Error del servidor al crear la cuenta");
  }
};

export const get_usuariosPaged = async (req, res) => {
  const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const offset = (pageNum - 1) * limitNum;

  try {
    const totalRes = await pool.query(`SELECT COUNT(*) FROM usuario`);
    const total = parseInt(totalRes.rows[0].count, 10) || 0;
    const totalPages = total ? Math.ceil(total / limitNum) : 0;

    const dataRes = await pool.query(
      `SELECT id_usuario, nombre_usuario, rol, email
       FROM usuario
       ORDER BY id_usuario ASC
       LIMIT $1 OFFSET $2`,
      [limitNum, offset]
    );

    res.status(200).json({
      data: dataRes.rows,
      total,
      totalPages,
      page: pageNum,
    });
  } catch (err) {
    console.error("get usuarios paged error:", err);
    res.status(500).send("Error del servidor al obtener usuarios");
  }
};

export const get_miCuenta = async (req, res) => {
  const id_usuario = req.user?.id_usuario || req.usuario?.sub;
  
  if (!id_usuario) {
    return res.status(401).json({ error: "No autenticado" });
  }

  try {
    const result = await pool.query(
      `SELECT id_usuario, nombre_usuario, rol, email
       FROM usuario
       WHERE id_usuario = $1`,
      [id_usuario]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    res.status(200).json(result.rows[0]);
  } catch (err) {
    console.error("get mi cuenta error:", err);
    res.status(500).send("Error del servidor al obtener cuenta");
  }
};

export const delete_usuario = async (req, res) => {
  const { id_usuario } = req.params;
  const solicitante = req.user?.id_usuario || req.usuario?.sub;

  if (parseInt(id_usuario) === parseInt(solicitante)) {
    return res.status(400).json({ error: "No puedes eliminar tu propia cuenta" });
  }

  try {
    const result = await pool.query(
      `DELETE FROM usuario WHERE id_usuario = $1`,
      [id_usuario]
    );
    if (result.rowCount === 0) return res.status(404).send("Usuario no encontrado");
    res.status(200).send("Usuario eliminado correctamente");
  } catch (err) {
    console.error("delete usuario error:", err);
    res.status(500).send("Error del servidor al eliminar usuario");
  }
};

export const update_usuario = async (req, res) => {
  const { id_usuario } = req.params;
  const { nombre_usuario = null, email = null, rol = null, contrasena = "" } = req.body;
  
  const solicitante = req.user?.id_usuario || req.usuario?.sub;
  const solicitanteRol = req.user?.rol || req.usuario?.rol;
  const esAdmin = solicitanteRol === 'admin';
  const esMiCuenta = parseInt(id_usuario) === parseInt(solicitante);

  if (!esAdmin && !esMiCuenta) {
    return res.status(403).json({ error: "No tienes permiso para editar esta cuenta" });
  }

  if (!esAdmin && rol && rol !== req.usuario?.rol) {
    return res.status(403).json({ error: "No tienes permiso para cambiar el rol" });
  }

  try {
    const current = await pool.query(
      "SELECT contrasena, rol FROM usuario WHERE id_usuario = $1",
      [id_usuario]
    );
    if (current.rowCount === 0) return res.status(404).send("Usuario no encontrado");

    let newHash = current.rows[0].contrasena;

    if (contrasena) {
      newHash = await bcrypt.hash(contrasena, 12);
    }

    const nuevoRol = esAdmin ? rol : current.rows[0].rol;

    await pool.query(
      `UPDATE usuario
       SET nombre_usuario = COALESCE($1, nombre_usuario),
           email          = COALESCE($2, email),
           rol            = COALESCE($3, rol),
           contrasena     = $4
       WHERE id_usuario = $5`,
      [nombre_usuario, email, nuevoRol, newHash, id_usuario]
    );

    res.status(200).send("Usuario actualizado correctamente");
  } catch (err) {
    console.error("update usuario error:", err);
    if (err.code === "23505") {
      return res.status(409).json({ code: "UNIQUE_VIOLATION", message: "El email ya está en uso" });
    }
    res.status(500).send("Error del servidor al actualizar usuario");
  }
};