// src/modulos/equipos/servicio.js
// Lógica de negocio y consultas de equipos e inventario.

import { obtener, listar, ejecutar } from '../../db/index.js';
import { ApiError } from '../../utils/errores.js';
import { nuevoId } from '../../utils/ids.js';
import {
  aMinutos,
  cantidadDisponibleEquipo,
  cantidadFueraDeSedeEquipo
} from '../../compartido/disponibilidad.js';

/**
 * Normaliza texto para búsqueda insensible a tildes y mayúsculas.
 */
export function normalizarTexto(txt) {
  return String(txt || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function redondear2(num) {
  return Math.round(num * 100) / 100;
}

/**
 * Contrato exportado para el módulo de reservas (persona B).
 */
export function equipoDisponible(equipoId, fecha, horaInicio, horaFin, opciones = {}) {
  return cantidadDisponibleEquipo(equipoId, fecha, horaInicio, horaFin, opciones);
}

export { paqueteDisponible } from './paquetes.js';

/**
 * Calcula métricas de uso (en horas de reserva) de un equipo entre desde y hasta.
 */
export function obtenerUsoEquipo(equipoId, desde, hasta) {
  const equipo = obtener('SELECT id FROM equipos WHERE id = ?', [equipoId]);
  if (!equipo) {
    throw ApiError.noEncontrado('El equipo');
  }

  // Una fila por sesión: las reservas recurrentes cuentan cada fecha con su propio estado y asistencia
  let sql = `
    SELECT r.horaInicio, r.horaFin, COALESCE(s.asistencia, r.asistencia) AS asistencia, r.estudiantes
    FROM reserva_equipos re
    JOIN reservas r ON r.id = re.reservaId
    LEFT JOIN reserva_sesiones s ON s.reservaId = r.id
    WHERE re.equipoId = ?
      AND COALESCE(s.estado, r.estado) = 'confirmada'
  `;
  const params = [equipoId];

  if (desde) {
    sql += ' AND COALESCE(s.fecha, r.fecha) >= ?';
    params.push(desde);
  }
  if (hasta) {
    sql += ' AND COALESCE(s.fecha, r.fecha) <= ?';
    params.push(hasta);
  }

  const filas = listar(sql, params);
  let horasReservadas = 0;
  let horasEfectivas = 0;
  let veces = 0;
  let estudiantes = 0;

  for (const f of filas) {
    const duracionHoras = (aMinutos(f.horaFin) - aMinutos(f.horaInicio)) / 60;
    horasReservadas += duracionHoras;
    if (f.asistencia !== 'no_asistio') {
      horasEfectivas += duracionHoras;
    }
    veces += 1;
    estudiantes += f.estudiantes || 0;
  }

  return {
    horasReservadas: redondear2(horasReservadas),
    horasEfectivas: redondear2(horasEfectivas),
    veces,
    estudiantes
  };
}

/**
 * Ranking de equipos más usados por horas reservadas.
 */
export function obtenerMasUsados({ desde, hasta, limite = 10 }, ahoraStr) {
  const mesActual = ahoraStr.slice(0, 7);
  const fechaDesde = desde || `${mesActual}-01`;
  const fechaHasta = hasta || `${mesActual}-31`;
  const lim = Math.min(100, Math.max(1, parseInt(limite, 10) || 10));

  const filas = listar(
    `SELECT e.id AS equipoId, e.nombre, r.horaInicio, r.horaFin,
            COALESCE(s.asistencia, r.asistencia) AS asistencia, r.estudiantes
     FROM reserva_equipos re
     JOIN reservas r ON r.id = re.reservaId
     JOIN equipos e ON e.id = re.equipoId
     LEFT JOIN reserva_sesiones s ON s.reservaId = r.id
     WHERE COALESCE(s.estado, r.estado) = 'confirmada'
       AND COALESCE(s.fecha, r.fecha) >= ?
       AND COALESCE(s.fecha, r.fecha) <= ?`,
    [fechaDesde, fechaHasta]
  );

  const acumulado = new Map();
  for (const f of filas) {
    let entry = acumulado.get(f.equipoId);
    if (!entry) {
      entry = {
        equipoId: f.equipoId,
        nombre: f.nombre,
        horasReservadas: 0,
        horasEfectivas: 0,
        veces: 0,
        estudiantes: 0
      };
      acumulado.set(f.equipoId, entry);
    }
    const duracionHoras = (aMinutos(f.horaFin) - aMinutos(f.horaInicio)) / 60;
    entry.horasReservadas += duracionHoras;
    if (f.asistencia !== 'no_asistio') {
      entry.horasEfectivas += duracionHoras;
    }
    entry.veces += 1;
    entry.estudiantes += f.estudiantes || 0;
  }

  return Array.from(acumulado.values())
    .map(item => ({
      ...item,
      horasReservadas: redondear2(item.horasReservadas),
      horasEfectivas: redondear2(item.horasEfectivas)
    }))
    .sort((a, b) => b.horasReservadas - a.horasReservadas || b.veces - a.veces)
    .slice(0, lim);
}

/**
 * Lista paginada de equipos con filtros y disponibilidad opcional por franja.
 */
export function listarEquipos(filtros, pag, ahoraStr) {
  const { q, tipoUso, control, ubicacionEspacioId, activo = '1', fecha, horaInicio, horaFin } = filtros;
  const fechaHoy = ahoraStr.slice(0, 10);

  let sql = 'SELECT * FROM equipos WHERE 1=1';
  const params = [];

  if (activo !== 'todos') {
    const activoInt = activo === '0' || activo === 'false' ? 0 : 1;
    sql += ' AND activo = ?';
    params.push(activoInt);
  }
  if (tipoUso) {
    sql += ' AND tipoUso = ?';
    params.push(tipoUso);
  }
  if (control) {
    sql += ' AND control = ?';
    params.push(control);
  }
  if (ubicacionEspacioId) {
    sql += ' AND ubicacionEspacioId = ?';
    params.push(ubicacionEspacioId);
  }

  sql += ' ORDER BY nombre ASC, id ASC';
  let filas = listar(sql, params);

  if (q) {
    const qNorm = normalizarTexto(q);
    // Los tipos con varias unidades guardan sus números en equipo_placas
    const conPlaca = new Set(
      listar('SELECT equipoId, numeroInventario FROM equipo_placas')
        .filter(p => normalizarTexto(p.numeroInventario).includes(qNorm))
        .map(p => p.equipoId)
    );
    filas = filas.filter(e =>
      normalizarTexto(e.nombre).includes(qNorm) ||
      normalizarTexto(e.descripcion).includes(qNorm) ||
      normalizarTexto(e.numeroInventario).includes(qNorm) ||
      conPlaca.has(e.id)
    );
  }

  const total = filas.length;
  const paginaFilas = filas.slice(pag.desplazamiento, pag.desplazamiento + pag.limite);
  const calcularFranja = Boolean(fecha && horaInicio && horaFin);

  const datos = paginaFilas.map(e => {
    const item = {
      ...e,
      cantidadFueraDeSede: cantidadFueraDeSedeEquipo(e.id, fechaHoy)
    };
    if (calcularFranja) {
      item.cantidadDisponible = cantidadDisponibleEquipo(e.id, fecha, horaInicio, horaFin);
    }
    return item;
  });

  return { datos, total };
}

/**
 * Obtiene un equipo por ID con cantidadFueraDeSede y resumen de uso del mes.
 */
export function obtenerEquipoPorId(id, ahoraStr) {
  const equipo = obtener('SELECT * FROM equipos WHERE id = ?', [id]);
  if (!equipo) {
    throw ApiError.noEncontrado('El equipo');
  }

  const fechaHoy = ahoraStr.slice(0, 10);
  const mesActual = ahoraStr.slice(0, 7);
  const resumenUsoMes = obtenerUsoEquipo(id, `${mesActual}-01`, `${mesActual}-31`);

  return {
    ...equipo,
    cantidadFueraDeSede: cantidadFueraDeSedeEquipo(id, fechaHoy),
    resumenUsoMes,
    placas: placasDeEquipo(id)
  };
}

/** Números de inventario (placas) de un tipo de equipo. */
export function placasDeEquipo(equipoId) {
  return listar(
    'SELECT numeroInventario, descripcion, kit FROM equipo_placas WHERE equipoId = ? ORDER BY id',
    [equipoId]
  );
}

function validarUbicacionEspacio(ubicacionEspacioId) {
  if (!ubicacionEspacioId) return;
  const espacio = obtener('SELECT id FROM espacios WHERE id = ?', [ubicacionEspacioId]);
  if (!espacio) {
    throw ApiError.validacion('El espacio de ubicación indicado no existe.');
  }
}

/**
 * Crea un equipo nuevo.
 */
export function crearEquipo(datos) {
  const control = datos.control || 'cantidad';
  const cantidadTotal = control === 'unidad' ? 1 : (datos.cantidadTotal ?? 1);
  const cantidadFueraDeServicio = datos.cantidadFueraDeServicio ?? 0;

  if (cantidadFueraDeServicio > cantidadTotal) {
    throw ApiError.validacion('cantidadFueraDeServicio no puede superar cantidadTotal.');
  }
  validarUbicacionEspacio(datos.ubicacionEspacioId);

  const id = nuevoId('eq');
  ejecutar(
    `INSERT INTO equipos
      (id, nombre, descripcion, numeroInventario, serial, tipoUso, control, cantidadTotal, cantidadFueraDeServicio, ubicacionEspacioId, fotoUrl, activo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [
      id,
      datos.nombre,
      datos.descripcion ?? null,
      datos.numeroInventario ?? null,
      datos.serial ?? null,
      datos.tipoUso ?? null,
      control,
      cantidadTotal,
      cantidadFueraDeServicio,
      datos.ubicacionEspacioId ?? null,
      datos.fotoUrl ?? null
    ]
  );

  return obtener('SELECT * FROM equipos WHERE id = ?', [id]);
}

/**
 * Edita un equipo existente (incluyendo dar de baja o reactivar).
 */
export function editarEquipo(id, datos, ahoraStr) {
  const actual = obtener('SELECT * FROM equipos WHERE id = ?', [id]);
  if (!actual) {
    throw ApiError.noEncontrado('El equipo');
  }

  const control = datos.control ?? actual.control;
  const cantidadTotal = control === 'unidad' ? 1 : (datos.cantidadTotal ?? actual.cantidadTotal);
  const cantidadFueraDeServicio = datos.cantidadFueraDeServicio ?? actual.cantidadFueraDeServicio;

  if (cantidadFueraDeServicio > cantidadTotal) {
    throw ApiError.validacion('cantidadFueraDeServicio no puede superar cantidadTotal.');
  }

  if (datos.ubicacionEspacioId !== undefined) {
    validarUbicacionEspacio(datos.ubicacionEspacioId);
  }

  let activoNuevo = actual.activo;
  if (datos.activo !== undefined) {
    activoNuevo = datos.activo === true || datos.activo === 1 ? 1 : 0;
  }

  // No se puede dar de baja si está en reservas pendientes o confirmadas futuras
  if (actual.activo === 1 && activoNuevo === 0) {
    const fechaHoy = ahoraStr.slice(0, 10);
    const reservasFuturas = listar(
      `SELECT r.id, r.fecha, r.horaInicio, r.horaFin, r.estado
       FROM reserva_equipos re
       JOIN reservas r ON r.id = re.reservaId
       WHERE re.equipoId = ?
         AND r.estado IN ('pendiente', 'confirmada')
         AND r.fecha >= ?`,
      [id, fechaHoy]
    );
    if (reservasFuturas.length > 0) {
      throw new ApiError(
        409,
        'CONFLICTO',
        'No se puede dar de baja el equipo porque tiene reservas pendientes o confirmadas futuras.',
        reservasFuturas
      );
    }
  }

  const nombre = datos.nombre ?? actual.nombre;
  const descripcion = datos.descripcion !== undefined ? datos.descripcion : actual.descripcion;
  const numeroInventario = datos.numeroInventario !== undefined ? datos.numeroInventario : actual.numeroInventario;
  const serial = datos.serial !== undefined ? datos.serial : actual.serial;
  const tipoUso = datos.tipoUso !== undefined ? datos.tipoUso : actual.tipoUso;
  const ubicacionEspacioId = datos.ubicacionEspacioId !== undefined ? datos.ubicacionEspacioId : actual.ubicacionEspacioId;
  const fotoUrl = datos.fotoUrl !== undefined ? datos.fotoUrl : actual.fotoUrl;

  ejecutar(
    `UPDATE equipos
     SET nombre = ?, descripcion = ?, numeroInventario = ?, serial = ?,
         tipoUso = ?, control = ?, cantidadTotal = ?, cantidadFueraDeServicio = ?,
         ubicacionEspacioId = ?, fotoUrl = ?, activo = ?
     WHERE id = ?`,
    [
      nombre,
      descripcion,
      numeroInventario,
      serial,
      tipoUso,
      control,
      cantidadTotal,
      cantidadFueraDeServicio,
      ubicacionEspacioId,
      fotoUrl,
      activoNuevo,
      id
    ]
  );

  return obtener('SELECT * FROM equipos WHERE id = ?', [id]);
}
