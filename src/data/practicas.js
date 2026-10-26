/**
 * Datos simulados de Prácticas Estandarizadas.
 * Persona C: Encargada de este archivo y de la pantalla de Prácticas.
 * 
 * Forma acordada:
 * { id, nombre, espacio, equipos: string[], paquetes: string[], tiempoMontajeMin, duracionMin, maxEstudiantes }
 */

export const practicasIniciales = [
  {
    id: "pr-001",
    nombre: "Manejo Quirúrgico de Colecistectomía Laparoscópica",
    espacio: "esp-quirofano",
    equipos: ["eq-001", "eq-005"],
    paquetes: ["paq-001"],
    tiempoMontajeMin: 30,
    duracionMin: 120,
    maxEstudiantes: 12,
    descripcion: "Simulación de abordaje laparoscópico abdominal con instrumental estandarizado."
  },
  {
    id: "pr-002",
    nombre: "Atención del Trabajo de Parto y Alumbramiento",
    espacio: "esp-maternidad",
    equipos: ["eq-002"],
    paquetes: ["paq-003"],
    tiempoMontajeMin: 20,
    duracionMin: 90,
    maxEstudiantes: 10,
    descripcion: "Protocolo de atención del parto eutócico humanizado y valoración neonatal inmediata."
  },
  {
    id: "pr-003",
    nombre: "Reanimación Cardiopulmonar Avanzada (ACLS)",
    espacio: "esp-uci",
    equipos: ["eq-001", "eq-003", "eq-004"],
    paquetes: ["paq-004"],
    tiempoMontajeMin: 25,
    duracionMin: 120,
    maxEstudiantes: 8,
    descripcion: "Megacódigo de paro cardiorrespiratorio en paciente crítico intrahospitalario."
  },
  {
    id: "pr-004",
    nombre: "Extracción y Manejo del Trauma en Escenario Prehospitalario",
    espacio: "esp-aph",
    equipos: ["eq-003"],
    paquetes: ["paq-004"],
    tiempoMontajeMin: 30,
    duracionMin: 120,
    maxEstudiantes: 15,
    descripcion: "Inmovilización, empaquetamiento y abordaje inicial en vehículo simulado con ruido de ambiente."
  },
  {
    id: "pr-005",
    nombre: "Taller de Suturas y Procedimientos Menores",
    espacio: "esp-consulta",
    equipos: ["eq-006"],
    paquetes: ["paq-002"],
    tiempoMontajeMin: 15,
    duracionMin: 90,
    maxEstudiantes: 6,
    descripcion: "Práctica de puntos simples, colchonero, desbridamiento y asepsia en modelos biológicos/sintéticos."
  }
];

export default practicasIniciales;

