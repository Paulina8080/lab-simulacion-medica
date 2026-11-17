// src/middleware/manejarErrores.js
// Manejador centralizado de errores y rutas no encontradas.

import { ApiError } from '../utils/errores.js';
import { error } from '../utils/respuestas.js';

export function manejarRutaNoEncontrada(req, res, next) {
  next(ApiError.noEncontrado(`La ruta ${req.method} ${req.path}`));
}

export function manejarErrores(err, req, res, next) {
  if (err instanceof ApiError) {
    return error(res, err.status, err.codigo, err.mensaje, err.detalles);
  }

  // Error de sintaxis en JSON entrante
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return error(res, 400, 'VALIDACION', 'El cuerpo de la petición no es un JSON válido.');
  }

  // Error inesperado
  console.error('[Error no controlado]', err);
  return error(
    res,
    500,
    'ERROR_INTERNO',
    'Ocurrió un error inesperado en el servidor.'
  );
}
