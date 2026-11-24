// tests/google.test.js
// Pruebas de inicio de sesión con Google institucional y PATCH /api/auth/yo (Bloque 3).

import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import bcryptjs from 'bcryptjs';
import { migrar } from '../src/db/migrar.js';
import { sembrar } from '../src/db/sembrar.js';
import { cerrarDB, ejecutar, obtener } from '../src/db/index.js';
import { crearApp } from '../src/app.js';
import { configurarVerificadorGoogle } from '../src/modulos/auth/rutas.js';

let servidor;
let urlBase;
let dbTempRuta;
let tokenCoord;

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
  dbTempRuta = join(tmpdir(), `test-google-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  process.env.DB_PATH = dbTempRuta;
  process.env.JWT_SECRET = 'secreto-de-prueba-super-seguro-y-largo';
  process.env.GOOGLE_DOMINIO_PERMITIDO = 'udea.edu.co';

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

  const loginCoord = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'coordinacion@demo.local', password: 'Demo1234!' }
  });
  tokenCoord = loginCoord.data.data.token;
});

test.after(async () => {
  configurarVerificadorGoogle(null);
  delete process.env.GOOGLE_CLIENT_ID;
  await new Promise(resolve => servidor.close(resolve));
  cerrarDB();
  for (const ext of ['', '-wal', '-shm']) {
    const f = `${dbTempRuta}${ext}`;
    if (existsSync(f)) rmSync(f, { force: true });
  }
});

test('1. Sin GOOGLE_CLIENT_ID responde 501', async () => {
  delete process.env.GOOGLE_CLIENT_ID;
  const resp = await peticion('/api/auth/google', {
    method: 'POST',
    body: { credential: 'token-simulado' }
  });
  assert.equal(resp.status, 501);
  assert.equal(resp.data.error.codigo, 'NO_IMPLEMENTADO');
});

test('2. Correo de otro dominio recibe 403 SIN_PERMISO', async () => {
  process.env.GOOGLE_CLIENT_ID = 'client-id-prueba';
  configurarVerificadorGoogle(async () => ({
    sub: 'g-ext-1',
    email: 'persona@gmail.com',
    email_verified: true,
    name: 'Persona Externa'
  }));

  const resp = await peticion('/api/auth/google', {
    method: 'POST',
    body: { credential: 'token-simulado' }
  });
  assert.equal(resp.status, 403);
  assert.equal(resp.data.error.codigo, 'SIN_PERMISO');
});

test('3. Correo institucional crea cuenta pendiente (403 CUENTA_NO_ACTIVA) y tras aprobación entra con token', async () => {
  process.env.GOOGLE_CLIENT_ID = 'client-id-prueba';
  configurarVerificadorGoogle(async () => ({
    sub: 'g-udea-1',
    email: 'maria.torres@udea.edu.co',
    email_verified: true,
    hd: 'udea.edu.co',
    name: 'Dra. María Torres',
    picture: 'https://example.com/foto.jpg'
  }));

  // Primer intento: crea cuenta pendiente y responde 403 CUENTA_NO_ACTIVA
  const r1 = await peticion('/api/auth/google', {
    method: 'POST',
    body: { credential: 'token-simulado' }
  });
  assert.equal(r1.status, 403);
  assert.equal(r1.data.error.codigo, 'CUENTA_NO_ACTIVA');

  const creado = obtener('SELECT * FROM usuarios WHERE correo = ?', ['maria.torres@udea.edu.co']);
  assert.ok(creado);
  assert.equal(creado.estadoCuenta, 'pendiente');
  assert.equal(creado.rol, 'docente');
  assert.equal(creado.googleId, 'g-udea-1');

  // Coordinación aprueba la cuenta
  const apr = await peticion(`/api/usuarios/${creado.id}/estado-cuenta`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tokenCoord}` },
    body: { estadoCuenta: 'activa' }
  });
  assert.equal(apr.status, 200);

  // Segundo intento: entra y recibe token
  const r2 = await peticion('/api/auth/google', {
    method: 'POST',
    body: { credential: 'token-simulado' }
  });
  assert.equal(r2.status, 200);
  assert.equal(r2.data.ok, true);
  assert.ok(r2.data.data.token);
  assert.equal(r2.data.data.usuario.correo, 'maria.torres@udea.edu.co');
  assert.equal(r2.data.data.usuario.passwordHash, undefined);
});

test('4. Un técnico existente por correo se vincula con googleId y entra', async () => {
  process.env.GOOGLE_CLIENT_ID = 'client-id-prueba';
  const hash = bcryptjs.hashSync('Demo1234!', 10);
  ejecutar(
    `INSERT INTO usuarios (id, nombre, correo, passwordHash, rol, estadoCuenta)
     VALUES ('usr-tec-udea', 'Téc. Carlos', 'carlos.tec@udea.edu.co', ?, 'tecnico', 'activa')`,
    [hash]
  );

  configurarVerificadorGoogle(async () => ({
    sub: 'g-tec-1',
    email: 'carlos.tec@udea.edu.co',
    email_verified: true,
    hd: 'udea.edu.co',
    name: 'Téc. Carlos',
    picture: 'https://example.com/carlos.jpg'
  }));

  const resp = await peticion('/api/auth/google', {
    method: 'POST',
    body: { credential: 'token-simulado' }
  });
  assert.equal(resp.status, 200);
  assert.equal(resp.data.data.usuario.rol, 'tecnico');
  assert.equal(resp.data.data.usuario.googleId, 'g-tec-1');
});

test('5. PATCH /api/auth/yo actualiza teléfono y programa pero rechaza rol', async () => {
  const loginDoc = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'docente@demo.local', password: 'Demo1234!' }
  });
  const tokenDoc = loginDoc.data.data.token;

  const okResp = await peticion('/api/auth/yo', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tokenDoc}` },
    body: { telefono: '3001234567', programa: 'Enfermería' }
  });
  assert.equal(okResp.status, 200);
  assert.equal(okResp.data.data.telefono, '3001234567');
  assert.equal(okResp.data.data.programa, 'Enfermería');

  const rechazoRol = await peticion('/api/auth/yo', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tokenDoc}` },
    body: { rol: 'coordinacion' }
  });
  assert.equal(rechazoRol.status, 400);
  assert.equal(rechazoRol.data.error.codigo, 'VALIDACION');
});
