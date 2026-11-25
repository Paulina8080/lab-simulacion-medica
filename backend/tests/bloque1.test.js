// tests/bloque1.test.js
// Pruebas unitarias para paginación, respuesta con meta y disponibilidad (Bloque 1).

import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { migrar } from '../src/db/migrar.js';
import { sembrar } from '../src/db/sembrar.js';
import { cerrarDB, ejecutar, obtener } from '../src/db/index.js';
import { paginacion } from '../src/utils/paginacion.js';
import { ok } from '../src/utils/respuestas.js';
import {
  cantidadDisponibleEquipo,
  reservasQueSeCruzan
} from '../src/compartido/disponibilidad.js';

let dbTempRuta;

test.before(async () => {
  dbTempRuta = join(tmpdir(), `test-bloque1-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  process.env.DB_PATH = dbTempRuta;
  cerrarDB();
  migrar();
  await sembrar();

  // Insertar equipo de prueba
  ejecutar(
    `INSERT INTO equipos (id, nombre, cantidadTotal, cantidadFueraDeServicio, activo)
     VALUES ('eq-test-1', 'Monitor multiparámetros', 5, 1, 1)`
  );

  // Insertar reserva confirmada de 08:00 a 11:00 en esp-111-microcirugia
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado)
     VALUES ('res-base-1', 'esp-111-microcirugia', '2026-11-25', '08:00', '11:00', 'usr-doc-001', 'usr-doc-001', 'confirmada')`
  );
  ejecutar(
    `INSERT INTO reserva_espacios (reservaId, espacioId) VALUES ('res-base-1', 'esp-111-microcirugia')`
  );
  ejecutar(
    `INSERT INTO reserva_equipos (reservaId, equipoId, cantidad) VALUES ('res-base-1', 'eq-test-1', 2)`
  );

  // Reserva cancelada y reserva no_asistio que NO deben contar
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado)
     VALUES ('res-canc-1', 'esp-111-microcirugia', '2026-11-25', '08:00', '11:00', 'usr-doc-001', 'usr-doc-001', 'cancelada')`
  );
  ejecutar(
    `INSERT INTO reserva_espacios (reservaId, espacioId) VALUES ('res-canc-1', 'esp-111-microcirugia')`
  );
  ejecutar(
    `INSERT INTO reserva_equipos (reservaId, equipoId, cantidad) VALUES ('res-canc-1', 'eq-test-1', 2)`
  );

  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado, asistencia)
     VALUES ('res-noasist-1', 'esp-111-microcirugia', '2026-11-25', '08:00', '11:00', 'usr-doc-001', 'usr-doc-001', 'confirmada', 'no_asistio')`
  );
  ejecutar(
    `INSERT INTO reserva_espacios (reservaId, espacioId) VALUES ('res-noasist-1', 'esp-111-microcirugia')`
  );
  ejecutar(
    `INSERT INTO reserva_equipos (reservaId, equipoId, cantidad) VALUES ('res-noasist-1', 'eq-test-1', 2)`
  );
});

test.after(() => {
  cerrarDB();
  for (const ext of ['', '-wal', '-shm']) {
    const f = `${dbTempRuta}${ext}`;
    if (existsSync(f)) rmSync(f, { force: true });
  }
});

test('paginacion(req) usa defaults y respeta máximo 100', () => {
  assert.deepEqual(paginacion({ query: {} }), {
    pagina: 1,
    porPagina: 20,
    limite: 20,
    desplazamiento: 0
  });

  assert.deepEqual(paginacion({ query: { pagina: '3', porPagina: '150' } }), {
    pagina: 3,
    porPagina: 100,
    limite: 100,
    desplazamiento: 200
  });
});

test('ok(res, data, status, meta) incluye meta cuando se pasa y lo omite si no', () => {
  let capturado;
  const resMock = {
    status(code) {
      capturado = { code };
      return {
        json(body) {
          capturado.body = body;
        }
      };
    }
  };

  ok(resMock, [1, 2], 200, { total: 10, pagina: 1, porPagina: 2 });
  assert.equal(capturado.code, 200);
  assert.deepEqual(capturado.body, {
    ok: true,
    data: [1, 2],
    meta: { total: 10, pagina: 1, porPagina: 2 }
  });

  ok(resMock, { id: 1 });
  assert.deepEqual(capturado.body, { ok: true, data: { id: 1 } });
});

test('configuracion tiene tiempoMontajeMin = 15', () => {
  const cfg = obtener("SELECT valor FROM configuracion WHERE clave = 'tiempoMontajeMin'");
  assert.equal(cfg.valor, '15');
});

test('cantidadDisponibleEquipo descuenta fuera de servicio y reservas activas que se cruzan', () => {
  // Total 5 - 1 fuera de servicio - 2 en res-base-1 (08:00-11:00) = 2
  assert.equal(cantidadDisponibleEquipo('eq-test-1', '2026-11-25', '09:00', '10:00'), 2);
  // Sin cruce de horario = 4
  assert.equal(cantidadDisponibleEquipo('eq-test-1', '2026-11-25', '11:00', '12:00'), 4);
  // Excluyendo res-base-1 = 4
  assert.equal(
    cantidadDisponibleEquipo('eq-test-1', '2026-11-25', '09:00', '10:00', { excluirReservaId: 'res-base-1' }),
    4
  );
});

test('reservasQueSeCruzan cumple los 5 casos de la tabla (08:00-11:00, montaje 15)', () => {
  const espacioIds = ['esp-111-microcirugia'];
  const fecha = '2026-11-25';

  // 1) 10:00 a 12:00 -> choque con puedeEmpezarDesde = 11:15
  const c1 = reservasQueSeCruzan({ espacioIds, fecha, horaInicio: '10:00', horaFin: '12:00' });
  assert.equal(c1.length, 1);
  assert.equal(c1[0].tipo, 'choque');
  assert.equal(c1[0].puedeEmpezarDesde, '11:15');

  // 2) 11:00 a 13:00 -> montaje con puedeEmpezarDesde = 11:15
  const c2 = reservasQueSeCruzan({ espacioIds, fecha, horaInicio: '11:00', horaFin: '13:00' });
  assert.equal(c2.length, 1);
  assert.equal(c2[0].tipo, 'montaje');
  assert.equal(c2[0].puedeEmpezarDesde, '11:15');

  // 3) 11:15 a 13:00 -> sin conflicto
  const c3 = reservasQueSeCruzan({ espacioIds, fecha, horaInicio: '11:15', horaFin: '13:00' });
  assert.equal(c3.length, 0);

  // 4) 06:00 a 07:45 -> sin conflicto
  const c4 = reservasQueSeCruzan({ espacioIds, fecha, horaInicio: '06:00', horaFin: '07:45' });
  assert.equal(c4.length, 0);

  // 5) 06:00 a 07:50 -> montaje
  const c5 = reservasQueSeCruzan({ espacioIds, fecha, horaInicio: '06:00', horaFin: '07:50' });
  assert.equal(c5.length, 1);
  assert.equal(c5[0].tipo, 'montaje');
  assert.equal(c5[0].puedeEmpezarDesde, null);
});
