import { Router } from "express";
import { verificarToken } from "../utils/auth.middleware.js";
import * as componentesController from "../controllers/listado/componentes.controller.js";
import * as pmtController from "../controllers/listado/pmt.controller.js";
import * as pernosController from "../controllers/listado/pernos.controller.js";
import * as planosController from "../controllers/listado/planos.controller.js";
import * as ldmController from "../controllers/listado/Ldm.controller.js";

const router = Router();

router.use(verificarToken);

router.post("/create/componente", componentesController.create_componente);
router.get("/componentes/:id_equipo/all", componentesController.get_componentesByEquipoIdAll);
router.delete("/componente/delete/:id_componente", componentesController.delete_componente);
router.put("/componente/update/:id_componente", componentesController.update_componente);
router.get("/componentes/:id_equipo/conjuntos", componentesController.get_conjuntosUnicosByEquipo);
router.put("/componente/update-estado/:id_componente", componentesController.update_estado_componente);

router.post("/electrico/create", componentesController.create_componente);
router.get("/electricos/:id_equipo/all", componentesController.get_electricosByEquipoIdAll);
router.delete("/electrico/delete/:id_componente", componentesController.delete_componente);
router.put("/electrico/update/:id_componente", componentesController.update_componente);
router.get("/electricos/:id_equipo/conjuntos", componentesController.get_conjuntosUnicosElectricoByEquipo);
router.put("/electrico/update-estado/:id_componente", componentesController.update_estado_componente);


router.post("/create/pmt", pmtController.create_pmt);
router.get("/pmt/:id_equipo/all", pmtController.get_pmtByEquipoIdAll);
router.delete("/pmt/delete/:id_pmt", pmtController.delete_pmt);
router.put("/pmt/update/:id_pmt", pmtController.update_pmt);
router.get("/pmt/:id_equipo/conjuntos", pmtController.get_conjuntosUnicosByEquipo);
router.put("/pmt/update-estado/:id_pmt", pmtController.update_estado_pmt);
router.get("/pmt/avance-por-ot/:id_ot", pmtController.get_avance_pmt_por_ot);

router.post("/create/pernos", pernosController.create_pernos);
router.get("/pernos/:id_equipo/all", pernosController.get_pernosByEquipoIdAll);
router.delete("/pernos/delete/:id_pernos", pernosController.delete_perno);
router.put("/pernos/update/:id_pernos", pernosController.update_perno);
router.put("/pernos/update-estado/:id_pernos", pernosController.update_estado_perno);

router.post("/create/planos", planosController.create_plano);
router.get("/planos/:id_equipo/all", planosController.get_planoByEquipoIdAll);
router.delete("/planos/delete/:id_plano", planosController.delete_plano);
router.put("/planos/update/:id_plano", planosController.update_plano);
router.get("/planos/:id_equipo/conjuntos", planosController.get_conjuntosUnicosByEquipo);
router.put("/planos/update-estado/:id_plano", planosController.update_estado_plano);

router.get("/import/validar-equipo", ldmController.validar_equipo_ldm);
router.post("/import/ldm",           ldmController.import_ldm);
router.get("/arbol/:id_equipo",      ldmController.get_arbol_equipo);
router.get('/bulk-delete/:tipo/:id_equipo/preview', ldmController.bulk_delete_preview);
router.get('/arbol/:id_equipo/preview', ldmController.delete_arbol_preview);
router.post('/import/ldm/preview', ldmController.preview_import_ldm);
router.delete("/bulk-delete/:tipo/:id_equipo", ldmController.bulk_delete);
router.delete("/arbol/:id_equipo",             ldmController.delete_arbol_y_listados);

export default router;