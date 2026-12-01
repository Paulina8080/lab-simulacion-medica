// src/modulos/notificaciones/acciones.js
// Mapa de acciones para POST /api/notificaciones/:id/hecho.
// Importa los servicios de otros módulos de forma perezosa porque pueden no existir aún.

import { ApiError } from '../../utils/errores.js';

async function importarServicio(ruta, nombreFuncion) {
  try {
    const mod = await import(ruta);
    if (typeof mod[nombreFuncion] !== 'function') {
      throw ApiError.noImplementado();
    }
    return mod[nombreFuncion];
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.code === 'ERR_MODULE_NOT_FOUND') {
      throw ApiError.noImplementado();
    }
    throw err;
  }
}

const MANEJADORES = {
  reserva_por_autorizar: async (notif, usuarioId, ahora) => {
    const fn = await importarServicio('../reservas/decisiones.js', 'aprobarReserva');
    return fn(notif.reservaId, usuarioId, ahora);
  },
  // En reservas recurrentes la alerta es de una sesión: se marca el montaje de esa fecha
  montaje_pendiente: async (notif, usuarioId, ahora) => {
    if (!notif.reservaId) {
      throw ApiError.validacion('Esta alerta de montaje no tiene una reserva asociada.');
    }
    const fn = await importarServicio('../reservas/decisiones.js', 'cambiarEstadoMontaje');
    return fn(notif.reservaId, 'montaje_terminado', usuarioId, ahora, notif.fechaSesion ?? undefined);
  }
};

/**
 * Ejecuta la acción asociada al tipo de notificación.
 * @param {object} notificacion
 * @param {string} usuarioId
 * @param {string} ahora
 */
export async function ejecutarAccionHecho(notificacion, usuarioId, ahora) {
  const manejador = MANEJADORES[notificacion.tipo];
  if (!manejador) {
    throw ApiError.validacion('Este tipo de notificación no tiene una acción de Hecho asociada.');
  }
  return manejador(notificacion, usuarioId, ahora);
}
