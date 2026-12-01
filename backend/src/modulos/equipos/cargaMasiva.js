// src/modulos/equipos/cargaMasiva.js
// Vista previa y confirmación de carga masiva de inventario desde filas JSON.

import { z } from 'zod';
import { listar, ejecutar, transaccion } from '../../db/index.js';
import { ApiError } from '../../utils/errores.js';
import { nuevoId } from '../../utils/ids.js';
import { normalizarTexto } from './servicio.js';

export const cargaMasivaEsquema = z.object({
  filas: z
    .array(
      z.object({
        numeroInventario: z.union([z.string(), z.number()]).nullable().optional(),
        nombre: z.union([z.string(), z.null()]).optional(),
        descripcion: z.string().nullable().optional(),
        cantidad: z.any().optional()
      })
    )
    .max(2000, 'El máximo permitido por carga es de 2000 filas'),
  existentes: z.enum(['omitir', 'sumar']).default('omitir')
});

function normalizarNumeroInventario(raw) {
  if (raw === undefined || raw === null) return { valor: null, advertencia: null };
  const txt = String(raw).trim();
  if (!txt) return { valor: null, advertencia: null };

  const upper = txt.toUpperCase();
  if (upper === 'N/A' || upper === 'NA') {
    return { valor: 'N/A', advertencia: null };
  }
  if (upper === 'SM') {
    return { valor: 'SM', advertencia: null };
  }
  if (/^\d+$/.test(txt)) {
    return { valor: txt, advertencia: null };
  }
  return {
    valor: txt,
    advertencia: {
      codigo: 'INVENTARIO_NO_NUMERICO',
      mensaje: `El número de inventario "${txt}" no es numérico; se guardará como texto.`
    }
  };
}

/**
 * Calcula agrupación, validaciones y resumen sin escribir en la base.
 */
export function calcularCargaMasiva(filas, existentes = 'omitir') {
  if (filas.length > 2000) {
    throw ApiError.validacion('El máximo permitido por carga es de 2000 filas.');
  }

  const existentesDb = listar('SELECT id, nombre, numeroInventario, cantidadTotal FROM equipos');
  const indiceDb = new Map();
  for (const e of existentesDb) {
    const clave = `${normalizarTexto(e.nombre)}::${e.numeroInventario ?? '__NULL__'}`;
    if (!indiceDb.has(clave)) indiceDb.set(clave, e);
  }
  // Placas del inventario real (tipos con varias unidades): un número ya registrado es "existente"
  // aunque el nombre del Excel no coincida con el nombre corregido del tipo.
  const porPlaca = new Map(
    listar(
      `SELECT p.numeroInventario, e.id, e.nombre, e.numeroInventario AS numEquipo, e.cantidadTotal
       FROM equipo_placas p JOIN equipos e ON e.id = p.equipoId`
    ).map(p => [p.numeroInventario, { id: p.id, nombre: p.nombre, numeroInventario: p.numEquipo, cantidadTotal: p.cantidadTotal }])
  );
  const esPlacaReal = (n) => n && n !== 'N/A' && n !== 'SM';

  const grupos = new Map();
  const advertencias = [];
  const errores = [];

  filas.forEach((fila, idx) => {
    const numFila = idx + 1;
    const nombreRaw = typeof fila.nombre === 'string' ? fila.nombre.trim() : '';
    if (!nombreRaw) {
      errores.push({ fila: numFila, mensaje: 'El nombre del equipo está vacío.' });
      return;
    }

    let cant = 1;
    if (fila.cantidad !== undefined && fila.cantidad !== null && fila.cantidad !== '') {
      const n = Number(fila.cantidad);
      if (!Number.isInteger(n) || n < 1) {
        errores.push({ fila: numFila, mensaje: 'La cantidad debe ser un entero mayor o igual a 1.' });
        return;
      }
      cant = n;
    }

    const { valor: numInv, advertencia } = normalizarNumeroInventario(fila.numeroInventario);
    if (advertencia) {
      advertencias.push({ fila: numFila, ...advertencia });
    }

    const nombreNorm = normalizarTexto(nombreRaw);
    const clave = `${nombreNorm}::${numInv ?? '__NULL__'}`;

    let grupo = grupos.get(clave);
    if (!grupo) {
      const enDb = indiceDb.get(clave) ?? (esPlacaReal(numInv) ? porPlaca.get(numInv) : undefined);
      grupo = {
        equipoExistenteId: enDb ? enDb.id : null,
        nombre: nombreRaw,
        numeroInventario: numInv,
        descripcion: fila.descripcion ? String(fila.descripcion).trim() : null,
        cantidadTotal: 0,
        filasOrigen: [],
        accion: enDb ? 'existente' : 'crear'
      };
      grupos.set(clave, grupo);
    }

    grupo.cantidadTotal += cant;
    grupo.filasOrigen.push(numFila);
  });

  const equipos = Array.from(grupos.values()).map(({ equipoExistenteId: _, ...rest }) => rest);
  const internos = Array.from(grupos.values());

  const resumen = {
    filasLeidas: filas.length,
    equiposACrear: equipos.filter(e => e.accion === 'crear').length,
    equiposExistentes: equipos.filter(e => e.accion === 'existente').length,
    filasConError: errores.length
  };

  return {
    resultado: { equipos, advertencias, errores, resumen, existentes },
    internos
  };
}

export function vistaPreviaCargaMasiva({ filas, existentes }) {
  const { resultado } = calcularCargaMasiva(filas, existentes);
  return resultado;
}

export function confirmarCargaMasiva({ filas, existentes }) {
  const { resultado, internos } = calcularCargaMasiva(filas, existentes);

  transaccion(() => {
    for (const g of internos) {
      if (g.accion === 'crear') {
        const esUnidad =
          g.cantidadTotal === 1 &&
          g.numeroInventario &&
          g.numeroInventario !== 'N/A' &&
          g.numeroInventario !== 'SM';
        const control = esUnidad ? 'unidad' : 'cantidad';
        const id = nuevoId('eq');

        ejecutar(
          `INSERT INTO equipos
            (id, nombre, descripcion, numeroInventario, control, cantidadTotal, cantidadFueraDeServicio, activo)
           VALUES (?, ?, ?, ?, ?, ?, 0, 1)`,
          [id, g.nombre, g.descripcion, g.numeroInventario, control, g.cantidadTotal]
        );
      } else if (g.accion === 'existente' && existentes === 'sumar' && g.equipoExistenteId) {
        ejecutar(
          'UPDATE equipos SET cantidadTotal = cantidadTotal + ? WHERE id = ?',
          [g.cantidadTotal, g.equipoExistenteId]
        );
      }
    }
  });

  return { ...resultado, aplicado: true };
}

export function generarCsvPlantilla() {
  const bom = '\uFEFF';
  const encabezados = 'Número de inventario,Nombre del equipo,Descripción,Cantidad\n';
  return bom + encabezados;
}
