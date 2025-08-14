import { Router } from 'express';
import { z } from 'zod';
import * as cuentaController from '../controllers/cuentas.controller.js';
import { PasswordSchema } from '../../shared/user.schema.js';

const router = Router();

const CuentaCreateSchema = z.object({
	 nombre_usuario: z.string().trim().min(1, 'Requerido'),
	 email: z.string().trim().email('Email inválido'),
	 contrasena:PasswordSchema,
	 rol: z.enum(['admin', 'taller', 'supervisor', 'compras', 'ingenieria'])
});

const CuentaUpdateSchema = z.object({
  nombre_usuario: z.string().trim().min(1).optional(),
  email: z.string().trim().email().optional(),
  contrasena: PasswordSchema.optional(),
  rol: z.enum(['admin', 'taller', 'supervisor', 'compras', 'ingenieria']).optional(),
});

const validate = (schema) => (req, res, next) => {
	const r = schema.safeParse(req.body);
	if(!r.success){
		return res.status(400).json({
			errors: r.error.issues.map(i => ({ path: i.path.join('.'), message: i.message}))
		});
	}
	req.body = r.data;
	next();
};

router.post('/create', validate(CuentaCreateSchema), cuentaController.create);
router.get('/paged', cuentaController.get_usuariosPaged);
router.put('/update/:id_usuario', validate(CuentaUpdateSchema), cuentaController.update_usuario);
router.delete('/delete/:id_usuario', cuentaController.delete_usuario);


export default router;