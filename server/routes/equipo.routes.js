const express = require('express');
const router = express.Router();
const equipoController = require('../controllers/equipo.controller');

//Crear uno o varios equipos
router.post('/create', equipoController.create);
router.post('/create-multiple', equipoController.createMultiple);
//
router.get('/ot/:id_ot', equipoController.findByOtId);
router.get('/ot/paged/:id_ot', equipoController.findByOtIdPaged);
//actualizar y eliminar
router.put('/update/:id_equipo', equipoController.update);
router.delete('/delete/:id_equipo', equipoController.remove);

module.exports = router;

