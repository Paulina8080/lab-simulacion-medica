// tests/parteC.test.js
// Pruebas de la parte C: espacios, prácticas, seguimiento y carga de datos reales del laboratorio.

import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { migrar } from '../src/db/migrar.js';
import { sembrar } from '../src/db/sembrar.js';
import { cerrarDB, ejecutar, listar, obtener } from '../src/db/index.js';
import { fijarRelojDePrueba } from '../src/utils/reloj.js';
import { crearApp } from '../src/app.js';
import { franjasLibres } from '../src/modulos/espacios/servicio.js';
import { diasDeAtencion } from '../src/modulos/seguimiento/servicio.js';
import { cargarHistorico } from '../src/db/datosLaboratorio.js';

let servidor;
let urlBase;
let dbTempRuta;
let tokenTecnico;
let tokenCoord;
let tokenDocente;

const RELOJ = '2026-06-01T08:00:00'; // lunes 1 de junio de 2026

function dia(n) {
  const d = new Date('2026-06-01T00:00:00Z');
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

async function token(correo) {
  const r = await peticion('/api/auth/login', { method: 'POST', body: { correo, password: 'Demo1234!' } });
  return r.data.data.token;
}

/** Reserva directa en la base (para estadísticas en fechas pasadas). */
function reservaDirecta({ id, espacioId, fecha, horaInicio, horaFin, estado = 'confirmada', asistencia = null, practicaId = null, estudiantes = 10, programa = 'Medicina', equipos = [] }) {
  ejecutar(
    `INSERT INTO reservas (id, espacioId, practicaId, fecha, horaInicio, horaFin, docenteId, creadaPorId, estudiantes, programa, estado, asistencia)
     VALUES (?, ?, ?, ?, ?, ?, 'usr-doc-001', 'usr-doc-001', ?, ?, ?, ?)`,
    [id, espacioId, practicaId, fecha, horaInicio, horaFin, estudiantes, programa, estado, asistencia]
  );
  ejecutar('INSERT INTO reserva_sesiones (reservaId, fecha, asistencia) VALUES (?, ?, ?)', [id, fecha, asistencia]);
  ejecutar('INSERT INTO reserva_espacios (reservaId, espacioId) VALUES (?, ?)', [id, espacioId]);
  for (const [equipoId, cantidad] of equipos) {
    ejecutar('INSERT INTO reserva_equipos (reservaId, equipoId, cantidad) VALUES (?, ?, ?)', [id, equipoId, cantidad]);
  }
}

test.before(async () => {
  fijarRelojDePrueba(RELOJ);
  dbTempRuta = join(tmpdir(), `test-parteC-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  process.env.DB_PATH = dbTempRuta;
  process.env.JWT_SECRET = 'secreto-de-prueba-super-seguro-y-largo';

  cerrarDB();
  migrar();
  await sembrar();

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
});

test.after(async () => {
  await new Promise((resolve) => servidor.close(resolve));
  cerrarDB();
  for (const ext of ['', '-wal', '-shm']) {
    const f = `${dbTempRuta}${ext}`;
    if (existsSync(f)) rmSync(f, { force: true });
  }
});

test('C0. No hay reloj simulado: el encabezado X-Reloj-Simulado no cambia la hora del servidor', async () => {
  fijarRelojDePrueba(null);
  try {
    const resp = await fetch(`${urlBase}/api/salud`, { headers: { 'X-Reloj-Simulado': '2000-01-01T00:00:00' } });
    const { data } = await resp.json();
    assert.ok(!data.hora.startsWith('2000-'), data.hora);
  } finally {
    fijarRelojDePrueba(RELOJ);
  }
});

/* ------------------------------------------------------------------ */
/* Semillas                                                            */
/* ------------------------------------------------------------------ */

test('C1. Semillas: catálogo completo y 8 prácticas estandarizadas con sus listas', () => {
  const catalogo = listar('SELECT id FROM practicas WHERE estandarizada = 0');
  assert.equal(catalogo.length, 141);
  const estandarizadas = listar('SELECT id FROM practicas WHERE estandarizada = 1 ORDER BY id').map((p) => p.id);
  assert.deepEqual(estandarizadas, ['pr-001', 'pr-002', 'pr-003', 'pr-004', 'pr-005', 'pr-006', 'pr-007', 'pr-008']);

  // Los equipos de las estandarizadas son del inventario real; lo que no está queda como insumo 'equipo'
  const equiposPr1 = listar("SELECT equipoId FROM practica_equipos WHERE practicaId = 'pr-001'");
  assert.equal(equiposPr1.length, 11);
  const equiposPr6 = listar("SELECT equipoId FROM practica_equipos WHERE practicaId = 'pr-006'");
  assert.equal(equiposPr6.length, 7);
  assert.ok(obtener("SELECT 1 AS x FROM practica_insumos WHERE practicaId = 'pr-006' AND nombre = 'Megacode Junior con monitoreo' AND categoria = 'equipo'"));
  assert.ok(obtener("SELECT 1 AS x FROM practica_paquetes WHERE practicaId = 'pr-002' AND paqueteId = 'paq-004'"));
});

test('C1b. Inventario real: 37 tipos con las 108 placas del Excel', () => {
  assert.equal(listar('SELECT COUNT(*) AS n FROM equipos')[0].n, 37);
  assert.equal(listar('SELECT COUNT(*) AS n FROM equipo_placas')[0].n, 108);
  const torso = obtener("SELECT * FROM equipos WHERE id = 'eq-torso-rcp-adulto'");
  assert.equal(torso.nombre, 'Torso RCP adulto');
  assert.equal(torso.cantidadTotal, 8);
  assert.equal(torso.control, 'cantidad');
  assert.equal(torso.numeroInventario, null);
  // Un solo número queda en el equipo
  const simman = obtener("SELECT * FROM equipos WHERE id = 'eq-simman-3g'");
  assert.equal(simman.numeroInventario, '157739-1');
  assert.equal(simman.control, 'unidad');
  // Nombres distintos del mismo tipo se agrupan y los repetidos se cuentan
  assert.equal(obtener("SELECT cantidadTotal FROM equipos WHERE id = 'eq-simulador-ovace-adulto'").cantidadTotal, 3);
  assert.equal(obtener("SELECT cantidadTotal FROM equipos WHERE id = 'eq-cabeza-via-aerea-adulto'").cantidadTotal, 4);
  assert.equal(obtener("SELECT cantidadTotal FROM equipos WHERE id = 'eq-carro-paro'").cantidadTotal, 3);
  assert.equal(obtener("SELECT kit FROM equipo_placas WHERE numeroInventario = '157739-4'").kit, 'Kit SimMan 3G');
});

test('C2. Las semillas son idempotentes', async () => {
  const antes = listar('SELECT COUNT(*) AS n FROM practica_insumos')[0].n;
  await sembrar();
  assert.equal(listar('SELECT COUNT(*) AS n FROM practicas')[0].n, 149);
  assert.equal(listar('SELECT COUNT(*) AS n FROM practica_insumos')[0].n, antes);
  assert.equal(listar('SELECT COUNT(*) AS n FROM espacios')[0].n, 22);
});

/* ------------------------------------------------------------------ */
/* Espacios                                                            */
/* ------------------------------------------------------------------ */

test('C3. GET /api/espacios clasifica aulas completas, módulos y salas, y filtra', async () => {
  const r = await peticion('/api/espacios', { token: tokenDocente });
  assert.equal(r.status, 200);
  assert.equal(r.data.meta.total, 22);
  const porId = Object.fromEntries(r.data.data.map((e) => [e.id, e]));
  assert.equal(porId['esp-207-completa'].clase, 'aula_completa');
  assert.deepEqual(porId['esp-207-completa'].modulosIds, ['esp-207-m1', 'esp-207-m2', 'esp-207-m3', 'esp-207-m4']);
  assert.equal(porId['esp-210-m2'].clase, 'modulo');
  assert.equal(porId['esp-210-m2'].aulaCompletaId, 'esp-210-completa');
  assert.equal(porId['esp-307-sectra'].clase, 'sala');
  assert.equal(porId['esp-207-m1'].esModulo, true);

  const externos = await peticion('/api/espacios?tipo=externo', { token: tokenDocente });
  assert.deepEqual(externos.data.data.map((e) => e.id).sort(), ['esp-aulas-facultad', 'esp-ceaph']);

  const grandes = await peticion('/api/espacios?capacidadMin=25&tipo=laboratorio', { token: tokenDocente });
  assert.deepEqual(grandes.data.data.map((e) => e.id).sort(), ['esp-201-maternidad', 'esp-207-completa', 'esp-casa-transmision']);

  const buscar = await peticion('/api/espacios?buscar=ecografia', { token: tokenDocente });
  assert.deepEqual(buscar.data.data.map((e) => e.id), ['esp-310-ecografia']);

  const arbol = await peticion('/api/espacios/arbol', { token: tokenDocente });
  const piso2 = arbol.data.data.find((z) => z.zona === 'Piso 2');
  assert.equal(piso2.aulas.find((a) => a.aula === '207').espacios.length, 5);
});

test('C4. GET /api/espacios/:id trae las prácticas que se hacen allí', async () => {
  const r = await peticion('/api/espacios/esp-207-completa', { token: tokenDocente });
  assert.equal(r.status, 200);
  const ids = r.data.data.practicas.map((p) => p.id);
  for (const id of ['pr-001', 'pr-002', 'pr-005', 'pr-006', 'pr-007', 'pr-008']) assert.ok(ids.includes(id), id);
  assert.equal(r.data.data.practicas.find((p) => p.id === 'pr-001').principal, true);

  const no = await peticion('/api/espacios/esp-no-existe', { token: tokenDocente });
  assert.equal(no.status, 404);
});

test('C5. franjasLibres descuenta las ocupaciones con el montaje a ambos lados', () => {
  const libres = franjasLibres(
    [{ horaInicio: '08:00', horaFin: '10:00' }, { horaInicio: '10:20', horaFin: '12:00' }, { horaInicio: '18:00', horaFin: '19:00' }],
    { apertura: '06:00', cierre: '19:00' },
    15
  );
  assert.deepEqual(libres, [
    { desde: '06:00', hasta: '07:45', minutos: 105 },
    { desde: '12:15', hasta: '17:45', minutos: 330 }
  ]);
  assert.equal(diasDeAtencion('2026-06-01', '2026-06-07'), 6); // lunes a sábado
});

let reservaModulo;

test('C6. Ocupación del día: un módulo reservado ocupa también el aula completa', async () => {
  const crear = await peticion('/api/reservas', {
    method: 'POST',
    token: tokenDocente,
    body: {
      practicaId: 'pr-002', espacioId: 'esp-207-m1', fecha: dia(14),
      horaInicio: '08:00', horaFin: '10:00', estudiantes: 8
    }
  });
  assert.equal(crear.status, 201, JSON.stringify(crear.data));
  reservaModulo = crear.data.data.id;
  // pr-002 se hace en el aula 207 completa: un módulo del mismo aula no genera aviso de espacio
  assert.ok(!crear.data.meta.advertencias.some((a) => a.includes('se hace normalmente')));

  const aula = await peticion(`/api/espacios/esp-207-completa/ocupacion?fecha=${dia(14)}`, { token: tokenDocente });
  assert.equal(aula.status, 200);
  assert.equal(aula.data.data.ocupaciones.length, 1);
  assert.equal(aula.data.data.ocupaciones[0].directa, false);
  assert.equal(aula.data.data.ocupaciones[0].practica, 'Vía aérea y ritmos de paro adulto');
  assert.deepEqual(aula.data.data.libres[0], { desde: '06:00', hasta: '07:45', minutos: 105 });
  assert.equal(aula.data.data.libres[1].desde, '10:15');

  // Otro módulo del mismo aula sigue libre todo el día
  const m2 = await peticion(`/api/espacios/esp-207-m2/ocupacion?fecha=${dia(14)}`, { token: tokenDocente });
  assert.equal(m2.data.data.ocupaciones.length, 0);
  assert.deepEqual(m2.data.data.libres, [{ desde: '06:00', hasta: '19:00', minutos: 780 }]);

  const sinFecha = await peticion('/api/espacios/esp-207-m2/ocupacion', { token: tokenDocente });
  assert.equal(sinFecha.status, 400);
});

test('C7. GET /api/espacios/disponibles ordena libres y permitidos para la práctica', async () => {
  const q = `fecha=${dia(14)}&horaInicio=09:00&horaFin=11:00&estudiantes=12&practicaId=pr-002`;
  const r = await peticion(`/api/espacios/disponibles?${q}`, { token: tokenDocente });
  assert.equal(r.status, 200);
  const porId = Object.fromEntries(r.data.data.map((x) => [x.espacio.id, x]));
  assert.equal(porId['esp-207-m1'].libre, false);
  assert.equal(porId['esp-207-m1'].motivo, 'choque');
  assert.equal(porId['esp-207-completa'].libre, false);
  assert.equal(porId['esp-207-m2'].libre, true);
  assert.equal(porId['esp-207-m2'].permitidoParaPractica, true); // módulo del aula permitida
  assert.equal(porId['esp-207-m2'].aforoSuficiente, false);
  assert.equal(porId['esp-111-microcirugia'].permitidoParaPractica, false);
  // Primero los libres y permitidos
  assert.equal(r.data.data[0].libre, true);
  assert.equal(r.data.data[0].permitidoParaPractica, true);
  assert.equal(r.data.data.at(-1).libre, false);

  const mal = await peticion(`/api/espacios/disponibles?fecha=${dia(14)}&horaInicio=11:00&horaFin=09:00`, { token: tokenDocente });
  assert.equal(mal.status, 400);
});

test('C8. PATCH /api/espacios/:id: mantenimiento lista las reservas afectadas; permisos', async () => {
  const docente = await peticion('/api/espacios/esp-207-completa', { method: 'PATCH', token: tokenDocente, body: { estado: 'mantenimiento' } });
  assert.equal(docente.status, 403);

  const r = await peticion('/api/espacios/esp-207-completa', { method: 'PATCH', token: tokenTecnico, body: { estado: 'mantenimiento', observaciones: 'Cambio de piso' } });
  assert.equal(r.status, 200);
  assert.equal(r.data.data.estado, 'mantenimiento');
  assert.ok(r.data.data.reservasAfectadas.some((x) => x.reservaId === reservaModulo));

  const ocup = await peticion(`/api/espacios/esp-207-completa/ocupacion?fecha=${dia(14)}`, { token: tokenDocente });
  assert.equal(ocup.data.data.enMantenimiento, true);
  assert.deepEqual(ocup.data.data.libres, []);

  const vuelve = await peticion('/api/espacios/esp-207-completa', { method: 'PATCH', token: tokenCoord, body: { estado: 'disponible', capacidad: 30 } });
  assert.equal(vuelve.status, 200);
  assert.equal(vuelve.data.data.capacidad, 30);
  assert.deepEqual(vuelve.data.data.reservasAfectadas, []);

  const invalido = await peticion('/api/espacios/esp-207-completa', { method: 'PATCH', token: tokenCoord, body: { capacidad: 0 } });
  assert.equal(invalido.status, 400);
});

test('C9. POST /api/espacios: solo coordinación; un módulo exige aula', async () => {
  const tecnico = await peticion('/api/espacios', { method: 'POST', token: tokenTecnico, body: { nombre: 'Sala nueva', zona: 'Piso 4', capacidad: 12 } });
  assert.equal(tecnico.status, 403);

  const sinAula = await peticion('/api/espacios', { method: 'POST', token: tokenCoord, body: { nombre: 'Módulo suelto', zona: 'Piso 4', capacidad: 8, esModulo: true } });
  assert.equal(sinAula.status, 400);

  const r = await peticion('/api/espacios', { method: 'POST', token: tokenCoord, body: { nombre: 'Sala nueva', zona: 'Piso 4', capacidad: 12, descripcion: 'Prueba' } });
  assert.equal(r.status, 201);
  assert.equal(r.data.data.clase, 'sala');
  assert.equal(r.data.data.tipo, 'laboratorio');
});

/* ------------------------------------------------------------------ */
/* Prácticas                                                           */
/* ------------------------------------------------------------------ */

test('C10. GET /api/practicas lista y filtra el catálogo', async () => {
  const todas = await peticion('/api/practicas', { token: tokenDocente });
  assert.equal(todas.status, 200);
  assert.equal(todas.data.meta.total, 149);
  assert.equal(todas.data.data[0].estandarizada, true); // las estandarizadas van primero

  const iq = await peticion('/api/practicas?categoria=IQ', { token: tokenDocente });
  assert.equal(iq.data.meta.total, 10);

  const est = await peticion('/api/practicas?estandarizada=true', { token: tokenDocente });
  assert.equal(est.data.meta.total, 8);
  const pr1 = est.data.data.find((p) => p.id === 'pr-001');
  assert.equal(pr1.numEstaciones, 6);
  assert.equal(pr1.numEquipos, 11);
  assert.equal(pr1.espacioNombre, 'Macrosimulación, aula completa');
  assert.ok(Array.isArray(pr1.supuestos));

  const buscar = await peticion('/api/practicas?buscar=codigo%20rojo', { token: tokenDocente });
  assert.ok(buscar.data.data.some((p) => p.id === 'pr-003'));
  assert.ok(buscar.data.data.some((p) => p.id === 'pr-med-codigo-rojo'));

  const enEspacio = await peticion('/api/practicas?espacioId=esp-210-completa', { token: tokenDocente });
  assert.deepEqual(enEspacio.data.data.map((p) => p.id), ['pr-003']);

  const cats = await peticion('/api/practicas/categorias', { token: tokenDocente });
  const med = cats.data.data.find((c) => c.categoria === 'Pregrado_Laboratorio');
  assert.equal(med.programa, 'Medicina');
  assert.equal(med.estandarizadas, 8);
});

test('C11. GET /api/practicas/:id trae estaciones, espacios, equipos, paquetes e insumos', async () => {
  const r = await peticion('/api/practicas/pr-002', { token: tokenDocente });
  assert.equal(r.status, 200);
  const p = r.data.data;
  assert.equal(p.estaciones.length, 6);
  assert.equal(p.espacios[0].espacioId, 'esp-207-completa');
  assert.equal(p.espacios[0].principal, true);
  assert.ok(p.equipos.some((e) => e.equipoId === 'eq-cabeza-via-aerea-adulto' && e.estudiantesPorUnidad === 3));
  assert.deepEqual(p.paquetes.map((x) => x.id), ['paq-004']);
  assert.ok(p.insumos.some((i) => i.categoria === 'instrumental'));

  const no = await peticion('/api/practicas/pr-nada', { token: tokenDocente });
  assert.equal(no.status, 404);
});

test('C12. GET /api/practicas/:id/recursos calcula unidades y faltantes', async () => {
  const r14 = await peticion('/api/practicas/pr-001/recursos?estudiantes=14', { token: tokenDocente });
  assert.equal(r14.status, 200);
  const torso = r14.data.data.equipos.find((e) => e.equipoId === 'eq-torso-rcp-adulto');
  assert.equal(torso.necesarias, 7);
  assert.equal(torso.alcanza, true);
  assert.equal(r14.data.data.excedeMaximo, false);
  assert.equal(r14.data.data.insumos.find((i) => i.nombre === 'Colchoneta').necesarias, 6);

  const r20 = await peticion('/api/practicas/pr-001/recursos?estudiantes=20', { token: tokenDocente });
  assert.equal(r20.data.data.excedeMaximo, true);
  assert.ok(r20.data.data.faltantes.some((e) => e.equipoId === 'eq-torso-rcp-pediatrico')); // 10 > 7

  // Con franja: la reserva de C6 usa 1 SimMan 3G de 08:00 a 10:00
  const franja = await peticion(`/api/practicas/pr-005/recursos?estudiantes=12&fecha=${dia(14)}&horaInicio=09:00&horaFin=11:00`, { token: tokenDocente });
  const simman = franja.data.data.equipos.find((e) => e.equipoId === 'eq-simman-3g');
  assert.equal(simman.libres, 0);
  assert.equal(simman.alcanza, false);

  const incompleta = await peticion(`/api/practicas/pr-001/recursos?estudiantes=10&fecha=${dia(14)}`, { token: tokenDocente });
  assert.equal(incompleta.status, 400);
});

test('C13. POST y PATCH /api/practicas: estandarizar, reemplazar listas y desactivar', async () => {
  const docente = await peticion('/api/practicas', { method: 'POST', token: tokenDocente, body: { nombre: 'X' } });
  assert.equal(docente.status, 403);

  const malo = await peticion('/api/practicas', {
    method: 'POST', token: tokenTecnico,
    body: { nombre: 'Práctica rota', equipos: [{ equipoId: 'eq-no-existe', cantidad: 1 }] }
  });
  assert.equal(malo.status, 400);
  assert.equal(malo.data.error.detalles[0].campo, 'equipos.0.equipoId');

  const crear = await peticion('/api/practicas', {
    method: 'POST', token: tokenTecnico,
    body: {
      nombre: 'Taller de vía aérea básica', categoria: 'Pregrado_Laboratorio', programa: 'Medicina', area: 'Adultos',
      estandarizada: true, duracionMin: 120, maxEstudiantes: 8,
      estaciones: ['Ventilación con BVM', 'Cánulas'],
      espacios: [{ espacioId: 'esp-207-m3' }, { espacioId: 'esp-207-m4', principal: true }],
      equipos: [{ equipoId: 'eq-cilindro-oxigeno', cantidad: 2 }],
      insumos: [{ nombre: 'Cánulas de Guedel', categoria: 'insumo', cantidad: 4 }],
      semestres: [{ programa: 'Medicina', semestre: 9 }],
      supuestos: ['Parejas por maniquí.']
    }
  });
  assert.equal(crear.status, 201, JSON.stringify(crear.data));
  const id = crear.data.data.id;
  assert.equal(crear.data.data.espacioId, 'esp-207-m4');
  assert.equal(crear.data.data.grupoReferencia, 8);
  assert.deepEqual(crear.data.data.semestres, [{ programa: 'Medicina', semestre: 9 }]);

  const editar = await peticion(`/api/practicas/${id}`, {
    method: 'PATCH', token: tokenCoord, body: { estaciones: ['Única estación'], maxEstudiantes: 10 }
  });
  assert.equal(editar.status, 200);
  assert.deepEqual(editar.data.data.estaciones, ['Única estación']);
  assert.equal(editar.data.data.maxEstudiantes, 10);
  assert.equal(editar.data.data.equipos.length, 1); // las listas que no llegan no cambian

  const semestre = await peticion('/api/practicas?semestre=9', { token: tokenDocente });
  assert.deepEqual(semestre.data.data.map((p) => p.id), [id]);

  await peticion(`/api/practicas/${id}`, { method: 'PATCH', token: tokenCoord, body: { activa: false } });
  const activas = await peticion('/api/practicas?estandarizada=true', { token: tokenDocente });
  assert.ok(!activas.data.data.some((p) => p.id === id));
  const inactivas = await peticion('/api/practicas?activa=false', { token: tokenDocente });
  assert.deepEqual(inactivas.data.data.map((p) => p.id), [id]);
});

/* ------------------------------------------------------------------ */
/* Ajustes en reservas                                                 */
/* ------------------------------------------------------------------ */

test('C14. Reservas: "Otro" exige practicaTexto y el espacio fuera de la práctica genera aviso', async () => {
  const base = { practicaId: 'pr-iq-otro', espacioId: 'esp-111-microcirugia', fecha: dia(21), horaInicio: '08:00', horaFin: '10:00', estudiantes: 6 };
  const sinTexto = await peticion('/api/reservas', { method: 'POST', token: tokenDocente, body: base });
  assert.equal(sinTexto.status, 400);
  assert.ok(sinTexto.data.error.detalles.some((d) => d.campo === 'practicaTexto'));

  const conTexto = await peticion('/api/reservas', { method: 'POST', token: tokenDocente, body: { ...base, practicaTexto: 'Taller de suturas finas' } });
  assert.equal(conTexto.status, 201, JSON.stringify(conTexto.data));
  assert.equal(conTexto.data.data.practicaTexto, 'Taller de suturas finas');

  const fuera = await peticion('/api/reservas', {
    method: 'POST', token: tokenDocente,
    body: { practicaId: 'pr-007', espacioId: 'esp-309-debriefing', fecha: dia(22), horaInicio: '08:00', horaFin: '11:00', estudiantes: 8 }
  });
  assert.equal(fuera.status, 201, JSON.stringify(fuera.data));
  assert.ok(fuera.data.meta.advertencias.some((a) => a.includes('se hace normalmente en Macrosimulación, aula completa')));
});

test('C14b. Reservas apartan el instrumental de la práctica y no comparten la misma caja', async () => {
  // La reserva de C6 (pr-002, 08:00 a 10:00) ya apartó el kit de vía aérea difícil
  const det = await peticion(`/api/reservas/${reservaModulo}`, { token: tokenDocente });
  assert.deepEqual(det.data.data.paquetes.map((p) => p.id), ['paq-004']);

  const conKit = await peticion('/api/practicas', {
    method: 'POST', token: tokenTecnico, body: { nombre: 'Taller de intubación', paquetes: ['paq-004'], maxEstudiantes: 10 }
  });
  const base = { practicaId: conKit.data.data.id, espacioId: 'esp-307-sectra', fecha: dia(14), estudiantes: 6 };

  const cruce = await peticion('/api/reservas', { method: 'POST', token: tokenDocente, body: { ...base, horaInicio: '09:00', horaFin: '11:00' } });
  assert.equal(cruce.status, 409);
  assert.ok(cruce.data.error.mensaje.includes('Kit de Vía Aérea Difícil e Intubación ya está apartado'));

  // En una recurrente, el aviso dice qué sesión choca
  const serie = await peticion('/api/reservas', {
    method: 'POST', token: tokenDocente,
    body: { ...base, fecha: dia(7), horaInicio: '09:00', horaFin: '11:00', tipo: 'semestre', frecuencia: 'semanal', diasSemana: [1], fechaHasta: dia(21) }
  });
  assert.equal(serie.status, 409);
  assert.ok(serie.data.error.detalles.some((d) => d.mensaje.startsWith(`(${dia(14)})`)));

  const despues = await peticion('/api/reservas', { method: 'POST', token: tokenDocente, body: { ...base, horaInicio: '11:00', horaFin: '12:00' } });
  assert.equal(despues.status, 201, JSON.stringify(despues.data));

  const roto = await peticion('/api/practicas', {
    method: 'POST', token: tokenTecnico, body: { nombre: 'Práctica con caja dañada', paquetes: ['paq-006'] }
  });
  const conRoto = await peticion('/api/reservas', {
    method: 'POST', token: tokenDocente,
    body: { practicaId: roto.data.data.id, espacioId: 'esp-307-sectra', fecha: dia(15), horaInicio: '08:00', horaFin: '09:00', estudiantes: 4 }
  });
  assert.equal(conRoto.status, 400);
  assert.ok(conRoto.data.error.detalles.some((d) => d.mensaje.includes('fuera de servicio')));
});

test('C15. "Hecho" en la alerta de montaje marca el montaje de la sesión', async () => {
  const aprobar = await peticion(`/api/reservas/${reservaModulo}/aprobar`, { method: 'POST', token: tokenTecnico, body: {} });
  assert.equal(aprobar.status, 200, JSON.stringify(aprobar.data));

  const notifId = 'not-montaje-prueba';
  ejecutar(
    `INSERT INTO notificaciones (id, tipo, destinatarioId, reservaId, titulo, mensaje, severidad, requiereHecho, creadaEn, fechaSesion)
     VALUES (?, 'montaje_pendiente', 'usr-tec-001', ?, 'Montaje', 'Montar', 'aviso', 1, ?, ?)`,
    [notifId, reservaModulo, RELOJ, dia(14)]
  );
  const r = await peticion(`/api/notificaciones/${notifId}/hecho`, { method: 'POST', token: tokenTecnico });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(obtener('SELECT estado FROM notificaciones WHERE id = ?', [notifId]).estado, 'hecha');
  assert.equal(
    obtener('SELECT estadoMontaje FROM reserva_sesiones WHERE reservaId = ? AND fecha = ?', [reservaModulo, dia(14)]).estadoMontaje,
    'montaje_terminado'
  );
});

/* ------------------------------------------------------------------ */
/* Seguimiento                                                         */
/* ------------------------------------------------------------------ */

test('C16. Seguimiento: resumen, espacios, equipos, prácticas y ausentismo por sesión', async () => {
  // Mayo de 2026: 3 sesiones aprobadas (una no asistió), 1 cancelada y 1 recurrente con 2 sesiones
  reservaDirecta({ id: 'res-s1', espacioId: 'esp-307-sectra', fecha: '2026-05-04', horaInicio: '08:00', horaFin: '10:00', asistencia: 'asistio', practicaId: 'pr-001', equipos: [['eq-simman-3g', 1]] });
  reservaDirecta({ id: 'res-s2', espacioId: 'esp-307-sectra', fecha: '2026-05-05', horaInicio: '08:00', horaFin: '11:00', asistencia: 'no_asistio', practicaId: 'pr-001', programa: 'APH' });
  reservaDirecta({ id: 'res-s3', espacioId: 'esp-309-debriefing', fecha: '2026-05-06', horaInicio: '14:00', horaFin: '15:00', estado: 'cancelada' });
  reservaDirecta({ id: 'res-s4', espacioId: 'esp-309-debriefing', fecha: '2026-05-07', horaInicio: '10:00', horaFin: '12:00', practicaId: 'pr-002', equipos: [['eq-simman-3g', 1]] });
  ejecutar("INSERT INTO reserva_sesiones (reservaId, fecha, estado) VALUES ('res-s4', '2026-05-14', 'cancelada')");
  ejecutar("INSERT INTO reserva_sesiones (reservaId, fecha) VALUES ('res-s4', '2026-05-21')");
  const rango = 'desde=2026-05-01&hasta=2026-05-31';

  const docente = await peticion(`/api/seguimiento/resumen?${rango}`, { token: tokenDocente });
  assert.equal(docente.status, 403);

  const res = await peticion(`/api/seguimiento/resumen?${rango}`, { token: tokenCoord });
  assert.equal(res.status, 200);
  const d = res.data.data;
  assert.equal(d.reservas, 4);
  assert.equal(d.sesiones, 6);
  assert.deepEqual(d.porEstado, { pendiente: 0, confirmada: 4, rechazada: 0, cancelada: 2 });
  assert.equal(d.horasReservadas, 9); // 2 + 3 + 2 + 2
  assert.equal(d.horasEfectivas, 6); // sin la sesión que no asistió
  assert.equal(d.asistencia.asistio, 1);
  assert.equal(d.asistencia.noAsistio, 1);
  assert.equal(d.asistencia.sinRegistro, 2); // res-s4 el 7 y el 21 de mayo
  assert.equal(d.asistencia.tasaAusentismo, 0.5);

  const esp = await peticion(`/api/seguimiento/espacios?${rango}`, { token: tokenTecnico });
  const sectra = esp.data.data.espacios.find((e) => e.espacioId === 'esp-307-sectra');
  assert.equal(sectra.horasReservadas, 5);
  assert.equal(sectra.horasEfectivas, 2);
  assert.equal(sectra.noAsistio, 1);
  assert.equal(esp.data.data.horasDisponiblesPorEspacio, 26 * 13); // 26 días lunes a sábado × 13 h
  assert.equal(esp.data.data.espacios.find((e) => e.espacioId === 'esp-aulas-facultad').ocupacion, null);

  const eq = await peticion(`/api/seguimiento/equipos?${rango}`, { token: tokenTecnico });
  const simman = eq.data.data.equipos.find((e) => e.equipoId === 'eq-simman-3g');
  assert.equal(simman.sesiones, 3); // res-s1 y dos sesiones aprobadas de res-s4
  assert.equal(simman.horasReservadas, 6);

  const pr = await peticion(`/api/seguimiento/practicas?${rango}`, { token: tokenTecnico });
  assert.equal(pr.data.data.practicas[0].practicaId, 'pr-001');
  assert.equal(pr.data.data.practicas[0].horas, 5);

  const aus = await peticion(`/api/seguimiento/ausentismo?${rango}&agruparPor=programa`, { token: tokenTecnico });
  assert.equal(aus.data.data.tasaGeneral, 0.5);
  assert.deepEqual(aus.data.data.grupos[0], { nombre: 'APH', sesionesRegistradas: 1, noAsistio: 1, horasPerdidas: 3, tasa: 1 });

  const invertido = await peticion('/api/seguimiento/resumen?desde=2026-05-31&hasta=2026-05-01', { token: tokenTecnico });
  assert.equal(invertido.status, 400);
});

test('C17. Agenda del día con equipos, insumos calculados y montaje', async () => {
  const r = await peticion(`/api/seguimiento/agenda?fecha=${dia(14)}`, { token: tokenTecnico });
  assert.equal(r.status, 200);
  const s = r.data.data.sesiones.find((x) => x.reservaId === reservaModulo);
  assert.equal(s.estadoMontaje, 'montaje_terminado');
  assert.deepEqual(s.espacios.map((e) => e.id), ['esp-207-m1']);
  assert.ok(s.equipos.some((e) => e.equipoId === 'eq-simman-3g'));
  assert.equal(s.insumos.find((i) => i.nombre === 'Guías de intubación').cantidad, 3); // 8 estudiantes / 3
  assert.equal(r.data.data.porMontaje.montaje_terminado, 1);

  const vacia = await peticion('/api/seguimiento/agenda?fecha=2030-01-01', { token: tokenTecnico });
  assert.equal(vacia.data.data.total, 0);
});

/* ------------------------------------------------------------------ */
/* Datos reales del laboratorio                                        */
/* ------------------------------------------------------------------ */

test('C18. Histórico de abril 2026: se carga una vez y alimenta las estadísticas', async () => {
  const r = cargarHistorico();
  assert.equal(r.filas, 306);
  assert.ok(r.creadas >= 290, `creadas: ${r.creadas}`);
  assert.equal(r.creadas + r.omitidas.length, 306);
  assert.ok(r.omitidas.some((o) => o.motivo.includes('salida de equipos')));
  assert.equal(cargarHistorico().creadas, 0); // idempotente

  // "primer y ultimo modulo" de la 207 → módulos 1 y 4
  const aph = listar(
    `SELECT re.espacioId FROM reservas r JOIN reserva_espacios re ON re.reservaId = r.id
     WHERE r.origen = 'manual' AND r.fecha = '2026-04-07' AND r.practicaTexto = 'Primera evaluación práctica'
     ORDER BY re.espacioId`
  ).map((x) => x.espacioId);
  assert.deepEqual(aph, ['esp-207-m1', 'esp-207-m4']);

  // La práctica del catálogo se enlaza por nombre
  assert.ok(obtener("SELECT 1 AS x FROM reservas WHERE origen = 'manual' AND practicaId = 'pr-med-codigo-rojo'"));

  const res = await peticion('/api/seguimiento/resumen?desde=2026-04-01&hasta=2026-04-30', { token: tokenCoord });
  assert.equal(res.data.data.porOrigen.manual, r.creadas + 0);
  assert.equal(res.data.data.porEstado.cancelada, 1); // la otra cancelada no tiene horario
  assert.ok(res.data.data.horasReservadas > 1000);

  // La cuenta del histórico no puede iniciar sesión
  const login = await peticion('/api/auth/login', { method: 'POST', body: { correo: 'historico@laboratorio.local', password: '!' } });
  assert.notEqual(login.status, 200);
});

test('C19. Equipos: detalle con placas, búsqueda por número y carga masiva del Excel sin duplicar', async () => {
  const det = await peticion('/api/equipos/eq-torso-rcp-adulto', { token: tokenTecnico });
  assert.equal(det.status, 200);
  assert.equal(det.data.data.placas.length, 8);
  assert.equal(det.data.data.placas[0].numeroInventario, '130398-1');

  const buscar = await peticion('/api/equipos?q=150725-3', { token: tokenTecnico });
  assert.deepEqual(buscar.data.data.map((e) => e.id), ['eq-torso-rcp-pediatrico']);

  // Volver a subir el Excel del laboratorio no crea nada: todos los números ya son placas
  const filas = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'src', 'db', 'datos', 'inventario_laboratorio.json'), 'utf8'));
  const vista = await peticion('/api/equipos/carga-masiva/vista-previa', { method: 'POST', token: tokenTecnico, body: { filas } });
  assert.equal(vista.status, 200);
  assert.equal(vista.data.data.resumen.equiposACrear, 0);

  // Una salida de 2 torsos propone las 2 primeras placas
  const salida = await peticion('/api/salidas-bienes', {
    method: 'POST', token: tokenTecnico,
    body: {
      origen: 'prestamo', solicitanteId: 'usr-doc-001', destino: 'Sede Oriente',
      fechaSalida: dia(30), fechaRegreso: dia(31), items: [{ equipoId: 'eq-torso-rcp-adulto', cantidad: 2 }]
    }
  });
  assert.equal(salida.status, 201, JSON.stringify(salida.data));
  assert.equal(salida.data.data.items[0].numeroInventario, '130398-1, 130398-2');
});
