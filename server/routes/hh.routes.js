import { Router } from "express";
import * as hhController from "../controllers/hh.controller.js";

const router = Router();

router.post("/", hhController.crearHH);
router.get("/equipo/:id_equipo", hhController.listarHHPorEquipo);
router.get("/ot/:id_ot", hhController.listarHHPorOT);
router.get("/resumen-ot/:id_ot", hhController.resumenHHPorOT);
router.put("/:id_hh", hhController.actualizarHH);
router.delete("/:id_hh", hhController.eliminarHH);

export default router;