/**
 * Datos simulados de Espacios del Laboratorio de Simulación.
 * Persona A: Encargada de este archivo y del calendario/tablero.
 * 
 * Forma acordada:
 * { id, nombre, capacidad, tipo: 'fijo' | 'movil', ruidoso?: boolean, estado: 'disponible' | 'reservado' | 'ocupado' | 'mantenimiento' }
 */

export const espaciosIniciales = [
  {
    id: "esp-quirofano",
    nombre: "Quirófano Simulado",
    capacidad: 12,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 3",
    estado: "disponible",
    descripcion: "Equipado con mesa quirúrgica, monitor de signos vitales y torre de anestesia simulada."
  },
  {
    id: "esp-maternidad",
    nombre: "Sala de Maternidad y Partos",
    capacidad: 10,
    tipo: "movil",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 3",
    estado: "disponible",
    descripcion: "Simulador obstétrico de parto y cuna térmica neonatal."
  },
  {
    id: "esp-aph",
    nombre: "Escenario APH (Atención Prehospitalaria)",
    capacidad: 15,
    tipo: "movil",
    ruidoso: true,
    ubicacion: "Bloque 1 - Sótano 1",
    estado: "disponible",
    descripcion: "Ambulancia simulada y escenario de rescate con efectos de sonido."
  },
  {
    id: "esp-uci",
    nombre: "Unidad de Cuidado Intensivo (UCI)",
    capacidad: 8,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 4",
    estado: "disponible",
    descripcion: "Cama hospitalaria eléctrica, ventilador mecánico simulado y desfibrilador."
  },
  {
    id: "esp-consulta",
    nombre: "Consultorios de Habilidades Clínicas",
    capacidad: 6,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 2",
    estado: "disponible",
    descripcion: "Camilla de exploración, otoscopio, oftalmoscopio y simulador de venopunción."
  }
];

export default espaciosIniciales;

