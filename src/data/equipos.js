/**
 * Datos simulados de Equipos del Laboratorio de Simulación.
 * Persona D: Encargada de este archivo y de la pantalla de Equipos.
 * 
 * Forma acordada:
 * { id, nombre, serial, estado: 'disponible' | 'reservado' | 'fuera_de_servicio', usos, ubicacion }
 */

export const equiposIniciales = [
  {
    id: "eq-001",
    nombre: "Monitor de Signos Vitales Avanzado",
    serial: "SN-0001",
    estado: "disponible",
    usos: 24,
    ubicacion: "esp-quirofano",
    categoria: "Monitoreo",
    tipo: "monitor-signos-vitales",
    cantidadTotal: 3
  },
  {
    id: "eq-002",
    nombre: "Simulador de Parto Noelle",
    serial: "SN-0002",
    estado: "disponible",
    usos: 18,
    ubicacion: "esp-maternidad",
    categoria: "Simuladores de Alta Fidelidad"
  },
  {
    id: "eq-003",
    nombre: "Desfibrilador Externo Automático (DEA) Entrenamiento",
    serial: "SN-0003",
    estado: "disponible",
    usos: 35,
    ubicacion: "esp-aph",
    categoria: "Reanimación",
    tipo: "dea",
    cantidadTotal: 2
  },
  {
    id: "eq-004",
    nombre: "Ventilador Mecánico Simulado Dräger",
    serial: "SN-0004",
    estado: "reservado",
    usos: 15,
    ubicacion: "esp-uci",
    categoria: "Soporte Respiratorio"
  },
  {
    id: "eq-005",
    nombre: "Torre de Laparoscopia HD",
    serial: "SN-0005",
    estado: "fuera_de_servicio",
    usos: 42,
    ubicacion: "esp-quirofano",
    categoria: "Quirófano"
  },
  {
    id: "eq-006",
    nombre: "Brazo de Venopunción e Inyecciones",
    serial: "SN-0006",
    estado: "disponible",
    usos: 56,
    ubicacion: "esp-consulta",
    categoria: "Habilidades Clínicas"
  },
  { id: "eq-simman-3g", nombre: "SimMan 3G con monitoreo", serial: "SN-0007", estado: "disponible", usos: 3, ubicacion: "esp-aph", categoria: "Simuladores de Alta Fidelidad", tipo: "simman-3g", cantidadTotal: 1 },
  { id: "eq-simman-clasico", nombre: "SimMan clásico con monitoreo", serial: "SN-0008", estado: "disponible", usos: 8, ubicacion: "esp-aph", categoria: "Simuladores de Alta Fidelidad", tipo: "simman-clasico", cantidadTotal: 1 },
  { id: "eq-megacode-adulto", nombre: "Megacode adulto con monitoreo", serial: "SN-0009", estado: "disponible", usos: 12, ubicacion: "esp-aph", categoria: "Simuladores de Alta Fidelidad", tipo: "megacode-adulto", cantidadTotal: 1 },
  { id: "eq-simmom", nombre: "SimMom con monitoreo", serial: "SN-0010", estado: "disponible", usos: 5, ubicacion: "esp-maternidad", categoria: "Simuladores de Alta Fidelidad", tipo: "simmom", cantidadTotal: 1 },
  { id: "eq-simulador-trauma-materna", nombre: "Simulador de trauma materna", serial: "SN-0011", estado: "disponible", usos: 17, ubicacion: "esp-maternidad", categoria: "Simuladores de Alta Fidelidad", tipo: "simulador-trauma-materna", cantidadTotal: 1 },
  { id: "eq-simulador-parto", nombre: "Simulador de parto Susana", serial: "SN-0012", estado: "disponible", usos: 9, ubicacion: "esp-maternidad", categoria: "Obstetricia y Neonatos", tipo: "simulador-parto", cantidadTotal: 1 },
  { id: "eq-pelvis-taponamiento-uterino", nombre: "Pelvis de taponamiento uterino", serial: "SN-0013", estado: "disponible", usos: 21, ubicacion: "esp-maternidad", categoria: "Obstetricia y Neonatos", tipo: "pelvis-taponamiento-uterino", cantidadTotal: 2 },
  { id: "eq-pelvis-extraccion-placenta", nombre: "Pelvis de extracción manual de placenta", serial: "SN-0014", estado: "disponible", usos: 6, ubicacion: "esp-maternidad", categoria: "Obstetricia y Neonatos", tipo: "pelvis-extraccion-placenta", cantidadTotal: 1 },
  { id: "eq-lampara-cuello-cisne", nombre: "Lámpara de cuello de cisne", serial: "SN-0015", estado: "disponible", usos: 14, ubicacion: "esp-maternidad", categoria: "Obstetricia y Neonatos", tipo: "lampara-cuello-cisne", cantidadTotal: 2 },
  { id: "eq-simulador-newborn", nombre: "Simulador New Born", serial: "SN-0016", estado: "disponible", usos: 11, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "simulador-newborn", cantidadTotal: 3 },
  { id: "eq-simulador-neosim", nombre: "Simulador NeoSim", serial: "SN-0017", estado: "disponible", usos: 3, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "simulador-neosim", cantidadTotal: 1 },
  { id: "eq-servocuna", nombre: "Servocuna", serial: "SN-0018", estado: "disponible", usos: 8, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "servocuna", cantidadTotal: 1 },
  { id: "eq-modelo-bebe", nombre: "Modelo de bebé", serial: "SN-0019", estado: "disponible", usos: 12, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "modelo-bebe", cantidadTotal: 1 },
  { id: "eq-cabeza-intubacion-neonatal", nombre: "Cabeza de intubación neonatal", serial: "SN-0020", estado: "disponible", usos: 5, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "cabeza-intubacion-neonatal", cantidadTotal: 2 },
  { id: "eq-pelvis-parto", nombre: "Pelvis de parto", serial: "SN-0021", estado: "disponible", usos: 17, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "pelvis-parto", cantidadTotal: 3 },
  { id: "eq-aspirador-secreciones", nombre: "Aspirador de secreciones", serial: "SN-0022", estado: "disponible", usos: 9, ubicacion: "esp-aph", categoria: "Obstetricia y Neonatos", tipo: "aspirador-secreciones", cantidadTotal: 3 },
  { id: "eq-baby-anne-rcp", nombre: "Baby Anne RCP (lactante)", serial: "SN-0023", estado: "disponible", usos: 21, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "baby-anne-rcp", cantidadTotal: 7 },
  { id: "eq-torso-rcp-adulto", nombre: "Torso RCP adulto", serial: "SN-0024", estado: "disponible", usos: 6, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "torso-rcp-adulto", cantidadTotal: 7 },
  { id: "eq-torso-rcp-pediatrico", nombre: "Torso RCP pediátrico", serial: "SN-0025", estado: "disponible", usos: 14, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "torso-rcp-pediatrico", cantidadTotal: 7 },
  { id: "eq-bvm-adulto", nombre: "BVM adulto con máscara y reservorio", serial: "SN-0026", estado: "disponible", usos: 11, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "bvm-adulto", cantidadTotal: 7 },
  { id: "eq-bvm-pediatrico", nombre: "BVM pediátrico", serial: "SN-0027", estado: "disponible", usos: 3, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "bvm-pediatrico", cantidadTotal: 7 },
  { id: "eq-bvm-lactante", nombre: "BVM lactante", serial: "SN-0028", estado: "disponible", usos: 8, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "bvm-lactante", cantidadTotal: 7 },
  { id: "eq-simulador-ovace-adulto", nombre: "Simulador OVACE adulto", serial: "SN-0029", estado: "disponible", usos: 12, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "simulador-ovace-adulto", cantidadTotal: 2 },
  { id: "eq-simulador-ovace-pediatrico", nombre: "Simulador OVACE pediátrico", serial: "SN-0030", estado: "disponible", usos: 5, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "simulador-ovace-pediatrico", cantidadTotal: 2 },
  { id: "eq-cabeza-via-aerea-adulto", nombre: "Cabeza de vía aérea adulto", serial: "SN-0031", estado: "disponible", usos: 17, ubicacion: "esp-aph", categoria: "Vía Aérea", tipo: "cabeza-via-aerea-adulto", cantidadTotal: 4 },
  { id: "eq-simulador-cricotiroidotomia", nombre: "Simulador de cricotiroidotomía", serial: "SN-0032", estado: "disponible", usos: 9, ubicacion: "esp-aph", categoria: "Vía Aérea", tipo: "simulador-cricotiroidotomia", cantidadTotal: 3 },
  { id: "eq-desfibrilador-marcapasos", nombre: "Desfibrilador con marcapasos", serial: "SN-0033", estado: "disponible", usos: 21, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "desfibrilador-marcapasos", cantidadTotal: 1 },
  { id: "eq-carro-paros-adulto-pediatrico", nombre: "Carro de paros adulto/pediátrico", serial: "SN-0034", estado: "disponible", usos: 6, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "carro-paros-adulto-pediatrico", cantidadTotal: 2 },
  { id: "eq-carro-paros-adulto", nombre: "Carro de paros adulto", serial: "SN-0035", estado: "disponible", usos: 14, ubicacion: "esp-aph", categoria: "Reanimación", tipo: "carro-paros-adulto", cantidadTotal: 3 },
  { id: "eq-fuente-oxigeno", nombre: "Fuente de oxígeno", serial: "SN-0036", estado: "disponible", usos: 11, ubicacion: "esp-aph", categoria: "Soporte Respiratorio", tipo: "fuente-oxigeno", cantidadTotal: 2 },
  { id: "eq-torre-oxigeno", nombre: "Torre de oxígeno", serial: "SN-0037", estado: "disponible", usos: 3, ubicacion: "esp-aph", categoria: "Soporte Respiratorio", tipo: "torre-oxigeno", cantidadTotal: 3 },
  { id: "eq-bala-oxigeno", nombre: "Bala de oxígeno portátil", serial: "SN-0038", estado: "disponible", usos: 8, ubicacion: "esp-aph", categoria: "Soporte Respiratorio", tipo: "bala-oxigeno", cantidadTotal: 1 },
  { id: "eq-simulador-trauma", nombre: "Simulador de trauma", serial: "SN-0039", estado: "disponible", usos: 12, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "simulador-trauma", cantidadTotal: 2 },
  { id: "eq-simulador-descompresion-toracica", nombre: "Simulador de descompresión torácica", serial: "SN-0040", estado: "disponible", usos: 5, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "simulador-descompresion-toracica", cantidadTotal: 2 },
  { id: "eq-tabla-baxtrap", nombre: "Tabla Baxtrap con araña e inmovilizadores", serial: "SN-0041", estado: "disponible", usos: 17, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "tabla-baxtrap", cantidadTotal: 2 },
  { id: "eq-kit-ferulas", nombre: "Kit de férulas", serial: "SN-0042", estado: "disponible", usos: 9, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "kit-ferulas", cantidadTotal: 2 },
  { id: "eq-collar-cervical", nombre: "Collar cervical graduable", serial: "SN-0043", estado: "disponible", usos: 21, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "collar-cervical", cantidadTotal: 6 },
  { id: "eq-cincha-pelvica", nombre: "Cincha pélvica", serial: "SN-0044", estado: "disponible", usos: 6, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "cincha-pelvica", cantidadTotal: 1 },
  { id: "eq-camilla", nombre: "Camilla", serial: "SN-0045", estado: "disponible", usos: 14, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "camilla", cantidadTotal: 4 },
  { id: "eq-botiquin-primeros-auxilios", nombre: "Botiquín de primeros auxilios", serial: "SN-0046", estado: "disponible", usos: 11, ubicacion: "esp-aph", categoria: "Trauma e Inmovilización", tipo: "botiquin-primeros-auxilios", cantidadTotal: 2 },
];

export default equiposIniciales;

