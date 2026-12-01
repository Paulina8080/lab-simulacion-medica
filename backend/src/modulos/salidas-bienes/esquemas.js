// src/modulos/salidas-bienes/esquemas.js
import { z } from 'zod';

const itemEsquema = z.object({
  equipoId: z.string().trim().nullable().optional(),
  cantidad: z.number().int().min(1, 'La cantidad del ítem debe ser al menos 1'),
  descripcion: z.string().trim().optional(),
  numeroInventario: z.string().trim().nullable().optional()
});

export const crearSalidaEsquema = z.object({
  origen: z.enum(['reserva', 'prestamo']).default('reserva'),
  reservaId: z.string().trim().nullable().optional(),
  solicitanteId: z.string().trim().nullable().optional(),
  destino: z.string().trim().nullable().optional(),
  motivo: z.string().trim().nullable().optional(),
  fechaSalida: z.string().trim().nullable().optional(),
  horaSalida: z.string().trim().nullable().optional(),
  fechaRegreso: z.string().trim().nullable().optional(),
  horaRegreso: z.string().trim().nullable().optional(),
  dependenciaResponsable: z.string().trim().optional(),
  observaciones: z.string().nullable().optional(),
  items: z.array(itemEsquema).optional()
});

export const editarSalidaEsquema = z.object({
  destino: z.string().trim().nullable().optional(),
  motivo: z.string().trim().nullable().optional(),
  fechaSalida: z.string().trim().nullable().optional(),
  horaSalida: z.string().trim().nullable().optional(),
  fechaRegreso: z.string().trim().nullable().optional(),
  horaRegreso: z.string().trim().nullable().optional(),
  dependenciaResponsable: z.string().trim().optional(),
  observaciones: z.string().nullable().optional(),
  items: z.array(itemEsquema).optional()
});

export const rechazarSalidaEsquema = z.object({
  motivo: z.string().trim().min(1, 'El motivo de rechazo es obligatorio')
});

export const devolucionSalidaEsquema = z
  .object({
    items: z
      .array(
        z.object({
          itemId: z.number().int().positive(),
          cantidad: z.number().int().min(1)
        })
      )
      .optional()
  })
  .optional();
