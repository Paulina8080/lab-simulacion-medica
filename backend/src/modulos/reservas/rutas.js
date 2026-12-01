// src/modulos/reservas/rutas.js
import { Router } from 'express';
import { autenticar } from '../../middleware/autenticar.js';
import { requerirRol } from '../../middleware/requerirRol.js';
import { validar } from '../../middleware/validar.js';
import { crearReservaEsquema, listarReservasEsquema } from './esquemas.js';
import * as ctrl from './controlador.js';

const router = Router();

router.use(autenticar);

router.get('/', validar(listarReservasEsquema, 'query'), ctrl.listar);
router.get('/:id', ctrl.obtenerUna);
// Docentes y coordinación crean reservas (la de coordinación queda aprobada al crearla)
router.post('/', requerirRol('docente', 'coordinacion'), validar(crearReservaEsquema), ctrl.crear);

export default router;
