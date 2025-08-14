import { Router } from "express";
import * as equipoController from "../controllers/equipo.controller.js";

const router = Router();

//Crear uno o varios equipos
router.post('/create', equipoController.create);
router.post('/create-multiple', equipoController.createMultiple);
//
router.get('/ot/:id_ot', equipoController.findByOtId);
router.get('/ot/paged/:id_ot', equipoController.findByOtIdPaged);
//actualizar y eliminar
router.put('/update/:id_equipo', equipoController.update);
router.delete('/delete/:id_equipo', equipoController.remove);

export default router;
