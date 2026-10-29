/**
 * Usuarios de prueba por perfil. Coordinación es el administrador.
 * { id, nombre, usuario, contrasena, rol, correo, programa, afiliacion, telefono, estado: 'activo' | 'inactivo', creado }
 */

export const ROLES = ["Docente", "Monitor", "Técnico", "Coordinación"];

export const usuariosIniciales = [
  {
    id: "usr-001",
    nombre: "Dra. Patricia Zapata",
    usuario: "coordinacion",
    contrasena: "coord123",
    rol: "Coordinación",
    correo: "patricia.zapata@udea.edu.co",
    programa: "Coordinación Laboratorio de Simulación",
    afiliacion: "Facultad de Medicina",
    telefono: "604 219 6000 ext. 1201",
    estado: "activo",
    creado: "2026-08-01"
  },
  {
    id: "usr-002",
    nombre: "Dra. Carmen Salazar",
    usuario: "docente",
    contrasena: "docente123",
    rol: "Docente",
    correo: "carmen.salazar@udea.edu.co",
    programa: "Medicina",
    afiliacion: "Facultad de Medicina",
    telefono: "300 456 7812",
    estado: "activo",
    creado: "2026-08-05"
  },
  {
    id: "usr-003",
    nombre: "Paramédico Andrés Gómez",
    usuario: "monitor",
    contrasena: "monitor123",
    rol: "Monitor",
    correo: "andres.gomez@udea.edu.co",
    programa: "Tecnología en APH",
    afiliacion: "Facultad de Medicina",
    telefono: "311 222 9087",
    estado: "activo",
    creado: "2026-08-10"
  },
  {
    id: "usr-004",
    nombre: "Tec. Santiago Ruiz",
    usuario: "tecnico",
    contrasena: "tecnico123",
    rol: "Técnico",
    correo: "santiago.ruiz@udea.edu.co",
    programa: "Laboratorio de Simulación",
    afiliacion: "Facultad de Medicina",
    telefono: "604 219 6000 ext. 1215",
    estado: "activo",
    creado: "2026-08-01"
  },
  {
    id: "usr-005",
    nombre: "Dr. Jorge Restrepo",
    usuario: "jrestrepo",
    contrasena: "docente123",
    rol: "Docente",
    correo: "jorge.restrepo@udea.edu.co",
    programa: "Medicina",
    afiliacion: "Facultad de Medicina",
    telefono: "312 765 4410",
    estado: "activo",
    creado: "2026-08-12"
  },
  {
    id: "usr-006",
    nombre: "Dra. Lina Botero",
    usuario: "lbotero",
    contrasena: "docente123",
    rol: "Docente",
    correo: "lina.botero@udea.edu.co",
    programa: "Enfermería",
    afiliacion: "Facultad de Medicina",
    telefono: "315 908 1123",
    estado: "activo",
    creado: "2026-08-15"
  },
  {
    id: "usr-007",
    nombre: "Dr. Mateo Henao",
    usuario: "mhenao",
    contrasena: "docente123",
    rol: "Docente",
    correo: "mateo.henao@udea.edu.co",
    programa: "Posgrados Médico-Quirúrgicos",
    afiliacion: "Facultad de Medicina",
    telefono: "318 334 5590",
    estado: "inactivo",
    creado: "2026-08-20"
  }
];

// Accesos directos para la demostración
export const ACCESOS_DIRECTOS = {
  admin: "usr-001",
  profesor: "usr-002"
};

export default usuariosIniciales;
