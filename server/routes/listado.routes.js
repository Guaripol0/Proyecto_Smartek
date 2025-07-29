const express = require('express');
const router = express.Router();
const componentesController = require('../controllers/listado/componentes.controller');
const pmtController = require('../controllers/listado/pmt.controller');
const pernosController = require('../controllers/listado/pernos.controller');
const planosController = require('../controllers/listado/planos.controller');

//rutas para componentes

router.post('/create/componente', componentesController.create_componente);
router.get('/componentes/:id_equipo/paged', componentesController.get_componentesByEquipoIdPaged);
router.delete('/componente/delete/:id_componente', componentesController.delete_componente);
router.put('/componente/update/:id_componente', componentesController.update_componente);
router.get('/componentes/:id_equipo/conjuntos', componentesController.get_conjuntosUnicosByEquipo);


//rutas para pmt

router.post('/create/pmt', pmtController.create_pmt);
router.get('/pmt/:id_equipo/paged', pmtController.get_pmtByEquipoIdPaged);
router.delete('/pmt/delete/:id_pmt', pmtController.delete_pmt);
router.put('/pmt/update/:id_pmt', pmtController.update_pmt);
router.get('/pmt/:id_equipo/conjuntos', pmtController.get_conjuntosUnicosByEquipo);

//rutas para pernos

router.post('/create/pernos', pernosController.create_pernos);
router.get('/pernos/:id_equipo/paged', pernosController.get_pernosByEquipoIdPaged);
router.delete('/pernos/delete/:id_pernos', pernosController.delete_perno);
router.put('/pernos/update/:id_pernos', pernosController.update_perno);

//rutas para planos

router.post('/create/planos', planosController.create_plano);
router.get('/planos/:id_equipo/paged', planosController.get_planoByEquipoIdPaged);
router.delete('/planos/delete/:id_plano', planosController.delete_plano);
router.put('/planos/update/:id_plano', planosController.update_plano);
router.get('/planos/:id_equipo/conjuntos', planosController.get_conjuntosUnicosByEquipo);

module.exports = router;