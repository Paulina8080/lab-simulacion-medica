// src/modulos/salidas-bienes/controlador.js
import { ok } from '../../utils/respuestas.js';
import { paginacion } from '../../utils/paginacion.js';
import { ahora } from '../../utils/reloj.js';
import * as srv from './servicio.js';

export function listar(req, res, next) {
  try {
    const pag = paginacion(req);
    const { datos, total } = srv.listarSalidas(req.query, pag, req.usuario, ahora(req));
    ok(res, datos, 200, { total, pagina: pag.pagina, porPagina: pag.porPagina });
  } catch (err) {
    next(err);
  }
}

export function obtenerUno(req, res, next) {
  try {
    ok(res, srv.obtenerSalidaPorId(req.params.id, req.usuario));
  } catch (err) {
    next(err);
  }
}

export function formato(req, res, next) {
  try {
    ok(res, srv.obtenerFormatoSalida(req.params.id, req.usuario));
  } catch (err) {
    next(err);
  }
}

export function crear(req, res, next) {
  try {
    ok(res, srv.crearSalida(req.body, req.usuario, ahora(req)), 201);
  } catch (err) {
    next(err);
  }
}

export function editar(req, res, next) {
  try {
    ok(res, srv.editarSalida(req.params.id, req.body));
  } catch (err) {
    next(err);
  }
}

export function enviar(req, res, next) {
  try {
    ok(res, srv.enviarSalida(req.params.id, ahora(req)));
  } catch (err) {
    next(err);
  }
}

export function vistoBueno(req, res, next) {
  try {
    ok(res, srv.darVistoBueno(req.params.id, req.usuario.id, ahora(req)));
  } catch (err) {
    next(err);
  }
}

export function rechazar(req, res, next) {
  try {
    ok(res, srv.rechazarSalida(req.params.id, req.body.motivo, req.usuario.id, ahora(req)));
  } catch (err) {
    next(err);
  }
}

export function entrega(req, res, next) {
  try {
    ok(res, srv.entregarSalida(req.params.id, ahora(req)));
  } catch (err) {
    next(err);
  }
}

export function devolucion(req, res, next) {
  try {
    ok(res, srv.registrarDevolucion(req.params.id, req.usuario.id, ahora(req), req.body?.items));
  } catch (err) {
    next(err);
  }
}

export function cancelar(req, res, next) {
  try {
    ok(res, srv.cancelarSalida(req.params.id, ahora(req)));
  } catch (err) {
    next(err);
  }
}
