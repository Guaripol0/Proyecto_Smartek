import pool from "../db.js";
import bcrypt from "bcrypt";
import { passwordFingerprint } from "../utils/password.js";

export const create = async (req, res) => {
  const { nombre_usuario, contrasena, rol, email } = req.body;
  try {
    const hash = await bcrypt.hash(contrasena, 12);
    const fp = passwordFingerprint(contrasena);

    await pool.query(
      `INSERT INTO usuario (nombre_usuario, contrasena, rol, email, password_fp)
       VALUES ($1, $2, $3, $4, $5)`,
      [nombre_usuario, hash, rol, email, fp]
    );

    res.status(201).send("Usuario registrado exitosamente");
  } catch (err) {
    console.error("create cuenta error:", err);
    if (err.code === "23505") {
      // Puede ser email único o password_fp único. Diferencia por constraint/index:
      const msg = (err.constraint || "").includes("password_fp")
        ? "Esta contraseña ya está en uso por otro usuario"
        : "Ya existe una cuenta con ese email";
      return res.status(409).json({ code: "UNIQUE_VIOLATION", message: msg });
    }
    res.status(500).send("Error del servidor al crear la cuenta");
  }
};

export const get_usuariosPaged = async (req, res) => {
  const { id_usuario } = req.params; // opcional: excluir este ID
  const pageNum  = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const offset   = (pageNum - 1) * limitNum;

  try {
    const where = [];
    const values = [];

    if (id_usuario) {
      where.push(`id_usuario <> $${values.length + 1}`);
      values.push(id_usuario);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    // total
    const totalRes = await pool.query(`SELECT COUNT(*) FROM usuario ${whereSql}`, values);
    const total = parseInt(totalRes.rows[0].count, 10) || 0;
    const totalPages = total ? Math.ceil(total / limitNum) : 0;

    // datos
    const dataRes = await pool.query(
      `SELECT id_usuario, nombre_usuario, rol, email
       FROM usuario
       ${whereSql}
       ORDER BY id_usuario ASC
       LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, limitNum, offset]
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

export const delete_usuario = async (req, res) => {
  const {id_usuario} = req.params;

  try {
    const result = await pool.query(
      `DELETE FROM usuario WHERE id_usuario = $1`, [id_usuario]);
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

  try {
    const current = await pool.query(
      "SELECT contrasena FROM usuario WHERE id_usuario = $1",
      [id_usuario]
    );
    if (current.rowCount === 0) return res.status(404).send("Usuario no encontrado");

    let newHash = current.rows[0].contrasena;
    let newFp = null;

    if (contrasena) {
      newHash = await bcrypt.hash(contrasena, 12);
      newFp = passwordFingerprint(contrasena);
    }

    await pool.query(
      `UPDATE usuario
       SET nombre_usuario = COALESCE($1, nombre_usuario),
           email          = COALESCE($2, email),
           rol            = COALESCE($3, rol),
           contrasena     = $4,
           password_fp    = COALESCE($5, password_fp)
       WHERE id_usuario = $6`,
      [nombre_usuario, email, rol, newHash, newFp, id_usuario]
    );

    res.status(200).send("Usuario actualizado correctamente");
  } catch (err) {
    console.error("update usuario error:", err);
    if (err.code === "23505") {
      const msg =
        (err.constraint || "").includes("password_fp")
          ? "Esta contraseña ya está en uso por otro usuario"
          : "El email ya está en uso";
      return res.status(409).json({ code: "UNIQUE_VIOLATION", message: msg });
    }
    res.status(500).send("Error del servidor al actualizar usuario");
  }
};


