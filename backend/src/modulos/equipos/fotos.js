// src/modulos/equipos/fotos.js
// Gestión de fotos de equipos (validación por firma binaria, guardado local y servicio público).

import { mkdirSync, writeFileSync, unlinkSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { obtener, ejecutar } from '../../db/index.js';
import { ApiError } from '../../utils/errores.js';

const EXTENSIONES = ['jpg', 'png', 'webp'];
const MIME_POR_EXT = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp'
};

function obtenerDirFotos() {
  const dir = process.env.FOTOS_DIR || './data/fotos-equipos';
  mkdirSync(dir, { recursive: true });
  return dir;
}

function detectarExtensionPorFirma(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'png';
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function borrarArchivosAnteriores(dir, equipoId) {
  for (const ext of EXTENSIONES) {
    const ruta = join(dir, `${equipoId}.${ext}`);
    if (existsSync(ruta)) {
      unlinkSync(ruta);
    }
  }
}

export function guardarFotoEquipo(equipoId, buffer, contentType) {
  const equipo = obtener('SELECT id FROM equipos WHERE id = ?', [equipoId]);
  if (!equipo) {
    throw ApiError.noEncontrado('El equipo');
  }

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw ApiError.validacion('No se recibió una imagen válida.');
  }
  if (buffer.length > 500 * 1024) {
    throw ApiError.validacion('La imagen supera el tamaño máximo de 500 KB.');
  }

  const ext = detectarExtensionPorFirma(buffer);
  if (!ext) {
    throw ApiError.validacion('El archivo no corresponde a una imagen JPEG, PNG o WebP válida.');
  }

  const mimeEsperado = MIME_POR_EXT[ext];
  if (contentType && !contentType.toLowerCase().includes(mimeEsperado)) {
    throw ApiError.validacion('La firma del archivo no coincide con el Content-Type declarado.');
  }

  const dir = obtenerDirFotos();
  borrarArchivosAnteriores(dir, equipoId);
  writeFileSync(join(dir, `${equipoId}.${ext}`), buffer);

  const fotoUrl = `/api/equipos/${equipoId}/foto`;
  ejecutar('UPDATE equipos SET fotoUrl = ? WHERE id = ?', [fotoUrl, equipoId]);
  return obtener('SELECT * FROM equipos WHERE id = ?', [equipoId]);
}

export function leerFotoEquipo(equipoId) {
  const equipo = obtener('SELECT id, fotoUrl FROM equipos WHERE id = ?', [equipoId]);
  if (!equipo || !equipo.fotoUrl) {
    throw ApiError.noEncontrado('La foto del equipo');
  }

  const dir = obtenerDirFotos();
  for (const ext of EXTENSIONES) {
    const ruta = join(dir, `${equipoId}.${ext}`);
    if (existsSync(ruta)) {
      return { buffer: readFileSync(ruta), mime: MIME_POR_EXT[ext] };
    }
  }

  throw ApiError.noEncontrado('La foto del equipo');
}

export function eliminarFotoEquipo(equipoId) {
  const equipo = obtener('SELECT id FROM equipos WHERE id = ?', [equipoId]);
  if (!equipo) {
    throw ApiError.noEncontrado('El equipo');
  }

  const dir = obtenerDirFotos();
  borrarArchivosAnteriores(dir, equipoId);
  ejecutar('UPDATE equipos SET fotoUrl = NULL WHERE id = ?', [equipoId]);
  return obtener('SELECT * FROM equipos WHERE id = ?', [equipoId]);
}
