const express = require('express');
const router = express.Router();
const otController = require('../controllers/ot.controller.js');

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

module.exports = router;
