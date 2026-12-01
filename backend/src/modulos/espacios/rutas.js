// src/modulos/espacios/rutas.js
import { Router } from 'express';
import { autenticar } from '../../middleware/autenticar.js';
import { requerirRol } from '../../middleware/requerirRol.js';
import { validar } from '../../middleware/validar.js';
import {
  listarEspaciosEsquema,
  crearEspacioEsquema,
  editarEspacioEsquema,
  ocupacionEsquema,
  disponiblesEsquema
} from './esquemas.js';
import * as ctrl from './controlador.js';

const router = Router();

router.use(autenticar);

// Consulta: todos los roles (el docente los necesita para reservar)
router.get('/', validar(listarEspaciosEsquema, 'query'), ctrl.listar);
router.get('/arbol', ctrl.arbol);
router.get('/disponibles', validar(disponiblesEsquema, 'query'), ctrl.disponibles);
router.get('/:id', ctrl.obtenerUno);
router.get('/:id/ocupacion', validar(ocupacionEsquema, 'query'), ctrl.ocupacion);

// Administración: Coordinación crea espacios; técnico y coordinación los editan (aforo, mantenimiento)
router.post('/', requerirRol('coordinacion'), validar(crearEspacioEsquema), ctrl.crear);
router.patch('/:id', requerirRol('tecnico', 'coordinacion'), validar(editarEspacioEsquema), ctrl.editar);

export default router;
