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

export default router;