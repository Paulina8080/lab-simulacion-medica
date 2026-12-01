// src/modulos/reservas/controlador.js
import { ok } from '../../utils/respuestas.js';
import { paginacion } from '../../utils/paginacion.js';
import { ahora } from '../../utils/reloj.js';
import * as srv from './servicio.js';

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
