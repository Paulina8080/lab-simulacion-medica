/**
 * Datos simulados de Espacios del Laboratorio de Simulación.
 * Actualizado con Aforos_2026.xlsx (18 espacios y módulos oficiales agrupados por aula y piso).
 *
 * Forma acordada (UI-contexto.md y equipos-inventario-trazabilidad.md):
 * {
 *   id: string,
 *   nombre: string,
 *   aula: string,
 *   piso: number | string,
 *   esModulo?: boolean,
 *   padre?: string,
 *   capacidad: number (aforo máximo de estudiantes),
 *   tipo: 'fijo' | 'movil',
 *   ruidoso?: boolean,
 *   ubicacion: string,
 *   estado: 'disponible' | 'reservado' | 'ocupado' | 'mantenimiento',
 *   descripcion: string
 * }
 */

export const espaciosIniciales = [
  // --- Piso 1 ---
  {
    id: "esp-111",
    nombre: "Microcirugía",
    aula: "111",
    piso: 1,
    capacidad: 8,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 1 (Aula 111)",
    estado: "disponible",
    descripcion: "Equipado con microscopios quirúrgicos e instrumental de microcirugía."
  },
  {
    id: "esp-aph",
    nombre: "Escenario APH (Atención Prehospitalaria)",
    aula: "Sótano 1",
    piso: 1,
    capacidad: 15,
    tipo: "movil",
    ruidoso: true,
    ubicacion: "Bloque 1 - Sótano 1",
    estado: "disponible",
    descripcion: "Ambulancia simulada y escenario de rescate prehospitalario con simulación acústica."
  },

  // --- Piso 2 ---
  {
    id: "esp-207-m1",
    nombre: "Macrosimulación, módulo 1",
    aula: "207",
    piso: 2,
    esModulo: true,
    padre: "esp-207",
    capacidad: 8,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 2 (Aula 207)",
    estado: "disponible",
    descripcion: "Módulo 1 de macrosimulación para escenarios clínicos de paciente adulto."
  },
  {
    id: "esp-207-m2",
    nombre: "Macrosimulación, módulo 2",
    aula: "207",
    piso: 2,
    esModulo: true,
    padre: "esp-207",
    capacidad: 8,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 2 (Aula 207)",
    estado: "disponible",
    descripcion: "Módulo 2 de macrosimulación con cama hospitalaria y monitor de signos vitales."
  },
  {
    id: "esp-207-m3",
    nombre: "Macrosimulación, módulo 3",
    aula: "207",
    piso: 2,
    esModulo: true,
    padre: "esp-207",
    capacidad: 8,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 2 (Aula 207)",
    estado: "disponible",
    descripcion: "Módulo 3 de macrosimulación para entrenamiento en soporte vital básico y avanzado."
  },
  {
    id: "esp-207-m4",
    nombre: "Macrosimulación, módulo 4",
    aula: "207",
    piso: 2,
    esModulo: true,
    padre: "esp-207",
    capacidad: 8,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 2 (Aula 207)",
    estado: "disponible",
    descripcion: "Módulo 4 de macrosimulación para escenarios de urgencias y triage."
  },
  {
    id: "esp-consulta",
    nombre: "Consultorio",
    aula: "208",
    piso: 2,
    capacidad: 8,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 2 (Aula 208)",
    estado: "disponible",
    descripcion: "Consultorios de habilidades clínicas, camilla de exploración, otoscopio y venopunción."
  },
  {
    id: "esp-209",
    nombre: "Sala de debriefing (Piso 2)",
    aula: "209",
    piso: 2,
    capacidad: 10,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 2 (Aula 209)",
    estado: "disponible",
    descripcion: "Sala equipada con pantallas y audio para retroalimentación y análisis de video de prácticas."
  },
  {
    id: "esp-maternidad",
    nombre: "Maternidad, módulo 1",
    aula: "210",
    piso: 2,
    esModulo: true,
    padre: "esp-210",
    capacidad: 8,
    tipo: "movil",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 2 (Aula 210)",
    estado: "disponible",
    descripcion: "Módulo 1 de maternidad: simulador de parto Noelle y cuna térmica neonatal."
  },
  {
    id: "esp-210-m2",
    nombre: "Maternidad, módulo 2",
    aula: "210",
    piso: 2,
    esModulo: true,
    padre: "esp-210",
    capacidad: 8,
    tipo: "movil",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 2 (Aula 210)",
    estado: "disponible",
    descripcion: "Módulo 2 de maternidad: atención del recién nacido y pelvis de parto."
  },
  {
    id: "esp-210-m3",
    nombre: "Maternidad, módulo 3",
    aula: "210",
    piso: 2,
    esModulo: true,
    padre: "esp-210",
    capacidad: 8,
    tipo: "movil",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 2 (Aula 210)",
    estado: "disponible",
    descripcion: "Módulo 3 de maternidad: atención de hemorragia posparto y taponamiento uterino."
  },
  {
    id: "esp-201",
    nombre: "Maternidad, un solo escenario",
    aula: "201",
    piso: 2,
    capacidad: 25,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 2 (Aula 201)",
    estado: "disponible",
    descripcion: "Escenario integral de alta capacidad para simulación de parto y obstetricia humanizada."
  },

  // --- Piso 3 ---
  {
    id: "esp-quirofano",
    nombre: "Quirófano",
    aula: "307",
    piso: 3,
    capacidad: 8,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 3 (Aula 307)",
    estado: "disponible",
    descripcion: "Quirófano simulado con mesa de cirugía, torre de anestesia y lámpara cialítica."
  },
  {
    id: "esp-307-sectra",
    nombre: "Sectra",
    aula: "307",
    piso: 3,
    capacidad: 10,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 3 (Aula 307)",
    estado: "disponible",
    descripcion: "Mesa táctil de disección anatómica virtual 3D y visualización radiológica Sectra."
  },
  {
    id: "esp-307-laparoscopia",
    nombre: "Laparoscopia",
    aula: "307",
    piso: 3,
    capacidad: 6,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 3 (Aula 307)",
    estado: "disponible",
    descripcion: "Torre de laparoscopia HD, simuladores box-trainer y pinzas laparoscópicas."
  },
  {
    id: "esp-309",
    nombre: "Sala de debriefing (Piso 3)",
    aula: "309",
    piso: 3,
    capacidad: 10,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 3 (Aula 309)",
    estado: "disponible",
    descripcion: "Sala de análisis y discusión pospráctica de escenarios de quirófano y UCI."
  },
  {
    id: "esp-310-ecografia",
    nombre: "Ecografía",
    aula: "310",
    piso: 3,
    capacidad: 10,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 3 (Aula 310)",
    estado: "disponible",
    descripcion: "Ecógrafo de simulación ultrasonográfica FAST, ginecoobstétrica y vascular."
  },
  {
    id: "esp-uci",
    nombre: "Sala de situaciones / UCI",
    aula: "310",
    piso: 3,
    capacidad: 20,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Bloque 2 - Piso 3 (Aula 310)",
    estado: "disponible",
    descripcion: "Unidad de cuidados intensivos y sala de situaciones clínicas de alta fidelidad."
  },

  // --- Casa simulada ---
  {
    id: "esp-casa-transmision",
    nombre: "Sala de transmisión (Casa simulada)",
    aula: "Casa simulada",
    piso: "Casa simulada",
    capacidad: 35,
    tipo: "fijo",
    ruidoso: false,
    ubicacion: "Casa Simulada - Sede Robledo / Medicina",
    estado: "disponible",
    descripcion: "Auditorio de transmisión en vivo de simulaciones con circuito cerrado de televisión."
  }
];

export default espaciosIniciales;
