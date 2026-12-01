// src/modulos/reservas/servicio.js
// Reservas del laboratorio: validación de reglas de negocio, creación y consulta.
// Las reglas espejan src/utils/reglasReserva.js del front (validarReservaCompleta).

import { obtener, listar, ejecutar, transaccion } from '../../db/index.js';
import { ApiError } from '../../utils/errores.js';
import { nuevoId } from '../../utils/ids.js';
import {
  aMinutos,
  aHora,
  cantidadDisponibleEquipo,
  reservasQueSeCruzan
} from '../../compartido/disponibilidad.js';
import { diasEntre, diasEfectivos, fechasSolicitadas, MAX_SESIONES_RECURRENTE } from '../../compartido/fechas.js';
import { avisarDocente, avisarReservaDeCoordinacion, avisarReservaPorAutorizar } from './avisos.js';
import { paqueteDisponible } from '../equipos/paquetes.js';

/** Montaje fijo entre prácticas del mismo espacio (minutos). */
export const MONTAJE_FIJO_MIN = 15;
/** Tope absoluto de estudiantes por solicitud, aun con justificación. */
export const TOPE_ESTUDIANTES = 60;
export const JUSTIFICACION_MIN = 15;
export const JUSTIFICACION_MAX = 500;
const HORA_APERTURA = '06:00';
const HORA_CIERRE = '19:00';
const DIAS_ANTICIPACION_RECOMENDADA = 5;

const solapa = (ini1, fin1, ini2, fin2) => ini1 < fin2 && ini2 < fin1;

/* ------------------------------------------------------------------ */
/* Validación                                                          */
/* ------------------------------------------------------------------ */

/**
 * Valida una solicitud de reserva contra todas las reglas de negocio.
 * No escribe nada. Devuelve errores (con tipo 'validacion' o 'conflicto'), advertencias
 * y los datos calculados que necesita la creación.
 *
 * @param {object} datos  Cuerpo ya validado por Zod
 * @param {{ hoy: string, excluirReservaId?: string, fechasForzadas?: string[], omitirFechaPasada?: boolean }} contexto
 *   fechasForzadas: sesiones a validar en lugar de generarlas (edición que conserva las sesiones).
 *   omitirFechaPasada: no exige que la fecha sea futura (edición que no cambia la fecha).
 */
export function validarSolicitud(datos, { hoy, excluirReservaId, fechasForzadas, omitirFechaPasada } = {}) {
  const errores = [];
  const advertencias = [];
  const err = (campo, mensaje, tipo = 'validacion') => errores.push({ campo, mensaje, tipo });

  /* 1. Práctica */
  const practica = obtener('SELECT * FROM practicas WHERE id = ?', [datos.practicaId]);
  if (!practica || !practica.activa) {
    err('practicaId', 'La práctica no existe o no está activa.');
  } else if (/^otro$/i.test(practica.nombre.trim()) && !String(datos.practicaTexto || '').trim()) {
    err('practicaTexto', 'Escribe el nombre de la práctica cuando eliges "Otro".');
  }

  /* 2. Espacio principal y módulos unidos */
  const espacio = obtener('SELECT * FROM espacios WHERE id = ?', [datos.espacioId]);
  if (!espacio) {
    err('espacioId', 'El espacio no existe.');
  } else if (espacio.estado === 'mantenimiento') {
    err('espacioId', `${espacio.nombre} está en mantenimiento y no se puede reservar.`);
  }

  const unidosIds = [...new Set((datos.espaciosUnidos || []).filter(Boolean))];
  const unidos = [];
  if (unidosIds.length > 0) {
    let unionValida = Boolean(espacio?.esModulo && espacio.aula);
    for (const uId of unidosIds) {
      const u = obtener('SELECT * FROM espacios WHERE id = ?', [uId]);
      if (!u || u.id === datos.espacioId || !u.esModulo || !u.aula || u.aula !== espacio?.aula) {
        unionValida = false;
      } else {
        if (u.estado === 'mantenimiento') {
          err('espaciosUnidos', `${u.nombre} está en mantenimiento y no se puede reservar.`);
        }
        unidos.push(u);
      }
    }
    if (!unionValida) err('espaciosUnidos', 'Solo se pueden unir módulos del mismo aula.');
  }

  const capacidadTotal = (espacio?.capacidad || 0) + unidos.reduce((s, e) => s + e.capacidad, 0);
  const n = datos.estudiantes;
  const aforoExcedido = Boolean(espacio && n > capacidadTotal);

  /* 3. Horario: dentro de la atención y fin posterior al inicio */
  const ini = aMinutos(datos.horaInicio);
  const fin = aMinutos(datos.horaFin);
  if (ini < aMinutos(HORA_APERTURA) || fin > aMinutos(HORA_CIERRE)) {
    err('horaInicio', `El horario solicitado está fuera de atención (${HORA_APERTURA} a ${HORA_CIERRE}).`);
  }
  if (fin <= ini) err('horaFin', 'La hora de finalización debe ser posterior a la hora de inicio.');
  const horarioValido = fin > ini;

  /* 4. Estudiantes (tope 60) y exceso del cupo estándar con justificación */
  const estudiantesValidos = n >= 1 && n <= TOPE_ESTUDIANTES;
  if (n > TOPE_ESTUDIANTES) {
    err('estudiantes', `El máximo permitido por solicitud es ${TOPE_ESTUDIANTES} estudiantes.`);
  }
  const maxPractica = practica?.maxEstudiantes ?? null;
  const excedeMaximo = Boolean(maxPractica && estudiantesValidos && n > maxPractica);
  const justificacion = String(datos.justificacionExceso || '').trim();
  if (excedeMaximo) {
    advertencias.push(
      `Superas el cupo estándar de la práctica (${maxPractica}). La solicitud quedará sujeta a aprobación especial.`
    );
    if (justificacion.length < JUSTIFICACION_MIN) {
      err('justificacionExceso', `Escribe al menos ${JUSTIFICACION_MIN} caracteres para explicar el motivo.`);
    } else if (justificacion.length > JUSTIFICACION_MAX) {
      err('justificacionExceso', `La justificación admite como máximo ${JUSTIFICACION_MAX} caracteres.`);
    }
  }

  /* 5. Estaciones en paralelo: solo informativas (1 a 10, sin superar los estudiantes) */
  const est = datos.estaciones;
  if (est < 1) {
    err('estaciones', 'Debe haber al menos 1 estación.');
  } else if (est > 10) {
    err('estaciones', 'Se permiten como máximo 10 estaciones en paralelo.');
  } else if (n >= 1 && est > n) {
    err('estaciones', 'Las estaciones no pueden superar el número de estudiantes.');
  }

  /* 6. Aforo: solo aviso, nunca bloquea */
  if (practica && espacio && n > 0 && (maxPractica == null || n <= maxPractica) && aforoExcedido) {
    const nombres = [espacio, ...unidos].map((e) => e.nombre).join(' + ');
    advertencias.push(
      `${n} estudiantes superan el aforo (${capacidadTotal}) de ${nombres}.` +
        (maxPractica ? ` La práctica permite hasta ${maxPractica}; considera unir otro módulo.` : '')
    );
  }

  /* 6b. Espacio distinto a los de la práctica (solo aviso; el técnico decide) */
  if (practica && espacio) {
    const permitidos = listar(
      `SELECT pe.espacioId, e.nombre, e.aula FROM practica_espacios pe
       JOIN espacios e ON e.id = pe.espacioId WHERE pe.practicaId = ? ORDER BY pe.principal DESC, e.orden`,
      [practica.id]
    );
    // Un módulo cuenta como permitido si la práctica admite el aula completa (y viceversa)
    const mismoAula = (p) => p.aula && espacio.aula && p.aula === espacio.aula;
    if (permitidos.length && !permitidos.some((p) => p.espacioId === espacio.id || mismoAula(p))) {
      advertencias.push(
        `${practica.nombre} se hace normalmente en ${permitidos.map((p) => p.nombre).join(', ')}. El técnico revisará si ${espacio.nombre} sirve.`
      );
    }
  }

  /* 7. Duración distinta a la de la práctica (solo aviso) */
  if (practica?.duracionMin && horarioValido && fin - ini !== practica.duracionMin) {
    advertencias.push(
      `La práctica dura normalmente ${practica.duracionMin} min y tu horario es de ${fin - ini} min.`
    );
  }

  /* 8. Anticipación */
  const dias = diasEntre(hoy, datos.fecha);
  if (!omitirFechaPasada) {
    if (dias < 0) {
      err('fecha', 'La fecha ya pasó. Elige una fecha desde hoy.');
    } else if (dias === 0) {
      advertencias.push('Es para hoy: el mismo día solo se asigna si el espacio y el técnico están disponibles.');
    } else if (dias < DIAS_ANTICIPACION_RECOMENDADA) {
      advertencias.push(
        `Se recomienda reservar con 1 semana o 5 días de antelación (faltan ${dias}). El técnico confirma si hay disponibilidad.`
      );
    }
  }

  /* 9. Recurrencia */
  if (datos.tipo === 'semestre' && !fechasForzadas) {
    const frecuencia = datos.frecuencia || 'semanal';
    if (frecuencia === 'fechas') {
      const elegidas = datos.fechasElegidas || [];
      if (!elegidas.length) {
        err('fechasElegidas', 'Agrega al menos una fecha además de la inicial.');
      } else if (elegidas.some((f) => f < hoy)) {
        err('fechasElegidas', 'Hay fechas elegidas que ya pasaron.');
      }
    } else if (!datos.fechaHasta) {
      err('fechaHasta', 'Indica hasta qué fecha se repite la reserva.');
    } else if (datos.fechaHasta < datos.fecha) {
      err('fechaHasta', 'La fecha final debe ser posterior a la fecha inicial.');
    } else if (diasEfectivos(datos).length === 0) {
      err('fechaHasta', 'Elige al menos un día de la semana.');
    }
  }
  const fechas = fechasForzadas ?? fechasSolicitadas(datos);
  if (!fechasForzadas && datos.tipo === 'semestre' && fechas.length >= MAX_SESIONES_RECURRENTE) {
    advertencias.push(`Se revisaron las primeras ${MAX_SESIONES_RECURRENTE} sesiones.`);
  }
  const prefijo = (f) => (fechas.length > 1 ? `(${f}) ` : '');

  if (datos.afiliacion && datos.afiliacion !== 'Facultad de Medicina') {
    advertencias.push(
      'Tiene prioridad la Facultad de Medicina: tu solicitud queda pendiente de aprobación del laboratorio.'
    );
  }

  /* 10. Equipos de la práctica y adicionales */
  const equiposPractica = practica
    ? listar(
        `SELECT pe.equipoId, pe.cantidad, pe.estudiantesPorUnidad,
                e.nombre, e.cantidadTotal, e.cantidadFueraDeServicio, e.activo
         FROM practica_equipos pe JOIN equipos e ON e.id = pe.equipoId
         WHERE pe.practicaId = ?
         ORDER BY e.nombre`,
        [practica.id]
      )
    : [];
  const idsPractica = new Set(equiposPractica.map((e) => e.equipoId));

  // Equipo adicional que ya está en la práctica no cuenta como adicional (igual que el front)
  const adicionales = [];
  for (const a of datos.equiposAdicionales || []) {
    if (idsPractica.has(a.equipoId) || adicionales.some((x) => x.equipoId === a.equipoId)) continue;
    const eq = obtener(
      'SELECT id, nombre, cantidadTotal, cantidadFueraDeServicio, activo FROM equipos WHERE id = ?',
      [a.equipoId]
    );
    if (!eq || !eq.activo) {
      err('equiposAdicionales', `El equipo adicional ${a.equipoId} no existe o no está activo.`);
      continue;
    }
    adicionales.push({
      equipoId: eq.id,
      nombre: eq.nombre,
      // Un equipo adicional cuenta como 1 unidad al validar (igual que el front)
      cantidad: 1,
      cantidadTotal: eq.cantidadTotal,
      cantidadFueraDeServicio: eq.cantidadFueraDeServicio,
      adicional: true
    });
  }
  if (adicionales.length > 0) {
    advertencias.push('Pediste equipo adicional: el técnico revisará si es viable y la reserva quedará pendiente.');
  }

  // Unidades necesarias: dotación estándar según estudiantes (igual que unidadesNecesarias del front).
  // Las estaciones NO multiplican los equipos.
  const necesarios = [
    ...equiposPractica.map((e) => ({
      equipoId: e.equipoId,
      nombre: e.nombre,
      cantidadTotal: e.cantidadTotal,
      cantidadFueraDeServicio: e.cantidadFueraDeServicio,
      adicional: false,
      cantidad: e.estudiantesPorUnidad
        ? Math.max(1, Math.ceil(n / e.estudiantesPorUnidad))
        : e.cantidad
    })),
    ...adicionales
  ];

  /* 11. Cruces de espacio por sesión (espacio, módulos unidos, aula) */
  const espacioIds = [datos.espacioId, ...unidosIds];
  if (espacio && horarioValido) {
    for (const f of fechas) {
      const cruces = reservasQueSeCruzan({
        espacioIds,
        fecha: f,
        horaInicio: datos.horaInicio,
        horaFin: datos.horaFin,
        tiempoMontajeMin: MONTAJE_FIJO_MIN,
        excluirReservaId
      });
      for (const c of cruces) {
        const nombre = obtener('SELECT nombre FROM espacios WHERE id = ?', [c.espacioId])?.nombre || c.espacioId;
        const huella = `${c.horaInicio} a ${c.horaFin} (${c.reservaId})`;
        if (c.tipo === 'choque') {
          err('horaInicio', `${prefijo(f)}${nombre} ya está reservado de ${huella}.`, 'conflicto');
        } else if (aMinutos(c.horaFin) <= ini) {
          err(
            'horaInicio',
            `${prefijo(f)}Falta tiempo de montaje: la reserva anterior termina a las ${c.horaFin} y esta práctica necesita ${MONTAJE_FIJO_MIN} min. Puede empezar desde las ${c.puedeEmpezarDesde ?? aHora(aMinutos(c.horaFin) + MONTAJE_FIJO_MIN)}.`,
            'conflicto'
          );
        } else {
          err(
            'horaFin',
            `${prefijo(f)}Falta tiempo de montaje: la reserva siguiente empieza a las ${c.horaInicio} y necesita ${MONTAJE_FIJO_MIN} min. Debe terminar antes de las ${aHora(aMinutos(c.horaInicio) - MONTAJE_FIJO_MIN)}.`,
            'conflicto'
          );
        }
      }
    }
  }

  /* 12. Disponibilidad de equipos: dentro del cupo falta = error; si excede el cupo, el técnico decide */
  const faltantesEquipos = [];
  const equipos = [];
  for (const eq of necesarios) {
    const enServicio = eq.cantidadTotal - eq.cantidadFueraDeServicio;
    if (enServicio <= 0) {
      err('practicaId', `${eq.nombre} está fuera de servicio y no se puede reservar.`);
      equipos.push({ equipoId: eq.equipoId, nombre: eq.nombre, necesarias: eq.cantidad, libres: 0, adicional: eq.adicional });
      continue;
    }
    let libres = enServicio;
    if (horarioValido) {
      for (const f of fechas) {
        libres = Math.min(
          libres,
          cantidadDisponibleEquipo(eq.equipoId, f, datos.horaInicio, datos.horaFin, { excluirReservaId })
        );
      }
    }
    equipos.push({ equipoId: eq.equipoId, nombre: eq.nombre, necesarias: eq.cantidad, libres, adicional: eq.adicional });
    if (eq.cantidad > libres) {
      if (excedeMaximo) {
        faltantesEquipos.push({ equipoId: eq.equipoId, nombre: eq.nombre, necesarias: eq.cantidad, libres });
        advertencias.push(
          `Con ${n} estudiantes podrían faltar algunos equipos. El equipo del laboratorio validará tu solicitud, buscará una solución y te informará.`
        );
      } else {
        err(
          'estudiantes',
          `Se necesitan ${eq.cantidad} unidades de ${eq.nombre}; solo hay ${libres} libre${libres === 1 ? '' : 's'}.`,
          'conflicto'
        );
      }
    }
  }

  /* 13. Instrumental (paquetes) de la práctica: una caja no se comparte en la misma franja */
  const paquetes = practica
    ? listar(
        `SELECT pq.id, pq.nombre, pq.estado,
                EXISTS (SELECT 1 FROM paquete_piezas pz WHERE pz.paqueteId = pq.id AND pz.cantidadFaltante > 0) AS incompleto
         FROM practica_paquetes pp JOIN paquetes pq ON pq.id = pp.paqueteId
         WHERE pp.practicaId = ? ORDER BY pq.nombre`,
        [practica.id]
      )
    : [];
  for (const pq of paquetes) {
    if (pq.estado === 'fuera_de_servicio') {
      err('practicaId', `${pq.nombre} está fuera de servicio y no se puede reservar.`);
      continue;
    }
    if (pq.incompleto) {
      advertencias.push(`${pq.nombre} tiene piezas faltantes: el técnico debe completarlo antes de la práctica.`);
    }
    if (!horarioValido) continue;
    for (const f of fechas) {
      if (!paqueteDisponible(pq.id, f, datos.horaInicio, datos.horaFin, { excluirReservaId })) {
        err('horaInicio', `${prefijo(f)}${pq.nombre} ya está apartado para otra práctica en ese horario.`, 'conflicto');
      }
    }
  }

  return {
    errores,
    advertencias: [...new Set(advertencias)],
    paquetes: paquetes.map((p) => p.id),
    fechas,
    excedeMaximo,
    justificacion: excedeMaximo ? justificacion : null,
    faltantesEquipos,
    equipos,
    aforoExcedido,
    capacidadTotal,
    unidosIds,
    requiereRevision: adicionales.length > 0 || excedeMaximo
  };
}

/** Lanza ApiError con todos los detalles: 400 si hay datos inválidos, 409 si solo hay cruces o faltantes. */
export function lanzarSiHayErrores(errores) {
  if (errores.length === 0) return;
  const detalles = errores.map(({ campo, mensaje }) => ({ campo, mensaje }));
  const soloConflictos = errores.every((e) => e.tipo === 'conflicto');
  if (soloConflictos) {
    const err = ApiError.conflicto(errores[0].mensaje);
    err.detalles = detalles;
    throw err;
  }
  throw ApiError.validacion('La solicitud de reserva no es válida.', detalles);
}

/* ------------------------------------------------------------------ */
/* Lectura                                                             */
/* ------------------------------------------------------------------ */

function parsearJson(texto, porDefecto) {
  if (!texto) return porDefecto;
  try {
    return JSON.parse(texto);
  } catch {
    return porDefecto;
  }
}

export function enriquecerReserva(r, { detalle = false } = {}) {
  const espacios = listar(
    `SELECT re.espacioId FROM reserva_espacios re
     JOIN espacios e ON e.id = re.espacioId
     WHERE re.reservaId = ? ORDER BY re.espacioId`,
    [r.id]
  );
  const sesiones = listar(
    `SELECT fecha, estado AS estadoPropio, COALESCE(estado, ?) AS estado,
            asistencia, estadoMontaje, motivo
     FROM reserva_sesiones WHERE reservaId = ? ORDER BY fecha`,
    [r.estado, r.id]
  );
  const docente = obtener('SELECT id, nombre, correo FROM usuarios WHERE id = ?', [r.docenteId]);
  const practica = r.practicaId ? obtener('SELECT id, nombre FROM practicas WHERE id = ?', [r.practicaId]) : null;

  const base = {
    ...r,
    apoyoTecnico: Boolean(r.apoyoTecnico),
    excedeMaximo: Boolean(r.excedeMaximo),
    informarFaltantes: Boolean(r.informarFaltantes),
    faltantesEquipos: parsearJson(r.faltantesEquipos, []),
    espaciosUnidos: espacios.map((e) => e.espacioId).filter((id) => id !== r.espacioId),
    sesiones,
    docente: docente ?? null,
    practica: practica ?? null
  };
  if (!detalle) return base;

  return {
    ...base,
    equipos: listar(
      `SELECT re.equipoId, re.cantidad, e.nombre
       FROM reserva_equipos re JOIN equipos e ON e.id = re.equipoId
       WHERE re.reservaId = ? ORDER BY e.nombre`,
      [r.id]
    ),
    paquetes: listar(
      `SELECT pq.id, pq.nombre, pq.estado FROM reserva_paquetes rp
       JOIN paquetes pq ON pq.id = rp.paqueteId WHERE rp.reservaId = ? ORDER BY pq.nombre`,
      [r.id]
    ),
    historial: listar(
      `SELECT h.id, h.fecha, h.usuarioId, u.nombre AS usuarioNombre, h.accion, h.detalle, h.sesionFecha
       FROM reserva_historial h LEFT JOIN usuarios u ON u.id = h.usuarioId
       WHERE h.reservaId = ? ORDER BY h.id`,
      [r.id]
    )
  };
}

export function esDelUsuario(reserva, usuario) {
  return reserva.docenteId === usuario.id || reserva.creadaPorId === usuario.id;
}

export function obtenerReservaPorId(id, usuario) {
  const r = obtener('SELECT * FROM reservas WHERE id = ?', [id]);
  if (!r) throw ApiError.noEncontrado('La reserva');
  if (usuario.rol === 'docente' && !esDelUsuario(r, usuario)) {
    throw ApiError.sinPermiso('Solo puedes ver tus propias reservas.');
  }
  return enriquecerReserva(r, { detalle: true });
}

/**
 * Lista reservas. El docente solo ve las suyas; técnico y coordinación ven todas.
 * Los filtros de fecha se aplican a las sesiones (una reserva recurrente aparece
 * si alguna de sus fechas cae en el rango).
 */
export function listarReservas(query, pag, usuario) {
  const donde = [];
  const params = [];

  if (usuario.rol === 'docente') {
    donde.push('(r.docenteId = ? OR r.creadaPorId = ?)');
    params.push(usuario.id, usuario.id);
  } else if (query.docenteId) {
    donde.push('r.docenteId = ?');
    params.push(query.docenteId);
  }
  if (query.estado) {
    donde.push('r.estado = ?');
    params.push(query.estado);
  }
  if (query.espacioId) {
    donde.push('EXISTS (SELECT 1 FROM reserva_espacios x WHERE x.reservaId = r.id AND x.espacioId = ?)');
    params.push(query.espacioId);
  }
  if (query.practicaId) {
    donde.push('r.practicaId = ?');
    params.push(query.practicaId);
  }
  const desde = query.fecha || query.desde;
  const hasta = query.fecha || query.hasta;
  if (desde || hasta) {
    const rango = [];
    if (desde) {
      rango.push('s.fecha >= ?');
      params.push(desde);
    }
    if (hasta) {
      rango.push('s.fecha <= ?');
      params.push(hasta);
    }
    donde.push(`EXISTS (SELECT 1 FROM reserva_sesiones s WHERE s.reservaId = r.id AND ${rango.join(' AND ')})`);
  }

  const clausula = donde.length ? `WHERE ${donde.join(' AND ')}` : '';
  const total = obtener(`SELECT COUNT(*) AS total FROM reservas r ${clausula}`, params).total;
  const filas = listar(
    `SELECT r.* FROM reservas r ${clausula}
     ORDER BY r.fecha ASC, r.horaInicio ASC, r.id ASC LIMIT ? OFFSET ?`,
    [...params, pag.limite, pag.desplazamiento]
  );
  return { datos: filas.map((r) => enriquecerReserva(r)), total };
}

/* ------------------------------------------------------------------ */
/* Creación                                                            */
/* ------------------------------------------------------------------ */

export function registrarHistorial(reservaId, usuarioId, accion, ahoraStr, { detalle = null, sesionFecha = null } = {}) {
  ejecutar(
    `INSERT INTO reserva_historial (reservaId, fecha, usuarioId, accion, detalle, sesionFecha)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [reservaId, ahoraStr, usuarioId, accion, detalle, sesionFecha]
  );
}

/**
 * Crea una reserva (única o recurrente).
 *  - Docente: queda 'pendiente' y se avisa a los técnicos.
 *  - Coordinación: puede crearla a nombre de un docente y queda 'confirmada' (igual que el front).
 * @param {object} datos  Cuerpo validado por crearReservaEsquema
 * @param {object} usuario  Usuario autenticado
 * @param {string} ahoraStr  'YYYY-MM-DDTHH:MM:SS'
 */
export function crearReserva(datos, usuario, ahoraStr) {
  const hoy = ahoraStr.slice(0, 10);
  const porCoordinacion = usuario.rol === 'coordinacion';

  let docenteId = usuario.id;
  if (porCoordinacion) {
    if (!datos.docenteId) {
      throw ApiError.validacion('Indica el docente a nombre del cual se crea la reserva.', [
        { campo: 'docenteId', mensaje: 'El docente es obligatorio.' }
      ]);
    }
    const docente = obtener("SELECT id FROM usuarios WHERE id = ? AND rol = 'docente'", [datos.docenteId]);
    if (!docente) {
      throw ApiError.validacion('El docente indicado no existe.', [
        { campo: 'docenteId', mensaje: 'El docente no existe.' }
      ]);
    }
    docenteId = docente.id;
  }

  const v = validarSolicitud(datos, { hoy });
  lanzarSiHayErrores(v.errores);

  const id = nuevoId('res');
  const estado = porCoordinacion ? 'confirmada' : 'pendiente';
  const esSerie = datos.tipo === 'semestre' && v.fechas.length > 1;

  transaccion(() => {
    let serieId = null;
    if (esSerie) {
      serieId = nuevoId('ser');
      ejecutar(
        'INSERT INTO series_reservas (id, frecuencia, descripcion, creadaPorId) VALUES (?, ?, ?, ?)',
        [serieId, datos.frecuencia || 'semanal', `${v.fechas.length} sesiones`, usuario.id]
      );
    }

    ejecutar(
      `INSERT INTO reservas
        (id, espacioId, practicaId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estudiantes,
         programa, tipo, serieId, estado, decididaPorId, decididaEn, apoyoTecnico, pacientesSimulados,
         guionCaso, especificacionesSimulador, observaciones, origen, estaciones, excedeMaximo,
         justificacionExceso, faltantesEquipos, aNombreDe, afiliacion, correo, semestre, practicaTexto,
         creadoEn, actualizadoEn)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'plataforma', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, datos.espacioId, datos.practicaId, v.fechas[0], datos.horaInicio, datos.horaFin,
        docenteId, usuario.id, datos.estudiantes, datos.programa ?? null, datos.tipo, serieId, estado,
        porCoordinacion ? usuario.id : null, porCoordinacion ? ahoraStr : null,
        datos.apoyoTecnico ? 1 : 0, datos.pacientesSimulados, datos.guionCaso ?? null,
        datos.especificacionesSimulador ?? null, datos.observaciones ?? null,
        datos.estaciones, v.excedeMaximo ? 1 : 0, v.justificacion,
        v.faltantesEquipos.length ? JSON.stringify(v.faltantesEquipos) : null,
        datos.aNombreDe ?? null, datos.afiliacion ?? null, datos.correo ?? null, datos.semestre ?? null,
        datos.practicaTexto || null, ahoraStr, ahoraStr
      ]
    );

    for (const espacioId of [datos.espacioId, ...v.unidosIds]) {
      ejecutar('INSERT INTO reserva_espacios (reservaId, espacioId) VALUES (?, ?)', [id, espacioId]);
    }
    for (const f of v.fechas) {
      ejecutar('INSERT INTO reserva_sesiones (reservaId, fecha) VALUES (?, ?)', [id, f]);
    }
    // Se reservan las unidades que hay libres; lo que falta queda registrado en faltantesEquipos
    for (const e of v.equipos) {
      const cantidad = Math.min(e.necesarias, e.libres);
      if (cantidad > 0) {
        ejecutar('INSERT INTO reserva_equipos (reservaId, equipoId, cantidad) VALUES (?, ?, ?)', [
          id, e.equipoId, cantidad
        ]);
      }
    }
    // El instrumental de la práctica queda apartado para la reserva
    for (const paqueteId of v.paquetes) {
      ejecutar('INSERT INTO reserva_paquetes (reservaId, paqueteId) VALUES (?, ?)', [id, paqueteId]);
    }

    registrarHistorial(id, usuario.id, 'Solicitud creada', ahoraStr);
    if (porCoordinacion) {
      registrarHistorial(id, usuario.id, 'Aprobada al crearla (Coordinación)', ahoraStr);
    }
  });

  const creada = obtener('SELECT * FROM reservas WHERE id = ?', [id]);
  if (porCoordinacion) {
    // Se avisa al docente (reserva aprobada) y al técnico (preparar el montaje), como en el front
    if (docenteId !== usuario.id) {
      avisarDocente(creada, 'reserva_aprobada', { ahoraStr });
    }
    avisarReservaDeCoordinacion(creada, usuario.nombre, ahoraStr);
  } else {
    avisarReservaPorAutorizar(creada, usuario.nombre, ahoraStr, { requiereRevision: v.requiereRevision });
  }

  return { reserva: enriquecerReserva(obtener('SELECT * FROM reservas WHERE id = ?', [id]), { detalle: true }), advertencias: v.advertencias };
}
