// src/server.js
// Punto de entrada del servidor.

import { config } from './config.js';
import { crearApp } from './app.js';
import { obtenerDB } from './db/index.js';

// Inicializar conexión a la base de datos
obtenerDB();

const app = crearApp();

app.listen(config.puerto, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${config.puerto}`);
  console.log(`   Salud: http://localhost:${config.puerto}/api/salud`);
});
