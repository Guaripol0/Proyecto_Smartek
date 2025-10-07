// routes/oc.routes.js
import { Router } from "express";
import * as ocController from "../controllers/oc.controller.js";

const router = Router();

router.post("/create", ocController.crearOC);
router.post("/:id_oc/recepciones", ocController.crearRecepciones);
router.get("/:id/pdf", ocController.exportarOcPdf);
router.get('/list', ocController.listarOCs);
router.post('/:id/anular', ocController.anularOC);
router.get('/:id/detalle', ocController.detalleOC);


export default router;
