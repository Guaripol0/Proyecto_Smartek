const express = require('express');
const cors = require('cors');
const app = express();
const otRoutes = require('./routes/ot.routes.js');
const equipoRoutes = require('./routes/equipo.routes.js');
const listadoRoutes = require('./routes/listado.routes.js');
const authRoutes = require('./routes/auth.routes.js');

app.use(cors());
app.use(express.json());

app.use('/ot', otRoutes);
app.use('/equipo', equipoRoutes);
app.use('/listado', listadoRoutes);
app.use('/auth', authRoutes);

app.listen(3001, () => {
  console.log('Servidor corriendo en puerto 3001');
});