// src/db/reset.js
// Borra el archivo .db, aplica migraciones y ejecuta semillas desde cero.

import { rmSync, existsSync } from 'node:fs';
import { cerrarDB } from './index.js';
import { migrar } from './migrar.js';
import { sembrar } from './sembrar.js';

const ruta = process.env.DB_PATH || './data/reservas.db';

cerrarDB();

for (const ext of ['', '-wal', '-shm']) {
  const archivo = `${ruta}${ext}`;
  if (existsSync(archivo)) {
    rmSync(archivo);
    console.log(`  Eliminado: ${archivo}`);
  }
}

console.log('Aplicando migraciones...');
migrar();

console.log('Ejecutando semillas...');
await sembrar();

console.log('\n✓ Base de datos reiniciada correctamente.');
