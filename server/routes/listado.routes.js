const express = require('express');
const router = express.Router();
const listadoController = require('../controllers/listado.controller');

//rutas para componentes

router.post('/create/componente', listadoController.create_componente);
router.get("/componentes/:id_equipo/paged", listadoController.get_componentesByEquipoIdPaged);

//rutas para pmt

router.post('/create/pmt', listadoController.create_pmt);
router.get("/pmt/:id_equipo/paged", listadoController.get_pmtByEquipoIdPaged);

module.exports = router;