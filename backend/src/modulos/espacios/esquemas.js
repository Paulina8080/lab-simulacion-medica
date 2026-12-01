// src/modulos/espacios/esquemas.js
import { z } from 'zod';

export const hora = z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'La hora debe tener formato HH:MM');
export const fechaISO = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD');
const booleano = z.union([z.boolean(), z.number().int().min(0).max(1)]).transform((v) => Boolean(v));
const textoOpcional = z.string().trim().max(1000, 'Admite como máximo 1000 caracteres').nullable().optional();

export const listarEspaciosEsquema = z.object({
  zona: z.string().trim().optional(),
  aula: z.string().trim().optional(),
  estado: z.enum(['disponible', 'mantenimiento']).optional(),
  tipo: z.enum(['laboratorio', 'externo']).optional(),
  buscar: z.string().trim().optional(),
  capacidadMin: z.coerce.number().int().min(1).optional()
});

export const crearEspacioEsquema = z.object({
  nombre: z.string().trim().min(1, 'El nombre del espacio es obligatorio'),
  aula: z.string().trim().nullable().optional(),
  zona: z.string().trim().min(1, 'La zona (piso o sede) es obligatoria'),
  capacidad: z.number({ invalid_type_error: 'El aforo debe ser un número entero.' })
    .int('El aforo debe ser un número entero.')
    .min(1, 'El aforo debe ser mayor que 0'),
  esModulo: booleano.default(false),
  ruidoso: booleano.default(false),
  tipo: z.enum(['laboratorio', 'externo']).default('laboratorio'),
  descripcion: textoOpcional,
  observaciones: textoOpcional,
  orden: z.number().int().min(0).optional()
});

export const editarEspacioEsquema = z.object({
  nombre: z.string().trim().min(1, 'El nombre no puede estar vacío').optional(),
  zona: z.string().trim().min(1, 'La zona no puede estar vacía').optional(),
  capacidad: z.number().int('El aforo debe ser un número entero.').min(1, 'El aforo debe ser mayor que 0').optional(),
  estado: z.enum(['disponible', 'mantenimiento']).optional(),
  ruidoso: booleano.optional(),
  tipo: z.enum(['laboratorio', 'externo']).optional(),
  descripcion: textoOpcional,
  observaciones: textoOpcional,
  orden: z.number().int().min(0).optional()
});

export const ocupacionEsquema = z.object({
  fecha: fechaISO
});

export const disponiblesEsquema = z
  .object({
    fecha: fechaISO,
    horaInicio: hora,
    horaFin: hora,
    estudiantes: z.coerce.number().int().min(1).optional(),
    practicaId: z.string().trim().min(1).optional(),
    tipo: z.enum(['laboratorio', 'externo']).optional()
  })
  .refine((q) => q.horaFin > q.horaInicio, {
    message: 'La hora de finalización debe ser posterior a la hora de inicio.',
    path: ['horaFin']
  });
