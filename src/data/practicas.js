// src/data/practicas.js
// Prácticas estandarizadas del Laboratorio de Simulación (mockup, 5 iniciales).
// Fuente: formatos de solicitud por módulo, lista de chequeo 2026 y programación 2022-2.

export const practicasIniciales = [
  // ───────────────────────────── pr-001 ─────────────────────────────
  {
    id: "pr-001",
    nombre: "RCP básica y triage",
    categoria: "APH",
    descripcion:
      "Reanimación cardiopulmonar básica en adulto, niño y lactante, atención de OVACE y triage prehospitalario con seguridad en la escena.",
    estaciones: [
      "RCP adulto",
      "RCP niño",
      "RCP lactante",
      "OVACE (lactante, niño y adulto)",
      "Seguridad en la escena y soporte básico en trauma",
      "Triage prehospitalario",
    ],
    espacio: "esp-aph",
    espaciosAlternos: [],
    ruidosa: true,
    equipos: [
      "eq-baby-anne-rcp",
      "eq-torso-rcp-adulto",
      "eq-torso-rcp-pediatrico",
      "eq-bvm-adulto",
      "eq-bvm-pediatrico",
      "eq-bvm-lactante",
      "eq-003",
      "eq-simulador-ovace-adulto",
      "eq-simulador-ovace-pediatrico",
      "eq-bala-oxigeno",
      "eq-simulador-trauma",
      "eq-tabla-baxtrap",
      "eq-kit-ferulas",
      "eq-collar-cervical",
      "eq-botiquin-primeros-auxilios",
    ],
    paquetes: [],
    tiempoMontajeMin: 15,
    duracionMin: 180, // Valor de referencia estándar (3h) — editable libremente por el docente al reservar
    maxEstudiantes: 14,
    grupoReferencia: 14,
    recursos: [
      { tipo: "torso-rcp-adulto", nombre: "Torso RCP adulto", categoria: "equipo", cantidadBase: 7, estudiantesPorUnidad: 2 },
      { tipo: "torso-rcp-pediatrico", nombre: "Torso RCP pediátrico", categoria: "equipo", cantidadBase: 7, estudiantesPorUnidad: 2 },
      { tipo: "baby-anne-rcp", nombre: "Baby Anne RCP (lactante)", categoria: "equipo", cantidadBase: 7, estudiantesPorUnidad: 2 },
      { tipo: "bvm-adulto", nombre: "BVM adulto con máscara y reservorio", categoria: "equipo", cantidadBase: 7, estudiantesPorUnidad: 2 },
      { tipo: "bvm-pediatrico", nombre: "BVM pediátrico", categoria: "equipo", cantidadBase: 7, estudiantesPorUnidad: 2 },
      { tipo: "bvm-lactante", nombre: "BVM lactante", categoria: "equipo", cantidadBase: 7, estudiantesPorUnidad: 2 },
      { tipo: "dea", nombre: "DEA con parches", categoria: "equipo", cantidadBase: 2 },
      { tipo: "simulador-ovace-adulto", nombre: "Simulador OVACE adulto", categoria: "equipo", cantidadBase: 2 },
      { tipo: "simulador-ovace-pediatrico", nombre: "Simulador OVACE pediátrico", categoria: "equipo", cantidadBase: 2 },
      { tipo: "simulador-trauma", nombre: "Simulador de trauma", categoria: "equipo", cantidadBase: 2 },
      { tipo: "botiquin-primeros-auxilios", nombre: "Botiquín de primeros auxilios", categoria: "equipo", cantidadBase: 2 },
      { tipo: "tabla-baxtrap", nombre: "Tabla Baxtrap con araña e inmovilizadores", categoria: "equipo", cantidadBase: 2 },
      { tipo: "kit-ferulas", nombre: "Kit de férulas", categoria: "equipo", cantidadBase: 2 },
      { tipo: "collar-cervical", nombre: "Collar cervical graduable", categoria: "equipo", cantidadBase: 6 },
      { tipo: "bala-oxigeno", nombre: "Bala de oxígeno portátil con flujómetro", categoria: "equipo", cantidadBase: 1 },
      { tipo: "kit-tarjetas-triage", nombre: "Kit de tarjetas de triage", categoria: "insumo", cantidadBase: 1 },
      { tipo: "colchoneta", nombre: "Colchoneta", categoria: "insumo", cantidadBase: 6 },
      { tipo: "pocket-mascara", nombre: "Pocket mascarilla", categoria: "insumo", cantidadBase: 1 },
      { tipo: "kit-heridas-maquillaje", nombre: "Kit de heridas y maquillaje (pacientes simulados)", categoria: "insumo", cantidadBase: 4 },
    ],
    fuente: "Módulo APH (formato de solicitud) + lista de chequeo 2026, día 1 + programación 2022-2",
    supuestos: [
      "Parejas por maniquí (2 estudiantes por unidad), según el ejemplo dado por el laboratorio.",
      "Grupo de referencia de 14 estudiantes (7 maniquíes × 2).",
      "Duración de 330 min (07:30–13:00 en la programación 2022-2).",
      "Montaje de 45 min por el volumen de equipos.",
      "La lista de chequeo pide 3 simuladores de trauma para triage y el formato APH pide 2; se usa 2.",
    ],
  },

  // ───────────────────────────── pr-002 ─────────────────────────────
  {
    id: "pr-002",
    nombre: "Vía aérea y ritmos de paro adulto",
    categoria: "Adultos",
    descripcion:
      "Manejo de vía aérea básica y avanzada (incluida la difícil y la cricotiroidotomía), taqui y bradiarritmias y ritmos de paro desfibrilables y no desfibrilables en el paciente adulto.",
    estaciones: [
      "Taquicardias estables e inestables",
      "Bradicardias estables e inestables",
      "Vía aérea avanzada y vía aérea difícil (TOT, máscara laríngea, tubo laríngeo)",
      "Cricotiroidotomía",
      "Ritmos de paro: FV/TVsP",
      "Ritmos de paro: AESP/asistolia",
    ],
    espacio: "esp-aph",
    espaciosAlternos: [],
    ruidosa: false,
    equipos: [
      "eq-simman-3g",
      "eq-megacode-adulto",
      "eq-bvm-adulto",
      "eq-cabeza-via-aerea-adulto",
      "eq-simulador-cricotiroidotomia",
      "eq-desfibrilador-marcapasos",
      "eq-carro-paros-adulto-pediatrico",
      "eq-fuente-oxigeno",
    ],
    paquetes: ["paq-004"], // Kit de vía aérea difícil e intubación (paquetes.js)
    tiempoMontajeMin: 15,
    duracionMin: 180, // Valor de referencia estándar (3h) — editable libremente por el docente al reservar
    maxEstudiantes: 12,
    grupoReferencia: 12,
    recursos: [
      { tipo: "simman-3g", nombre: "SimMan 3G con monitoreo", categoria: "equipo", cantidadBase: 1 },
      { tipo: "megacode-adulto", nombre: "Megacode adulto con monitoreo", categoria: "equipo", cantidadBase: 1 },
      { tipo: "cabeza-via-aerea-adulto", nombre: "Cabeza de vía aérea adulto", categoria: "equipo", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "kit-laringoscopio", nombre: "Kit de laringoscopio y valvas", categoria: "instrumental", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "bvm-adulto", nombre: "BVM adulto con máscara y reservorio", categoria: "equipo", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "kit-mascaras-laringeas", nombre: "Kit de máscaras laríngeas (i-gel, Fastrach, Proseal, Supreme)", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "kit-tubos-orotraqueales-adulto", nombre: "Kit de tubos orotraqueales adulto", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "kit-cricotiroidotomia", nombre: "Kit de cricotiroidotomía (guías, agujas)", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "simulador-cricotiroidotomia", nombre: "Simulador de cricotiroidotomía", categoria: "equipo", cantidadBase: 3, estudiantesPorUnidad: 4 },
      { tipo: "kit-canulas-orofaringeas", nombre: "Kit de cánulas orofaríngeas (Guedel)", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "kit-canulas-nasofaringeas", nombre: "Kit de cánulas nasofaríngeas", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "carro-paros-adulto-pediatrico", nombre: "Carro de paros adulto/pediátrico (con desfibrilador)", categoria: "equipo", cantidadBase: 2 },
      { tipo: "desfibrilador-marcapasos", nombre: "Desfibrilador con marcapasos", categoria: "equipo", cantidadBase: 1 },
      { tipo: "fuente-oxigeno", nombre: "Fuente de oxígeno", categoria: "equipo", cantidadBase: 2 },
      { tipo: "guias-intubacion", nombre: "Guías de intubación", categoria: "insumo", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "lubricante", nombre: "Lubricante", categoria: "insumo", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "kit-medicamentos-paro", nombre: "Medicamentos de paro simulados (adrenalina, amiodarona, bicarbonato, lidocaína, vasopresina)", categoria: "insumo", cantidadBase: 4 },
    ],
    fuente: "Módulo Adultos 1 (formato de solicitud) + lista de chequeo 2026, día 2 + programación 2022-2",
    supuestos: [
      "Grupo de referencia de 12 estudiantes y 3 estudiantes por cabeza de vía aérea, kit de laringoscopio y BVM.",
      "Duración de 285 min (08:00–12:45 en la programación 2022-2).",
      "Montaje de 45 min por el volumen de equipos.",
      "El módulo se hace en el aula 207; se asigna al espacio de macrosimulación (esp-aph).",
    ],
  },

  // ───────────────────────────── pr-003 ─────────────────────────────
  {
    id: "pr-003",
    nombre: "Código rojo y emergencia obstétrica",
    categoria: "Obstetricia",
    descripcion:
      "Manejo de la hemorragia obstétrica (código rojo): maniobras y estrategias, taponamiento uterino, extracción manual de placenta y trauma o reanimación en la gestante.",
    estaciones: [
      "Taller de código rojo",
      "Maniobras y estrategias en código rojo",
      "Trauma y reanimación en la gestante",
    ],
    espacio: "esp-maternidad",
    espaciosAlternos: [],
    ruidosa: false,
    equipos: [
      "eq-simmom",
      "eq-simulador-trauma-materna",
      "eq-simulador-parto",
      "eq-pelvis-taponamiento-uterino",
      "eq-pelvis-extraccion-placenta",
      "eq-lampara-cuello-cisne",
      "eq-carro-paros-adulto",
      "eq-torre-oxigeno",
    ],
    paquetes: [],
    tiempoMontajeMin: 15,
    duracionMin: 180, // Valor de referencia estándar (3h) — editable libremente por el docente al reservar
    maxEstudiantes: 10,
    grupoReferencia: 10,
    recursos: [
      { tipo: "simmom", nombre: "SimMom con monitoreo", categoria: "equipo", cantidadBase: 1 },
      { tipo: "simulador-trauma-materna", nombre: "Simulador de trauma materna (embarazada con monitoreo)", categoria: "equipo", cantidadBase: 1 },
      { tipo: "pelvis-taponamiento-uterino", nombre: "Pelvis de taponamiento uterino (código rojo)", categoria: "equipo", cantidadBase: 2, estudiantesPorUnidad: 5 },
      { tipo: "simulador-parto", nombre: "Simulador de parto Susana", categoria: "equipo", cantidadBase: 1 },
      { tipo: "pelvis-extraccion-placenta", nombre: "Pelvis de extracción manual de placenta", categoria: "equipo", cantidadBase: 1 },
      { tipo: "lampara-cuello-cisne", nombre: "Lámpara de cuello de cisne", categoria: "equipo", cantidadBase: 2 },
      { tipo: "carro-paros-adulto", nombre: "Carro de paros adulto", categoria: "equipo", cantidadBase: 3 },
      { tipo: "torre-oxigeno", nombre: "Torre de oxígeno", categoria: "equipo", cantidadBase: 3 },
    ],
    fuente: "Módulo Adultos 2 (formato de solicitud) + lista de chequeo 2026, día 3 + programación 2022-2",
    supuestos: [
      "El formato de Adultos 2 incluye también estaciones de otros temas (post-reanimación, COVID-19) con SimMan y Megacode; aquí solo se estandariza la parte obstétrica.",
      "Las cantidades de carros de paro y torres de oxígeno (3) son las del formato del módulo completo; pueden ser menos para solo código rojo.",
      "Grupo de referencia de 10 estudiantes (capacidad de la sala de maternidad en espacios.js).",
      "Duración de 330 min (10:30–13:00 de la programación 2022-2 más práctica de estaciones).",
    ],
  },

  // ───────────────────────────── pr-004 ─────────────────────────────
  {
    id: "pr-004",
    nombre: "Reanimación neonatal",
    categoria: "Neonatos",
    descripcion:
      "Reanimación del recién nacido: minuto de oro, ventilación con presión positiva, masaje cardíaco, vía aérea neonatal, acceso vascular umbilical y casos clínicos.",
    estaciones: [
      "Minuto de oro y masaje cardíaco",
      "Vía aérea neonatal (intubación, máscara laríngea)",
      "Acceso vascular umbilical y medicamentos",
      "Caso 1: prematuro",
      "Caso 2: ventilación con presión positiva",
      "Caso 3: asfixia",
    ],
    espacio: "esp-aph",
    espaciosAlternos: ["esp-maternidad"], // solo sirve hasta 10 estudiantes (capacidad de la sala)
    ruidosa: false,
    equipos: [
      "eq-simulador-newborn",
      "eq-simulador-neosim",
      "eq-servocuna",
      "eq-modelo-bebe",
      "eq-cabeza-intubacion-neonatal",
      "eq-pelvis-parto",
      "eq-aspirador-secreciones",
      "eq-001",
      "eq-baby-anne-rcp",
      "eq-camilla",
    ],
    paquetes: [],
    tiempoMontajeMin: 15,
    duracionMin: 180, // Valor de referencia estándar (3h) — editable libremente por el docente al reservar
    maxEstudiantes: 12,
    grupoReferencia: 12,
    recursos: [
      { tipo: "simulador-newborn", nombre: "Simulador New Born", categoria: "equipo", cantidadBase: 3, estudiantesPorUnidad: 4 },
      { tipo: "servocuna", nombre: "Servocuna", categoria: "equipo", cantidadBase: 1 },
      { tipo: "simulador-neosim", nombre: "Simulador NeoSim", categoria: "equipo", cantidadBase: 1 },
      { tipo: "baby-anne-rcp", nombre: "Baby Anne RCP", categoria: "equipo", cantidadBase: 3, estudiantesPorUnidad: 4 },
      { tipo: "camilla", nombre: "Camilla", categoria: "equipo", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "caja-minuto-de-oro", nombre: "Caja minuto de oro", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "caja-cateterismo-umbilical", nombre: "Caja de cateterismo umbilical", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "caja-via-aerea-neonatal", nombre: "Caja de vía aérea neonatal", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "cabeza-intubacion-neonatal", nombre: "Cabeza de intubación neonatal", categoria: "equipo", cantidadBase: 2, estudiantesPorUnidad: 6 },
      { tipo: "kit-laringoscopio", nombre: "Kit de laringoscopio y valvas", categoria: "instrumental", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "modelo-bebe", nombre: "Modelo de bebé", categoria: "equipo", cantidadBase: 1 },
      { tipo: "aspirador-secreciones", nombre: "Aspirador de secreciones", categoria: "equipo", cantidadBase: 3, estudiantesPorUnidad: 4 },
      { tipo: "pelvis-parto", nombre: "Pelvis de parto", categoria: "equipo", cantidadBase: 3, estudiantesPorUnidad: 4 },
      { tipo: "monitor-signos-vitales", nombre: "Sistema de monitoreo de signos vitales", categoria: "equipo", cantidadBase: 3, estudiantesPorUnidad: 4 },
    ],
    fuente: "Módulo Neonatos (formato de solicitud) + lista de chequeo 2026, día 4 (marcado REVISAR) + programación 2022-2",
    supuestos: [
      "La lista de chequeo marca el día de neonatos como REVISAR; las cantidades vienen del formato de solicitud.",
      "Grupo de referencia de 12 estudiantes con rotación de 3 estaciones.",
      "El formato lista el aula 207 completa más la sala de situaciones (310); se toma 207 como principal. Como alterno se usa la sala de maternidad (tiene cuna térmica neonatal), válida solo hasta 10 estudiantes.",
      "Duración de 330 min (07:30–13:00 en la programación 2022-2).",
    ],
  },

  // ───────────────────────────── pr-005 ─────────────────────────────
  {
    id: "pr-005",
    nombre: "Trauma",
    categoria: "Trauma",
    descripcion:
      "Atención inicial del paciente con trauma: TEC, trauma raquimedular, cuello, abdomen, pelvis y tórax (toracostomía y descompresión torácica).",
    estaciones: [
      "Trauma craneoencefálico (TEC)",
      "Trauma raquimedular (TRM)",
      "Trauma de cuello",
      "Trauma de abdomen",
      "Trauma de pelvis",
      "Trauma de tórax (toracostomía)",
    ],
    espacio: "esp-aph",
    espaciosAlternos: [],
    ruidosa: true,
    equipos: [
      "eq-simman-3g",
      "eq-simman-clasico",
      "eq-megacode-adulto",
      "eq-carro-paros-adulto-pediatrico",
      "eq-carro-paros-adulto",
      "eq-torre-oxigeno",
      "eq-simulador-trauma",
      "eq-simulador-descompresion-toracica",
      "eq-cincha-pelvica",
    ],
    paquetes: [],
    tiempoMontajeMin: 15,
    duracionMin: 180, // Valor de referencia estándar (3h) — editable libremente por el docente al reservar
    maxEstudiantes: 12,
    grupoReferencia: 12,
    recursos: [
      { tipo: "simman-3g", nombre: "SimMan 3G con monitoreo", categoria: "equipo", cantidadBase: 1 },
      { tipo: "megacode-adulto", nombre: "Megacode adulto con monitoreo", categoria: "equipo", cantidadBase: 1 },
      { tipo: "simman-clasico", nombre: "SimMan clásico con monitoreo", categoria: "equipo", cantidadBase: 1 },
      { tipo: "simulador-trauma", nombre: "Simulador de trauma", categoria: "equipo", cantidadBase: 1 },
      { tipo: "kit-heridas", nombre: "Kit de heridas (TEC, cuello, raquimedular, quemaduras)", categoria: "insumo", cantidadBase: 1 },
      { tipo: "carro-paros-adulto", nombre: "Carro de paros adulto", categoria: "equipo", cantidadBase: 2 },
      { tipo: "carro-paros-adulto-pediatrico", nombre: "Carro de paros adulto/pediátrico", categoria: "equipo", cantidadBase: 1 },
      { tipo: "torre-oxigeno", nombre: "Torre de oxígeno", categoria: "equipo", cantidadBase: 3 },
      { tipo: "cincha-pelvica", nombre: "Cincha pélvica", categoria: "equipo", cantidadBase: 1 },
      { tipo: "caja-tubo-torax", nombre: "Caja de tubo a tórax", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "simulador-descompresion-toracica", nombre: "Simulador de descompresión torácica", categoria: "equipo", cantidadBase: 2, estudiantesPorUnidad: 6 },
    ],
    fuente: "Módulo Trauma (formato de solicitud) + lista de chequeo 2026, día 6",
    supuestos: [
      "Grupo de referencia de 12 estudiantes.",
      "Duración de 330 min asumida (igual a los otros módulos de la programación 2022-2).",
      "Montaje de 45 min por el volumen de equipos.",
    ],
  },
];

// Recursos de una práctica según el número de estudiantes.
export function calcularRecursos(practica, estudiantes) {
  const n = Number(estudiantes) || 0;
  return practica.recursos.map((r) => ({
    ...r,
    // Escala con el número de estudiantes; la disponibilidad se valida en reglasReserva
    cantidad: r.estudiantesPorUnidad
      ? Math.max(1, Math.ceil(n / r.estudiantesPorUnidad))
      : r.cantidadBase,
  }));
}

export default practicasIniciales;
