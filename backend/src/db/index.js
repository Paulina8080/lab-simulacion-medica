// src/db/index.js
// ÚNICO punto de acceso a SQLite. Ningún otro archivo importa node:sqlite directamente.

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

let _db = null;

/**
 * Devuelve la instancia singleton de la base de datos.
 * Crea el directorio data/ si no existe.
 */
export function obtenerDB() {
  if (_db) return _db;

  const ruta = process.env.DB_PATH || './data/reservas.db';
  mkdirSync(dirname(ruta), { recursive: true });

  _db = new DatabaseSync(ruta);

  // Activar llaves foráneas y WAL (mejora rendimiento de escrituras concurrentes)
  _db.exec('PRAGMA foreign_keys = ON;');
  _db.exec('PRAGMA journal_mode = WAL;');

  return _db;
}

/**
 * Devuelve una sola fila o undefined si no existe.
 * @param {string} sql
 * @param {any[]} params
 */
export function obtener(sql, params = []) {
  const db = obtenerDB();
  const stmt = db.prepare(sql);
  return stmt.get(...params);
}

/**
 * Devuelve todas las filas que coincidan.
 * @param {string} sql
 * @param {any[]} params
 */
export function listar(sql, params = []) {
  const db = obtenerDB();
  const stmt = db.prepare(sql);
  return stmt.all(...params);
}

/**
 * Ejecuta una instrucción DML (INSERT, UPDATE, DELETE).
 * Devuelve { changes, lastInsertRowid }.
 * @param {string} sql
 * @param {any[]} params
 */
export function ejecutar(sql, params = []) {
  const db = obtenerDB();
  const stmt = db.prepare(sql);
  return stmt.run(...params);
}

/**
 * Ejecuta una función dentro de una transacción.
 * Si fn lanza error, ejecuta ROLLBACK automáticamente.
 * @param {() => any} fn
 */
export function transaccion(fn) {
  const db = obtenerDB();
  db.exec('BEGIN');
  try {
    const resultado = fn();
    db.exec('COMMIT');
    return resultado;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

/**
 * Cierra la conexión (útil en tests para liberar el archivo).
 */
export function cerrarDB() {
  if (_db) {
    _db.close();
    _db = null;
  }
}
