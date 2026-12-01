// src/compartido/fechas.js
// Utilidades de fechas 'YYYY-MM-DD' y generación de sesiones recurrentes.
// Espejo de las funciones equivalentes de src/utils/reglasReserva.js del front.

/** Máximo de sesiones que se generan en una reserva recurrente. */
export const MAX_SESIONES_RECURRENTE = 40;

const aDate = (iso) => new Date(`${iso}T00:00:00Z`);
const aISO = (d) => d.toISOString().slice(0, 10);

/** Días entre dos fechas ISO (hasta - desde). */
export function diasEntre(desdeISO, hastaISO) {
  return Math.round((aDate(hastaISO) - aDate(desdeISO)) / 86400000);
}

export function sumarDias(fechaISO, dias) {
  const d = aDate(fechaISO);
  d.setUTCDate(d.getUTCDate() + dias);
  return aISO(d);
}

/** 0 = domingo ... 6 = sábado. */
export function diaDeSemana(fechaISO) {
  return aDate(fechaISO).getUTCDay();
}

/** Días elegidos; si no hay ninguno, el día de la fecha inicial. */
export function diasEfectivos({ diasSemana, fecha }) {
  const elegidos = (diasSemana || []).map(Number);
  if (elegidos.length) return elegidos;
  return fecha ? [diaDeSemana(fecha)] : [];
}

/**
 * Fechas de una reserva recurrente. La fecha inicial siempre es la primera sesión.
 *  - 'semanal':   cada semana en los días elegidos, hasta fechaHasta
 *  - 'quincenal': una semana sí y otra no
 *  - 'fechas':    la fecha inicial más las fechas elegidas una a una
 */
export function generarFechasRecurrentes(datos, max = MAX_SESIONES_RECURRENTE) {
  const { fecha, fechaHasta, frecuencia = 'semanal', fechasElegidas = [] } = datos;
  if (!fecha) return [];
  if (frecuencia === 'fechas') {
    return [...new Set([fecha, ...fechasElegidas.filter(Boolean)])].sort().slice(0, max);
  }
  const fechas = [fecha];
  if (!fechaHasta) return fechas;
  const dias = diasEfectivos(datos);
  const intervalo = frecuencia === 'quincenal' ? 2 : 1;
  const lunesInicial = sumarDias(fecha, -((diaDeSemana(fecha) + 6) % 7));
  let f = sumarDias(fecha, 1);
  let vueltas = 0;
  while (f <= fechaHasta && fechas.length < max && vueltas < 800) {
    const semana = Math.floor(diasEntre(lunesInicial, f) / 7);
    if (semana % intervalo === 0 && dias.includes(diaDeSemana(f))) fechas.push(f);
    f = sumarDias(f, 1);
    vueltas++;
  }
  return fechas;
}

/** Fechas que ocupa una solicitud (una sola, o todas las sesiones recurrentes). */
export function fechasSolicitadas(datos) {
  if (datos.tipo !== 'semestre') return datos.fecha ? [datos.fecha] : [];
  return generarFechasRecurrentes(datos);
}
