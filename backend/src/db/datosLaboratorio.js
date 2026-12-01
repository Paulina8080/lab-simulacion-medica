// src/db/datosLaboratorio.js
// Carga opcional del histórico real de reservas (CUADRO RESERVAS 2026, abril: 306 filas) como reservas
// manuales, para que las estadísticas tengan datos. No forma parte de las semillas porque son reservas
// pasadas de personas reales. El inventario real ya viene en la semilla 04_equipos.js.
// Es idempotente: correrlo dos veces no duplica nada.
//
// Uso: npm run db:historico

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { obtener, listar, ejecutar, transaccion } from './index.js';
import { migrar } from './migrar.js';
import { sembrar } from './sembrar.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const leerJson = (archivo) => JSON.parse(readFileSync(join(__dirname, 'datos', archivo), 'utf8'));

export const USUARIO_HISTORICO = 'usr-historico';

const normalizar = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/* ------------------------------------------------------------------ */
/* Histórico de reservas                                               */
/* ------------------------------------------------------------------ */

const LUGARES = [
  [/^toda la sala de macrosimulaci/, () => ['esp-207-completa']],
  [/^toda la sala de maternidad/, () => ['esp-210-completa']],
  [/^207/, (obs) => modulos('207', 4, obs)],
  [/^210/, (obs) => modulos('210', 3, obs)],
  [/^111/, () => ['esp-111-microcirugia']],
  [/^(208|consultorio)/, () => ['esp-208-consultorio']],
  [/^209/, () => ['esp-209-debriefing']],
  [/^307 - quirofano/, () => ['esp-307-quirofano']],
  [/^307 - sectra/, () => ['esp-307-sectra']],
  [/^307 - laparoscopia/, () => ['esp-307-laparoscopia']],
  [/^309/, () => ['esp-309-debriefing']],
  [/^310 - ecografia/, () => ['esp-310-ecografia']],
  [/^310 - sala de situaciones/, () => ['esp-310-situaciones']],
  [/^aulas de la facultad/, () => ['esp-aulas-facultad']],
  [/^ceaph/, () => ['esp-ceaph']]
];

/** Módulos de 207 o 210 según lo que diga la observación ("modulo medio", "primer y ultimo modulo", ...). */
function modulos(aula, total, observacion) {
  const t = normalizar(observacion);
  if (/3 modulos/.test(t)) return [`esp-${aula}-completa`];
  const elegidos = new Set();
  if (/primer|1er/.test(t)) elegidos.add(1);
  if (/medio|mitad/.test(t)) elegidos.add(2);
  if (/ultimo/.test(t)) elegidos.add(total);
  const m = t.match(/modulo (\d)(?: y (\d))?/);
  if (m) {
    elegidos.add(Number(m[1]));
    if (m[2]) elegidos.add(Number(m[2]));
  }
  if (/2 (modulos|espacios|estaciones)/.test(t) && elegidos.size < 2) {
    elegidos.add(1);
    elegidos.add(2);
  }
  if (!elegidos.size) elegidos.add(1);
  return [...elegidos].filter((n) => n >= 1 && n <= total).sort().map((n) => `esp-${aula}-m${n}`);
}

/** 'M10' → 10, 'IQ2' → 2, 'APH5' → 5, 'Nivel 3' → 3; residentes (R1) y textos libres → null. */
function semestre(texto) {
  const m = String(texto || '').trim().match(/^(?:M|IQ|APH|Nivel\s*)(\d{1,2})$/i) || String(texto || '').match(/^(\d{1,2})$/);
  return m ? Number(m[1]) : null;
}

function asegurarUsuarioHistorico() {
  ejecutar(
    `INSERT OR IGNORE INTO usuarios (id, nombre, correo, passwordHash, rol, cargo, estadoCuenta)
     VALUES (?, 'Histórico de reservas del laboratorio', 'historico@laboratorio.local', '!', 'docente',
             'Cuenta técnica para las reservas cargadas del cuadro de Excel (no puede iniciar sesión)', 'inactiva')`,
    [USUARIO_HISTORICO]
  );
}

export function cargarHistorico() {
  asegurarUsuarioHistorico();
  const filas = leerJson('historico_abril_2026.json');
  const practicas = new Map(listar('SELECT id, nombre FROM practicas').map((p) => [normalizar(p.nombre), p.id]));
  const omitidas = [];
  let creadas = 0;

  transaccion(() => {
    filas.forEach((f, i) => {
      const id = `hist-2026-04-${String(i + 1).padStart(3, '0')}`;
      const omitir = (motivo) => omitidas.push({ id, fecha: f.fecha, practica: f.practica, lugar: f.lugar, motivo });

      if (!f.horaInicio || !f.horaFin) return omitir('Sin horario');
      if (f.horaFin <= f.horaInicio) return omitir('La hora final es anterior a la inicial');
      const regla = LUGARES.find(([patron]) => patron.test(normalizar(f.lugar)));
      if (!regla) return omitir(/salida/i.test(f.lugar) ? 'Es una salida de equipos, no una reserva de espacio' : 'Lugar desconocido');
      if (obtener('SELECT 1 AS x FROM reservas WHERE id = ?', [id])) return;

      const espacios = regla[1](f.observaciones);
      const practicaId = practicas.get(normalizar(f.practica)) ?? null;
      const observaciones = [f.observaciones, f.equipos ? `Equipos: ${f.equipos}` : null].filter(Boolean).join(' · ') || null;
      const estado = f.cancelada ? 'cancelada' : 'confirmada';

      ejecutar(
        `INSERT INTO reservas
          (id, espacioId, practicaId, practicaTexto, fecha, horaInicio, horaFin, docenteId, creadaPorId, estudiantes,
           programa, afiliacion, semestre, aNombreDe, estado, observaciones, origen, creadoEn, actualizadoEn)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?)`,
        [
          id, espacios[0], practicaId, practicaId ? null : f.practica, f.fecha, f.horaInicio, f.horaFin,
          USUARIO_HISTORICO, USUARIO_HISTORICO, f.estudiantes || 0, f.programa, f.afiliacion, semestre(f.semestre),
          f.docente, estado, observaciones, `${f.fecha}T00:00:00`, `${f.fecha}T00:00:00`
        ]
      );
      ejecutar('INSERT INTO reserva_sesiones (reservaId, fecha) VALUES (?, ?)', [id, f.fecha]);
      for (const espacioId of espacios) {
        ejecutar('INSERT INTO reserva_espacios (reservaId, espacioId) VALUES (?, ?)', [id, espacioId]);
      }
      ejecutar(
        `INSERT INTO reserva_historial (reservaId, fecha, usuarioId, accion, detalle) VALUES (?, ?, NULL, ?, ?)`,
        [id, `${f.fecha}T00:00:00`, 'Cargada del cuadro de reservas (Excel)', `Lugar original: ${f.lugar}`]
      );
      creadas++;
    });
  });

  return { filas: filas.length, creadas, omitidas };
}

/* ------------------------------------------------------------------ */

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  migrar();
  // Los espacios (aulas completas, lugares externos) deben existir antes del histórico
  await sembrar();
  const r = cargarHistorico();
  console.log(`Histórico: ${r.creadas} reservas creadas de ${r.filas} filas; ${r.omitidas.length} omitidas.`);
  for (const o of r.omitidas) console.log(`  - ${o.fecha} ${o.practica} (${o.lugar}): ${o.motivo}`);
}
