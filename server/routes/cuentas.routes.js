import { Router } from 'express';
import { z } from 'zod';
import * as cuentaController from '../controllers/cuentas.controller.js';
import { verificarToken, requireAdmin } from '../utils/auth.middleware.js';
import { PasswordSchema } from '../../shared/user.schema.js';

const router = Router();

const CuentaCreateSchema = z.object({
  nombre_usuario: z.string().trim().min(1, 'Requerido'),
  email: z.string().trim().email('Email inválido'),
  contrasena: PasswordSchema,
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
  if (!r.success) {
    return res.status(400).json({
      errors: r.error.issues.map(i => ({ path: i.path.join('.'), message: i.message }))
    });
  }
  req.body = r.data;
  next();
};

router.use(verificarToken);

router.get('/me', cuentaController.get_miCuenta);

router.put('/update/:id_usuario', validate(CuentaUpdateSchema), cuentaController.update_usuario);

router.post('/create', requireAdmin, validate(CuentaCreateSchema), cuentaController.create);

router.get('/paged', requireAdmin, cuentaController.get_usuariosPaged);

router.delete('/delete/:id_usuario', requireAdmin, cuentaController.delete_usuario);

export default router;