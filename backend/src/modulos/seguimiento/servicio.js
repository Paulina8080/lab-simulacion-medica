// src/modulos/seguimiento/servicio.js
// Seguimiento y estadísticas del laboratorio. Todo se calcula por sesión (cada fecha de una reserva
// recurrente cuenta por separado, con su propio estado, asistencia y montaje). La métrica de uso es
// por horas de reserva (decisión del laboratorio, tarea #7).

import { listar } from '../../db/index.js';
import { ApiError } from '../../utils/errores.js';
import { aMinutos } from '../../compartido/disponibilidad.js';
import { horarioAtencion } from '../espacios/servicio.js';
import { unidadesNecesarias } from '../practicas/servicio.js';

const redondear = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const horas = (s) => Math.max(0, aMinutos(s.horaFin) - aMinutos(s.horaInicio)) / 60;
const sumarHoras = (lista) => redondear(lista.reduce((t, s) => t + horas(s), 0));

/** Rango de fechas: por defecto el mes de `hoy`. */
export function rango({ desde, hasta }, hoy) {
  const [a, m] = hoy.split('-').map(Number);
  const ultimoDia = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const d = desde || `${hoy.slice(0, 7)}-01`;
  const h = hasta || `${hoy.slice(0, 7)}-${String(ultimoDia).padStart(2, '0')}`;
  if (h < d) {
    throw ApiError.validacion('La fecha final debe ser igual o posterior a la inicial.', [
      { campo: 'hasta', mensaje: 'Debe ser igual o posterior a desde.' }
    ]);
  }
  return { desde: d, hasta: h };
}

const SELECT_SESION = `
  r.id AS reservaId, COALESCE(s.fecha, r.fecha) AS fecha,
  COALESCE(s.estado, r.estado) AS estado,
  COALESCE(s.asistencia, r.asistencia) AS asistencia,
  COALESCE(s.estadoMontaje, r.estadoMontaje) AS estadoMontaje,
  r.horaInicio, r.horaFin, r.estudiantes, r.programa, r.afiliacion, r.origen, r.semestre,
  r.docenteId, COALESCE(r.aNombreDe, u.nombre, 'Sin docente') AS docente,
  r.practicaId, COALESCE(p.nombre, r.practicaTexto, 'Sin práctica') AS practica`;

const FROM_SESION = `
  FROM reservas r
  LEFT JOIN reserva_sesiones s ON s.reservaId = r.id
  LEFT JOIN usuarios u ON u.id = r.docenteId
  LEFT JOIN practicas p ON p.id = r.practicaId`;

/** Una fila por sesión en el rango (las reservas sin filas de sesión usan su fecha). */
function sesiones(desde, hasta) {
  return listar(
    `SELECT ${SELECT_SESION} ${FROM_SESION}
     WHERE COALESCE(s.fecha, r.fecha) BETWEEN ? AND ?
     ORDER BY fecha, r.horaInicio, r.id`,
    [desde, hasta]
  );
}

const confirmadas = (lista) => lista.filter((s) => s.estado === 'confirmada');
const efectivas = (lista) => confirmadas(lista).filter((s) => s.asistencia !== 'no_asistio');

function agrupar(lista, clave) {
  const mapa = new Map();
  for (const item of lista) {
    const k = clave(item);
    if (!mapa.has(k)) mapa.set(k, []);
    mapa.get(k).push(item);
  }
  return mapa;
}

/** Días de atención (lunes a sábado) entre dos fechas, ambas incluidas. */
export function diasDeAtencion(desde, hasta) {
  let dias = 0;
  const fin = new Date(`${hasta}T00:00:00Z`);
  for (let d = new Date(`${desde}T00:00:00Z`); d <= fin; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() !== 0) dias++;
  }
  return dias;
}

/* ------------------------------------------------------------------ */

export function resumen(query, ahoraStr) {
  const { desde, hasta } = rango(query, ahoraStr.slice(0, 10));
  const hoy = ahoraStr.slice(0, 10);
  const horaActual = ahoraStr.slice(11, 16);
  const todas = sesiones(desde, hasta);
  const conf = confirmadas(todas);

  const porEstado = { pendiente: 0, confirmada: 0, rechazada: 0, cancelada: 0 };
  for (const s of todas) porEstado[s.estado] = (porEstado[s.estado] ?? 0) + 1;

  const asistio = conf.filter((s) => s.asistencia === 'asistio').length;
  const noAsistio = conf.filter((s) => s.asistencia === 'no_asistio').length;
  // Sesiones ya terminadas sin asistencia registrada (las del histórico manual no la tienen)
  const terminada = (s) => s.fecha < hoy || (s.fecha === hoy && s.horaFin <= horaActual);
  const sinRegistro = conf.filter((s) => terminada(s) && !s.asistencia && s.origen !== 'manual').length;

  const porAfiliacion = [...agrupar(conf, (s) => s.afiliacion || 'Sin dato')]
    .map(([afiliacion, lista]) => ({ afiliacion, sesiones: lista.length, horas: sumarHoras(lista) }))
    .sort((a, b) => b.horas - a.horas);

  return {
    desde,
    hasta,
    reservas: new Set(todas.map((s) => s.reservaId)).size,
    sesiones: todas.length,
    porEstado,
    horasReservadas: sumarHoras(conf),
    horasEfectivas: sumarHoras(efectivas(todas)),
    estudiantes: efectivas(todas).reduce((t, s) => t + (s.estudiantes || 0), 0),
    asistencia: {
      asistio,
      noAsistio,
      sinRegistro,
      tasaAusentismo: asistio + noAsistio ? redondear(noAsistio / (asistio + noAsistio), 4) : null
    },
    porAfiliacion,
    porOrigen: {
      plataforma: todas.filter((s) => s.origen !== 'manual').length,
      manual: todas.filter((s) => s.origen === 'manual').length
    }
  };
}

/**
 * Uso de cada espacio en horas de reserva. La ocupación compara las horas efectivas con las horas de
 * atención del rango (lunes a sábado). Cuenta las reservas hechas directamente en el espacio.
 */
export function usoEspacios(query, ahoraStr) {
  const { desde, hasta } = rango(query, ahoraStr.slice(0, 10));
  const filas = listar(
    `SELECT re.espacioId, ${SELECT_SESION} ${FROM_SESION}
     JOIN reserva_espacios re ON re.reservaId = r.id
     WHERE COALESCE(s.fecha, r.fecha) BETWEEN ? AND ?`,
    [desde, hasta]
  );
  const porEspacio = agrupar(filas, (f) => f.espacioId);
  const { apertura, cierre } = horarioAtencion();
  const horasDisponibles = diasDeAtencion(desde, hasta) * ((aMinutos(cierre) - aMinutos(apertura)) / 60);

  const espacios = listar('SELECT id, nombre, aula, zona, tipo, capacidad FROM espacios ORDER BY orden, id');
  const datos = espacios.map((e) => {
    const lista = porEspacio.get(e.id) ?? [];
    const efectivasEsp = efectivas(lista);
    const horasEfectivas = sumarHoras(efectivasEsp);
    return {
      espacioId: e.id,
      nombre: e.nombre,
      aula: e.aula,
      zona: e.zona,
      tipo: e.tipo,
      sesiones: confirmadas(lista).length,
      horasReservadas: sumarHoras(confirmadas(lista)),
      horasEfectivas,
      noAsistio: confirmadas(lista).filter((s) => s.asistencia === 'no_asistio').length,
      estudiantes: efectivasEsp.reduce((t, s) => t + (s.estudiantes || 0), 0),
      // Los lugares externos no tienen horario del laboratorio
      ocupacion: e.tipo === 'externo' || !horasDisponibles ? null : redondear(horasEfectivas / horasDisponibles, 4)
    };
  });

  return {
    desde,
    hasta,
    horasDisponiblesPorEspacio: redondear(horasDisponibles),
    espacios: datos.sort((a, b) => b.horasReservadas - a.horasReservadas)
  };
}

/** Uso de equipos en horas de reserva (por sesión). unidadesHora = horas × unidades reservadas. */
export function usoEquipos(query, ahoraStr) {
  const { desde, hasta } = rango(query, ahoraStr.slice(0, 10));
  const limite = Math.min(200, Math.max(1, Number(query.limite) || 20));
  const filas = listar(
    `SELECT re.equipoId, e.nombre AS equipo, re.cantidad, ${SELECT_SESION} ${FROM_SESION}
     JOIN reserva_equipos re ON re.reservaId = r.id
     JOIN equipos e ON e.id = re.equipoId
     WHERE COALESCE(s.fecha, r.fecha) BETWEEN ? AND ?
       AND COALESCE(s.estado, r.estado) = 'confirmada'`,
    [desde, hasta]
  );

  const datos = [...agrupar(filas, (f) => f.equipoId)].map(([equipoId, lista]) => ({
    equipoId,
    nombre: lista[0].equipo,
    sesiones: lista.length,
    horasReservadas: sumarHoras(lista),
    horasEfectivas: sumarHoras(lista.filter((s) => s.asistencia !== 'no_asistio')),
    unidadesHora: redondear(lista.reduce((t, s) => t + horas(s) * s.cantidad, 0)),
    estudiantes: lista.filter((s) => s.asistencia !== 'no_asistio').reduce((t, s) => t + (s.estudiantes || 0), 0)
  }));

  return {
    desde,
    hasta,
    equipos: datos.sort((a, b) => b.horasReservadas - a.horasReservadas || b.sesiones - a.sesiones).slice(0, limite)
  };
}

/** Prácticas más reservadas (aprobadas) por horas. */
export function usoPracticas(query, ahoraStr) {
  const { desde, hasta } = rango(query, ahoraStr.slice(0, 10));
  const limite = Math.min(200, Math.max(1, Number(query.limite) || 20));
  const conf = confirmadas(sesiones(desde, hasta));

  const datos = [...agrupar(conf, (s) => s.practicaId ?? `texto:${s.practica.toLowerCase()}`)].map(([, lista]) => ({
    practicaId: lista[0].practicaId,
    nombre: lista[0].practica,
    sesiones: lista.length,
    horas: sumarHoras(lista),
    estudiantes: lista.filter((s) => s.asistencia !== 'no_asistio').reduce((t, s) => t + (s.estudiantes || 0), 0),
    docentes: new Set(lista.map((s) => s.docente)).size
  }));

  return { desde, hasta, practicas: datos.sort((a, b) => b.horas - a.horas || b.sesiones - a.sesiones).slice(0, limite) };
}

const CLAVES_AUSENTISMO = {
  docente: (s) => s.docente,
  programa: (s) => s.programa || 'Sin programa',
  practica: (s) => s.practica
};

/** Ausentismo: porcentaje de sesiones aprobadas marcadas como "no asistió" sobre las que tienen asistencia. */
export function ausentismo(query, ahoraStr) {
  const { desde, hasta } = rango(query, ahoraStr.slice(0, 10));
  const agruparPor = query.agruparPor || 'docente';
  const clave = CLAVES_AUSENTISMO[agruparPor];
  const registradas = confirmadas(sesiones(desde, hasta)).filter((s) => s.asistencia);

  const datos = [...agrupar(registradas, clave)].map(([nombre, lista]) => {
    const noAsistio = lista.filter((s) => s.asistencia === 'no_asistio').length;
    return {
      nombre,
      sesionesRegistradas: lista.length,
      noAsistio,
      horasPerdidas: sumarHoras(lista.filter((s) => s.asistencia === 'no_asistio')),
      tasa: redondear(noAsistio / lista.length, 4)
    };
  });

  const noAsistioTotal = registradas.filter((s) => s.asistencia === 'no_asistio').length;
  return {
    desde,
    hasta,
    agruparPor,
    tasaGeneral: registradas.length ? redondear(noAsistioTotal / registradas.length, 4) : null,
    grupos: datos.sort((a, b) => b.tasa - a.tasa || b.noAsistio - a.noAsistio || a.nombre.localeCompare(b.nombre))
  };
}

/**
 * Agenda del día para el técnico: sesiones pendientes y aprobadas con espacios, equipos, instrumental
 * e insumos calculados para el número de estudiantes, y el estado de montaje de cada una.
 */
export function agendaDelDia(fecha) {
  const lista = listar(
    `SELECT ${SELECT_SESION} ${FROM_SESION}
     WHERE COALESCE(s.fecha, r.fecha) = ?
       AND COALESCE(s.estado, r.estado) IN ('pendiente', 'confirmada')
     ORDER BY r.horaInicio, r.id`,
    [fecha]
  );

  const practicas = listar(
    `SELECT practicaId, nombre, categoria, cantidad, estudiantesPorUnidad FROM practica_insumos
     WHERE practicaId IN (SELECT practicaId FROM reservas WHERE id IN (${lista.map(() => '?').join(', ') || "''"}))`,
    lista.map((s) => s.reservaId)
  );
  const insumosPorPractica = agrupar(practicas, (i) => i.practicaId);

  const sesionesDia = lista.map((s) => ({
    reservaId: s.reservaId,
    fecha: s.fecha,
    horaInicio: s.horaInicio,
    horaFin: s.horaFin,
    estado: s.estado,
    estadoMontaje: s.estadoMontaje,
    asistencia: s.asistencia,
    practica: s.practica,
    docente: s.docente,
    estudiantes: s.estudiantes,
    espacios: listar(
      `SELECT e.id, e.nombre FROM reserva_espacios re JOIN espacios e ON e.id = re.espacioId
       WHERE re.reservaId = ? ORDER BY e.orden`,
      [s.reservaId]
    ),
    equipos: listar(
      `SELECT re.equipoId, e.nombre, re.cantidad FROM reserva_equipos re JOIN equipos e ON e.id = re.equipoId
       WHERE re.reservaId = ? ORDER BY e.nombre`,
      [s.reservaId]
    ),
    paquetes: listar(
      `SELECT pq.id, pq.nombre FROM reserva_paquetes rp JOIN paquetes pq ON pq.id = rp.paqueteId
       WHERE rp.reservaId = ? ORDER BY pq.nombre`,
      [s.reservaId]
    ),
    insumos: (insumosPorPractica.get(s.practicaId) ?? []).map((i) => ({
      nombre: i.nombre,
      categoria: i.categoria,
      cantidad: unidadesNecesarias(i, s.estudiantes || 1)
    }))
  }));

  const porMontaje = {};
  for (const s of sesionesDia.filter((x) => x.estado === 'confirmada')) {
    porMontaje[s.estadoMontaje] = (porMontaje[s.estadoMontaje] ?? 0) + 1;
  }
  return { fecha, total: sesionesDia.length, porMontaje, sesiones: sesionesDia };
}
