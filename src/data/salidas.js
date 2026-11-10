/**
 * Solicitudes de salida de bienes (equipos que salen de la facultad).
 * Persona D.
 *
 * { id, equipo, solicitante, destino, motivo, fechaSalida, fechaRegreso,
 *   estado: 'pendiente' | 'aprobada' | 'en_prestamo' | 'devuelta' | 'rechazada', observacion? }
 */

export const salidasIniciales = [
  {
    id: "sal-001",
    equipo: "eq-baby-anne-rcp",
    solicitante: "Enf. Laura Vélez",
    destino: "Colegio San José — capacitación RCP a docentes",
    motivo: "Extensión",
    fechaSalida: "2026-11-03",
    fechaRegreso: "2026-11-08",
    estado: "en_prestamo"
  },
  {
    id: "sal-002",
    equipo: "eq-001",
    solicitante: "Dra. Paula Restrepo",
    destino: "Jornada de extensión universitaria — Salud rural, Santa Fe de Antioquia",
    motivo: "Extensión",
    fechaSalida: "2026-11-07",
    fechaRegreso: "2026-11-16",
    estado: "en_prestamo"
  },
  {
    id: "sal-003",
    equipo: "eq-003",
    solicitante: "Monitor Andrés Gómez",
    destino: "Simulación masiva Cruz Roja Seccional Antioquia",
    motivo: "Convenio",
    fechaSalida: "2026-11-13",
    fechaRegreso: "2026-11-14",
    estado: "pendiente"
  },
  {
    id: "sal-004",
    equipo: "eq-simulador-parto",
    solicitante: "Dr. Camilo Arango",
    destino: "Hospital San Vicente Fundación — taller de parto",
    motivo: "Docencia",
    fechaSalida: "2026-11-12",
    fechaRegreso: "2026-11-19",
    estado: "aprobada"
  },
  {
    id: "sal-005",
    equipo: "eq-camilla",
    solicitante: "Enf. Sofía Montoya",
    destino: "Feria de la Salud — Ciudad Universitaria",
    motivo: "Evento institucional",
    fechaSalida: "2026-10-24",
    fechaRegreso: "2026-10-28",
    estado: "devuelta"
  },
  {
    id: "sal-006",
    equipo: "eq-simman-3g",
    solicitante: "Dr. Julián Ospina",
    destino: "Congreso Nacional de Emergencias — Bogotá",
    motivo: "Evento externo",
    fechaSalida: "2026-11-26",
    fechaRegreso: "2026-11-30",
    estado: "rechazada",
    observacion: "Los simuladores de alta fidelidad no salen de la sede."
  }
];

export default salidasIniciales;
