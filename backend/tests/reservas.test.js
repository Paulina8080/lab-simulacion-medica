// tests/reservas.test.js
// Pruebas del módulo de reservas (parte 1): creación, lectura y reglas de negocio.

import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import bcryptjs from 'bcryptjs';
import { migrar } from '../src/db/migrar.js';
import { sembrar } from '../src/db/sembrar.js';
import { cerrarDB, ejecutar, listar, obtener } from '../src/db/index.js';
import { fijarRelojDePrueba } from '../src/utils/reloj.js';
import { crearApp } from '../src/app.js';
import { cantidadDisponibleEquipo } from '../src/compartido/disponibilidad.js';

let servidor;
let urlBase;
let dbTempRuta;
let tokenTecnico;
let tokenCoord;
let tokenDocente;
let tokenOtro;

const RELOJ = '2026-03-02T08:00:00'; // "hoy" de las pruebas: lunes 2 de marzo de 2026

/** Fecha 'YYYY-MM-DD' a n días de RELOJ (cada prueba usa fechas propias para no cruzarse). */
function dia(n) {
  const d = new Date('2026-03-02T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function peticion(ruta, { method = 'GET', body, token } = {}) {
  const resp = await fetch(`${urlBase}${ruta}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await resp.json().catch(() => null);
  return { status: resp.status, data };
}

const reservar = (body, token = tokenDocente) => peticion('/api/reservas', { method: 'POST', body, token });

/** Cuerpo válido por defecto; cada prueba lo ajusta. */
function cuerpo(extra = {}) {
  return {
    practicaId: 'pr-t-1',
    espacioId: 'esp-207-m1',
    fecha: dia(20),
    horaInicio: '08:00',
    horaFin: '10:00',
    estudiantes: 8,
    ...extra
  };
}

const camposError = (r) => (r.data?.error?.detalles ?? []).map((d) => d.campo);
const mensajes = (r) => (r.data?.error?.detalles ?? []).map((d) => d.mensaje).join(' | ');
const JUSTIFICACION = 'Grupo ampliado por dos cohortes que comparten la misma práctica.';

async function token(correo) {
  const r = await peticion('/api/auth/login', { method: 'POST', body: { correo, password: 'Demo1234!' } });
  return r.data.data.token;
}

test.before(async () => {
  fijarRelojDePrueba(RELOJ);
  dbTempRuta = join(tmpdir(), `test-reservas-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  process.env.DB_PATH = dbTempRuta;
  process.env.JWT_SECRET = 'secreto-de-prueba-super-seguro-y-largo';

  cerrarDB();
  migrar();
  await sembrar();

  const hash = bcryptjs.hashSync('Demo1234!', 10);
  ejecutar(
    `INSERT INTO usuarios (id, nombre, correo, passwordHash, rol, estadoCuenta)
     VALUES ('usr-doc-otro', 'Otro Docente', 'otro@demo.local', ?, 'docente', 'activa')`,
    [hash]
  );

  // Aulas completas de 207 y 210 (la semilla real solo trae los módulos)
  ejecutar(
    `INSERT INTO espacios (id, nombre, aula, zona, capacidad, esModulo)
     VALUES ('esp-207', 'Aula 207 completa', '207', 'Piso 2', 32, 0),
            ('esp-210', 'Aula 210 completa', '210', 'Piso 2', 24, 0)`
  );

  // Equipos de prueba
  ejecutar(
    `INSERT INTO equipos (id, nombre, cantidadTotal, cantidadFueraDeServicio) VALUES
       ('eq-t-rcp', 'Torso RCP de prueba', 4, 0),
       ('eq-t-dea', 'DEA de prueba', 3, 0),
       ('eq-t-roto', 'Equipo roto de prueba', 1, 1)`
  );
  // pr-t-1: 1 RCP por cada 2 estudiantes (como calcularRecursos del front) y 1 DEA fijo
  ejecutar(
    `INSERT INTO practicas (id, nombre, duracionMin, maxEstudiantes) VALUES
       ('pr-t-1', 'RCP de prueba', 120, 14),
       ('pr-t-2', 'Práctica sin equipos', 120, 14),
       ('pr-t-roto', 'Práctica con equipo roto', 120, 14)`
  );
  ejecutar(
    `INSERT INTO practica_equipos (practicaId, equipoId, cantidad, estudiantesPorUnidad) VALUES
       ('pr-t-1', 'eq-t-rcp', 1, 2),
       ('pr-t-1', 'eq-t-dea', 1, NULL),
       ('pr-t-roto', 'eq-t-roto', 1, NULL)`
  );

  const app = crearApp();
  await new Promise((resolve) => {
    servidor = app.listen(0, () => {
      urlBase = `http://127.0.0.1:${servidor.address().port}`;
      resolve();
    });
  });

  tokenTecnico = await token('tecnico@demo.local');
  tokenCoord = await token('coordinacion@demo.local');
  tokenDocente = await token('docente@demo.local');
  tokenOtro = await token('otro@demo.local');
});

test.after(async () => {
  await new Promise((resolve) => servidor.close(resolve));
  cerrarDB();
  for (const ext of ['', '-wal', '-shm']) {
    const f = `${dbTempRuta}${ext}`;
    if (existsSync(f)) rmSync(f, { force: true });
  }
});

/* ------------------------------------------------------------------ */

test('1. El docente crea una reserva: queda pendiente, con sesión, historial y aviso a los técnicos', async () => {
  const r = await reservar(cuerpo({ fecha: dia(5), estaciones: 2, observaciones: 'Rotación en parejas' }));
  assert.equal(r.status, 201);
  const res = r.data.data;
  assert.equal(res.estado, 'pendiente');
  assert.equal(res.docenteId, 'usr-doc-001');
  assert.equal(res.estaciones, 2);
  assert.equal(res.excedeMaximo, false);
  assert.deepEqual(res.espaciosUnidos, []);
  assert.equal(res.sesiones.length, 1);
  assert.equal(res.sesiones[0].fecha, dia(5));
  assert.equal(res.sesiones[0].estado, 'pendiente');
  assert.equal(res.sesiones[0].estadoMontaje, 'pendiente_montaje');
  assert.equal(res.historial.length, 1);
  assert.equal(res.historial[0].accion, 'Solicitud creada');

  const notifs = listar(
    "SELECT * FROM notificaciones WHERE reservaId = ? AND tipo = 'reserva_por_autorizar'",
    [res.id]
  );
  assert.ok(notifs.length >= 1);
  assert.ok(notifs.every((n) => n.requiereHecho === 1));
});

test('2. Montaje fijo de 15 min: 12:00 choca con la reserva que termina a las 12:00; 12:15 sí cabe', async () => {
  const f = dia(6);
  assert.equal((await reservar(cuerpo({ fecha: f, horaInicio: '10:00', horaFin: '12:00' }))).status, 201);

  const pegada = await reservar(cuerpo({ fecha: f, horaInicio: '12:00', horaFin: '13:30', estudiantes: 4 }));
  assert.equal(pegada.status, 409);
  assert.match(mensajes(pegada), /tiempo de montaje/);
  assert.match(mensajes(pegada), /12:15/);

  const justa = await reservar(cuerpo({ fecha: f, horaInicio: '12:15', horaFin: '13:30', estudiantes: 4 }));
  assert.equal(justa.status, 201);

  // Choque directo y montaje antes de la siguiente
  const choque = await reservar(cuerpo({ fecha: f, horaInicio: '11:00', horaFin: '12:30', estudiantes: 4 }));
  assert.equal(choque.status, 409);
  assert.match(mensajes(choque), /ya está reservado/);
  const antes = await reservar(cuerpo({ fecha: f, horaInicio: '08:00', horaFin: '09:50', estudiantes: 4 }));
  assert.equal(antes.status, 409);
  assert.match(mensajes(antes), /reserva siguiente empieza a las 10:00/);
});

test('3. El aforo es solo un aviso: 10 estudiantes en un módulo de 8 se aceptan con advertencia', async () => {
  const r = await reservar(cuerpo({ fecha: dia(7), estudiantes: 10, practicaId: 'pr-t-2' }));
  assert.equal(r.status, 201);
  assert.ok(r.data.meta.advertencias.some((a) => /superan el aforo \(8\)/.test(a)));
  assert.equal(r.data.data.excedeMaximo, false);
});

test('4. Módulos unidos: del mismo aula sí; de otra aula o sin ser módulos, no', async () => {
  const ok = await reservar(cuerpo({ fecha: dia(8), espaciosUnidos: ['esp-207-m2'], estudiantes: 10, practicaId: 'pr-t-2' }));
  assert.equal(ok.status, 201);
  assert.deepEqual(ok.data.data.espaciosUnidos, ['esp-207-m2']);
  // La advertencia de aforo ya no aparece: 8 + 8 = 16 >= 10
  assert.ok(!ok.data.meta.advertencias.some((a) => /aforo/.test(a)));
  const filas = listar('SELECT espacioId FROM reserva_espacios WHERE reservaId = ? ORDER BY espacioId', [ok.data.data.id]);
  assert.deepEqual(filas.map((x) => x.espacioId), ['esp-207-m1', 'esp-207-m2']);

  const otraAula = await reservar(cuerpo({ fecha: dia(9), espaciosUnidos: ['esp-210-m1'], practicaId: 'pr-t-2' }));
  assert.equal(otraAula.status, 400);
  assert.ok(camposError(otraAula).includes('espaciosUnidos'));
  assert.match(mensajes(otraAula), /Solo se pueden unir módulos del mismo aula/);

  const noModulo = await reservar(cuerpo({ fecha: dia(9), espacioId: 'esp-307-quirofano', espaciosUnidos: ['esp-307-sectra'], practicaId: 'pr-t-2' }));
  assert.equal(noModulo.status, 400);
  assert.ok(camposError(noModulo).includes('espaciosUnidos'));

  // Unir un módulo ocupado en esa franja bloquea la reserva
  const ocupado = await reservar(cuerpo({ fecha: dia(8), espacioId: 'esp-207-m3', espaciosUnidos: ['esp-207-m2'], horaInicio: '09:00', horaFin: '11:00', estudiantes: 4, practicaId: 'pr-t-2' }));
  assert.equal(ocupado.status, 409);
});

test('5. Cupo estándar: se puede superar con justificación de 15 a 500 caracteres, hasta 60, y queda pendiente', async () => {
  const sin = await reservar(cuerpo({ fecha: dia(10), estudiantes: 20, practicaId: 'pr-t-2' }));
  assert.equal(sin.status, 400);
  assert.ok(camposError(sin).includes('justificacionExceso'));

  const corta = await reservar(cuerpo({ fecha: dia(10), estudiantes: 20, practicaId: 'pr-t-2', justificacionExceso: 'muy corta' }));
  assert.equal(corta.status, 400);
  assert.ok(camposError(corta).includes('justificacionExceso'));

  const larga = await reservar(cuerpo({ fecha: dia(10), estudiantes: 20, practicaId: 'pr-t-2', justificacionExceso: 'x'.repeat(501) }));
  assert.equal(larga.status, 400);
  assert.ok(camposError(larga).includes('justificacionExceso'));

  const tope = await reservar(cuerpo({ fecha: dia(10), estudiantes: 61, practicaId: 'pr-t-2', justificacionExceso: JUSTIFICACION }));
  assert.equal(tope.status, 400);
  assert.ok(camposError(tope).includes('estudiantes'));

  const bien = await reservar(cuerpo({ fecha: dia(10), estudiantes: 60, practicaId: 'pr-t-2', justificacionExceso: JUSTIFICACION }));
  assert.equal(bien.status, 201);
  assert.equal(bien.data.data.estado, 'pendiente');
  assert.equal(bien.data.data.excedeMaximo, true);
  assert.equal(bien.data.data.justificacionExceso, JUSTIFICACION);

  // Sin exceso la justificación se descarta
  const noExcede = await reservar(cuerpo({ fecha: dia(11), estudiantes: 4, practicaId: 'pr-t-2', justificacionExceso: JUSTIFICACION }));
  assert.equal(noExcede.status, 201);
  assert.equal(noExcede.data.data.excedeMaximo, false);
  assert.equal(noExcede.data.data.justificacionExceso, null);
});

test('6. Equipos: dentro del cupo faltar es error; al exceder el cupo no bloquea y queda en faltantesEquipos', async () => {
  const f = dia(12);
  // 8 estudiantes -> 4 torsos (4 en total): alcanza
  const primera = await reservar(cuerpo({ fecha: f, espacioId: 'esp-207-m1', horaInicio: '08:00', horaFin: '10:00', estudiantes: 8 }));
  assert.equal(primera.status, 201);
  const equipos1 = primera.data.data.equipos.find((e) => e.equipoId === 'eq-t-rcp');
  assert.equal(equipos1.cantidad, 4);

  // Misma franja en otro espacio: ya no quedan torsos y está dentro del cupo -> error
  const sinTorsos = await reservar(cuerpo({ fecha: f, espacioId: 'esp-210-m1', estudiantes: 4 }));
  assert.equal(sinTorsos.status, 409);
  assert.match(mensajes(sinTorsos), /Se necesitan 2 unidades de Torso RCP de prueba; solo hay 0 libres/);
  assert.ok(camposError(sinTorsos).includes('estudiantes'));

  // Excede el cupo: no se bloquea, el técnico decide
  const f2 = dia(13);
  const excede = await reservar(cuerpo({ fecha: f2, estudiantes: 20, justificacionExceso: JUSTIFICACION }));
  assert.equal(excede.status, 201);
  const res = excede.data.data;
  assert.equal(res.estado, 'pendiente');
  assert.equal(res.excedeMaximo, true);
  assert.equal(res.informarFaltantes, true);
  assert.deepEqual(res.faltantesEquipos, [
    { equipoId: 'eq-t-rcp', nombre: 'Torso RCP de prueba', necesarias: 10, libres: 4 }
  ]);
  assert.ok(excede.data.meta.advertencias.some((a) => /podrían faltar algunos equipos/.test(a)));
  // Solo se reservan las unidades libres
  assert.equal(res.equipos.find((e) => e.equipoId === 'eq-t-rcp').cantidad, 4);
});

test('7. Estaciones: informativas, de 1 a 10 y sin superar a los estudiantes; no multiplican los equipos', async () => {
  const cero = await reservar(cuerpo({ fecha: dia(14), estaciones: 0 }));
  assert.equal(cero.status, 400);
  assert.ok(camposError(cero).includes('estaciones'));

  const once = await reservar(cuerpo({ fecha: dia(14), estaciones: 11, estudiantes: 14 }));
  assert.equal(once.status, 400);
  assert.match(mensajes(once), /máximo 10 estaciones/);

  const demas = await reservar(cuerpo({ fecha: dia(14), estaciones: 5, estudiantes: 4 }));
  assert.equal(demas.status, 400);
  assert.match(mensajes(demas), /no pueden superar el número de estudiantes/);

  const decimal = await reservar(cuerpo({ fecha: dia(14), estaciones: 2.5 }));
  assert.equal(decimal.status, 400);

  // 4 estaciones con 8 estudiantes: se siguen necesitando 4 torsos (no 16)
  const ok = await reservar(cuerpo({ fecha: dia(14), estaciones: 4, estudiantes: 8 }));
  assert.equal(ok.status, 201);
  assert.equal(ok.data.data.estaciones, 4);
  assert.equal(ok.data.data.equipos.find((e) => e.equipoId === 'eq-t-rcp').cantidad, 4);
});

test('8. Aula contra módulos en ambos sentidos; dos módulos del mismo aula no se bloquean entre sí', async () => {
  // Reservar el aula bloquea sus módulos
  const f1 = dia(15);
  assert.equal((await reservar(cuerpo({ fecha: f1, espacioId: 'esp-207', practicaId: 'pr-t-2', estudiantes: 14 }))).status, 201);
  const modulo = await reservar(cuerpo({ fecha: f1, espacioId: 'esp-207-m3', practicaId: 'pr-t-2', estudiantes: 4 }));
  assert.equal(modulo.status, 409);
  assert.match(mensajes(modulo), /Aula 207 completa ya está reservado/);

  // Reservar un módulo bloquea el aula completa
  const f2 = dia(16);
  assert.equal((await reservar(cuerpo({ fecha: f2, espacioId: 'esp-210-m2', practicaId: 'pr-t-2', estudiantes: 4 }))).status, 201);
  const aula = await reservar(cuerpo({ fecha: f2, espacioId: 'esp-210', practicaId: 'pr-t-2', estudiantes: 4 }));
  assert.equal(aula.status, 409);

  // Otro módulo del mismo aula NO se bloquea (ni el de otra aula)
  const hermano = await reservar(cuerpo({ fecha: f2, espacioId: 'esp-210-m3', practicaId: 'pr-t-2', estudiantes: 4 }));
  assert.equal(hermano.status, 201);

  // Una unión de módulos también bloquea el aula completa
  const f3 = dia(17);
  assert.equal((await reservar(cuerpo({ fecha: f3, espacioId: 'esp-207-m1', espaciosUnidos: ['esp-207-m2'], practicaId: 'pr-t-2', estudiantes: 10 }))).status, 201);
  assert.equal((await reservar(cuerpo({ fecha: f3, espacioId: 'esp-207', practicaId: 'pr-t-2', estudiantes: 4 }))).status, 409);
  assert.equal((await reservar(cuerpo({ fecha: f3, espacioId: 'esp-207-m4', practicaId: 'pr-t-2', estudiantes: 4 }))).status, 201);

  // Salas independientes con el mismo número de aula (307) no se bloquean
  const f4 = dia(18);
  assert.equal((await reservar(cuerpo({ fecha: f4, espacioId: 'esp-307-quirofano', practicaId: 'pr-t-2', estudiantes: 4 }))).status, 201);
  assert.equal((await reservar(cuerpo({ fecha: f4, espacioId: 'esp-307-sectra', practicaId: 'pr-t-2', estudiantes: 4 }))).status, 201);
});

test('9. Recurrentes: genera las sesiones, valida cada fecha y respeta el máximo de sesiones', async () => {
  const inicio = '2026-06-01'; // lunes
  const serie = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'semanal', fecha: inicio, fechaHasta: '2026-06-22', diasSemana: [1], practicaId: 'pr-t-2', estudiantes: 4
  }));
  assert.equal(serie.status, 201);
  assert.deepEqual(serie.data.data.sesiones.map((s) => s.fecha), ['2026-06-01', '2026-06-08', '2026-06-15', '2026-06-22']);
  assert.ok(serie.data.data.serieId);
  assert.equal(serie.data.data.tipo, 'semestre');

  // Quincenal: una semana sí y otra no
  const quincenal = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'quincenal', fecha: '2026-06-02', fechaHasta: '2026-06-30', diasSemana: [2],
    espacioId: 'esp-209-debriefing', practicaId: 'pr-t-2', estudiantes: 4
  }));
  assert.equal(quincenal.status, 201);
  assert.deepEqual(quincenal.data.data.sesiones.map((s) => s.fecha), ['2026-06-02', '2026-06-16', '2026-06-30']);

  // Fechas específicas
  const fechas = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'fechas', fecha: '2026-07-01', fechasElegidas: ['2026-07-10', '2026-07-03'],
    espacioId: 'esp-208-consultorio', practicaId: 'pr-t-2', estudiantes: 4
  }));
  assert.equal(fechas.status, 201);
  assert.deepEqual(fechas.data.data.sesiones.map((s) => s.fecha), ['2026-07-01', '2026-07-03', '2026-07-10']);

  // Un cruce en una sola de las sesiones rechaza toda la reserva e indica la fecha
  assert.equal((await reservar(cuerpo({ fecha: '2026-08-12', practicaId: 'pr-t-2', estudiantes: 4 }))).status, 201);
  const cruce = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'semanal', fecha: '2026-08-05', fechaHasta: '2026-08-19', diasSemana: [3], practicaId: 'pr-t-2', estudiantes: 4
  }));
  assert.equal(cruce.status, 409);
  assert.match(mensajes(cruce), /\(2026-08-12\)/);

  // Validaciones de la recurrencia
  const sinHasta = await reservar(cuerpo({ tipo: 'semestre', frecuencia: 'semanal', fecha: '2026-09-01' }));
  assert.equal(sinHasta.status, 400);
  assert.ok(camposError(sinHasta).includes('fechaHasta'));
  const sinFechas = await reservar(cuerpo({ tipo: 'semestre', frecuencia: 'fechas', fecha: '2026-09-01' }));
  assert.equal(sinFechas.status, 400);
  assert.ok(camposError(sinFechas).includes('fechasElegidas'));

  // Máximo de 40 sesiones
  const larga = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'semanal', fecha: '2027-01-04', fechaHasta: '2028-12-31', diasSemana: [1],
    espacioId: 'esp-111-microcirugia', practicaId: 'pr-t-2', estudiantes: 4
  }));
  assert.equal(larga.status, 201);
  assert.equal(larga.data.data.sesiones.length, 40);
  assert.ok(larga.data.meta.advertencias.some((a) => /primeras 40 sesiones/.test(a)));
});

test('10. Los cruces se evalúan por sesión: una sesión cancelada o con no asistió libera solo esa fecha', async () => {
  const serie = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'semanal', fecha: '2026-10-05', fechaHasta: '2026-10-12', diasSemana: [1],
    espacioId: 'esp-209-debriefing', practicaId: 'pr-t-2', estudiantes: 4
  }));
  assert.equal(serie.status, 201);
  const id = serie.data.data.id;
  const prueba = (fecha) => reservar(cuerpo({ fecha, espacioId: 'esp-209-debriefing', practicaId: 'pr-t-2', estudiantes: 4 }));

  assert.equal((await prueba('2026-10-12')).status, 409);

  ejecutar("UPDATE reserva_sesiones SET estado = 'cancelada' WHERE reservaId = ? AND fecha = '2026-10-12'", [id]);
  assert.equal((await prueba('2026-10-12')).status, 201);
  // La otra sesión sigue ocupada
  assert.equal((await prueba('2026-10-05')).status, 409);

  ejecutar("UPDATE reserva_sesiones SET asistencia = 'no_asistio' WHERE reservaId = ? AND fecha = '2026-10-05'", [id]);
  assert.equal((await prueba('2026-10-05')).status, 201);
});

test('11. La disponibilidad de equipos lee el estado y la asistencia por sesión', async () => {
  const serie = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'fechas', fecha: '2026-11-02', fechasElegidas: ['2026-11-09'],
    estudiantes: 8, espacioId: 'esp-208-consultorio'
  }));
  assert.equal(serie.status, 201);
  const id = serie.data.data.id;
  const libres = (f) => cantidadDisponibleEquipo('eq-t-rcp', f, '08:00', '10:00');

  assert.equal(libres('2026-11-02'), 0);
  assert.equal(libres('2026-11-09'), 0);
  ejecutar("UPDATE reserva_sesiones SET asistencia = 'no_asistio' WHERE reservaId = ? AND fecha = '2026-11-09'", [id]);
  assert.equal(libres('2026-11-09'), 4);
  assert.equal(libres('2026-11-02'), 0);
  ejecutar("UPDATE reserva_sesiones SET estado = 'rechazada' WHERE reservaId = ? AND fecha = '2026-11-02'", [id]);
  assert.equal(libres('2026-11-02'), 4);
});

test('12. Validaciones básicas: fecha pasada, horario de atención, hora fin, práctica y espacio', async () => {
  const pasada = await reservar(cuerpo({ fecha: '2026-02-27' }));
  assert.equal(pasada.status, 400);
  assert.ok(camposError(pasada).includes('fecha'));

  const temprano = await reservar(cuerpo({ fecha: dia(30), horaInicio: '05:30', horaFin: '07:00' }));
  assert.equal(temprano.status, 400);
  assert.match(mensajes(temprano), /fuera de atención/);
  const tarde = await reservar(cuerpo({ fecha: dia(30), horaInicio: '17:00', horaFin: '19:30' }));
  assert.equal(tarde.status, 400);

  const invertida = await reservar(cuerpo({ fecha: dia(30), horaInicio: '10:00', horaFin: '09:00' }));
  assert.equal(invertida.status, 400);
  assert.ok(camposError(invertida).includes('horaFin'));

  const sinPractica = await reservar(cuerpo({ fecha: dia(30), practicaId: 'pr-no-existe' }));
  assert.equal(sinPractica.status, 400);
  assert.ok(camposError(sinPractica).includes('practicaId'));
  const sinEspacio = await reservar(cuerpo({ fecha: dia(30), espacioId: 'esp-no-existe' }));
  assert.equal(sinEspacio.status, 400);
  assert.ok(camposError(sinEspacio).includes('espacioId'));

  const formato = await reservar(cuerpo({ fecha: '30/03/2026' }));
  assert.equal(formato.status, 400);
});

test('13. Equipo fuera de servicio bloquea; el equipo adicional se acepta y deja la reserva con revisión', async () => {
  const roto = await reservar(cuerpo({ fecha: dia(31), practicaId: 'pr-t-roto', estudiantes: 4 }));
  assert.equal(roto.status, 400);
  assert.match(mensajes(roto), /fuera de servicio/);

  const adicional = await reservar(cuerpo({
    fecha: dia(32), practicaId: 'pr-t-2', estudiantes: 4, equiposAdicionales: [{ equipoId: 'eq-t-dea', cantidad: 2, motivo: 'Demostración' }]
  }));
  assert.equal(adicional.status, 201);
  assert.equal(adicional.data.data.estado, 'pendiente');
  assert.equal(adicional.data.data.equipos.find((e) => e.equipoId === 'eq-t-dea').cantidad, 1);
  assert.ok(adicional.data.meta.advertencias.some((a) => /equipo adicional/.test(a)));

  const inexistente = await reservar(cuerpo({ fecha: dia(33), practicaId: 'pr-t-2', estudiantes: 4, equiposAdicionales: [{ equipoId: 'eq-nope' }] }));
  assert.equal(inexistente.status, 400);
  assert.ok(camposError(inexistente).includes('equiposAdicionales'));
});

test('14. Coordinación crea a nombre de un docente: queda confirmada y avisa al docente y al técnico', async () => {
  const sinDocente = await reservar(cuerpo({ fecha: dia(34), practicaId: 'pr-t-2', estudiantes: 4 }), tokenCoord);
  assert.equal(sinDocente.status, 400);
  assert.ok(camposError(sinDocente).includes('docenteId'));

  const noDocente = await reservar(cuerpo({ fecha: dia(34), practicaId: 'pr-t-2', estudiantes: 4, docenteId: 'usr-coo-001' }), tokenCoord);
  assert.equal(noDocente.status, 400);

  const r = await reservar(cuerpo({ fecha: dia(34), practicaId: 'pr-t-2', estudiantes: 4, docenteId: 'usr-doc-001' }), tokenCoord);
  assert.equal(r.status, 201);
  const res = r.data.data;
  assert.equal(res.estado, 'confirmada');
  assert.equal(res.docenteId, 'usr-doc-001');
  assert.equal(res.creadaPorId, 'usr-coo-001');
  assert.equal(res.decididaPorId, 'usr-coo-001');
  assert.deepEqual(res.historial.map((h) => h.accion), ['Solicitud creada', 'Aprobada al crearla (Coordinación)']);
  // Sin alerta de autorización; el docente recibe el aviso de aprobada y los técnicos, el de preparar el montaje
  const notifs = listar('SELECT tipo, destinatarioId, destinatarioRol FROM notificaciones WHERE reservaId = ?', [res.id]);
  assert.ok(!notifs.some((n) => n.tipo === 'reserva_por_autorizar'));
  assert.ok(notifs.some((n) => n.tipo === 'reserva_aprobada' && n.destinatarioId === 'usr-doc-001' && n.destinatarioRol === 'docente'));
  assert.ok(notifs.some((n) => n.tipo === 'reserva_coordinacion' && n.destinatarioRol === 'tecnico'));

  // Aun excediendo el cupo, la de coordinación queda confirmada (como en el front)
  const excede = await reservar(
    cuerpo({ fecha: dia(35), practicaId: 'pr-t-2', estudiantes: 30, docenteId: 'usr-doc-001', justificacionExceso: JUSTIFICACION }),
    tokenCoord
  );
  assert.equal(excede.status, 201);
  assert.equal(excede.data.data.estado, 'confirmada');
  assert.equal(excede.data.data.excedeMaximo, true);
});

test('15. Permisos: el técnico no crea; el docente solo ve lo suyo; técnico y coordinación ven todo', async () => {
  const tec = await reservar(cuerpo({ fecha: dia(36) }), tokenTecnico);
  assert.equal(tec.status, 403);
  const anonimo = await peticion('/api/reservas', { method: 'POST', body: cuerpo() });
  assert.equal(anonimo.status, 401);

  const propia = await reservar(cuerpo({ fecha: dia(37), practicaId: 'pr-t-2', estudiantes: 4 }), tokenOtro);
  assert.equal(propia.status, 201);
  const idOtro = propia.data.data.id;
  assert.equal(propia.data.data.docenteId, 'usr-doc-otro');

  // docenteId en el cuerpo se ignora para el docente: siempre es el autenticado
  const forzada = await reservar(cuerpo({ fecha: dia(38), practicaId: 'pr-t-2', estudiantes: 4, docenteId: 'usr-doc-001' }), tokenOtro);
  assert.equal(forzada.data.data.docenteId, 'usr-doc-otro');

  assert.equal((await peticion(`/api/reservas/${idOtro}`, { token: tokenDocente })).status, 403);
  assert.equal((await peticion(`/api/reservas/${idOtro}`, { token: tokenOtro })).status, 200);
  assert.equal((await peticion(`/api/reservas/${idOtro}`, { token: tokenTecnico })).status, 200);
  assert.equal((await peticion(`/api/reservas/${idOtro}`, { token: tokenCoord })).status, 200);
  assert.equal((await peticion('/api/reservas/res-no-existe', { token: tokenTecnico })).status, 404);

  const delDocente = await peticion('/api/reservas?porPagina=100', { token: tokenDocente });
  assert.equal(delDocente.status, 200);
  assert.ok(delDocente.data.data.length > 0);
  assert.ok(delDocente.data.data.every((x) => x.docenteId === 'usr-doc-001' || x.creadaPorId === 'usr-doc-001'));

  const todas = await peticion('/api/reservas?porPagina=100', { token: tokenTecnico });
  assert.ok(todas.data.meta.total > delDocente.data.meta.total);
  assert.ok(todas.data.data.some((x) => x.docenteId === 'usr-doc-otro'));
});

test('16. Listado con filtros por estado, fecha, espacio y docente', async () => {
  const f = dia(40);
  const a = await reservar(cuerpo({ fecha: f, espacioId: 'esp-209-debriefing', practicaId: 'pr-t-2', estudiantes: 4 }));
  const b = await reservar(cuerpo({ fecha: f, espacioId: 'esp-208-consultorio', practicaId: 'pr-t-2', estudiantes: 4, docenteId: 'usr-doc-otro' }), tokenCoord);
  assert.equal(a.status, 201);
  assert.equal(b.status, 201);

  const porFecha = await peticion(`/api/reservas?fecha=${f}&porPagina=100`, { token: tokenTecnico });
  assert.deepEqual(porFecha.data.data.map((x) => x.id).sort(), [a.data.data.id, b.data.data.id].sort());

  const pendientes = await peticion(`/api/reservas?fecha=${f}&estado=pendiente`, { token: tokenTecnico });
  assert.deepEqual(pendientes.data.data.map((x) => x.id), [a.data.data.id]);

  const porEspacio = await peticion(`/api/reservas?fecha=${f}&espacioId=esp-208-consultorio`, { token: tokenCoord });
  assert.deepEqual(porEspacio.data.data.map((x) => x.id), [b.data.data.id]);

  const porDocente = await peticion(`/api/reservas?fecha=${f}&docenteId=usr-doc-otro`, { token: tokenTecnico });
  assert.deepEqual(porDocente.data.data.map((x) => x.id), [b.data.data.id]);

  // Una reserva recurrente aparece si alguna sesión cae en el rango
  const serie = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'fechas', fecha: dia(41), fechasElegidas: [dia(48)],
    espacioId: 'esp-209-debriefing', practicaId: 'pr-t-2', estudiantes: 4
  }));
  const rango = await peticion(`/api/reservas?desde=${dia(47)}&hasta=${dia(49)}`, { token: tokenTecnico });
  assert.ok(rango.data.data.some((x) => x.id === serie.data.data.id));

  const estadoMal = await peticion('/api/reservas?estado=inventado', { token: tokenTecnico });
  assert.equal(estadoMal.status, 400);
});

test('17. La migración 004 copia las reservas existentes como sesiones y el esquema trae los campos nuevos', async () => {
  const cols = listar("PRAGMA table_info('reservas')").map((c) => c.name);
  for (const c of ['estaciones', 'excedeMaximo', 'justificacionExceso', 'faltantesEquipos', 'informarFaltantes', 'observacionTecnico']) {
    assert.ok(cols.includes(c), `falta la columna ${c}`);
  }
  assert.ok(obtener("SELECT name FROM sqlite_master WHERE name = 'reserva_sesiones'"));
  assert.ok(obtener("SELECT name FROM sqlite_master WHERE name = 'reserva_historial'"));
  // Toda reserva creada tiene al menos una sesión
  const sinSesion = obtener(
    'SELECT COUNT(*) AS n FROM reservas r WHERE NOT EXISTS (SELECT 1 FROM reserva_sesiones s WHERE s.reservaId = r.id)'
  );
  assert.equal(sinSesion.n, 0);
});
