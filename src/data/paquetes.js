/**
 * Paquetes de instrumental del quirófano y cajas por práctica.
 * Persona D.
 *
 * { id, nombre, piezas: string[], estado: 'disponible' | 'reservado' | 'mantenimiento' | 'incompleto',
 *   ubicacion, ultimaRevision, faltantes: string[] }
 */

import { hoyISO, sumarDias } from "../utils/reglasReserva";

const hoy = hoyISO();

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
    estado: "disponible",
    ubicacion: "esp-quirofano",
    ultimaRevision: sumarDias(hoy, -4),
    faltantes: []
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
    estado: "disponible",
    ubicacion: "esp-quirofano",
    ultimaRevision: sumarDias(hoy, -1),
    faltantes: []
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
    estado: "incompleto",
    ubicacion: "esp-maternidad",
    ultimaRevision: sumarDias(hoy, -5),
    faltantes: ["Pinza de cordón (2)"]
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
    estado: "reservado",
    ubicacion: "esp-aph",
    ultimaRevision: sumarDias(hoy, -7),
    faltantes: []
  },
  {
    id: "paq-005",
    nombre: "Caja de Tubo a Tórax",
    piezas: [
      "Mango de bisturí #4 (1)",
      "Pinza Kelly recta (2)",
      "Pinza de Rochester (1)",
      "Tijera Mayo curva (1)",
      "Portaagujas (1)",
      "Riñonera (1)"
    ],
    estado: "disponible",
    ubicacion: "esp-aph",
    ultimaRevision: sumarDias(hoy, -2),
    faltantes: []
  },
  {
    id: "paq-006",
    nombre: "Caja Minuto de Oro (Neonatal)",
    piezas: [
      "Laringoscopio neonatal con hojas 0 y 00",
      "Bolsa autoinflable neonatal (1)",
      "Máscaras neonatales surtidas (3)",
      "Pera de succión (1)",
      "Pinza umbilical (2)"
    ],
    estado: "mantenimiento",
    ubicacion: "esp-maternidad",
    ultimaRevision: sumarDias(hoy, -9),
    faltantes: []
  }
];

export default paquetesIniciales;
