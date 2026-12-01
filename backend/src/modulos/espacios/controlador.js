// src/modulos/espacios/controlador.js
import { ok } from '../../utils/respuestas.js';
import { ahora } from '../../utils/reloj.js';
import * as srv from './servicio.js';

const manejar = (fn) => (req, res, next) => {
  try {
    fn(req, res);
  } catch (err) {
    next(err);
  }
};

export const listar = manejar((req, res) => {
  const datos = srv.listarEspacios(req.query);
  ok(res, datos, 200, { total: datos.length });
});

export const arbol = manejar((req, res) => ok(res, srv.arbolEspacios()));

export const disponibles = manejar((req, res) => ok(res, srv.espaciosDisponibles(req.query)));

export const obtenerUno = manejar((req, res) => ok(res, srv.obtenerEspacio(req.params.id)));

export const ocupacion = manejar((req, res) => ok(res, srv.ocupacionDelDia(req.params.id, req.query.fecha)));

export const crear = manejar((req, res) => ok(res, srv.crearEspacio(req.body), 201));

export const editar = manejar((req, res) =>
  ok(res, srv.editarEspacio(req.params.id, req.body, ahora().slice(0, 10)))
);
