import { Router } from 'express';
import * as ctl from '../controllers/trabajoTaller.controller.js';
import { verificarToken, requireRole } from '../utils/auth.middleware.js';
import { io } from '../index.js';

const router = Router();


router.post('/upsert', verificarToken, requireRole(['supervisor', 'administrador']), ctl.upsertTrabajo);
router.post('/:id/items', verificarToken, requireRole(['supervisor', 'administrador']), ctl.agregarItems);
router.delete('/:id/items', verificarToken, requireRole(['supervisor', 'administrador']), ctl.eliminarItems);
router.patch('/:id/estado', verificarToken, requireRole(['taller','supervisor', 'administrador']), ctl.cambiarEstadoTrabajo);

router.patch('/items/:id', verificarToken, requireRole(['taller', 'supervisor', 'administrador']), ctl.cambiarEstadoItem);

router.get('/activas', verificarToken, ctl.obtenerActivas);

router.post(
  '/sync-por-pmt',
  verificarToken,
  requireRole(['taller', 'supervisor', 'administrador']),
  (req, res) => { req.io = io; return ctl.syncPorPMT(req, res); }
);

router.get('/completados', verificarToken, requireRole(['supervisor', 'administrador']), ctl.obtenerCompletados);

export default router;