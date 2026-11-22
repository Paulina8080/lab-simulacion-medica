// src/app.js
// Configuración de la aplicación Express y montaje de middlewares y módulos.

import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { modulos } from './modulos/index.js';
import { ahora } from './utils/reloj.js';
import { ok } from './utils/respuestas.js';
import { manejarErrores, manejarRutaNoEncontrada } from './middleware/manejarErrores.js';

export function crearApp() {
  const app = express();

  // Middlewares globales
  app.use(cors({ origin: config.corsOrigen, credentials: true }));
  app.use(express.json());

  // Endpoint de salud (público)
  app.get('/api/salud', (req, res) => {
    ok(res, { estado: 'ok', hora: ahora(req) });
  });

  // Montaje automático de módulos registrados
  for (const { prefijo, router } of modulos) {
    app.use(`/api${prefijo}`, router);
  }

  // Manejo de 404 para rutas no existentes
  app.use(manejarRutaNoEncontrada);

  // Manejo centralizado de errores
  app.use(manejarErrores);

  return app;
}
