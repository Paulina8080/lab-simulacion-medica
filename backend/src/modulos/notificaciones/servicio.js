// src/modulos/notificaciones/servicio.js
// Servicio base de notificaciones (usado por notificaciones y por los módulos B, C y D).

import { obtener, listar, ejecutar } from '../../db/index.js';
import { nuevoId } from '../../utils/ids.js';
import { ahora as ahoraReloj } from '../../utils/reloj.js';
import {
  AVISO_PRACTICA_MIN,
  URGENTE_PRACTICA_MIN,
  AVISO_MONTAJE_MIN,
  PRESTAMO_POR_VENCER_HORAS
} from './config.js';

export const TIPOS_NOTIFICACION = [
  'reserva_por_autorizar',
  'prestamo_por_autorizar',
  'practica_proxima',
  'montaje_pendiente',
  'prestamo_por_vencer',
  'prestamo_vencido',
  'instrumental_incompleto',
  'reserva_aprobada',
  'reserva_rechazada',
  'reserva_cancelada',
  'reserva_coordinacion',
  'salida_aprobada',
  'salida_rechazada'
];

export const SEVERIDAD_ORDEN = {
  info: 1,
  exito: 2,
  aviso: 3,
  urgente: 4
};

/**
 * Crea una notificación. Si ya existe una con la misma claveUnica:
 * - No la duplica.
 * - Si sigue 'pendiente' y la severidad subió, la actualiza (escalada).
 */
export function crearNotificacion({
  tipo,
  destinatarioId,
  titulo,
  mensaje,
  severidad = 'info',
  reservaId = null,
  equipoId = null,
  salidaId = null,
  paqueteId = null,
  fechaSesion = null,
  motivo = null,
  requiereHecho = 0,
  claveUnica = null,
  creadaEn
}) {
  if (claveUnica) {
    const existente = obtener('SELECT * FROM notificaciones WHERE claveUnica = ?', [claveUnica]);
    if (existente) {
      const nivelNuevo = SEVERIDAD_ORDEN[severidad] ?? 0;
      const nivelActual = SEVERIDAD_ORDEN[existente.severidad] ?? 0;
      if (existente.estado === 'pendiente' && nivelNuevo > nivelActual) {
        ejecutar(
          `UPDATE notificaciones
           SET severidad = ?, titulo = ?, mensaje = ?, motivo = COALESCE(?, motivo)
           WHERE id = ?`,
          [severidad, titulo, mensaje, motivo ?? null, existente.id]
        );
        return obtener('SELECT * FROM notificaciones WHERE id = ?', [existente.id]);
      }
      return existente;
    }
  }

  const id = nuevoId('not');
  const fechaCreacion = creadaEn || ahoraReloj();

  ejecutar(
    `INSERT INTO notificaciones
      (id, tipo, destinatarioId, destinatarioRol, reservaId, equipoId, salidaId, paqueteId, fechaSesion, titulo, mensaje, motivo, severidad, estado, requiereHecho, claveUnica, creadaEn)
     VALUES (?, ?, ?, (SELECT rol FROM usuarios WHERE id = ?), ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente', ?, ?, ?)`,
    [
      id,
      tipo,
      destinatarioId,
      destinatarioId,
      reservaId ?? null,
      equipoId ?? null,
      salidaId ?? null,
      paqueteId ?? null,
      fechaSesion ?? null,
      titulo,
      mensaje,
      motivo ?? null,
      severidad,
      requiereHecho ? 1 : 0,
      claveUnica ?? null,
      fechaCreacion
    ]
  );

  return obtener('SELECT * FROM notificaciones WHERE id = ?', [id]);
}

/**
 * Crea una notificación por cada técnico con cuenta activa.
 * Si se pasa claveBase (o claveUnica), la claveUnica de cada fila es `<claveBase>:<tecnicoId>`.
 */
export function notificarTecnicos(datos) {
  const tecnicos = listar(
    "SELECT id FROM usuarios WHERE rol = 'tecnico' AND estadoCuenta = 'activa'"
  );
  const base = datos.claveBase || datos.claveUnica || null;
  const creadas = [];

  for (const t of tecnicos) {
    const claveUnica = base ? `${base}:${t.id}` : null;
    const notif = crearNotificacion({
      ...datos,
      destinatarioId: t.id,
      claveUnica
    });
    creadas.push(notif);
  }

  return creadas;
}

/**
 * Crea una notificación por cada usuario de coordinación con cuenta activa.
 */
export function notificarCoordinacion(datos) {
  const coords = listar(
    "SELECT id FROM usuarios WHERE rol = 'coordinacion' AND estadoCuenta = 'activa'"
  );
  const base = datos.claveBase || datos.claveUnica || null;
  const creadas = [];

  for (const c of coords) {
    const claveUnica = base ? `${base}:${c.id}` : null;
    const notif = crearNotificacion({
      ...datos,
      destinatarioId: c.id,
      claveUnica
    });
    creadas.push(notif);
  }

  return creadas;
}

/**
 * Crea una notificación para un docente específico.
 */
export function notificarDocente(docenteId, datos) {
  return crearNotificacion({
    ...datos,
    destinatarioId: docenteId
  });
}

/**
 * Cierra (a 'hecha' o 'revisada') las notificaciones pendientes o pospuestas
 * de los tipos indicados para una reserva o salida, de todos los técnicos.
 */
export function cerrarRelacionadas(
  { tipos, reservaId = null, salidaId = null, paqueteId = null, fechaSesion = null, estado = 'hecha' },
  _ahora
) {
  if (!Array.isArray(tipos) || tipos.length === 0) return 0;
  if (!reservaId && !salidaId && !paqueteId) return 0;

  const placeholders = tipos.map(() => '?').join(', ');
  let sql = `
    UPDATE notificaciones
    SET estado = ?, pospuestaHasta = NULL
    WHERE tipo IN (${placeholders})
      AND estado IN ('pendiente', 'pospuesta')
  `;
  const params = [estado, ...tipos];

  if (reservaId) {
    sql += ' AND reservaId = ?';
    params.push(reservaId);
  }
  if (salidaId) {
    sql += ' AND salidaId = ?';
    params.push(salidaId);
  }
  if (paqueteId) {
    sql += ' AND paqueteId = ?';
    params.push(paqueteId);
  }
  if (fechaSesion) {
    sql += ' AND fechaSesion = ?';
    params.push(fechaSesion);
  }

  const res = ejecutar(sql, params);
  return res.changes;
}

/**
 * Convierte 'YYYY-MM-DDTHH:MM:SS', 'YYYY-MM-DD HH:MM:SS' o 'YYYY-MM-DD' a milisegundos UTC
 * (usado solo para restas relativas entre timestamps en hora local Colombia).
 */
function parsearMs(fechaStr, finDeDiaSiSoloFecha = false) {
  if (!fechaStr) return NaN;
  const limpia = fechaStr.trim().replace(' ', 'T');
  const [fechaParte, horaParte] = limpia.split('T');
  const [y, m, d] = fechaParte.split('-').map(Number);
  if (!y || !m || !d) return NaN;

  if (!horaParte) {
    return finDeDiaSiSoloFecha
      ? Date.UTC(y, m - 1, d, 23, 59, 59)
      : Date.UTC(y, m - 1, d, 0, 0, 0);
  }
  const [hh = 0, mm = 0, ss = 0] = horaParte.split(':').map(Number);
  return Date.UTC(y, m - 1, d, hh, mm, ss);
}

/**
 * Suma minutos a un timestamp 'YYYY-MM-DDTHH:MM:SS' y devuelve 'YYYY-MM-DDTHH:MM:SS'.
 */
export function sumarMinutos(ahoraStr, minutos) {
  const ms = parsearMs(ahoraStr) + minutos * 60000;
  return new Date(ms).toISOString().slice(0, 19);
}

/**
 * Evalúa de forma idempotente las reglas de alertas por tiempo para los técnicos.
 * @param {string} ahoraStr  Timestamp 'YYYY-MM-DDTHH:MM:SS'
 */
export function evaluarAlertasPorTiempo(ahoraStr) {
  const ahoraMs = parsearMs(ahoraStr);
  const fechaHoy = ahoraStr.slice(0, 10);

  // 1) Sesiones confirmadas de hoy (para practica_proxima y montaje_pendiente).
  // Estado, asistencia y montaje se leen por sesión; una reserva sin fila de sesión usa sus propios datos.
  const reservasHoy = listar(
    `SELECT r.id, ? AS fecha, r.horaInicio, r.horaFin,
            COALESCE(s.estadoMontaje, r.estadoMontaje) AS estadoMontaje,
            COALESCE(s.asistencia, r.asistencia) AS asistencia,
            e.nombre AS espacioNombre
     FROM reservas r
     LEFT JOIN reserva_sesiones s ON s.reservaId = r.id AND s.fecha = ?
     LEFT JOIN espacios e ON e.id = r.espacioId
     WHERE COALESCE(s.estado, r.estado) = 'confirmada'
       AND (s.fecha IS NOT NULL OR r.fecha = ?)`,
    [fechaHoy, fechaHoy, fechaHoy]
  );

  for (const r of reservasHoy) {
    const inicioMs = parsearMs(`${r.fecha}T${r.horaInicio}:00`);
    const diffMin = (inicioMs - ahoraMs) / 60000;

    // practica_proxima: sin asistencia registrada, empieza en AVISO_PRACTICA_MIN o menos y aún no empieza
    if (!r.asistencia && diffMin >= 0 && diffMin <= AVISO_PRACTICA_MIN) {
      const severidad = diffMin <= URGENTE_PRACTICA_MIN ? 'urgente' : 'aviso';
      const minsRedondeados = Math.max(0, Math.round(diffMin));
      notificarTecnicos({
        tipo: 'practica_proxima',
        titulo: `Práctica próxima (${r.horaInicio})`,
        mensaje: `La reserva en ${r.espacioNombre || 'espacio'} inicia en ${minsRedondeados} min.`,
        severidad,
        reservaId: r.id,
        requiereHecho: 0,
        fechaSesion: r.fecha,
        claveBase: `practica_proxima:${r.id}:${r.fecha}`,
        creadaEn: ahoraStr
      });
    }

    // montaje_pendiente: estadoMontaje = 'pendiente_montaje', empieza en AVISO_MONTAJE_MIN o menos
    if (r.estadoMontaje === 'pendiente_montaje' && diffMin >= 0 && diffMin <= AVISO_MONTAJE_MIN) {
      notificarTecnicos({
        tipo: 'montaje_pendiente',
        titulo: `Montaje pendiente (${r.horaInicio})`,
        mensaje: `Falta preparar el montaje en ${r.espacioNombre || 'espacio'} para las ${r.horaInicio}.`,
        severidad: 'aviso',
        reservaId: r.id,
        requiereHecho: 1,
        fechaSesion: r.fecha,
        claveBase: `montaje_pendiente:${r.id}:${r.fecha}`,
        creadaEn: ahoraStr
      });
    }
  }

  // 2) Salidas fuera de sede con ítems sin devolver
  const salidas = listar(
    `SELECT s.id, s.reservaId, s.destino, s.fechaRegreso
     FROM salidas_bienes s
     WHERE s.estado = 'fuera_de_sede'
       AND s.fechaRegreso IS NOT NULL
       AND EXISTS (
         SELECT 1 FROM salidas_bienes_items i
         WHERE i.salidaId = s.id AND i.cantidadDevuelta < i.cantidad
       )`
  );

  for (const s of salidas) {
    const regresoMs = parsearMs(s.fechaRegreso, true);
    if (Number.isNaN(regresoMs)) continue;

    const diffHoras = (regresoMs - ahoraMs) / 3600000;

    if (diffHoras < 0) {
      // prestamo_vencido: reemplaza a prestamo_por_vencer
      cerrarRelacionadas(
        { tipos: ['prestamo_por_vencer'], salidaId: s.id, estado: 'revisada' },
        ahoraStr
      );
      notificarTecnicos({
        tipo: 'prestamo_vencido',
        titulo: 'Préstamo vencido',
        mensaje: `La salida hacia ${s.destino || 'destino externo'} venció el ${s.fechaRegreso}.`,
        severidad: 'urgente',
        reservaId: s.reservaId,
        salidaId: s.id,
        requiereHecho: 1,
        claveBase: `prestamo_vencido:${s.id}`,
        creadaEn: ahoraStr
      });
    } else if (diffHoras <= PRESTAMO_POR_VENCER_HORAS) {
      notificarTecnicos({
        tipo: 'prestamo_por_vencer',
        titulo: 'Préstamo por vencer',
        mensaje: `La salida hacia ${s.destino || 'destino externo'} vence el ${s.fechaRegreso}.`,
        severidad: 'aviso',
        reservaId: s.reservaId,
        salidaId: s.id,
        requiereHecho: 1,
        claveBase: `prestamo_por_vencer:${s.id}`,
        creadaEn: ahoraStr
      });
    }
  }
}
