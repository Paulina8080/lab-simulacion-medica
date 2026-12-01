// src/modulos/equipos/paquetes.js
// Lógica de negocio de paquetes de instrumental y su verificación.

import { z } from 'zod';
import { obtener, listar, ejecutar, transaccion } from '../../db/index.js';
import { ApiError } from '../../utils/errores.js';
import { nuevoId } from '../../utils/ids.js';
import { aMinutos } from '../../compartido/disponibilidad.js';
import { normalizarTexto } from './servicio.js';
import { notificarTecnicos, cerrarRelacionadas } from '../notificaciones/servicio.js';

const piezaEsquema = z.object({
  nombre: z.string().trim().min(1, 'El nombre de la pieza es obligatorio'),
  cantidad: z.number().int().min(1, 'La cantidad de la pieza debe ser al menos 1')
});

export const crearPaqueteEsquema = z.object({
  nombre: z.string().trim().min(1, 'El nombre del paquete es obligatorio'),
  descripcion: z.string().nullable().optional(),
  piezas: z.array(piezaEsquema).min(1, 'Debe incluir al menos una pieza')
});

export const editarPaqueteEsquema = z.object({
  nombre: z.string().trim().min(1, 'El nombre no puede estar vacío').optional(),
  descripcion: z.string().nullable().optional(),
  estado: z
    .enum(['disponible', 'fuera_de_servicio'], {
      errorMap: () => ({ message: 'estado solo puede ser disponible o fuera_de_servicio' })
    })
    .optional(),
  piezas: z.array(piezaEsquema).min(1, 'Debe incluir al menos una pieza').optional()
});

export const verificarPaqueteEsquema = z.object({
  piezas: z
    .array(
      z.object({
        piezaId: z.number().int().positive(),
        cantidadFaltante: z.number().int().min(0, 'cantidadFaltante no puede ser negativa')
      })
    )
    .min(1, 'Debe indicar al menos una pieza para verificar')
});

function paqueteEstaReservadoEnFranja(paqueteId, fecha, horaInicio, horaFin, excluirReservaId) {
  // Por sesión: en una reserva recurrente cuenta la fecha consultada con su propio estado y asistencia
  let sql = `
    SELECT r.horaInicio, r.horaFin
    FROM reserva_paquetes rp
    JOIN reservas r ON r.id = rp.reservaId
    LEFT JOIN reserva_sesiones s ON s.reservaId = r.id AND s.fecha = ?
    WHERE rp.paqueteId = ?
      AND (s.fecha IS NOT NULL OR r.fecha = ?)
      AND COALESCE(s.estado, r.estado) IN ('pendiente', 'confirmada')
      AND (COALESCE(s.asistencia, r.asistencia) IS NULL
           OR COALESCE(s.asistencia, r.asistencia) != 'no_asistio')
  `;
  const params = [fecha, paqueteId, fecha];
  if (excluirReservaId) {
    sql += ' AND r.id != ?';
    params.push(excluirReservaId);
  }

  const ini = aMinutos(horaInicio);
  const fin = aMinutos(horaFin);
  const filas = listar(sql, params);
  return filas.some(f => ini < aMinutos(f.horaFin) && fin > aMinutos(f.horaInicio));
}

/**
 * Contrato exportado para el módulo de reservas (persona B):
 * true si el paquete existe, no está fuera_de_servicio y no está reservado en una reserva que se cruza.
 */
export function paqueteDisponible(paqueteId, fecha, horaInicio, horaFin, { excluirReservaId } = {}) {
  const paq = obtener('SELECT id, estado FROM paquetes WHERE id = ?', [paqueteId]);
  if (!paq || paq.estado === 'fuera_de_servicio') return false;
  return !paqueteEstaReservadoEnFranja(paqueteId, fecha, horaInicio, horaFin, excluirReservaId);
}

function construirPaquete(paq, franja = null) {
  const piezas = listar(
    'SELECT id, nombre, cantidad, cantidadFaltante FROM paquete_piezas WHERE paqueteId = ? ORDER BY id ASC',
    [paq.id]
  );
  const incompleto = piezas.some(p => p.cantidadFaltante > 0);
  const base = {
    id: paq.id,
    nombre: paq.nombre,
    descripcion: paq.descripcion,
    estado: paq.estado,
    piezas,
    incompleto,
    verificadoPorId: paq.verificadoPorId ?? null,
    verificadoEn: paq.verificadoEn ?? null
  };

  if (franja?.fecha && franja?.horaInicio && franja?.horaFin) {
    if (paq.estado === 'fuera_de_servicio') {
      base.estadoEfectivo = 'fuera_de_servicio';
    } else if (paqueteEstaReservadoEnFranja(paq.id, franja.fecha, franja.horaInicio, franja.horaFin)) {
      base.estadoEfectivo = 'reservado';
    } else {
      base.estadoEfectivo = 'disponible';
    }
  }

  return base;
}

export function listarPaquetes(filtros) {
  const { q, estado, fecha, horaInicio, horaFin } = filtros;
  const franja = fecha && horaInicio && horaFin ? { fecha, horaInicio, horaFin } : null;

  let filas = listar('SELECT * FROM paquetes ORDER BY nombre ASC, id ASC');
  if (q) {
    const qNorm = normalizarTexto(q);
    filas = filas.filter(
      p => normalizarTexto(p.nombre).includes(qNorm) || normalizarTexto(p.descripcion).includes(qNorm)
    );
  }

  let resultado = filas.map(p => construirPaquete(p, franja));
  if (estado) {
    resultado = resultado.filter(p => (franja ? p.estadoEfectivo === estado : p.estado === estado));
  }
  return resultado;
}

export function obtenerPaquetePorId(id) {
  const paq = obtener('SELECT * FROM paquetes WHERE id = ?', [id]);
  if (!paq) {
    throw ApiError.noEncontrado('El paquete de instrumental');
  }
  return construirPaquete(paq);
}

export function crearPaquete(datos) {
  const id = nuevoId('paq');
  transaccion(() => {
    ejecutar(
      "INSERT INTO paquetes (id, nombre, descripcion, estado) VALUES (?, ?, ?, 'disponible')",
      [id, datos.nombre, datos.descripcion ?? null]
    );
    for (const p of datos.piezas) {
      ejecutar(
        'INSERT INTO paquete_piezas (paqueteId, nombre, cantidad, cantidadFaltante) VALUES (?, ?, ?, 0)',
        [id, p.nombre, p.cantidad]
      );
    }
  });
  return obtenerPaquetePorId(id);
}

export function editarPaquete(id, datos, ahoraStr) {
  const actual = obtener('SELECT * FROM paquetes WHERE id = ?', [id]);
  if (!actual) {
    throw ApiError.noEncontrado('El paquete de instrumental');
  }

  if (datos.piezas) {
    const fechaHoy = ahoraStr.slice(0, 10);
    const reservasFuturas = listar(
      `SELECT DISTINCT r.id
       FROM reserva_paquetes rp
       JOIN reservas r ON r.id = rp.reservaId
       LEFT JOIN reserva_sesiones s ON s.reservaId = r.id
       WHERE rp.paqueteId = ?
         AND COALESCE(s.estado, r.estado) IN ('pendiente', 'confirmada')
         AND COALESCE(s.fecha, r.fecha) >= ?`,
      [id, fechaHoy]
    );
    if (reservasFuturas.length > 0) {
      const piezasActuales = listar('SELECT nombre FROM paquete_piezas WHERE paqueteId = ?', [id]);
      const nombresNuevos = new Set(datos.piezas.map(p => p.nombre));
      const eliminada = piezasActuales.some(p => !nombresNuevos.has(p.nombre));
      if (eliminada) {
        throw ApiError.conflicto(
          'No se puede eliminar una pieza de un paquete incluido en una reserva pendiente o confirmada futura.'
        );
      }
    }
  }

  transaccion(() => {
    ejecutar(
      'UPDATE paquetes SET nombre = ?, descripcion = ?, estado = ? WHERE id = ?',
      [
        datos.nombre ?? actual.nombre,
        datos.descripcion !== undefined ? datos.descripcion : actual.descripcion,
        datos.estado ?? actual.estado,
        id
      ]
    );

    if (datos.piezas) {
      ejecutar('DELETE FROM paquete_piezas WHERE paqueteId = ?', [id]);
      for (const p of datos.piezas) {
        ejecutar(
          'INSERT INTO paquete_piezas (paqueteId, nombre, cantidad, cantidadFaltante) VALUES (?, ?, ?, 0)',
          [id, p.nombre, p.cantidad]
        );
      }
    }
  });

  return obtenerPaquetePorId(id);
}

export function verificarPaquete(id, datos, usuarioId, ahoraStr) {
  const actual = obtener('SELECT * FROM paquetes WHERE id = ?', [id]);
  if (!actual) {
    throw ApiError.noEncontrado('El paquete de instrumental');
  }

  const piezasActuales = listar('SELECT * FROM paquete_piezas WHERE paqueteId = ?', [id]);
  const mapa = new Map(piezasActuales.map(p => [p.id, p]));

  for (const item of datos.piezas) {
    const pieza = mapa.get(item.piezaId);
    if (!pieza) {
      throw ApiError.validacion(`La pieza ${item.piezaId} no pertenece al paquete.`);
    }
    if (item.cantidadFaltante > pieza.cantidad) {
      throw ApiError.validacion(
        `cantidadFaltante (${item.cantidadFaltante}) no puede superar cantidad (${pieza.cantidad}) para "${pieza.nombre}".`
      );
    }
  }

  transaccion(() => {
    for (const item of datos.piezas) {
      ejecutar(
        'UPDATE paquete_piezas SET cantidadFaltante = ? WHERE id = ?',
        [item.cantidadFaltante, item.piezaId]
      );
    }
    ejecutar(
      'UPDATE paquetes SET verificadoPorId = ?, verificadoEn = ? WHERE id = ?',
      [usuarioId, ahoraStr, id]
    );
  });

  const actualizado = obtenerPaquetePorId(id);
  const faltantes = actualizado.piezas.filter(p => p.cantidadFaltante > 0);

  if (faltantes.length > 0) {
    const resumen = faltantes.map(p => `${p.nombre} (${p.cantidadFaltante})`).join(', ');
    notificarTecnicos({
      tipo: 'instrumental_incompleto',
      titulo: `Instrumental incompleto: ${actualizado.nombre}`,
      mensaje: `Piezas faltantes: ${resumen}.`,
      severidad: 'aviso',
      paqueteId: id,
      requiereHecho: 0,
      claveBase: `instrumental_incompleto:${id}`,
      creadaEn: ahoraStr
    });
  } else {
    cerrarRelacionadas(
      { tipos: ['instrumental_incompleto'], paqueteId: id, estado: 'revisada' },
      ahoraStr
    );
  }

  return actualizado;
}
