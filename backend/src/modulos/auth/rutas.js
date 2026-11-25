// src/modulos/auth/rutas.js
// Rutas de autenticación (Login, Google, Registro público, Yo)

import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { config } from '../../config.js';
import { obtener, ejecutar } from '../../db/index.js';
import { autenticar } from '../../middleware/autenticar.js';
import { validar } from '../../middleware/validar.js';
import { ApiError } from '../../utils/errores.js';
import { ok } from '../../utils/respuestas.js';
import { nuevoId } from '../../utils/ids.js';

const router = Router();

let verificadorGoogle = null;

/**
 * Permite inyectar un verificador de tokens de Google en pruebas.
 * @param {((credential: string, clientId: string) => Promise<any>) | null} fn
 */
export function configurarVerificadorGoogle(fn) {
  verificadorGoogle = fn;
}

async function verificarTokenGooglePorDefecto(credential, clientId) {
  const cliente = new OAuth2Client(clientId);
  const ticket = await cliente.verifyIdToken({ idToken: credential, audience: clientId });
  return ticket.getPayload();
}

const googleEsquema = z.object({
  credential: z.string().min(1, 'El token de Google es requerido')
});

const actualizarPerfilEsquema = z
  .object({
    facultad: z.string().optional(),
    programa: z.string().optional(),
    telefono: z.string().optional(),
    cargo: z.string().optional()
  })
  .strict();

const loginEsquema = z.object({
  correo: z.string().email('Correo electrónico no válido'),
  password: z.string().min(1, 'La contraseña es requerida')
});

const registroEsquema = z.object({
  nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  correo: z.string().email('Correo electrónico no válido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  rol: z.enum(['docente'], {
    errorMap: () => ({ message: 'El registro público solo permite rol docente' })
  }),
  facultad: z.string().optional(),
  programa: z.string().optional(),
  cargo: z.string().optional(),
  telefono: z.string().optional()
});

// POST /api/auth/login
router.post('/login', validar(loginEsquema), (req, res, next) => {
  try {
    const habilitado =
      (process.env.LOGIN_PASSWORD_HABILITADO ?? String(config.loginPasswordHabilitado)).toLowerCase() !== 'false';
    if (!habilitado) {
      throw ApiError.sinPermiso('El inicio de sesión con contraseña está deshabilitado.');
    }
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

// POST /api/auth/google
router.post('/google', validar(googleEsquema), async (req, res, next) => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID ?? config.googleClientId;
    if (!clientId) {
      throw new ApiError(501, 'NO_IMPLEMENTADO', 'Inicio de sesión con Google sin configurar.');
    }

    const verificar = verificadorGoogle || verificarTokenGooglePorDefecto;
    let payload;
    try {
      payload = await verificar(req.body.credential, clientId);
    } catch {
      throw ApiError.noAutenticado('Token de Google inválido.');
    }

    const dominio = (process.env.GOOGLE_DOMINIO_PERMITIDO || config.googleDominioPermitido || 'udea.edu.co').toLowerCase();
    const correo = (payload?.email || '').toLowerCase();
    const dominioHd = payload?.hd ? String(payload.hd).toLowerCase() : null;

    if (
      payload?.email_verified !== true ||
      !correo.endsWith(`@${dominio}`) ||
      (dominioHd && dominioHd !== dominio)
    ) {
      throw ApiError.sinPermiso('Usa tu correo institucional');
    }

    const googleId = payload.sub;
    const fotoUrl = payload.picture ?? null;
    let usuario = obtener('SELECT * FROM usuarios WHERE googleId = ?', [googleId]);
    if (!usuario) {
      usuario = obtener('SELECT * FROM usuarios WHERE correo = ?', [correo]);
    }

    if (usuario) {
      ejecutar(
        `UPDATE usuarios
         SET googleId = COALESCE(googleId, ?),
             fotoUrl = COALESCE(?, fotoUrl),
             actualizadoEn = strftime('%Y-%m-%dT%H:%M:%SZ','now')
         WHERE id = ?`,
        [googleId, fotoUrl, usuario.id]
      );
      usuario = obtener('SELECT * FROM usuarios WHERE id = ?', [usuario.id]);
    } else {
      const id = nuevoId('usr');
      const passwordHash = bcryptjs.hashSync(randomBytes(32).toString('hex'), 10);
      const nombre = payload.name || correo.split('@')[0];

      ejecutar(
        `INSERT INTO usuarios
          (id, nombre, correo, passwordHash, rol, googleId, fotoUrl, estadoCuenta)
         VALUES (?, ?, ?, ?, 'docente', ?, ?, 'pendiente')`,
        [id, nombre, correo, passwordHash, googleId, fotoUrl]
      );
      usuario = obtener('SELECT * FROM usuarios WHERE id = ?', [id]);
    }

    if (usuario.estadoCuenta !== 'activa') {
      if (usuario.estadoCuenta === 'pendiente') {
        throw new ApiError(
          403,
          'CUENTA_NO_ACTIVA',
          'Tu cuenta quedó pendiente de aprobación por la coordinación'
        );
      }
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

// GET /api/auth/yo
router.get('/yo', autenticar, (req, res) => {
  ok(res, req.usuario);
});

// PATCH /api/auth/yo
router.patch('/yo', autenticar, validar(actualizarPerfilEsquema), (req, res, next) => {
  try {
    const camposPermitidos = ['facultad', 'programa', 'telefono', 'cargo'];
    const asignaciones = [];
    const valores = [];

    for (const campo of camposPermitidos) {
      if (req.body[campo] !== undefined) {
        asignaciones.push(`${campo} = ?`);
        valores.push(req.body[campo]);
      }
    }

    if (asignaciones.length > 0) {
      asignaciones.push("actualizadoEn = strftime('%Y-%m-%dT%H:%M:%SZ','now')");
      ejecutar(
        `UPDATE usuarios SET ${asignaciones.join(', ')} WHERE id = ?`,
        [...valores, req.usuario.id]
      );
    }

    const actualizado = obtener('SELECT * FROM usuarios WHERE id = ?', [req.usuario.id]);
    const { passwordHash: _, ...usuarioSeguro } = actualizado;
    ok(res, usuarioSeguro);
  } catch (err) {
    next(err);
  }
});

export default router;
