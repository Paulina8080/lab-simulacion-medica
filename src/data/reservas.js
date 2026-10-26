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
 */

export const reservasIniciales = [
  {
    id: "res-001",
    espacio: "esp-quirofano",
    practica: "pr-001",
    fecha: "2026-10-27",
    horaInicio: "08:00",
    horaFin: "10:00",
    docente: "Dra. Carmen Salazar",
    aNombreDe: "Dra. Carmen Salazar",
    estudiantes: 10,
    programa: "Medicina",
    tipo: "ocasional",
    estado: "confirmada",
    salidaDeBienes: false,
    observaciones: "Requiere apoyo técnico para calibrar torre de laparoscopia."
  },
  {
    id: "res-002",
    espacio: "esp-maternidad",
    practica: "pr-002",
    fecha: "2026-10-27",
    horaInicio: "10:30",
    horaFin: "12:00",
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
    espacio: "esp-uci",
    practica: "pr-003",
    fecha: "2026-10-27",
    horaInicio: "14:00",
    horaFin: "16:00",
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
    practica: "pr-004",
    fecha: "2026-10-28",
    horaInicio: "09:00",
    horaFin: "11:00",
    docente: "Paramédico Andrés Gómez",
    aNombreDe: "Paramédico Andrés Gómez",
    estudiantes: 14,
    programa: "Tecnología en APH",
    tipo: "semestre",
    estado: "pendiente",
    salidaDeBienes: false,
    observaciones: "Escenario con simulación de lluvia y sirenas."
  },
  {
    id: "res-005",
    espacio: "esp-consulta",
    practica: "pr-005",
    fecha: "2026-10-28",
    horaInicio: "15:00",
    horaFin: "16:30",
    docente: "Dr. Mateo Henao",
    aNombreDe: "Dr. Mateo Henao",
    estudiantes: 6,
    programa: "Medicina",
    tipo: "ocasional",
    estado: "confirmada",
    salidaDeBienes: false,
    observaciones: "Práctica de sutura en almohadillas sintéticas."
  }
];

export default reservasIniciales;

