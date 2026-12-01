// src/modulos/reservas/decisiones.js
// Aprobar, rechazar y cancelar reservas, y registrar asistencia y montaje.
// Todo se puede aplicar a la reserva completa o a una sola sesión (`fecha`).
// El estado de una sesión es el suyo (reserva_sesiones.estado) o, si no tiene, el general de la reserva.

import { obtener, listar, ejecutar, transaccion } from '../../db/index.js';
import { ApiError } from '../../utils/errores.js';
import { cerrarRelacionadas } from '../notificaciones/servicio.js';
import { salidasQueBloqueanReserva } from '../salidas-bienes/servicio.js';
import { enriquecerReserva, esDelUsuario, registrarHistorial } from './servicio.js';
import { sesionesConEstado } from './edicion.js';
import { avisarDocente } from './avisos.js';

const ETIQUETA_ESTADO = {
  pendiente: 'pendiente',
  confirmada: 'aprobada',
  rechazada: 'rechazada',
  cancelada: 'cancelada'
};

function cargarReserva(id) {
  const r = obtener('SELECT * FROM reservas WHERE id = ?', [id]);
  if (!r) throw ApiError.noEncontrado('La reserva');
  return r;
}

const detalle = (id) => enriquecerReserva(obtener('SELECT * FROM reservas WHERE id = ?', [id]), { detalle: true });

function sesionDe(sesiones, fecha) {
  const s = sesiones.find((x) => x.fecha === fecha);
  if (!s) {
    throw ApiError.validacion('La reserva no tiene una sesión en esa fecha.', [
      { campo: 'fecha', mensaje: `No hay sesión el ${fecha}.` }
    ]);
  }
  return s;
}

/**
 * Cuando todas las sesiones vivas quedaron en el mismo estado, la reserva pasa a ese estado general.
 * @returns {string} estado general resultante
 */
function sincronizarEstadoGeneral(id) {
  const r = cargarReserva(id);
  const estados = sesionesConEstado(r).map((s) => s.estadoEfectivo);
  let nuevo = null;
  if (estados.length && estados.every((e) => e === 'cancelada')) {
    nuevo = 'cancelada';
  } else if (estados.length && estados.every((e) => e === 'rechazada' || e === 'cancelada')) {
    nuevo = estados.every((e) => e === 'rechazada') ? 'rechazada' : 'cancelada';
  } else {
    const vivas = estados.filter((e) => e !== 'cancelada' && e !== 'rechazada');
    if (vivas.length && vivas.every((e) => e === 'confirmada')) nuevo = 'confirmada';
  }
  if (nuevo && nuevo !== r.estado) {
    ejecutar('UPDATE reservas SET estado = ? WHERE id = ?', [nuevo, id]);
    return nuevo;
  }
  return r.estado;
}

/**
 * Cambia el estado de una sesión o de toda la reserva.
 * @param {string[]} permitidos  Estados desde los que se acepta el cambio
 */
function aplicarEstado(reserva, nuevoEstado, { fecha, motivo, ahoraStr, permitidos }) {
  const sesiones = sesionesConEstado(reserva);
  if (fecha) {
    const s = sesionDe(sesiones, fecha);
    if (!permitidos.includes(s.estadoEfectivo)) {
      throw ApiError.conflicto(
        `La sesión del ${fecha} está ${ETIQUETA_ESTADO[s.estadoEfectivo]}: no se puede pasar a ${ETIQUETA_ESTADO[nuevoEstado]}.`
      );
    }
    ejecutar(
      'UPDATE reserva_sesiones SET estado = ?, motivo = ?, actualizadoEn = ? WHERE reservaId = ? AND fecha = ?',
      [nuevoEstado, motivo ?? null, ahoraStr, reserva.id, fecha]
    );
    return;
  }
  const objetivo = sesiones.filter((s) => permitidos.includes(s.estadoEfectivo));
  if (objetivo.length === 0) {
    throw ApiError.conflicto(
      `La reserva está ${ETIQUETA_ESTADO[reserva.estado]}: no se puede pasar a ${ETIQUETA_ESTADO[nuevoEstado]}.`
    );
  }
  for (const s of objetivo) {
    ejecutar(
      'UPDATE reserva_sesiones SET estado = ?, motivo = ?, actualizadoEn = ? WHERE reservaId = ? AND fecha = ?',
      [nuevoEstado, motivo ?? null, ahoraStr, reserva.id, s.fecha]
    );
  }
  ejecutar('UPDATE reservas SET estado = ? WHERE id = ?', [nuevoEstado, reserva.id]);
}

/* ------------------------------------------------------------------ */

/**
 * Aprueba una reserva (o una sesión). No se bloquea por equipos faltantes: el técnico decide.
 * Sí se bloquea mientras tenga salidas de bienes por resolver.
 * Es la función que ejecuta el botón "Hecho" de la alerta `reserva_por_autorizar`.
 * @param {string} id
 * @param {string} usuarioId
 * @param {string} ahoraStr
 * @param {{ fecha?: string, observacionTecnico?: string|null, informarFaltantes?: boolean }} [opciones]
 */
export function aprobarReserva(id, usuarioId, ahoraStr, { fecha, observacionTecnico, informarFaltantes } = {}) {
  const r = cargarReserva(id);
  const bloqueantes = salidasQueBloqueanReserva(id);
  if (bloqueantes.length > 0) {
    throw ApiError.conflicto(
      `No se puede aprobar la reserva: tiene ${bloqueantes.length} salida(s) de bienes sin autorizar (${bloqueantes.map((b) => `${b.id}: ${b.estado}`).join(', ')}).`
    );
  }
  const obs = String(observacionTecnico ?? '').trim() || null;

  transaccion(() => {
    aplicarEstado(r, 'confirmada', { fecha, ahoraStr, permitidos: ['pendiente'] });
    ejecutar(
      `UPDATE reservas SET observacionTecnico = ?, informarFaltantes = ?, decididaPorId = ?, decididaEn = ?,
                           motivoDecision = NULL, actualizadoEn = ?
       WHERE id = ?`,
      [obs, informarFaltantes === false ? 0 : 1, usuarioId, ahoraStr, ahoraStr, id]
    );
    sincronizarEstadoGeneral(id);
    registrarHistorial(id, usuarioId, fecha ? `Aprobada (sesión ${fecha})` : 'Aprobada', ahoraStr, {
      detalle: obs,
      sesionFecha: fecha ?? null
    });
  });

  const actual = cargarReserva(id);
  if (actual.estado !== 'pendiente') {
    cerrarRelacionadas({ tipos: ['reserva_por_autorizar'], reservaId: id, estado: 'hecha' }, ahoraStr);
  }
  if (actual.docenteId !== usuarioId) {
    avisarDocente(actual, 'reserva_aprobada', { fecha: fecha ?? null, observacionTecnico: obs, ahoraStr });
  }
  return detalle(id);
}

/**
 * Rechaza una reserva (o una sesión). El motivo es obligatorio y hace de observación si no hay otra.
 * @param {{ motivo: string, observacionTecnico?: string|null, fecha?: string }} datos
 */
export function rechazarReserva(id, usuarioId, ahoraStr, { motivo, observacionTecnico, fecha } = {}) {
  const r = cargarReserva(id);
  const motivoLimpio = String(motivo ?? '').trim();
  if (!motivoLimpio) {
    throw ApiError.validacion('El motivo de rechazo es obligatorio.', [
      { campo: 'motivo', mensaje: 'El motivo de rechazo es obligatorio.' }
    ]);
  }
  const obs = String(observacionTecnico ?? '').trim() || motivoLimpio;

  transaccion(() => {
    aplicarEstado(r, 'rechazada', { fecha, motivo: motivoLimpio, ahoraStr, permitidos: ['pendiente'] });
    ejecutar(
      `UPDATE reservas SET observacionTecnico = ?, decididaPorId = ?, decididaEn = ?, motivoDecision = ?, actualizadoEn = ?
       WHERE id = ?`,
      [obs, usuarioId, ahoraStr, motivoLimpio, ahoraStr, id]
    );
    sincronizarEstadoGeneral(id);
    registrarHistorial(id, usuarioId, fecha ? `Rechazada (sesión ${fecha})` : 'Rechazada', ahoraStr, {
      detalle: motivoLimpio,
      sesionFecha: fecha ?? null
    });
  });

  const actual = cargarReserva(id);
  if (actual.estado !== 'pendiente') {
    cerrarRelacionadas({ tipos: ['reserva_por_autorizar'], reservaId: id, estado: 'revisada' }, ahoraStr);
  }
  if (actual.docenteId !== usuarioId) {
    avisarDocente(actual, 'reserva_rechazada', { fecha: fecha ?? null, motivo: motivoLimpio, observacionTecnico: obs, ahoraStr });
  }
  return detalle(id);
}

/**
 * Cancela una reserva (o una sesión). Si todas las sesiones quedan canceladas, la reserva queda cancelada.
 * El docente solo cancela las suyas; técnico y Coordinación cancelan cualquiera.
 * @param {{ motivo: string, fecha?: string }} datos
 */
export function cancelarReserva(id, usuario, ahoraStr, { motivo, fecha } = {}) {
  const r = cargarReserva(id);
  if (usuario.rol === 'docente' && !esDelUsuario(r, usuario)) {
    throw ApiError.sinPermiso('Solo puedes cancelar tus propias reservas.');
  }
  const motivoLimpio = String(motivo ?? '').trim();
  if (!motivoLimpio) {
    throw ApiError.validacion('El motivo de cancelación es obligatorio.', [
      { campo: 'motivo', mensaje: 'El motivo de cancelación es obligatorio.' }
    ]);
  }

  transaccion(() => {
    aplicarEstado(r, 'cancelada', { fecha, motivo: motivoLimpio, ahoraStr, permitidos: ['pendiente', 'confirmada'] });
    if (!fecha) {
      ejecutar('UPDATE reservas SET motivoDecision = ?, actualizadoEn = ? WHERE id = ?', [motivoLimpio, ahoraStr, id]);
    }
    sincronizarEstadoGeneral(id);
    registrarHistorial(id, usuario.id, fecha ? `Cancelada (sesión ${fecha})` : 'Cancelada', ahoraStr, {
      detalle: motivoLimpio,
      sesionFecha: fecha ?? null
    });
  });

  // Las alertas de esa reserva (o sesión) dejan de tener sentido para los técnicos
  cerrarRelacionadas(
    {
      tipos: ['reserva_por_autorizar', 'reserva_coordinacion', 'practica_proxima', 'montaje_pendiente'],
      reservaId: id,
      fechaSesion: fecha ?? null,
      estado: 'revisada'
    },
    ahoraStr
  );
  const actual = cargarReserva(id);
  if (actual.docenteId !== usuario.id) {
    avisarDocente(actual, 'reserva_cancelada', { fecha: fecha ?? null, motivo: motivoLimpio, ahoraStr });
  }
  return detalle(id);
}

/* ------------------------------------------------------------------ */

/** Resuelve la sesión sobre la que actúan asistencia y montaje (solo sesiones aprobadas). */
function sesionAprobada(r, fecha) {
  const sesiones = sesionesConEstado(r);
  if (sesiones.length > 1 && !fecha) {
    throw ApiError.validacion('Indica la fecha de la sesión.', [
      { campo: 'fecha', mensaje: 'La fecha es obligatoria en reservas recurrentes.' }
    ]);
  }
  const s = fecha ? sesionDe(sesiones, fecha) : sesiones[0];
  if (s.estadoEfectivo !== 'confirmada') {
    throw ApiError.conflicto(
      `La sesión del ${s.fecha} está ${ETIQUETA_ESTADO[s.estadoEfectivo]}: solo se gestionan sesiones aprobadas.`
    );
  }
  return { sesion: s, esUnica: sesiones.length === 1 };
}

/**
 * Registra la asistencia de una sesión. `no_asistio` libera el espacio y los equipos solo en esa fecha.
 * @param {{ asistencia: 'asistio'|'no_asistio', fecha?: string }} datos
 */
export function registrarAsistencia(id, usuarioId, ahoraStr, { asistencia, fecha } = {}) {
  const r = cargarReserva(id);
  const { sesion, esUnica } = sesionAprobada(r, fecha);

  transaccion(() => {
    ejecutar(
      'UPDATE reserva_sesiones SET asistencia = ?, actualizadoEn = ? WHERE reservaId = ? AND fecha = ?',
      [asistencia, ahoraStr, id, sesion.fecha]
    );
    ejecutar(
      `UPDATE reservas SET asistenciaRegistradaPorId = ?, asistenciaRegistradaEn = ?, actualizadoEn = ?
       ${esUnica ? ', asistencia = ?' : ''} WHERE id = ?`,
      esUnica ? [usuarioId, ahoraStr, ahoraStr, asistencia, id] : [usuarioId, ahoraStr, ahoraStr, id]
    );
    registrarHistorial(
      id,
      usuarioId,
      asistencia === 'no_asistio' ? 'Marcada como no asistió (espacio liberado)' : 'Asistencia registrada',
      ahoraStr,
      { sesionFecha: sesion.fecha }
    );
  });

  cerrarRelacionadas(
    { tipos: ['practica_proxima'], reservaId: id, fechaSesion: sesion.fecha, estado: 'hecha' },
    ahoraStr
  );
  if (asistencia === 'no_asistio') {
    cerrarRelacionadas(
      { tipos: ['montaje_pendiente'], reservaId: id, fechaSesion: sesion.fecha, estado: 'revisada' },
      ahoraStr
    );
  }
  return detalle(id);
}

/**
 * Cambia el estado de montaje de una sesión (o de la reserva si es de una sola fecha).
 */
export function cambiarEstadoMontaje(id, estadoMontaje, usuarioId, ahoraStr, fecha) {
  const r = cargarReserva(id);
  const { sesion, esUnica } = sesionAprobada(r, fecha);

  transaccion(() => {
    ejecutar(
      'UPDATE reserva_sesiones SET estadoMontaje = ?, actualizadoEn = ? WHERE reservaId = ? AND fecha = ?',
      [estadoMontaje, ahoraStr, id, sesion.fecha]
    );
    if (esUnica) {
      ejecutar('UPDATE reservas SET estadoMontaje = ?, actualizadoEn = ? WHERE id = ?', [estadoMontaje, ahoraStr, id]);
    }
    registrarHistorial(id, usuarioId, `Montaje: ${estadoMontaje.replace('_', ' ')}`, ahoraStr, {
      sesionFecha: sesion.fecha
    });
  });

  if (estadoMontaje !== 'pendiente_montaje') {
    cerrarRelacionadas(
      { tipos: ['montaje_pendiente'], reservaId: id, fechaSesion: sesion.fecha, estado: 'hecha' },
      ahoraStr
    );
  }
  return detalle(id);
}
