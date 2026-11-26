// src/modulos/equipos/rutas.js
import { Router } from 'express';
import { autenticar } from '../../middleware/autenticar.js';
import { requerirRol } from '../../middleware/requerirRol.js';
import { validar } from '../../middleware/validar.js';
import { crearEquipoEsquema, editarEquipoEsquema } from './esquemas.js';
import {
  crearPaqueteEsquema,
  editarPaqueteEsquema,
  verificarPaqueteEsquema
} from './paquetes.js';
import * as ctrl from './controlador.js';

const router = Router();

router.use(autenticar);

router.get('/', ctrl.listar);
router.get('/mas-usados', ctrl.masUsados);

// Paquetes de instrumental (declarados antes de /:id)
router.get('/paquetes', ctrl.listarPaquetes);
router.get('/paquetes/:id', ctrl.obtenerPaquete);
router.post('/paquetes', requerirRol('tecnico'), validar(crearPaqueteEsquema), ctrl.crearPaquete);
router.patch('/paquetes/:id', requerirRol('tecnico'), validar(editarPaqueteEsquema), ctrl.editarPaquete);
router.post('/paquetes/:id/verificacion', requerirRol('tecnico'), validar(verificarPaqueteEsquema), ctrl.verificarPaquete);

router.get('/:id', ctrl.obtenerUno);
router.get('/:id/uso', ctrl.uso);
router.post('/', requerirRol('tecnico'), validar(crearEquipoEsquema), ctrl.crear);
router.patch('/:id', requerirRol('tecnico'), validar(editarEquipoEsquema), ctrl.editar);

export default router;
