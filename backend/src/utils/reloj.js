// src/utils/reloj.js
// Reloj simulado para la demostración.
// Si la petición trae X-Reloj-Simulado con formato YYYY-MM-DDTHH:MM:SS, usa ese valor.
// De lo contrario, devuelve la hora real de Colombia (America/Bogota).

const FORMATO_SIMULADO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;

/**
 * Devuelve la hora actual como string 'YYYY-MM-DDTHH:MM:SS'.
 * Respeta el encabezado X-Reloj-Simulado si es válido.
 * @param {import('express').Request} [req]
 * @returns {string}
 */
export function ahora(req) {
  const encabezado = req?.headers?.['x-reloj-simulado'];
  if (encabezado && FORMATO_SIMULADO.test(encabezado)) {
    return encabezado;
  }

  // Hora real en zona Colombia
  return new Date().toLocaleString('sv-SE', {
    timeZone: 'America/Bogota',
    hour12: false
  }).replace(' ', 'T');
}
