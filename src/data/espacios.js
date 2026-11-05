/**
 * Datos simulados de Espacios del Laboratorio de Simulación.
 * Persona A: Encargada de este archivo y del calendario/tablero.
 * 
 * Forma acordada:
 * { id, nombre, capacidad, tipo: 'fijo' | 'movil', ruidoso?: boolean, estado: 'disponible' | 'reservado' | 'ocupado' | 'mantenimiento',
 *   padre?: id del aula a la que pertenece (solo los módulos) }
 *
 * Los módulos son espacios con "padre". Reservar el aula completa bloquea sus módulos
 * y reservar un módulo bloquea el aula; dos módulos distintos se pueden reservar a la vez.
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
    id: "esp-quirofano-m1",
    nombre: "Quirófano Simulado - Módulo 1 (Cirugía abierta)",
    capacidad: 6,
    tipo: "fijo",
    ruidoso: false,
    padre: "esp-quirofano",
    ubicacion: "Bloque 2 - Piso 3",
    estado: "disponible",
    descripcion: "Mitad del quirófano con mesa quirúrgica y monitor de signos vitales."
  },
  {
    id: "esp-quirofano-m2",
    nombre: "Quirófano Simulado - Módulo 2 (Laparoscopia)",
    capacidad: 6,
    tipo: "fijo",
    ruidoso: false,
    padre: "esp-quirofano",
    ubicacion: "Bloque 2 - Piso 3",
    estado: "disponible",
    descripcion: "Mitad del quirófano con torre de anestesia simulada."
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
  },
  {
    id: "esp-consulta-m1",
    nombre: "Consultorios - Módulo 1",
    capacidad: 3,
    tipo: "fijo",
    ruidoso: false,
    padre: "esp-consulta",
    ubicacion: "Bloque 2 - Piso 2",
    estado: "disponible",
    descripcion: "Primer consultorio de habilidades clínicas."
  },
  {
    id: "esp-consulta-m2",
    nombre: "Consultorios - Módulo 2",
    capacidad: 3,
    tipo: "fijo",
    ruidoso: false,
    padre: "esp-consulta",
    ubicacion: "Bloque 2 - Piso 2",
    estado: "disponible",
    descripcion: "Segundo consultorio de habilidades clínicas."
  }
];
 
export default espaciosIniciales;