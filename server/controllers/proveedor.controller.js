// controllers/proveedor.controller.js
import pool from "../db.js";

// GET /proveedor
export const listarProveedores = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id_proveedor, nombre, rut, contacto
       FROM proveedor
       ORDER BY nombre ASC`
    );
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).send("Error al listar proveedores");
  }
};

// POST /proveedor
export const crearProveedor = async (req, res) => {
  try {
    const { nombre, rut = null, contacto = null } = req.body || {};
    if (!nombre || !String(nombre).trim()) {
      return res.status(400).send("El nombre es obligatorio");
    }
    const { rows } = await pool.query(
      `INSERT INTO proveedor (nombre, rut, contacto)
       VALUES ($1, $2, $3)
       RETURNING id_proveedor, nombre, rut, contacto`,
      [nombre.trim(), rut, contacto]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).send("Error al crear proveedor");
  }
};
