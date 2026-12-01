// tests/notificaciones.test.js
// Pruebas de notificaciones (Bloque 2, sección 3.7).

import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import bcryptjs from 'bcryptjs';
import { migrar } from '../src/db/migrar.js';
import { sembrar } from '../src/db/sembrar.js';
import { cerrarDB, listar, ejecutar, obtener } from '../src/db/index.js';
import { fijarRelojDePrueba } from '../src/utils/reloj.js';
import { crearApp } from '../src/app.js';
import {
  crearNotificacion,
  notificarTecnicos,
  notificarDocente,
  cerrarRelacionadas
} from '../src/modulos/notificaciones/servicio.js';

let servidor;
let urlBase;
let dbTempRuta;
let tokenTecnico;
let tokenDocente;
let tokenCoord;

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
  dbTempRuta = join(tmpdir(), `test-notif-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  process.env.DB_PATH = dbTempRuta;
  process.env.JWT_SECRET = 'secreto-de-prueba-super-seguro-y-largo';

  cerrarDB();
  migrar();
  await sembrar();

  // Agregar un segundo técnico activo para probar multi-técnico
  const hash = bcryptjs.hashSync('Demo1234!', 10);
  ejecutar(
    `INSERT INTO usuarios (id, nombre, correo, passwordHash, rol, estadoCuenta)
     VALUES ('usr-tec-002', 'Téc. Laura Gómez', 'tecnico2@demo.local', ?, 'tecnico', 'activa')`,
    [hash]
  );

  const app = crearApp();
  await new Promise(resolve => {
    servidor = app.listen(0, () => {
      urlBase = `http://127.0.0.1:${servidor.address().port}`;
      resolve();
    });
  });

  const loginTec = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'tecnico@demo.local', password: 'Demo1234!' }
  });
  tokenTecnico = loginTec.data.data.token;

  const loginDoc = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'docente@demo.local', password: 'Demo1234!' }
  });
  tokenDocente = loginDoc.data.data.token;

  const loginCoord = await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'coordinacion@demo.local', password: 'Demo1234!' }
  });
  tokenCoord = loginCoord.data.data.token;
});

test.after(async () => {
  await new Promise(resolve => servidor.close(resolve));
  cerrarDB();
  for (const ext of ['', '-wal', '-shm']) {
    const f = `${dbTempRuta}${ext}`;
    if (existsSync(f)) rmSync(f, { force: true });
  }
});

test('1. notificarTecnicos crea una fila por técnico activo y ninguna para docente ni coordinación', () => {
  ejecutar('DELETE FROM notificaciones');
  const creadas = notificarTecnicos({
    tipo: 'reserva_por_autorizar',
    titulo: 'Nueva reserva',
    mensaje: 'Pendiente por aprobar',
    severidad: 'aviso',
    requiereHecho: 1,
    claveBase: 'test_1',
    creadaEn: '2026-11-25T08:00:00'
  });

  assert.equal(creadas.length, 2);
  const todas = listar('SELECT destinatarioId FROM notificaciones');
  const dests = todas.map(n => n.destinatarioId).sort();
  assert.deepEqual(dests, ['usr-tec-001', 'usr-tec-002']);
});

test('2. Repetir la misma claveUnica no duplica; subir la severidad la escala', () => {
  ejecutar('DELETE FROM notificaciones');
  crearNotificacion({
    tipo: 'practica_proxima',
    destinatarioId: 'usr-tec-001',
    titulo: 'Práctica',
    mensaje: 'En 50 min',
    severidad: 'aviso',
    claveUnica: 'dup:1',
    creadaEn: '2026-11-25T08:10:00'
  });

  // Misma clave y misma severidad -> no duplica
  crearNotificacion({
    tipo: 'practica_proxima',
    destinatarioId: 'usr-tec-001',
    titulo: 'Práctica',
    mensaje: 'En 45 min',
    severidad: 'aviso',
    claveUnica: 'dup:1',
    creadaEn: '2026-11-25T08:15:00'
  });

  let filas = listar("SELECT * FROM notificaciones WHERE claveUnica = 'dup:1'");
  assert.equal(filas.length, 1);
  assert.equal(filas[0].severidad, 'aviso');

  // Subir severidad -> escala en la misma fila
  crearNotificacion({
    tipo: 'practica_proxima',
    destinatarioId: 'usr-tec-001',
    titulo: 'Práctica urgente',
    mensaje: 'En 25 min',
    severidad: 'urgente',
    claveUnica: 'dup:1',
    creadaEn: '2026-11-25T08:35:00'
  });

  filas = listar("SELECT * FROM notificaciones WHERE claveUnica = 'dup:1'");
  assert.equal(filas.length, 1);
  assert.equal(filas[0].severidad, 'urgente');
});

test('3. cerrarRelacionadas cierra las alertas de todos los técnicos', () => {
  ejecutar('DELETE FROM notificaciones');
  ejecutar(
    `INSERT OR IGNORE INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado)
     VALUES ('res-cerrar', 'esp-111-microcirugia', '2026-11-25', '10:00', '12:00', 'usr-doc-001', 'usr-doc-001', 'pendiente')`
  );

  notificarTecnicos({
    tipo: 'reserva_por_autorizar',
    titulo: 'Por autorizar',
    mensaje: 'Msg',
    severidad: 'aviso',
    reservaId: 'res-cerrar',
    requiereHecho: 1,
    claveBase: 'res_auth:res-cerrar',
    creadaEn: '2026-11-25T08:00:00'
  });

  const cerradas = cerrarRelacionadas(
    { tipos: ['reserva_por_autorizar'], reservaId: 'res-cerrar', estado: 'hecha' },
    '2026-11-25T08:05:00'
  );
  assert.equal(cerradas, 2);

  const pendientes = listar("SELECT * FROM notificaciones WHERE reservaId = 'res-cerrar' AND estado = 'pendiente'");
  assert.equal(pendientes.length, 0);
});

test('4. Reserva confirmada en 50 min genera practica_proxima aviso; a 25 min escala a urgente sin duplicar', async () => {
  ejecutar('DELETE FROM notificaciones');
  ejecutar('DELETE FROM reservas');
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado, estadoMontaje)
     VALUES ('res-prox', 'esp-111-microcirugia', '2026-11-26', '10:00', '12:00', 'usr-doc-001', 'usr-doc-001', 'confirmada', 'montaje_terminado')`
  );

  // 50 minutos antes: 09:10:00
  const r1 = await peticion('/api/notificaciones', {
    reloj: '2026-11-26T09:10:00',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(r1.status, 200);
  const prox1 = r1.data.data.filter(n => n.tipo === 'practica_proxima' && n.reservaId === 'res-prox');
  assert.equal(prox1.length, 1);
  assert.equal(prox1[0].severidad, 'aviso');

  // 25 minutos antes: 09:35:00
  const r2 = await peticion('/api/notificaciones', {
    reloj: '2026-11-26T09:35:00',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(r2.status, 200);
  const prox2 = r2.data.data.filter(n => n.tipo === 'practica_proxima' && n.reservaId === 'res-prox');
  assert.equal(prox2.length, 1);
  assert.equal(prox2[0].severidad, 'urgente');
});

test('5. montaje_pendiente se genera a <= 60 min y no se genera si el montaje ya terminó', async () => {
  ejecutar('DELETE FROM notificaciones');
  ejecutar('DELETE FROM reservas');
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado, estadoMontaje)
     VALUES
       ('res-mont-pend', 'esp-111-microcirugia', '2026-11-27', '10:00', '12:00', 'usr-doc-001', 'usr-doc-001', 'confirmada', 'pendiente_montaje'),
       ('res-mont-ok', 'esp-207-m1', '2026-11-27', '10:00', '12:00', 'usr-doc-001', 'usr-doc-001', 'confirmada', 'montaje_terminado')`
  );

  const resp = await peticion('/api/notificaciones', {
    reloj: '2026-11-27T09:15:00',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(resp.status, 200);
  const montajes = resp.data.data.filter(n => n.tipo === 'montaje_pendiente');
  assert.equal(montajes.length, 1);
  assert.equal(montajes[0].reservaId, 'res-mont-pend');
  assert.equal(montajes[0].requiereHecho, 1);
});

test('6. Salida fuera_de_sede con fecha de regreso vencida genera prestamo_vencido', async () => {
  ejecutar('DELETE FROM notificaciones');
  ejecutar('DELETE FROM salidas_bienes');
  ejecutar('DELETE FROM reservas');
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado)
     VALUES ('res-sal', 'esp-111-microcirugia', '2026-11-20', '10:00', '12:00', 'usr-doc-001', 'usr-doc-001', 'confirmada')`
  );
  ejecutar(
    `INSERT INTO salidas_bienes (id, reservaId, solicitanteId, estado, destino, fechaRegreso)
     VALUES ('sal-venc', 'res-sal', 'usr-doc-001', 'fuera_de_sede', 'Hospital San Vicente', '2026-11-25T18:00:00')`
  );
  ejecutar(
    `INSERT INTO salidas_bienes_items (salidaId, cantidad, descripcion, cantidadDevuelta)
     VALUES ('sal-venc', 2, 'Desfibrilador', 0)`
  );

  const resp = await peticion('/api/notificaciones', {
    reloj: '2026-11-26T09:00:00',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(resp.status, 200);
  const vencidas = resp.data.data.filter(n => n.tipo === 'prestamo_vencido' && n.salidaId === 'sal-venc');
  assert.equal(vencidas.length, 1);
  assert.equal(vencidas[0].severidad, 'urgente');
});

test('7. Posponer 10 minutos oculta de pendientes; avanzando el reloj 11 minutos reaparece', async () => {
  ejecutar('DELETE FROM notificaciones');
  const n = crearNotificacion({
    tipo: 'practica_proxima',
    destinatarioId: 'usr-tec-001',
    titulo: 'Pospuesta',
    mensaje: 'Prueba posponer',
    severidad: 'aviso',
    creadaEn: '2026-11-28T08:00:00'
  });

  // Posponer 10 minutos a las 08:00:00 -> pospuestaHasta = 08:10:00
  const p = await peticion(`/api/notificaciones/${n.id}/posponer`, {
    method: 'PATCH',
    reloj: '2026-11-28T08:00:00',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { minutos: 10 }
  });
  assert.equal(p.status, 200);
  assert.equal(p.data.data.estado, 'pospuesta');

  // A las 08:05:00 no aparece en pendientes
  const r1 = await peticion('/api/notificaciones?estado=pendientes', {
    reloj: '2026-11-28T08:05:00',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(r1.data.data.some(x => x.id === n.id), false);

  // A las 08:11:00 reaparece
  const r2 = await peticion('/api/notificaciones?estado=pendientes', {
    reloj: '2026-11-28T08:11:00',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(r2.data.data.some(x => x.id === n.id), true);
});

test('8. El docente solo ve sus notificaciones; la coordinación recibe lista vacía', async () => {
  ejecutar('DELETE FROM notificaciones');
  notificarDocente('usr-doc-001', {
    tipo: 'reserva_aprobada',
    titulo: 'Reserva aprobada',
    mensaje: 'Tu reserva fue aprobada',
    severidad: 'exito',
    creadaEn: '2026-11-28T09:00:00'
  });
  notificarTecnicos({
    tipo: 'reserva_por_autorizar',
    titulo: 'Solo técnicos',
    mensaje: 'Alerta operativa',
    severidad: 'aviso',
    requiereHecho: 1,
    claveBase: 'solo_tec',
    creadaEn: '2026-11-28T09:00:00'
  });

  const respDoc = await peticion('/api/notificaciones', {
    headers: { Authorization: `Bearer ${tokenDocente}` }
  });
  assert.equal(respDoc.status, 200);
  assert.equal(respDoc.data.data.length, 1);
  assert.equal(respDoc.data.data[0].tipo, 'reserva_aprobada');

  const respCoord = await peticion('/api/notificaciones', {
    headers: { Authorization: `Bearer ${tokenCoord}` }
  });
  assert.equal(respCoord.status, 200);
  assert.equal(respCoord.data.data.length, 0);
});

test('9. POST /:id/hecho de un montaje sin reserva responde 400 y la notificación sigue pendiente', async () => {
  ejecutar('DELETE FROM notificaciones');
  const n = crearNotificacion({
    tipo: 'montaje_pendiente',
    destinatarioId: 'usr-tec-001',
    titulo: 'Por autorizar',
    mensaje: 'Requiere hecho',
    severidad: 'aviso',
    requiereHecho: 1,
    creadaEn: '2026-11-28T10:00:00'
  });

  const resp = await peticion(`/api/notificaciones/${n.id}/hecho`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(resp.status, 400);
  assert.equal(resp.data.error.codigo, 'VALIDACION');

  const enDb = obtener('SELECT estado FROM notificaciones WHERE id = ?', [n.id]);
  assert.equal(enDb.estado, 'pendiente');
});

test('10. GET /resumen devuelve el contador y la más urgente', async () => {
  ejecutar('DELETE FROM notificaciones');
  ejecutar('DELETE FROM salidas_bienes');
  ejecutar('DELETE FROM reservas');
  crearNotificacion({
    tipo: 'practica_proxima',
    destinatarioId: 'usr-tec-001',
    titulo: 'Aviso',
    mensaje: 'Aviso',
    severidad: 'aviso',
    creadaEn: '2026-11-28T10:00:00'
  });
  crearNotificacion({
    tipo: 'prestamo_vencido',
    destinatarioId: 'usr-tec-001',
    titulo: 'Urgente',
    mensaje: 'Urgente',
    severidad: 'urgente',
    creadaEn: '2026-11-28T10:05:00'
  });

  const resp = await peticion('/api/notificaciones/resumen', {
    reloj: '2026-11-28T10:10:00',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(resp.status, 200);
  assert.equal(resp.data.data.pendientes, 2);
  assert.equal(resp.data.data.urgentes, 1);
  assert.equal(resp.data.data.masUrgente.titulo, 'Urgente');
});
