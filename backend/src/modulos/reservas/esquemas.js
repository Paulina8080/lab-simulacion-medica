// src/modulos/reservas/esquemas.js
import { z } from 'zod';

const hora = z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'La hora debe tener formato HH:MM');
const fechaISO = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD');

const equipoAdicionalEsquema = z.object({
  equipoId: z.string().trim().min(1),
  cantidad: z.number().int().min(1).optional(),
  motivo: z.string().trim().optional()
});

export const crearReservaEsquema = z.object({
  practicaId: z.string().trim().min(1, 'Selecciona una práctica.'),
  // Nombre libre cuando la práctica del catálogo es "Otro"
  practicaTexto: z.string().trim().max(200, 'El nombre de la práctica admite como máximo 200 caracteres').nullable().optional(),
  espacioId: z.string().trim().min(1, 'Selecciona un espacio.'),
  espaciosUnidos: z.array(z.string().trim().min(1)).default([]),
  fecha: fechaISO,
  horaInicio: hora,
  horaFin: hora,
  // Coordinación indica a nombre de qué docente se crea; el docente siempre usa su propio id
  docenteId: z.string().trim().min(1).optional(),
  estudiantes: z.number({ invalid_type_error: 'Indica cuántos estudiantes asistirán.' })
    .int('El número de estudiantes debe ser un entero.')
    .min(1, 'Indica cuántos estudiantes asistirán.'),
  estaciones: z.number({ invalid_type_error: 'Las estaciones deben ser un número entero.' })
    .int('Las estaciones deben ser un número entero.')
    .default(1),
  programa: z.string().trim().nullable().optional(),
  tipo: z.enum(['ocasional', 'semestre']).default('ocasional'),
  frecuencia: z.enum(['semanal', 'quincenal', 'fechas']).optional(),
  diasSemana: z.array(z.number().int().min(0).max(6)).optional(),
  fechaHasta: fechaISO.nullable().optional(),
  fechasElegidas: z.array(fechaISO).optional(),
  apoyoTecnico: z.boolean().default(false),
  pacientesSimulados: z.number().int().min(0).default(0),
  guionCaso: z.string().trim().nullable().optional(),
  especificacionesSimulador: z.string().trim().nullable().optional(),
  observaciones: z.string().trim().nullable().optional(),
  justificacionExceso: z.string().trim().nullable().optional(),
  // Datos del solicitante (Coordinación los necesita al crear a nombre de un docente)
  aNombreDe: z.string().trim().nullable().optional(),
  afiliacion: z.string().trim().nullable().optional(),
  correo: z.string().trim().email('El correo no es válido').nullable().optional(),
  semestre: z.number().int().min(1).nullable().optional(),
  equiposAdicionales: z.array(equipoAdicionalEsquema).default([])
});

export const listarReservasEsquema = z.object({
  estado: z.enum(['pendiente', 'confirmada', 'rechazada', 'cancelada']).optional(),
  fecha: fechaISO.optional(),
  desde: fechaISO.optional(),
  hasta: fechaISO.optional(),
  espacioId: z.string().trim().optional(),
  docenteId: z.string().trim().optional(),
  practicaId: z.string().trim().optional(),
  pagina: z.string().optional(),
  porPagina: z.string().optional()
});

/* ---- Parte 2 ---- */

// Edición parcial: los mismos campos que al crear, todos opcionales (el docente no se puede cambiar)
export const editarReservaEsquema = crearReservaEsquema.omit({ docenteId: true }).partial();

const observacion = z.string().trim().max(1000, 'La observación admite como máximo 1000 caracteres').nullable().optional();

export const aprobarReservaEsquema = z.object({
  observacionTecnico: observacion,
  informarFaltantes: z.boolean().optional(),
  fecha: fechaISO.optional()
});

export const rechazarReservaEsquema = z.object({
  motivo: z.string().trim().min(1, 'El motivo de rechazo es obligatorio'),
  observacionTecnico: observacion,
  fecha: fechaISO.optional()
});

export const cancelarReservaEsquema = z.object({
  motivo: z.string().trim().min(1, 'El motivo de cancelación es obligatorio'),
  fecha: fechaISO.optional()
});

export const asistenciaReservaEsquema = z.object({
  asistencia: z.enum(['asistio', 'no_asistio']),
  fecha: fechaISO.optional()
});

export const montajeReservaEsquema = z.object({
  estadoMontaje: z.enum(['pendiente_montaje', 'en_montaje', 'montaje_terminado', 'desmontado']),
  fecha: fechaISO.optional()
});
