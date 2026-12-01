// src/utils/reloj.js
// Hora actual de Colombia (America/Bogota) en formato 'YYYY-MM-DDTHH:MM:SS'.
// No hay reloj simulado: ninguna petición puede cambiar la hora del servidor.
// Las pruebas automáticas pueden fijarla con fijarRelojDePrueba, que solo funciona dentro de `node --test`.

let horaFijaDePrueba = null;

/** @returns {string} */
export function ahora() {
  if (horaFijaDePrueba) return horaFijaDePrueba;
  return new Date()
    .toLocaleString('sv-SE', { timeZone: 'America/Bogota', hour12: false })
    .replace(' ', 'T');
}

/**
 * Fija la hora que devuelve ahora() durante las pruebas (null la libera).
 * @param {string|null} valor  'YYYY-MM-DDTHH:MM:SS'
 */
export function fijarRelojDePrueba(valor) {
  if (!process.env.NODE_TEST_CONTEXT) {
    throw new Error('fijarRelojDePrueba solo se puede usar en las pruebas automáticas (node --test).');
  }
  horaFijaDePrueba = valor;
}
