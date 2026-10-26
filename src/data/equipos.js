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
    categoria: "Monitoreo"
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
    categoria: "Reanimación"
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
  }
];

export default equiposIniciales;

