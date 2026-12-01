// src/modulos/practicas/rutas.js
import { Router } from 'express';
import { autenticar } from '../../middleware/autenticar.js';
import { requerirRol } from '../../middleware/requerirRol.js';
import { validar } from '../../middleware/validar.js';
import {
  listarPracticasEsquema,
  recursosEsquema,
  crearPracticaEsquema,
  editarPracticaEsquema
} from './esquemas.js';
import * as ctrl from './controlador.js';

const router = Router();

router.use(autenticar);

// Consulta: todos los roles (el docente elige la práctica al reservar)
router.get('/', validar(listarPracticasEsquema, 'query'), ctrl.listar);
router.get('/categorias', ctrl.categorias);
router.get('/:id', ctrl.obtenerUna);
router.get('/:id/recursos', validar(recursosEsquema, 'query'), ctrl.recursos);

// Estandarización: técnico y coordinación. Para retirar una práctica se envía { activa: false }.
router.post('/', requerirRol('tecnico', 'coordinacion'), validar(crearPracticaEsquema), ctrl.crear);
router.patch('/:id', requerirRol('tecnico', 'coordinacion'), validar(editarPracticaEsquema), ctrl.editar);

export default router;
