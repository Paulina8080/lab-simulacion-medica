// src/modulos/espacios/servicio.js
// Espacios del laboratorio: catálogo, ocupación por día y búsqueda de espacios libres.

import { obtener, listar, ejecutar } from '../../db/index.js';
import { ApiError } from '../../utils/errores.js';
import { nuevoId } from '../../utils/ids.js';
import { aMinutos, aHora, espaciosQueBloquean, reservasQueSeCruzan } from '../../compartido/disponibilidad.js';
import { MONTAJE_FIJO_MIN } from '../reservas/servicio.js';

/** Horario de atención del laboratorio (tabla configuracion, con los mismos valores por defecto que reservas). */
export function horarioAtencion() {
  const valor = (clave, porDefecto) =>
    obtener('SELECT valor FROM configuracion WHERE clave = ?', [clave])?.valor || porDefecto;
  return { apertura: valor('horaApertura', '06:00'), cierre: valor('horaCierre', '19:00') };
}

/**
 * Clase de cada espacio según su aula:
 *  - 'modulo': parte de un aula dividida (207, 210);
 *  - 'aula_completa': el aula dividida usada como un solo escenario (bloquea sus módulos);
 *  - 'sala': espacio independiente (aunque comparta número de aula, como 307 y 310).
 */
function conClase(espacios) {
  const modulosPorAula = new Map();
  for (const e of espacios) {
    if (e.esModulo && e.aula) {
      if (!modulosPorAula.has(e.aula)) modulosPorAula.set(e.aula, []);
      modulosPorAula.get(e.aula).push(e.id);
    }
  }
  const completaPorAula = new Map();
  for (const e of espacios) {
    if (!e.esModulo && e.aula && modulosPorAula.has(e.aula)) completaPorAula.set(e.aula, e.id);
  }

  return espacios.map((e) => {
    const base = {
      ...e,
      esModulo: Boolean(e.esModulo),
      ruidoso: Boolean(e.ruidoso)
    };
    if (e.esModulo) {
      return { ...base, clase: 'modulo', aulaCompletaId: completaPorAula.get(e.aula) ?? null };
    }
    if (e.aula && modulosPorAula.has(e.aula)) {
      return { ...base, clase: 'aula_completa', modulosIds: modulosPorAula.get(e.aula) };
    }
    return { ...base, clase: 'sala' };
  });
}

function todos() {
  return conClase(listar('SELECT * FROM espacios ORDER BY orden, aula, id'));
}

function cargar(id) {
  const e = todos().find((x) => x.id === id);
  if (!e) throw ApiError.noEncontrado('El espacio');
  return e;
}

const normalizar = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export function listarEspacios(query = {}) {
  const buscar = normalizar(query.buscar);
  return todos().filter(
    (e) =>
      (!query.zona || e.zona === query.zona) &&
      (!query.aula || e.aula === query.aula) &&
      (!query.estado || e.estado === query.estado) &&
      (!query.tipo || e.tipo === query.tipo) &&
      (!query.capacidadMin || e.capacidad >= query.capacidadMin) &&
      (!buscar || normalizar(`${e.nombre} ${e.aula ?? ''} ${e.zona} ${e.descripcion ?? ''}`).includes(buscar))
  );
}

/** Espacios agrupados por zona (piso o sede) y aula, para pintar el plano del laboratorio. */
export function arbolEspacios() {
  const zonas = new Map();
  for (const e of todos()) {
    if (!zonas.has(e.zona)) zonas.set(e.zona, new Map());
    const aulas = zonas.get(e.zona);
    const clave = e.aula ?? e.id;
    if (!aulas.has(clave)) aulas.set(clave, { aula: e.aula, espacios: [] });
    aulas.get(clave).espacios.push(e);
  }
  return [...zonas].map(([zona, aulas]) => ({ zona, aulas: [...aulas.values()] }));
}

export function obtenerEspacio(id) {
  const e = cargar(id);
  const practicas = listar(
    `SELECT p.id, p.nombre, p.area, p.programa, pe.principal
     FROM practica_espacios pe JOIN practicas p ON p.id = pe.practicaId
     WHERE pe.espacioId = ? AND p.activa = 1
     ORDER BY pe.principal DESC, p.nombre`,
    [id]
  ).map((p) => ({ ...p, principal: Boolean(p.principal) }));
  const equipos = listar(
    `SELECT id, nombre, numeroInventario, cantidadTotal, cantidadFueraDeServicio
     FROM equipos WHERE ubicacionEspacioId = ? AND activo = 1 ORDER BY nombre`,
    [id]
  );
  return { ...e, practicas, equipos };
}

/* ------------------------------------------------------------------ */
/* Ocupación y disponibilidad                                          */
/* ------------------------------------------------------------------ */

/** Sesiones activas (pendientes o aprobadas, sin "no asistió") en los espacios indicados en una fecha. */
function sesionesActivas(espacioIds, fecha) {
  if (!espacioIds.length) return [];
  const marcas = espacioIds.map(() => '?').join(', ');
  return listar(
    `SELECT r.id AS reservaId, re.espacioId, e.nombre AS espacioNombre, r.horaInicio, r.horaFin,
            COALESCE(s.estado, r.estado) AS estado, COALESCE(s.estadoMontaje, r.estadoMontaje) AS estadoMontaje,
            r.estudiantes, COALESCE(p.nombre, r.practicaTexto) AS practica,
            COALESCE(r.aNombreDe, u.nombre) AS docente
     FROM reserva_espacios re
     JOIN reservas r ON r.id = re.reservaId
     JOIN espacios e ON e.id = re.espacioId
     LEFT JOIN reserva_sesiones s ON s.reservaId = r.id AND s.fecha = ?
     LEFT JOIN practicas p ON p.id = r.practicaId
     LEFT JOIN usuarios u ON u.id = r.docenteId
     WHERE re.espacioId IN (${marcas})
       AND (s.fecha IS NOT NULL OR r.fecha = ?)
       AND COALESCE(s.estado, r.estado) IN ('pendiente', 'confirmada')
       AND (COALESCE(s.asistencia, r.asistencia) IS NULL OR COALESCE(s.asistencia, r.asistencia) != 'no_asistio')
     ORDER BY r.horaInicio, r.id`,
    [fecha, ...espacioIds, fecha]
  );
}

/**
 * Franjas libres de un día: el horario de atención menos cada ocupación ampliada con el tiempo de
 * montaje a ambos lados (una práctica nueva debe empezar MONTAJE min después de la anterior y
 * terminar MONTAJE min antes de la siguiente).
 */
export function franjasLibres(ocupaciones, { apertura, cierre }, montaje = MONTAJE_FIJO_MIN) {
  const ini = aMinutos(apertura);
  const fin = aMinutos(cierre);
  const bloques = ocupaciones
    .map((o) => [Math.max(ini, aMinutos(o.horaInicio) - montaje), Math.min(fin, aMinutos(o.horaFin) + montaje)])
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);

  const libres = [];
  let cursor = ini;
  for (const [a, b] of bloques) {
    if (a > cursor) libres.push([cursor, a]);
    cursor = Math.max(cursor, b);
  }
  if (cursor < fin) libres.push([cursor, fin]);
  return libres.map(([a, b]) => ({ desde: aHora(a), hasta: aHora(b), minutos: b - a }));
}

/** Ocupación de un espacio en una fecha, contando el aula completa y sus módulos (se bloquean entre sí). */
export function ocupacionDelDia(id, fecha) {
  const espacio = cargar(id);
  const horario = horarioAtencion();
  const relacionados = [...espaciosQueBloquean([id])];

  // Una reserva con varios módulos aparece una vez por módulo: se deja una fila por reserva
  const porReserva = new Map();
  for (const o of sesionesActivas(relacionados, fecha)) {
    const previa = porReserva.get(o.reservaId);
    if (!previa || o.espacioId === id) porReserva.set(o.reservaId, { ...o, directa: o.espacioId === id });
  }
  const ocupaciones = [...porReserva.values()];

  return {
    espacio: { id: espacio.id, nombre: espacio.nombre, clase: espacio.clase, estado: espacio.estado },
    fecha,
    horario,
    tiempoMontajeMin: MONTAJE_FIJO_MIN,
    enMantenimiento: espacio.estado === 'mantenimiento',
    ocupaciones,
    libres: espacio.estado === 'mantenimiento' ? [] : franjasLibres(ocupaciones, horario)
  };
}

/**
 * Espacios para una franja: libres primero, luego los permitidos para la práctica y los que tienen aforo.
 * Nunca bloquea: devuelve la razón de cada espacio ocupado para que el front la muestre.
 */
export function espaciosDisponibles({ fecha, horaInicio, horaFin, estudiantes, practicaId, tipo }) {
  let permitidos = null;
  if (practicaId) {
    const practica = obtener('SELECT id FROM practicas WHERE id = ?', [practicaId]);
    if (!practica) throw ApiError.noEncontrado('La práctica');
    const filas = listar('SELECT espacioId, principal FROM practica_espacios WHERE practicaId = ?', [practicaId]);
    if (filas.length) permitidos = new Map(filas.map((f) => [f.espacioId, Boolean(f.principal)]));
  }

  const espacios = todos().filter((e) => !tipo || e.tipo === tipo);
  const aulaPermitida = (e) =>
    permitidos && espacios.some((p) => permitidos.has(p.id) && p.aula && p.aula === e.aula && !e.esModulo !== !p.esModulo);

  const resultado = espacios.map((e) => {
    const conflictos =
      e.estado === 'mantenimiento'
        ? []
        : reservasQueSeCruzan({ espacioIds: [e.id], fecha, horaInicio, horaFin, tiempoMontajeMin: MONTAJE_FIJO_MIN });
    const libre = e.estado !== 'mantenimiento' && conflictos.length === 0;
    return {
      espacio: e,
      libre,
      motivo: e.estado === 'mantenimiento' ? 'mantenimiento' : conflictos.length ? conflictos[0].tipo : null,
      conflictos,
      aforoSuficiente: estudiantes ? e.capacidad >= estudiantes : null,
      // null = la práctica no tiene espacios definidos; un módulo vale si la práctica admite el aula
      permitidoParaPractica: permitidos ? permitidos.has(e.id) || Boolean(aulaPermitida(e)) : null,
      principalDePractica: permitidos ? permitidos.get(e.id) === true : false
    };
  });

  const peso = (r) =>
    (r.libre ? 0 : 100) +
    (r.permitidoParaPractica === false ? 10 : 0) +
    (r.principalDePractica ? -1 : 0) +
    (r.aforoSuficiente === false ? 5 : 0);
  return resultado.sort((a, b) => peso(a) - peso(b) || a.espacio.orden - b.espacio.orden);
}

/* ------------------------------------------------------------------ */
/* Administración                                                      */
/* ------------------------------------------------------------------ */

export function crearEspacio(datos) {
  if (datos.esModulo && !datos.aula) {
    throw ApiError.validacion('Un módulo debe indicar el aula a la que pertenece.', [
      { campo: 'aula', mensaje: 'El aula es obligatoria para un módulo.' }
    ]);
  }
  const id = nuevoId('esp');
  const orden = datos.orden ?? (obtener('SELECT COALESCE(MAX(orden), 0) + 10 AS siguiente FROM espacios').siguiente);
  ejecutar(
    `INSERT INTO espacios (id, nombre, aula, zona, capacidad, esModulo, ruidoso, tipo, descripcion, observaciones, orden)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, datos.nombre, datos.aula ?? null, datos.zona, datos.capacidad, datos.esModulo ? 1 : 0,
      datos.ruidoso ? 1 : 0, datos.tipo, datos.descripcion ?? null, datos.observaciones ?? null, orden
    ]
  );
  return obtenerEspacio(id);
}

/** Sesiones futuras activas que quedan afectadas al poner un espacio en mantenimiento. */
function sesionesFuturas(id, hoy) {
  const relacionados = [...espaciosQueBloquean([id])];
  const marcas = relacionados.map(() => '?').join(', ');
  return listar(
    `SELECT DISTINCT r.id AS reservaId, COALESCE(s.fecha, r.fecha) AS fecha, r.horaInicio, r.horaFin
     FROM reserva_espacios re
     JOIN reservas r ON r.id = re.reservaId
     LEFT JOIN reserva_sesiones s ON s.reservaId = r.id
     WHERE re.espacioId IN (${marcas})
       AND COALESCE(s.fecha, r.fecha) >= ?
       AND COALESCE(s.estado, r.estado) IN ('pendiente', 'confirmada')
     ORDER BY fecha, r.horaInicio`,
    [...relacionados, hoy]
  );
}

export function editarEspacio(id, cambios, hoy) {
  const actual = cargar(id);
  const campos = ['nombre', 'zona', 'capacidad', 'estado', 'ruidoso', 'tipo', 'descripcion', 'observaciones', 'orden'];
  const sets = [];
  const params = [];
  for (const c of campos) {
    if (cambios[c] === undefined) continue;
    sets.push(`${c} = ?`);
    params.push(typeof cambios[c] === 'boolean' ? (cambios[c] ? 1 : 0) : cambios[c]);
  }
  if (sets.length) ejecutar(`UPDATE espacios SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);

  const espacio = obtenerEspacio(id);
  const pasaAMantenimiento = cambios.estado === 'mantenimiento' && actual.estado !== 'mantenimiento';
  // No cancela nada: avisa qué sesiones debe reubicar el laboratorio
  return { ...espacio, reservasAfectadas: pasaAMantenimiento ? sesionesFuturas(id, hoy) : [] };
}
