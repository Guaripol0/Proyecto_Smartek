import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Rutas backend
import otRoutes from './routes/ot.routes.js';
import equipoRoutes from './routes/equipo.routes.js';
import listadoRoutes from './routes/listado.routes.js';
import authRoutes from './routes/auth.routes.js';
import cuentasRoutes from './routes/cuentas.routes.js';
import trabajoTallerRoutes from './routes/trabajoTaller.routes.js';
import usuariosRoutes from './routes/usuario.routes.js';

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Configuración de rutas

app.use('/ot', otRoutes);
app.use('/equipo', equipoRoutes);
app.use('/listado', listadoRoutes);
app.use('/auth', authRoutes);
app.use('/cuentas', cuentasRoutes);
app.use('/trabajo-taller', trabajoTallerRoutes);
app.use('/usuarios', usuariosRoutes);

const ___filename = fileURLToPath(import.meta.url);
const ___dirname = path.dirname(___filename);


if(process.env.NODE_ENV === 'production') {
  const distPath = path.join(___dirname, '../client-vite/dist');
  app.use(express.static(distPath));
  app.get('*', (_req, res)=>
    res.sendFile(path.join(distPath, 'index.html') 
  ));
}

// Puerto
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});
