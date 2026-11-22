// src/modulos/index.js
// Registro de módulos del sistema: prefijo -> router.
// app.js recorre este objeto y monta cada router automáticamente.

import authRouter from './auth/rutas.js';
import usuariosRouter from './usuarios/rutas.js';
import espaciosRouter from './espacios/rutas.js';
import practicasRouter from './practicas/rutas.js';
import equiposRouter from './equipos/rutas.js';
import reservasRouter from './reservas/rutas.js';
import salidasBienesRouter from './salidas-bienes/rutas.js';
import notificacionesRouter from './notificaciones/rutas.js';
import estadisticasRouter from './estadisticas/rutas.js';

export const modulos = [
  { prefijo: '/auth', router: authRouter },
  { prefijo: '/usuarios', router: usuariosRouter },
  { prefijo: '/espacios', router: espaciosRouter },
  { prefijo: '/practicas', router: practicasRouter },
  { prefijo: '/equipos', router: equiposRouter },
  { prefijo: '/reservas', router: reservasRouter },
  { prefijo: '/salidas-bienes', router: salidasBienesRouter },
  { prefijo: '/notificaciones', router: notificacionesRouter },
  { prefijo: '/estadisticas', router: estadisticasRouter }
];
