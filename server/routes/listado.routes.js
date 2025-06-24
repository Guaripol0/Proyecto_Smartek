const express = require('express');
const router = express.Router();
const listadoController = require('../controllers/listado.controller');

//rutas para componentes

router.post('/create/componente', listadoController.create_componente);

//rutas para pmt

router.post('/create/pmt', listadoController.create_pmt);

module.exports = router;