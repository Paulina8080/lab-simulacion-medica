// src/modulos/auth/rutas.js
// Rutas de autenticación (Login, Registro público, Yo)

import { Router } from 'express';
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../../config.js';
import { obtener, ejecutar } from '../../db/index.js';
import { autenticar } from '../../middleware/autenticar.js';
import { validar } from '../../middleware/validar.js';
import { ApiError } from '../../utils/errores.js';
import { ok } from '../../utils/respuestas.js';
import { nuevoId } from '../../utils/ids.js';

const router = Router();

const loginEsquema = z.object({
  correo: z.string().email('Correo electrónico no válido'),
  password: z.string().min(1, 'La contraseña es requerida')
});

const registroEsquema = z.object({
  nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  correo: z.string().email('Correo electrónico no válido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  rol: z.enum(['docente', 'monitor'], {
    errorMap: () => ({ message: 'El registro público solo permite rol docente o monitor' })
  }),
  facultad: z.string().optional(),
  programa: z.string().optional(),
  cargo: z.string().optional(),
  telefono: z.string().optional()
});

// POST /api/auth/login
router.post('/login', validar(loginEsquema), (req, res, next) => {
  try {
    const { correo, password } = req.body;
    const usuario = obtener('SELECT * FROM usuarios WHERE correo = ?', [correo]);

    // Mensaje genérico para no revelar existencia de correo
    if (!usuario) {
      throw ApiError.noAutenticado('Credenciales incorrectas.');
    }

    const passwordValido = bcryptjs.compareSync(password, usuario.passwordHash);
    if (!passwordValido) {
      throw ApiError.noAutenticado('Credenciales incorrectas.');
    }

    if (usuario.estadoCuenta !== 'activa') {
      throw ApiError.cuentaNoActiva(usuario.estadoCuenta);
    }

    const token = jwt.sign(
      { sub: usuario.id, rol: usuario.rol },
      config.jwtSecreto,
      { expiresIn: config.jwtExpiraEn }
    );

    const { passwordHash: _, ...usuarioSeguro } = usuario;
    ok(res, { token, usuario: usuarioSeguro });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/registro
router.post('/registro', validar(registroEsquema), (req, res, next) => {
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
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pendiente')`,
      [
        id, nombre, correo, passwordHash,
        rol, facultad ?? null, programa ?? null,
        cargo ?? null, telefono ?? null
      ]
    );

    const usuario = obtener('SELECT id, nombre, correo, rol, facultad, programa, cargo, telefono, estadoCuenta FROM usuarios WHERE id = ?', [id]);
    ok(res, { usuario, mensaje: 'Cuenta creada exitosamente en estado pendiente de aprobación.' }, 201);
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/yo
router.get('/yo', autenticar, (req, res) => {
  ok(res, req.usuario);
});

export default router;
