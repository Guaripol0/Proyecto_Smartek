import { Router } from "express";
import {
    getAvanceManualByEquipo,
    getAvanceManualByEquipos,
    getAvanceManualByOT,
    upsertAvanceManual,
    upsertAvanceManualBulk,
    deleteAvanceManual
} from "../controllers/avance_manual.controller.js";

const router = Router();

// GET /avance-manual/equipo/:id_equipo - Obtener avance de un equipo
router.get("/equipo/:id_equipo", getAvanceManualByEquipo);

// GET /avance-manual/equipos?equipos=1,2,3 - Obtener avances de múltiples equipos
router.get("/equipos", getAvanceManualByEquipos);

// GET /avance-manual/ot/:id_ot - Obtener avances de todos los equipos de una OT
router.get("/ot/:id_ot", getAvanceManualByOT);

// PUT /avance-manual/equipo/:id_equipo - Guardar/Actualizar avance de un equipo
router.put("/equipo/:id_equipo", upsertAvanceManual);

// PUT /avance-manual/bulk - Guardar/Actualizar múltiples avances
router.put("/bulk", upsertAvanceManualBulk);

// DELETE /avance-manual/equipo/:id_equipo - Eliminar avance de un equipo
router.delete("/equipo/:id_equipo", deleteAvanceManual);

export default router;