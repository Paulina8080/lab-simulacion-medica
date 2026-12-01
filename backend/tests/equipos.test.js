// tests/equipos.test.js
// Pruebas de D1: equipos, disponibilidad con salidas y métrica de uso.

import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { migrar } from '../src/db/migrar.js';
import { sembrar } from '../src/db/sembrar.js';
import { cerrarDB, ejecutar } from '../src/db/index.js';
import { fijarRelojDePrueba } from '../src/utils/reloj.js';
import { crearApp } from '../src/app.js';
import { cantidadDisponibleEquipo } from '../src/compartido/disponibilidad.js';

let servidor;
let urlBase;
let dbTempRuta;
let tokenTecnico;
let tokenDocente;

async function peticion(ruta, opciones = {}) {
  // opciones.reloj fija la hora del servidor solo durante esta petición
  if (opciones.reloj) fijarRelojDePrueba(opciones.reloj);
  const resp = await fetch(`${urlBase}${ruta}`, {
    method: opciones.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(opciones.headers || {}) },
    body: opciones.body ? JSON.stringify(opciones.body) : undefined
  });
  const data = await resp.json().catch(() => null);
  if (opciones.reloj) fijarRelojDePrueba(null);
  return { status: resp.status, data };
}

test.before(async () => {
  dbTempRuta = join(tmpdir(), `test-equipos-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  process.env.DB_PATH = dbTempRuta;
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

  const lTec = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'tecnico@demo.local', password: 'Demo1234!' }
  });
  tokenTecnico = lTec.data.data.token;

  const lDoc = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'docente@demo.local', password: 'Demo1234!' }
  });
  tokenDocente = lDoc.data.data.token;
});

test.after(async () => {
  await new Promise(resolve => servidor.close(resolve));
  cerrarDB();
  for (const ext of ['', '-wal', '-shm']) {
    const f = `${dbTempRuta}${ext}`;
    if (existsSync(f)) rmSync(f, { force: true });
  }
});

test('1. Crear equipo por cantidad, consultarlo y permitir numeroInventario repetido', async () => {
  const r1 = await peticion('/api/equipos', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      nombre: 'Maniquí de prueba A',
      numeroInventario: 'INV-DUP',
      control: 'cantidad',
      cantidadTotal: 5
    }
  });
  assert.equal(r1.status, 201);
  assert.equal(r1.data.data.numeroInventario, 'INV-DUP');

  const r2 = await peticion('/api/equipos', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      nombre: 'Maniquí de prueba B',
      numeroInventario: 'INV-DUP',
      control: 'cantidad',
      cantidadTotal: 3
    }
  });
  assert.equal(r2.status, 201);

  const get1 = await peticion(`/api/equipos/${r1.data.data.id}`, {
    headers: { Authorization: `Bearer ${tokenDocente}` }
  });
  assert.equal(get1.status, 200);
  assert.equal(get1.data.data.nombre, 'Maniquí de prueba A');
});

test('2. cantidadFueraDeServicio > cantidadTotal responde 400; docente recibe 403 al crear', async () => {
  const rMal = await peticion('/api/equipos', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      nombre: 'Inválido',
      control: 'cantidad',
      cantidadTotal: 2,
      cantidadFueraDeServicio: 3
    }
  });
  assert.equal(rMal.status, 400);
  assert.equal(rMal.data.error.codigo, 'VALIDACION');

  const rDoc = await peticion('/api/equipos', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenDocente}` },
    body: { nombre: 'No permitido' }
  });
  assert.equal(rDoc.status, 403);
  assert.equal(rDoc.data.error.codigo, 'SIN_PERMISO');
});

test('3. GET /api/equipos con franja descuenta confirmada y no rechazada, cancelada ni no_asistio', async () => {
  const creado = await peticion('/api/equipos', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { nombre: 'Equipo Franja Test', control: 'cantidad', cantidadTotal: 6 }
  });
  const eqId = creado.data.data.id;

  // Confirmada que se cruza (descuenta 2)
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado)
     VALUES ('res-f-conf', 'esp-111-microcirugia', '2026-12-01', '08:00', '10:00', 'usr-doc-001', 'usr-doc-001', 'confirmada')`
  );
  ejecutar(`INSERT INTO reserva_equipos (reservaId, equipoId, cantidad) VALUES ('res-f-conf', ?, 2)`, [eqId]);

  // Rechazada, cancelada y no_asistio (no deben descontar)
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado)
     VALUES
       ('res-f-rech', 'esp-111-microcirugia', '2026-12-01', '08:00', '10:00', 'usr-doc-001', 'usr-doc-001', 'rechazada'),
       ('res-f-canc', 'esp-111-microcirugia', '2026-12-01', '08:00', '10:00', 'usr-doc-001', 'usr-doc-001', 'cancelada')`
  );
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado, asistencia)
     VALUES ('res-f-noas', 'esp-111-microcirugia', '2026-12-01', '08:00', '10:00', 'usr-doc-001', 'usr-doc-001', 'confirmada', 'no_asistio')`
  );
  for (const rId of ['res-f-rech', 'res-f-canc', 'res-f-noas']) {
    ejecutar(`INSERT INTO reserva_equipos (reservaId, equipoId, cantidad) VALUES (?, ?, 3)`, [rId, eqId]);
  }

  const resp = await peticion('/api/equipos?q=Equipo%20Franja%20Test&fecha=2026-12-01&horaInicio=09:00&horaFin=11:00', {
    headers: { Authorization: `Bearer ${tokenDocente}` }
  });
  assert.equal(resp.status, 200);
  assert.equal(resp.data.data.length, 1);
  assert.equal(resp.data.data[0].cantidadDisponible, 4);
});

test('4. Salida fuera_de_sede baja disponibilidad en su ventana y salida de misma reserva no se cuenta dos veces', () => {
  ejecutar(
    `INSERT INTO equipos (id, nombre, control, cantidadTotal, cantidadFueraDeServicio, activo)
     VALUES ('eq-sal-disp', 'Equipo Salida Disp', 'cantidad', 5, 0, 1)`
  );

  // Préstamo sin reserva en ventana 2026-12-10 a 2026-12-12 (2 unidades fuera_de_sede)
  ejecutar(
    `INSERT INTO salidas_bienes (id, reservaId, origen, solicitanteId, estado, fechaSalida, fechaRegreso)
     VALUES ('sal-d-1', NULL, 'prestamo', 'usr-doc-001', 'fuera_de_sede', '2026-12-10', '2026-12-12')`
  );
  ejecutar(
    `INSERT INTO salidas_bienes_items (salidaId, equipoId, cantidad, descripcion, cantidadDevuelta)
     VALUES ('sal-d-1', 'eq-sal-disp', 2, 'Equipo Salida Disp', 0)`
  );

  assert.equal(cantidadDisponibleEquipo('eq-sal-disp', '2026-12-10', '08:00', '10:00'), 3);
  assert.equal(cantidadDisponibleEquipo('eq-sal-disp', '2026-12-11', '08:00', '10:00'), 3);
  assert.equal(cantidadDisponibleEquipo('eq-sal-disp', '2026-12-12', '08:00', '10:00'), 3);
  assert.equal(cantidadDisponibleEquipo('eq-sal-disp', '2026-12-13', '08:00', '10:00'), 5);

  // Salida asociada a una reserva de la misma fecha (2026-12-15): no debe descontarse dos veces
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado)
     VALUES ('res-d-misma', 'esp-111-microcirugia', '2026-12-15', '08:00', '10:00', 'usr-doc-001', 'usr-doc-001', 'confirmada')`
  );
  ejecutar(`INSERT INTO reserva_equipos (reservaId, equipoId, cantidad) VALUES ('res-d-misma', 'eq-sal-disp', 2)`);
  ejecutar(
    `INSERT INTO salidas_bienes (id, reservaId, origen, solicitanteId, estado, fechaSalida, fechaRegreso)
     VALUES ('sal-d-2', 'res-d-misma', 'reserva', 'usr-doc-001', 'fuera_de_sede', '2026-12-15', '2026-12-15')`
  );
  ejecutar(
    `INSERT INTO salidas_bienes_items (salidaId, equipoId, cantidad, descripcion, cantidadDevuelta)
     VALUES ('sal-d-2', 'eq-sal-disp', 2, 'Equipo Salida Disp', 0)`
  );

  // Solo descuenta los 2 de reserva_equipos -> 5 - 2 = 3 (no 1)
  assert.equal(cantidadDisponibleEquipo('eq-sal-disp', '2026-12-15', '08:30', '09:30'), 3);
});

test('5. Dar de baja un equipo con reserva futura confirmada responde 409', async () => {
  const creado = await peticion('/api/equipos', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { nombre: 'Equipo Con Reserva', control: 'unidad' }
  });
  const eqId = creado.data.data.id;

  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado)
     VALUES ('res-baja-1', 'esp-111-microcirugia', '2026-12-20', '08:00', '10:00', 'usr-doc-001', 'usr-doc-001', 'confirmada')`
  );
  ejecutar(`INSERT INTO reserva_equipos (reservaId, equipoId, cantidad) VALUES ('res-baja-1', ?, 1)`, [eqId]);

  const resp = await peticion(`/api/equipos/${eqId}`, {
    method: 'PATCH',
    reloj: '2026-12-01T10:00:00',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { activo: 0 }
  });
  assert.equal(resp.status, 409);
  assert.equal(resp.data.error.codigo, 'CONFLICTO');
  assert.ok(Array.isArray(resp.data.error.detalles));
  assert.equal(resp.data.error.detalles.length, 1);
});

test('6. mas-usados suma horas sin multiplicar por cantidad y efectivas excluyen ausencia', async () => {
  ejecutar(
    `INSERT INTO equipos (id, nombre, control, cantidadTotal, activo)
     VALUES ('eq-uso-1', 'Equipo Uso Medido', 'cantidad', 10, 1)`
  );
  // Reserva 1: 2h, 3 unidades, asistio, 12 estudiantes
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado, asistencia, estudiantes)
     VALUES ('res-uso-1', 'esp-111-microcirugia', '2026-11-10', '08:00', '10:00', 'usr-doc-001', 'usr-doc-001', 'confirmada', 'asistio', 12)`
  );
  ejecutar(`INSERT INTO reserva_equipos (reservaId, equipoId, cantidad) VALUES ('res-uso-1', 'eq-uso-1', 3)`);

  // Reserva 2: 1.5h, 2 unidades, no_asistio, 8 estudiantes
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado, asistencia, estudiantes)
     VALUES ('res-uso-2', 'esp-111-microcirugia', '2026-11-12', '10:00', '11:30', 'usr-doc-001', 'usr-doc-001', 'confirmada', 'no_asistio', 8)`
  );
  ejecutar(`INSERT INTO reserva_equipos (reservaId, equipoId, cantidad) VALUES ('res-uso-2', 'eq-uso-1', 2)`);

  const resp = await peticion('/api/equipos/mas-usados?desde=2026-11-01&hasta=2026-11-30', {
    headers: { Authorization: `Bearer ${tokenDocente}` }
  });
  assert.equal(resp.status, 200);
  const item = resp.data.data.find(x => x.equipoId === 'eq-uso-1');
  assert.ok(item);
  assert.equal(item.horasReservadas, 3.5);
  assert.equal(item.horasEfectivas, 2);
  assert.equal(item.veces, 2);
  assert.equal(item.estudiantes, 20);
});
