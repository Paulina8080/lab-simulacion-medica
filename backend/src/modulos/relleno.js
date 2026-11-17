// Helper para crear routers de relleno que respondan 501 (NO_IMPLEMENTADO) en cualquier ruta y método.

import { Router } from 'express';
import { ApiError } from '../utils/errores.js';

export function crearRouterRelleno() {
  const router = Router();
  router.all('*', (req, res, next) => {
    next(ApiError.noImplementado());
  });
  return router;
}
