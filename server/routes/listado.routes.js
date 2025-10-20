import { Router } from "express";
import * as componentesController from "../controllers/listado/componentes.controller.js";
import * as pmtController from "../controllers/listado/pmt.controller.js";
import * as pernosController from "../controllers/listado/pernos.controller.js";
import * as planosController from "../controllers/listado/planos.controller.js";

const router = Router();

// componentes
router.post("/create/componente", componentesController.create_componente);
router.get("/componentes/:id_equipo/paged", componentesController.get_componentesByEquipoIdPaged);
router.delete("/componente/delete/:id_componente", componentesController.delete_componente);
router.put("/componente/update/:id_componente", componentesController.update_componente);
router.get("/componentes/:id_equipo/conjuntos", componentesController.get_conjuntosUnicosByEquipo);
router.put("/componente/update-estado/:id_componente", componentesController.update_estado_componente);



// pmt
router.post("/create/pmt", pmtController.create_pmt);
router.get("/pmt/:id_equipo/paged", pmtController.get_pmtByEquipoIdPaged);
router.delete("/pmt/delete/:id_pmt", pmtController.delete_pmt);
router.put("/pmt/update/:id_pmt", pmtController.update_pmt);
router.get("/pmt/:id_equipo/conjuntos", pmtController.get_conjuntosUnicosByEquipo);
router.put("/pmt/update-estado/:id_pmt", pmtController.update_estado_pmt);
router.get("/pmt/avance-por-ot/:id_ot", pmtController.get_avance_pmt_por_ot);



// pernos
router.post("/create/pernos", pernosController.create_pernos);
router.get("/pernos/:id_equipo/paged", pernosController.get_pernosByEquipoIdPaged);
router.delete("/pernos/delete/:id_pernos", pernosController.delete_perno);
router.put("/pernos/update/:id_pernos", pernosController.update_perno);
router.put("/pernos/update-estado/:id_pernos", pernosController.update_estado_perno);


// planos
router.post("/create/planos", planosController.create_plano);
router.get("/planos/:id_equipo/paged", planosController.get_planoByEquipoIdPaged);
router.delete("/planos/delete/:id_plano", planosController.delete_plano);
router.put("/planos/update/:id_plano", planosController.update_plano);
router.get("/planos/:id_equipo/conjuntos", planosController.get_conjuntosUnicosByEquipo);
router.put("/planos/update-estado/:id_plano", planosController.update_estado_plano);

export default router;
