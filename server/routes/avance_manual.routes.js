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

router.get("/equipo/:id_equipo", getAvanceManualByEquipo);
router.get("/equipos", getAvanceManualByEquipos);
router.get("/ot/:id_ot", getAvanceManualByOT);
router.put("/equipo/:id_equipo", upsertAvanceManual);
router.put("/bulk", upsertAvanceManualBulk);
router.delete("/equipo/:id_equipo", deleteAvanceManual);

export default router;