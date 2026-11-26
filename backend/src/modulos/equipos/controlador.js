// src/modulos/equipos/controlador.js
import { ok } from '../../utils/respuestas.js';
import { paginacion } from '../../utils/paginacion.js';
import { ahora } from '../../utils/reloj.js';
import {
  listarEquipos,
  obtenerMasUsados,
  obtenerEquipoPorId,
  obtenerUsoEquipo,
  crearEquipo,
  editarEquipo
} from './servicio.js';
import * as paquetesSrv from './paquetes.js';
import * as cargaSrv from './cargaMasiva.js';
import * as fotosSrv from './fotos.js';

export function listar(req, res, next) {
  try {
    const pag = paginacion(req);
    const { datos, total } = listarEquipos(req.query, pag, ahora(req));
    ok(res, datos, 200, { total, pagina: pag.pagina, porPagina: pag.porPagina });
  } catch (err) {
    next(err);
  }
}

export function masUsados(req, res, next) {
  try {
    const datos = obtenerMasUsados(req.query, ahora(req));
    ok(res, datos);
  } catch (err) {
    next(err);
  }
}

export function obtenerUno(req, res, next) {
  try {
    const equipo = obtenerEquipoPorId(req.params.id, ahora(req));
    ok(res, equipo);
  } catch (err) {
    next(err);
  }
}

export function uso(req, res, next) {
  try {
    const datos = obtenerUsoEquipo(req.params.id, req.query.desde, req.query.hasta);
    ok(res, datos);
  } catch (err) {
    next(err);
  }
}

export function crear(req, res, next) {
  try {
    const equipo = crearEquipo(req.body);
    ok(res, equipo, 201);
  } catch (err) {
    next(err);
  }
}

export function editar(req, res, next) {
  try {
    const equipo = editarEquipo(req.params.id, req.body, ahora(req));
    ok(res, equipo);
  } catch (err) {
    next(err);
  }
}

export function listarPaquetes(req, res, next) {
  try {
    ok(res, paquetesSrv.listarPaquetes(req.query));
  } catch (err) {
    next(err);
  }
}

export function obtenerPaquete(req, res, next) {
  try {
    ok(res, paquetesSrv.obtenerPaquetePorId(req.params.id));
  } catch (err) {
    next(err);
  }
}

export function crearPaquete(req, res, next) {
  try {
    ok(res, paquetesSrv.crearPaquete(req.body), 201);
  } catch (err) {
    next(err);
  }
}

export function editarPaquete(req, res, next) {
  try {
    ok(res, paquetesSrv.editarPaquete(req.params.id, req.body, ahora(req)));
  } catch (err) {
    next(err);
  }
}

export function verificarPaquete(req, res, next) {
  try {
    ok(res, paquetesSrv.verificarPaquete(req.params.id, req.body, req.usuario.id, ahora(req)));
  } catch (err) {
    next(err);
  }
}

export function plantillaCsv(_req, res, next) {
  try {
    const csv = cargaSrv.generarCsvPlantilla();
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="plantilla-inventario.csv"');
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
}

export function vistaPreviaCarga(req, res, next) {
  try {
    ok(res, cargaSrv.vistaPreviaCargaMasiva(req.body));
  } catch (err) {
    next(err);
  }
}

export function confirmarCarga(req, res, next) {
  try {
    ok(res, cargaSrv.confirmarCargaMasiva(req.body));
  } catch (err) {
    next(err);
  }
}

export function subirFoto(req, res, next) {
  try {
    const equipo = fotosSrv.guardarFotoEquipo(req.params.id, req.body, req.headers['content-type']);
    ok(res, equipo);
  } catch (err) {
    next(err);
  }
}

export function obtenerFoto(req, res, next) {
  try {
    const { buffer, mime } = fotosSrv.leerFotoEquipo(req.params.id);
    res.setHeader('Content-Type', mime);
    res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
}

export function eliminarFoto(req, res, next) {
  try {
    ok(res, fotosSrv.eliminarFotoEquipo(req.params.id));
  } catch (err) {
    next(err);
  }
}
