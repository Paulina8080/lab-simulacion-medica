// src/modulos/reservas/controlador.js
import { ok } from '../../utils/respuestas.js';
import { paginacion } from '../../utils/paginacion.js';
import { ahora } from '../../utils/reloj.js';
import * as srv from './servicio.js';
import { editarReserva } from './edicion.js';
import {
  aprobarReserva,
  rechazarReserva,
  cancelarReserva,
  registrarAsistencia,
  cambiarEstadoMontaje
} from './decisiones.js';

export function listar(req, res, next) {
  try {
    const pag = paginacion(req);
    const { datos, total } = srv.listarReservas(req.query, pag, req.usuario);
    ok(res, datos, 200, { total, pagina: pag.pagina, porPagina: pag.porPagina });
  } catch (err) {
    next(err);
  }
}

export function obtenerUna(req, res, next) {
  try {
    ok(res, srv.obtenerReservaPorId(req.params.id, req.usuario));
  } catch (err) {
    next(err);
  }
}

export function crear(req, res, next) {
  try {
    const { reserva, advertencias } = srv.crearReserva(req.body, req.usuario, ahora(req));
    ok(res, reserva, 201, { advertencias });
  } catch (err) {
    next(err);
  }
}

/* ---- Parte 2 ---- */

export function editar(req, res, next) {
  try {
    const { reserva, advertencias, volvioAPendiente } = editarReserva(req.params.id, req.body, req.usuario, ahora(req));
    ok(res, reserva, 200, { advertencias, volvioAPendiente });
  } catch (err) {
    next(err);
  }
}

export function aprobar(req, res, next) {
  try {
    ok(res, aprobarReserva(req.params.id, req.usuario.id, ahora(req), req.body));
  } catch (err) {
    next(err);
  }
}

export function rechazar(req, res, next) {
  try {
    ok(res, rechazarReserva(req.params.id, req.usuario.id, ahora(req), req.body));
  } catch (err) {
    next(err);
  }
}

export function cancelar(req, res, next) {
  try {
    ok(res, cancelarReserva(req.params.id, req.usuario, ahora(req), req.body));
  } catch (err) {
    next(err);
  }
}

export function asistencia(req, res, next) {
  try {
    ok(res, registrarAsistencia(req.params.id, req.usuario.id, ahora(req), req.body));
  } catch (err) {
    next(err);
  }
}

export function montaje(req, res, next) {
  try {
    const { estadoMontaje, fecha } = req.body;
    ok(res, cambiarEstadoMontaje(req.params.id, estadoMontaje, req.usuario.id, ahora(req), fecha));
  } catch (err) {
    next(err);
  }
}
