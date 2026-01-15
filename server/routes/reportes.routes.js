import { Router } from "express";
import * as authMiddleware from "../utils/auth.middleware.js";
import { getAvanceEquipos } from "../controllers/reportes.controller.js";

const { verificarToken } = authMiddleware;
const router = Router();

router.get("/avance-equipos", verificarToken, getAvanceEquipos);

export default router;