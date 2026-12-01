// src/modulos/reservas/avisos.js
// Alertas que genera el módulo de reservas (mismos textos que src/utils/alertas.js del front).
// Todas usan claveUnica para que repetir la acción no duplique la alerta.

import { obtener } from '../../db/index.js';
import { notificarTecnicos, notificarDocente } from '../notificaciones/servicio.js';

function nombreEspacio(espacioId) {
  return obtener('SELECT nombre FROM espacios WHERE id = ?', [espacioId])?.nombre ?? espacioId;
}

function nombrePractica(practicaId) {
  return obtener('SELECT nombre FROM practicas WHERE id = ?', [practicaId])?.nombre ?? 'una práctica';
}

function recortar(texto, max = 140) {
  const plano = String(texto || '').replace(/\s+/g, ' ').trim();
  return plano.length > max ? `${plano.slice(0, max).trimEnd()}…` : plano;
}

/** Aviso a los técnicos: hay una reserva esperando aprobación. */
export function avisarReservaPorAutorizar(reserva, solicitanteNombre, ahoraStr, { requiereRevision = false, claveExtra = '' } = {}) {
  return notificarTecnicos({
    tipo: 'reserva_por_autorizar',
    titulo: `Reserva por autorizar #${reserva.id}`,
    mensaje: `${solicitanteNombre} solicita práctica '${nombrePractica(reserva.practicaId)}' en ${nombreEspacio(reserva.espacioId)} para el ${reserva.fecha} (${reserva.horaInicio} - ${reserva.horaFin}).`,
    severidad: requiereRevision ? 'aviso' : 'info',
    reservaId: reserva.id,
    requiereHecho: 1,
    claveBase: `reserva_por_autorizar:${reserva.id}${claveExtra}`,
    creadaEn: ahoraStr
  });
}

/** Aviso a los técnicos: Coordinación creó y aprobó una reserva (hay que preparar el montaje). */
export function avisarReservaDeCoordinacion(reserva, creadorNombre, ahoraStr) {
  return notificarTecnicos({
    tipo: 'reserva_coordinacion',
    titulo: `Reserva aprobada por Coordinación #${reserva.id}`,
    mensaje: `${creadorNombre || 'Coordinación'} creó y aprobó '${nombrePractica(reserva.practicaId)}' en ${nombreEspacio(reserva.espacioId)} para el ${reserva.fecha} (${reserva.horaInicio} - ${reserva.horaFin}). Preparar el montaje.`,
    severidad: 'aviso',
    reservaId: reserva.id,
    fechaSesion: reserva.fecha,
    requiereHecho: 0,
    claveBase: `reserva_coordinacion:${reserva.id}`,
    creadaEn: ahoraStr
  });
}

/**
 * Aviso al docente por una decisión sobre su reserva.
 * @param {object} reserva  Fila de `reservas` ya actualizada
 * @param {'reserva_aprobada'|'reserva_rechazada'|'reserva_cancelada'} tipo
 * @param {{ fecha?: string|null, motivo?: string|null, observacionTecnico?: string|null, ahoraStr: string }} opciones
 *   fecha: sesión afectada (null si es toda la reserva)
 */
export function avisarDocente(reserva, tipo, { fecha = null, motivo = null, observacionTecnico = null, ahoraStr }) {
  const espacio = nombreEspacio(reserva.espacioId);
  const cuando = fecha || reserva.fecha;
  let titulo;
  let mensaje;
  let severidad;

  if (tipo === 'reserva_aprobada') {
    titulo = 'Reserva aprobada';
    severidad = 'exito';
    const lineas = [fecha ? `Tu solicitud del ${fecha} fue aprobada.` : 'Tu solicitud fue aprobada.'];
    // Los faltantes solo se informan si el técnico lo decidió al aprobar
    const faltantes = reserva.informarFaltantes ? parsearFaltantes(reserva.faltantesEquipos) : [];
    if (faltantes.length) {
      const visibles = faltantes.slice(0, 3).map((f) => f.nombre);
      const resto = faltantes.length - visibles.length;
      lineas.push(
        `Equipos con disponibilidad limitada: ${resto > 0 ? `${visibles.join(', ')} y ${resto} más` : visibles.join(', ')}.`
      );
    }
    if (observacionTecnico) {
      lineas.push(`Indicaciones del laboratorio: ${recortar(observacionTecnico)}`);
    }
    mensaje = lineas.join('\n');
  } else {
    const verbo = tipo === 'reserva_rechazada' ? 'rechazada' : 'cancelada';
    titulo = tipo === 'reserva_rechazada' ? 'Reserva rechazada' : 'Reserva cancelada';
    severidad = 'aviso';
    mensaje = `Tu reserva del ${cuando} en ${espacio} fue ${verbo}.${motivo ? ` Motivo: ${motivo}` : ''}`;
  }

  return notificarDocente(reserva.docenteId, {
    tipo,
    titulo,
    mensaje,
    motivo,
    severidad,
    reservaId: reserva.id,
    fechaSesion: fecha,
    requiereHecho: 0,
    claveUnica: `${tipo}:${reserva.id}:${fecha ?? 'todas'}:${ahoraStr}`,
    creadaEn: ahoraStr
  });
}

function parsearFaltantes(texto) {
  try {
    return texto ? JSON.parse(texto) : [];
  } catch {
    return [];
  }
}
