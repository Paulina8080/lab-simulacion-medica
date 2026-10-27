/**
 * Datos simulados de Reservas del Laboratorio de Simulación.
 * Persona B: Encargada del formulario de reservas y registro.
 * 
 * Forma acordada:
 * {
 *   id, espacio, practica, fecha (YYYY-MM-DD), horaInicio (HH:mm), horaFin (HH:mm),
 *   docente, aNombreDe, estudiantes, programa,
 *   tipo: 'ocasional' | 'semestre',
 *   estado: 'pendiente' | 'confirmada' | 'rechazada' | 'cancelada' | 'usada' | 'no_asistio',
 *   salidaDeBienes: boolean,
 *   observaciones?: string
 * }
 *
 * Las prácticas (pr-001 a pr-005) son las 5 estandarizadas de practicas.js.
 * Duraciones: pr-001/003/004/005 = 330 min, pr-002 = 285 min.
 */

export const reservasIniciales = [
  {
    id: "res-001",
    espacio: "esp-aph",
    practica: "pr-001",
    fecha: "2026-10-27",
    horaInicio: "06:30",
    horaFin: "12:00",
    docente: "Dra. Carmen Salazar",
    aNombreDe: "Dra. Carmen Salazar",
    estudiantes: 10,
    programa: "Medicina",
    tipo: "ocasional",
    estado: "confirmada",
    salidaDeBienes: false,
    observaciones: "Rotación de RCP básica y triage."
  },
  {
    id: "res-002",
    espacio: "esp-maternidad",
    practica: "pr-003",
    fecha: "2026-10-27",
    horaInicio: "13:30",
    horaFin: "19:00",
    docente: "Dr. Jorge Restrepo",
    aNombreDe: "Dr. Jorge Restrepo",
    estudiantes: 8,
    programa: "Enfermería",
    tipo: "semestre",
    estado: "confirmada",
    salidaDeBienes: false,
    observaciones: "Grupo de rotación de ginecoobstetricia."
  },
  {
    id: "res-003",
    espacio: "esp-aph",
    practica: "pr-002",
    fecha: "2026-10-28",
    horaInicio: "06:30",
    horaFin: "11:15",
    docente: "Dra. Lina Botero",
    aNombreDe: "Dra. Lina Botero",
    estudiantes: 8,
    programa: "Medicina",
    tipo: "ocasional",
    estado: "pendiente",
    salidaDeBienes: false,
    observaciones: "Estudiantes deben traer bata y fonendoscopio propio."
  },
  {
    id: "res-004",
    espacio: "esp-aph",
    practica: "pr-005",
    fecha: "2026-10-28",
    horaInicio: "12:00",
    horaFin: "17:30",
    docente: "Paramédico Andrés Gómez",
    aNombreDe: "Paramédico Andrés Gómez",
    estudiantes: 12,
    programa: "Tecnología en APH",
    tipo: "semestre",
    estado: "pendiente",
    salidaDeBienes: false,
    observaciones: "Escenario con simulación de lluvia y sirenas."
  },
  {
    id: "res-005",
    espacio: "esp-aph",
    practica: "pr-004",
    fecha: "2026-10-29",
    horaInicio: "06:30",
    horaFin: "12:00",
    docente: "Dr. Mateo Henao",
    aNombreDe: "Dr. Mateo Henao",
    estudiantes: 8,
    programa: "Medicina",
    tipo: "ocasional",
    estado: "confirmada",
    salidaDeBienes: false,
    observaciones: "Reanimación neonatal con simuladores NeoSim."
  }
];

export default reservasIniciales;
