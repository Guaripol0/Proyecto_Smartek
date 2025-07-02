const express = require('express');
const router = express.Router();
const componentesController = require('../controllers/listado/componentes.controller');
const pmtController = require('../controllers/listado/pmt.controller');
const pernosController = require('../controllers/listado/pernos.controller');

//rutas para componentes

router.post('/create/componente', componentesController.create_componente);
router.get('/componentes/:id_equipo/paged', componentesController.get_componentesByEquipoIdPaged);
router.delete('/componente/delete/:id_componente', componentesController.delete_componente);
router.put('/componente/update/:id_componente', componentesController.update_componente);

//rutas para pmt

router.post('/create/pmt', pmtController.create_pmt);
router.get('/pmt/:id_equipo/paged', pmtController.get_pmtByEquipoIdPaged);
router.delete('/pmt/delete/:id_pmt', pmtController.delete_pmt);
router.put('/pmt/update/:id_pmt', pmtController.update_pmt);

//rutas para pernos

router.post('/create/pernos', pernosController.create_pernos);
router.get('/pernos/:id_equipo/paged', pernosController.get_pernosByEquipoIdPaged);
router.delete('/pernos/delete/:id_pernos', pernosController.delete_perno);
router.put('/pernos/update/:id_pernos', pernosController.update_perno);

module.exports = router;