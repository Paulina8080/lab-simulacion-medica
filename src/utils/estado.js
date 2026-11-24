/**
 * Utilidades y reglas de negocio para estados, horarios y validaciones del Laboratorio de Simulación.
 * Compartido para todo el equipo (Persona A, B, C, D).
 */

// Horarios oficiales del laboratorio (6:00 a. m. a 7:00 p. m.)
export const HORA_APERTURA = "06:00";
export const HORA_CIERRE = "19:00";

/**
 * Convierte una hora en formato "HH:mm" a minutos desde las 00:00 para facilitar comparaciones.
 */
export function horaAMinutos(horaStr) {
  if (!horaStr) return 0;
  const [h, m] = horaStr.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Convierte minutos desde las 00:00 a formato "HH:mm".
 */
export function minutosAHora(minutos) {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Verifica si dos intervalos horarios se solapan (incluyendo tiempo de montaje previo/posterior opcional).
 */
export function hayConflictoHorario(inicio1, fin1, inicio2, fin2, tiempoMontajeMin = 0) {
  const minIni1 = horaAMinutos(inicio1);
  const minFin1 = horaAMinutos(fin1) + tiempoMontajeMin;
  const minIni2 = horaAMinutos(inicio2);
  const minFin2 = horaAMinutos(fin2);

  return Math.max(minIni1, minIni2) < Math.min(minFin1, minFin2);
}

/**
 * Determina el estado actual de un espacio para una fecha y hora específica.
 * @param {string} espacioId 
 * @param {string} fecha YYYY-MM-DD
 * @param {string} hora HH:mm
 * @param {Array} reservas Lista de reservas
 * @param {Array} espacios Lista de espacios
 * @returns {'disponible' | 'reservado' | 'ocupado' | 'mantenimiento'}
 */
export function obtenerEstadoEspacio(espacioId, fecha, hora, reservas = [], espacios = []) {
  const espacio = espacios.find((e) => e.id === espacioId);
  if (!espacio) return "disponible";

  // Si el espacio está configurado en mantenimiento general
  if (espacio.estado === "mantenimiento") return "mantenimiento";

  const minActual = horaAMinutos(hora);

  // Buscar si hay reserva activa en esa fecha y hora
  const reserva = reservas.find((r) => {
    if (r.espacio !== espacioId || r.fecha !== fecha) return false;
    if (r.estado === "cancelada" || r.estado === "rechazada") return false;

    const ini = horaAMinutos(r.horaInicio);
    const fin = horaAMinutos(r.horaFin);
    return minActual >= ini && minActual < fin;
  });

  if (reserva) {
    if (reserva.estado === "confirmada" || reserva.estado === "usada") {
      return "ocupado";
    }
    return "reservado";
  }

  return "disponible";
}

/**
 * Valida si una nueva solicitud de reserva cumple las reglas de negocio del laboratorio:
 * - Horario dentro de 6:00 a 19:00
 * - Capacidad del espacio
 * - Conflicto con otra reserva existente en el mismo espacio (incluyendo montaje)
 */
export function validarReserva(datosReserva, reservasExistentes = [], espacios = []) {
  const errores = [];
  const advertencias = [];

  const { espacio: espacioId, fecha, horaInicio, horaFin, estudiantes } = datosReserva;

  const minInicio = horaAMinutos(horaInicio);
  const minFin = horaAMinutos(horaFin);
  const minApertura = horaAMinutos(HORA_APERTURA);
  const minCierre = horaAMinutos(HORA_CIERRE);

  if (minInicio < minApertura || minFin > minCierre) {
    errores.push(`El horario solicitado está fuera de atención (${HORA_APERTURA} a ${HORA_CIERRE}).`);
  }

  if (minFin <= minInicio) {
    errores.push("La hora de finalización debe ser posterior a la hora de inicio.");
  }

  const espacio = espacios.find((e) => e.id === espacioId);
  if (espacio && estudiantes > espacio.capacidad) {
    errores.push(`El número de estudiantes (${estudiantes}) supera la capacidad máxima de ${espacio.nombre} (${espacio.capacidad}).`);
  }

  // Comprobar cruce con reservas existentes en el mismo espacio y fecha
  const solapadas = reservasExistentes.filter((r) => {
    if (r.id === datosReserva.id) return false;
    if (r.espacio !== espacioId || r.fecha !== fecha) return false;
    if (r.estado === "cancelada" || r.estado === "rechazada") return false;

    // Supongamos 15 min de limpieza/montaje por defecto si no se especifica
    return hayConflictoHorario(horaInicio, horaFin, r.horaInicio, r.horaFin, 15);
  });

  if (solapadas.length > 0) {
    errores.push("Ya existe una reserva o tiempo de montaje asignado en este espacio dentro del horario solicitado.");
  }

  // Alerta si es escenario ruidoso
  if (espacio?.ruidoso) {
    advertencias.push("Aviso: Este escenario genera ruido elevado; asegúrese de que no interfiera con prácticas simultáneas.");
  }

  return {
    esValido: errores.length === 0,
    errores,
    advertencias
  };
}

/**
 * Formatea una fecha YYYY-MM-DD en texto legible en español.
 */
export function formatearFecha(fechaStr) {
  if (!fechaStr) return "";
  const [año, mes, dia] = fechaStr.split("-").map(Number);
  const fecha = new Date(año, mes - 1, dia);
  return fecha.toLocaleDateString("es-CO", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  });
}

/**
 * Retorna las clases y etiquetas amigables según el estado.
 */
export function mapearConfigEstado(estado) {
  const mapeo = {
    disponible: {
      texto: "Disponible",
      colorVariable: "var(--estado-disponible)",
      bgClase: "estado-disponible"
    },
    reservado: {
      texto: "Reservado",
      colorVariable: "var(--estado-reservado)",
      bgClase: "estado-reservado"
    },
    ocupado: {
      texto: "Ocupado",
      colorVariable: "var(--estado-ocupado)",
      bgClase: "estado-ocupado"
    },
    mantenimiento: {
      texto: "Mantenimiento",
      colorVariable: "var(--estado-mantenimiento)",
      bgClase: "estado-mantenimiento"
    },
    fuera_de_servicio: {
      texto: "Fuera de servicio",
      colorVariable: "var(--estado-mantenimiento)",
      bgClase: "estado-mantenimiento"
    },
    pendiente: {
      texto: "Pendiente",
      colorVariable: "var(--color-naranja)",
      bgClase: "estado-pendiente"
    },
    confirmada: {
      texto: "Confirmada",
      colorVariable: "var(--color-verde-vivo)",
      bgClase: "estado-confirmada"
    },
    cancelada: {
      texto: "Cancelada",
      colorVariable: "var(--color-rojo)",
      bgClase: "estado-cancelada"
    },
    hecho: {
      texto: "Hecho",
      colorVariable: "var(--color-azul)",
      bgClase: "estado-hecho"
    },
    hecha: {
      texto: "Hecho",
      colorVariable: "var(--color-azul)",
      bgClase: "estado-hecho"
    }
  };

  return mapeo[estado] || {
    texto: estado || "Desconocido",
    colorVariable: "var(--texto-suave)",
    bgClase: "estado-desconocido"
  };
}

