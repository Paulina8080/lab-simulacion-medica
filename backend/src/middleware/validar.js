// src/middleware/validar.js
// Valida el body, query o params usando un esquema Zod.
// Responde con VALIDACION si hay errores.

import { ApiError } from '../utils/errores.js';

/**
 * @param {import('zod').ZodTypeAny} esquema  Esquema Zod
 * @param {'body'|'query'|'params'} fuente     Dónde leer los datos (default 'body')
 */
export function validar(esquema, fuente = 'body') {
  return (req, res, next) => {
    const resultado = esquema.safeParse(req[fuente]);
    if (!resultado.success) {
      const detalles = resultado.error.errors.map(e => ({
        campo: e.path.join('.'),
        mensaje: e.message
      }));
      return next(ApiError.validacion('Datos de entrada inválidos.', detalles));
    }
    // Reemplaza con los datos validados y transformados por Zod
    req[fuente] = resultado.data;
    next();
  };
}
