// tests/reservas-gestion.test.js
// Pruebas de reservas (parte 2): editar, aprobar, rechazar, cancelar, asistencia, montaje y alertas por sesión.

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

let servidor;
let urlBase;
let dbTempRuta;
let tokenTecnico;
let tokenCoord;
let tokenDocente;
let tokenOtro;

const RELOJ = '2026-03-02T08:00:00';
const JUSTIFICACION = 'Grupo ampliado por dos cohortes que comparten la misma práctica.';

function dia(n) {
  const d = new Date('2026-03-02T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function peticion(ruta, { method = 'GET', body, token, reloj = RELOJ } = {}) {
  fijarRelojDePrueba(reloj);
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
const accion = (id, nombre, body, token = tokenTecnico) =>
  peticion(`/api/reservas/${id}/${nombre}`, { method: 'POST', body, token });
const editar = (id, body, token = tokenDocente) => peticion(`/api/reservas/${id}`, { method: 'PATCH', body, token });
const ver = async (id, token = tokenTecnico) => (await peticion(`/api/reservas/${id}`, { token })).data.data;

function cuerpo(extra = {}) {
  return {
    practicaId: 'pr-t-2',
    espacioId: 'esp-209-debriefing',
    fecha: dia(20),
    horaInicio: '08:00',
    horaFin: '10:00',
    estudiantes: 4,
    ...extra
  };
}

/** Crea una reserva del docente y devuelve su id (queda pendiente). */
async function pendiente(extra = {}) {
  const r = await reservar(cuerpo(extra));
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data.data.id;
}

/** Crea una reserva por Coordinación a nombre del docente 1 (queda confirmada). */
async function confirmada(extra = {}) {
  const r = await reservar(cuerpo({ docenteId: 'usr-doc-001', ...extra }), tokenCoord);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data.data.id;
}

const notifs = (reservaId, tipo) =>
  listar('SELECT * FROM notificaciones WHERE reservaId = ? AND tipo = ? ORDER BY creadaEn', [reservaId, tipo]);
const acciones = (r) => r.historial.map((h) => h.accion);
const sesion = (r, fecha) => r.sesiones.find((s) => s.fecha === fecha);

async function token(correo) {
  const r = await peticion('/api/auth/login', { method: 'POST', body: { correo, password: 'Demo1234!' } });
  return r.data.data.token;
}

test.before(async () => {
  dbTempRuta = join(tmpdir(), `test-reservas-gestion-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  process.env.DB_PATH = dbTempRuta;
  process.env.JWT_SECRET = 'secreto-de-prueba-super-seguro-y-largo';

  cerrarDB();
  migrar();
  await sembrar();

  ejecutar(
    `INSERT INTO usuarios (id, nombre, correo, passwordHash, rol, estadoCuenta)
     VALUES ('usr-doc-otro', 'Otro Docente', 'otro@demo.local', ?, 'docente', 'activa')`,
    [bcryptjs.hashSync('Demo1234!', 10)]
  );
  ejecutar(
    `INSERT INTO equipos (id, nombre, cantidadTotal, cantidadFueraDeServicio)
     VALUES ('eq-t-rcp', 'Torso RCP de prueba', 4, 0)`
  );
  ejecutar(
    `INSERT INTO practicas (id, nombre, duracionMin, maxEstudiantes) VALUES
       ('pr-t-1', 'RCP de prueba', 120, 14),
       ('pr-t-2', 'Práctica sin equipos', 120, 14)`
  );
  ejecutar(
    `INSERT INTO practica_equipos (practicaId, equipoId, cantidad, estudiantesPorUnidad)
     VALUES ('pr-t-1', 'eq-t-rcp', 1, 2)`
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
/* Editar                                                              */
/* ------------------------------------------------------------------ */

test('1. Editar: los datos del solicitante se guardan y la reserva pendiente sigue pendiente', async () => {
  const creada = await reservar(cuerpo({
    fecha: dia(10), aNombreDe: 'Dra. Carmen Salazar', afiliacion: 'Facultad de Medicina', correo: 'carmen@udea.edu.co', semestre: 6
  }));
  assert.equal(creada.status, 201);
  const id = creada.data.data.id;
  assert.equal(creada.data.data.aNombreDe, 'Dra. Carmen Salazar');
  assert.equal(creada.data.data.afiliacion, 'Facultad de Medicina');
  assert.equal(creada.data.data.correo, 'carmen@udea.edu.co');
  assert.equal(creada.data.data.semestre, 6);

  const r = await editar(id, { observaciones: 'Traer bata', correo: 'nuevo@udea.edu.co', horaInicio: '09:00', horaFin: '11:00' });
  assert.equal(r.status, 200);
  assert.equal(r.data.data.estado, 'pendiente');
  assert.equal(r.data.meta.volvioAPendiente, false);
  assert.equal(r.data.data.correo, 'nuevo@udea.edu.co');
  assert.equal(r.data.data.horaInicio, '09:00');
  assert.equal(r.data.data.modificadaPorId, 'usr-doc-001');
  assert.equal(r.data.data.modificadaEn, RELOJ);
  assert.ok(acciones(r.data.data).includes('Solicitud modificada'));
  assert.ok(!acciones(r.data.data).includes('Devuelta a pendiente por modificación'));

  const afiliacion = await reservar(cuerpo({ fecha: dia(10), espacioId: 'esp-208-consultorio', afiliacion: 'Facultad de Enfermería' }));
  assert.ok(afiliacion.data.meta.advertencias.some((a) => /prioridad la Facultad de Medicina/.test(a)));
});

test('2. Editar: permisos (dueño o Coordinación), estado editable y cuerpo vacío', async () => {
  const id = await pendiente({ fecha: dia(11) });

  assert.equal((await editar(id, { observaciones: 'x' }, tokenOtro)).status, 403);
  assert.equal((await editar(id, { observaciones: 'x' }, tokenTecnico)).status, 403);
  assert.equal((await editar(id, { observaciones: 'x' }, tokenCoord)).status, 200);
  assert.equal((await editar(id, {})).status, 400);
  assert.equal((await editar('res-no-existe', { observaciones: 'x' })).status, 404);

  await accion(id, 'rechazar', { motivo: 'No hay espacio' });
  const rechazada = await editar(id, { observaciones: 'otra vez' });
  assert.equal(rechazada.status, 409);
});

test('3. Editar una reserva aprobada: un campo crítico la devuelve a pendiente; uno no crítico, no', async () => {
  const id = await pendiente({ fecha: dia(12) });
  assert.equal((await accion(id, 'aprobar', {})).status, 200);

  // No crítico: observaciones, estaciones, programa
  const noCritico = await editar(id, { observaciones: 'Nueva nota', estaciones: 2, programa: 'Medicina' });
  assert.equal(noCritico.status, 200);
  assert.equal(noCritico.data.data.estado, 'confirmada');
  assert.equal(noCritico.data.meta.volvioAPendiente, false);

  // Crítico: la hora
  ejecutar("DELETE FROM notificaciones WHERE reservaId = ? AND tipo = 'reserva_por_autorizar'", [id]);
  const critico = await editar(id, { horaFin: '10:30' });
  assert.equal(critico.status, 200);
  assert.equal(critico.data.data.estado, 'pendiente');
  assert.equal(critico.data.meta.volvioAPendiente, true);
  assert.equal(critico.data.data.decididaPorId, null);
  assert.equal(sesion(critico.data.data, dia(12)).estado, 'pendiente');
  assert.deepEqual(
    acciones(critico.data.data).slice(-2),
    ['Solicitud modificada', 'Devuelta a pendiente por modificación']
  );
  // Vuelve a pedir autorización a los técnicos
  const alerta = notifs(id, 'reserva_por_autorizar');
  assert.ok(alerta.length >= 1);
  assert.ok(alerta.every((n) => n.estado === 'pendiente' && n.requiereHecho === 1));
});

test('4. Editar: cada campo crítico devuelve a pendiente (fecha, espacio, módulos unidos, práctica, excedeMaximo)', async () => {
  const casos = [
    { campo: 'fecha', cambios: { fecha: dia(31) }, espacio: 'esp-208-consultorio' },
    { campo: 'espacioId', cambios: { espacioId: 'esp-307-sectra' }, espacio: 'esp-208-consultorio' },
    { campo: 'espaciosUnidos', cambios: { espaciosUnidos: ['esp-207-m2'] }, espacio: 'esp-207-m1' },
    { campo: 'practicaId', cambios: { practicaId: 'pr-t-1' }, espacio: 'esp-208-consultorio' },
    { campo: 'excedeMaximo', cambios: { estudiantes: 20, justificacionExceso: JUSTIFICACION }, espacio: 'esp-208-consultorio' }
  ];
  let n = 0;
  for (const c of casos) {
    n += 1;
    const fecha = dia(32 + n);
    const id = await pendiente({ fecha, espacioId: c.espacio, estudiantes: 4 });
    await accion(id, 'aprobar', {});
    const r = await editar(id, c.cambios);
    assert.equal(r.status, 200, `${c.campo}: ${JSON.stringify(r.data)}`);
    assert.equal(r.data.data.estado, 'pendiente', `${c.campo} debía volver a pendiente`);
    assert.equal(r.data.meta.volvioAPendiente, true);
  }
});

test('5. Editar revalida: cruces, montaje de 15 min, justificación del exceso y espacios unidos', async () => {
  const f = dia(40);
  await pendiente({ fecha: f, horaInicio: '12:00', horaFin: '14:00' });
  const id = await pendiente({ fecha: f, horaInicio: '08:00', horaFin: '10:00' });

  const choque = await editar(id, { horaInicio: '11:00', horaFin: '13:00' });
  assert.equal(choque.status, 409);
  const montaje = await editar(id, { horaInicio: '10:00', horaFin: '11:50' });
  assert.equal(montaje.status, 409);
  assert.match(montaje.data.error.detalles.map((d) => d.mensaje).join(' '), /tiempo de montaje/);
  assert.equal((await editar(id, { horaInicio: '10:00', horaFin: '11:45' })).status, 200);

  // A sí misma no se cruza: se puede editar sin moverla
  assert.equal((await editar(id, { observaciones: 'misma franja' })).status, 200);

  const sinJustificar = await editar(id, { estudiantes: 20 });
  assert.equal(sinJustificar.status, 400);
  assert.ok(sinJustificar.data.error.detalles.some((d) => d.campo === 'justificacionExceso'));
  const conJustificar = await editar(id, { estudiantes: 20, justificacionExceso: JUSTIFICACION });
  assert.equal(conJustificar.status, 200);
  assert.equal(conJustificar.data.data.excedeMaximo, true);

  const otraAula = await editar(id, { espaciosUnidos: ['esp-210-m1'] });
  assert.equal(otraAula.status, 400);
});

test('6. Coordinación que edita una reserva aprobada no la devuelve a pendiente (como en el front)', async () => {
  const id = await confirmada({ fecha: dia(45) });
  const r = await editar(id, { horaFin: '10:30' }, tokenCoord);
  assert.equal(r.status, 200);
  assert.equal(r.data.data.estado, 'confirmada');
  assert.equal(r.data.meta.volvioAPendiente, false);
});

test('7. Editar una serie: sin tocar fechas conserva las sesiones; con fechas nuevas conserva el estado de las que siguen', async () => {
  const creada = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'fechas', fecha: dia(50), fechasElegidas: [dia(57), dia(64)], espacioId: 'esp-208-consultorio'
  }));
  const id = creada.data.data.id;
  await accion(id, 'aprobar', {});
  await accion(id, 'cancelar', { motivo: 'Festivo', fecha: dia(57) });

  const mismoSet = await editar(id, { observaciones: 'solo texto' });
  assert.equal(mismoSet.status, 200);
  assert.deepEqual(mismoSet.data.data.sesiones.map((s) => s.fecha), [dia(50), dia(57), dia(64)]);
  assert.equal(sesion(mismoSet.data.data, dia(57)).estado, 'cancelada');

  // Se quita dia(64) y se agrega dia(71): vuelve a pendiente por cambiar las fechas
  const nuevas = await editar(id, { tipo: 'semestre', frecuencia: 'fechas', fecha: dia(50), fechasElegidas: [dia(57), dia(71)] });
  assert.equal(nuevas.status, 200);
  assert.deepEqual(nuevas.data.data.sesiones.map((s) => s.fecha), [dia(50), dia(57), dia(71)]);
  assert.equal(sesion(nuevas.data.data, dia(57)).estado, 'cancelada');
  assert.equal(nuevas.data.data.estado, 'pendiente');
  assert.equal(nuevas.data.meta.volvioAPendiente, true);
});

/* ------------------------------------------------------------------ */
/* Aprobar                                                             */
/* ------------------------------------------------------------------ */

test('8. Aprobar: confirma, guarda la observación del técnico, avisa al docente y cierra la alerta de autorización', async () => {
  const id = await pendiente({ fecha: dia(60) });
  assert.ok(notifs(id, 'reserva_por_autorizar').every((n) => n.estado === 'pendiente'));

  const r = await accion(id, 'aprobar', { observacionTecnico: 'Traer bata y carné.' });
  assert.equal(r.status, 200);
  assert.equal(r.data.data.estado, 'confirmada');
  assert.equal(r.data.data.observacionTecnico, 'Traer bata y carné.');
  assert.equal(r.data.data.informarFaltantes, true);
  assert.equal(r.data.data.decididaPorId, 'usr-tec-001');
  assert.equal(r.data.data.decididaEn, RELOJ);
  assert.ok(acciones(r.data.data).includes('Aprobada'));

  const aviso = notifs(id, 'reserva_aprobada');
  assert.equal(aviso.length, 1);
  assert.equal(aviso[0].destinatarioId, 'usr-doc-001');
  assert.equal(aviso[0].destinatarioRol, 'docente');
  assert.equal(aviso[0].severidad, 'exito');
  assert.match(aviso[0].mensaje, /Tu solicitud fue aprobada\./);
  assert.match(aviso[0].mensaje, /Indicaciones del laboratorio: Traer bata y carné\./);

  assert.ok(notifs(id, 'reserva_por_autorizar').every((n) => n.estado === 'hecha'));

  // No se aprueba dos veces
  assert.equal((await accion(id, 'aprobar', {})).status, 409);
});

test('9. Aprobar: permisos (técnico y Coordinación sí; docente no)', async () => {
  const a = await pendiente({ fecha: dia(61) });
  assert.equal((await accion(a, 'aprobar', {}, tokenDocente)).status, 403);
  assert.equal((await accion(a, 'aprobar', {}, tokenOtro)).status, 403);
  assert.equal((await accion(a, 'aprobar', {}, tokenCoord)).status, 200);
  assert.equal((await accion('res-no-existe', 'aprobar', {})).status, 404);
});

test('10. Aprobar con faltantes no se bloquea; informarFaltantes decide si se avisa al docente', async () => {
  const informada = await reservar(cuerpo({
    fecha: dia(62), practicaId: 'pr-t-1', espacioId: 'esp-207-m1', estudiantes: 20, justificacionExceso: JUSTIFICACION
  }));
  assert.equal(informada.status, 201);
  assert.equal(informada.data.data.faltantesEquipos.length, 1);
  const a = await accion(informada.data.data.id, 'aprobar', {});
  assert.equal(a.status, 200);
  assert.equal(a.data.data.estado, 'confirmada');
  assert.match(notifs(informada.data.data.id, 'reserva_aprobada')[0].mensaje, /Equipos con disponibilidad limitada: Torso RCP de prueba\./);

  const silenciada = await reservar(cuerpo({
    fecha: dia(63), practicaId: 'pr-t-1', espacioId: 'esp-207-m1', estudiantes: 20, justificacionExceso: JUSTIFICACION
  }));
  const b = await accion(silenciada.data.data.id, 'aprobar', { informarFaltantes: false, observacionTecnico: 'Se consiguen torsos prestados.' });
  assert.equal(b.status, 200);
  assert.equal(b.data.data.informarFaltantes, false);
  const mensaje = notifs(silenciada.data.data.id, 'reserva_aprobada')[0].mensaje;
  assert.doesNotMatch(mensaje, /disponibilidad limitada/);
  assert.match(mensaje, /Se consiguen torsos prestados\./);
});

test('11. Aprobar se bloquea mientras haya salidas de bienes sin autorizar', async () => {
  const id = await pendiente({ fecha: dia(64) });
  ejecutar(
    `INSERT INTO salidas_bienes (id, reservaId, origen, solicitanteId, estado)
     VALUES ('sal-t-1', ?, 'reserva', 'usr-doc-001', 'enviada')`,
    [id]
  );
  const bloqueada = await accion(id, 'aprobar', {});
  assert.equal(bloqueada.status, 409);
  assert.match(bloqueada.data.error.mensaje, /salida\(s\) de bienes sin autorizar/);

  ejecutar("UPDATE salidas_bienes SET estado = 'aprobada' WHERE id = 'sal-t-1'");
  assert.equal((await accion(id, 'aprobar', {})).status, 200);
});

test('12. El botón "Hecho" de la alerta reserva_por_autorizar aprueba la reserva', async () => {
  const id = await pendiente({ fecha: dia(65) });
  const alerta = obtener(
    "SELECT id FROM notificaciones WHERE reservaId = ? AND tipo = 'reserva_por_autorizar' AND destinatarioId = 'usr-tec-001'",
    [id]
  );
  const r = await peticion(`/api/notificaciones/${alerta.id}/hecho`, { method: 'POST', token: tokenTecnico });
  assert.equal(r.status, 200);
  assert.equal(r.data.data.estado, 'hecha');
  assert.equal((await ver(id)).estado, 'confirmada');
  assert.equal(notifs(id, 'reserva_aprobada').length, 1);
});

test('13. Aprobar una sola sesión de una serie; al aprobar todas, la reserva queda aprobada', async () => {
  const creada = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'fechas', fecha: dia(70), fechasElegidas: [dia(77), dia(84)], espacioId: 'esp-208-consultorio'
  }));
  const id = creada.data.data.id;

  const una = await accion(id, 'aprobar', { fecha: dia(70) });
  assert.equal(una.status, 200);
  assert.equal(una.data.data.estado, 'pendiente');
  assert.equal(sesion(una.data.data, dia(70)).estado, 'confirmada');
  assert.equal(sesion(una.data.data, dia(77)).estado, 'pendiente');
  assert.ok(notifs(id, 'reserva_por_autorizar').every((n) => n.estado === 'pendiente'));
  assert.ok(acciones(una.data.data).includes(`Aprobada (sesión ${dia(70)})`));
  assert.match(notifs(id, 'reserva_aprobada')[0].mensaje, new RegExp(`del ${dia(70)} fue aprobada`));

  assert.equal((await accion(id, 'aprobar', { fecha: dia(70) })).status, 409);
  assert.equal((await accion(id, 'aprobar', { fecha: dia(99) })).status, 400);

  const resto = await accion(id, 'aprobar', {});
  assert.equal(resto.status, 200);
  assert.equal(resto.data.data.estado, 'confirmada');
  assert.ok(resto.data.data.sesiones.every((s) => s.estado === 'confirmada'));
  assert.ok(notifs(id, 'reserva_por_autorizar').every((n) => n.estado === 'hecha'));
});

/* ------------------------------------------------------------------ */
/* Rechazar                                                            */
/* ------------------------------------------------------------------ */

test('14. Rechazar: el motivo es obligatorio; libera el espacio y avisa al docente con el motivo', async () => {
  const f = dia(90);
  const id = await pendiente({ fecha: f });

  assert.equal((await accion(id, 'rechazar', {})).status, 400);
  assert.equal((await accion(id, 'rechazar', { motivo: '   ' })).status, 400);
  assert.equal((await accion(id, 'rechazar', { motivo: 'x' }, tokenDocente)).status, 403);

  // Mientras está pendiente bloquea el espacio
  assert.equal((await reservar(cuerpo({ fecha: f }))).status, 409);

  const r = await accion(id, 'rechazar', { motivo: 'El aula está en mantenimiento ese día' });
  assert.equal(r.status, 200);
  assert.equal(r.data.data.estado, 'rechazada');
  assert.equal(r.data.data.motivoDecision, 'El aula está en mantenimiento ese día');
  // Sin observación aparte, el motivo hace de observación
  assert.equal(r.data.data.observacionTecnico, 'El aula está en mantenimiento ese día');

  const aviso = notifs(id, 'reserva_rechazada');
  assert.equal(aviso.length, 1);
  assert.equal(aviso[0].motivo, 'El aula está en mantenimiento ese día');
  assert.match(aviso[0].mensaje, /fue rechazada\. Motivo: El aula está en mantenimiento ese día/);
  assert.ok(notifs(id, 'reserva_por_autorizar').every((n) => n.estado === 'revisada'));

  assert.equal((await reservar(cuerpo({ fecha: f }))).status, 201);
  assert.equal((await accion(id, 'rechazar', { motivo: 'otra vez' })).status, 409);

  const conObs = await pendiente({ fecha: dia(91) });
  const o = await accion(conObs, 'rechazar', { motivo: 'Sin cupo', observacionTecnico: 'Prueba el jueves' });
  assert.equal(o.data.data.observacionTecnico, 'Prueba el jueves');
  assert.equal(o.data.data.motivoDecision, 'Sin cupo');
});

test('15. Rechazar una sola sesión deja las demás pendientes; si se rechazan todas, la reserva queda rechazada', async () => {
  const creada = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'fechas', fecha: dia(100), fechasElegidas: [dia(107)], espacioId: 'esp-208-consultorio'
  }));
  const id = creada.data.data.id;
  const una = await accion(id, 'rechazar', { motivo: 'Festivo', fecha: dia(100) });
  assert.equal(una.data.data.estado, 'pendiente');
  assert.equal(sesion(una.data.data, dia(100)).estado, 'rechazada');
  assert.equal(sesion(una.data.data, dia(107)).estado, 'pendiente');

  const todas = await accion(id, 'rechazar', { motivo: 'Sin cupo' });
  assert.equal(todas.data.data.estado, 'rechazada');
});

/* ------------------------------------------------------------------ */
/* Cancelar                                                            */
/* ------------------------------------------------------------------ */

test('16. Cancelar: el motivo es obligatorio; el docente solo cancela las suyas y no se avisa a sí mismo', async () => {
  const id = await pendiente({ fecha: dia(110) });

  assert.equal((await accion(id, 'cancelar', {}, tokenDocente)).status, 400);
  assert.equal((await accion(id, 'cancelar', { motivo: 'Ya no se necesita' }, tokenOtro)).status, 403);

  const r = await accion(id, 'cancelar', { motivo: 'Ya no se necesita' }, tokenDocente);
  assert.equal(r.status, 200);
  assert.equal(r.data.data.estado, 'cancelada');
  assert.ok(sesion(r.data.data, dia(110)).estado === 'cancelada');
  assert.equal(notifs(id, 'reserva_cancelada').length, 0);
  assert.ok(notifs(id, 'reserva_por_autorizar').every((n) => n.estado === 'revisada'));
  assert.ok(acciones(r.data.data).includes('Cancelada'));

  assert.equal((await accion(id, 'cancelar', { motivo: 'otra vez' }, tokenDocente)).status, 409);
  // Libera el espacio
  assert.equal((await reservar(cuerpo({ fecha: dia(110) }))).status, 201);
});

test('17. Cancelar por técnico o Coordinación avisa al docente con el motivo', async () => {
  const a = await confirmada({ fecha: dia(111) });
  const r = await accion(a, 'cancelar', { motivo: 'Falla eléctrica en el aula' }, tokenTecnico);
  assert.equal(r.status, 200);
  assert.equal(r.data.data.estado, 'cancelada');
  const aviso = notifs(a, 'reserva_cancelada');
  assert.equal(aviso.length, 1);
  assert.equal(aviso[0].destinatarioId, 'usr-doc-001');
  assert.match(aviso[0].mensaje, /fue cancelada\. Motivo: Falla eléctrica en el aula/);

  const b = await pendiente({ fecha: dia(112) });
  assert.equal((await accion(b, 'cancelar', { motivo: 'Cambio de plan' }, tokenCoord)).status, 200);
  assert.equal(notifs(b, 'reserva_cancelada').length, 1);
});

test('18. Cancelar una sola sesión libera solo esa fecha; al cancelar todas, la reserva queda cancelada', async () => {
  const creada = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'fechas', fecha: dia(120), fechasElegidas: [dia(127), dia(134)], espacioId: 'esp-208-consultorio'
  }));
  const id = creada.data.data.id;
  await accion(id, 'aprobar', {});
  const prueba = (f) => reservar(cuerpo({ fecha: f, espacioId: 'esp-208-consultorio' }));

  const una = await accion(id, 'cancelar', { motivo: 'Festivo', fecha: dia(127) }, tokenDocente);
  assert.equal(una.status, 200);
  assert.equal(una.data.data.estado, 'confirmada');
  assert.equal(sesion(una.data.data, dia(127)).estado, 'cancelada');
  assert.equal(sesion(una.data.data, dia(127)).motivo, 'Festivo');
  assert.equal(sesion(una.data.data, dia(120)).estado, 'confirmada');
  assert.ok(acciones(una.data.data).includes(`Cancelada (sesión ${dia(127)})`));

  assert.equal((await prueba(dia(127))).status, 201); // libre
  assert.equal((await prueba(dia(120))).status, 409); // sigue ocupada
  assert.equal((await accion(id, 'cancelar', { motivo: 'otra vez', fecha: dia(127) }, tokenDocente)).status, 409);
  assert.equal((await accion(id, 'cancelar', { motivo: 'x', fecha: dia(140) }, tokenDocente)).status, 400);

  await accion(id, 'cancelar', { motivo: 'Festivo', fecha: dia(120) }, tokenDocente);
  const ultima = await accion(id, 'cancelar', { motivo: 'Festivo', fecha: dia(134) }, tokenDocente);
  assert.equal(ultima.data.data.estado, 'cancelada');
});

/* ------------------------------------------------------------------ */
/* Asistencia y montaje                                                */
/* ------------------------------------------------------------------ */

test('19. Asistencia: por sesión en recurrentes; no_asistio libera solo esa fecha; solo técnico y Coordinación', async () => {
  const creada = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'fechas', fecha: dia(140), fechasElegidas: [dia(147)], espacioId: 'esp-208-consultorio'
  }));
  const id = creada.data.data.id;

  // Pendiente: todavía no se registra asistencia
  assert.equal((await accion(id, 'asistencia', { asistencia: 'asistio', fecha: dia(140) })).status, 409);
  await accion(id, 'aprobar', {});

  assert.equal((await accion(id, 'asistencia', { asistencia: 'asistio' })).status, 400); // falta la fecha
  assert.equal((await accion(id, 'asistencia', { asistencia: 'asistio', fecha: dia(150) })).status, 400);
  assert.equal((await accion(id, 'asistencia', { asistencia: 'quizas', fecha: dia(140) })).status, 400);
  assert.equal((await accion(id, 'asistencia', { asistencia: 'asistio', fecha: dia(140) }, tokenDocente)).status, 403);

  const falta = await accion(id, 'asistencia', { asistencia: 'no_asistio', fecha: dia(147) });
  assert.equal(falta.status, 200);
  assert.equal(sesion(falta.data.data, dia(147)).asistencia, 'no_asistio');
  assert.equal(sesion(falta.data.data, dia(140)).asistencia, null);
  assert.equal(falta.data.data.asistenciaRegistradaPorId, 'usr-tec-001');
  assert.ok(acciones(falta.data.data).includes('Marcada como no asistió (espacio liberado)'));

  const prueba = (f) => reservar(cuerpo({ fecha: f, espacioId: 'esp-208-consultorio' }));
  assert.equal((await prueba(dia(147))).status, 201); // liberada
  assert.equal((await prueba(dia(140))).status, 409); // sigue ocupada

  const asistio = await accion(id, 'asistencia', { asistencia: 'asistio', fecha: dia(140) }, tokenCoord);
  assert.equal(asistio.status, 200);
  assert.equal(sesion(asistio.data.data, dia(140)).asistencia, 'asistio');
});

test('20. Asistencia de una reserva de una sola fecha: no exige fecha y se refleja en la reserva', async () => {
  const id = await confirmada({ fecha: dia(160) });
  const r = await accion(id, 'asistencia', { asistencia: 'no_asistio' });
  assert.equal(r.status, 200);
  assert.equal(r.data.data.asistencia, 'no_asistio');
  assert.equal(sesion(r.data.data, dia(160)).asistencia, 'no_asistio');
  assert.equal((await reservar(cuerpo({ fecha: dia(160) }))).status, 201);
});

test('21. Montaje por sesión: cambia solo esa fecha; en recurrentes exige la fecha', async () => {
  const creada = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'fechas', fecha: dia(170), fechasElegidas: [dia(177)], espacioId: 'esp-208-consultorio'
  }));
  const id = creada.data.data.id;
  assert.equal((await accion(id, 'montaje', { estadoMontaje: 'en_montaje', fecha: dia(170) })).status, 409); // pendiente
  await accion(id, 'aprobar', {});

  assert.equal((await accion(id, 'montaje', { estadoMontaje: 'en_montaje' })).status, 400);
  assert.equal((await accion(id, 'montaje', { estadoMontaje: 'inventado', fecha: dia(170) })).status, 400);
  assert.equal((await accion(id, 'montaje', { estadoMontaje: 'en_montaje', fecha: dia(170) }, tokenDocente)).status, 403);

  const r = await accion(id, 'montaje', { estadoMontaje: 'montaje_terminado', fecha: dia(170) });
  assert.equal(r.status, 200);
  assert.equal(sesion(r.data.data, dia(170)).estadoMontaje, 'montaje_terminado');
  assert.equal(sesion(r.data.data, dia(177)).estadoMontaje, 'pendiente_montaje');

  const unica = await confirmada({ fecha: dia(180) });
  const u = await accion(unica, 'montaje', { estadoMontaje: 'desmontado' });
  assert.equal(u.status, 200);
  assert.equal(u.data.data.estadoMontaje, 'desmontado');
  assert.equal(sesion(u.data.data, dia(180)).estadoMontaje, 'desmontado');
});

/* ------------------------------------------------------------------ */
/* Alertas por sesión                                                  */
/* ------------------------------------------------------------------ */

test('22. Alertas por sesión: una reserva recurrente alerta en cada fecha, con su fecha y sin duplicar', async () => {
  const f1 = dia(190);
  const f2 = dia(197);
  const creada = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'fechas', fecha: f1, fechasElegidas: [f2], espacioId: 'esp-208-consultorio',
    horaInicio: '08:00', horaFin: '10:00'
  }));
  const id = creada.data.data.id;
  await accion(id, 'aprobar', {});

  const alertas = (reloj) => peticion('/api/notificaciones?estado=todas&porPagina=100', { token: tokenTecnico, reloj });
  const deLaReserva = (r, tipo) => r.data.data.filter((n) => n.reservaId === id && n.tipo === tipo);

  // Una hora antes de la primera sesión
  const r1 = await alertas(`${f1}T07:30:00`);
  const proximas1 = deLaReserva(r1, 'practica_proxima');
  assert.equal(proximas1.length, 1);
  assert.equal(proximas1[0].fechaSesion, f1);
  assert.equal(proximas1[0].destinatarioRol, 'tecnico');
  const montajes1 = deLaReserva(r1, 'montaje_pendiente');
  assert.equal(montajes1.length, 1);
  assert.equal(montajes1[0].fechaSesion, f1);

  // Repetir la consulta no duplica
  const r1b = await alertas(`${f1}T07:35:00`);
  assert.equal(deLaReserva(r1b, 'practica_proxima').length, 1);

  // Se termina el montaje y se registra asistencia de la primera sesión: esa alerta se cierra
  await accion(id, 'montaje', { estadoMontaje: 'montaje_terminado', fecha: f1 });
  await accion(id, 'asistencia', { asistencia: 'asistio', fecha: f1 });
  assert.equal(obtener("SELECT estado FROM notificaciones WHERE reservaId = ? AND tipo = 'montaje_pendiente' AND fechaSesion = ?", [id, f1]).estado, 'hecha');
  assert.equal(obtener("SELECT estado FROM notificaciones WHERE reservaId = ? AND tipo = 'practica_proxima' AND fechaSesion = ?", [id, f1]).estado, 'hecha');

  // La segunda sesión sigue sin montaje: alerta propia, aunque la primera ya esté resuelta
  const r2 = await alertas(`${f2}T07:30:00`);
  const proximas2 = deLaReserva(r2, 'practica_proxima');
  assert.deepEqual(proximas2.map((n) => n.fechaSesion).sort(), [f1, f2]);
  const montajes2 = deLaReserva(r2, 'montaje_pendiente');
  assert.deepEqual(montajes2.map((n) => n.fechaSesion).sort(), [f1, f2]);
  assert.equal(montajes2.find((n) => n.fechaSesion === f2).estado, 'pendiente');
  assert.equal(montajes2.find((n) => n.fechaSesion === f1).estado, 'hecha');
});

test('23. Alertas por sesión: una sesión cancelada, rechazada o con no asistió no alerta', async () => {
  const f1 = dia(210);
  const f2 = dia(217);
  const creada = await reservar(cuerpo({
    tipo: 'semestre', frecuencia: 'fechas', fecha: f1, fechasElegidas: [f2], espacioId: 'esp-209-debriefing'
  }));
  const id = creada.data.data.id;
  await accion(id, 'aprobar', {});
  await accion(id, 'cancelar', { motivo: 'Festivo', fecha: f1 }, tokenDocente);
  await accion(id, 'asistencia', { asistencia: 'no_asistio', fecha: f2 });

  const delDia = async (f) => {
    const r = await peticion('/api/notificaciones?estado=todas&porPagina=100', { token: tokenTecnico, reloj: `${f}T07:30:00` });
    return r.data.data.filter((n) => n.reservaId === id && ['practica_proxima', 'montaje_pendiente'].includes(n.tipo) && n.estado === 'pendiente');
  };
  assert.equal((await delDia(f1)).length, 0);
  assert.equal((await delDia(f2)).filter((n) => n.tipo === 'practica_proxima').length, 0);
});

test('24. Las alertas guardan tipo, reserva, sesión y rol del destinatario para armar la ruta de destino', async () => {
  const id = await pendiente({ fecha: dia(220) });
  await accion(id, 'aprobar', {});
  const aviso = obtener("SELECT * FROM notificaciones WHERE reservaId = ? AND tipo = 'reserva_aprobada'", [id]);
  assert.ok(aviso);
  assert.equal(aviso.destinatarioRol, 'docente');
  assert.equal(aviso.reservaId, id);
  assert.equal(aviso.fechaSesion, null);

  const porAutorizar = obtener("SELECT * FROM notificaciones WHERE reservaId = ? AND tipo = 'reserva_por_autorizar' AND destinatarioId = 'usr-tec-001'", [id]);
  assert.equal(porAutorizar.destinatarioRol, 'tecnico');
});

test('25. GET /:id devuelve el historial completo de la reserva en orden', async () => {
  const id = await pendiente({ fecha: dia(230) });
  await editar(id, { observaciones: 'ajuste' });
  await accion(id, 'aprobar', { observacionTecnico: 'ok' });
  await accion(id, 'montaje', { estadoMontaje: 'en_montaje' });
  await accion(id, 'asistencia', { asistencia: 'asistio' });
  const r = await ver(id, tokenDocente);
  assert.deepEqual(acciones(r), ['Solicitud creada', 'Solicitud modificada', 'Aprobada', 'Montaje: en montaje', 'Asistencia registrada']);
  assert.ok(r.historial.every((h) => h.usuarioNombre && h.fecha === RELOJ));
  assert.equal(r.historial[2].detalle, 'ok');
  assert.equal(r.historial[4].sesionFecha, dia(230));
});
