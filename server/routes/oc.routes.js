import { Router } from "express";
import * as ocController from "../controllers/oc.controller.js";

const router = Router();

router.post("/create", ocController.crearOC);
router.post("/crear-servicio", ocController.crearOCServicio);
router.post("/:id_oc/recepciones", ocController.crearRecepciones);
router.get("/:id/pdf", ocController.exportarOcPdf);
router.get('/list', ocController.listarOCs);
router.post('/:id/anular', ocController.anularOC);
router.get('/:id/detalle', ocController.detalleOC);
router.get('/por-item', ocController.porItem);
router.get('/comprado-por-pmt', ocController.compradoPorPmt);
router.get('/comprado-por-plancha', ocController.compradoPorPlancha);
router.get('/comprado-por-componente', ocController.compradoPorComponente);
router.get('/comprado-por-perno', ocController.compradoPorPerno);
router.get('/para-recepcion', ocController.listarOCsParaRecepcion);
router.get('/:id_oc/detalle-recepcion', ocController.detalleOCParaRecepcion);
router.put('/:id_oc/detalle', ocController.updateDetalleOC);          
router.get('/:id_oc/recepciones-historial', ocController.getRecepcionesOC); 
router.get('/:id_oc/anulacion', ocController.getAnulacionOC);
router.delete('/recepcion/:id_recep', ocController.eliminarRecepcion);
router.delete('/detalle/:id_detalle', ocController.eliminarDetalleItem);
router.delete('/:id_oc/recepciones', ocController.eliminarTodasRecepciones);
router.get('/buscar-material', ocController.buscarMaterial);



export default router;