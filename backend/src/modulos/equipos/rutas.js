// src/modulos/equipos/rutas.js
import express, { Router } from 'express';
import { autenticar } from '../../middleware/autenticar.js';
import { requerirRol } from '../../middleware/requerirRol.js';
import { validar } from '../../middleware/validar.js';
import { crearEquipoEsquema, editarEquipoEsquema } from './esquemas.js';
import {
  crearPaqueteEsquema,
  editarPaqueteEsquema,
  verificarPaqueteEsquema
} from './paquetes.js';
import { cargaMasivaEsquema } from './cargaMasiva.js';
import { error as responderError } from '../../utils/respuestas.js';
import * as ctrl from './controlador.js';

const router = Router();

// Foto pública (las etiquetas <img> no envían token)
router.get('/:id/foto', ctrl.obtenerFoto);

router.use(autenticar);

router.get('/', ctrl.listar);
router.get('/mas-usados', ctrl.masUsados);

// Carga masiva y plantilla (antes de /:id)
router.get('/plantilla', requerirRol('tecnico'), ctrl.plantillaCsv);
router.post('/carga-masiva/vista-previa', requerirRol('tecnico'), validar(cargaMasivaEsquema), ctrl.vistaPreviaCarga);
router.post('/carga-masiva', requerirRol('tecnico'), validar(cargaMasivaEsquema), ctrl.confirmarCarga);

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
router.put(
  '/:id/foto',
  requerirRol('tecnico'),
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '500kb' }),
  (err, _req, res, next) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      return responderError(res, 413, 'VALIDACION', 'La imagen supera el tamaño máximo de 500 KB.');
    }
    return next(err);
  },
  ctrl.subirFoto
);
router.delete('/:id/foto', requerirRol('tecnico'), ctrl.eliminarFoto);

export default router;
