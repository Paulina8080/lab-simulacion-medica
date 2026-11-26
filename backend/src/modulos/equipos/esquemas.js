// src/modulos/equipos/esquemas.js
import { z } from 'zod';

export const crearEquipoEsquema = z.object({
  nombre: z.string().trim().min(1, 'El nombre del equipo es obligatorio'),
  descripcion: z.string().nullable().optional(),
  numeroInventario: z.string().trim().nullable().optional(),
  serial: z.string().trim().nullable().optional(),
  tipoUso: z.string().trim().nullable().optional(),
  control: z.enum(['unidad', 'cantidad']).default('cantidad'),
  cantidadTotal: z.number().int().min(0, 'cantidadTotal no puede ser negativa').default(1),
  cantidadFueraDeServicio: z.number().int().min(0, 'cantidadFueraDeServicio no puede ser negativa').default(0),
  ubicacionEspacioId: z.string().trim().nullable().optional(),
  fotoUrl: z.string().nullable().optional()
});

export const editarEquipoEsquema = z.object({
  nombre: z.string().trim().min(1, 'El nombre no puede estar vacío').optional(),
  descripcion: z.string().nullable().optional(),
  numeroInventario: z.string().trim().nullable().optional(),
  serial: z.string().trim().nullable().optional(),
  tipoUso: z.string().trim().nullable().optional(),
  control: z.enum(['unidad', 'cantidad']).optional(),
  cantidadTotal: z.number().int().min(0, 'cantidadTotal no puede ser negativa').optional(),
  cantidadFueraDeServicio: z.number().int().min(0, 'cantidadFueraDeServicio no puede ser negativa').optional(),
  ubicacionEspacioId: z.string().trim().nullable().optional(),
  fotoUrl: z.string().nullable().optional(),
  activo: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional()
});
