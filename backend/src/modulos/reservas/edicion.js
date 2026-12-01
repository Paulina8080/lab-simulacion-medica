// src/modulos/reservas/edicion.js
// Edición en el lugar de una reserva (PATCH). Revalida con las mismas reglas que la creación.

import { obtener, listar, ejecutar, transaccion } from '../../db/index.js';
import { ApiError } from '../../utils/errores.js';
import { nuevoId } from '../../utils/ids.js';
import {
  validarSolicitud,
  lanzarSiHayErrores,
  enriquecerReserva,
  esDelUsuario,
  registrarHistorial
} from './servicio.js';
import { avisarReservaPorAutorizar } from './avisos.js';

const CAMPOS_FECHAS = ['fecha', 'tipo', 'frecuencia', 'diasSemana', 'fechaHasta', 'fechasElegidas'];

const mismoConjunto = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

/** Sesiones de la reserva con su estado efectivo (el propio o el general de la reserva). */
export function sesionesConEstado(reserva) {
  return listar(
    `SELECT fecha, estado AS estadoPropio, COALESCE(estado, ?) AS estadoEfectivo, asistencia, estadoMontaje
     FROM reserva_sesiones WHERE reservaId = ? ORDER BY fecha`,
    [reserva.estado, reserva.id]
  );
}

/**
 * Edita una reserva pendiente o aprobada.
 * Si estaba confirmada y cambia un campo crítico (fecha o sesiones, horario, espacio, módulos unidos,
 * práctica, o `excedeMaximo` pasando a verdadero) vuelve a 'pendiente', salvo que edite Coordinación
 * (quien edita puede aprobar; igual que el front).
 * @param {string} id
 * @param {object} cambios  Cuerpo validado por editarReservaEsquema
 * @param {object} usuario
 * @param {string} ahoraStr
 */
export function editarReserva(id, cambios, usuario, ahoraStr) {
  const r = obtener('SELECT * FROM reservas WHERE id = ?', [id]);
  if (!r) throw ApiError.noEncontrado('La reserva');
  if (usuario.rol === 'docente' && !esDelUsuario(r, usuario)) {
    throw ApiError.sinPermiso('Solo puedes editar tus propias reservas.');
  }
  if (!['pendiente', 'confirmada'].includes(r.estado)) {
    throw ApiError.conflicto(`Una reserva ${r.estado} no se puede editar.`);
  }
  const claves = Object.keys(cambios).filter((k) => cambios[k] !== undefined);
  if (claves.length === 0) {
    throw ApiError.validacion('Indica al menos un campo para modificar.');
  }

  const hoy = ahoraStr.slice(0, 10);
  const sesiones = sesionesConEstado(r);
  const fechasActuales = sesiones.map((s) => s.fecha);
  const unidosActuales = listar(
    'SELECT espacioId FROM reserva_espacios WHERE reservaId = ? AND espacioId != ?',
    [id, r.espacioId]
  ).map((x) => x.espacioId);

  // Los equipos que no pertenecen a la práctica actual son los adicionales ya pedidos
  const adicionalesActuales = listar(
    `SELECT re.equipoId, re.cantidad FROM reserva_equipos re
     WHERE re.reservaId = ?
       AND re.equipoId NOT IN (SELECT equipoId FROM practica_equipos WHERE practicaId = ?)`,
    [id, r.practicaId ?? '']
  ).map((x) => ({ equipoId: x.equipoId, cantidad: x.cantidad }));

  const cambiaFechas = CAMPOS_FECHAS.some((k) => cambios[k] !== undefined);
  const activas = sesiones
    .filter((s) => ['pendiente', 'confirmada'].includes(s.estadoEfectivo) && s.fecha >= hoy)
    .map((s) => s.fecha);

  const pick = (k, actual) => (cambios[k] !== undefined ? cambios[k] : actual);
  const datos = {
    practicaId: pick('practicaId', r.practicaId),
    espacioId: pick('espacioId', r.espacioId),
    espaciosUnidos: pick('espaciosUnidos', unidosActuales),
    fecha: cambiaFechas ? pick('fecha', r.fecha) : (activas[0] ?? r.fecha),
    horaInicio: pick('horaInicio', r.horaInicio),
    horaFin: pick('horaFin', r.horaFin),
    estudiantes: pick('estudiantes', r.estudiantes),
    estaciones: pick('estaciones', r.estaciones),
    programa: pick('programa', r.programa),
    tipo: pick('tipo', r.tipo),
    frecuencia: cambios.frecuencia,
    diasSemana: cambios.diasSemana,
    fechaHasta: cambios.fechaHasta,
    fechasElegidas: cambios.fechasElegidas,
    apoyoTecnico: pick('apoyoTecnico', Boolean(r.apoyoTecnico)),
    pacientesSimulados: pick('pacientesSimulados', r.pacientesSimulados),
    guionCaso: pick('guionCaso', r.guionCaso),
    especificacionesSimulador: pick('especificacionesSimulador', r.especificacionesSimulador),
    observaciones: pick('observaciones', r.observaciones),
    justificacionExceso: pick('justificacionExceso', r.justificacionExceso),
    equiposAdicionales: pick('equiposAdicionales', adicionalesActuales),
    aNombreDe: pick('aNombreDe', r.aNombreDe),
    afiliacion: pick('afiliacion', r.afiliacion),
    correo: pick('correo', r.correo),
    semestre: pick('semestre', r.semestre),
    practicaTexto: pick('practicaTexto', r.practicaTexto)
  };

  const v = validarSolicitud(datos, {
    hoy,
    excluirReservaId: id,
    // Sin cambios de fechas se conservan las sesiones: solo se revalidan las que siguen vigentes
    fechasForzadas: cambiaFechas ? undefined : activas,
    omitirFechaPasada: cambios.fecha === undefined
  });
  lanzarSiHayErrores(v.errores);

  /* Campos críticos */
  const cambiosCriticos = [];
  if (cambiaFechas && !mismoConjunto(v.fechas, fechasActuales.filter((f) => f >= hoy))) cambiosCriticos.push('fechas');
  if (datos.horaInicio !== r.horaInicio) cambiosCriticos.push('horaInicio');
  if (datos.horaFin !== r.horaFin) cambiosCriticos.push('horaFin');
  if (datos.espacioId !== r.espacioId) cambiosCriticos.push('espacioId');
  if (!mismoConjunto(v.unidosIds, unidosActuales)) cambiosCriticos.push('espaciosUnidos');
  if (datos.practicaId !== r.practicaId) cambiosCriticos.push('practicaId');
  if (v.excedeMaximo && !r.excedeMaximo) cambiosCriticos.push('excedeMaximo');
  const vuelveAPendiente =
    r.estado === 'confirmada' && cambiosCriticos.length > 0 && usuario.rol !== 'coordinacion';

  transaccion(() => {
    /* Sesiones */
    if (cambiaFechas) {
      for (const f of fechasActuales.filter((x) => x >= hoy && !v.fechas.includes(x))) {
        ejecutar('DELETE FROM reserva_sesiones WHERE reservaId = ? AND fecha = ?', [id, f]);
      }
      for (const f of v.fechas.filter((x) => !fechasActuales.includes(x))) {
        ejecutar('INSERT INTO reserva_sesiones (reservaId, fecha) VALUES (?, ?)', [id, f]);
      }
    }
    const fechasFinales = listar('SELECT fecha FROM reserva_sesiones WHERE reservaId = ? ORDER BY fecha', [id]).map((x) => x.fecha);

    let serieId = r.serieId;
    if (datos.tipo === 'semestre' && fechasFinales.length > 1 && !serieId) {
      serieId = nuevoId('ser');
      ejecutar('INSERT INTO series_reservas (id, frecuencia, descripcion, creadaPorId) VALUES (?, ?, ?, ?)', [
        serieId, datos.frecuencia || 'semanal', `${fechasFinales.length} sesiones`, usuario.id
      ]);
    }

    /* Espacios y equipos se recalculan completos */
    ejecutar('DELETE FROM reserva_espacios WHERE reservaId = ?', [id]);
    for (const espacioId of [datos.espacioId, ...v.unidosIds]) {
      ejecutar('INSERT INTO reserva_espacios (reservaId, espacioId) VALUES (?, ?)', [id, espacioId]);
    }
    ejecutar('DELETE FROM reserva_equipos WHERE reservaId = ?', [id]);
    for (const e of v.equipos) {
      const cantidad = Math.min(e.necesarias, e.libres);
      if (cantidad > 0) {
        ejecutar('INSERT INTO reserva_equipos (reservaId, equipoId, cantidad) VALUES (?, ?, ?)', [id, e.equipoId, cantidad]);
      }
    }
    ejecutar('DELETE FROM reserva_paquetes WHERE reservaId = ?', [id]);
    for (const paqueteId of v.paquetes) {
      ejecutar('INSERT INTO reserva_paquetes (reservaId, paqueteId) VALUES (?, ?)', [id, paqueteId]);
    }

    ejecutar(
      `UPDATE reservas SET
         espacioId = ?, practicaId = ?, fecha = ?, horaInicio = ?, horaFin = ?, estudiantes = ?, programa = ?,
         tipo = ?, serieId = ?, apoyoTecnico = ?, pacientesSimulados = ?, guionCaso = ?,
         especificacionesSimulador = ?, observaciones = ?, estaciones = ?, excedeMaximo = ?,
         justificacionExceso = ?, faltantesEquipos = ?, aNombreDe = ?, afiliacion = ?, correo = ?, semestre = ?,
         practicaTexto = ?, modificadaPorId = ?, modificadaEn = ?, actualizadoEn = ?
       WHERE id = ?`,
      [
        datos.espacioId, datos.practicaId, fechasFinales[0], datos.horaInicio, datos.horaFin, datos.estudiantes,
        datos.programa ?? null, datos.tipo, serieId, datos.apoyoTecnico ? 1 : 0, datos.pacientesSimulados,
        datos.guionCaso ?? null, datos.especificacionesSimulador ?? null, datos.observaciones ?? null,
        datos.estaciones, v.excedeMaximo ? 1 : 0, v.justificacion,
        v.faltantesEquipos.length ? JSON.stringify(v.faltantesEquipos) : null,
        datos.aNombreDe ?? null, datos.afiliacion ?? null, datos.correo ?? null, datos.semestre ?? null,
        datos.practicaTexto || null, usuario.id, ahoraStr, ahoraStr, id
      ]
    );

    if (vuelveAPendiente) {
      // Las sesiones ya pasadas conservan su estado; las que faltan vuelven a depender de la reserva
      ejecutar(
        `UPDATE reserva_sesiones SET estado = 'confirmada'
         WHERE reservaId = ? AND estado IS NULL AND fecha < ?`,
        [id, hoy]
      );
      ejecutar("UPDATE reserva_sesiones SET estado = NULL WHERE reservaId = ? AND estado = 'confirmada' AND fecha >= ?", [id, hoy]);
      ejecutar(
        "UPDATE reservas SET estado = 'pendiente', decididaPorId = NULL, decididaEn = NULL WHERE id = ?",
        [id]
      );
    }

    registrarHistorial(id, usuario.id, 'Solicitud modificada', ahoraStr, {
      detalle: claves.join(', ')
    });
    if (vuelveAPendiente) {
      registrarHistorial(id, usuario.id, 'Devuelta a pendiente por modificación', ahoraStr, {
        detalle: cambiosCriticos.join(', ')
      });
    }
  });

  if (vuelveAPendiente) {
    const actual = obtener('SELECT * FROM reservas WHERE id = ?', [id]);
    const docente = obtener('SELECT nombre FROM usuarios WHERE id = ?', [actual.docenteId]);
    avisarReservaPorAutorizar(actual, docente?.nombre ?? usuario.nombre, ahoraStr, {
      requiereRevision: v.requiereRevision,
      claveExtra: `:${ahoraStr}`
    });
  }

  return {
    reserva: enriquecerReserva(obtener('SELECT * FROM reservas WHERE id = ?', [id]), { detalle: true }),
    advertencias: v.advertencias,
    volvioAPendiente: vuelveAPendiente
  };
}
