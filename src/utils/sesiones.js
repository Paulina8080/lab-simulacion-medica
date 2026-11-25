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

/** Aplica cambios sobre una reserva existente conservando metadatos de creación e historial. */
export function aplicarActualizacionReserva(reserva, cambios, por, fechaISO, motivo = "") {
  const vuelveAPendiente =
    reserva.estado === "confirmada" && cambioCampoCritico(reserva, cambios);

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
