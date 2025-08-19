import { Router } from 'express';
import * as ctl from '../controllers/trabajoTaller.controller.js';
import { verificarToken, requireRole } from '../utils/auth.middleware.js';

const router = Router();


router.post('/upsert', verificarToken, requireRole(['supervisor', 'administrador']), ctl.upsertTrabajo);
router.post('/:id/items', verificarToken, requireRole(['supervisor', 'administrador']), ctl.agregarItems);
router.delete('/:id/items', verificarToken, requireRole(['supervisor', 'administrador']), ctl.eliminarItems);
router.patch('/:id/estado', verificarToken, requireRole(['supervisor', 'administrador']), ctl.cambiarEstadoTrabajo);

router.patch('/items/:id', verificarToken, requireRole(['taller', 'supervisor', 'administrador']), ctl.cambiarEstadoItem);

router.get('/activas', verificarToken, ctl.obtenerActivas);

router.post('/sync-por-pmt', verificarToken, requireRole(['taller', 'supervisor', 'administrador']), async (req, res) => {
	const {ot_id, equipo_id, conjunto} = req.body;
	await ctl.recalcularEstadosPorCambioPMT({ ot_id, equipo_id, conjunto });
	res.json({ok: true});
})

export default router;