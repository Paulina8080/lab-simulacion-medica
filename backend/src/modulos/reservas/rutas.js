// src/modulos/reservas/rutas.js
import { Router } from 'express';
import { autenticar } from '../../middleware/autenticar.js';
import { requerirRol } from '../../middleware/requerirRol.js';
import { validar } from '../../middleware/validar.js';
import {
  crearReservaEsquema,
  editarReservaEsquema,
  listarReservasEsquema,
  aprobarReservaEsquema,
  rechazarReservaEsquema,
  cancelarReservaEsquema,
  asistenciaReservaEsquema,
  montajeReservaEsquema
} from './esquemas.js';
import * as ctrl from './controlador.js';

const router = Router();

router.use(autenticar);

router.get('/', validar(listarReservasEsquema, 'query'), ctrl.listar);
router.get('/:id', ctrl.obtenerUna);
// Docentes y coordinación crean y editan reservas (la de coordinación queda aprobada al crearla)
router.post('/', requerirRol('docente', 'coordinacion'), validar(crearReservaEsquema), ctrl.crear);
router.patch('/:id', requerirRol('docente', 'coordinacion'), validar(editarReservaEsquema), ctrl.editar);
// Decisiones: técnico y coordinación
router.post('/:id/aprobar', requerirRol('tecnico', 'coordinacion'), validar(aprobarReservaEsquema), ctrl.aprobar);
router.post('/:id/rechazar', requerirRol('tecnico', 'coordinacion'), validar(rechazarReservaEsquema), ctrl.rechazar);
// Cancelar: el docente dueño, el técnico o coordinación (el servicio verifica al dueño)
router.post('/:id/cancelar', validar(cancelarReservaEsquema), ctrl.cancelar);
// Seguimiento de la práctica
router.post('/:id/asistencia', requerirRol('tecnico', 'coordinacion'), validar(asistenciaReservaEsquema), ctrl.asistencia);
router.post('/:id/montaje', requerirRol('tecnico', 'coordinacion'), validar(montajeReservaEsquema), ctrl.montaje);

export default router;
