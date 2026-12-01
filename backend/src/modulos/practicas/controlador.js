// src/modulos/practicas/controlador.js
import { ok } from '../../utils/respuestas.js';
import * as srv from './servicio.js';

const manejar = (fn) => (req, res, next) => {
  try {
    fn(req, res);
  } catch (err) {
    next(err);
  }
};

export const listar = manejar((req, res) => {
  const datos = srv.listarPracticas(req.query);
  ok(res, datos, 200, { total: datos.length });
});

export const categorias = manejar((req, res) => ok(res, srv.listarCategorias()));

export const obtenerUna = manejar((req, res) => ok(res, srv.obtenerPractica(req.params.id)));

export const recursos = manejar((req, res) => ok(res, srv.calcularRecursos(req.params.id, req.query)));

export const crear = manejar((req, res) => ok(res, srv.crearPractica(req.body), 201));

export const editar = manejar((req, res) => ok(res, srv.editarPractica(req.params.id, req.body)));
