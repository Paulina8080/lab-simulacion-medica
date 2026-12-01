// src/modulos/salidas-bienes/servicio.js
// Ciclo completo de salidas de bienes (formato VA-SL-FO-010) y contratos para A y B.

import { obtener, listar, ejecutar, transaccion } from '../../db/index.js';
import { ApiError } from '../../utils/errores.js';
import { nuevoId } from '../../utils/ids.js';
import {
  notificarCoordinacion,
  notificarTecnicos,
  notificarDocente,
  cerrarRelacionadas
} from '../notificaciones/servicio.js';

/**
 * Contrato para el módulo de reservas (persona B):
 * Devuelve las salidas de esa reserva que bloquean su aprobación ('borrador', 'enviada', 'rechazada').
 */
export function salidasQueBloqueanReserva(reservaId) {
  return listar(
    `SELECT id, estado, motivoRespuesta, creadoEn
     FROM salidas_bienes
     WHERE reservaId = ?
       AND estado IN ('borrador', 'enviada', 'rechazada')`,
    [reservaId]
  );
}

function obtenerSalidaCruda(id) {
  const salida = obtener('SELECT * FROM salidas_bienes WHERE id = ?', [id]);
  if (!salida) {
    throw ApiError.noEncontrado('La salida de bienes');
  }
  return salida;
}

function enriquecerSalida(salida) {
  const items = listar(
    'SELECT * FROM salidas_bienes_items WHERE salidaId = ? ORDER BY id ASC',
    [salida.id]
  );
  const solicitante = obtener(
    'SELECT id, nombre, correo FROM usuarios WHERE id = ?',
    [salida.solicitanteId]
  );
  const autoriza = salida.autorizaUsuarioId
    ? obtener('SELECT id, nombre, correo FROM usuarios WHERE id = ?', [salida.autorizaUsuarioId])
    : null;
  const reserva = salida.reservaId
    ? obtener('SELECT id, fecha, espacioId FROM reservas WHERE id = ?', [salida.reservaId])
    : null;

  return {
    ...salida,
    items,
    solicitante: solicitante ?? null,
    autoriza,
    reserva
  };
}

function placasPorDefecto(equipoId, cantidad) {
  const placas = listar(
    'SELECT numeroInventario FROM equipo_placas WHERE equipoId = ? ORDER BY id LIMIT ?',
    [equipoId, cantidad]
  );
  return placas.length ? placas.map(p => p.numeroInventario).join(', ') : null;
}

function validarYPrepararItems(itemsEntrada) {
  const resultado = [];
  for (const it of itemsEntrada) {
    if (it.equipoId) {
      const eq = obtener('SELECT * FROM equipos WHERE id = ?', [it.equipoId]);
      if (!eq || !eq.activo) {
        throw ApiError.validacion(`El equipo ${it.equipoId} no existe o no está activo.`);
      }
      const maxDisponible = eq.cantidadTotal - eq.cantidadFueraDeServicio;
      if (it.cantidad > maxDisponible) {
        throw ApiError.validacion(
          `La cantidad solicitada para "${eq.nombre}" (${it.cantidad}) supera la capacidad en servicio (${maxDisponible}).`
        );
      }
      resultado.push({
        equipoId: eq.id,
        cantidad: it.cantidad,
        descripcion: it.descripcion || eq.nombre,
        // Tipos con varias unidades: por defecto las primeras placas; el técnico puede corregirlas
        numeroInventario: it.numeroInventario ?? eq.numeroInventario ?? placasPorDefecto(eq.id, it.cantidad) ?? 'N/A'
      });
    } else {
      if (!it.descripcion) {
        throw ApiError.validacion('Los ítems sin equipoId requieren descripción.');
      }
      resultado.push({
        equipoId: null,
        cantidad: it.cantidad,
        descripcion: it.descripcion,
        numeroInventario: it.numeroInventario ?? 'N/A'
      });
    }
  }
  return resultado;
}

/**
 * Lista paginada de salidas de bienes según rol y filtros.
 */
export function listarSalidas(filtros, pag, usuario, ahoraStr) {
  const { estado, origen, reservaId, solicitanteId, desde, hasta, vencidas } = filtros;
  const fechaHoy = ahoraStr.slice(0, 10);

  let sqlWhere = 'WHERE 1=1';
  const params = [];

  if (usuario.rol === 'docente') {
    sqlWhere += ' AND s.solicitanteId = ?';
    params.push(usuario.id);
  } else if (solicitanteId) {
    sqlWhere += ' AND s.solicitanteId = ?';
    params.push(solicitanteId);
  }

  if (estado) {
    const listaEstados = String(estado)
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    if (listaEstados.length > 0) {
      const ph = listaEstados.map(() => '?').join(', ');
      sqlWhere += ` AND s.estado IN (${ph})`;
      params.push(...listaEstados);
    }
  }

  if (origen) {
    sqlWhere += ' AND s.origen = ?';
    params.push(origen);
  }

  if (reservaId) {
    sqlWhere += ' AND s.reservaId = ?';
    params.push(reservaId);
  }

  if (desde) {
    sqlWhere += ' AND s.fechaSalida >= ?';
    params.push(desde);
  }

  if (hasta) {
    sqlWhere += ' AND s.fechaSalida <= ?';
    params.push(hasta);
  }

  if (vencidas === '1' || vencidas === 'true') {
    sqlWhere += `
      AND s.estado = 'fuera_de_sede'
      AND s.fechaRegreso IS NOT NULL
      AND substr(s.fechaRegreso, 1, 10) < ?
      AND EXISTS (
        SELECT 1 FROM salidas_bienes_items i
        WHERE i.salidaId = s.id AND i.cantidadDevuelta < i.cantidad
      )
    `;
    params.push(fechaHoy);
  }

  const totalRow = obtener(
    `SELECT COUNT(*) AS total FROM salidas_bienes s ${sqlWhere}`,
    params
  );
  const total = totalRow?.total ?? 0;

  const filas = listar(
    `SELECT s.*
     FROM salidas_bienes s
     ${sqlWhere}
     ORDER BY s.creadoEn DESC, s.id DESC
     LIMIT ? OFFSET ?`,
    [...params, pag.limite, pag.desplazamiento]
  );

  return { datos: filas, total };
}

/**
 * Obtiene una salida de bienes con ítems, solicitante, autoriza y reserva.
 * Un docente que pida una salida ajena recibe 404.
 */
export function obtenerSalidaPorId(id, usuario) {
  const salida = obtenerSalidaCruda(id);
  if (usuario.rol === 'docente' && salida.solicitanteId !== usuario.id) {
    throw ApiError.noEncontrado('La salida de bienes');
  }
  return enriquecerSalida(salida);
}

/**
 * Datos listos para generar el PDF del formato VA-SL-FO-010 en el frontend.
 */
export function obtenerFormatoSalida(id, usuario) {
  const salida = obtenerSalidaCruda(id);
  if (usuario.rol === 'docente' && salida.solicitanteId !== usuario.id) {
    throw ApiError.noEncontrado('La salida de bienes');
  }

  const autoriza = salida.autorizaUsuarioId
    ? obtener('SELECT nombre, cargo FROM usuarios WHERE id = ?', [salida.autorizaUsuarioId])
    : null;
  const autorizado = obtener(
    'SELECT nombre, cargo, telefono, correo FROM usuarios WHERE id = ?',
    [salida.autorizadoUsuarioId || salida.solicitanteId]
  );
  const items = listar(
    'SELECT cantidad, descripcion, numeroInventario FROM salidas_bienes_items WHERE salidaId = ? ORDER BY id ASC',
    [salida.id]
  );

  return {
    codigoFormato: salida.codigoFormato,
    versionFormato: salida.versionFormato,
    dependenciaResponsable: salida.dependenciaResponsable,
    fechaAutorizacion: salida.fechaAutorizacion,
    autoriza: autoriza ? { nombre: autoriza.nombre, cargo: autoriza.cargo ?? null } : null,
    autorizado: autorizado
      ? {
          nombre: autorizado.nombre,
          cargo: autorizado.cargo ?? null,
          telefono: autorizado.telefono ?? null,
          correo: autorizado.correo
        }
      : null,
    destino: salida.destino,
    fechaSalida: salida.fechaSalida,
    fechaRegreso: salida.fechaRegreso,
    items,
    observaciones: salida.observaciones
  };
}

/**
 * Crea una salida de bienes en estado 'borrador' dentro de una transacción.
 */
export function crearSalida(datos, usuario, ahoraStr) {
  const origen = datos.origen || 'reserva';
  let reservaId = null;
  let solicitanteId = null;

  if (origen === 'reserva') {
    if (!datos.reservaId) {
      throw ApiError.validacion('reservaId es obligatorio cuando origen = reserva.');
    }
    const reserva = obtener('SELECT * FROM reservas WHERE id = ?', [datos.reservaId]);
    if (!reserva) {
      throw ApiError.validacion('La reserva indicada no existe.');
    }
    if (!['pendiente', 'confirmada'].includes(reserva.estado)) {
      throw ApiError.conflicto(`No se puede crear salida para una reserva en estado ${reserva.estado}.`);
    }
    reservaId = reserva.id;
    solicitanteId = reserva.docenteId;
  } else {
    if (!datos.solicitanteId) {
      throw ApiError.validacion('solicitanteId es obligatorio cuando origen = prestamo.');
    }
    const solicitante = obtener('SELECT * FROM usuarios WHERE id = ?', [datos.solicitanteId]);
    if (!solicitante || solicitante.rol !== 'docente' || solicitante.estadoCuenta !== 'activa') {
      throw ApiError.validacion('El solicitante debe ser un docente con cuenta activa.');
    }
    solicitanteId = solicitante.id;
  }

  if (datos.fechaSalida && datos.fechaRegreso && datos.fechaRegreso < datos.fechaSalida) {
    throw ApiError.validacion('fechaRegreso no puede ser anterior a fechaSalida.');
  }

  let itemsEntrada = datos.items;
  if ((!itemsEntrada || itemsEntrada.length === 0) && origen === 'reserva') {
    const deReserva = listar(
      `SELECT re.equipoId, re.cantidad
       FROM reserva_equipos re
       WHERE re.reservaId = ?`,
      [reservaId]
    );
    itemsEntrada = deReserva.map(r => ({ equipoId: r.equipoId, cantidad: r.cantidad }));
  }

  const itemsPreparados = validarYPrepararItems(itemsEntrada || []);
  const id = nuevoId('sal');
  const fechaAutorizacion = ahoraStr.slice(0, 10);

  transaccion(() => {
    ejecutar(
      `INSERT INTO salidas_bienes
        (id, reservaId, origen, solicitanteId, estado, dependenciaResponsable,
         autorizaUsuarioId, autorizadoUsuarioId, destino, motivo, fechaAutorizacion,
         fechaSalida, horaSalida, fechaRegreso, horaRegreso, observaciones)
       VALUES (?, ?, ?, ?, 'borrador', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        reservaId,
        origen,
        solicitanteId,
        datos.dependenciaResponsable || 'Facultad de Medicina',
        usuario.id,
        solicitanteId,
        datos.destino ?? null,
        datos.motivo ?? null,
        fechaAutorizacion,
        datos.fechaSalida ?? null,
        datos.horaSalida ?? null,
        datos.fechaRegreso ?? null,
        datos.horaRegreso ?? null,
        datos.observaciones ?? null
      ]
    );

    for (const it of itemsPreparados) {
      ejecutar(
        `INSERT INTO salidas_bienes_items
          (salidaId, equipoId, cantidad, descripcion, numeroInventario, cantidadDevuelta)
         VALUES (?, ?, ?, ?, ?, 0)`,
        [id, it.equipoId, it.cantidad, it.descripcion, it.numeroInventario]
      );
    }
  });

  return enriquecerSalida(obtenerSalidaCruda(id));
}

/**
 * Edita una salida en estado 'borrador'.
 */
export function editarSalida(id, datos) {
  const actual = obtenerSalidaCruda(id);
  if (actual.estado !== 'borrador') {
    throw ApiError.conflicto(`La salida está en estado ${actual.estado}; no se puede editar.`);
  }

  const fechaSalida = datos.fechaSalida !== undefined ? datos.fechaSalida : actual.fechaSalida;
  const fechaRegreso = datos.fechaRegreso !== undefined ? datos.fechaRegreso : actual.fechaRegreso;
  if (fechaSalida && fechaRegreso && fechaRegreso < fechaSalida) {
    throw ApiError.validacion('fechaRegreso no puede ser anterior a fechaSalida.');
  }

  const itemsPreparados = datos.items !== undefined ? validarYPrepararItems(datos.items) : null;

  transaccion(() => {
    ejecutar(
      `UPDATE salidas_bienes
       SET destino = ?, motivo = ?, fechaSalida = ?, horaSalida = ?,
           fechaRegreso = ?, horaRegreso = ?, dependenciaResponsable = ?, observaciones = ?
       WHERE id = ?`,
      [
        datos.destino !== undefined ? datos.destino : actual.destino,
        datos.motivo !== undefined ? datos.motivo : actual.motivo,
        fechaSalida,
        datos.horaSalida !== undefined ? datos.horaSalida : actual.horaSalida,
        fechaRegreso,
        datos.horaRegreso !== undefined ? datos.horaRegreso : actual.horaRegreso,
        datos.dependenciaResponsable ?? actual.dependenciaResponsable,
        datos.observaciones !== undefined ? datos.observaciones : actual.observaciones,
        id
      ]
    );

    if (itemsPreparados !== null) {
      ejecutar('DELETE FROM salidas_bienes_items WHERE salidaId = ?', [id]);
      for (const it of itemsPreparados) {
        ejecutar(
          `INSERT INTO salidas_bienes_items
            (salidaId, equipoId, cantidad, descripcion, numeroInventario, cantidadDevuelta)
           VALUES (?, ?, ?, ?, ?, 0)`,
          [id, it.equipoId, it.cantidad, it.descripcion, it.numeroInventario]
        );
      }
    }
  });

  return enriquecerSalida(obtenerSalidaCruda(id));
}

/**
 * Envía una salida (borrador -> enviada) y notifica a coordinación.
 */
export function enviarSalida(id, ahoraStr) {
  return transaccion(() => {
    const salida = obtenerSalidaCruda(id);
    if (salida.estado !== 'borrador') {
      throw ApiError.conflicto(`La salida está en estado ${salida.estado}; no se puede enviar.`);
    }

    const items = listar('SELECT id FROM salidas_bienes_items WHERE salidaId = ?', [id]);
    const faltantes = [];
    if (!salida.destino) faltantes.push({ campo: 'destino', mensaje: 'El destino es obligatorio para enviar.' });
    if (!salida.fechaSalida) faltantes.push({ campo: 'fechaSalida', mensaje: 'fechaSalida es obligatoria para enviar.' });
    if (!salida.fechaRegreso) faltantes.push({ campo: 'fechaRegreso', mensaje: 'fechaRegreso es obligatoria para enviar.' });
    if (items.length === 0) faltantes.push({ campo: 'items', mensaje: 'Debe incluir al menos un ítem.' });

    if (faltantes.length > 0) {
      throw ApiError.validacion('Faltan datos obligatorios para enviar la salida.', faltantes);
    }

    ejecutar(
      "UPDATE salidas_bienes SET estado = 'enviada', enviadaEn = ? WHERE id = ?",
      [ahoraStr, id]
    );

    notificarCoordinacion({
      tipo: 'prestamo_por_autorizar',
      titulo: 'Salida de bienes por autorizar',
      mensaje: `Salida hacia ${salida.destino} pendiente de visto bueno.`,
      severidad: 'aviso',
      salidaId: id,
      reservaId: salida.reservaId,
      requiereHecho: 0,
      claveBase: `prestamo_por_autorizar:${id}`,
      creadaEn: ahoraStr
    });

    return enriquecerSalida(obtenerSalidaCruda(id));
  });
}

/**
 * Contrato: da el visto bueno a una salida enviada (enviada -> aprobada).
 * Debe llamarlo un usuario de coordinación.
 */
export function darVistoBueno(salidaId, usuarioId, ahoraStr) {
  const usuario = obtener('SELECT id, rol, estadoCuenta FROM usuarios WHERE id = ?', [usuarioId]);
  if (!usuario || usuario.rol !== 'coordinacion' || usuario.estadoCuenta !== 'activa') {
    throw ApiError.sinPermiso('Solo la coordinación puede dar el visto bueno.');
  }

  return transaccion(() => {
    const salida = obtenerSalidaCruda(salidaId);
    if (salida.estado !== 'enviada') {
      throw ApiError.conflicto(`La salida está en estado ${salida.estado}; no se puede dar visto bueno.`);
    }

    ejecutar(
      "UPDATE salidas_bienes SET estado = 'aprobada', respondidaEn = ? WHERE id = ?",
      [ahoraStr, salidaId]
    );

    cerrarRelacionadas(
      { tipos: ['prestamo_por_autorizar'], salidaId, estado: 'hecha' },
      ahoraStr
    );

    notificarDocente(salida.solicitanteId, {
      tipo: 'salida_aprobada',
      titulo: 'Salida de bienes aprobada',
      mensaje: `Tu salida hacia ${salida.destino || 'destino externo'} fue aprobada.`,
      severidad: 'exito',
      salidaId,
      reservaId: salida.reservaId,
      requiereHecho: 0,
      creadaEn: ahoraStr
    });

    notificarTecnicos({
      tipo: 'salida_por_entregar',
      titulo: 'Salida aprobada por entregar',
      mensaje: `La salida hacia ${salida.destino || 'destino externo'} tiene visto bueno y está lista para entrega.`,
      severidad: 'aviso',
      salidaId,
      reservaId: salida.reservaId,
      requiereHecho: 0,
      claveBase: `salida_por_entregar:${salidaId}`,
      creadaEn: ahoraStr
    });

    return enriquecerSalida(obtenerSalidaCruda(salidaId));
  });
}

/**
 * Rechaza una salida enviada (enviada -> rechazada) con motivo obligatorio.
 */
export function rechazarSalida(salidaId, motivo, usuarioId, ahoraStr) {
  if (!motivo || !motivo.trim()) {
    throw ApiError.validacion('El motivo de rechazo es obligatorio.');
  }

  return transaccion(() => {
    const salida = obtenerSalidaCruda(salidaId);
    if (salida.estado !== 'enviada') {
      throw ApiError.conflicto(`La salida está en estado ${salida.estado}; no se puede rechazar.`);
    }

    ejecutar(
      "UPDATE salidas_bienes SET estado = 'rechazada', motivoRespuesta = ?, respondidaEn = ? WHERE id = ?",
      [motivo.trim(), ahoraStr, salidaId]
    );

    cerrarRelacionadas(
      { tipos: ['prestamo_por_autorizar'], salidaId, estado: 'revisada' },
      ahoraStr
    );

    notificarDocente(salida.solicitanteId, {
      tipo: 'salida_rechazada',
      titulo: 'Salida de bienes rechazada',
      mensaje: `Tu salida hacia ${salida.destino || 'destino externo'} fue rechazada.`,
      motivo: motivo.trim(),
      severidad: 'aviso',
      salidaId,
      reservaId: salida.reservaId,
      requiereHecho: 0,
      creadaEn: ahoraStr
    });

    return enriquecerSalida(obtenerSalidaCruda(salidaId));
  });
}

/**
 * Registra la entrega en portería (aprobada -> fuera_de_sede).
 */
export function entregarSalida(salidaId, ahoraStr) {
  return transaccion(() => {
    const salida = obtenerSalidaCruda(salidaId);
    if (salida.estado !== 'aprobada') {
      throw ApiError.conflicto(`La salida está en estado ${salida.estado}; no se puede entregar.`);
    }

    ejecutar(
      "UPDATE salidas_bienes SET estado = 'fuera_de_sede', entregadaEn = ? WHERE id = ?",
      [ahoraStr, salidaId]
    );

    cerrarRelacionadas(
      { tipos: ['salida_por_entregar'], salidaId, estado: 'hecha' },
      ahoraStr
    );

    return enriquecerSalida(obtenerSalidaCruda(salidaId));
  });
}

/**
 * Contrato: registra devolución total (sin items) o parcial (con items: [{ itemId, cantidad }]).
 * Solo desde estado 'fuera_de_sede'.
 */
export function registrarDevolucion(salidaId, _usuarioId, ahoraStr, items) {
  return transaccion(() => {
    const salida = obtenerSalidaCruda(salidaId);
    if (salida.estado !== 'fuera_de_sede') {
      throw ApiError.conflicto(`La salida está en estado ${salida.estado}; no se puede registrar devolución.`);
    }

    const actuales = listar('SELECT * FROM salidas_bienes_items WHERE salidaId = ?', [salidaId]);
    const mapa = new Map(actuales.map(i => [i.id, i]));

    if (!items || items.length === 0) {
      for (const it of actuales) {
        ejecutar(
          'UPDATE salidas_bienes_items SET cantidadDevuelta = cantidad WHERE id = ?',
          [it.id]
        );
      }
    } else {
      for (const reqIt of items) {
        const fila = mapa.get(reqIt.itemId);
        if (!fila) {
          throw ApiError.validacion(`El ítem ${reqIt.itemId} no pertenece a esta salida.`);
        }
        const nuevaDevuelta = fila.cantidadDevuelta + reqIt.cantidad;
        if (nuevaDevuelta > fila.cantidad) {
          throw ApiError.validacion(
            `La cantidad devuelta para "${fila.descripcion}" supera la cantidad prestada (${fila.cantidad}).`
          );
        }
        ejecutar(
          'UPDATE salidas_bienes_items SET cantidadDevuelta = ? WHERE id = ?',
          [nuevaDevuelta, fila.id]
        );
        fila.cantidadDevuelta = nuevaDevuelta;
      }
    }

    const pendientes = listar(
      'SELECT id FROM salidas_bienes_items WHERE salidaId = ? AND cantidadDevuelta < cantidad',
      [salidaId]
    );

    if (pendientes.length === 0) {
      ejecutar(
        "UPDATE salidas_bienes SET estado = 'devuelta', devueltaEn = ? WHERE id = ?",
        [ahoraStr, salidaId]
      );
      cerrarRelacionadas(
        { tipos: ['prestamo_por_vencer', 'prestamo_vencido'], salidaId, estado: 'hecha' },
        ahoraStr
      );
    }

    return enriquecerSalida(obtenerSalidaCruda(salidaId));
  });
}

/**
 * Cancela una salida desde borrador, enviada o aprobada.
 */
export function cancelarSalida(salidaId, ahoraStr) {
  return transaccion(() => {
    const salida = obtenerSalidaCruda(salidaId);
    if (!['borrador', 'enviada', 'aprobada'].includes(salida.estado)) {
      throw ApiError.conflicto(`La salida está en estado ${salida.estado}; no se puede cancelar.`);
    }

    ejecutar("UPDATE salidas_bienes SET estado = 'cancelada' WHERE id = ?", [salidaId]);

    cerrarRelacionadas(
      { tipos: ['prestamo_por_autorizar', 'salida_por_entregar'], salidaId, estado: 'revisada' },
      ahoraStr
    );

    return enriquecerSalida(obtenerSalidaCruda(salidaId));
  });
}
