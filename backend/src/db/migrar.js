// src/db/migrar.js
// Aplica las migraciones pendientes en orden alfabético.

import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { obtenerDB } from './index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CARPETA_MIGRACIONES = join(__dirname, 'migraciones');

export function migrar() {
  const db = obtenerDB();

  // Crear tabla de control de migraciones si no existe
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migraciones (
      nombre      TEXT PRIMARY KEY,
      aplicadaEn  TEXT NOT NULL
    )
  `);

  // Leer migraciones ya aplicadas
  const aplicadas = new Set(
    db.prepare('SELECT nombre FROM _migraciones').all().map(r => r.nombre)
  );

  // Leer archivos .sql en orden alfabético
  const archivos = readdirSync(CARPETA_MIGRACIONES)
    .filter(f => f.endsWith('.sql'))
    .sort();

  let contador = 0;
  for (const archivo of archivos) {
    if (aplicadas.has(archivo)) continue;

    const sql = readFileSync(join(CARPETA_MIGRACIONES, archivo), 'utf8');

    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.prepare('INSERT INTO _migraciones (nombre, aplicadaEn) VALUES (?, ?)').run(
        archivo,
        new Date().toISOString()
      );
      db.exec('COMMIT');
      console.log(`  ✓ Migración aplicada: ${archivo}`);
      contador++;
    } catch (err) {
      db.exec('ROLLBACK');
      throw new Error(`Error al aplicar migración ${archivo}: ${err.message}`);
    }
  }

  if (contador === 0) {
    console.log('  Sin migraciones pendientes.');
  } else {
    console.log(`  ${contador} migración(es) aplicada(s).`);
  }
}

// Punto de entrada cuando se ejecuta directamente: node src/db/migrar.js
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log('Aplicando migraciones...');
  migrar();
}
