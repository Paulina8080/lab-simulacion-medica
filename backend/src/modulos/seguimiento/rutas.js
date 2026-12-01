// src/modulos/seguimiento/rutas.js
// Estadísticas y agenda del laboratorio (técnico y coordinación).
import { Router } from 'express';
import { z } from 'zod';
import { autenticar } from '../../middleware/autenticar.js';
import { requerirRol } from '../../middleware/requerirRol.js';
import { validar } from '../../middleware/validar.js';
import { ok } from '../../utils/respuestas.js';
import { ahora } from '../../utils/reloj.js';
import { fechaISO } from '../espacios/esquemas.js';
import * as srv from './servicio.js';

const rangoEsquema = z.object({
  desde: fechaISO.optional(),
  hasta: fechaISO.optional(),
  limite: z.coerce.number().int().min(1).max(200).optional(),
  agruparPor: z.enum(['docente', 'programa', 'practica']).optional()
});

const agendaEsquema = z.object({ fecha: fechaISO.optional() });

const manejar = (fn) => (req, res, next) => {
  try {
    ok(res, fn(req));
  } catch (err) {
    next(err);
  }
};

const router = Router();

router.use(autenticar, requerirRol('tecnico', 'coordinacion'));

router.get('/resumen', validar(rangoEsquema, 'query'), manejar((req) => srv.resumen(req.query, ahora())));
router.get('/espacios', validar(rangoEsquema, 'query'), manejar((req) => srv.usoEspacios(req.query, ahora())));
router.get('/equipos', validar(rangoEsquema, 'query'), manejar((req) => srv.usoEquipos(req.query, ahora())));
router.get('/practicas', validar(rangoEsquema, 'query'), manejar((req) => srv.usoPracticas(req.query, ahora())));
router.get('/ausentismo', validar(rangoEsquema, 'query'), manejar((req) => srv.ausentismo(req.query, ahora())));
router.get(
  '/agenda',
  validar(agendaEsquema, 'query'),
  manejar((req) => srv.agendaDelDia(req.query.fecha || ahora().slice(0, 10)))
);

export default router;
