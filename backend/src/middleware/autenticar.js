// src/middleware/autenticar.js
// Valida el token JWT y carga el usuario desde la base.
// Exige estadoCuenta = 'activa'.

import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { obtener } from '../db/index.js';
import { ApiError } from '../utils/errores.js';

export function autenticar(req, res, next) {
  try {
    const encabezado = req.headers['authorization'] || '';
    if (!encabezado.startsWith('Bearer ')) {
      throw ApiError.noAutenticado('Se requiere el encabezado Authorization: Bearer <token>.');
    }

    const token = encabezado.slice(7);
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecreto);
    } catch {
      throw ApiError.noAutenticado('Token inválido o expirado.');
    }

    const usuario = obtener('SELECT * FROM usuarios WHERE id = ?', [payload.sub]);
    if (!usuario) {
      throw ApiError.noAutenticado('El usuario del token ya no existe.');
    }
    if (usuario.estadoCuenta !== 'activa') {
      throw ApiError.cuentaNoActiva(usuario.estadoCuenta);
    }

    // Nunca exponer passwordHash hacia los controladores
    const { passwordHash: _, ...usuarioSeguro } = usuario;
    req.usuario = usuarioSeguro;
    next();
  } catch (err) {
    next(err);
  }
}
