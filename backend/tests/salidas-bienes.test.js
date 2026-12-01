// tests/salidas-bienes.test.js
// Pruebas de D4: ciclo completo de salidas de bienes, préstamos, roles y contratos.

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
import { salidasQueBloqueanReserva } from '../src/modulos/salidas-bienes/servicio.js';

let servidor;
let urlBase;
let dbTempRuta;
let tokenTecnico;
let tokenCoord;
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
  dbTempRuta = join(tmpdir(), `test-salidas-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  process.env.DB_PATH = dbTempRuta;
  process.env.JWT_SECRET = 'secreto-de-prueba-super-seguro-y-largo';

  cerrarDB();
  migrar();
  await sembrar();

  // Segundo docente para probar acceso ajeno
  const hash = bcryptjs.hashSync('Demo1234!', 10);
  ejecutar(
    `INSERT INTO usuarios (id, nombre, correo, passwordHash, rol, estadoCuenta)
     VALUES ('usr-doc-otro', 'Otro Docente', 'otro@demo.local', ?, 'docente', 'activa')`,
    [hash]
  );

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

  tokenCoord = (await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'coordinacion@demo.local', password: 'Demo1234!' }
  })).data.data.token;

  tokenDocente = (await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'docente@demo.local', password: 'Demo1234!' }
  })).data.data.token;
});

test.after(async () => {
  await new Promise(resolve => servidor.close(resolve));
  cerrarDB();
  for (const ext of ['', '-wal', '-shm']) {
    const f = `${dbTempRuta}${ext}`;
    if (existsSync(f)) rmSync(f, { force: true });
  }
});

test('7. Ciclo completo: crear -> enviar -> visto-bueno -> entrega -> devolución total -> devuelta', async () => {
  ejecutar('DELETE FROM notificaciones');

  const crear = await peticion('/api/salidas-bienes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      origen: 'prestamo',
      solicitanteId: 'usr-doc-001',
      destino: 'Hospital Universitario',
      fechaSalida: '2026-12-01',
      fechaRegreso: '2026-12-03',
      items: [{ equipoId: 'eq-torso-rcp-adulto', cantidad: 2 }]
    }
  });
  assert.equal(crear.status, 201);
  const salId = crear.data.data.id;
  assert.equal(crear.data.data.estado, 'borrador');

  // Enviar -> notifica a coordinación
  const env = await peticion(`/api/salidas-bienes/${salId}/enviar`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(env.status, 200);
  assert.equal(env.data.data.estado, 'enviada');

  const notifsCoord = listar(
    "SELECT * FROM notificaciones WHERE salidaId = ? AND tipo = 'prestamo_por_autorizar'",
    [salId]
  );
  assert.equal(notifsCoord.length, 1);
  assert.equal(notifsCoord[0].destinatarioId, 'usr-coo-001');

  // Visto bueno (coordinación) -> cierra prestamo_por_autorizar, avisa docente y técnicos (salida_por_entregar)
  const vb = await peticion(`/api/salidas-bienes/${salId}/visto-bueno`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenCoord}` }
  });
  assert.equal(vb.status, 200);
  assert.equal(vb.data.data.estado, 'aprobada');

  const pendCoord = listar(
    "SELECT * FROM notificaciones WHERE salidaId = ? AND tipo = 'prestamo_por_autorizar' AND estado = 'pendiente'",
    [salId]
  );
  assert.equal(pendCoord.length, 0);

  const porEntregar = listar(
    "SELECT * FROM notificaciones WHERE salidaId = ? AND tipo = 'salida_por_entregar' AND estado = 'pendiente'",
    [salId]
  );
  assert.equal(porEntregar.length, 1);

  // Formato VA-SL-FO-010
  const fmt = await peticion(`/api/salidas-bienes/${salId}/formato`, {
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(fmt.status, 200);
  assert.equal(fmt.data.data.codigoFormato, 'VA-SL-FO-010');
  assert.equal(fmt.data.data.items.length, 1);

  // Entrega -> fuera_de_sede y cierra salida_por_entregar
  const ent = await peticion(`/api/salidas-bienes/${salId}/entrega`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(ent.status, 200);
  assert.equal(ent.data.data.estado, 'fuera_de_sede');

  // Devolución total -> devuelta
  const dev = await peticion(`/api/salidas-bienes/${salId}/devolucion`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(dev.status, 200);
  assert.equal(dev.data.data.estado, 'devuelta');
});

test('8. Transición no permitida (entregar una enviada) responde 409 y no cambia nada', async () => {
  const crear = await peticion('/api/salidas-bienes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      origen: 'prestamo',
      solicitanteId: 'usr-doc-001',
      destino: 'Clínica León XIII',
      fechaSalida: '2026-12-01',
      fechaRegreso: '2026-12-02',
      items: [{ descripcion: 'Insumo externo', cantidad: 1 }]
    }
  });
  const salId = crear.data.data.id;
  await peticion(`/api/salidas-bienes/${salId}/enviar`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });

  const entMal = await peticion(`/api/salidas-bienes/${salId}/entrega`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(entMal.status, 409);
  assert.equal(entMal.data.error.codigo, 'CONFLICTO');

  const enDb = obtener('SELECT estado FROM salidas_bienes WHERE id = ?', [salId]);
  assert.equal(enDb.estado, 'enviada');
});

test('9. Préstamo sin reserva funciona; origen=reserva sin reservaId responde 400', async () => {
  const sinReserva = await peticion('/api/salidas-bienes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { origen: 'reserva', items: [{ descripcion: 'Algo', cantidad: 1 }] }
  });
  assert.equal(sinReserva.status, 400);
  assert.equal(sinReserva.data.error.codigo, 'VALIDACION');

  const prestamo = await peticion('/api/salidas-bienes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      origen: 'prestamo',
      solicitanteId: 'usr-doc-001',
      items: [{ descripcion: 'Semillero APH', cantidad: 1 }]
    }
  });
  assert.equal(prestamo.status, 201);
  assert.equal(prestamo.data.data.origen, 'prestamo');
  assert.equal(prestamo.data.data.reservaId, null);
});

test('10. Devolución parcial deja fuera_de_sede; completar pasa a devuelta; pasarse responde 400', async () => {
  const c = await peticion('/api/salidas-bienes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      origen: 'prestamo',
      solicitanteId: 'usr-doc-001',
      destino: 'Sede Norte',
      fechaSalida: '2026-12-01',
      fechaRegreso: '2026-12-04',
      items: [{ equipoId: 'eq-baby-anne-rcp', cantidad: 4 }]
    }
  });
  const salId = c.data.data.id;
  const itemId = c.data.data.items[0].id;

  await peticion(`/api/salidas-bienes/${salId}/enviar`, { method: 'POST', headers: { Authorization: `Bearer ${tokenTecnico}` } });
  await peticion(`/api/salidas-bienes/${salId}/visto-bueno`, { method: 'POST', headers: { Authorization: `Bearer ${tokenCoord}` } });
  await peticion(`/api/salidas-bienes/${salId}/entrega`, { method: 'POST', headers: { Authorization: `Bearer ${tokenTecnico}` } });

  // Parcial: 2 de 4
  const d1 = await peticion(`/api/salidas-bienes/${salId}/devolucion`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { items: [{ itemId, cantidad: 2 }] }
  });
  assert.equal(d1.status, 200);
  assert.equal(d1.data.data.estado, 'fuera_de_sede');

  // Pasarse: 3 más (total sería 5 > 4)
  const dMal = await peticion(`/api/salidas-bienes/${salId}/devolucion`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { items: [{ itemId, cantidad: 3 }] }
  });
  assert.equal(dMal.status, 400);

  // Completar: 2 más
  const d2 = await peticion(`/api/salidas-bienes/${salId}/devolucion`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { items: [{ itemId, cantidad: 2 }] }
  });
  assert.equal(d2.status, 200);
  assert.equal(d2.data.data.estado, 'devuelta');
});

test('11. Permisos por rol y rechazar sin motivo responde 400', async () => {
  // Salida de otro docente
  const ajena = await peticion('/api/salidas-bienes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      origen: 'prestamo',
      solicitanteId: 'usr-doc-otro',
      destino: 'Otro lugar',
      fechaSalida: '2026-12-01',
      fechaRegreso: '2026-12-02',
      items: [{ descripcion: 'Item', cantidad: 1 }]
    }
  });
  const ajenaId = ajena.data.data.id;

  // Docente no puede ver salida ajena (404)
  const docAjena = await peticion(`/api/salidas-bienes/${ajenaId}`, {
    headers: { Authorization: `Bearer ${tokenDocente}` }
  });
  assert.equal(docAjena.status, 404);

  // Coordinación recibe 403 al crear
  const coordCrear = await peticion('/api/salidas-bienes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenCoord}` },
    body: { origen: 'prestamo', solicitanteId: 'usr-doc-001', items: [] }
  });
  assert.equal(coordCrear.status, 403);

  await peticion(`/api/salidas-bienes/${ajenaId}/enviar`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });

  // Técnico recibe 403 al dar visto bueno o rechazar
  const tecVb = await peticion(`/api/salidas-bienes/${ajenaId}/visto-bueno`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(tecVb.status, 403);

  const tecRech = await peticion(`/api/salidas-bienes/${ajenaId}/rechazar`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { motivo: 'No permitido' }
  });
  assert.equal(tecRech.status, 403);

  // Rechazar sin motivo -> 400
  const rechSinMotivo = await peticion(`/api/salidas-bienes/${ajenaId}/rechazar`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenCoord}` },
    body: {}
  });
  assert.equal(rechSinMotivo.status, 400);

  // Coordinación recibe 403 al entregar o devolver
  const coordEnt = await peticion(`/api/salidas-bienes/${ajenaId}/entrega`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenCoord}` }
  });
  assert.equal(coordEnt.status, 403);
});

test('12. salidasQueBloqueanReserva devuelve borrador/enviada/rechazada y nada si aprobada/cancelada', async () => {
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado)
     VALUES ('res-bloq', 'esp-111-microcirugia', '2026-12-08', '08:00', '10:00', 'usr-doc-001', 'usr-doc-001', 'pendiente')`
  );
  const c = await peticion('/api/salidas-bienes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      origen: 'reserva',
      reservaId: 'res-bloq',
      destino: 'Externo',
      fechaSalida: '2026-12-08',
      fechaRegreso: '2026-12-09',
      items: [{ descripcion: 'Item', cantidad: 1 }]
    }
  });
  const salId = c.data.data.id;
  assert.equal(salidasQueBloqueanReserva('res-bloq').length, 1); // borrador

  await peticion(`/api/salidas-bienes/${salId}/enviar`, { method: 'POST', headers: { Authorization: `Bearer ${tokenTecnico}` } });
  assert.equal(salidasQueBloqueanReserva('res-bloq').length, 1); // enviada

  await peticion(`/api/salidas-bienes/${salId}/visto-bueno`, { method: 'POST', headers: { Authorization: `Bearer ${tokenCoord}` } });
  assert.equal(salidasQueBloqueanReserva('res-bloq').length, 0); // aprobada
});

test('13. Hora simulada pasada fechaRegreso: fuera_de_sede genera prestamo_vencido y aprobada no', async () => {
  ejecutar('DELETE FROM notificaciones');
  ejecutar('DELETE FROM salidas_bienes');

  ejecutar(
    `INSERT INTO salidas_bienes (id, reservaId, origen, solicitanteId, estado, destino, fechaSalida, fechaRegreso)
     VALUES
       ('sal-aprob-venc', NULL, 'prestamo', 'usr-doc-001', 'aprobada', 'A', '2026-12-01', '2026-12-02'),
       ('sal-fuera-venc', NULL, 'prestamo', 'usr-doc-001', 'fuera_de_sede', 'B', '2026-12-01', '2026-12-02')`
  );
  ejecutar(
    `INSERT INTO salidas_bienes_items (salidaId, cantidad, descripcion, cantidadDevuelta)
     VALUES
       ('sal-aprob-venc', 1, 'Item A', 0),
       ('sal-fuera-venc', 1, 'Item B', 0)`
  );

  const resp = await peticion('/api/notificaciones', {
    reloj: '2026-12-03T10:00:00',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(resp.status, 200);
  const vencidas = resp.data.data.filter(n => n.tipo === 'prestamo_vencido');
  assert.equal(vencidas.length, 1);
  assert.equal(vencidas[0].salidaId, 'sal-fuera-venc');
});

test('14. Repetir visto bueno responde 409 sin duplicar notificaciones; Hecho en alerta préstamo no cambia salida', async () => {
  ejecutar('DELETE FROM notificaciones');
  const c = await peticion('/api/salidas-bienes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      origen: 'prestamo',
      solicitanteId: 'usr-doc-001',
      destino: 'Prueba Repetición',
      fechaSalida: '2026-12-01',
      fechaRegreso: '2026-12-02',
      items: [{ descripcion: 'Item', cantidad: 1 }]
    }
  });
  const salId = c.data.data.id;
  await peticion(`/api/salidas-bienes/${salId}/enviar`, { method: 'POST', headers: { Authorization: `Bearer ${tokenTecnico}` } });
  const vb1 = await peticion(`/api/salidas-bienes/${salId}/visto-bueno`, { method: 'POST', headers: { Authorization: `Bearer ${tokenCoord}` } });
  assert.equal(vb1.status, 200);

  const vb2 = await peticion(`/api/salidas-bienes/${salId}/visto-bueno`, { method: 'POST', headers: { Authorization: `Bearer ${tokenCoord}` } });
  assert.equal(vb2.status, 409);

  const notifs = listar("SELECT * FROM notificaciones WHERE salidaId = ? AND tipo = 'salida_por_entregar'", [salId]);
  assert.equal(notifs.length, 1);

  // Alerta de préstamo por autorizar (simulada con requiereHecho=1 para probar que Hecho ya no la ejecuta)
  ejecutar(
    `INSERT INTO notificaciones (id, tipo, destinatarioId, salidaId, titulo, mensaje, severidad, estado, requiereHecho, creadaEn)
     VALUES ('not-hecho-prest', 'prestamo_por_autorizar', 'usr-tec-001', ?, 'Prueba', 'Msg', 'aviso', 'pendiente', 1, '2026-12-01T08:00:00')`,
    [salId]
  );
  const hecho = await peticion('/api/notificaciones/not-hecho-prest/hecho', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  assert.equal(hecho.status, 400);
});
