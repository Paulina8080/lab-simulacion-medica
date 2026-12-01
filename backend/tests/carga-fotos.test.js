// tests/carga-fotos.test.js
// Pruebas de D2: carga masiva de inventario, plantilla CSV y fotos de equipos.

import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { migrar } from '../src/db/migrar.js';
import { sembrar } from '../src/db/sembrar.js';
import { cerrarDB, listar, obtener } from '../src/db/index.js';
import { crearApp } from '../src/app.js';

let servidor;
let urlBase;
let dbTempRuta;
let fotosTempDir;
let tokenTecnico;

async function peticion(ruta, opciones = {}) {
  const resp = await fetch(`${urlBase}${ruta}`, {
    method: opciones.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(opciones.headers || {}) },
    body: opciones.body ? JSON.stringify(opciones.body) : undefined
  });
  const data = await resp.json().catch(() => null);
  return { status: resp.status, data };
}

test.before(async () => {
  const sufijo = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  dbTempRuta = join(tmpdir(), `test-carga-fotos-${sufijo}.db`);
  fotosTempDir = join(tmpdir(), `test-fotos-${sufijo}`);
  process.env.DB_PATH = dbTempRuta;
  process.env.FOTOS_DIR = fotosTempDir;
  process.env.JWT_SECRET = 'secreto-de-prueba-super-seguro-y-largo';

  cerrarDB();
  migrar();
  await sembrar();

  const app = crearApp();
  await new Promise(resolve => {
    servidor = app.listen(0, () => {
      urlBase = `http://127.0.0.1:${servidor.address().port}`;
      resolve();
    });
  });

  tokenTecnico = (await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'tecnico@demo.local', password: 'Demo1234!' }
  })).data.data.token;
});

test.after(async () => {
  delete process.env.FOTOS_DIR;
  await new Promise(resolve => servidor.close(resolve));
  cerrarDB();
  for (const ext of ['', '-wal', '-shm']) {
    const f = `${dbTempRuta}${ext}`;
    if (existsSync(f)) rmSync(f, { force: true });
  }
  if (existsSync(fotosTempDir)) rmSync(fotosTempDir, { recursive: true, force: true });
});

test('19. Vista previa: 6 filas con 3 repetidas dan cantidadTotal=3 y no escriben nada', async () => {
  const antes = listar('SELECT id FROM equipos').length;

  const resp = await peticion('/api/equipos/carga-masiva/vista-previa', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      filas: [
        { numeroInventario: '99001', nombre: 'Torso Carga', descripcion: 'Desc' },
        { numeroInventario: '99001', nombre: '  tórso   carga  ' },
        { numeroInventario: '99001', nombre: 'TORSO CARGA' },
        { numeroInventario: '99002', nombre: 'Otro Equipo' },
        { numeroInventario: '99003', nombre: 'Tercer Equipo' },
        { numeroInventario: '99004', nombre: 'Cuarto Equipo' }
      ]
    }
  });
  assert.equal(resp.status, 200);
  const torso = resp.data.data.equipos.find(e => e.numeroInventario === '99001');
  assert.equal(torso.cantidadTotal, 3);
  assert.deepEqual(torso.filasOrigen, [1, 2, 3]);

  const despues = listar('SELECT id FROM equipos').length;
  assert.equal(despues, antes);
});

test('20. Columna cantidad tiene prioridad; nombre vacío da error solo en esa fila; N/A y SM se aceptan', async () => {
  const resp = await peticion('/api/equipos/carga-masiva/vista-previa', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      filas: [
        { numeroInventario: 'n/a', nombre: 'Equipo NA', cantidad: 5 },
        { numeroInventario: 'SM', nombre: 'Equipo SM', cantidad: 2 },
        { numeroInventario: '123', nombre: '' }
      ]
    }
  });
  assert.equal(resp.status, 200);
  assert.equal(resp.data.data.equipos.length, 2);
  assert.equal(resp.data.data.equipos[0].numeroInventario, 'N/A');
  assert.equal(resp.data.data.equipos[0].cantidadTotal, 5);
  assert.equal(resp.data.data.equipos[1].numeroInventario, 'SM');
  assert.equal(resp.data.data.errores.length, 1);
  assert.equal(resp.data.data.errores[0].fila, 3);
});

test('21. Subir dos veces con existentes=omitir no duplica; con sumar suma cantidadTotal', async () => {
  const payload = {
    filas: [{ numeroInventario: '777111', nombre: 'Equipo Idempotente', cantidad: 3 }],
    existentes: 'omitir'
  };

  const r1 = await peticion('/api/equipos/carga-masiva', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: payload
  });
  assert.equal(r1.status, 200);
  assert.equal(r1.data.data.aplicado, true);
  assert.equal(r1.data.data.resumen.equiposACrear, 1);

  // Segunda vez con omitir
  const r2 = await peticion('/api/equipos/carga-masiva', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: payload
  });
  assert.equal(r2.status, 200);
  assert.equal(r2.data.data.resumen.equiposExistentes, 1);
  let enDb = listar("SELECT * FROM equipos WHERE numeroInventario = '777111'");
  assert.equal(enDb.length, 1);
  assert.equal(enDb[0].cantidadTotal, 3);

  // Tercera vez con sumar
  const r3 = await peticion('/api/equipos/carga-masiva', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { ...payload, existentes: 'sumar' }
  });
  assert.equal(r3.status, 200);
  enDb = listar("SELECT * FROM equipos WHERE numeroInventario = '777111'");
  assert.equal(enDb[0].cantidadTotal, 6);
});

test('22. Foto: PNG válido se guarda y sirve público; texto con image/png da 400; >500KB da 413/400', async () => {
  // PNG mínimo válido (firma + bytes)
  const pngValido = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from('00000000IHDR', 'ascii')
  ]);

  const putOk = await fetch(`${urlBase}/api/equipos/eq-simman-3g/foto`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${tokenTecnico}`,
      'Content-Type': 'image/png'
    },
    body: pngValido
  });
  assert.equal(putOk.status, 200);
  const putJson = await putOk.json();
  assert.equal(putJson.data.fotoUrl, '/api/equipos/eq-simman-3g/foto');

  // GET público (sin token)
  const getPub = await fetch(`${urlBase}/api/equipos/eq-simman-3g/foto`);
  assert.equal(getPub.status, 200);
  assert.equal(getPub.headers.get('content-type'), 'image/png');

  // Archivo de texto disfrazado de image/png -> 400
  const putTexto = await fetch(`${urlBase}/api/equipos/eq-simman-3g/foto`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${tokenTecnico}`,
      'Content-Type': 'image/png'
    },
    body: Buffer.from('esto no es un png real')
  });
  assert.equal(putTexto.status, 400);

  // Archivo > 500 KB -> 413 o 400
  const grande = Buffer.alloc(510 * 1024, 0x41);
  const putGrande = await fetch(`${urlBase}/api/equipos/eq-simman-3g/foto`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${tokenTecnico}`,
      'Content-Type': 'image/png'
    },
    body: grande
  });
  assert.ok(putGrande.status === 413 || putGrande.status === 400);
});
