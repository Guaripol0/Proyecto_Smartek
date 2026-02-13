import pool from "../db.js";

export const listarProveedores = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id_proveedor, nombre, rut, contacto, forma_pago
       FROM proveedor
       ORDER BY nombre ASC`
    );
    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).send("Error al listar proveedores");
  }
};

export const crearProveedor = async (req, res) => {
  try {
    const { nombre, rut = null, contacto = null, forma_pago = null} = req.body || {};
    if (!nombre || !String(nombre).trim()) {
      return res.status(400).send("El nombre es obligatorio");
    }
    const { rows } = await pool.query(
      `INSERT INTO proveedor (nombre, rut, contacto, forma_pago)
       VALUES ($1, $2, $3, $4)
       RETURNING id_proveedor, nombre, rut, contacto, forma_pago`,
      [nombre.trim(), rut, contacto, forma_pago]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).send("Error al crear proveedor");
  }
};
