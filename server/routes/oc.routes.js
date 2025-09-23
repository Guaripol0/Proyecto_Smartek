// routes/oc.routes.js
import { Router } from "express";
import * as ocController from "../controllers/oc.controller.js";

const router = Router();

router.post("/create", ocController.crearOC);
router.post("/:id_oc/recepciones", ocController.crearRecepciones);

export default router;
