// src/db/sembrar.js
// Ejecuta las semillas en orden. Pueden correrse más de una vez sin duplicar datos.

import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CARPETA_SEMILLAS = join(__dirname, 'semillas');

export async function sembrar() {
  const archivos = readdirSync(CARPETA_SEMILLAS)
    .filter(f => f.endsWith('.js'))
    .sort();

  for (const archivo of archivos) {
    const ruta = join(CARPETA_SEMILLAS, archivo);
    const url = pathToFileURL(ruta).href;
    const modulo = await import(`${url}?t=${Date.now()}`);
    await modulo.default();
    console.log(`  ✓ Semilla aplicada: ${archivo}`);
  }
}

// Punto de entrada cuando se ejecuta directamente
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log('Ejecutando semillas...');
  sembrar().then(() => {
    console.log('Semillas completadas.');
  }).catch(err => {
    console.error('Error en semillas:', err.message);
    process.exit(1);
  });
}
