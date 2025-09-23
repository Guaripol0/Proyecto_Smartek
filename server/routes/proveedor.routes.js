// routes/proveedor.routes.js
import { Router } from "express";
import * as proveedorController from "../controllers/proveedor.controller.js";

const router = Router();

router.get("/get", proveedorController.listarProveedores);
router.post("/create", proveedorController.crearProveedor);

export default router;
