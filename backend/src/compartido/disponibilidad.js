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

  // Estado y asistencia se leen por sesión (fecha); sin fila de sesión se usa la de la reserva.
  let sql = `
    SELECT re.cantidad, r.horaInicio, r.horaFin
    FROM reserva_equipos re
    JOIN reservas r ON r.id = re.reservaId
    LEFT JOIN reserva_sesiones s ON s.reservaId = r.id AND s.fecha = ?
    WHERE re.equipoId = ?
      AND (s.fecha IS NOT NULL OR r.fecha = ?)
      AND COALESCE(s.estado, r.estado) IN ('pendiente', 'confirmada')
      AND (COALESCE(s.asistencia, r.asistencia) IS NULL
           OR COALESCE(s.asistencia, r.asistencia) != 'no_asistio')
  `;
  const params = [fecha, equipoId, fecha];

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

  // Segundo descuento: salidas de bienes en estado 'aprobada' o 'fuera_de_sede'
  // cuya ventana fechaSalida..fechaRegreso incluya `fecha` (comparación por día completo).
  // Si la salida pertenece a una reserva de la misma fecha consultada, no se descuenta
  // para no contar dos veces lo que ya está en reserva_equipos.
  const filasSalidas = listar(
    `SELECT (sbi.cantidad - sbi.cantidadDevuelta) AS pendiente,
            sb.reservaId,
            r.fecha AS reservaFecha
     FROM salidas_bienes_items sbi
     JOIN salidas_bienes sb ON sb.id = sbi.salidaId
     LEFT JOIN reservas r ON r.id = sb.reservaId
     WHERE sbi.equipoId = ?
       AND sb.estado IN ('aprobada', 'fuera_de_sede')
       AND sbi.cantidadDevuelta < sbi.cantidad
       AND (sb.fechaSalida IS NULL OR substr(sb.fechaSalida, 1, 10) <= ?)
       AND (sb.fechaRegreso IS NULL OR substr(sb.fechaRegreso, 1, 10) >= ?)`,
    [equipoId, fecha, fecha]
  );

  let enSalidas = 0;
  for (const s of filasSalidas) {
    if (s.reservaId && s.reservaFecha === fecha) continue;
    enSalidas += s.pendiente;
  }

  return Math.max(0, equipo.cantidadTotal - equipo.cantidadFueraDeServicio - reservado - enSalidas);
}

/**
 * Calcula cuántas unidades de un equipo están fuera de sede hoy (en salidas aprobadas o fuera_de_sede sin devolver).
 * @param {string} equipoId
 * @param {string} fechaHoy  'YYYY-MM-DD'
 * @returns {number}
 */
export function cantidadFueraDeSedeEquipo(equipoId, fechaHoy) {
  const fila = obtener(
    `SELECT COALESCE(SUM(sbi.cantidad - sbi.cantidadDevuelta), 0) AS total
     FROM salidas_bienes_items sbi
     JOIN salidas_bienes sb ON sb.id = sbi.salidaId
     WHERE sbi.equipoId = ?
       AND sbi.cantidadDevuelta < sbi.cantidad
       AND (
         sb.estado = 'fuera_de_sede'
         OR (
           sb.estado = 'aprobada'
           AND (sb.fechaSalida IS NULL OR substr(sb.fechaSalida, 1, 10) <= ?)
           AND (sb.fechaRegreso IS NULL OR substr(sb.fechaRegreso, 1, 10) >= ?)
         )
       )`,
    [equipoId, fechaHoy, fechaHoy]
  );
  return fila?.total ?? 0;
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
 * Espacios que se bloquean entre sí al reservar los indicados:
 *  - el mismo espacio;
 *  - un módulo bloquea el aula completa (fila con esModulo = 0 y el mismo `aula`);
 *  - el aula completa bloquea todos sus módulos.
 * Dos módulos distintos del mismo aula NO se bloquean entre sí. Las salas independientes que
 * comparten número de aula pero no tienen módulos (p. ej. aula 307) tampoco se bloquean.
 * @param {string[]} espacioIds
 * @returns {Set<string>}
 */
export function espaciosQueBloquean(espacioIds) {
  const ids = new Set(espacioIds);
  for (const id of espacioIds) {
    const e = obtener('SELECT id, aula, esModulo FROM espacios WHERE id = ?', [id]);
    if (!e?.aula) continue;
    if (e.esModulo) {
      for (const f of listar('SELECT id FROM espacios WHERE aula = ? AND esModulo = 0', [e.aula])) {
        ids.add(f.id);
      }
    } else {
      for (const f of listar('SELECT id FROM espacios WHERE aula = ? AND esModulo = 1', [e.aula])) {
        ids.add(f.id);
      }
    }
  }
  return ids;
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
  const bloqueados = [...espaciosQueBloquean(espacioIds)];
  const placeholders = bloqueados.map(() => '?').join(', ');

  let sql = `
    SELECT r.id AS reservaId, re.espacioId, r.horaInicio, r.horaFin
    FROM reserva_espacios re
    JOIN reservas r ON r.id = re.reservaId
    LEFT JOIN reserva_sesiones s ON s.reservaId = r.id AND s.fecha = ?
    WHERE re.espacioId IN (${placeholders})
      AND (s.fecha IS NOT NULL OR r.fecha = ?)
      AND COALESCE(s.estado, r.estado) IN ('pendiente', 'confirmada')
      AND (COALESCE(s.asistencia, r.asistencia) IS NULL
           OR COALESCE(s.asistencia, r.asistencia) != 'no_asistio')
  `;
  const params = [fecha, ...bloqueados, fecha];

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
