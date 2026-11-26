// src/db/semillas/04_equipos.js
// Equipos de demostración basados en src/data/equipos.js (47 equipos + 1 dado de baja).
// Idempotente con INSERT OR IGNORE.

import { obtenerDB } from '../index.js';

const MAPA_ESPACIOS = {
  'esp-quirofano': 'esp-307-quirofano',
  'esp-maternidad': 'esp-201-maternidad',
  'esp-consulta': 'esp-208-consultorio',
  'esp-aph': 'esp-207-m1',
  'esp-uci': 'esp-207-m2'
};

const EQUIPOS = [
  { id: 'eq-001', nombre: 'Monitor de Signos Vitales Avanzado', numeroInventario: '104921', descripcion: 'Monitor multiparamétrico con PNI, ECG, SpO2, temperatura y capnografía.', serial: 'SN-0001', control: 'cantidad', cantidadTotal: 4, cantidadFueraDeServicio: 0, ubicacion: 'esp-quirofano', tipoUso: 'monitor-signos-vitales' },
  { id: 'eq-002', nombre: 'Simulador de Parto Noelle', numeroInventario: '103845', descripcion: 'Simulador de parto materno-fetal de fidelidad media con feto para mecanismo de parto.', serial: 'SN-0002', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-maternidad', tipoUso: 'Simuladores de Alta Fidelidad' },
  { id: 'eq-003', nombre: 'Desfibrilador Externo Automático (DEA) Entrenamiento', numeroInventario: '105112', descripcion: 'DEA simulado para entrenamiento con parches para adulto y pediátrico.', serial: 'SN-0003', control: 'cantidad', cantidadTotal: 4, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'dea' },
  { id: 'eq-004', nombre: 'Ventilador Mecánico Simulado Dräger', numeroInventario: '108390', descripcion: 'Ventilador con modos invasivos y no invasivos, pantalla táctil de simulación.', serial: 'SN-0004', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-uci', tipoUso: 'Soporte Respiratorio' },
  { id: 'eq-005', nombre: 'Torre de Laparoscopia HD', numeroInventario: '102874', descripcion: 'Torre con cámara HD, fuente de luz fría, insuflador y monitor quirúrgico.', serial: 'SN-0005', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 1, ubicacion: 'esp-quirofano', tipoUso: 'Quirófano' },
  { id: 'eq-006', nombre: 'Brazo de Venopunción e Inyecciones', numeroInventario: '109401', descripcion: 'Modelo anatómico de brazo con venas cefálica y basílica para canalización venosa.', serial: 'SN-0006', control: 'cantidad', cantidadTotal: 6, cantidadFueraDeServicio: 0, ubicacion: 'esp-consulta', tipoUso: 'Habilidades Clínicas' },
  { id: 'eq-simman-3g', nombre: 'SimMan 3G con monitoreo', numeroInventario: '100120', descripcion: 'Simulador de paciente humano adulto de alta fidelidad inalámbrico.', serial: 'SN-0007', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'simman-3g' },
  { id: 'eq-baby-anne-rcp', nombre: 'Baby Anne RCP (lactante)', numeroInventario: 'SM', descripcion: 'Maniquí de lactante para práctica de RCP básica y desobstrucción de vía aérea.', serial: 'SN-0023', control: 'cantidad', cantidadTotal: 7, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'baby-anne-rcp' },
  { id: 'eq-torso-rcp-adulto', nombre: 'Torso RCP adulto', numeroInventario: 'SM', descripcion: 'Torso para entrenamiento en compresiones torácicas con retroalimentación sonora.', serial: 'SN-0024', control: 'cantidad', cantidadTotal: 8, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'torso-rcp-adulto' },
  { id: 'eq-torso-rcp-pediatrico', nombre: 'Torso RCP pediátrico', numeroInventario: 'SM', descripcion: 'Maniquí de niño para reanimación cardiopulmonar en edad escolar.', serial: 'SN-0025', control: 'cantidad', cantidadTotal: 7, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'torso-rcp-pediatrico' },
  { id: 'eq-bolso-antropometria', nombre: 'Bolso con tallímetro, infantómetro, cinta métrica y pesa de pie', numeroInventario: 'N/A', descripcion: 'Kit completo de antropometría y valoración nutricional comunitaria.', serial: 'SN-0045', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'Habilidades Clínicas' },
  { id: 'eq-camilla', nombre: 'Camilla de transporte hospitalario', numeroInventario: '109822', descripcion: 'Camilla rodante con barandas laterales y soporte para atril de infusión.', serial: 'SN-0046', control: 'cantidad', cantidadTotal: 3, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'Trauma e Inmovilización' },
  { id: 'eq-simman-clasico', nombre: 'SimMan clásico con monitoreo', numeroInventario: '110107', descripcion: '', serial: 'SN-0008', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'simman-clasico' },
  { id: 'eq-megacode-adulto', nombre: 'Megacode adulto con monitoreo', numeroInventario: '110114', descripcion: '', serial: 'SN-0009', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'megacode-adulto' },
  { id: 'eq-simmom', nombre: 'SimMom con monitoreo', numeroInventario: '110121', descripcion: '', serial: 'SN-0010', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-maternidad', tipoUso: 'simmom' },
  { id: 'eq-simulador-trauma-materna', nombre: 'Simulador de trauma materna', numeroInventario: '110128', descripcion: '', serial: 'SN-0011', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-maternidad', tipoUso: 'simulador-trauma-materna' },
  { id: 'eq-simulador-parto', nombre: 'Simulador de parto Susana', numeroInventario: '110135', descripcion: '', serial: 'SN-0012', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-maternidad', tipoUso: 'simulador-parto' },
  { id: 'eq-pelvis-taponamiento-uterino', nombre: 'Pelvis de taponamiento uterino', numeroInventario: 'SM', descripcion: '', serial: 'SN-0013', control: 'cantidad', cantidadTotal: 2, cantidadFueraDeServicio: 0, ubicacion: 'esp-maternidad', tipoUso: 'pelvis-taponamiento-uterino' },
  { id: 'eq-pelvis-extraccion-placenta', nombre: 'Pelvis de extracción manual de placenta', numeroInventario: '110149', descripcion: '', serial: 'SN-0014', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-maternidad', tipoUso: 'pelvis-extraccion-placenta' },
  { id: 'eq-lampara-cuello-cisne', nombre: 'Lámpara de cuello de cisne', numeroInventario: 'SM', descripcion: '', serial: 'SN-0015', control: 'cantidad', cantidadTotal: 2, cantidadFueraDeServicio: 0, ubicacion: 'esp-maternidad', tipoUso: 'lampara-cuello-cisne' },
  { id: 'eq-simulador-newborn', nombre: 'Simulador New Born', numeroInventario: 'SM', descripcion: '', serial: 'SN-0016', control: 'cantidad', cantidadTotal: 3, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'simulador-newborn' },
  { id: 'eq-simulador-neosim', nombre: 'Simulador NeoSim', numeroInventario: '110170', descripcion: '', serial: 'SN-0017', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'simulador-neosim' },
  { id: 'eq-servocuna', nombre: 'Servocuna', numeroInventario: '110177', descripcion: '', serial: 'SN-0018', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'servocuna' },
  { id: 'eq-modelo-bebe', nombre: 'Modelo de bebé', numeroInventario: '110184', descripcion: '', serial: 'SN-0019', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'modelo-bebe' },
  { id: 'eq-cabeza-intubacion-neonatal', nombre: 'Cabeza de intubación neonatal', numeroInventario: 'SM', descripcion: '', serial: 'SN-0020', control: 'cantidad', cantidadTotal: 2, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'cabeza-intubacion-neonatal' },
  { id: 'eq-pelvis-parto', nombre: 'Pelvis de parto', numeroInventario: 'SM', descripcion: '', serial: 'SN-0021', control: 'cantidad', cantidadTotal: 3, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'pelvis-parto' },
  { id: 'eq-aspirador-secreciones', nombre: 'Aspirador de secreciones', numeroInventario: 'SM', descripcion: '', serial: 'SN-0022', control: 'cantidad', cantidadTotal: 3, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'aspirador-secreciones' },
  { id: 'eq-bvm-adulto', nombre: 'BVM adulto con máscara y reservorio', numeroInventario: 'SM', descripcion: '', serial: 'SN-0026', control: 'cantidad', cantidadTotal: 7, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'bvm-adulto' },
  { id: 'eq-bvm-pediatrico', nombre: 'BVM pediátrico', numeroInventario: 'SM', descripcion: '', serial: 'SN-0027', control: 'cantidad', cantidadTotal: 7, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'bvm-pediatrico' },
  { id: 'eq-bvm-lactante', nombre: 'BVM lactante', numeroInventario: 'SM', descripcion: '', serial: 'SN-0028', control: 'cantidad', cantidadTotal: 7, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'bvm-lactante' },
  { id: 'eq-simulador-ovace-adulto', nombre: 'Simulador OVACE adulto', numeroInventario: 'SM', descripcion: '', serial: 'SN-0029', control: 'cantidad', cantidadTotal: 2, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'simulador-ovace-adulto' },
  { id: 'eq-simulador-ovace-pediatrico', nombre: 'Simulador OVACE pediátrico', numeroInventario: 'SM', descripcion: '', serial: 'SN-0030', control: 'cantidad', cantidadTotal: 2, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'simulador-ovace-pediatrico' },
  { id: 'eq-cabeza-via-aerea-adulto', nombre: 'Cabeza de vía aérea adulto', numeroInventario: 'SM', descripcion: '', serial: 'SN-0031', control: 'cantidad', cantidadTotal: 4, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'cabeza-via-aerea-adulto' },
  { id: 'eq-simulador-cricotiroidotomia', nombre: 'Simulador de cricotiroidotomía', numeroInventario: 'SM', descripcion: '', serial: 'SN-0032', control: 'cantidad', cantidadTotal: 3, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'simulador-cricotiroidotomia' },
  { id: 'eq-desfibrilador-marcapasos', nombre: 'Desfibrilador con marcapasos', numeroInventario: '110261', descripcion: '', serial: 'SN-0033', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'desfibrilador-marcapasos' },
  { id: 'eq-carro-paros-adulto-pediatrico', nombre: 'Carro de paros adulto/pediátrico', numeroInventario: 'SM', descripcion: '', serial: 'SN-0034', control: 'cantidad', cantidadTotal: 2, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'carro-paros-adulto-pediatrico' },
  { id: 'eq-carro-paros-adulto', nombre: 'Carro de paros adulto', numeroInventario: 'SM', descripcion: '', serial: 'SN-0035', control: 'cantidad', cantidadTotal: 3, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'carro-paros-adulto' },
  { id: 'eq-fuente-oxigeno', nombre: 'Fuente de oxígeno', numeroInventario: 'SM', descripcion: '', serial: 'SN-0036', control: 'cantidad', cantidadTotal: 2, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'fuente-oxigeno' },
  { id: 'eq-torre-oxigeno', nombre: 'Torre de oxígeno', numeroInventario: 'SM', descripcion: '', serial: 'SN-0037', control: 'cantidad', cantidadTotal: 3, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'torre-oxigeno' },
  { id: 'eq-bala-oxigeno', nombre: 'Bala de oxígeno portátil', numeroInventario: '110296', descripcion: '', serial: 'SN-0038', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'bala-oxigeno' },
  { id: 'eq-simulador-trauma', nombre: 'Simulador de trauma', numeroInventario: 'SM', descripcion: '', serial: 'SN-0039', control: 'cantidad', cantidadTotal: 2, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'simulador-trauma' },
  { id: 'eq-simulador-descompresion-toracica', nombre: 'Simulador de descompresión torácica', numeroInventario: 'SM', descripcion: '', serial: 'SN-0040', control: 'cantidad', cantidadTotal: 2, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'simulador-descompresion-toracica' },
  { id: 'eq-tabla-baxtrap', nombre: 'Tabla Baxtrap con araña e inmovilizadores', numeroInventario: 'SM', descripcion: '', serial: 'SN-0041', control: 'cantidad', cantidadTotal: 2, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'tabla-baxtrap' },
  { id: 'eq-kit-ferulas', nombre: 'Kit de férulas', numeroInventario: 'SM', descripcion: '', serial: 'SN-0042', control: 'cantidad', cantidadTotal: 2, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'kit-ferulas' },
  { id: 'eq-collar-cervical', nombre: 'Collar cervical graduable', numeroInventario: 'SM', descripcion: '', serial: 'SN-0043', control: 'cantidad', cantidadTotal: 6, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'collar-cervical' },
  { id: 'eq-cincha-pelvica', nombre: 'Cincha pélvica', numeroInventario: '110338', descripcion: '', serial: 'SN-0044', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'cincha-pelvica' },
  { id: 'eq-botiquin-primeros-auxilios', nombre: 'Botiquín de primeros auxilios', numeroInventario: 'SM', descripcion: '', serial: 'SN-0046', control: 'cantidad', cantidadTotal: 2, cantidadFueraDeServicio: 0, ubicacion: 'esp-aph', tipoUso: 'botiquin-primeros-auxilios' },
  // Equipo dado de baja para demostrar filtro activo=0/todos
  { id: 'eq-baja-demo', nombre: 'Electrocardiógrafo antiguo', numeroInventario: '104921', descripcion: 'Equipo dado de baja por obsolescencia.', serial: 'SN-0099', control: 'unidad', cantidadTotal: 1, cantidadFueraDeServicio: 1, ubicacion: 'esp-consulta', tipoUso: 'Monitoreo', activo: 0 }
];

export default function sembrarEquipos() {
  const db = obtenerDB();
  const insertar = db.prepare(
    `INSERT OR IGNORE INTO equipos
      (id, nombre, descripcion, numeroInventario, serial, tipoUso, control, cantidadTotal, cantidadFueraDeServicio, ubicacionEspacioId, fotoUrl, activo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`
  );

  for (const e of EQUIPOS) {
    insertar.run(
      e.id,
      e.nombre,
      e.descripcion || null,
      e.numeroInventario || null,
      e.serial || null,
      e.tipoUso || null,
      e.control || 'cantidad',
      e.cantidadTotal ?? 1,
      e.cantidadFueraDeServicio ?? 0,
      MAPA_ESPACIOS[e.ubicacion] ?? null,
      e.activo ?? 1
    );
  }
}
