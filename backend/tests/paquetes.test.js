// tests/paquetes.test.js
// Pruebas de D3: paquetes de instrumental, estadoEfectivo y verificación.

import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { migrar } from '../src/db/migrar.js';
import { sembrar } from '../src/db/sembrar.js';
import { cerrarDB, ejecutar, listar } from '../src/db/index.js';
import { crearApp } from '../src/app.js';

let servidor;
let urlBase;
let dbTempRuta;
let tokenTecnico;
let tokenDocente;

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
  dbTempRuta = join(tmpdir(), `test-paquetes-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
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

  tokenTecnico = (await peticion('/api/auth/login', {
    method: 'POST',
    body: { correo: 'tecnico@demo.local', password: 'Demo1234!' }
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

test('15. Crear paquete con piezas; estado=reservado en el cuerpo responde 400', async () => {
  const crear = await peticion('/api/equipos/paquetes', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: {
      nombre: 'Caja de Toracostomía Test',
      descripcion: 'Prueba',
      piezas: [
        { nombre: 'Pinza Kelly', cantidad: 2 },
        { nombre: 'Tijera Mayo', cantidad: 1 }
      ]
    }
  });
  assert.equal(crear.status, 201);
  assert.equal(crear.data.data.piezas.length, 2);
  assert.equal(crear.data.data.incompleto, false);

  const editMal = await peticion(`/api/equipos/paquetes/${crear.data.data.id}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { estado: 'reservado' }
  });
  assert.equal(editMal.status, 400);
  assert.equal(editMal.data.error.codigo, 'VALIDACION');
});

test('16. estadoEfectivo cambia a reservado en franja de reserva y vuelve a disponible fuera de ella', async () => {
  ejecutar(
    `INSERT INTO reservas (id, espacioId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estado)
     VALUES ('res-paq-1', 'esp-111-microcirugia', '2026-12-05', '08:00', '10:00', 'usr-doc-001', 'usr-doc-001', 'confirmada')`
  );
  ejecutar(
    `INSERT INTO reserva_paquetes (reservaId, paqueteId) VALUES ('res-paq-1', 'paq-001')`
  );

  const enFranja = await peticion('/api/equipos/paquetes?fecha=2026-12-05&horaInicio=09:00&horaFin=11:00', {
    headers: { Authorization: `Bearer ${tokenDocente}` }
  });
  assert.equal(enFranja.status, 200);
  const paq1En = enFranja.data.data.find(p => p.id === 'paq-001');
  assert.equal(paq1En.estadoEfectivo, 'reservado');

  const fueraFranja = await peticion('/api/equipos/paquetes?fecha=2026-12-05&horaInicio=10:00&horaFin=12:00', {
    headers: { Authorization: `Bearer ${tokenDocente}` }
  });
  const paq1Fuera = fueraFranja.data.data.find(p => p.id === 'paq-001');
  assert.equal(paq1Fuera.estadoEfectivo, 'disponible');
});

test('17. Verificar con faltantes crea instrumental_incompleto por técnico, no duplica, y sin faltantes la cierra', async () => {
  ejecutar('DELETE FROM notificaciones');

  const getP = await peticion('/api/equipos/paquetes/paq-002', {
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  const piezaId = getP.data.data.piezas[0].id;

  // Verificar con 1 faltante
  const v1 = await peticion('/api/equipos/paquetes/paq-002/verificacion', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { piezas: [{ piezaId, cantidadFaltante: 1 }] }
  });
  assert.equal(v1.status, 200);
  assert.equal(v1.data.data.incompleto, true);

  let notifs = listar("SELECT * FROM notificaciones WHERE paqueteId = 'paq-002' AND tipo = 'instrumental_incompleto' AND estado = 'pendiente'");
  assert.equal(notifs.length, 1);

  // Verificar otra vez con faltantes -> no duplica
  await peticion('/api/equipos/paquetes/paq-002/verificacion', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { piezas: [{ piezaId, cantidadFaltante: 1 }] }
  });
  notifs = listar("SELECT * FROM notificaciones WHERE paqueteId = 'paq-002' AND tipo = 'instrumental_incompleto'");
  assert.equal(notifs.length, 1);

  // Verificar sin faltantes -> cierra la alerta
  const v2 = await peticion('/api/equipos/paquetes/paq-002/verificacion', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { piezas: [{ piezaId, cantidadFaltante: 0 }] }
  });
  assert.equal(v2.status, 200);
  assert.equal(v2.data.data.incompleto, false);

  const pendientes = listar("SELECT * FROM notificaciones WHERE paqueteId = 'paq-002' AND tipo = 'instrumental_incompleto' AND estado = 'pendiente'");
  assert.equal(pendientes.length, 0);
});

test('18. cantidadFaltante mayor que cantidad responde 400', async () => {
  const getP = await peticion('/api/equipos/paquetes/paq-002', {
    headers: { Authorization: `Bearer ${tokenTecnico}` }
  });
  const pieza = getP.data.data.piezas[0];

  const resp = await peticion('/api/equipos/paquetes/paq-002/verificacion', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenTecnico}` },
    body: { piezas: [{ piezaId: pieza.id, cantidadFaltante: pieza.cantidad + 1 }] }
  });
  assert.equal(resp.status, 400);
  assert.equal(resp.data.error.codigo, 'VALIDACION');
});
