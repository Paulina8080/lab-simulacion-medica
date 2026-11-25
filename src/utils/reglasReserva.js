/**
 * Reglas de negocio ampliadas para el formulario de reservas.
 * Persona B (formulario de reservas). Archivo propio: no modifica utils/estado.js.
 *
 * Reutiliza de estado.js: horario oficial, conversión de horas y validarReserva
 * (horario, fin > inicio y capacidad). Aquí se agregan las reglas que faltan:
 *  - montaje propio de cada práctica (tiempoMontajeMin), antes y después
 *  - cruce de ruido entre escenarios
 *  - equipos fuera de servicio u ocupados en esa franja
 *  - máximo de estudiantes de la práctica
 *  - anticipación recomendada
 *  - reservas por semestre (se revisa cada semana)
 *  - equipos adicionales y salida de bienes (quedan "por revisar")
 *  - alternativas de horario y de espacio
 */
import {
  HORA_APERTURA,
  HORA_CIERRE,
  horaAMinutos,
  minutosAHora,
  validarReserva as validarBasico
} from "./estado";
import { calcularRecursos } from "../data/practicas";
 
/** Estados que bloquean espacio y equipos. */
export const ESTADOS_ACTIVOS = ["pendiente", "confirmada", "usada"];
 
/**
 * ASUMIDO, CONFIRMAR CON EL LABORATORIO:
 * espacios que necesitan silencio. Un escenario ruidoso (espacio.ruidoso)
 * no puede coincidir en horario con uno de estos.
 */
export const ESPACIOS_SILENCIO = ["esp-maternidad", "esp-uci"];
 
/** Montaje fijo para todas las prácticas (en minutos). */
export const MONTAJE_FIJO_MIN = 15;
/** Alias mantenido por compatibilidad. */
export const MONTAJE_POR_DEFECTO_MIN = MONTAJE_FIJO_MIN;
/** Anticipación recomendada (días): 1 semana o 5 días según el cliente. */
export const DIAS_ANTICIPACION_RECOMENDADA = 5;
/** Máximo de sesiones que se generan en una reserva recurrente. */
export const MAX_SESIONES_RECURRENTE = 40;

/** Tope absoluto de estudiantes por solicitud (aun con aprobación especial). */
export const TOPE_ESTUDIANTES = 60;
const PASO_ALTERNATIVAS_MIN = 30;
 
/* ---------- utilidades de fecha ---------- */
 
export function hoyISO(d = new Date()) {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
 
export function diasEntre(desdeISO, hastaISO) {
  const a = new Date(`${desdeISO}T00:00:00`);
  const b = new Date(`${hastaISO}T00:00:00`);
  return Math.round((b - a) / 86400000);
}
 
export function sumarDias(fechaISO, dias) {
  const d = new Date(`${fechaISO}T00:00:00`);
  d.setDate(d.getDate() + dias);
  return hoyISO(d);
}
 
export const NOMBRES_DIA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
 
/** Días que se pueden elegir en una reserva recurrente (n = Date.getDay()). */
export const DIAS_SEMANA = [
  { n: 1, corto: "L", nombre: "Lunes" },
  { n: 2, corto: "M", nombre: "Martes" },
  { n: 3, corto: "X", nombre: "Miércoles" },
  { n: 4, corto: "J", nombre: "Jueves" },
  { n: 5, corto: "V", nombre: "Viernes" },
  { n: 6, corto: "S", nombre: "Sábado" }
];
 
export function diaDeSemana(fechaISO) {
  return new Date(`${fechaISO}T00:00:00`).getDay();
}
 
/** Días de la semana elegidos; si no hay ninguno, el día de la fecha inicial. */
export function diasEfectivos(datos) {
  const elegidos = (datos.diasSemana || []).map(Number);
  if (elegidos.length) return elegidos;
  return datos.fecha ? [diaDeSemana(datos.fecha)] : [];
}
 
/**
 * Fechas de una reserva recurrente. La fecha inicial siempre es la primera sesión.
 *  - frecuencia "semanal":   cada semana en los días elegidos, hasta fechaHasta
 *  - frecuencia "quincenal": una semana sí y otra no, en los días elegidos
 *  - frecuencia "fechas":    la fecha inicial más las fechas elegidas una a una
 */
export function generarFechasRecurrentes(datos, max = MAX_SESIONES_RECURRENTE) {
  const { fecha, fechaHasta, frecuencia = "semanal", fechasElegidas = [] } = datos;
  if (!fecha) return [];
  if (frecuencia === "fechas") {
    return [...new Set([fecha, ...fechasElegidas.filter(Boolean)])].sort().slice(0, max);
  }
  const fechas = [fecha];
  if (!fechaHasta) return fechas;
  const dias = diasEfectivos(datos);
  const intervalo = frecuencia === "quincenal" ? 2 : 1;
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
 
/** Se mantiene por compatibilidad: fechas semanales desde fechaInicio hasta fechaHasta. */
export function generarFechasSemestre(fechaInicio, fechaHasta, max = MAX_SESIONES_RECURRENTE) {
  return generarFechasRecurrentes({ fecha: fechaInicio, fechaHasta, frecuencia: "semanal" }, max);
}
 
/** Fechas que ocupa una solicitud (una sola, o todas las sesiones recurrentes). */
export function fechasSolicitadas(datos) {
  if (datos.tipo !== "semestre") return datos.fecha ? [datos.fecha] : [];
  return generarFechasRecurrentes(datos);
}
 
/** Texto corto para resumen, tabla y PDF. */
export function describirRecurrencia(datos, fechas = fechasSolicitadas(datos)) {
  if (datos.tipo !== "semestre") return "Ocasional (1 sesión)";
  const n = fechas.length;
  if (datos.frecuencia === "fechas") return `Fechas específicas (${n} sesiones)`;
  const dias = diasEfectivos(datos)
    .slice()
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    .map((d) => NOMBRES_DIA[d])
    .join(", ");
  const frecuencia = datos.frecuencia === "quincenal" ? "Quincenal" : "Semanal";
  return `${frecuencia}: ${dias} (${n} sesiones)`;
}
 
/** Espacios que se bloquean entre sí: el mismo, su aula (padre) y sus módulos (hijos). */
export function espaciosRelacionados(espacioId, espacios = []) {
  const ids = new Set([espacioId]);
  const e = espacios.find((x) => x.id === espacioId);
  if (e?.padre) ids.add(e.padre);
  espacios.forEach((x) => {
    if (x.padre === espacioId) ids.add(x.id);
  });
  return ids;
}
 
/** Fechas que ocupa una reserva ya guardada. */
export function fechasDe(reserva) {
  return reserva.fechasSemestre?.length ? reserva.fechasSemestre : [reserva.fecha];
}
 
/* ---------- búsquedas ---------- */
 
/** La práctica puede venir como id (pr-001) o, en reservas viejas, como nombre. */
export function buscarPractica(practicas, ref) {
  if (!ref) return null;
  return practicas.find((p) => p.id === ref || p.nombre === ref) || null;
}
 
function idsEquiposAdicionales(r) {
  return (r.equiposAdicionales || []).map((e) => (typeof e === "string" ? e : e.id));
}
 
export function equiposDeReserva(reserva, practicas) {
  const p = buscarPractica(practicas, reserva.practica || reserva.practicaId);
  return [...new Set([...(p?.equipos || []), ...idsEquiposAdicionales(reserva)])];
}
 
function montajeDe() {
  return MONTAJE_FIJO_MIN;
}

function espaciosDeReserva(r) {
  const extras = Array.isArray(r.espaciosUnidos) ? r.espaciosUnidos : [];
  return [...new Set([r.espacio, ...extras].filter(Boolean))];
}

function reservaActivaEnFecha(r, fecha, excludeId) {
  return (
    r.id !== excludeId &&
    ESTADOS_ACTIVOS.includes(r.estado) &&
    fechasDe(r).includes(fecha) &&
    !["cancelada", "rechazada"].includes(r.estadoPorFecha?.[fecha])
  );
}

function conflictoEspacioReserva(r, ini, fin, montaje) {
  const rIni = horaAMinutos(r.horaInicio);
  const rFin = horaAMinutos(r.horaFin);
  const rMontaje = MONTAJE_FIJO_MIN;
  if (solapa(ini, fin, rIni, rFin)) return { tipo: "solapa", rIni, rFin, rMontaje };
  if (rFin <= ini && ini - rFin < montaje) return { tipo: "montajeAntes", rIni, rFin, rMontaje };
  if (fin <= rIni && rIni - fin < rMontaje) return { tipo: "montajeDespues", rIni, rFin, rMontaje };
  return null;
}

const solapa = (ini1, fin1, ini2, fin2) => ini1 < fin2 && ini2 < fin1;

/* ---------- validación principal ---------- */

/** Estaciones como entero >= 1 (valor ausente o inválido cuenta como 1). */
export function normalizarEstaciones(valor) {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

/** Estudiantes por estación = ceil(estudiantes / estaciones). */
export function estudiantesPorEstacion(estudiantes, estaciones = 1) {
  const n = Number(estudiantes) || 0;
  return Math.ceil(n / normalizarEstaciones(estaciones));
}

/**
 * Unidades de un equipo que necesita una práctica: el juego de una estación
 * (calculado con los estudiantes por estación) multiplicado por las estaciones.
 * Con 1 estación el resultado es el mismo de siempre.
 */
export function unidadesNecesarias(practica, estudiantes, eq, estaciones = 1) {
  if (!eq?.tipo || !practica?.recursos?.length) return 1;
  const k = normalizarEstaciones(estaciones);
  const base = k === 1 ? estudiantes : estudiantesPorEstacion(estudiantes, k);
  const rec = calcularRecursos(practica, base).find((r) => r.tipo === eq.tipo);
  return rec ? rec.cantidad * k : 1;
}

/**
 * @param {object} datos  { id?, practicaId, espacio, espaciosUnidos?, fecha, horaInicio, horaFin,
 *                          estudiantes, estaciones?, tipo, fechaHasta?, equiposAdicionales?, salidaDeBienes?,
 *                          equiposSalida?, fechaRegreso?, afiliacion?, justificacionExceso? }
 * @param {object} ctx    { reservas, espacios, practicas, equipos, hoy? }
 * @returns {{ esValido, errores, advertencias, porCampo, equipos, montajeMin,
 *             inicioMontaje, requiereRevision, fechas, capacidadTotal,
 *             aforoExcedido, excedeMaximo, faltantesEquipos, modulosParaUnir, alternativas }}
 */
export function validarReservaCompleta(datos, ctx, opciones = {}) {
  const { reservas = [], espacios = [], practicas = [], equipos = [], hoy = hoyISO() } = ctx;
  const errores = [];
  const advertencias = [];
  const porCampo = {};
  const err = (campo, msg) => {
    errores.push(msg);
    if (campo && !porCampo[campo]) porCampo[campo] = msg;
  };

  const practica = practicas.find((p) => p.id === datos.practicaId) || null;
  const espacio = espacios.find((e) => e.id === datos.espacio) || null;
  const rawUnidos = Array.isArray(datos.espaciosUnidos) ? datos.espaciosUnidos.filter(Boolean) : [];
  const unidosIds = [...new Set(rawUnidos)];
  const unidosEspacios = [];
  if (unidosIds.length > 0) {
    let unionValida = Boolean(espacio?.padre);
    for (const uId of unidosIds) {
      const uEsp = espacios.find((e) => e.id === uId);
      if (!uEsp || uId === datos.espacio || !uEsp.padre || uEsp.padre !== espacio?.padre) {
        unionValida = false;
      } else {
        unidosEspacios.push(uEsp);
      }
    }
    if (!unionValida) {
      err("espacio", "Solo se pueden unir módulos del mismo aula.");
    }
  }

  const relPrincipal = espaciosRelacionados(datos.espacio, espacios);
  const relPorUnido = unidosEspacios.map((u) => ({
    espacio: u,
    rel: espaciosRelacionados(u.id, espacios)
  }));
  const relacionados = new Set(relPrincipal);
  relPorUnido.forEach(({ rel }) => rel.forEach((id) => relacionados.add(id)));

  const montaje = MONTAJE_FIJO_MIN;
  const ini = horaAMinutos(datos.horaInicio);
  const fin = horaAMinutos(datos.horaFin);
  const fechas = fechasSolicitadas(datos);
  const prefijo = (f) => (fechas.length > 1 ? `(${f}) ` : "");
  const capacidadTotal =
    (espacio?.capacidad || 0) + unidosEspacios.reduce((sum, e) => sum + (e.capacidad || 0), 0);
  const nEstudiantes = Number(datos.estudiantes);
  const aforoExcedido = Boolean(espacio && nEstudiantes > capacidadTotal);

  /* 1. Práctica y fecha */
  if (!datos.practicaId) err("practicaId", "Selecciona una práctica.");
  if (!datos.fecha) err("fecha", "Indica la fecha de la práctica.");

  /* 2. Reglas compartidas de estado.js (horario y fin > inicio; capacidad se evalúa aparte) */
  const basico = validarBasico(
    {
      espacio: datos.espacio,
      fecha: datos.fecha,
      horaInicio: datos.horaInicio,
      horaFin: datos.horaFin,
      estudiantes: 0
    },
    [],
    espacios
  );
  basico.errores.forEach((m) => {
    const campo = m.includes("atención")
      ? "horaInicio"
      : m.includes("finalización")
        ? "horaFin"
        : null;
    err(campo, m);
  });
  basico.advertencias.forEach((m) => advertencias.push(m));

  /* 3. Estudiantes: entero 1–TOPE; superar el máximo de la práctica pide justificación y aprobación especial */
  const estudiantesValidos = Number.isInteger(nEstudiantes) && nEstudiantes >= 1 && nEstudiantes <= TOPE_ESTUDIANTES;
  if (datos.estudiantes === "" || datos.estudiantes == null || !Number.isFinite(nEstudiantes) || nEstudiantes < 1) {
    err("estudiantes", "Indica cuántos estudiantes asistirán.");
  } else if (!Number.isInteger(nEstudiantes)) {
    err("estudiantes", "El número de estudiantes debe ser un entero.");
  } else if (nEstudiantes > TOPE_ESTUDIANTES) {
    err("estudiantes", `El máximo permitido por solicitud es ${TOPE_ESTUDIANTES} estudiantes.`);
  }
  const excedeMaximo = Boolean(practica && estudiantesValidos && nEstudiantes > practica.maxEstudiantes);
  if (excedeMaximo) {
    advertencias.push(
      `Superas el cupo estándar de la práctica (${practica.maxEstudiantes}). La solicitud quedará sujeta a aprobación especial.`
    );
    if (String(datos.justificacionExceso || "").trim().length < 15) {
      err("justificacionExceso", "Explica por qué necesitas más estudiantes que el cupo estándar de la práctica.");
    }
  }

  /* 3b. Estaciones en paralelo: entero, 1–10 y no más que estudiantes */
  const rawEstaciones = datos.estaciones ?? 1;
  const nEstaciones = Number(rawEstaciones);
  if (rawEstaciones === "" || !Number.isFinite(nEstaciones)) {
    err("estaciones", "Indica cuántas estaciones en paralelo habrá.");
  } else if (!Number.isInteger(nEstaciones)) {
    err("estaciones", "Las estaciones deben ser un número entero.");
  } else if (nEstaciones < 1) {
    err("estaciones", "Debe haber al menos 1 estación.");
  } else if (nEstaciones > 10) {
    err("estaciones", "Se permiten como máximo 10 estaciones en paralelo.");
  } else if (nEstudiantes >= 1 && nEstaciones > nEstudiantes) {
    err("estaciones", "Las estaciones no pueden superar el número de estudiantes.");
  }
  const estacionesUsadas = normalizarEstaciones(nEstaciones);
  if (practica && espacio && nEstudiantes > 0 && nEstudiantes <= practica.maxEstudiantes && aforoExcedido) {
    const nombresEspacios = [espacio, ...unidosEspacios].map((e) => e.nombre).join(" + ");
    advertencias.push(
      `${nEstudiantes} estudiantes superan el aforo (${capacidadTotal}) de ${nombresEspacios}. La práctica permite hasta ${practica.maxEstudiantes}; considera unir otro módulo.`
    );
  }
 
  /* 4. Duración distinta a la de la práctica (solo aviso) */
  if (practica && fin > ini && fin - ini !== practica.duracionMin) {
    advertencias.push(
      `La práctica dura normalmente ${practica.duracionMin} min y tu horario es de ${fin - ini} min.`
    );
  }
 
  /* 5. Anticipación */
  if (datos.fecha) {
    const dias = diasEntre(hoy, datos.fecha);
    if (dias < 0) {
      err("fecha", "La fecha ya pasó. Elige una fecha desde hoy.");
    } else if (dias === 0) {
      advertencias.push(
        "Es para hoy: el mismo día solo se asigna si el espacio y el técnico están disponibles."
      );
    } else if (dias < DIAS_ANTICIPACION_RECOMENDADA) {
      advertencias.push(
        `Se recomienda reservar con 1 semana o 5 días de antelación (faltan ${dias}). El técnico confirma si hay disponibilidad.`
      );
    }
  }
 
  /* 6. Reservas recurrentes (semanal, quincenal o fechas específicas) */
  if (datos.tipo === "semestre") {
    const frecuencia = datos.frecuencia || "semanal";
    if (frecuencia === "fechas") {
      const elegidas = datos.fechasElegidas || [];
      if (!elegidas.length) {
        err("fechasElegidas", "Agrega al menos una fecha además de la inicial.");
      } else if (elegidas.some((f) => f < hoy)) {
        err("fechasElegidas", "Hay fechas elegidas que ya pasaron.");
      }
    } else if (!datos.fechaHasta) {
      err("fechaHasta", "Indica hasta qué fecha se repite la reserva.");
    } else if (datos.fechaHasta < datos.fecha) {
      err("fechaHasta", "La fecha final debe ser posterior a la fecha inicial.");
    } else if (diasEfectivos(datos).length === 0) {
      err("fechaHasta", "Elige al menos un día de la semana.");
    }
    if (fechas.length >= MAX_SESIONES_RECURRENTE) {
      advertencias.push(`Se revisaron las primeras ${MAX_SESIONES_RECURRENTE} sesiones.`);
    }
  }
 
  /* 7. Equipos necesarios */
  const idsAdicionales = idsEquiposAdicionales(datos);
  const idsNecesarios = [...new Set([...(practica?.equipos || []), ...idsAdicionales])];
  const estadoEquipo = new Map(); // id -> { estado, detalle }
  idsNecesarios.forEach((id) => {
    const eq = equipos.find((e) => e.id === id);
    if (!eq) return;
    if (eq.estado === "fuera_de_servicio") {
      estadoEquipo.set(id, { estado: "fuera_de_servicio", detalle: "Fuera de servicio" });
      err("practicaId", `${eq.nombre} (${eq.serial}) está fuera de servicio y no se puede reservar.`);
    } else {
      estadoEquipo.set(id, { estado: "disponible", detalle: "Libre en esa franja" });
    }
  });
 
  /* 8. Cruces por fecha (espacio, montaje, ruido y equipos ocupados) */
  const usoMaximo = new Map(); // id -> { usadas, huellas }
  if (fin > ini && datos.espacio) {
    fechas.forEach((f) => {
      const usoDia = new Map();
      const otras = reservas.filter((r) => reservaActivaEnFecha(r, f, datos.id));

      otras.forEach((r) => {
        const rIni = horaAMinutos(r.horaInicio);
        const rFin = horaAMinutos(r.horaFin);
        const rEspaciosIds = espaciosDeReserva(r);
        const rEspacio = espacios.find((e) => e.id === r.espacio);
        const huella = `${r.horaInicio} a ${r.horaFin} (${r.id})`;

        /* mismo espacio (principal o módulos unidos) */
        const rEnPrincipal = rEspaciosIds.find((id) => relPrincipal.has(id));
        const choqueUnido = !rEnPrincipal
          ? relPorUnido.find(({ rel }) => rEspaciosIds.some((id) => rel.has(id)))
          : null;

        if (rEnPrincipal || choqueUnido) {
          const conflicto = conflictoEspacioReserva(r, ini, fin, montaje);
          if (conflicto) {
            const idChoque = rEnPrincipal || rEspaciosIds.find((id) => choqueUnido.rel.has(id));
            const espChoque = espacios.find((e) => e.id === idChoque);
            const u = choqueUnido?.espacio;
            const quien = u
              ? idChoque === u.id
                ? `${u.nombre} (módulo unido)`
                : `${espChoque?.nombre || idChoque} (comparte espacio con ${u.nombre})`
              : idChoque === datos.espacio
                ? espacio?.nombre || "El espacio"
                : `${espChoque?.nombre || idChoque} (comparte espacio con ${espacio?.nombre || "este"})`;
            const enModulo = u ? ` en ${u.nombre}` : "";
            if (conflicto.tipo === "solapa") {
              err("horaInicio", `${prefijo(f)}${quien} ya está reservado de ${huella}.`);
            } else if (conflicto.tipo === "montajeAntes") {
              err(
                "horaInicio",
                `${prefijo(f)}Falta tiempo de montaje${enModulo}: la reserva anterior termina a las ${r.horaFin} y esta práctica necesita ${montaje} min. Puede empezar desde las ${minutosAHora(conflicto.rFin + montaje)}.`
              );
            } else {
              err(
                "horaFin",
                `${prefijo(f)}Falta tiempo de montaje${enModulo}: la reserva siguiente empieza a las ${r.horaInicio} y necesita ${conflicto.rMontaje} min. Debe terminar antes de las ${minutosAHora(conflicto.rIni - conflicto.rMontaje)}.`
              );
            }
          }
        }
 
        /* cruce de ruido */
        if (!relacionados.has(r.espacio) && solapa(ini, fin, rIni, rFin)) {
          if (espacio?.ruidoso && ESPACIOS_SILENCIO.includes(r.espacio)) {
            err(
              "espacio",
              `${prefijo(f)}Cruce de ruido: ${espacio.nombre} es ruidoso y ${rEspacio?.nombre || r.espacio} necesita silencio de ${huella}.`
            );
          } else if (ESPACIOS_SILENCIO.includes(datos.espacio) && rEspacio?.ruidoso) {
            err(
              "espacio",
              `${prefijo(f)}Cruce de ruido: ${rEspacio.nombre} es ruidoso y está reservado de ${huella}; ${espacio?.nombre || "este espacio"} necesita silencio.`
            );
          }
        }
 
        /* unidades de equipo ocupadas por reservas que se cruzan */
        if (solapa(ini, fin, rIni, rFin)) {
          const usados = equiposDeReserva(r, practicas);
          const rPractica = buscarPractica(practicas, r.practica);
          idsNecesarios.forEach((id) => {
            if (!usados.includes(id)) return;
            const eq = equipos.find((e) => e.id === id);
            const prev = usoDia.get(id) || { usadas: 0, huellas: [] };
            usoDia.set(id, {
              usadas: prev.usadas + unidadesNecesarias(rPractica, r.estudiantes, eq, r.estaciones || 1),
              huellas: [...prev.huellas, huella]
            });
          });
        }
      });
      usoDia.forEach((uso, id) => {
        if (uso.usadas > (usoMaximo.get(id)?.usadas || 0)) usoMaximo.set(id, { ...uso, fecha: f });
      });
    });
  }
 
  /* 8b. ¿Alcanzan las unidades para el número de estudiantes? */
  const cantidades = new Map();
  // Si la solicitud excede el cupo estándar, el faltante no bloquea: el técnico decide
  const faltantesEquipos = [];
  idsNecesarios.forEach((id) => {
    const eq = equipos.find((e) => e.id === id);
    if (!eq) return;
    const totales = eq.estado === "fuera_de_servicio" ? 0 : eq.cantidadTotal || 1;
    const uso = usoMaximo.get(id);
    const libres = Math.max(0, totales - (uso?.usadas || 0));
    const necesarias = idsAdicionales.includes(id) && !(practica?.equipos || []).includes(id)
      ? 1
      : unidadesNecesarias(practica, datos.estudiantes, eq, estacionesUsadas);
    cantidades.set(id, { necesarias, libres, totales: eq.cantidadTotal || 1, suficiente: necesarias <= libres });
    if (eq.estado === "fuera_de_servicio") return;
    if (necesarias > libres) {
      estadoEquipo.set(id, {
        estado: "ocupado",
        detalle: uso ? `Ocupadas ${uso.usadas} de ${totales} en esa franja` : `El laboratorio tiene ${totales}`
      });
      if (excedeMaximo) {
        faltantesEquipos.push({ equipoId: id, nombre: eq.nombre, necesarias, libres });
        advertencias.push(
          `Con ${nEstudiantes} estudiantes podrían faltar algunos equipos. El equipo del laboratorio validará tu solicitud, buscará una solución y te informará.`
        );
        return;
      }
      err(
        "estudiantes",
        `Se necesitan ${necesarias} unidades de ${eq.nombre} para ${estacionesUsadas} ${estacionesUsadas === 1 ? "estación" : "estaciones"}; solo hay ${libres} libre${libres === 1 ? "" : "s"}${uso ? ` en esa franja (${uso.usadas} en uso por otra reserva)` : ""}.`
      );
    } else if (uso) {
      estadoEquipo.set(id, { estado: "disponible", detalle: `Alcanza: ${libres} libres en esa franja` });
    }
  });
 
  /* 9. Equipos adicionales y salida de bienes */
  if (idsAdicionales.length > 0) {
    advertencias.push(
      "Pediste equipo adicional: el técnico revisará si es viable y la reserva quedará pendiente."
    );
  }
  if (datos.salidaDeBienes) {
    if (!(datos.equiposSalida || []).length) {
      err("equiposSalida", "Marca qué equipos salen de la facultad.");
    }
    if (!datos.fechaRegreso) {
      err("fechaRegreso", "Indica la fecha tentativa de regreso.");
    } else if (datos.fecha && datos.fechaRegreso < datos.fecha) {
      err("fechaRegreso", "La fecha de regreso no puede ser anterior a la práctica.");
    }
    advertencias.push("La salida de bienes requiere visto bueno antes de aprobar la reserva.");
  }
  if (datos.afiliacion && datos.afiliacion !== "Facultad de Medicina") {
    advertencias.push(
      "Tiene prioridad la Facultad de Medicina: tu solicitud queda pendiente de aprobación de coordinación."
    );
  }
 
  /* 10. Resultado */
  const listaEquipos = idsNecesarios
    .map((id) => {
      const eq = equipos.find((e) => e.id === id);
      if (!eq) return null;
      const st = estadoEquipo.get(id) || { estado: "disponible", detalle: "" };
      return {
        id,
        nombre: eq.nombre,
        numeroInventario: eq.numeroInventario,
        serial: eq.serial,
        adicional: idsAdicionales.includes(id) && !(practica?.equipos || []).includes(id),
        estado: st.estado,
        detalle: st.detalle,
        ...(cantidades.get(id) || {})
      };
    })
    .filter(Boolean);
 
  const modulosParaUnir =
    espacio?.padre && fin > ini && fechas.length > 0
      ? espacios
          .filter(
            (cand) =>
              cand.id !== espacio.id &&
              cand.padre === espacio.padre &&
              cand.estado !== "mantenimiento" &&
              !unidosIds.includes(cand.id)
          )
          .filter((cand) => {
            const candRel = espaciosRelacionados(cand.id, espacios);
            return !fechas.some((f) =>
              reservas.some((r) => {
                if (!reservaActivaEnFecha(r, f, datos.id)) return false;
                if (!espaciosDeReserva(r).some((id) => candRel.has(id))) return false;
                return Boolean(conflictoEspacioReserva(r, ini, fin, montaje));
              })
            );
          })
          .map((e) => ({ id: e.id, nombre: e.nombre, capacidad: e.capacidad }))
      : [];

  const resultado = {
    esValido: errores.length === 0,
    errores,
    advertencias: [...new Set(advertencias)],
    porCampo,
    equipos: listaEquipos,
    montajeMin: montaje,
    inicioMontaje: ini >= montaje ? minutosAHora(ini - montaje) : datos.horaInicio,
    requiereRevision: idsAdicionales.length > 0 || Boolean(datos.salidaDeBienes) || excedeMaximo,
    excedeMaximo,
    faltantesEquipos,
    fechas,
    capacidadTotal,
    aforoExcedido,
    modulosParaUnir,
    alternativas: { horarios: [], espacios: [] }
  };

  if (!resultado.esValido && !opciones.sinAlternativas && fin > ini && datos.fecha) {
    resultado.alternativas = sugerirAlternativas(datos, ctx);
  }
  return resultado;
}

/* ---------- alternativas ---------- */

/** Horarios libres en el mismo espacio y otros espacios libres a la misma hora. */
export function sugerirAlternativas(datos, ctx, max = 3) {
  const ini = horaAMinutos(datos.horaInicio);
  const fin = horaAMinutos(datos.horaFin);
  const dur = fin - ini;
  const apertura = horaAMinutos(HORA_APERTURA);
  const cierre = horaAMinutos(HORA_CIERRE);
  const libre = (cand) =>
    validarReservaCompleta(cand, ctx, { sinAlternativas: true }).errores.length === 0;

  const horarios = [];
  for (let s = apertura; s + dur <= cierre; s += PASO_ALTERNATIVAS_MIN) {
    if (s === ini) continue;
    const cand = { ...datos, horaInicio: minutosAHora(s), horaFin: minutosAHora(s + dur) };
    if (libre(cand)) horarios.push({ horaInicio: cand.horaInicio, horaFin: cand.horaFin, cerca: Math.abs(s - ini) });
  }
  horarios.sort((a, b) => a.cerca - b.cerca);

  const espacios = (ctx.espacios || [])
    .filter((e) => e.id !== datos.espacio && e.estado !== "mantenimiento")
    .filter((e) => libre({ ...datos, espacio: e.id, espaciosUnidos: [] }))
    .map((e) => ({ id: e.id, nombre: e.nombre, capacidad: e.capacidad }));
 
  return {
    horarios: horarios.slice(0, max).map(({ horaInicio, horaFin }) => ({ horaInicio, horaFin })),
    espacios: espacios.slice(0, max)
  };
}
 
/* ---------- mensaje simulado de confirmación de asistencia ---------- */
 
export function mensajeConfirmacionAsistencia(reserva, practicas = [], hoy = hoyISO()) {
  const p = buscarPractica(practicas, reserva.practica);
  const nombre = p?.nombre || reserva.practica;
  const dias = diasEntre(hoy, reserva.fecha);
  const cuando =
    dias <= 2 ? "se envía de inmediato" : `se enviará el ${sumarDias(reserva.fecha, -2)}`;
  return `Recordatorio: ${cuando} el mensaje «Confirma tu asistencia a ${nombre} el ${reserva.fecha} a las ${reserva.horaInicio}». Si no confirma, el técnico recibe una alerta.`;
}