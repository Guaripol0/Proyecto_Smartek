import { Router } from "express";
import * as ctrl from "../controllers/cotiz_planchas.controller.js";

const router = Router();

router.post("/planchas", ctrl.crearPlanchas);
router.get("/planchas", ctrl.listarPlanchas);
router.put("/planchas/:id", ctrl.actualizarPlancha);
router.put("/planchas/:id/cerrar", ctrl.cerrarPlancha);	
router.get('/estado-por-equipo/:id_equipo', ctrl.getEstadoPlanchasPorEquipo);


export default router;