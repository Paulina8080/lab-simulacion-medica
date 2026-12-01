// src/db/semillas/05_paquetes.js
// Paquetes de instrumental basados en src/data/paquetes.js. Idempotente con INSERT OR IGNORE.

import { obtenerDB, obtener } from '../index.js';

const PAQUETES = [
  {
    id: 'paq-001',
    nombre: 'Paquete de Laparoscopia Básica',
    descripcion: 'Quirófano',
    estado: 'disponible',
    piezas: [
      { nombre: 'Pinza Kelly curva', cantidad: 2 },
      { nombre: 'Tijera Metzenbaum', cantidad: 1 },
      { nombre: 'Tijera Mayo recta', cantidad: 1 },
      { nombre: 'Disector curvo', cantidad: 1 },
      { nombre: 'Portaagujas laparoscópico', cantidad: 1 },
      { nombre: 'Trócar 10mm', cantidad: 2 },
      { nombre: 'Trócar 5mm', cantidad: 2 }
    ]
  },
  {
    id: 'paq-002',
    nombre: 'Equipo de Sutura Menor',
    descripcion: 'Quirófano',
    estado: 'disponible',
    piezas: [
      { nombre: 'Mango de bisturí #3', cantidad: 1 },
      { nombre: 'Pinza de disección con garra', cantidad: 1 },
      { nombre: 'Pinza de disección sin garra', cantidad: 1 },
      { nombre: 'Portaagujas Mayo-Hegar', cantidad: 1 },
      { nombre: 'Tijera de retiro de puntos', cantidad: 1 }
    ]
  },
  {
    id: 'paq-003',
    nombre: 'Caja de Parto Eutócico',
    descripcion: 'Maternidad (verificada con piezas faltantes)',
    estado: 'disponible',
    verificadoPorId: 'usr-tec-001',
    verificadoEn: '2026-11-20T09:00:00',
    piezas: [
      { nombre: 'Pinzas Kocher rectas', cantidad: 2 },
      { nombre: 'Tijera de cordón umbilical', cantidad: 1 },
      { nombre: 'Pinza de cordón', cantidad: 2, cantidadFaltante: 2 },
      { nombre: 'Valva vaginal', cantidad: 1 }
    ]
  },
  {
    id: 'paq-004',
    nombre: 'Kit de Vía Aérea Difícil e Intubación',
    descripcion: 'APH',
    estado: 'disponible',
    piezas: [
      { nombre: 'Mango de laringoscopio con hojas Macintosh #2, #3, #4', cantidad: 1 },
      { nombre: 'Guía de intubación Frova', cantidad: 1 },
      { nombre: 'Pinza Magill adulto', cantidad: 1 },
      { nombre: 'Cánulas de Guedel surtidas', cantidad: 1 }
    ]
  },
  {
    id: 'paq-005',
    nombre: 'Caja de Tubo a Tórax',
    descripcion: 'APH',
    estado: 'disponible',
    piezas: [
      { nombre: 'Mango de bisturí #4', cantidad: 1 },
      { nombre: 'Pinza Kelly recta', cantidad: 2 },
      { nombre: 'Pinza de Rochester', cantidad: 1 },
      { nombre: 'Tijera Mayo curva', cantidad: 1 },
      { nombre: 'Portaagujas', cantidad: 1 },
      { nombre: 'Riñonera', cantidad: 1 }
    ]
  },
  {
    id: 'paq-006',
    nombre: 'Caja Minuto de Oro (Neonatal)',
    descripcion: 'Maternidad (en mantenimiento)',
    estado: 'fuera_de_servicio',
    piezas: [
      { nombre: 'Laringoscopio neonatal con hojas 0 y 00', cantidad: 1 },
      { nombre: 'Bolsa autoinflable neonatal', cantidad: 1 },
      { nombre: 'Máscaras neonatales surtidas', cantidad: 3 },
      { nombre: 'Pera de succión', cantidad: 1 },
      { nombre: 'Pinza umbilical', cantidad: 2 }
    ]
  }
];

export default function sembrarPaquetes() {
  const db = obtenerDB();
  const insPaq = db.prepare(
    `INSERT OR IGNORE INTO paquetes (id, nombre, descripcion, estado, verificadoPorId, verificadoEn)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const insPieza = db.prepare(
    `INSERT INTO paquete_piezas (paqueteId, nombre, cantidad, cantidadFaltante)
     VALUES (?, ?, ?, ?)`
  );

  for (const p of PAQUETES) {
    const yaExiste = obtener('SELECT id FROM paquetes WHERE id = ?', [p.id]);
    if (yaExiste) continue;

    insPaq.run(
      p.id,
      p.nombre,
      p.descripcion ?? null,
      p.estado,
      p.verificadoPorId ?? null,
      p.verificadoEn ?? null
    );
    for (const pz of p.piezas) {
      insPieza.run(p.id, pz.nombre, pz.cantidad, pz.cantidadFaltante ?? 0);
    }
  }
}
