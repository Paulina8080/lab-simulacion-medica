// src/modulos/usuarios/rutas.js
// Rutas de administración de usuarios (Coordinación y consulta propia)

import { Router } from 'express';
import bcryptjs from 'bcryptjs';
import { z } from 'zod';
import { obtener, listar, ejecutar } from '../../db/index.js';
import { autenticar } from '../../middleware/autenticar.js';
import { requerirRol } from '../../middleware/requerirRol.js';
import { validar } from '../../middleware/validar.js';
import { ApiError } from '../../utils/errores.js';
import { ok } from '../../utils/respuestas.js';
import { nuevoId } from '../../utils/ids.js';

const router = Router();

const crearUsuarioEsquema = z.object({
  nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  correo: z.string().email('Correo electrónico no válido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  rol: z.enum(['docente', 'tecnico', 'coordinacion'], {
    errorMap: () => ({ message: 'El rol debe ser docente, tecnico o coordinacion' })
  }),
  facultad: z.string().optional(),
  programa: z.string().optional(),
  cargo: z.string().optional(),
  telefono: z.string().optional()
});

const cambiarEstadoEsquema = z.object({
  estadoCuenta: z.enum(['activa', 'rechazada', 'inactiva'], {
    errorMap: () => ({ message: 'El estado debe ser activa, rechazada o inactiva' })
  })
});

// GET /api/usuarios - Solo Coordinación. Filtros opcionales: rol, estadoCuenta
router.get('/', autenticar, requerirRol('coordinacion'), (req, res, next) => {
  try {
    const { rol, estadoCuenta } = req.query;
    let sql = 'SELECT id, nombre, correo, rol, facultad, programa, cargo, telefono, estadoCuenta, creadoEn, actualizadoEn FROM usuarios WHERE 1=1';
    const params = [];

    if (rol) {
      sql += ' AND rol = ?';
      params.push(rol);
    }
    if (estadoCuenta) {
      sql += ' AND estadoCuenta = ?';
      params.push(estadoCuenta);
    }

    sql += ' ORDER BY creadoEn DESC';
    const usuarios = listar(sql, params);
    ok(res, usuarios);
  } catch (err) {
    next(err);
  }
});

// GET /api/usuarios/:id - Coordinación o el propio usuario
router.get('/:id', autenticar, (req, res, next) => {
  try {
    const { id } = req.params;
    if (req.usuario.rol !== 'coordinacion' && req.usuario.id !== id) {
      throw ApiError.sinPermiso('No puedes ver la información de otros usuarios.');
    }

    const usuario = obtener(
      'SELECT id, nombre, correo, rol, facultad, programa, cargo, telefono, estadoCuenta, creadoEn, actualizadoEn FROM usuarios WHERE id = ?',
      [id]
    );

    if (!usuario) {
      throw ApiError.noEncontrado('El usuario');
    }

    ok(res, usuario);
  } catch (err) {
    next(err);
  }
});

// POST /api/usuarios - Coordinación crea una cuenta activa de cualquier rol
router.post('/', autenticar, requerirRol('coordinacion'), validar(crearUsuarioEsquema), (req, res, next) => {
  try {
    const { nombre, correo, password, rol, facultad, programa, cargo, telefono } = req.body;

    const existe = obtener('SELECT id FROM usuarios WHERE correo = ?', [correo]);
    if (existe) {
      throw ApiError.conflicto('Ya existe un usuario registrado con este correo.');
    }

    const id = nuevoId('usr');
    const passwordHash = bcryptjs.hashSync(password, 10);

    ejecutar(
      `INSERT INTO usuarios
        (id, nombre, correo, passwordHash, rol, facultad, programa, cargo, telefono, estadoCuenta)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'activa')`,
      [
        id, nombre, correo, passwordHash,
        rol, facultad ?? null, programa ?? null,
        cargo ?? null, telefono ?? null
      ]
    );

    const usuario = obtener(
      'SELECT id, nombre, correo, rol, facultad, programa, cargo, telefono, estadoCuenta FROM usuarios WHERE id = ?',
      [id]
    );

    ok(res, usuario, 201);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/usuarios/:id/estado-cuenta - Coordinación aprueba/rechaza/inactiva
router.patch('/:id/estado-cuenta', autenticar, requerirRol('coordinacion'), validar(cambiarEstadoEsquema), (req, res, next) => {
  try {
    const { id } = req.params;
    const { estadoCuenta } = req.body;

    const usuario = obtener('SELECT id, rol, estadoCuenta FROM usuarios WHERE id = ?', [id]);
    if (!usuario) {
      throw ApiError.noEncontrado('El usuario');
    }

    // La coordinación no puede inactivarse a sí misma
    if (id === req.usuario.id && (estadoCuenta === 'inactiva' || estadoCuenta === 'rechazada')) {
      throw ApiError.sinPermiso('No puedes inactivar o rechazar tu propia cuenta de coordinación.');
    }

    ejecutar(
      "UPDATE usuarios SET estadoCuenta = ?, actualizadoEn = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?",
      [estadoCuenta, id]
    );

    const actualizado = obtener(
      'SELECT id, nombre, correo, rol, facultad, programa, cargo, telefono, estadoCuenta, actualizadoEn FROM usuarios WHERE id = ?',
      [id]
    );

    ok(res, actualizado);
  } catch (err) {
    next(err);
  }
});

export default router;
