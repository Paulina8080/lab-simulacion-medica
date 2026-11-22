// src/db/semillas/02_espacios.js
// 18 espacios reales del Laboratorio de Simulación Médica (Aforos_2026.xlsx).
// Se usa INSERT OR IGNORE para que correr la semilla dos veces no duplique datos.

import { obtenerDB } from '../index.js';

const ESPACIOS = [
  {
    id: 'esp-111-microcirugia',
    nombre: 'Microcirugía',
    aula: '111',
    zona: 'Piso 1',
    capacidad: 8,
    esModulo: 0
  },
  {
    id: 'esp-207-m1',
    nombre: 'Macrosimulación, módulo 1',
    aula: '207',
    zona: 'Piso 2',
    capacidad: 8,
    esModulo: 1
  },
  {
    id: 'esp-207-m2',
    nombre: 'Macrosimulación, módulo 2',
    aula: '207',
    zona: 'Piso 2',
    capacidad: 8,
    esModulo: 1
  },
  {
    id: 'esp-207-m3',
    nombre: 'Macrosimulación, módulo 3',
    aula: '207',
    zona: 'Piso 2',
    capacidad: 8,
    esModulo: 1
  },
  {
    id: 'esp-207-m4',
    nombre: 'Macrosimulación, módulo 4',
    aula: '207',
    zona: 'Piso 2',
    capacidad: 8,
    esModulo: 1
  },
  {
    id: 'esp-208-consultorio',
    nombre: 'Consultorio',
    aula: '208',
    zona: 'Piso 2',
    capacidad: 8,
    esModulo: 0
  },
  {
    id: 'esp-209-debriefing',
    nombre: 'Sala de debriefing',
    aula: '209',
    zona: 'Piso 2',
    capacidad: 10,
    esModulo: 0
  },
  {
    id: 'esp-210-m1',
    nombre: 'Maternidad, módulo 1',
    aula: '210',
    zona: 'Piso 2',
    capacidad: 8,
    esModulo: 1
  },
  {
    id: 'esp-210-m2',
    nombre: 'Maternidad, módulo 2',
    aula: '210',
    zona: 'Piso 2',
    capacidad: 8,
    esModulo: 1
  },
  {
    id: 'esp-210-m3',
    nombre: 'Maternidad, módulo 3',
    aula: '210',
    zona: 'Piso 2',
    capacidad: 8,
    esModulo: 1
  },
  {
    id: 'esp-201-maternidad',
    nombre: 'Maternidad, un solo escenario',
    aula: '201',
    zona: 'Piso 2',
    capacidad: 25,
    esModulo: 0,
    observaciones: 'Pendiente confirmar con el laboratorio: el código 201 puede ser un error de digitación del 210.'
  },
  {
    id: 'esp-307-quirofano',
    nombre: 'Quirófano',
    aula: '307',
    zona: 'Piso 3',
    capacidad: 8,
    esModulo: 0,
    observaciones: 'El aula 307 agrupa varios espacios; pendiente confirmar si pueden usarse simultáneamente.'
  },
  {
    id: 'esp-307-sectra',
    nombre: 'Sectra',
    aula: '307',
    zona: 'Piso 3',
    capacidad: 10,
    esModulo: 0,
    observaciones: 'El aula 307 agrupa varios espacios; pendiente confirmar si pueden usarse simultáneamente.'
  },
  {
    id: 'esp-307-laparoscopia',
    nombre: 'Laparoscopia',
    aula: '307',
    zona: 'Piso 3',
    capacidad: 6,
    esModulo: 0,
    observaciones: 'El aula 307 agrupa varios espacios; pendiente confirmar si pueden usarse simultáneamente.'
  },
  {
    id: 'esp-309-debriefing',
    nombre: 'Sala de debriefing',
    aula: '309',
    zona: 'Piso 3',
    capacidad: 10,
    esModulo: 0
  },
  {
    id: 'esp-310-ecografia',
    nombre: 'Ecografía',
    aula: '310',
    zona: 'Piso 3',
    capacidad: 10,
    esModulo: 0,
    observaciones: 'El aula 310 agrupa varios espacios; pendiente confirmar si pueden usarse simultáneamente.'
  },
  {
    id: 'esp-310-situaciones',
    nombre: 'Sala de situaciones',
    aula: '310',
    zona: 'Piso 3',
    capacidad: 20,
    esModulo: 0,
    observaciones: 'El aula 310 agrupa varios espacios; pendiente confirmar si pueden usarse simultáneamente.'
  },
  {
    id: 'esp-casa-transmision',
    nombre: 'Sala de transmisión',
    aula: null,
    zona: 'Casa simulada',
    capacidad: 35,
    esModulo: 0
  }
];

export default function sembrarEspacios() {
  const db = obtenerDB();
  const insertar = db.prepare(
    `INSERT OR IGNORE INTO espacios
      (id, nombre, aula, zona, capacidad, esModulo, observaciones)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  for (const e of ESPACIOS) {
    insertar.run(
      e.id, e.nombre, e.aula ?? null, e.zona,
      e.capacidad, e.esModulo ?? 0,
      e.observaciones ?? null
    );
  }
}
