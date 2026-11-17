// src/middleware/requerirRol.js
// Exige que el usuario autenticado tenga uno de los roles indicados.
// Debe usarse DESPUÉS de autenticar.

import { ApiError } from '../utils/errores.js';

/**
 * @param {...string} roles  Roles permitidos (ej. 'coordinacion', 'tecnico')
 */
export function requerirRol(...roles) {
  return (req, res, next) => {
    if (!req.usuario) {
      return next(ApiError.noAutenticado());
    }
    if (!roles.includes(req.usuario.rol)) {
      return next(ApiError.sinPermiso(
        `Esta acción requiere uno de los siguientes roles: ${roles.join(', ')}.`
      ));
    }
    next();
  };
}
