/**
 * Datos simulados de Reservas del Laboratorio de Simulación.
 * Persona B / Ítems 2 y 5 (Gestión de Reservas, Montaje y Trazabilidad).
 *
 * Forma acordada (UI-contexto.md y equipos-inventario-trazabilidad.md):
 * {
 *   id, espacio, practica, fecha (YYYY-MM-DD), horaInicio (HH:mm), horaFin (HH:mm),
 *   docente, aNombreDe, estudiantes, programa,
 *   tipo: 'ocasional' | 'semestre',
 *   estado: 'pendiente' | 'confirmada' | 'rechazada' | 'cancelada' | 'usada' | 'no_asistio',
 *   salidaDeBienes: boolean,
 *   observaciones?: string,
 *   estadoMontaje: 'pendiente_montaje' | 'en_montaje' | 'montaje_terminado' | 'desmontado',
 *   asistencia: null | 'asistio' | 'no_asistio',
 *   salidaBienes?: null | object,
 *   equipos?: Array<{ equipoId: string, cantidad: number } | string>,
 *   espaciosUnidos?: string[],
 *   estadoPorFecha?: Record<string, string>,
 *   historial?: Array<{ accion: string, por: string, fecha: string, motivo?: string }>
 * }
 */

import { hoyISO, sumarDias } from "../utils/reglasReserva";

const hoy = hoyISO();

export const reservasIniciales = [
  {
    id: "res-001",
    espacio: "esp-aph",
    practica: "pr-001",
    fecha: hoy,
    horaInicio: "06:30",
    horaFin: "12:00",
    docente: "Dra. Carmen Salazar",
    aNombreDe: "Dra. Carmen Salazar",
    estudiantes: 10,
    programa: "Medicina",
    tipo: "ocasional",
    estado: "confirmada",
    salidaDeBienes: false,
    estadoMontaje: "pendiente_montaje",
    asistencia: null,
    equipos: [
      { equipoId: "eq-001", cantidad: 1 },
      { equipoId: "eq-torso-rcp-adulto", cantidad: 4 },
      { equipoId: "eq-003", cantidad: 1 }
    ],
    observaciones: "Rotación de RCP básica y triage en escenario prehospitalario."
  },
  {
    id: "res-002",
    espacio: "esp-maternidad",
    practica: "pr-003",
    fecha: hoy,
    horaInicio: "13:30",
    horaFin: "19:00",
    docente: "Dr. Jorge Restrepo",
    aNombreDe: "Dr. Jorge Restrepo",
    estudiantes: 8,
    programa: "Enfermería",
    tipo: "semestre",
    estado: "confirmada",
    salidaDeBienes: false,
    estadoMontaje: "pendiente_montaje",
    asistencia: null,
    equipos: [
      { equipoId: "eq-002", cantidad: 1 },
      { equipoId: "eq-baby-anne-rcp", cantidad: 2 }
    ],
    observaciones: "Grupo de rotación de ginecoobstetricia y parto humanizado."
  },
  {
    id: "res-003",
    espacio: "esp-aph",
    practica: "pr-002",
    fecha: sumarDias(hoy, 1),
    horaInicio: "06:30",
    horaFin: "11:15",
    docente: "Dra. Lina Botero",
    aNombreDe: "Dra. Lina Botero",
    estudiantes: 8,
    programa: "Medicina",
    tipo: "ocasional",
    estado: "pendiente",
    salidaDeBienes: false,
    estadoMontaje: "pendiente_montaje",
    asistencia: null,
    equipos: [
      { equipoId: "eq-006", cantidad: 3 }
    ],
    observaciones: "Estudiantes deben traer bata y fonendoscopio propio."
  },
  {
    id: "res-004",
    espacio: "esp-aph",
    practica: "pr-005",
    fecha: sumarDias(hoy, 1),
    horaInicio: "12:00",
    horaFin: "17:30",
    docente: "Dra. Carmen Salazar",
    aNombreDe: "Dra. Carmen Salazar",
    estudiantes: 12,
    programa: "Tecnología en APH",
    tipo: "semestre",
    estado: "pendiente",
    salidaDeBienes: true,
    estadoMontaje: "pendiente_montaje",
    asistencia: null,
    salidaBienes: {
      id: "sal-003",
      estado: "pendiente",
      destino: "Simulación masiva Cruz Roja Seccional Antioquia",
      fechaSalida: sumarDias(hoy, 3),
      fechaRegreso: sumarDias(hoy, 4),
      motivo: "Convenio",
      observaciones: "Préstamo de DEA de entrenamiento para taller conjunto."
    },
    equipos: [
      { equipoId: "eq-003", cantidad: 1 }
    ],
    observaciones: "Práctica de extracción vehicular con efectos sonoros."
  },
  {
    id: "res-005",
    espacio: "esp-consulta",
    practica: "pr-004",
    fecha: sumarDias(hoy, -1),
    horaInicio: "08:00",
    horaFin: "11:30",
    docente: "Dr. Mateo Henao",
    aNombreDe: "Dr. Mateo Henao",
    estudiantes: 6,
    programa: "Medicina",
    tipo: "ocasional",
    estado: "usada",
    estadoMontaje: "desmontado",
    asistencia: "asistio",
    equipos: [
      { equipoId: "eq-006", cantidad: 2 }
    ],
    observaciones: "Taller de suturas en simuladores sintéticos."
  }
];

export default reservasIniciales;
