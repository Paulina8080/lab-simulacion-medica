// src/compartido/disponibilidad.js
// Consultas compartidas de disponibilidad de equipos y cruces de espacios.

import { obtener, listar } from '../db/index.js';
import { ApiError } from '../utils/errores.js';

/**
 * Convierte 'HH:MM' a minutos desde las 00:00.
 * @param {string} hhmm
 * @returns {number}
 */
export function aMinutos(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Convierte minutos desde las 00:00 a 'HH:MM'.
 * @param {number} min
 * @returns {string}
 */
export function aHora(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Calcula la cantidad disponible de un equipo en una fecha y franja horaria.
 * No descuenta salidas de bienes fuera de sede (lo refinará el módulo de equipos/salidas).
 * @param {string} equipoId
 * @param {string} fecha  'YYYY-MM-DD'
 * @param {string} horaInicio  'HH:MM'
 * @param {string} horaFin  'HH:MM'
 * @param {{ excluirReservaId?: string }} [opciones]
 * @returns {number}
 */
export function cantidadDisponibleEquipo(equipoId, fecha, horaInicio, horaFin, { excluirReservaId } = {}) {
  const equipo = obtener(
    'SELECT id, cantidadTotal, cantidadFueraDeServicio FROM equipos WHERE id = ?',
    [equipoId]
  );
  if (!equipo) {
    throw ApiError.noEncontrado('El equipo');
  }

  let sql = `
    SELECT re.cantidad, r.horaInicio, r.horaFin
    FROM reserva_equipos re
    JOIN reservas r ON r.id = re.reservaId
    WHERE re.equipoId = ?
      AND r.fecha = ?
      AND r.estado IN ('pendiente', 'confirmada')
      AND (r.asistencia IS NULL OR r.asistencia != 'no_asistio')
  `;
  const params = [equipoId, fecha];

  if (excluirReservaId) {
    sql += ' AND r.id != ?';
    params.push(excluirReservaId);
  }

  const filas = listar(sql, params);
  const ini = aMinutos(horaInicio);
  const fin = aMinutos(horaFin);

  let reservado = 0;
  for (const f of filas) {
    const oIni = aMinutos(f.horaInicio);
    const oFin = aMinutos(f.horaFin);
    if (ini < oFin && fin > oIni) {
      reservado += f.cantidad;
    }
  }

  return Math.max(0, equipo.cantidadTotal - equipo.cantidadFueraDeServicio - reservado);
}

/**
 * Obtiene el tiempo de montaje configurado (por defecto 15 minutos).
 * @returns {number}
 */
function obtenerTiempoMontajeDefault() {
  const fila = obtener("SELECT valor FROM configuracion WHERE clave = 'tiempoMontajeMin'");
  const parsed = parseInt(fila?.valor ?? '15', 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 15;
}

/**
 * Busca reservas que se cruzan (por solapamiento o tiempo de montaje) en los espacios indicados.
 * @param {object} params
 * @param {string[]} params.espacioIds
 * @param {string} params.fecha  'YYYY-MM-DD'
 * @param {string} params.horaInicio  'HH:MM'
 * @param {string} params.horaFin  'HH:MM'
 * @param {number} [params.tiempoMontajeMin]
 * @param {string} [params.excluirReservaId]
 * @returns {Array<{ reservaId: string, espacioId: string, tipo: 'choque'|'montaje', horaInicio: string, horaFin: string, puedeEmpezarDesde: string|null }>}
 */
export function reservasQueSeCruzan({
  espacioIds,
  fecha,
  horaInicio,
  horaFin,
  tiempoMontajeMin,
  excluirReservaId
}) {
  if (!Array.isArray(espacioIds) || espacioIds.length === 0) {
    return [];
  }

  const montaje = tiempoMontajeMin ?? obtenerTiempoMontajeDefault();
  const placeholders = espacioIds.map(() => '?').join(', ');

  let sql = `
    SELECT r.id AS reservaId, re.espacioId, r.horaInicio, r.horaFin
    FROM reserva_espacios re
    JOIN reservas r ON r.id = re.reservaId
    WHERE re.espacioId IN (${placeholders})
      AND r.fecha = ?
      AND r.estado IN ('pendiente', 'confirmada')
      AND (r.asistencia IS NULL OR r.asistencia != 'no_asistio')
  `;
  const params = [...espacioIds, fecha];

  if (excluirReservaId) {
    sql += ' AND r.id != ?';
    params.push(excluirReservaId);
  }

  const filas = listar(sql, params);
  const nuevaIni = aMinutos(horaInicio);
  const nuevaFin = aMinutos(horaFin);
  const conflictos = [];

  for (const f of filas) {
    const otraIni = aMinutos(f.horaInicio);
    const otraFin = aMinutos(f.horaFin);

    const esChoque = nuevaIni < otraFin && nuevaFin > otraIni;
    const esMontaje = !esChoque && nuevaIni < (otraFin + montaje) && (nuevaFin + montaje) > otraIni;

    if (!esChoque && !esMontaje) continue;

    conflictos.push({
      reservaId: f.reservaId,
      espacioId: f.espacioId,
      tipo: esChoque ? 'choque' : 'montaje',
      horaInicio: f.horaInicio,
      horaFin: f.horaFin,
      puedeEmpezarDesde: nuevaIni > otraIni ? aHora(otraFin + montaje) : null
    });
  }

  return conflictos;
}
