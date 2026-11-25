// src/utils/respuestas.js
// Helpers para devolver respuestas en el formato estándar { ok, data } / { ok, error }.

/**
 * Respuesta de éxito.
 * @param {import('express').Response} res
 * @param {any} data
 * @param {number} status  Código HTTP (default 200)
 * @param {object} [meta]  Metadatos opcionales (ej. paginación: { total, pagina, porPagina })
 */
export function ok(res, data, status = 200, meta = undefined) {
  const cuerpo = meta !== undefined ? { ok: true, data, meta } : { ok: true, data };
  res.status(status).json(cuerpo);
}

/**
 * Respuesta de error estándar.
 * Se usa principalmente desde manejarErrores.js.
 * @param {import('express').Response} res
 * @param {number} status
 * @param {string} codigo
 * @param {string} mensaje
 * @param {any[]} detalles
 */
export function error(res, status, codigo, mensaje, detalles = []) {
  res.status(status).json({ ok: false, error: { codigo, mensaje, detalles } });
}
