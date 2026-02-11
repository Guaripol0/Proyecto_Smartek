import dotenv from 'dotenv';
import fs from 'node:fs';

if (fs.existsSync('/etc/smartek-api.env')) dotenv.config({ path: '/etc/smartek-api.env' });
else dotenv.config(); 

import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'http';
import { Server } from 'socket.io';

// Rutas
import otRoutes from './routes/ot.routes.js';
import equipoRoutes from './routes/equipo.routes.js';
import listadoRoutes from './routes/listado.routes.js';
import authRoutes from './routes/auth.routes.js';
import cuentasRoutes from './routes/cuentas.routes.js';
import trabajoTallerRoutes from './routes/trabajoTaller.routes.js';
import usuariosRoutes from './routes/usuario.routes.js';
import ocRoutes from './routes/oc.routes.js';
import proveedorRoutes from './routes/proveedor.routes.js';
import cotizPlanchasRoutes from './routes/cotiz_planchas.routes.js';
import hhRoutes from './routes/hh.routes.js';
import reportesRoutes from "./routes/reportes.routes.js";
import avanceManualRoutes from "./routes/avance_manual.routes.js"


const app = express();
const httpServer = createServer(app);

export const io = new Server(httpServer, { cors: { origin: '*' } });

io.on('connection', (socket) => {
  socket.on('join', ({ userId, areas }) => {
    socket.join(`user:${userId}`);
    areas.forEach(a => socket.join(`area:${a}`));
  });

  socket.on('disconnect', () => {
  });
});

// Middleware
app.use(cors());
app.use(express.json());

// Rutas
app.use('/ot', otRoutes);
app.use('/equipo', equipoRoutes);
app.use('/listado', listadoRoutes);
app.use('/auth', authRoutes);
app.use('/cuentas', cuentasRoutes);
app.use('/trabajo-taller', trabajoTallerRoutes);
app.use('/usuarios', usuariosRoutes);
app.use('/oc', ocRoutes);
app.use('/proveedor', proveedorRoutes);
app.use('/cotizacion', cotizPlanchasRoutes);
app.use('/hh', hhRoutes);
app.use('/reportes', reportesRoutes);
app.use('/avance-manual', avanceManualRoutes);


// Serve frontend en producción
/*const ___filename = fileURLToPath(import.meta.url);
const ___dirname = path.dirname(___filename);
if (process.env.NODE_ENV === 'production') {
  const distPath = path.join(___dirname, '../client-vite/dist');
  app.use(express.static(distPath));
  app.get('*', (_req, res) =>
    res.sendFile(path.join(distPath, 'index.html'))
  );
}
*/
// health dentro del router de la API
app.get('/health', (_req, res) => {
  res.json({ ok: true, nodeEnv: process.env.NODE_ENV, port: process.env.PORT || 'not-set' });
});

const HOST = process.env.HOST || '127.0.0.1';
const PORT = process.env.PORT || 3001;
httpServer.listen(PORT,HOST, () => {
  console.log(`Servidor corriendo en http://${HOST}:${PORT}`);
});
