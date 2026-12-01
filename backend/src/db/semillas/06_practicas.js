// src/db/semillas/06_practicas.js
// Prácticas del laboratorio:
//  1. Catálogo completo (Prácticas_Simulación.xlsx → datos/catalogo_practicas.json): 141 prácticas por
//     programa, sin equipos (el laboratorio aún no entrega su estandarización).
//  2. Prácticas estandarizadas del curso Paciente Crítico (Medicina, semestre 13): formatos de solicitud
//     por módulo, lista de chequeo 2026 y programación 2022-2. pr-001 a pr-005 son las mismas del front
//     (src/data/practicas.js); pr-006 a pr-008 completan los módulos que faltaban.
// Los equipos apuntan al inventario real (04_equipos.js). Lo que piden los formatos y no está en el
// inventario entregado queda en practica_insumos con categoría 'equipo': aparece en la lista de chequeo
// pero no bloquea la reserva.
// Idempotente: una práctica que ya existe no se toca (ni sus listas), para no pisar lo que edite el laboratorio.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { obtenerDB } from '../index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const PREFIJOS = { IQ: 'iq', APH: 'aph', Pregrado_Laboratorio: 'med', Posgrado_Laboratorio: 'pos' };

export function slug(texto) {
  return String(texto)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

/** Ids estables del catálogo: pr-<programa>-<nombre>. */
export function catalogoConIds() {
  const catalogo = JSON.parse(readFileSync(join(__dirname, '..', 'datos', 'catalogo_practicas.json'), 'utf8'));
  const usados = new Set();
  return catalogo.map((p) => {
    const base = `pr-${PREFIJOS[p.categoria] ?? 'otro'}-${slug(p.nombre)}`;
    let id = base;
    for (let i = 2; usados.has(id); i++) id = `${base}-${i}`;
    usados.add(id);
    return { ...p, id };
  });
}

const FUENTE_CURSO = 'Curso Paciente Crítico (Medicina, semestre 13, código 3014007)';

// equipos: [equipoId, cantidad, estudiantesPorUnidad?]  ·  insumos: [nombre, categoria, cantidad, estudiantesPorUnidad?]
const ESTANDARIZADAS = [
  {
    id: 'pr-001',
    nombre: 'RCP básica y triage',
    area: 'APH',
    descripcion:
      'Reanimación cardiopulmonar básica en adulto, niño y lactante, atención de OVACE y triage prehospitalario con seguridad en la escena.',
    espacios: ['esp-207-completa', 'esp-209-debriefing'],
    ruidosa: 1,
    maxEstudiantes: 14,
    estaciones: [
      'RCP adulto',
      'RCP niño',
      'RCP lactante',
      'OVACE (lactante, niño y adulto)',
      'Seguridad en la escena y soporte básico en trauma',
      'Triage prehospitalario'
    ],
    equipos: [
      ['eq-torso-rcp-adulto', 7, 2],
      ['eq-torso-rcp-pediatrico', 7, 2],
      ['eq-baby-anne-rcp', 7, 2],
      ['eq-dea', 2],
      ['eq-simulador-ovace-adulto', 2],
      ['eq-simulador-ovace-pediatrico', 1],
      ['eq-simulador-ovace-adolescente', 1],
      ['eq-simulador-primeros-auxilios', 2],
      ['eq-botiquin-trauma', 2],
      ['eq-tabla-baxtrap', 2],
      ['eq-cilindro-oxigeno', 1]
    ],
    insumos: [
      ['BVM adulto con máscara y reservorio', 'equipo', 7, 2],
      ['BVM pediátrico', 'equipo', 7, 2],
      ['BVM lactante', 'equipo', 7, 2],
      ['Kit de férulas', 'equipo', 2],
      ['Collar cervical graduable', 'equipo', 6],
      ['Kit de tarjetas de triage', 'insumo', 1],
      ['Colchoneta', 'insumo', 6],
      ['Pocket mascarilla', 'insumo', 1],
      ['Kit de heridas y maquillaje (pacientes simulados)', 'insumo', 4]
    ],
    fuente: `${FUENTE_CURSO}: Módulo APH (formato de solicitud), lista de chequeo 2026 día 1 y programación 2022-2.`,
    supuestos: [
      'Parejas por maniquí (2 estudiantes por unidad), según el ejemplo dado por el laboratorio.',
      'Grupo de referencia de 14 estudiantes (7 maniquíes × 2).',
      'La lista de chequeo pide 3 simuladores de trauma para triage y el formato APH pide 2; se usan 2 simuladores de primeros auxilios de cuerpo completo (el inventario tiene 1 de trauma y extricación).',
      'El formato pide 2 OVACE pediátricos; el inventario tiene 1 niño y 1 adolescente.',
      'BVM, férulas y collares no están en el inventario entregado: quedan como insumos y no bloquean la reserva.',
      'Lugar del formato: aula 207 completa y aula 209 como sala de apoyo.'
    ]
  },
  {
    id: 'pr-002',
    nombre: 'Vía aérea y ritmos de paro adulto',
    area: 'Adultos',
    descripcion:
      'Manejo de vía aérea básica y avanzada (incluida la difícil y la cricotiroidotomía), taqui y bradiarritmias y ritmos de paro desfibrilables y no desfibrilables en el paciente adulto.',
    espacios: ['esp-207-completa'],
    maxEstudiantes: 12,
    estaciones: [
      'Taquicardias estables e inestables',
      'Bradicardias estables e inestables',
      'Vía aérea avanzada y vía aérea difícil (TOT, máscara laríngea, tubo laríngeo)',
      'Cricotiroidotomía',
      'Ritmos de paro: FV/TVsP',
      'Ritmos de paro: AESP/asistolia'
    ],
    equipos: [
      ['eq-simman-3g', 1],
      ['eq-megacode-kelly', 1],
      ['eq-cabeza-via-aerea-adulto', 4, 3],
      ['eq-simulador-cricotiroidotomia', 1],
      ['eq-carro-paro', 2],
      ['eq-desfibrilador-manual', 1],
      ['eq-cilindro-oxigeno', 2]
    ],
    paquetes: ['paq-004'],
    insumos: [
      ['BVM adulto con máscara y reservorio', 'equipo', 4, 3],
      ['Kit de laringoscopio y valvas', 'instrumental', 4, 3],
      ['Kit de máscaras laríngeas (i-gel, Fastrach, Proseal, Supreme)', 'instrumental', 1],
      ['Kit de tubos orotraqueales adulto', 'instrumental', 1],
      ['Kit de cricotiroidotomía (guías, agujas)', 'instrumental', 1],
      ['Kit de cánulas orofaríngeas (Guedel)', 'instrumental', 1],
      ['Kit de cánulas nasofaríngeas', 'instrumental', 1],
      ['Guías de intubación', 'insumo', 4, 3],
      ['Lubricante', 'insumo', 4, 3],
      ['Medicamentos de paro simulados (adrenalina, amiodarona, bicarbonato, lidocaína, vasopresina)', 'insumo', 4]
    ],
    fuente: `${FUENTE_CURSO}: Módulo Adultos 1 (formato de solicitud), lista de chequeo 2026 día 2 y programación 2022-2.`,
    supuestos: [
      'Grupo de referencia de 12 estudiantes y 3 estudiantes por cabeza de vía aérea, kit de laringoscopio y BVM.',
      'El formato pide 3 simuladores de cricotiroidotomía; el inventario tiene 1.',
      'El Megacode Kelly del inventario hace de "Megacode adulto con monitoreo" del formato.',
      'El módulo se hace en el aula 207 completa.'
    ]
  },
  {
    id: 'pr-003',
    nombre: 'Código rojo y emergencia obstétrica',
    area: 'Obstetricia',
    descripcion:
      'Manejo de la hemorragia obstétrica (código rojo): maniobras y estrategias, taponamiento uterino, extracción manual de placenta y trauma o reanimación en la gestante.',
    espacios: ['esp-210-completa', 'esp-207-completa'],
    maxEstudiantes: 10,
    estaciones: [
      'Taller de código rojo',
      'Maniobras y estrategias en código rojo',
      'Trauma y reanimación en la gestante'
    ],
    equipos: [
      ['eq-simmom', 1],
      ['eq-bebe-simmom', 1],
      ['eq-carro-paro', 3],
      ['eq-cilindro-oxigeno', 3]
    ],
    insumos: [
      ['Simulador de trauma materna (embarazada con monitoreo)', 'equipo', 1],
      ['Pelvis de taponamiento uterino', 'equipo', 2, 5],
      ['Simulador de parto Susana', 'equipo', 1],
      ['Pelvis de extracción manual de placenta', 'equipo', 1],
      ['Lámpara de cuello de cisne', 'equipo', 2],
      ['Caja de código rojo', 'instrumental', 1],
      ['Bandeja con pinzas (2 Foerster, 1 tijera de tejido, 1 espéculo)', 'instrumental', 3],
      ['Balón de Bakri', 'insumo', 2],
      ['Bolsas de sangre simulada', 'insumo', 2],
      ['Sonda Nelaton y sonda Foley', 'insumo', 10],
      ['Solución salina 500 ml', 'insumo', 2]
    ],
    fuente: `${FUENTE_CURSO}: Módulo Adultos 2 - Código rojo (formato de solicitud), lista de chequeo 2026 día 3 y programación 2022-2.`,
    supuestos: [
      'El formato de Adultos 2 incluye también estaciones de otros temas (post-reanimación, COVID-19) con SimMan y Megacode; aquí solo se estandariza la parte obstétrica.',
      'Las cantidades de carros de paro y torres de oxígeno (3) son las del formato del módulo completo; pueden ser menos para solo código rojo.',
      'Las torres de oxígeno se cubren con los cilindros de oxígeno del inventario.',
      'Las pelvis, el simulador de parto, el de trauma materna y las lámparas no están en el inventario entregado: quedan como insumos.',
      'Lugar del formato: aula 210 completa y aula 207 completa.'
    ]
  },
  {
    id: 'pr-004',
    nombre: 'Reanimación neonatal',
    area: 'Neonatos',
    descripcion:
      'Reanimación del recién nacido: minuto de oro, ventilación con presión positiva, masaje cardíaco, vía aérea neonatal, acceso vascular umbilical y casos clínicos.',
    espacios: ['esp-207-completa', 'esp-310-situaciones'],
    maxEstudiantes: 12,
    estaciones: [
      'Minuto de oro y masaje cardíaco',
      'Vía aérea neonatal (intubación, máscara laríngea)',
      'Acceso vascular umbilical y medicamentos',
      'Caso 1: prematuro',
      'Caso 2: ventilación con presión positiva',
      'Caso 3: asfixia'
    ],
    equipos: [
      ['eq-simulador-newborn', 3, 4],
      ['eq-simnewb', 1],
      ['eq-baby-anne-rcp', 3, 4],
      ['eq-camilla', 4, 3],
      ['eq-cabeza-intubacion-neonatal', 2, 6],
      ['eq-computador-monitoreo', 3, 4]
    ],
    insumos: [
      ['Servocuna', 'equipo', 1],
      ['Modelo de bebé', 'equipo', 1],
      ['Aspirador de secreciones', 'equipo', 3, 4],
      ['Pelvis de parto', 'equipo', 3, 4],
      ['Caja minuto de oro', 'instrumental', 1],
      ['Caja de cateterismo umbilical', 'instrumental', 1],
      ['Caja de vía aérea neonatal', 'instrumental', 1],
      ['Kit de laringoscopio y valvas', 'instrumental', 4, 3]
    ],
    fuente: `${FUENTE_CURSO}: Módulo Neonatos (formato de solicitud), lista de chequeo 2026 día 4 (marcado REVISAR) y programación 2022-2.`,
    supuestos: [
      'La lista de chequeo marca el día de neonatos como REVISAR; las cantidades vienen del formato de solicitud.',
      'Grupo de referencia de 12 estudiantes con rotación de 3 estaciones.',
      'El "Simulador NEO sim" del formato es el SimNewB del inventario; el monitoreo de signos vitales usa los computadores todo en uno.',
      'Servocuna, modelo de bebé, aspiradores y pelvis no están en el inventario entregado: quedan como insumos.',
      'Lugar del formato: aula 207 completa y sala de situaciones (310).'
    ]
  },
  {
    id: 'pr-005',
    nombre: 'Trauma',
    area: 'Trauma',
    descripcion:
      'Atención inicial del paciente con trauma: TEC, trauma raquimedular, cuello, abdomen, pelvis y tórax (toracostomía y descompresión torácica).',
    espacios: ['esp-207-completa'],
    ruidosa: 1,
    maxEstudiantes: 12,
    estaciones: [
      'Trauma craneoencefálico (TEC)',
      'Trauma raquimedular (TRM)',
      'Trauma de cuello',
      'Trauma de abdomen',
      'Trauma de pelvis',
      'Trauma de tórax (toracostomía)'
    ],
    equipos: [
      ['eq-simman-3g', 1],
      ['eq-megacode-kelly', 1],
      ['eq-simman-clasico', 1],
      ['eq-simulador-trauma', 1],
      ['eq-carro-paro', 3],
      ['eq-cilindro-oxigeno', 3]
    ],
    insumos: [
      ['Cincha pélvica', 'equipo', 1],
      ['Simulador de descompresión torácica', 'equipo', 2, 6],
      ['Kit de heridas (TEC, cuello, raquimedular, quemaduras)', 'insumo', 1],
      ['Caja de tubo a tórax', 'instrumental', 1],
      ['Equipo de sutura (porta, pinzas) y suturas', 'instrumental', 1]
    ],
    fuente: `${FUENTE_CURSO}: Módulo Trauma (formato de solicitud) y lista de chequeo 2026 día 6.`,
    supuestos: [
      'Grupo de referencia de 12 estudiantes.',
      'Cincha pélvica y simuladores de descompresión torácica no están en el inventario entregado: quedan como insumos.'
    ]
  },
  {
    id: 'pr-006',
    nombre: 'Soporte vital avanzado pediátrico',
    area: 'Pediatría',
    descripcion:
      'Reanimación pediátrica: ritmos desfibrilables y no desfibrilables, vía aérea básica y avanzada, accesos vasculares (intraóseo y cinta de emergencias), choque y falla respiratoria.',
    espacios: ['esp-207-completa'],
    maxEstudiantes: 12,
    estaciones: [
      'Ritmos desfibrilables',
      'Vía aérea básica y avanzada',
      'Accesos vasculares e intraóseo',
      'Choque',
      'Ritmos no desfibrilables',
      'Falla respiratoria'
    ],
    equipos: [
      ['eq-simbaby', 1],
      ['eq-simulador-newborn', 1],
      ['eq-carro-paro', 3],
      ['eq-cilindro-oxigeno', 3],
      ['eq-cabeza-via-aerea-lactante', 2],
      ['eq-torso-via-aerea-pediatrico', 2],
      ['eq-simulador-intraosea', 2]
    ],
    insumos: [
      ['Megacode Junior con monitoreo', 'equipo', 1],
      ['BVM pediátrico', 'equipo', 2],
      ['BVM lactante', 'equipo', 2],
      ['Aspirador de secreciones', 'equipo', 3],
      ['Kit de laringoscopio y valvas pediátricas', 'instrumental', 4],
      ['Caja de máscaras laríngeas pediátricas', 'instrumental', 1],
      ['Caja de tubos orotraqueales pediátricos', 'instrumental', 1],
      ['Caja de vía aérea básica pediátrica', 'instrumental', 1],
      ['Kit de punción intraósea (pistola o taladro, agujas #14 y #16)', 'instrumental', 1],
      ['Cinta pediátrica (Pediapet)', 'insumo', 1],
      ['Atril con líquidos', 'insumo', 2],
      ['Medicamentos simulados (manitol, natrol, solución salina)', 'insumo', 3],
      ['Fonendoscopio', 'insumo', 1]
    ],
    fuente: `${FUENTE_CURSO}: Módulo Pediatría (formato de solicitud), lista de chequeo 2026 día 5 y programación 2022-2 día 3.`,
    supuestos: [
      'Grupo de referencia de 12 estudiantes.',
      'El formato pide 4 simuladores de punción intraósea, pero el inventario real tiene 2 (167513 y 146769); se usan 2.',
      'La lista de chequeo pide 2 SimBaby para la estación de ritmos desfibrilables; el formato pide 1 y el inventario tiene 1.',
      'El formato pide 1 carro de paro pediátrico y 2 adulto/pediátrico; el inventario no los distingue y tiene 3 carros de paro.',
      'Megacode Junior, BVM y aspiradores no están en el inventario entregado: quedan como insumos.',
      'Lugar del formato: aula 207, 3 módulos (se toma el aula completa).'
    ]
  },
  {
    id: 'pr-007',
    nombre: 'Urgencias médicas',
    area: 'Adultos',
    descripcion:
      'Atención del paciente adulto en urgencias: síndrome coronario agudo, ACV y estado mental alterado, disnea aguda, anafilaxia, estado convulsivo y choque.',
    espacios: ['esp-207-completa'],
    maxEstudiantes: 12,
    estaciones: [
      'Síndrome coronario agudo (dolor torácico)',
      'ACV y estado mental alterado',
      'Disnea aguda',
      'Anafilaxia',
      'Estado convulsivo',
      'Choque en urgencias'
    ],
    equipos: [
      ['eq-simman-3g', 1],
      ['eq-megacode-kelly', 1],
      ['eq-simman-clasico', 1],
      ['eq-carro-paro', 3],
      ['eq-cilindro-oxigeno', 3]
    ],
    insumos: [['Fonendoscopio', 'insumo', 4]],
    fuente: `${FUENTE_CURSO}: Módulo Urgencias médicas (formato de solicitud), lista de chequeo 2026 día 7 y programación 2022-2 día 7.`,
    supuestos: ['Grupo de referencia de 12 estudiantes.']
  },
  {
    id: 'pr-008',
    nombre: 'Evaluación final de soporte vital avanzado',
    area: 'Evaluación',
    descripcion:
      'Examen práctico por estaciones (reanimación pediátrica, reanimación adulto, trauma y urgencias médicas) con grabación, más examen teórico en computador.',
    espacios: ['esp-207-completa', 'esp-310-situaciones', 'esp-209-debriefing'],
    maxEstudiantes: 16,
    estaciones: ['Reanimación pediátrica', 'Reanimación adulto', 'Trauma', 'Urgencias médicas'],
    equipos: [
      ['eq-simman-3g', 1],
      ['eq-megacode-kelly', 1],
      ['eq-simman-clasico', 1],
      ['eq-simbaby', 1],
      ['eq-carro-paro', 3],
      ['eq-cilindro-oxigeno', 4],
      ['eq-camara-web', 3],
      ['eq-portatil-instructor', 3]
    ],
    insumos: [
      ['Cincha pélvica', 'equipo', 1],
      ['Computadores fijos para el examen teórico', 'equipo', 8],
      ['Rúbricas impresas para el examen práctico', 'insumo', 20],
      ['Kit de examen físico (oxímetro, tensiómetro, fonendoscopio, glucómetro, linterna)', 'insumo', 1]
    ],
    fuente: `${FUENTE_CURSO}: Examen final (formato de solicitud) y lista de chequeo 2026 día 8.`,
    supuestos: [
      'Grupo de referencia de 16 estudiantes (4 estaciones × 4).',
      'Las 4 torres de oxígeno del formato se cubren con los 4 cilindros de oxígeno del inventario.',
      'El formato pide 4 carros de paro y 4 sistemas de grabación; el inventario tiene 3 carros de paro y 3 cámaras web.',
      'Los portátiles y cámaras son los de los kits de los simuladores; los computadores fijos del examen teórico son de la sala de cómputo.',
      'Lugar del formato: aula 207 completa, aula 310 y aula 209 como sala de apoyo.'
    ]
  }
];

export default function sembrarPracticas() {
  const db = obtenerDB();
  const insertar = db.prepare(
    `INSERT OR IGNORE INTO practicas
      (id, nombre, descripcion, espacioId, duracionMin, maxEstudiantes, activa,
       categoria, programa, area, estandarizada, ruidosa, grupoReferencia, fuente, supuestos)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insEstacion = db.prepare('INSERT INTO practica_estaciones (practicaId, orden, nombre) VALUES (?, ?, ?)');
  const insEspacio = db.prepare(
    'INSERT OR IGNORE INTO practica_espacios (practicaId, espacioId, principal) VALUES (?, ?, ?)'
  );
  const insEquipo = db.prepare(
    `INSERT OR IGNORE INTO practica_equipos (practicaId, equipoId, cantidad, estudiantesPorUnidad)
     SELECT ?, id, ?, ? FROM equipos WHERE id = ?`
  );
  const insPaquete = db.prepare(
    'INSERT OR IGNORE INTO practica_paquetes (practicaId, paqueteId) SELECT ?, id FROM paquetes WHERE id = ?'
  );
  const insInsumo = db.prepare(
    `INSERT INTO practica_insumos (practicaId, nombre, categoria, cantidad, estudiantesPorUnidad)
     VALUES (?, ?, ?, ?, ?)`
  );

  for (const p of ESTANDARIZADAS) {
    const r = insertar.run(
      p.id, p.nombre, p.descripcion, p.espacios[0], p.duracionMin ?? 180, p.maxEstudiantes,
      'Pregrado_Laboratorio', 'Medicina', p.area, 1, p.ruidosa ?? 0, p.maxEstudiantes,
      p.fuente, JSON.stringify(p.supuestos ?? [])
    );
    if (!r.changes) continue;
    p.estaciones.forEach((nombre, i) => insEstacion.run(p.id, i + 1, nombre));
    p.espacios.forEach((espacioId, i) => insEspacio.run(p.id, espacioId, i === 0 ? 1 : 0));
    for (const [equipoId, cantidad, porUnidad] of p.equipos) {
      if (!insEquipo.run(p.id, cantidad, porUnidad ?? null, equipoId).changes) {
        throw new Error(`La práctica ${p.id} usa el equipo ${equipoId}, que no está en el inventario.`);
      }
    }
    for (const paqueteId of p.paquetes ?? []) insPaquete.run(p.id, paqueteId);
    for (const [nombre, categoria, cantidad, porUnidad] of p.insumos ?? []) {
      insInsumo.run(p.id, nombre, categoria, cantidad, porUnidad ?? null);
    }
  }

  for (const p of catalogoConIds()) {
    insertar.run(p.id, p.nombre, null, null, null, null, p.categoria, p.programa, null, 0, 0, null, null, null);
  }
}
