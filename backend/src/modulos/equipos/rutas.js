// src/modulos/equipos/rutas.js
import { Router } from 'express';
import { autenticar } from '../../middleware/autenticar.js';
import { requerirRol } from '../../middleware/requerirRol.js';
import { validar } from '../../middleware/validar.js';
import { crearEquipoEsquema, editarEquipoEsquema } from './esquemas.js';
import * as ctrl from './controlador.js';

const router = Router();

router.use(autenticar);

router.get('/', ctrl.listar);
router.get('/mas-usados', ctrl.masUsados);
router.get('/:id', ctrl.obtenerUno);
router.get('/:id/uso', ctrl.uso);
router.post('/', requerirRol('tecnico'), validar(crearEquipoEsquema), ctrl.crear);
router.patch('/:id', requerirRol('tecnico'), validar(editarEquipoEsquema), ctrl.editar);

export default router;
