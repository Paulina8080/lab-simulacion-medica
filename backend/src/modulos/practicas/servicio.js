// src/modulos/practicas/servicio.js
// Catálogo de prácticas y su estandarización: estaciones, espacios, equipos, instrumental e insumos.

import { obtener, listar, ejecutar, transaccion } from '../../db/index.js';
import { ApiError } from '../../utils/errores.js';
import { nuevoId } from '../../utils/ids.js';
import { cantidadDisponibleEquipo } from '../../compartido/disponibilidad.js';

const normalizar = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

function parsearSupuestos(texto) {
  try {
    const v = JSON.parse(texto || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Unidades necesarias según estudiantes (igual que calcularRecursos del front y validarSolicitud de reservas). */
export function unidadesNecesarias({ cantidad, estudiantesPorUnidad }, estudiantes) {
  return estudiantesPorUnidad ? Math.max(1, Math.ceil(estudiantes / estudiantesPorUnidad)) : cantidad;
}

function resumen(p) {
  return {
    ...p,
    activa: Boolean(p.activa),
    estandarizada: Boolean(p.estandarizada),
    ruidosa: Boolean(p.ruidosa),
    supuestos: parsearSupuestos(p.supuestos)
  };
}

function cargar(id) {
  const p = obtener('SELECT * FROM practicas WHERE id = ?', [id]);
  if (!p) throw ApiError.noEncontrado('La práctica');
  return p;
}

/* ------------------------------------------------------------------ */
/* Lectura                                                             */
/* ------------------------------------------------------------------ */

export function listarPracticas(query = {}) {
  const donde = [];
  const params = [];
  const filtro = (sql, valor) => {
    donde.push(sql);
    params.push(valor);
  };

  if (query.activa === undefined || ['true', '1'].includes(query.activa)) donde.push('p.activa = 1');
  else if (['false', '0'].includes(query.activa)) donde.push('p.activa = 0');
  if (query.categoria) filtro('p.categoria = ?', query.categoria);
  if (query.programa) filtro('p.programa = ?', query.programa);
  if (query.area) filtro('p.area = ?', query.area);
  if (query.estandarizada !== undefined) filtro('p.estandarizada = ?', query.estandarizada ? 1 : 0);
  if (query.espacioId) {
    filtro('EXISTS (SELECT 1 FROM practica_espacios x WHERE x.practicaId = p.id AND x.espacioId = ?)', query.espacioId);
  }
  if (query.semestre) {
    filtro('EXISTS (SELECT 1 FROM practica_semestre x WHERE x.practicaId = p.id AND x.semestre = ?)', query.semestre);
  }

  const filas = listar(
    `SELECT p.*, e.nombre AS espacioNombre,
            (SELECT COUNT(*) FROM practica_estaciones x WHERE x.practicaId = p.id) AS numEstaciones,
            (SELECT COUNT(*) FROM practica_equipos x WHERE x.practicaId = p.id) AS numEquipos,
            (SELECT COUNT(*) FROM practica_insumos x WHERE x.practicaId = p.id) AS numInsumos
     FROM practicas p LEFT JOIN espacios e ON e.id = p.espacioId
     ${donde.length ? `WHERE ${donde.join(' AND ')}` : ''}
     ORDER BY p.estandarizada DESC, p.categoria, p.nombre COLLATE NOCASE`,
    params
  );

  const buscar = normalizar(query.buscar);
  return filas
    .filter((p) => !buscar || normalizar(`${p.nombre} ${p.descripcion ?? ''} ${p.area ?? ''}`).includes(buscar))
    .map(resumen);
}

/** Categorías del catálogo con su programa y cuántas prácticas activas tiene cada una. */
export function listarCategorias() {
  return listar(
    `SELECT categoria, programa, COUNT(*) AS total, SUM(estandarizada) AS estandarizadas
     FROM practicas WHERE activa = 1 AND categoria IS NOT NULL
     GROUP BY categoria, programa ORDER BY programa`
  );
}

export function obtenerPractica(id) {
  const p = resumen(cargar(id));
  return {
    ...p,
    estaciones: listar('SELECT nombre FROM practica_estaciones WHERE practicaId = ? ORDER BY orden, id', [id]).map(
      (e) => e.nombre
    ),
    espacios: listar(
      `SELECT pe.espacioId, pe.principal, e.nombre, e.aula, e.capacidad, e.estado
       FROM practica_espacios pe JOIN espacios e ON e.id = pe.espacioId
       WHERE pe.practicaId = ? ORDER BY pe.principal DESC, e.orden`,
      [id]
    ).map((e) => ({ ...e, principal: Boolean(e.principal) })),
    equipos: listar(
      `SELECT pe.equipoId, e.nombre, pe.cantidad, pe.estudiantesPorUnidad, e.cantidadTotal,
              e.cantidadTotal - e.cantidadFueraDeServicio AS enServicio, e.activo
       FROM practica_equipos pe JOIN equipos e ON e.id = pe.equipoId
       WHERE pe.practicaId = ? ORDER BY e.nombre`,
      [id]
    ).map((e) => ({ ...e, activo: Boolean(e.activo) })),
    paquetes: listar(
      `SELECT pq.id, pq.nombre, pq.estado FROM practica_paquetes pp
       JOIN paquetes pq ON pq.id = pp.paqueteId WHERE pp.practicaId = ? ORDER BY pq.nombre`,
      [id]
    ),
    insumos: listar(
      `SELECT id, nombre, categoria, cantidad, estudiantesPorUnidad
       FROM practica_insumos WHERE practicaId = ? ORDER BY categoria, id`,
      [id]
    ),
    semestres: listar(
      'SELECT programa, semestre FROM practica_semestre WHERE practicaId = ? ORDER BY programa, semestre',
      [id]
    )
  };
}

/**
 * Recursos que necesita la práctica para un grupo (lista de chequeo del técnico y calculadora del docente).
 * Si llegan fecha y horas, cada equipo trae también cuántas unidades quedan libres en esa franja.
 */
export function calcularRecursos(id, { estudiantes, fecha, horaInicio, horaFin }) {
  const p = obtenerPractica(id);
  const conFranja = Boolean(fecha && horaInicio && horaFin);

  const equipos = p.equipos.map((e) => {
    const necesarias = unidadesNecesarias(e, estudiantes);
    const libres = conFranja ? cantidadDisponibleEquipo(e.equipoId, fecha, horaInicio, horaFin) : null;
    return {
      equipoId: e.equipoId,
      nombre: e.nombre,
      necesarias,
      enServicio: e.enServicio,
      libres,
      alcanza: (conFranja ? libres : e.enServicio) >= necesarias
    };
  });
  const insumos = p.insumos.map((i) => ({
    nombre: i.nombre,
    categoria: i.categoria,
    necesarias: unidadesNecesarias(i, estudiantes)
  }));

  return {
    practica: { id: p.id, nombre: p.nombre, maxEstudiantes: p.maxEstudiantes, duracionMin: p.duracionMin },
    estudiantes,
    excedeMaximo: Boolean(p.maxEstudiantes && estudiantes > p.maxEstudiantes),
    franja: conFranja ? { fecha, horaInicio, horaFin } : null,
    equipos,
    paquetes: p.paquetes,
    insumos,
    faltantes: equipos.filter((e) => !e.alcanza)
  };
}

/* ------------------------------------------------------------------ */
/* Escritura                                                           */
/* ------------------------------------------------------------------ */

/** Verifica que existan los espacios, equipos y paquetes referenciados. */
function validarReferencias(datos) {
  const detalles = [];
  const existe = (tabla, id) => Boolean(obtener(`SELECT 1 AS x FROM ${tabla} WHERE id = ?`, [id]));

  (datos.espacios ?? []).forEach((e, i) => {
    if (!existe('espacios', e.espacioId)) detalles.push({ campo: `espacios.${i}.espacioId`, mensaje: `El espacio ${e.espacioId} no existe.` });
  });
  (datos.equipos ?? []).forEach((e, i) => {
    if (!existe('equipos', e.equipoId)) detalles.push({ campo: `equipos.${i}.equipoId`, mensaje: `El equipo ${e.equipoId} no existe.` });
  });
  (datos.paquetes ?? []).forEach((id, i) => {
    if (!existe('paquetes', id)) detalles.push({ campo: `paquetes.${i}`, mensaje: `El paquete ${id} no existe.` });
  });

  const repetidos = (lista, clave) => lista && new Set(lista.map(clave)).size !== lista.length;
  if (repetidos(datos.espacios, (e) => e.espacioId)) detalles.push({ campo: 'espacios', mensaje: 'Hay espacios repetidos.' });
  if (repetidos(datos.equipos, (e) => e.equipoId)) detalles.push({ campo: 'equipos', mensaje: 'Hay equipos repetidos.' });
  if (repetidos(datos.semestres, (s) => `${s.programa}|${s.semestre}`)) {
    detalles.push({ campo: 'semestres', mensaje: 'Hay semestres repetidos.' });
  }

  if (detalles.length) throw ApiError.validacion('La práctica tiene referencias inválidas.', detalles);
}

/** Reemplaza las listas que vienen en `datos` (las que no vienen quedan igual). */
function guardarListas(id, datos) {
  if (datos.estaciones) {
    ejecutar('DELETE FROM practica_estaciones WHERE practicaId = ?', [id]);
    datos.estaciones.forEach((nombre, i) =>
      ejecutar('INSERT INTO practica_estaciones (practicaId, orden, nombre) VALUES (?, ?, ?)', [id, i + 1, nombre])
    );
  }
  if (datos.espacios) {
    ejecutar('DELETE FROM practica_espacios WHERE practicaId = ?', [id]);
    // Un solo principal: el marcado o, si no hay, el primero de la lista
    const idxPrincipal = Math.max(0, datos.espacios.findIndex((e) => e.principal));
    datos.espacios.forEach((e, i) =>
      ejecutar('INSERT INTO practica_espacios (practicaId, espacioId, principal) VALUES (?, ?, ?)', [
        id, e.espacioId, i === idxPrincipal ? 1 : 0
      ])
    );
    ejecutar('UPDATE practicas SET espacioId = ? WHERE id = ?', [datos.espacios[idxPrincipal]?.espacioId ?? null, id]);
  }
  if (datos.equipos) {
    ejecutar('DELETE FROM practica_equipos WHERE practicaId = ?', [id]);
    for (const e of datos.equipos) {
      ejecutar(
        'INSERT INTO practica_equipos (practicaId, equipoId, cantidad, estudiantesPorUnidad) VALUES (?, ?, ?, ?)',
        [id, e.equipoId, e.cantidad, e.estudiantesPorUnidad ?? null]
      );
    }
  }
  if (datos.paquetes) {
    ejecutar('DELETE FROM practica_paquetes WHERE practicaId = ?', [id]);
    for (const paqueteId of datos.paquetes) {
      ejecutar('INSERT OR IGNORE INTO practica_paquetes (practicaId, paqueteId) VALUES (?, ?)', [id, paqueteId]);
    }
  }
  if (datos.insumos) {
    ejecutar('DELETE FROM practica_insumos WHERE practicaId = ?', [id]);
    for (const i of datos.insumos) {
      ejecutar(
        'INSERT INTO practica_insumos (practicaId, nombre, categoria, cantidad, estudiantesPorUnidad) VALUES (?, ?, ?, ?, ?)',
        [id, i.nombre, i.categoria, i.cantidad, i.estudiantesPorUnidad ?? null]
      );
    }
  }
  if (datos.semestres) {
    ejecutar('DELETE FROM practica_semestre WHERE practicaId = ?', [id]);
    for (const s of datos.semestres) {
      ejecutar('INSERT INTO practica_semestre (practicaId, programa, semestre) VALUES (?, ?, ?)', [id, s.programa, s.semestre]);
    }
  }
}

const CAMPOS = [
  'nombre', 'descripcion', 'categoria', 'programa', 'area', 'estandarizada', 'ruidosa', 'activa',
  'duracionMin', 'maxEstudiantes', 'grupoReferencia', 'fuente', 'supuestos'
];

function valorColumna(campo, valor) {
  if (campo === 'supuestos') return JSON.stringify(valor ?? []);
  if (typeof valor === 'boolean') return valor ? 1 : 0;
  return valor ?? null;
}

export function crearPractica(datos) {
  validarReferencias(datos);
  const id = nuevoId('pr');
  transaccion(() => {
    ejecutar(
      `INSERT INTO practicas
        (id, nombre, descripcion, categoria, programa, area, estandarizada, ruidosa, activa,
         duracionMin, maxEstudiantes, grupoReferencia, fuente, supuestos)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, datos.nombre, datos.descripcion ?? null, datos.categoria ?? null, datos.programa ?? null,
        datos.area ?? null, datos.estandarizada ? 1 : 0, datos.ruidosa ? 1 : 0, datos.activa === false ? 0 : 1,
        datos.duracionMin ?? null, datos.maxEstudiantes ?? null,
        datos.grupoReferencia ?? datos.maxEstudiantes ?? null, datos.fuente ?? null, JSON.stringify(datos.supuestos ?? [])
      ]
    );
    guardarListas(id, datos);
  });
  return obtenerPractica(id);
}

export function editarPractica(id, cambios) {
  cargar(id);
  validarReferencias(cambios);
  transaccion(() => {
    const sets = [];
    const params = [];
    for (const c of CAMPOS) {
      if (cambios[c] === undefined) continue;
      sets.push(`${c} = ?`);
      params.push(valorColumna(c, cambios[c]));
    }
    if (sets.length) ejecutar(`UPDATE practicas SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
    guardarListas(id, cambios);
  });
  return obtenerPractica(id);
}
