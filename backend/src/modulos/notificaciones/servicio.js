// src/modulos/notificaciones/servicio.js
// Servicio base de notificaciones (usado por notificaciones y por los módulos B, C y D).

import { obtener, listar, ejecutar } from '../../db/index.js';
import { nuevoId } from '../../utils/ids.js';
import { ahora as ahoraReloj } from '../../utils/reloj.js';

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
      (id, tipo, destinatarioId, reservaId, equipoId, salidaId, titulo, mensaje, motivo, severidad, estado, requiereHecho, claveUnica, creadaEn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente', ?, ?, ?)`,
    [
      id,
      tipo,
      destinatarioId,
      reservaId ?? null,
      equipoId ?? null,
      salidaId ?? null,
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
  { tipos, reservaId = null, salidaId = null, estado = 'hecha' },
  _ahora
) {
  if (!Array.isArray(tipos) || tipos.length === 0) return 0;
  if (!reservaId && !salidaId) return 0;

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

  const res = ejecutar(sql, params);
  return res.changes;
}
