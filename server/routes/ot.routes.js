import { Router } from "express";
import * as otController from "../controllers/ot.controller.js";

const router = Router();

// Crear uno o varios
router.post('/create', otController.createOne);
router.post('/create-multiple', otController.createMultiple);

// Leer con paginación o búsqueda
router.get('/paged', otController.getPaged);
router.get('/search', otController.search);
router.get('/activas', otController.findActive)

// Actualizar y eliminar
router.put('/update/:id_ot', otController.update);
router.delete('/delete/:id_ot', otController.remove);

export default router;