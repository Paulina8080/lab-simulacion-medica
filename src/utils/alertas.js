/**
 * Utilidades para el sistema de Notificaciones y Alertas (Ítem 4).
 * Reglas de negocio y generación de alarmas para Técnicos y Docentes.
 */

/**
 * Convierte un string "YYYY-MM-DD" y "HH:mm" a Date
 */
export function fechaHoraADate(fechaStr, horaStr = "00:00") {
  if (!fechaStr) return new Date();
  const [a, m, d] = fechaStr.slice(0, 10).split("-").map(Number);
  const [h, min] = (horaStr || "00:00").split(":").map(Number);
  return new Date(a, m - 1, d, h || 0, min || 0, 0);
}

/**
 * Diferencia en minutos entre dos fechas/horas
 * (fechaB - fechaA)
 */
export function diferenciaMinutos(fechaISOA, fechaISOB) {
  const a = new Date(fechaISOA).getTime();
  const b = new Date(fechaISOB).getTime();
  return Math.round((b - a) / (1000 * 60));
}

/**
 * Formatea una fecha y hora en texto legible en español
 */
export function formatearFechaCorta(fechaStr) {
  if (!fechaStr) return "";
  const [a, m, d] = fechaStr.slice(0, 10).split("-").map(Number);
  const fecha = new Date(a, m - 1, d);
  return fecha.toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long"
  });
}

/**
 * Indicaciones del técnico tal como las escribió; si vienen enteramente en
 * MAYÚSCULAS se pasan a formato de oración.
 */
export function formatearIndicaciones(texto) {
  const t = String(texto || "").trim();
  if (!t) return "";
  const tieneLetras = /[a-záéíóúñü]/i.test(t);
  if (!tieneLetras || t !== t.toUpperCase()) return t;
  return t
    .toLowerCase()
    .replace(/(^|[.!?¡¿]\s+|\n\s*)([a-záéíóúñü])/g, (m, pre, letra) => pre + letra.toUpperCase());
}

/**
 * Observación del laboratorio para el docente (sin cifras de inventario).
 * Los equipos solo se incluyen en reservas aprobadas con informarFaltantes distinto de false.
 */
export function observacionParaDocente(reserva) {
  const indicaciones = formatearIndicaciones(reserva?.observacionTecnico);
  const detalle =
    reserva?.estado === "confirmada" && reserva?.informarFaltantes !== false
      ? (reserva?.faltantesEquipos || []).filter((f) => f?.nombre)
      : [];
  return { equipos: detalle.map((f) => f.nombre), detalle, indicaciones };
}

/**
 * Destino al que lleva el clic en una notificación, según su tipo y el rol de quien la ve.
 * `reservas` (opcional) permite conocer la fecha de la sesión. Devuelve null si no hay destino claro
 * o si el rol no puede ver la pantalla destino.
 */
export function rutaDeNotificacion(notificacion, rol, reservas = []) {
  if (!notificacion) return null;
  const r = String(rol || "").toLowerCase();
  const esDocente = r.includes("docente");
  const esGestion = r.includes("téc") || r.includes("tec") || r.includes("coord");
  const { tipo, reservaId, prestamoId } = notificacion;
  const enc = (v) => encodeURIComponent(v);

  const calendario = () => {
    if (!reservaId) return null;
    const res = reservas.find((x) => x.id === reservaId);
    const fecha = notificacion.fechaSesion || res?.fecha;
    return `/calendario?${fecha ? `fecha=${enc(fecha)}&` : ""}reserva=${enc(reservaId)}`;
  };

  switch (tipo) {
    case "solicitud_reserva_pendiente":
      return esGestion && reservaId ? `/?reserva=${enc(reservaId)}` : null;
    case "solicitud_prestamo_pendiente":
    case "salida_aprobada_entrega":
    case "prestamo_vencido":
    case "prestamo_por_vencer":
      return esGestion && prestamoId ? `/equipos?salida=${enc(prestamoId)}` : null;
    case "reserva_aprobada":
    case "reserva_rechazada":
    case "reserva_cancelada":
      if (esDocente) {
        if (prestamoId) return `/reservar?salida=${enc(prestamoId)}`;
        return reservaId ? `/reservar?reserva=${enc(reservaId)}` : null;
      }
      return esGestion ? calendario() : null;
    case "paquete_incompleto":
      return esGestion ? "/equipos?pestana=paquetes" : null;
    case "reserva_coordinacion":
    case "montaje_pendiente":
    case "practica_proxima":
    case "asistencia_pendiente":
      return esGestion ? calendario() : null;
    default:
      return null;
  }
}

export const TEXTO_INTRO_FALTANTES =
  "Para esta sesión, los siguientes equipos tienen disponibilidad limitada. Usted recibirá las unidades indicadas en la columna «A recibir»:";
export const TEXTO_SALVEDAD_FALTANTES =
  "Las cantidades requeridas se calculan de acuerdo con la estandarización de la práctica.";

/**
 * Genera la vista previa del correo simulado institucional
 */
export function generarCorreoSimulado({
  tipo, // 'aprobada' | 'rechazada' | 'cancelada'
  reserva,
  docenteNombre,
  docenteCorreo,
  espacioNombre,
  practicaNombre,
  motivo,
  observacionTecnico,
  fechaEnvio
}) {
  const nombre = docenteNombre || reserva.docente || "Docente";
  // Bloque opcional; en un rechazo no se repite si es igual al motivo
  const obsCruda = String(observacionTecnico || "").trim();
  const esRepeticionMotivo = tipo === "rechazada" && obsCruda === String(motivo || "").trim();
  const info = observacionParaDocente({
    ...reserva,
    estado: tipo === "aprobada" ? "confirmada" : reserva.estado,
    observacionTecnico: esRepeticionMotivo ? "" : obsCruda
  });
  // Texto plano del bloque (también es lo que se copia). Las cifras de la tabla son lo que el
  // docente recibirá en su sesión (unidades libres para su horario), nunca el inventario total.
  const partesObs = [];
  if (tipo === "aprobada" && info.detalle.length) {
    partesObs.push(TEXTO_INTRO_FALTANTES);
    info.detalle.forEach((f) => {
      const aRecibir = Math.max(0, Number(f.libres) || 0);
      partesObs.push(`Equipo: ${String(f.nombre).replace(/\s*\|\s*/g, " / ")} | A recibir: ${aRecibir} | Requeridas: ${Number(f.necesarias) || 0}`);
    });
    partesObs.push(TEXTO_SALVEDAD_FALTANTES);
  }
  if (info.indicaciones) {
    // Un solo párrafo: se compactan las líneas en blanco para no partir el bloque
    partesObs.push(`Indicaciones: ${info.indicaciones.replace(/\n\s*\n+/g, "\n")}`);
  }
  const bloqueObservacion = partesObs.length
    ? `\n\nObservaciones del laboratorio:\n${partesObs.join("\n")}`
    : "";
  const correo = docenteCorreo || `${nombre.toLowerCase().replace(/[^a-z0-9]/g, ".")}@udea.edu.co`;
  const fechaFormateada = formatearFechaCorta(reserva.fecha);
  const horario = `${reserva.horaInicio} a ${reserva.horaFin}`;

  let asunto = `Tu reserva del ${fechaFormateada} fue aprobada`;
  let cuerpo = "";

  if (tipo === "aprobada") {
    asunto = `Tu reserva del ${fechaFormateada} fue aprobada`;
    cuerpo = `Estimado(a) ${nombre},

Nos complace informarle que su solicitud de reserva ha sido APROBADA por Coordinación con los siguientes detalles:

• Práctica: ${practicaNombre || reserva.practica}
• Espacio: ${espacioNombre || reserva.espacio}
• Fecha: ${fechaFormateada} (${reserva.fecha})
• Horario: ${horario}
• Número de estudiantes: ${reserva.estudiantes || 0}
• Docente responsable: ${nombre}${bloqueObservacion}

Recomendaciones del Laboratorio de Simulación Médica:

1. Recuerde confirmar su asistencia 24 horas antes de la sesión.
2. Presentarse con al menos 10 minutos de anticipación para el ingreso de estudiantes.
3. Uso obligatorio de bata blanca institucional y zapatos cerrados.

Atentamente,
Coordinación del Laboratorio de Simulación Médica
Facultad de Medicina • Universidad de Antioquia
Edificio Manuel Uribe Ángel • PBX: 604 219 6000 ext. 1201`;
  } else if (tipo === "rechazada") {
    asunto = `Tu reserva del ${fechaFormateada} fue rechazada`;
    cuerpo = `Estimado(a) ${nombre},

Le informamos que lamentablemente su solicitud de reserva para el día ${fechaFormateada} no ha podido ser aprobada por Coordinación.

Detalles de la solicitud:
• Práctica: ${practicaNombre || reserva.practica}
• Espacio: ${espacioNombre || reserva.espacio}
• Horario solicitado: ${horario}

Motivo del rechazo:
${motivo || "Cruce de horario o indisponibilidad técnica del espacio solicitado."}${bloqueObservacion}

Le sugerimos ingresar a la plataforma y seleccionar una fecha u horario alternativo en el calendario de disponibilidad.

Atentamente,
Coordinación del Laboratorio de Simulación Médica
Facultad de Medicina • Universidad de Antioquia`;
  } else if (tipo === "cancelada") {
    asunto = `Tu reserva del ${fechaFormateada} ha sido cancelada`;
    cuerpo = `Estimado(a) ${nombre},

Le notificamos que la reserva programada para el día ${fechaFormateada} (${horario}) en el espacio "${espacioNombre || reserva.espacio}" ha sido CANCELADA en el sistema.

Motivo de la cancelación:
${motivo || "Cancelación solicitada por el usuario o requerimiento extraordinario del laboratorio."}

Si considera que se trata de un error o requiere reprogramar, comuníquese con el equipo técnico o cree una nueva solicitud.

Atentamente,
Laboratorio de Simulación Médica
Facultad de Medicina • Universidad de Antioquia`;
  }

  return {
    de: "Laboratorio de Simulación Médica <simulacion.medicina@udea.edu.co>",
    para: `${nombre} <${correo}>`,
    asunto,
    fechaEnvio: fechaEnvio || new Date().toISOString(),
    cuerpo
  };
}

/**
 * Crea una notificación para el docente ante un cambio de estado
 */
export function crearNotificacionDocente({
  reserva,
  nuevoEstado,
  motivo,
  observacionTecnico,
  docenteUsuario,
  espacioNombre,
  practicaNombre,
  fechaHoraActual
}) {
  const fechaISO = fechaHoraActual || new Date().toISOString();
  const fechaTexto = formatearFechaCorta(reserva.fecha);
  const esp = espacioNombre || reserva.espacio;
  const obs = String(observacionTecnico || "").trim();

  let tipoNotif = "reserva_aprobada";
  let titulo = "Reserva aprobada";
  const info = observacionParaDocente({ ...reserva, estado: "confirmada", observacionTecnico: obs });
  const lineasAprobacion = ["Tu solicitud fue aprobada."];
  if (info.equipos.length) {
    const visibles = info.equipos.slice(0, 3);
    const resto = info.equipos.length - visibles.length;
    const lista = resto > 0 ? `${visibles.join(", ")} y ${resto} más` : visibles.join(", ");
    lineasAprobacion.push(`Equipos con disponibilidad limitada: ${lista}.`);
  }
  if (info.indicaciones) {
    const plano = info.indicaciones.replace(/\s+/g, " ");
    lineasAprobacion.push(`Indicaciones del laboratorio: ${plano.length > 140 ? `${plano.slice(0, 140).trimEnd()}…` : plano}`);
  }
  let mensaje = lineasAprobacion.join("\n");
  let severidad = "exito";

  if (nuevoEstado === "rechazada") {
    tipoNotif = "reserva_rechazada";
    titulo = "Reserva rechazada";
    mensaje = `Tu reserva del ${fechaTexto} en ${esp} fue rechazada.${motivo ? ` Motivo: ${motivo}` : ""}`;
    severidad = "aviso";
  } else if (nuevoEstado === "cancelada") {
    tipoNotif = "reserva_cancelada";
    titulo = "Reserva cancelada";
    mensaje = `Tu reserva del ${fechaTexto} en ${esp} fue cancelada.${motivo ? ` Motivo: ${motivo}` : ""}`;
    severidad = "aviso";
  }

  const tipoCorreo = nuevoEstado === "confirmada" ? "aprobada" : nuevoEstado;

  const correoSimulado = generarCorreoSimulado({
    tipo: tipoCorreo,
    reserva,
    docenteNombre: reserva.docente,
    docenteCorreo: docenteUsuario?.correo,
    espacioNombre,
    practicaNombre,
    motivo,
    observacionTecnico: obs,
    fechaEnvio: fechaISO
  });

  return {
    id: `not-${Date.now().toString().slice(-5)}-${Math.random().toString(36).substring(2, 5)}`,
    tipo: tipoNotif,
    destinatarioRol: "docente",
    destinatario: reserva.docente,
    destinatarioId: docenteUsuario?.id || reserva.creadaPorId || null,
    reservaId: reserva.id,
    equipoId: null,
    prestamoId: null,
    titulo,
    mensaje,
    motivo: motivo || null,
    observacionTecnico: obs || null,
    severidad,
    creadaEn: fechaISO,
    estado: "pendiente",
    pospuestaHasta: null,
    requiereHecho: false,
    correoSimulado
  };
}

/**
 * Evalúa el estado del laboratorio y retorna alertas técnicas generadas dinámicamente
 * para el personal según la hora actual.
 */
export function evaluarAlertasTecnicas({
  ahoraISO,
  reservas = [],
  salidas = [],
  espacios = [],
  practicas = [],
  equipos = [],
  paquetes = [],
  notificacionesExistentes = []
}) {
  const nuevas = [];
  const fechaRelojStr = ahoraISO.slice(0, 10);
  const horaRelojStr = ahoraISO.slice(11, 16);
  const dateAhora = new Date(ahoraISO);

  // 1. Prácticas próximas del día (1 hora y 30 min).
  // En reservas recurrentes se evalúa la sesión de hoy con su propio estado
  // (una sesión cancelada o ya atendida no genera alertas).
  reservas
    .filter((r) => {
      const fechas = r.fechasSemestre?.length ? r.fechasSemestre : [r.fecha];
      if (!fechas.includes(fechaRelojStr)) return false;
      const estadoSesion = r.estadoPorFecha?.[fechaRelojStr] || r.estado;
      return estadoSesion === "confirmada";
    })
    .forEach((r) => {
      const esRecurrente = (r.fechasSemestre?.length || 0) > 1;
      // Clave por sesión en recurrentes para que "hecho" en una semana no oculte la siguiente
      const sufijo = esRecurrente ? `${r.id}-${fechaRelojStr}` : r.id;
      const fechaSesion = fechaRelojStr;
      const dateInicio = fechaHoraADate(fechaRelojStr, r.horaInicio);
      const minRestantes = Math.round((dateInicio.getTime() - dateAhora.getTime()) / (1000 * 60));

      const esp = espacios.find((e) => e.id === r.espacio)?.nombre || r.espacio;
      const prac = practicas.find((p) => p.id === r.practica)?.nombre || r.practica;

      // Alerta de 30 minutos o menos (Urgente)
      if (minRestantes > 0 && minRestantes <= 30) {
        nuevas.push({
          id: `alarm-proxima-${sufijo}-30m`,
          claveDeduplicacion: `proxima-${sufijo}`,
          tipo: "practica_proxima",
          destinatarioRol: "tecnico",
          destinatario: null,
          destinatarioId: null,
          reservaId: r.id,
          fechaSesion,
          equipoId: null,
          prestamoId: null,
          titulo: `Práctica en ${minRestantes} min (${r.horaInicio})`,
          mensaje: `En ${minRestantes} minutos inicia '${prac}' en ${esp} (${r.docente}).`,
          motivo: null,
          severidad: "urgente",
          creadaEn: ahoraISO,
          minRestantes,
          requiereHecho: false
        });
      }
      // Alerta de 1 hora (entre 31 y 60 min)
      else if (minRestantes > 30 && minRestantes <= 60) {
        nuevas.push({
          id: `alarm-proxima-${sufijo}-1h`,
          claveDeduplicacion: `proxima-${sufijo}`,
          tipo: "practica_proxima",
          destinatarioRol: "tecnico",
          destinatario: null,
          destinatarioId: null,
          reservaId: r.id,
          fechaSesion,
          equipoId: null,
          prestamoId: null,
          titulo: `Práctica en ~1 hora (${r.horaInicio})`,
          mensaje: `En ${minRestantes} minutos inicia '${prac}' en ${esp} (${r.docente}).`,
          motivo: null,
          severidad: "aviso",
          creadaEn: ahoraISO,
          minRestantes,
          requiereHecho: false
        });
      }

      // Alerta de montaje técnico pendiente (cuando faltan 60 min o menos)
      if (minRestantes > 0 && minRestantes <= 60) {
        nuevas.push({
          id: `alarm-montaje-${sufijo}`,
          claveDeduplicacion: `montaje-${sufijo}`,
          tipo: "montaje_pendiente",
          destinatarioRol: "tecnico",
          destinatario: null,
          destinatarioId: null,
          reservaId: r.id,
          fechaSesion,
          equipoId: null,
          prestamoId: null,
          titulo: `Montaje pendiente: ${esp}`,
          mensaje: `Alistar equipos e instrumental para '${prac}' antes de las ${r.horaInicio}.`,
          motivo: null,
          severidad: minRestantes <= 30 ? "urgente" : "aviso",
          creadaEn: ahoraISO,
          minRestantes,
          requiereHecho: true
        });
      }
    });

  // 2. Préstamos vencidos y por vencer (salidas de bienes)
  salidas
    .filter((s) => s.estado === "en_prestamo" || s.estado === "aprobada")
    .forEach((s) => {
      const eq = equipos.find((e) => e.id === s.equipo)?.nombre || s.equipo;
      const dateRegreso = fechaHoraADate(s.fechaRegreso, "18:00");
      const diasDif = Math.round((dateRegreso.getTime() - dateAhora.getTime()) / (1000 * 60 * 60 * 24));

      if (dateRegreso < dateAhora) {
        // Vencido
        nuevas.push({
          id: `alarm-prestamo-vencido-${s.id}`,
          claveDeduplicacion: `prestamo-${s.id}`,
          tipo: "prestamo_vencido",
          destinatarioRol: "tecnico",
          destinatario: null,
          destinatarioId: null,
          reservaId: null,
          equipoId: s.equipo,
          prestamoId: s.id,
          titulo: "Préstamo de equipo vencido",
          mensaje: `El equipo '${eq}' (${s.solicitante}) debió retornar el ${s.fechaRegreso}. Pendiente de devolución.`,
          motivo: null,
          severidad: "urgente",
          creadaEn: ahoraISO,
          requiereHecho: true
        });
      } else if (diasDif <= 2) {
        // Por vencer (hoy o en 1-2 días)
        nuevas.push({
          id: `alarm-prestamo-vence-${s.id}`,
          claveDeduplicacion: `prestamo-${s.id}`,
          tipo: "prestamo_por_vencer",
          destinatarioRol: "tecnico",
          destinatario: null,
          destinatarioId: null,
          reservaId: null,
          equipoId: s.equipo,
          prestamoId: s.id,
          titulo: diasDif === 0 ? "Préstamo vence hoy" : `Préstamo por vencer (${s.fechaRegreso})`,
          mensaje: `Préstamo de '${eq}' a cargo de ${s.solicitante}. Fecha de regreso pactada: ${s.fechaRegreso}.`,
          motivo: null,
          severidad: "aviso",
          creadaEn: ahoraISO,
          requiereHecho: true
        });
      }
    });

  // 3. Solicitudes de préstamo de bienes pendientes de aprobación / visto bueno institucional
  salidas
    .filter((s) => s.estado === "pendiente")
    .forEach((s) => {
      const items = s.elementos || [{ id: s.equipo, cantidad: 1 }];
      const descripEquipos = items
        .map((it) => {
          const eqNombre = equipos.find((e) => e.id === it.id)?.nombre || it.id;
          return `${eqNombre}${it.cantidad > 1 ? ` ×${it.cantidad}` : ""}`;
        })
        .join(", ");

      nuevas.push({
        id: `alarm-solicitud-prestamo-${s.id}`,
        claveDeduplicacion: `solicitud-prestamo-${s.id}`,
        tipo: "solicitud_prestamo_pendiente",
        destinatarioRol: "coordinacion", // visible para Coordinación
        destinatario: null,
        destinatarioId: null,
        reservaId: null,
        equipoId: s.equipo || items[0]?.id,
        prestamoId: s.id,
        titulo: `Nueva solicitud de préstamo #${s.id}`,
        mensaje: `${s.solicitante} solicita: ${descripEquipos}. Destino: ${s.destino} (${s.fechaSalida} → ${s.fechaRegreso}). Esperando visto bueno institucional.`,
        motivo: s.motivo || null,
        severidad: "aviso",
        creadaEn: s.fechaSolicitud || ahoraISO,
        requiereHecho: true
      });
    });

  // 3.1. Salidas de bienes aprobadas pendientes de entrega física (para el Técnico)
  salidas
    .filter((s) => s.estado === "aprobada")
    .forEach((s) => {
      const items = s.elementos || [{ id: s.equipo, cantidad: 1 }];
      const descripEquipos = items
        .map((it) => {
          const eqNombre = equipos.find((e) => e.id === it.id)?.nombre || it.id;
          return `${eqNombre}${it.cantidad > 1 ? ` ×${it.cantidad}` : ""}`;
        })
        .join(", ");

      nuevas.push({
        id: `alarm-salida-aprobada-${s.id}`,
        claveDeduplicacion: `salida-aprobada-${s.id}`,
        tipo: "salida_aprobada_entrega",
        destinatarioRol: "tecnico",
        destinatario: null,
        destinatarioId: null,
        reservaId: null,
        equipoId: s.equipo || items[0]?.id,
        prestamoId: s.id,
        titulo: `Salida aprobada #${s.id} pendiente de entrega`,
        mensaje: `Salida autorizada para ${s.solicitante}: ${descripEquipos}. Registrar entrega al salir por portería.`,
        motivo: s.motivo || null,
        severidad: "aviso",
        creadaEn: s.fechaAprobacion || s.fechaSolicitud || ahoraISO,
        requiereHecho: false
      });
    });

  // 3.2. Reservas creadas y aprobadas directamente por Coordinación (aviso al Técnico para el montaje)
  reservas
    .filter(
      (r) =>
        r.creadaPorRol === "Coordinación" &&
        r.estado === "confirmada" &&
        (r.fechasSemestre?.length ? r.fechasSemestre[r.fechasSemestre.length - 1] : r.fecha) >= fechaRelojStr
    )
    .forEach((r) => {
      const esp = espacios.find((e) => e.id === r.espacio)?.nombre || r.espacio;
      const prac = practicas.find((p) => p.id === r.practica)?.nombre || r.practica;
      nuevas.push({
        id: `alarm-reserva-coordinacion-${r.id}`,
        claveDeduplicacion: `reserva-coordinacion-${r.id}`,
        tipo: "reserva_coordinacion",
        destinatarioRol: "tecnico",
        destinatario: null,
        destinatarioId: null,
        reservaId: r.id,
        fechaSesion: r.fecha,
        equipoId: null,
        prestamoId: null,
        titulo: `Reserva aprobada por Coordinación #${r.id}`,
        mensaje: `${r.creadaPor || "Coordinación"} creó y aprobó '${prac}' en ${esp} para el ${r.fecha} (${r.horaInicio} - ${r.horaFin}). Preparar el montaje.`,
        motivo: null,
        severidad: "aviso",
        creadaEn: r.fechaAprobacion || r.fechaSolicitud || ahoraISO,
        requiereHecho: true
      });
    });

  // 3.3. Paquetes de instrumental incompletos tras la verificación (aviso al Técnico)
  paquetes
    .filter((p) => p.estado === "incompleto")
    .forEach((p) => {
      const faltan = (p.faltantes || []).join(", ");
      nuevas.push({
        id: `alarm-paquete-incompleto-${p.id}`,
        // Incluye la fecha de revisión: una nueva verificación incompleta vuelve a avisar
        claveDeduplicacion: `paquete-incompleto-${p.id}-${p.ultimaRevision || ""}`,
        tipo: "paquete_incompleto",
        destinatarioRol: "tecnico",
        destinatario: null,
        destinatarioId: null,
        reservaId: null,
        equipoId: null,
        prestamoId: null,
        paqueteId: p.id,
        titulo: `Instrumental incompleto: ${p.nombre}`,
        mensaje: faltan ? `Faltan piezas: ${faltan}. Reponer antes de la próxima práctica.` : "El paquete quedó incompleto en la última verificación.",
        motivo: null,
        severidad: "aviso",
        creadaEn: p.ultimaRevision ? `${p.ultimaRevision}T00:00:00` : ahoraISO,
        requiereHecho: true
      });
    });

  // 4. Solicitudes de reserva de prácticas pendientes de revisión y aprobación
  reservas
    .filter((r) => r.estado === "pendiente")
    .forEach((r) => {
      const esp = espacios.find((e) => e.id === r.espacio)?.nombre || r.espacio;
      const prac = practicas.find((p) => p.id === r.practica)?.nombre || r.practica;

      nuevas.push({
        id: `alarm-solicitud-reserva-${r.id}`,
        claveDeduplicacion: `solicitud-reserva-${r.id}`,
        tipo: "solicitud_reserva_pendiente",
        destinatarioRol: "tecnico",
        destinatario: null,
        destinatarioId: null,
        reservaId: r.id,
        equipoId: null,
        prestamoId: null,
        titulo: `Reserva por autorizar #${r.id}`,
        mensaje: `${r.docente} solicita práctica '${prac}' en ${esp} para el ${r.fecha} (${r.horaInicio} - ${r.horaFin}).`,
        motivo: null,
        severidad: "aviso",
        creadaEn: r.fechaSolicitud || ahoraISO,
        requiereHecho: true
      });
    });

  return nuevas;
}

/**
 * Estilos y colores según la severidad indicada en el manual y UI-contexto.md
 */
export function configSeveridad(severidad) {
  switch (severidad) {
    case "urgente":
      return {
        etiqueta: "Urgente",
        colorVar: "var(--color-rojo)",
        fondoClaro: "rgba(239, 67, 77, 0.12)",
        borde: "#ef434d",
        colorTexto: "#b8141f"
      };
    case "aviso":
      return {
        etiqueta: "Aviso",
        colorVar: "var(--color-naranja)",
        fondoClaro: "rgba(249, 161, 44, 0.14)",
        borde: "#f9a12c",
        colorTexto: "#9c5202"
      };
    case "exito":
      return {
        etiqueta: "Éxito",
        colorVar: "var(--color-verde-vivo)",
        fondoClaro: "rgba(67, 182, 73, 0.13)",
        borde: "#43b649",
        colorTexto: "#15631c"
      };
    case "info":
    default:
      return {
        etiqueta: "Información",
        colorVar: "var(--color-azul)",
        fondoClaro: "rgba(19, 117, 152, 0.12)",
        borde: "#137598",
        colorTexto: "#0c546e"
      };
  }
}

