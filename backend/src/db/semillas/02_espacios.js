// src/db/semillas/02_espacios.js
// Espacios reales del Laboratorio de Simulación Médica (Aforos_2026.xlsx) más:
//  - el aula completa de 207 y de 210 (en el histórico aparecen como "Toda la sala de ..."): reservarla
//    bloquea sus módulos y reservar un módulo la bloquea a ella (ver compartido/disponibilidad.js);
//  - los lugares externos del histórico de abril 2026 (aulas de la Facultad y CEAPH), donde el
//    laboratorio solo presta equipos.
// Se usa INSERT OR IGNORE para que correr la semilla dos veces no duplique datos.

import { obtenerDB } from '../index.js';

const NOTA_307 = 'El aula 307 agrupa varios espacios; pendiente confirmar si pueden usarse simultáneamente.';
const NOTA_310 = 'El aula 310 agrupa varios espacios; pendiente confirmar si pueden usarse simultáneamente.';

const ESPACIOS = [
  {
    id: 'esp-111-microcirugia', nombre: 'Microcirugía', aula: '111', zona: 'Piso 1', capacidad: 8,
    descripcion: 'Microscopios quirúrgicos e instrumental de microcirugía.'
  },
  {
    id: 'esp-207-completa', nombre: 'Macrosimulación, aula completa', aula: '207', zona: 'Piso 2', capacidad: 32,
    descripcion: 'Los 4 módulos de macrosimulación como un solo escenario. Reservarla bloquea los módulos.'
  },
  {
    id: 'esp-207-m1', nombre: 'Macrosimulación, módulo 1', aula: '207', zona: 'Piso 2', capacidad: 8, esModulo: 1,
    descripcion: 'Módulo de macrosimulación para escenarios clínicos.'
  },
  {
    id: 'esp-207-m2', nombre: 'Macrosimulación, módulo 2', aula: '207', zona: 'Piso 2', capacidad: 8, esModulo: 1,
    descripcion: 'Módulo de macrosimulación para escenarios clínicos.'
  },
  {
    id: 'esp-207-m3', nombre: 'Macrosimulación, módulo 3', aula: '207', zona: 'Piso 2', capacidad: 8, esModulo: 1,
    descripcion: 'Módulo de macrosimulación para escenarios clínicos.'
  },
  {
    id: 'esp-207-m4', nombre: 'Macrosimulación, módulo 4', aula: '207', zona: 'Piso 2', capacidad: 8, esModulo: 1,
    descripcion: 'Módulo de macrosimulación para escenarios clínicos.'
  },
  {
    id: 'esp-208-consultorio', nombre: 'Consultorio', aula: '208', zona: 'Piso 2', capacidad: 8,
    descripcion: 'Consultorio estandarizado con transmisión a las salas de debriefing.'
  },
  {
    id: 'esp-209-debriefing', nombre: 'Sala de debriefing', aula: '209', zona: 'Piso 2', capacidad: 10,
    descripcion: 'Sala de debriefing 2. También se usa como sala de apoyo de la 207.'
  },
  {
    id: 'esp-210-completa', nombre: 'Maternidad, aula completa', aula: '210', zona: 'Piso 2', capacidad: 24,
    descripcion: 'Los 3 módulos de maternidad como un solo escenario. Reservarla bloquea los módulos.'
  },
  {
    id: 'esp-210-m1', nombre: 'Maternidad, módulo 1', aula: '210', zona: 'Piso 2', capacidad: 8, esModulo: 1,
    descripcion: 'Módulo de maternidad.'
  },
  {
    id: 'esp-210-m2', nombre: 'Maternidad, módulo 2', aula: '210', zona: 'Piso 2', capacidad: 8, esModulo: 1,
    descripcion: 'Módulo de maternidad.'
  },
  {
    id: 'esp-210-m3', nombre: 'Maternidad, módulo 3', aula: '210', zona: 'Piso 2', capacidad: 8, esModulo: 1,
    descripcion: 'Módulo de maternidad.'
  },
  {
    id: 'esp-201-maternidad', nombre: 'Maternidad, un solo escenario', aula: '201', zona: 'Piso 2', capacidad: 25,
    observaciones: 'Pendiente confirmar con el laboratorio: el código 201 puede ser un error de digitación del 210.'
  },
  {
    id: 'esp-307-quirofano', nombre: 'Quirófano', aula: '307', zona: 'Piso 3', capacidad: 8,
    descripcion: 'Quirófano simulado.', observaciones: NOTA_307
  },
  {
    id: 'esp-307-sectra', nombre: 'Sectra', aula: '307', zona: 'Piso 3', capacidad: 10,
    descripcion: 'Mesa de anatomía virtual Sectra.', observaciones: NOTA_307
  },
  {
    id: 'esp-307-laparoscopia', nombre: 'Laparoscopia', aula: '307', zona: 'Piso 3', capacidad: 6,
    descripcion: 'Torre y simuladores de laparoscopia.', observaciones: NOTA_307
  },
  {
    id: 'esp-309-debriefing', nombre: 'Sala de debriefing', aula: '309', zona: 'Piso 3', capacidad: 10,
    descripcion: 'Sala de debriefing 1.'
  },
  {
    id: 'esp-310-ecografia', nombre: 'Ecografía', aula: '310', zona: 'Piso 3', capacidad: 10,
    descripcion: 'Simulación de ecografía.', observaciones: NOTA_310
  },
  {
    id: 'esp-310-situaciones', nombre: 'Sala de situaciones', aula: '310', zona: 'Piso 3', capacidad: 20,
    observaciones: NOTA_310
  },
  {
    id: 'esp-casa-transmision', nombre: 'Sala de transmisión', aula: null, zona: 'Casa simulada', capacidad: 35
  },
  {
    id: 'esp-aulas-facultad', nombre: 'Aulas de la Facultad', aula: null, zona: 'Externo', capacidad: 40, tipo: 'externo',
    descripcion: 'Práctica en un aula de la Facultad: el laboratorio solo presta los equipos ("pasan por equipos").',
    observaciones: 'Aforo de referencia; depende del aula que asigne la Facultad.'
  },
  {
    id: 'esp-ceaph', nombre: 'Centro de entrenamiento APH (CEAPH)', aula: null, zona: 'Externo', capacidad: 40, tipo: 'externo',
    descripcion: 'Centro de entrenamiento de Atención Prehospitalaria (CEAPH-GR en el histórico).',
    observaciones: 'Aforo de referencia; pendiente confirmar con el laboratorio.'
  }
];

export default function sembrarEspacios() {
  const db = obtenerDB();
  const insertar = db.prepare(
    `INSERT OR IGNORE INTO espacios
      (id, nombre, aula, zona, capacidad, esModulo, observaciones, descripcion, tipo, orden)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  // En bases ya sembradas solo completa los campos nuevos (no pisa lo que editó el laboratorio)
  const completar = db.prepare(
    `UPDATE espacios SET orden = ?, descripcion = COALESCE(descripcion, ?) WHERE id = ?`
  );

  ESPACIOS.forEach((e, i) => {
    const orden = (i + 1) * 10;
    insertar.run(
      e.id, e.nombre, e.aula ?? null, e.zona,
      e.capacidad, e.esModulo ?? 0,
      e.observaciones ?? null, e.descripcion ?? null, e.tipo ?? 'laboratorio', orden
    );
    completar.run(orden, e.descripcion ?? null, e.id);
  });
}
