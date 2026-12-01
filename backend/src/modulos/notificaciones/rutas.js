// src/modulos/notificaciones/rutas.js
// Endpoints de notificaciones (/api/notificaciones).

import { Router } from 'express';
import { z } from 'zod';
import { obtener, listar, ejecutar } from '../../db/index.js';
import { autenticar } from '../../middleware/autenticar.js';
import { requerirRol } from '../../middleware/requerirRol.js';
import { validar } from '../../middleware/validar.js';
import { ApiError } from '../../utils/errores.js';
import { ok } from '../../utils/respuestas.js';
import { paginacion } from '../../utils/paginacion.js';
import { ahora } from '../../utils/reloj.js';
import {
  evaluarAlertasPorTiempo,
  sumarMinutos,
  cerrarRelacionadas
} from './servicio.js';
import { ejecutarAccionHecho } from './acciones.js';

const router = Router();

router.use(autenticar);

const posponerEsquema = z.object({
  minutos: z.number().refine(v => v === 10 || v === 30 || v === 60, {
    message: 'minutos debe ser 10, 30 o 60'
  })
});

function obtenerPropia(id, usuarioId) {
  const notif = obtener(
    'SELECT * FROM notificaciones WHERE id = ? AND destinatarioId = ?',
    [id, usuarioId]
  );
  if (!notif) {
    throw ApiError.noEncontrado('La notificación');
  }
  return notif;
}

// GET /api/notificaciones
router.get('/', (req, res, next) => {
  try {
    const ahoraStr = ahora(req);
    if (req.usuario.rol === 'tecnico') {
      evaluarAlertasPorTiempo(ahoraStr);
    }

    const estado = req.query.estado || 'pendientes';
    const { pagina, porPagina, limite, desplazamiento } = paginacion(req);

    let filtroSql = 'destinatarioId = ?';
    const params = [req.usuario.id];

    if (estado === 'pendientes') {
      filtroSql += " AND (estado = 'pendiente' OR (estado = 'pospuesta' AND pospuestaHasta <= ?))";
      params.push(ahoraStr);
    } else if (estado === 'revisadas') {
      filtroSql += " AND estado IN ('revisada', 'hecha')";
    } else if (estado !== 'todas') {
      throw ApiError.validacion('Filtro estado inválido. Usa pendientes, revisadas o todas.');
    }

    const totalRow = obtener(`SELECT COUNT(*) AS total FROM notificaciones WHERE ${filtroSql}`, params);
    const total = totalRow?.total ?? 0;

    const filas = listar(
      `SELECT * FROM notificaciones
       WHERE ${filtroSql}
       ORDER BY creadaEn DESC, id DESC
       LIMIT ? OFFSET ?`,
      [...params, limite, desplazamiento]
    );

    ok(res, filas, 200, { total, pagina, porPagina });
  } catch (err) {
    next(err);
  }
});

// GET /api/notificaciones/resumen
router.get('/resumen', (req, res, next) => {
  try {
    const ahoraStr = ahora(req);
    if (req.usuario.rol === 'tecnico') {
      evaluarAlertasPorTiempo(ahoraStr);
    }

    const filtroPendientes =
      "destinatarioId = ? AND (estado = 'pendiente' OR (estado = 'pospuesta' AND pospuestaHasta <= ?))";
    const params = [req.usuario.id, ahoraStr];

    const resumen = obtener(
      `SELECT
         COUNT(*) AS pendientes,
         SUM(CASE WHEN severidad = 'urgente' THEN 1 ELSE 0 END) AS urgentes
       FROM notificaciones
       WHERE ${filtroPendientes}`,
      params
    );

    const masUrgente = obtener(
      `SELECT * FROM notificaciones
       WHERE ${filtroPendientes}
       ORDER BY
         CASE severidad
           WHEN 'urgente' THEN 1
           WHEN 'aviso' THEN 2
           WHEN 'exito' THEN 3
           ELSE 4
         END ASC,
         creadaEn ASC
       LIMIT 1`,
      params
    );

    ok(res, {
      pendientes: resumen?.pendientes ?? 0,
      urgentes: resumen?.urgentes ?? 0,
      masUrgente: masUrgente ?? null
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/notificaciones/revisar-todas
router.post('/revisar-todas', (req, res, next) => {
  try {
    const ahoraStr = ahora(req);
    const resultado = ejecutar(
      `UPDATE notificaciones
       SET estado = 'revisada', pospuestaHasta = NULL
       WHERE destinatarioId = ?
         AND requiereHecho = 0
         AND (estado = 'pendiente' OR (estado = 'pospuesta' AND pospuestaHasta <= ?))`,
      [req.usuario.id, ahoraStr]
    );

    ok(res, { actualizadas: resultado.changes });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notificaciones/:id/revisar
router.patch('/:id/revisar', (req, res, next) => {
  try {
    const notif = obtenerPropia(req.params.id, req.usuario.id);
    ejecutar(
      "UPDATE notificaciones SET estado = 'revisada', pospuestaHasta = NULL WHERE id = ?",
      [notif.id]
    );
    ok(res, obtener('SELECT * FROM notificaciones WHERE id = ?', [notif.id]));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notificaciones/:id/posponer
router.patch('/:id/posponer', validar(posponerEsquema), (req, res, next) => {
  try {
    const notif = obtenerPropia(req.params.id, req.usuario.id);
    const ahoraStr = ahora(req);
    const hasta = sumarMinutos(ahoraStr, req.body.minutos);

    ejecutar(
      "UPDATE notificaciones SET estado = 'pospuesta', pospuestaHasta = ? WHERE id = ?",
      [hasta, notif.id]
    );
    ok(res, obtener('SELECT * FROM notificaciones WHERE id = ?', [notif.id]));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notificaciones/:id/silenciar
router.patch('/:id/silenciar', (req, res, next) => {
  try {
    const notif = obtenerPropia(req.params.id, req.usuario.id);
    ejecutar(
      "UPDATE notificaciones SET estado = 'silenciada', pospuestaHasta = NULL WHERE id = ?",
      [notif.id]
    );
    ok(res, obtener('SELECT * FROM notificaciones WHERE id = ?', [notif.id]));
  } catch (err) {
    next(err);
  }
});

// POST /api/notificaciones/:id/hecho
router.post('/:id/hecho', requerirRol('tecnico'), async (req, res, next) => {
  try {
    const notif = obtenerPropia(req.params.id, req.usuario.id);
    if (!notif.requiereHecho) {
      throw ApiError.validacion('Esta notificación no requiere acción de Hecho.');
    }

    const ahoraStr = ahora(req);
    await ejecutarAccionHecho(notif, req.usuario.id, ahoraStr);

    ejecutar(
      "UPDATE notificaciones SET estado = 'hecha', pospuestaHasta = NULL WHERE id = ?",
      [notif.id]
    );

    cerrarRelacionadas(
      {
        tipos: [notif.tipo],
        reservaId: notif.reservaId,
        salidaId: notif.salidaId,
        fechaSesion: notif.fechaSesion,
        estado: 'hecha'
      },
      ahoraStr
    );

    ok(res, obtener('SELECT * FROM notificaciones WHERE id = ?', [notif.id]));
  } catch (err) {
    next(err);
  }
});

export default router;
