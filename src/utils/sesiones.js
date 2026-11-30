/**
 * Utilidades para el manejo de sesiones individuales en reservas recurrentes
 * y actualización de reservas sin cancelar la original.
 */

export const TEXTO_ESTADO = {
  confirmada: "Aprobada",
  rechazada: "Rechazada",
  cancelada: "Cancelada",
  usada: "Marcada como usada",
  no_asistio: "Marcada como no asistió",
  pendiente: "Devuelta a pendiente"
};

const CAMPOS_CRITICOS = [
  "fecha",
  "horaInicio",
  "horaFin",
  "espacio",
  "espaciosUnidos",
  "fechasSemestre",
  "practica",
  "excedeMaximo"
];
const ARRAY_CRITICOS = new Set(["espaciosUnidos", "fechasSemestre"]);
// Banderas que solo cuentan como cambio crítico al activarse (false/ausente → true)
const BANDERAS_CRITICAS = new Set(["excedeMaximo"]);

function cambioCampoCritico(reserva, cambios) {
  return CAMPOS_CRITICOS.some((campo) => {
    if (!(campo in cambios)) return false;
    if (BANDERAS_CRITICAS.has(campo)) {
      return cambios[campo] === true && !reserva[campo];
    }
    if (ARRAY_CRITICOS.has(campo)) {
      return JSON.stringify(reserva[campo] || []) !== JSON.stringify(cambios[campo] || []);
    }
    return (cambios[campo] ?? null) !== (reserva[campo] ?? null);
  });
}

/** Estado efectivo de una sesión: excepción por fecha o estado general de la reserva. */
export function estadoDeSesion(reserva, fecha) {
  if (!reserva) return undefined;
  return reserva.estadoPorFecha?.[fecha] || reserva.estado;
}

const esRecurrente = (reserva) => (reserva?.fechasSemestre?.length || 0) > 1;

/**
 * Estado de montaje de una sesión. En reservas recurrentes cada fecha tiene su propio
 * montaje (estadoMontajePorFecha); si esa fecha no tiene registro, está pendiente.
 * En reservas de una sola fecha se usa estadoMontaje.
 */
export function montajeDeSesion(reserva, fecha) {
  if (!reserva) return "pendiente_montaje";
  if (esRecurrente(reserva)) {
    return reserva.estadoMontajePorFecha?.[fecha] || "pendiente_montaje";
  }
  return reserva.estadoMontaje || "pendiente_montaje";
}

/**
 * Fecha de referencia de una reserva para mostrarla en listas: la sesión de hoy o la
 * próxima; si todas ya pasaron, la última.
 */
export function sesionDeReferencia(reserva, hoy) {
  const fechas = reserva?.fechasSemestre?.length ? [...reserva.fechasSemestre].sort() : [reserva?.fecha];
  return fechas.find((f) => f >= hoy) || fechas[fechas.length - 1];
}

/** Aplica el estado de montaje a una sesión (recurrente) o a la reserva completa (fecha única). */
export function aplicarMontajeSesion(reserva, nuevoEstadoMontaje, fecha) {
  if (esRecurrente(reserva) && fecha) {
    return {
      ...reserva,
      estadoMontajePorFecha: { ...(reserva.estadoMontajePorFecha || {}), [fecha]: nuevoEstadoMontaje }
    };
  }
  return { ...reserva, estadoMontaje: nuevoEstadoMontaje };
}

/** Aplica cambios sobre una reserva existente conservando metadatos de creación e historial. */
export function aplicarActualizacionReserva(reserva, cambios, por, fechaISO, motivo = "", { mantenerAprobada = false } = {}) {
  // mantenerAprobada: quien edita puede aprobar (Coordinación), así que no vuelve a pendiente
  const vuelveAPendiente =
    !mantenerAprobada && reserva.estado === "confirmada" && cambioCampoCritico(reserva, cambios);

  const entradas = [
    {
      accion: "Solicitud modificada",
      por,
      fecha: fechaISO,
      ...(motivo ? { motivo } : {})
    }
  ];
  if (vuelveAPendiente) {
    entradas.push({
      accion: "Devuelta a pendiente por modificación",
      por,
      fecha: fechaISO
    });
  }

  return {
    ...reserva,
    ...cambios,
    id: reserva.id,
    creadaPor: reserva.creadaPor,
    creadaPorId: reserva.creadaPorId,
    creadaPorRol: reserva.creadaPorRol,
    fechaSolicitud: reserva.fechaSolicitud,
    ...(vuelveAPendiente
      ? { estado: "pendiente", fechaAprobacion: null, aprobadaPor: null }
      : {}),
    historial: [...(reserva.historial || []), ...entradas]
  };
}

/** Actualiza el estado de una única fecha en una reserva recurrente sin alterar las demás. */
export function aplicarEstadoSesion(reserva, fecha, nuevoEstado, por, fechaISO, motivo = "") {
  const fechas = reserva.fechasSemestre?.length ? reserva.fechasSemestre : [];
  const estadoPorFecha = {
    ...(reserva.estadoPorFecha || {}),
    [fecha]: nuevoEstado
  };
  const todasCanceladas =
    fechas.length > 0 &&
    fechas.every((f) => (estadoPorFecha[f] || reserva.estado) === "cancelada");

  const etiqueta = TEXTO_ESTADO[nuevoEstado] || nuevoEstado;
  const entrada = {
    accion: `${etiqueta} (sesión ${fecha})`,
    por,
    fecha: fechaISO,
    motivo: motivo || undefined
  };

  return {
    ...reserva,
    estadoPorFecha,
    ...(todasCanceladas ? { estado: "cancelada" } : {}),
    historial: [...(reserva.historial || []), entrada]
  };
}
