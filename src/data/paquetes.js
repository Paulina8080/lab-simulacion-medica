/**
 * Datos simulados de Paquetes de Instrumental del Laboratorio.
 * Persona D: Encargada de este archivo y de la pantalla de Equipos / Instrumental.
 * 
 * Forma acordada:
 * { id, nombre, piezas: string[], estado: 'disponible' | 'reservado' | 'mantenimiento' }
 */

export const paquetesIniciales = [
  {
    id: "paq-001",
    nombre: "Paquete de Laparoscopia Básica",
    piezas: [
      "Pinza Kelly curva (2)",
      "Tijera Metzenbaum (1)",
      "Tijera Mayo recta (1)",
      "Disector curvo (1)",
      "Portaagujas laparoscópico (1)",
      "Trócar 10mm (2)",
      "Trócar 5mm (2)"
    ],
    estado: "disponible"
  },
  {
    id: "paq-002",
    nombre: "Equipo de Sutura Menor",
    piezas: [
      "Mango de bisturí #3 (1)",
      "Pinza de disección con garra (1)",
      "Pinza de disección sin garra (1)",
      "Portaagujas Mayo-Hegar (1)",
      "Tijera de retiro de puntos (1)"
    ],
    estado: "disponible"
  },
  {
    id: "paq-003",
    nombre: "Caja de Parto Eutócico",
    piezas: [
      "Pinzas Kocher rectas (2)",
      "Tijera de cordón umbilical (1)",
      "Pinza de cordón (2)",
      "Valva vaginal (1)"
    ],
    estado: "disponible"
  },
  {
    id: "paq-004",
    nombre: "Kit de Vía Aérea Difícil e Intubación",
    piezas: [
      "Mango de laringoscopio con hojas Macintosh #2, #3, #4",
      "Guía de intubación Frova (1)",
      "Pinza Magill adulto (1)",
      "Cánulas de Guedel surtidas"
    ],
    estado: "reservado"
  }
];

export default paquetesIniciales;

