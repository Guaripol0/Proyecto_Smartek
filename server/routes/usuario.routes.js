import { Router } from "express";
import pool from "../db.js";
import { verificarToken, requireRole } from "../utils/auth.middleware.js";

const router = Router();

router.get(
	"/taller",
	verificarToken,
	requireRole(["supervisor", "administrador"]),
	async (req, res) => {
		try{
			const { rows } = await pool.query(
				`SELECT id_usuario, nombre_usuario
				FROM usuario
				WHERE lower(rol) = 'taller'
				ORDER BY nombre_usuario ASC`
			);
			res.json({usuarios:rows});
		} catch(err){
			console.error(err);
			res.status(500).send("Error al obtener usuarios de taller");
		}
	}
);

export default router;