// src/db/semillas/04_equipos.js
// Inventario real del laboratorio (Inventario_para_plataforma_reservas.xlsx → datos/inventario_laboratorio.json,
// 108 filas) agrupado por TIPO de equipo. Cada número de inventario queda como placa en equipo_placas.
// Los nombres del Excel tienen errores de digitación ("TOROSO", "TRUAMA", "Cabaza"); aquí se corrigen y
// se agrupan las filas que son el mismo tipo (por ejemplo, los dos nombres de OVACE adulto).
// Idempotente: un tipo que ya existe no se toca.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { obtenerDB } from '../index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const normalizar = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

// [id, nombre corregido, nombres en el Excel]
const TIPOS = [
  ['eq-torso-rcp-adulto', 'Torso RCP adulto', ['TOROSO REANIMACION ADULTO']],
  ['eq-torso-rcp-pediatrico', 'Torso RCP pediátrico', ['TOROSO REANIMACION PEDIATRICO']],
  ['eq-baby-anne-rcp', 'Baby Anne (lactante RCP y OVACE)', ['BABY ANNE']],
  ['eq-dea', 'DEA de entrenamiento Laerdal', ['DEA ENTRENAMIENTO LAERDAL']],
  ['eq-simulador-ovace-adulto', 'Simulador OVACE adulto', ['SIMULADOR OVACE ADULTO', 'SIMULADOR OVACE - ADULTO']],
  ['eq-simulador-ovace-adolescente', 'Simulador OVACE adolescente', ['SIMULADOR OVACE ADOLECENTE']],
  ['eq-simulador-ovace-pediatrico', 'Simulador OVACE niño', ['SIMULADOR OVACE NINO']],
  ['eq-simulador-ovace-lactante', 'Simulador OVACE bebé', ['SIMULADOR OVACE BEBE']],
  ['eq-camilla', 'Camilla sencilla', ['CAMILLA']],
  ['eq-botiquin-trauma', 'Botiquín de trauma avanzado', ['BOTIQUIN TRUAMA AVANZADO']],
  ['eq-simman-3g', 'SimMan 3G', ['SIMNA 3G']],
  ['eq-simman-clasico', 'SimMan clásico', ['SIMULADOR SIMMAN']],
  ['eq-megacode-kelly', 'Megacode Kelly (kit avanzado)', ['MEGACODE KELLY KIT ADVANCED']],
  ['eq-simnewb', 'SimNewB (simulador neonato avanzado)', ['SIMNEWB (SIMULADOR NEONATO)']],
  ['eq-simmom', 'SimMom (simulador materno fetal)', ['SIMMOM (SIMULADOR MATERNO FETAL)']],
  ['eq-bebe-simmom', 'Bebé SimMom', ['BEBE SIMMOM']],
  ['eq-simbaby', 'SimBaby (simulador avanzado lactante)', ['SIMULADOR SIMBABY']],
  ['eq-simulador-newborn', 'Newborn Anne (neonato para reanimación)', ['NEONATO PARA REANIMACION NEWBORN ANNE']],
  ['eq-simulador-trauma', 'Simulador de trauma y extricación', ['SIMULADOR PARA TRAUMA Y EXTRICACION']],
  ['eq-simulador-primeros-auxilios', 'Simulador de primeros auxilios cuerpo completo', ['SIMULADOR PRIMEROS AUXILIOS CUERPO COMPLETO']],
  ['eq-tabla-baxtrap', 'Tabla de inmovilización Baxstrap', ['TABLA DE INMOVILIZACION BAXSTRAP']],
  ['eq-cilindro-oxigeno', 'Cilindro de oxígeno', ['CILINDRO OXIGENO']],
  ['eq-carro-paro', 'Carro de paro', ['CARRO DE PARO']],
  ['eq-desfibrilador-manual', 'Cardiodesfibrilador manual', ['CARDIO DESFIBRILADOR MANUAL']],
  [
    'eq-cabeza-via-aerea-adulto',
    'Cabeza de intubación adulto',
    ['ENTRENADOR RCP/VIAS RESPIRATORIAS ADULTO', 'ENTRENADOR VIAS RESPIRATORIAS/RCP MULTIPROPOSITO', 'TORSO VIA AEREA ADULTO']
  ],
  ['eq-torso-via-aerea-pediatrico', 'Torso de vía aérea pediátrico', ['TORSO VIA AEREA PEDIATRICO']],
  ['eq-cabeza-via-aerea-lactante', 'Cabeza de intubación lactante', ['CABEZAS DE INTUBACION LACTANTES']],
  ['eq-cabeza-intubacion-neonatal', 'Cabeza de intubación neonatal (Laerdal)', ['LAERDAL NEONATAL INTUBATION TRAINER']],
  ['eq-simulador-cricotiroidotomia', 'Simulador de cricotiroidotomía', ['SIMULADOR DE CRICOTIROIDOTOMIA']],
  ['eq-simulador-intraosea', 'Simulador de punción intraósea', ['SIMULADOR DE PUNCION INTRAOSEA']],
  ['eq-computador-monitoreo', 'Computador todo en uno (monitor de signos vitales)', ['COMPUTADOR TODO EN 1', 'COMPUTADOR TODO EN UNO HP']],
  ['eq-portatil-instructor', 'Portátil del instructor', ['PORTATIL', 'COMPUTADOR PORTATIL HP']],
  ['eq-simpad', 'SimPad (control del instructor)', ['SIMPAD']],
  ['eq-camara-web', 'Cámara web de grabación', ['CAMARA WEB']],
  ['eq-microfono-diadema', 'Micrófono de diadema', ['MICROFONO DIADEMA']],
  ['eq-caja-linkbox', 'Caja de control Linkbox', ['CAJA DE CONTROL LIMBOX']],
  ['eq-compresor', 'Compresor', ['COMPRESOR']]
];

// Números con sufijo que forman un kit (simulador y sus componentes)
const KITS = {
  157739: 'Kit SimMan 3G',
  157738: 'Kit SimNewB',
  157740: 'Kit SimMom',
  184917: 'Kit SimBaby'
};

/** Agrupa las filas del Excel por tipo. Lanza error si aparece un nombre sin tipo asignado. */
export function inventarioPorTipo() {
  const filas = JSON.parse(readFileSync(join(__dirname, '..', 'datos', 'inventario_laboratorio.json'), 'utf8'));
  const tipoDeNombre = new Map();
  for (const [id, , nombres] of TIPOS) for (const n of nombres) tipoDeNombre.set(normalizar(n), id);

  const grupos = new Map(TIPOS.map(([id, nombre]) => [id, { id, nombre, descripciones: new Set(), placas: [] }]));
  for (const f of filas) {
    const id = tipoDeNombre.get(normalizar(f.nombre));
    if (!id) throw new Error(`Equipo del inventario sin tipo asignado en 04_equipos.js: ${f.nombre}`);
    const g = grupos.get(id);
    g.descripciones.add(f.descripcion);
    g.placas.push({
      numeroInventario: f.numeroInventario,
      descripcion: f.descripcion,
      kit: KITS[f.numeroInventario.split('-')[0]] ?? null
    });
  }
  return [...grupos.values()];
}

export default function sembrarEquipos() {
  const db = obtenerDB();
  const insertar = db.prepare(
    `INSERT OR IGNORE INTO equipos
      (id, nombre, descripcion, numeroInventario, tipoUso, control, cantidadTotal, cantidadFueraDeServicio, activo)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1)`
  );
  const insPlaca = db.prepare(
    'INSERT INTO equipo_placas (equipoId, numeroInventario, descripcion, kit) VALUES (?, ?, ?, ?)'
  );

  for (const g of inventarioPorTipo()) {
    const unidades = g.placas.length;
    const r = insertar.run(
      g.id,
      g.nombre,
      [...g.descripciones].join(' / '),
      // Un solo número: es el del equipo; varios: quedan en las placas
      unidades === 1 ? g.placas[0].numeroInventario : null,
      g.id.replace(/^eq-/, ''),
      unidades === 1 ? 'unidad' : 'cantidad',
      unidades
    );
    if (!r.changes) continue;
    for (const p of g.placas) insPlaca.run(g.id, p.numeroInventario, p.descripcion, p.kit);
  }
}
