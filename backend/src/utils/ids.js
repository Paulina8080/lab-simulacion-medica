// src/utils/ids.js
// Genera identificadores con prefijo legible, igual al formato del frontend.
// Ejemplo: nuevoId('res') -> 'res-a1b2c3d4'

import { randomBytes } from 'node:crypto';

/**
 * @param {string} prefijo  Prefijo corto, sin guión (ej. 'res', 'eq', 'usr')
 * @returns {string}
 */
export function nuevoId(prefijo) {
  const sufijo = randomBytes(4).toString('hex'); // 8 caracteres hex
  return `${prefijo}-${sufijo}`;
}
