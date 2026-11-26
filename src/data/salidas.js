/**
 * Solicitudes de salida de bienes (equipos que salen de la facultad).
 * Persona D.
 *
 * { id, equipo, solicitante, destino, motivo, fechaSalida, fechaRegreso,
 *   estado: 'pendiente' | 'aprobada' | 'en_prestamo' | 'devuelta' | 'rechazada', observacion? }
 */

import { hoyISO, sumarDias } from "../utils/reglasReserva";

const hoy = hoyISO();

export const salidasIniciales = [
  {
    id: "sal-001",
    equipo: "eq-baby-anne-rcp",
    solicitante: "Enf. Laura Vélez",
    destino: "Colegio San José — capacitación RCP a docentes",
    motivo: "Extensión",
    fechaSalida: sumarDias(hoy, -7),
    fechaRegreso: sumarDias(hoy, -2),
    estado: "en_prestamo"
  },
  {
    id: "sal-002",
    equipo: "eq-001",
    solicitante: "Dra. Paula Restrepo",
    destino: "Jornada de extensión universitaria — Salud rural, Santa Fe de Antioquia",
    motivo: "Extensión",
    fechaSalida: sumarDias(hoy, -3),
    fechaRegreso: sumarDias(hoy, 6),
    estado: "en_prestamo"
  },
  {
    id: "sal-003",
    equipo: "eq-003",
    solicitante: "Dra. Carmen Salazar",
    destino: "Simulación masiva Cruz Roja Seccional Antioquia",
    motivo: "Convenio",
    fechaSalida: sumarDias(hoy, 3),
    fechaRegreso: sumarDias(hoy, 4),
    estado: "pendiente"
  },
  {
    id: "sal-004",
    equipo: "eq-simulador-parto",
    solicitante: "Dr. Camilo Arango",
    destino: "Hospital San Vicente Fundación — taller de parto",
    motivo: "Docencia",
    fechaSalida: sumarDias(hoy, 2),
    fechaRegreso: sumarDias(hoy, 9),
    estado: "aprobada"
  },
  {
    id: "sal-005",
    equipo: "eq-camilla",
    solicitante: "Enf. Sofía Montoya",
    destino: "Feria de la Salud — Ciudad Universitaria",
    motivo: "Evento institucional",
    fechaSalida: sumarDias(hoy, -17),
    fechaRegreso: sumarDias(hoy, -13),
    estado: "devuelta"
  },
  {
    id: "sal-006",
    equipo: "eq-simman-3g",
    solicitante: "Dr. Julián Ospina",
    destino: "Congreso Nacional de Emergencias — Bogotá",
    motivo: "Evento externo",
    fechaSalida: sumarDias(hoy, 16),
    fechaRegreso: sumarDias(hoy, 20),
    estado: "rechazada",
    observacion: "Los simuladores de alta fidelidad no salen de la sede."
  }
];

export default salidasIniciales;
