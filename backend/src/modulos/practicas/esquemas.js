// src/modulos/practicas/esquemas.js
import { z } from 'zod';
import { hora, fechaISO } from '../espacios/esquemas.js';

const booleano = z.union([z.boolean(), z.number().int().min(0).max(1)]).transform((v) => Boolean(v));
const boolQuery = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1');
const enteroPositivo = (msg) => z.number({ invalid_type_error: msg }).int(msg).min(1, msg);
const texto = (max) => z.string().trim().max(max, `Admite como máximo ${max} caracteres`);

export const listarPracticasEsquema = z.object({
  categoria: z.string().trim().optional(),
  programa: z.string().trim().optional(),
  area: z.string().trim().optional(),
  estandarizada: boolQuery.optional(),
  // por defecto solo las activas; 'todas' incluye las inactivas
  activa: z.enum(['true', 'false', '1', '0', 'todas']).optional(),
  buscar: z.string().trim().optional(),
  espacioId: z.string().trim().optional(),
  semestre: z.coerce.number().int().min(1).optional()
});

export const recursosEsquema = z
  .object({
    estudiantes: z.coerce.number().int().min(1, 'Indica cuántos estudiantes asistirán.').max(60),
    fecha: fechaISO.optional(),
    horaInicio: hora.optional(),
    horaFin: hora.optional()
  })
  .refine((q) => [q.fecha, q.horaInicio, q.horaFin].every(Boolean) || ![q.fecha, q.horaInicio, q.horaFin].some(Boolean), {
    message: 'Para consultar disponibilidad indica fecha, horaInicio y horaFin.',
    path: ['fecha']
  })
  .refine((q) => !q.horaInicio || !q.horaFin || q.horaFin > q.horaInicio, {
    message: 'La hora de finalización debe ser posterior a la hora de inicio.',
    path: ['horaFin']
  });

const equipoEsquema = z.object({
  equipoId: z.string().trim().min(1),
  cantidad: enteroPositivo('La cantidad debe ser un entero mayor que 0.').default(1),
  estudiantesPorUnidad: enteroPositivo('Los estudiantes por unidad deben ser un entero mayor que 0.').nullable().optional()
});

const insumoEsquema = z.object({
  nombre: texto(300).min(1, 'El nombre del insumo es obligatorio'),
  categoria: z.enum(['insumo', 'instrumental', 'equipo']).default('insumo'),
  cantidad: enteroPositivo('La cantidad debe ser un entero mayor que 0.').default(1),
  estudiantesPorUnidad: enteroPositivo('Los estudiantes por unidad deben ser un entero mayor que 0.').nullable().optional()
});

const camposPractica = {
  nombre: texto(200).min(1, 'El nombre de la práctica es obligatorio'),
  descripcion: texto(2000).nullable().optional(),
  categoria: texto(60).nullable().optional(),
  programa: texto(120).nullable().optional(),
  area: texto(60).nullable().optional(),
  estandarizada: booleano.optional(),
  ruidosa: booleano.optional(),
  activa: booleano.optional(),
  duracionMin: enteroPositivo('La duración debe ser un entero de minutos.').max(900).nullable().optional(),
  maxEstudiantes: enteroPositivo('El cupo debe ser un entero mayor que 0.').max(60).nullable().optional(),
  grupoReferencia: enteroPositivo('El grupo de referencia debe ser un entero mayor que 0.').max(60).nullable().optional(),
  fuente: texto(500).nullable().optional(),
  supuestos: z.array(texto(500)).max(30).optional(),
  // Listas: si se envían, reemplazan la lista completa
  estaciones: z.array(texto(200).min(1)).max(20).optional(),
  espacios: z
    .array(z.object({ espacioId: z.string().trim().min(1), principal: booleano.optional() }))
    .max(30)
    .optional(),
  equipos: z.array(equipoEsquema).max(100).optional(),
  paquetes: z.array(z.string().trim().min(1)).max(30).optional(),
  insumos: z.array(insumoEsquema).max(100).optional(),
  semestres: z
    .array(z.object({ programa: texto(120).min(1), semestre: z.number().int().min(1).max(20) }))
    .max(40)
    .optional()
};

export const crearPracticaEsquema = z.object(camposPractica);
export const editarPracticaEsquema = z.object(camposPractica).partial();
