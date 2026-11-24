// src/db/semillas/01_usuarios.js
// Usuarios de demostración con los mismos nombres que usa PanelDemo.jsx del frontend.
// Contraseña de desarrollo para todos: Demo1234!
// ADVERTENCIA: cambiar estas contraseñas antes de cualquier uso en producción.

import bcryptjs from 'bcryptjs';
import { obtener, ejecutar } from '../index.js';

const HASH_DEMO = bcryptjs.hashSync('Demo1234!', 10);

const USUARIOS = [
  {
    id: 'usr-tec-001',
    nombre: 'Tec. Santiago Ruiz',
    correo: 'tecnico@demo.local',
    passwordHash: HASH_DEMO,
    rol: 'tecnico',
    cargo: 'Técnico de Laboratorio de Simulación',
    telefono: '(604) 219 6000 ext. 1215',
    estadoCuenta: 'activa'
  },
  {
    id: 'usr-doc-001',
    nombre: 'Dra. Carmen Salazar',
    correo: 'docente@demo.local',
    passwordHash: HASH_DEMO,
    rol: 'docente',
    facultad: 'Facultad de Medicina',
    programa: 'Medicina',
    estadoCuenta: 'activa'
  },
  {
    id: 'usr-coo-001',
    nombre: 'Adriana Gil',
    correo: 'coordinacion@demo.local',
    passwordHash: HASH_DEMO,
    rol: 'coordinacion',
    cargo: 'Coordinadora del Laboratorio de Simulación Médica',
    estadoCuenta: 'activa'
  },
  {
    id: 'usr-mon-001',
    nombre: 'Paramédico Andrés Gómez',
    correo: 'monitor@demo.local',
    passwordHash: HASH_DEMO,
    rol: 'monitor',
    estadoCuenta: 'activa'
  },
  {
    id: 'usr-doc-002',
    nombre: 'Dr. Luis Pérez Montoya',
    correo: 'docente.pendiente@demo.local',
    passwordHash: HASH_DEMO,
    rol: 'docente',
    facultad: 'Facultad de Medicina',
    programa: 'Medicina',
    estadoCuenta: 'pendiente'
  }
];

export default function sembrarUsuarios() {
  for (const u of USUARIOS) {
    const existe = obtener('SELECT id FROM usuarios WHERE id = ?', [u.id]);
    if (existe) continue;

    ejecutar(
      `INSERT INTO usuarios
        (id, nombre, correo, passwordHash, rol, facultad, programa, cargo, telefono, estadoCuenta)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        u.id, u.nombre, u.correo, u.passwordHash,
        u.rol, u.facultad ?? null, u.programa ?? null,
        u.cargo ?? null, u.telefono ?? null, u.estadoCuenta
      ]
    );
  }
}
