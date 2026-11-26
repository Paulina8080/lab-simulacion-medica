/**
 * Datos simulados de Notificaciones y Alertas (Ítem 4).
 *
 * Forma acordada en notificaciones-alertas.md:
 * {
 *   id: string,
 *   tipo: 'reserva_aprobada' | 'reserva_rechazada' | 'reserva_cancelada' |
 *         'practica_proxima' | 'montaje_pendiente' | 'prestamo_por_vencer' | 'prestamo_vencido',
 *   destinatarioRol: 'docente' | 'tecnico',
 *   destinatario: string | null,
 *   destinatarioId: string | null,
 *   reservaId: string | null,
 *   equipoId: string | null,
 *   prestamoId: string | null,
 *   titulo: string,
 *   mensaje: string,
 *   motivo: string | null,
 *   severidad: 'info' | 'exito' | 'aviso' | 'urgente',
 *   creadaEn: string (ISO),
 *   estado: 'pendiente' | 'pospuesta' | 'silenciada' | 'revisada' | 'hecha',
 *   pospuestaHasta: string | null,
 *   requiereHecho: boolean,
 *   correoSimulado?: { de, para, asunto, cuerpo, fechaEnvio }
 * }
 */

import { hoyISO, sumarDias } from "../utils/reglasReserva";

const hoy = hoyISO();

export const notificacionesIniciales = [
  {
    id: "not-001",
    claveDeduplicacion: "reserva-aprobada-res-001",
    tipo: "reserva_aprobada",
    destinatarioRol: "docente",
    destinatario: "Dra. Carmen Salazar",
    destinatarioId: "usr-002",
    reservaId: "res-001",
    equipoId: null,
    prestamoId: null,
    titulo: "Reserva aprobada",
    mensaje: "Tu reserva para hoy en Escenario APH fue aprobada por Coordinación.",
    motivo: null,
    severidad: "exito",
    creadaEn: `${sumarDias(hoy, -1)}T14:30:00`,
    estado: "pendiente",
    pospuestaHasta: null,
    requiereHecho: false,
    correoSimulado: {
      de: "Laboratorio de Simulación Médica <simulacion.medicina@udea.edu.co>",
      para: "Dra. Carmen Salazar <carmen.salazar@udea.edu.co>",
      asunto: "Tu reserva fue aprobada",
      fechaEnvio: `${sumarDias(hoy, -1)}T14:30:00`,
      cuerpo: `Estimada Dra. Carmen Salazar,

Nos complace informarle que su solicitud de reserva ha sido APROBADA por Coordinación con los siguientes detalles:

• Práctica: Manejo Quirúrgico de Colecistectomía Laparoscópica
• Espacio: Escenario APH (Atención Prehospitalaria)
• Fecha: ${hoy}
• Horario: 06:30 a 12:00
• Estudiantes: 10 (Programa de Medicina)
• Responsable: Dra. Carmen Salazar

Recomendaciones del laboratorio:
1. Recuerde presentarse 10 minutos antes del inicio.
2. Confirmar asistencia en la plataforma antes de 24 horas.
3. Se requiere el uso reglamentario de bata institucional y calzado cerrado.

Atentamente,
Coordinación del Laboratorio de Simulación Médica
Facultad de Medicina • Universidad de Antioquia`
    }
  },
  {
    id: "not-002",
    claveDeduplicacion: "proxima-res-001",
    tipo: "practica_proxima",
    destinatarioRol: "tecnico",
    destinatario: null,
    destinatarioId: null,
    reservaId: "res-001",
    equipoId: null,
    prestamoId: null,
    titulo: "Práctica próxima (en 30 minutos)",
    mensaje: "En 30 minutos inicia práctica en Escenario APH (Dra. Carmen Salazar • 06:30).",
    motivo: null,
    severidad: "urgente",
    creadaEn: `${hoy}T06:00:00`,
    estado: "pendiente",
    pospuestaHasta: null,
    requiereHecho: false
  },
  {
    id: "not-003",
    claveDeduplicacion: "montaje-res-001",
    tipo: "montaje_pendiente",
    destinatarioRol: "tecnico",
    destinatario: null,
    destinatarioId: null,
    reservaId: "res-001",
    equipoId: null,
    prestamoId: null,
    titulo: "Montaje técnico pendiente",
    mensaje: "Revisar simulador y calibrar equipos en Escenario APH antes del inicio a las 06:30.",
    motivo: null,
    severidad: "aviso",
    creadaEn: `${hoy}T05:45:00`,
    estado: "pendiente",
    pospuestaHasta: null,
    requiereHecho: true
  },
  {
    id: "not-004",
    claveDeduplicacion: "prestamo-sal-001",
    tipo: "prestamo_vencido",
    destinatarioRol: "tecnico",
    destinatario: null,
    destinatarioId: null,
    reservaId: null,
    equipoId: "eq-baby-anne-rcp",
    prestamoId: "sal-001",
    titulo: "Préstamo de equipo vencido",
    mensaje: `Salida #sal-001 (Simulador Baby Anne RCP) debió regresar el ${sumarDias(hoy, -2)}. Pendiente de devolución.`,
    motivo: null,
    severidad: "urgente",
    creadaEn: `${sumarDias(hoy, -1)}T08:00:00`,
    estado: "pendiente",
    pospuestaHasta: null,
    requiereHecho: true
  },
  {
    id: "not-005",
    claveDeduplicacion: "prestamo-sal-002",
    tipo: "prestamo_por_vencer",
    destinatarioRol: "tecnico",
    destinatario: null,
    destinatarioId: null,
    reservaId: null,
    equipoId: "eq-001",
    prestamoId: "sal-002",
    titulo: "Préstamo por vencer",
    mensaje: `Monitor de Signos Vitales (#sal-002) tiene fecha pactada de retorno el ${sumarDias(hoy, 6)}.`,
    motivo: null,
    severidad: "info",
    creadaEn: `${hoy}T06:00:00`,
    estado: "pendiente",
    pospuestaHasta: null,
    requiereHecho: false
  },
  {
    id: "not-006",
    claveDeduplicacion: "reserva-rechazada-res-002-ejemplo",
    tipo: "reserva_rechazada",
    destinatarioRol: "docente",
    destinatario: "Dr. Jorge Restrepo",
    destinatarioId: "usr-005",
    reservaId: "res-002-ejemplo",
    equipoId: null,
    prestamoId: null,
    titulo: "Reserva rechazada",
    mensaje: `Tu solicitud para Sala de Maternidad del ${sumarDias(hoy, -3)} fue rechazada.`,
    motivo: "Cruce de horario con jornada de mantenimiento preventivo y desinfección de salas.",
    severidad: "aviso",
    creadaEn: `${sumarDias(hoy, -4)}T16:00:00`,
    estado: "revisada",
    pospuestaHasta: null,
    requiereHecho: false,
    correoSimulado: {
      de: "Laboratorio de Simulación Médica <simulacion.medicina@udea.edu.co>",
      para: "Dr. Jorge Restrepo <jorge.restrepo@udea.edu.co>",
      asunto: "Tu reserva fue rechazada",
      fechaEnvio: `${sumarDias(hoy, -4)}T16:00:00`,
      cuerpo: `Estimado Dr. Jorge Restrepo,

Lamentamos informarle que su solicitud de reserva para la Sala de Maternidad y Partos no ha podido ser aprobada.

Motivo del rechazo:
Cruce de horario con jornada de mantenimiento preventivo y desinfección de salas.

Le invitamos a consultar el calendario de disponibilidad para reprogramar su turno en otra franja horaria.

Atentamente,
Coordinación del Laboratorio de Simulación Médica
Facultad de Medicina • Universidad de Antioquia`
    }
  }
];

export default notificacionesIniciales;

