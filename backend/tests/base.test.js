// tests/base.test.js
// Pruebas mínimas con node:test según sección 11 de backend-paso1-base.md

import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { migrar } from '../src/db/migrar.js';
import { sembrar } from '../src/db/sembrar.js';
import { cerrarDB, obtenerDB, listar, ejecutar } from '../src/db/index.js';
import { crearApp } from '../src/app.js';

let servidor;
let urlBase;
let dbTempRuta;

test.before(async () => {
  dbTempRuta = join(tmpdir(), `test-reservas-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  process.env.DB_PATH = dbTempRuta;
  process.env.JWT_SECRET = 'secreto-de-prueba-super-seguro-y-largo';

  // Cerrar cualquier conexión previa y aplicar migraciones y semillas
  cerrarDB();
  migrar();
  await sembrar();

  // Iniciar servidor en puerto libre
  const app = crearApp();
  await new Promise(resolve => {
    servidor = app.listen(0, () => {
      const puerto = servidor.address().port;
      urlBase = `http://127.0.0.1:${puerto}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise(resolve => servidor.close(resolve));
  cerrarDB();
  for (const ext of ['', '-wal', '-shm']) {
    const f = `${dbTempRuta}${ext}`;
    if (existsSync(f)) rmSync(f, { force: true });
  }
});

// Helper para peticiones HTTP
async function peticion(ruta, opciones = {}) {
  const url = `${urlBase}${ruta}`;
  const cabeceras = { 'Content-Type': 'application/json', ...(opciones.headers || {}) };
  const resp = await fetch(url, {
    method: opciones.method || 'GET',
    headers: cabeceras,
    body: opciones.body ? JSON.stringify(opciones.body) : undefined
  });
  const data = await resp.json().catch(() => null);
  return { status: resp.status, data };
}

test('1. GET /api/salud responde ok', async () => {
  const { status, data } = await peticion('/api/salud');
  assert.equal(status, 200);
  assert.equal(data.ok, true);
  assert.equal(data.data.estado, 'ok');
  assert.ok(data.data.hora);
});

test('2. Login correcto con técnico semilla devuelve token y usuario sin passwordHash', async () => {
  const { status, data } = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'tecnico@demo.local', password: 'Demo1234!' }
  });
  assert.equal(status, 200);
  assert.equal(data.ok, true);
  assert.ok(data.data.token);
  assert.equal(data.data.usuario.correo, 'tecnico@demo.local');
  assert.equal(data.data.usuario.rol, 'tecnico');
  assert.equal(data.data.usuario.passwordHash, undefined);
});

test('3. Login con contraseña incorrecta responde 401', async () => {
  const { status, data } = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'tecnico@demo.local', password: 'PasswordMala!' }
  });
  assert.equal(status, 401);
  assert.equal(data.ok, false);
  assert.equal(data.error.codigo, 'NO_AUTENTICADO');
});

test('4. Login con cuenta pendiente responde 403 CUENTA_NO_ACTIVA', async () => {
  const { status, data } = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'docente.pendiente@demo.local', password: 'Demo1234!' }
  });
  assert.equal(status, 403);
  assert.equal(data.ok, false);
  assert.equal(data.error.codigo, 'CUENTA_NO_ACTIVA');
});

test('5. GET /api/auth/yo sin token responde 401, y con token devuelve el usuario', async () => {
  // Sin token
  const sinToken = await peticion('/api/auth/yo');
  assert.equal(sinToken.status, 401);
  assert.equal(sinToken.data.error.codigo, 'NO_AUTENTICADO');

  // Con token
  const login = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'tecnico@demo.local', password: 'Demo1234!' }
  });
  const token = login.data.data.token;

  const conToken = await peticion('/api/auth/yo', {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(conToken.status, 200);
  assert.equal(conToken.data.ok, true);
  assert.equal(conToken.data.data.correo, 'tecnico@demo.local');
  assert.equal(conToken.data.data.passwordHash, undefined);
});

test('6. Docente recibe 403 en GET /api/usuarios; Coordinación recibe la lista', async () => {
  // Docente
  const loginDocente = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'docente@demo.local', password: 'Demo1234!' }
  });
  const respDocente = await peticion('/api/usuarios', {
    headers: { Authorization: `Bearer ${loginDocente.data.data.token}` }
  });
  assert.equal(respDocente.status, 403);
  assert.equal(respDocente.data.error.codigo, 'SIN_PERMISO');

  // Coordinación
  const loginCoord = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'coordinacion@demo.local', password: 'Demo1234!' }
  });
  const respCoord = await peticion('/api/usuarios', {
    headers: { Authorization: `Bearer ${loginCoord.data.data.token}` }
  });
  assert.equal(respCoord.status, 200);
  assert.equal(respCoord.data.ok, true);
  assert.ok(Array.isArray(respCoord.data.data));
  assert.ok(respCoord.data.data.length >= 4);
});

test('7. POST /api/auth/registro crea cuenta pendiente solo para docente; con rol tecnico o monitor responde 400', async () => {
  // Rol técnico en registro público debe fallar con 400 VALIDACION
  const intentoTecnico = await peticion('/api/auth/registro', {
    method: 'POST',
    body: {
      nombre: 'Nuevo Tecnico',
      correo: 'nuevo.tecnico@demo.local',
      password: 'Password123!',
      rol: 'tecnico'
    }
  });
  assert.equal(intentoTecnico.status, 400);
  assert.equal(intentoTecnico.data.error.codigo, 'VALIDACION');

  // Rol monitor ya no existe y debe fallar con 400 VALIDACION
  const intentoMonitor = await peticion('/api/auth/registro', {
    method: 'POST',
    body: {
      nombre: 'Nuevo Monitor',
      correo: 'nuevo.monitor@demo.local',
      password: 'Password123!',
      rol: 'monitor'
    }
  });
  assert.equal(intentoMonitor.status, 400);
  assert.equal(intentoMonitor.data.error.codigo, 'VALIDACION');

  // Rol docente permitido, cuenta nace pendiente
  const registroDocente = await peticion('/api/auth/registro', {
    method: 'POST',
    body: {
      nombre: 'Nuevo Docente',
      correo: 'nuevo.docente@demo.local',
      password: 'Password123!',
      rol: 'docente'
    }
  });
  assert.equal(registroDocente.status, 201);
  assert.equal(registroDocente.data.ok, true);
  assert.equal(registroDocente.data.data.usuario.estadoCuenta, 'pendiente');
});

test('8. Registrar un correo repetido responde 409', async () => {
  const repetido = await peticion('/api/auth/registro', {
    method: 'POST',
    body: {
      nombre: 'Duplicado',
      correo: 'docente@demo.local', // Ya existe
      password: 'Password123!',
      rol: 'docente'
    }
  });
  assert.equal(repetido.status, 409);
  assert.equal(repetido.data.error.codigo, 'CONFLICTO');
});

test('9. Tras aprobar cuenta con PATCH /api/usuarios/:id/estado-cuenta, esa persona puede iniciar sesión', async () => {
  // Login de coordinación
  const loginCoord = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'coordinacion@demo.local', password: 'Demo1234!' }
  });
  const tokenCoord = loginCoord.data.data.token;

  // Aprobar a usr-doc-002
  const aprobacion = await peticion('/api/usuarios/usr-doc-002/estado-cuenta', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tokenCoord}` },
    body: { estadoCuenta: 'activa' }
  });
  assert.equal(aprobacion.status, 200);
  assert.equal(aprobacion.data.data.estadoCuenta, 'activa');

  // Ahora el docente pendiente puede iniciar sesión
  const loginDocente = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'docente.pendiente@demo.local', password: 'Demo1234!' }
  });
  assert.equal(loginDocente.status, 200);
  assert.equal(loginDocente.data.ok, true);
  assert.ok(loginDocente.data.data.token);
});

test('10. Todos los módulos están implementados: GET /api/espacios exige token y responde 200', async () => {
  const sinToken = await peticion('/api/espacios');
  assert.equal(sinToken.status, 401);

  const login = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'tecnico@demo.local', password: 'Demo1234!' }
  });
  const token = login.data.data.token;

  const resp = await peticion('/api/espacios', {
    headers: { Authorization: `Bearer ${token}` }
  });
  assert.equal(resp.status, 200);
  assert.equal(resp.data.ok, true);
});

test('11. La base tiene los 22 espacios y horaFin <= horaInicio es rechazada por CHECK', async () => {
  // 18 de Aforos_2026 + aula completa de 207 y de 210 + aulas de la Facultad y CEAPH
  const espacios = listar('SELECT id FROM espacios');
  assert.equal(espacios.length, 22);

  // Inserción con horaFin <= horaInicio debe violar el CHECK (horaFin > horaInicio)
  assert.throws(() => {
    ejecutar(
      `INSERT INTO reservas
        (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId)
       VALUES ('res-invalida', 'esp-111-microcirugia', '2026-10-30', '10:00', '09:00', 'usr-doc-001', 'usr-doc-001')`
    );
  }, /CHECK constraint failed/);
});
