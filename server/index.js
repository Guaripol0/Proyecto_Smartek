const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();

// Rutas backend
const otRoutes = require('./routes/ot.routes.js');
const equipoRoutes = require('./routes/equipo.routes.js');
const listadoRoutes = require('./routes/listado.routes.js');
const authRoutes = require('./routes/auth.routes.js');

// Middleware
app.use(cors());
app.use(express.json());

// Rutas API
app.use('/ot', otRoutes);
app.use('/equipo', equipoRoutes);
app.use('/listado', listadoRoutes);
app.use('/auth', authRoutes);

// Servir frontend solo en producción
if (process.env.NODE_ENV === 'production') {
  const distPath = path.join(__dirname, '../client-vite/dist');
  app.use(express.static(distPath));

  // Para rutas que no son API, devolver index.html
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Puerto
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});
