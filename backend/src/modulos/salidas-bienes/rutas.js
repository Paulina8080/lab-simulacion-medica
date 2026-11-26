// src/modulos/salidas-bienes/rutas.js
import { Router } from 'express';
import { autenticar } from '../../middleware/autenticar.js';
import { requerirRol } from '../../middleware/requerirRol.js';
import { validar } from '../../middleware/validar.js';
import {
  crearSalidaEsquema,
  editarSalidaEsquema,
  rechazarSalidaEsquema,
  devolucionSalidaEsquema
} from './esquemas.js';
import * as ctrl from './controlador.js';

const router = Router();

router.use(autenticar);

router.get('/', ctrl.listar);
router.get('/:id', ctrl.obtenerUno);
router.get('/:id/formato', ctrl.formato);
router.post('/', requerirRol('tecnico'), validar(crearSalidaEsquema), ctrl.crear);
router.patch('/:id', requerirRol('tecnico'), validar(editarSalidaEsquema), ctrl.editar);
router.post('/:id/enviar', requerirRol('tecnico'), ctrl.enviar);
router.post('/:id/visto-bueno', requerirRol('coordinacion'), ctrl.vistoBueno);
router.post('/:id/rechazar', requerirRol('coordinacion'), validar(rechazarSalidaEsquema), ctrl.rechazar);
router.post('/:id/entrega', requerirRol('tecnico'), ctrl.entrega);
router.post('/:id/devolucion', requerirRol('tecnico'), validar(devolucionSalidaEsquema), ctrl.devolucion);
router.post('/:id/cancelar', requerirRol('tecnico'), ctrl.cancelar);

export default router;
