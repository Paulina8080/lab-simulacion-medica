import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { espaciosIniciales } from "../data/espacios";
import { equiposIniciales } from "../data/equipos";
import { paquetesIniciales } from "../data/paquetes";
import { practicasIniciales } from "../data/practicas";
import { reservasIniciales } from "../data/reservas";
import { usuariosIniciales } from "../data/usuarios";
import { salidasIniciales } from "../data/salidas";
import { ahoraISO, desplazarDias } from "../utils/fechas";
import { aplicarActualizacionReserva, aplicarEstadoSesion, aplicarMontajeSesion } from "../utils/sesiones";

const AppContext = createContext();

const STORAGE_KEYS = {
  SESION: "sim_lab_sesion",
  USUARIOS: "sim_lab_usuarios_v3",
  SALIDAS: "sim_lab_salidas_v4",
  RESERVAS: "sim_lab_reservas_v4",
  EQUIPOS: "sim_lab_equipos_v4",
  ESPACIOS: "sim_lab_espacios_v4",
  PAQUETES: "sim_lab_paquetes_v1"
};

const COORDINACION_DEMO = "Adriana Gil";

function leer(clave, porDefecto) {
  try {
    const guardado = localStorage.getItem(clave);
    return guardado ? JSON.parse(guardado) : porDefecto;
  } catch (e) {
    return porDefecto;
  }
}

function guardar(clave, valor) {
  try {
    localStorage.setItem(clave, typeof valor === "string" ? valor : JSON.stringify(valor));
  } catch (e) {
    /* almacenamiento no disponible */
  }
}

// Las reservas precargadas no traen trazabilidad; se completa con fechas coherentes
function conTrazabilidad(r) {
  const aprobada = ["confirmada", "usada", "no_asistio"].includes(r.estado);
  const fechaSolicitud = r.fechaSolicitud || desplazarDias(r.fecha, -8, "09:15");
  const fechaAprobacion = r.fechaAprobacion || (aprobada ? desplazarDias(r.fecha, -6, "14:30") : null);
  const historial = r.historial || [
    { accion: "Solicitud creada", por: r.docente, fecha: fechaSolicitud },
    ...(aprobada ? [{ accion: "Aprobada", por: COORDINACION_DEMO, fecha: fechaAprobacion }] : [])
  ];

  return {
    ...r,
    creadaPor: r.creadaPor || r.docente,
    fechaSolicitud,
    fechaAprobacion,
    aprobadaPor: r.aprobadaPor || (aprobada ? COORDINACION_DEMO : null),
    historial,
    estadoMontaje: r.estadoMontaje || (r.estado === "confirmada" ? "pendiente_montaje" : (r.estado === "usada" ? "desmontado" : "pendiente_montaje")),
    asistencia: r.asistencia !== undefined ? r.asistencia : (r.estado === "usada" ? "asistio" : (r.estado === "no_asistio" ? "no_asistio" : null)),
    equipos: r.equipos || [],
    salidaBienes: r.salidaBienes || null
  };
}

const TEXTO_ESTADO = {
  confirmada: "Aprobada",
  rechazada: "Rechazada",
  cancelada: "Cancelada",
  usada: "Marcada como usada",
  no_asistio: "Marcada como no asistió",
  pendiente: "Devuelta a pendiente"
};

export function AppProvider({ children }) {
  const [usuarios, setUsuarios] = useState(() => leer(STORAGE_KEYS.USUARIOS, usuariosIniciales));
  const [sesionId, setSesionId] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.SESION);
    } catch (e) {
      return null;
    }
  });

  const usuarioActual = usuarios.find((u) => u.id === sesionId && u.estado === "activo") || null;
  const rolActual = usuarioActual?.rol || "Docente";

  const [reservas, setReservas] = useState(() =>
    leer(STORAGE_KEYS.RESERVAS, reservasIniciales).map(conTrazabilidad)
  );
  const [equipos, setEquipos] = useState(() => leer(STORAGE_KEYS.EQUIPOS, equiposIniciales));
  const [espacios, setEspacios] = useState(() => leer(STORAGE_KEYS.ESPACIOS, espaciosIniciales));
  const [salidas, setSalidas] = useState(() => leer(STORAGE_KEYS.SALIDAS, salidasIniciales));
  const [paquetes, setPaquetes] = useState(() => leer(STORAGE_KEYS.PAQUETES, paquetesIniciales));

  const [practicas] = useState(practicasIniciales);

  const [notificacion, setNotificacion] = useState(null);
  const timerNotifRef = useRef(null);

  useEffect(() => {
    try {
      if (sesionId) localStorage.setItem(STORAGE_KEYS.SESION, sesionId);
      else localStorage.removeItem(STORAGE_KEYS.SESION);
    } catch (e) {
      /* almacenamiento no disponible */
    }
  }, [sesionId]);

  useEffect(() => guardar(STORAGE_KEYS.USUARIOS, usuarios), [usuarios]);
  useEffect(() => guardar(STORAGE_KEYS.RESERVAS, reservas), [reservas]);
  useEffect(() => guardar(STORAGE_KEYS.EQUIPOS, equipos), [equipos]);
  useEffect(() => guardar(STORAGE_KEYS.ESPACIOS, espacios), [espacios]);
  useEffect(() => guardar(STORAGE_KEYS.SALIDAS, salidas), [salidas]);
  useEffect(() => guardar(STORAGE_KEYS.PAQUETES, paquetes), [paquetes]);

  // Mantiene sincronizadas otras pestañas abiertas
  useEffect(() => {
    const setters = {
      [STORAGE_KEYS.RESERVAS]: (v) => setReservas(v.map(conTrazabilidad)),
      [STORAGE_KEYS.EQUIPOS]: setEquipos,
      [STORAGE_KEYS.SALIDAS]: setSalidas,
      [STORAGE_KEYS.USUARIOS]: setUsuarios,
      [STORAGE_KEYS.PAQUETES]: setPaquetes
    };
    const alCambiar = (e) => {
      if (!setters[e.key] || !e.newValue) return;
      try {
        setters[e.key](JSON.parse(e.newValue));
      } catch (err) {
        /* valor inválido */
      }
    };
    window.addEventListener("storage", alCambiar);
    return () => window.removeEventListener("storage", alCambiar);
  }, []);

  const mostrarNotificacion = (mensaje, tipo = "exito") => {
    if (timerNotifRef.current) clearTimeout(timerNotifRef.current);
    setNotificacion({ mensaje, tipo, id: Date.now() });
    timerNotifRef.current = setTimeout(() => setNotificacion(null), 4500);
  };

  /* ---------- sesión ---------- */

  const iniciarSesion = (usuario, contrasena) => {
    const u = usuarios.find((x) => x.usuario.toLowerCase() === usuario.trim().toLowerCase());
    if (!u || u.contrasena !== contrasena) return { ok: false, error: "Usuario o contraseña incorrectos." };
    if (u.estado !== "activo") return { ok: false, error: "Esta cuenta está desactivada. Contacta a Coordinación." };
    setSesionId(u.id);
    return { ok: true, usuario: u };
  };

  const entrarComo = (id) => {
    const u = usuarios.find((x) => x.id === id);
    if (u) setSesionId(u.id);
    return u;
  };

  const cerrarSesion = () => setSesionId(null);

  /* ---------- usuarios (administración) ---------- */

  const crearUsuario = (datos) => {
    const nuevo = {
      ...datos,
      id: `usr-${Date.now().toString().slice(-5)}`,
      estado: "activo",
      creado: ahoraISO().slice(0, 10)
    };
    setUsuarios((prev) => [...prev, nuevo]);
    return nuevo;
  };

  const actualizarUsuario = (id, cambios) =>
    setUsuarios((prev) => prev.map((u) => (u.id === id ? { ...u, ...cambios } : u)));

  const eliminarUsuario = (id) => setUsuarios((prev) => prev.filter((u) => u.id !== id));

  /* ---------- equipos ---------- */

  const agregarEquipo = (datos) => {
    const nuevo = {
      ...datos,
      id: datos.id || `eq-${Date.now().toString().slice(-5)}`,
      usos: datos.usos || 0,
      horasUso: datos.horasUso || 0,
      control: datos.control || (Number(datos.cantidadTotal) > 1 ? "cantidad" : "unidad"),
      cantidadTotal: Number(datos.cantidadTotal) || 1,
      cantidadFueraDeServicio: datos.cantidadFueraDeServicio || 0,
      numeroInventario: datos.numeroInventario || null,
      fotoUrl: datos.fotoUrl || null
    };
    setEquipos((prev) => [nuevo, ...prev]);
    return nuevo;
  };

  const actualizarEquipo = (id, cambios) => {
    setEquipos((prev) =>
      prev.map((eq) => (eq.id === id ? { ...eq, ...cambios } : eq))
    );
  };

  const agregarEquiposMasivos = (nuevos) => {
    setEquipos((prev) => [...nuevos, ...prev]);
    mostrarNotificacion(`${nuevos.length} equipos agregados al inventario correctamente.`, "exito");
  };

  /* ---------- reservas ---------- */

  const agregarReserva = (nuevaReserva) => {
    const id = `res-${Date.now().toString().slice(-4)}`;
    const ahora = ahoraISO();
    const por = usuarioActual?.nombre || nuevaReserva.docente;
    // Coordinación crea reservas por casos extraordinarios: quedan aprobadas de una vez
    const creadaPorCoordinacion = usuarioActual?.rol === "Coordinación";
    const reservaCompleta = {
      id,
      estadoMontaje: "pendiente_montaje",
      asistencia: null,
      ...nuevaReserva,
      estado: creadaPorCoordinacion ? "confirmada" : "pendiente",
      creadaPor: por,
      creadaPorId: usuarioActual?.id || null,
      creadaPorRol: usuarioActual?.rol || null,
      fechaSolicitud: ahora,
      fechaAprobacion: creadaPorCoordinacion ? ahora : null,
      aprobadaPor: creadaPorCoordinacion ? por : null,
      historial: [
        ...(nuevaReserva.historial || []),
        { accion: nuevaReserva.historial ? "Solicitud modificada" : "Solicitud creada", por, fecha: ahora },
        ...(creadaPorCoordinacion ? [{ accion: "Aprobada al crearla (Coordinación)", por, fecha: ahora }] : [])
      ]
    };

    setReservas((prev) => [reservaCompleta, ...prev]);

    // Aviso al docente (reserva aprobada); al Técnico le llega la alerta "reserva_coordinacion"
    if (creadaPorCoordinacion) {
      try {
        window.dispatchEvent(
          new CustomEvent("reserva-estado-cambiado", {
            detail: { id, nuevoEstado: "confirmada", reserva: reservaCompleta }
          })
        );
      } catch (e) {}
    }

    if (nuevaReserva.practica) {
      const practicaObj = practicas.find((p) => p.id === nuevaReserva.practica);
      if (practicaObj && practicaObj.equipos?.length) {
        setEquipos((prevEquipos) =>
          prevEquipos.map((eq) =>
            practicaObj.equipos.includes(eq.id) && eq.estado === "disponible"
              ? { ...eq, estado: "reservado" }
              : eq
          )
        );
      }
    }

    mostrarNotificacion(
      creadaPorCoordinacion
        ? `Reserva creada y aprobada (#${id}). Se avisó al técnico para el montaje.`
        : `Reserva creada con éxito (#${id}). Pendiente de confirmación.`,
      "exito"
    );
    return reservaCompleta;
  };

  const actualizarEstadoReserva = (id, nuevoEstado, motivo = "", observacionTecnico = "", informarFaltantes = true) => {
    const resActual = reservas.find((r) => r.id === id);

    // Regla Tarea 10: Si tiene salida de bienes, no puede aprobarse si la salida no está aprobada
    if (nuevoEstado === "confirmada" && resActual) {
      if (resActual.salidaDeBienes || resActual.salidaBienes) {
        const salObj =
          salidas.find((s) => s.id === resActual.salidaBienes?.id || s.reservaId === id) ||
          resActual.salidaBienes;
        if (salObj && salObj.estado !== "aprobada") {
          mostrarNotificacion(
            `No se puede aprobar la reserva #${id}: la salida de bienes (${salObj.id || "externa"}) requiere aprobación previa de Inventarios y Vigilancia.`,
            "error"
          );
          return { ok: false, error: "Salida de bienes no aprobada" };
        }
      }
    }

    const ahora = ahoraISO();
    const por = usuarioActual?.nombre || "Sistema";
    // Observación del técnico para el docente: al aprobar es opcional; al rechazar, el motivo hace de observación
    const esDecision = nuevoEstado === "confirmada" || nuevoEstado === "rechazada";
    const observacion = esDecision
      ? String(observacionTecnico || (nuevoEstado === "rechazada" ? motivo : "") || "").trim()
      : "";
    setReservas((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const entrada = {
          accion: TEXTO_ESTADO[nuevoEstado] || nuevoEstado,
          por,
          fecha: ahora,
          motivo: motivo || undefined,
          observacionTecnico: observacion || undefined,
          ...(nuevoEstado === "confirmada" ? { informarFaltantes: informarFaltantes !== false } : {})
        };
        return {
          ...r,
          estado: nuevoEstado,
          ...(esDecision ? { observacionTecnico: observacion } : {}),
          ...(nuevoEstado === "confirmada" ? { informarFaltantes: informarFaltantes !== false } : {}),
          ...(nuevoEstado === "rechazada" ? { motivoRechazo: motivo, motivo } : {}),
          ...(nuevoEstado === "cancelada" ? { motivoCancelacion: motivo, motivo } : {}),
          ...(nuevoEstado === "confirmada" ? { fechaAprobacion: ahora, aprobadaPor: por, estadoMontaje: r.estadoMontaje || "pendiente_montaje" } : {}),
          historial: [...(r.historial || []), entrada]
        };
      })
    );
    try {
      window.dispatchEvent(
        new CustomEvent('reserva-estado-cambiado', { detail: { id, nuevoEstado, motivo, observacionTecnico: observacion, informarFaltantes: informarFaltantes !== false } })
      );
    } catch (e) {}
    mostrarNotificacion(`Reserva #${id} actualizada a estado: ${nuevoEstado}`, "info");
    return { ok: true };
  };

  const actualizarReserva = (id, cambios, motivo = "") => {
    const resActual = reservas.find((r) => r.id === id);
    if (!resActual) return null;

    const ahora = ahoraISO();
    const por = usuarioActual?.nombre || resActual.docente || "Sistema";
    // Si edita Coordinación, una reserva aprobada sigue aprobada
    const opciones = { mantenerAprobada: usuarioActual?.rol === "Coordinación" };
    const actualizada = aplicarActualizacionReserva(resActual, cambios, por, ahora, motivo, opciones);

    setReservas((prev) =>
      prev.map((r) => (r.id === id ? aplicarActualizacionReserva(r, cambios, por, ahora, motivo, opciones) : r))
    );

    if (resActual.estado === "confirmada" && actualizada.estado === "pendiente") {
      try {
        window.dispatchEvent(
          new CustomEvent("reserva-estado-cambiado", {
            detail: { id, nuevoEstado: "pendiente", motivo }
          })
        );
      } catch (e) {}
    }

    mostrarNotificacion(`Reserva #${id} actualizada.`, "exito");
    return actualizada;
  };

  const actualizarEstadoSesion = (id, fecha, nuevoEstado, motivo = "") => {
    const resActual = reservas.find((r) => r.id === id);
    if (!resActual) return { ok: false, error: "Reserva no encontrada" };

    const fechas = resActual.fechasSemestre?.length ? resActual.fechasSemestre : [];
    if (fechas.length <= 1) {
      return actualizarEstadoReserva(id, nuevoEstado, motivo);
    }

    const ahora = ahoraISO();
    const por = usuarioActual?.nombre || "Sistema";
    const actualizada = aplicarEstadoSesion(resActual, fecha, nuevoEstado, por, ahora, motivo);

    setReservas((prev) =>
      prev.map((r) => (r.id === id ? aplicarEstadoSesion(r, fecha, nuevoEstado, por, ahora, motivo) : r))
    );

    if (actualizada.estado === "cancelada" && resActual.estado !== "cancelada") {
      try {
        window.dispatchEvent(
          new CustomEvent("reserva-estado-cambiado", {
            detail: { id, nuevoEstado: "cancelada", motivo }
          })
        );
      } catch (e) {}
    }

    mostrarNotificacion(`Sesión ${fecha} de reserva #${id} actualizada.`, "info");
    return { ok: true };
  };

  /* ---------- trazabilidad: estado de montaje y asistencia (Ítem 5) ---------- */

  // En reservas recurrentes el montaje se guarda por sesión (fecha); en las de una fecha, para la reserva
  const actualizarMontajeReserva = (id, nuevoEstadoMontaje, fecha = null) => {
    const actual = reservas.find((r) => r.id === id);
    const fechaSesion = (actual?.fechasSemestre?.length || 0) > 1 ? fecha : null;
    setReservas((prev) =>
      prev.map((r) => (r.id === id ? aplicarMontajeSesion(r, nuevoEstadoMontaje, fechaSesion) : r))
    );
    try {
      window.dispatchEvent(
        new CustomEvent("montaje-estado-cambiado", {
          detail: { id, nuevoEstadoMontaje, fecha: fechaSesion }
        })
      );
    } catch (e) {}
    mostrarNotificacion(`Estado de montaje actualizado: ${nuevoEstadoMontaje.replace('_', ' ')}`, "info");
  };

  const registrarAsistenciaReserva = (id, asistencia, fecha) => {
    const resActual = reservas.find((r) => r.id === id);
    const fechas = resActual?.fechasSemestre?.length ? resActual.fechasSemestre : [];
    const esRecurrente = fechas.length > 1;

    if (esRecurrente && fecha) {
      const nuevoEstado =
        asistencia === "no_asistio"
          ? "no_asistio"
          : asistencia === "asistio"
            ? "usada"
            : null;
      if (nuevoEstado) {
        actualizarEstadoSesion(id, fecha, nuevoEstado);
      }
      setReservas((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                asistenciaPorFecha: {
                  ...(r.asistenciaPorFecha || {}),
                  [fecha]: asistencia
                }
              }
            : r
        )
      );
      try {
        window.dispatchEvent(
          new CustomEvent("asistencia-registrada", {
            detail: { id, asistencia, fecha }
          })
        );
      } catch (e) {}

      if (asistencia === "no_asistio") {
        mostrarNotificacion(
          `Sesión ${fecha} de reserva #${id}: Se registró NO ASISTENCIA. El espacio queda liberado en esa fecha.`,
          "aviso"
        );
      } else {
        mostrarNotificacion(`Sesión ${fecha} de reserva #${id}: Asistencia confirmada.`, "exito");
      }
      return;
    }

    const ahora = ahoraISO();
    const por = usuarioActual?.nombre || "Técnico";
    setReservas((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const nuevoEstado = asistencia === "no_asistio" ? "no_asistio" : (asistencia === "asistio" ? "usada" : r.estado);
        const entrada = {
          accion: asistencia === "no_asistio" ? "Marcada como no asistió (espacio liberado)" : "Asistencia registrada",
          por,
          fecha: ahora
        };
        return {
          ...r,
          asistencia,
          estado: nuevoEstado,
          historial: [...(r.historial || []), entrada]
        };
      })
    );
    try {
      window.dispatchEvent(
        new CustomEvent("asistencia-registrada", {
          detail: { id, asistencia }
        })
      );
    } catch (e) {}

    if (asistencia === "no_asistio") {
      mostrarNotificacion(`Reserva #${id}: Se registró NO ASISTENCIA. El espacio queda liberado en el calendario.`, "aviso");
    } else {
      mostrarNotificacion(`Reserva #${id}: Asistencia confirmada.`, "exito");
    }
  };

  /* ---------- préstamos / salida de bienes ---------- */

  const agregarSalida = (datos) => {
    const nueva = {
      ...datos,
      id: datos.id || `sal-${Date.now().toString().slice(-4)}`,
      estado: datos.estado || "pendiente",
      solicitanteId: usuarioActual?.id || null,
      fechaSolicitud: ahoraISO()
    };
    setSalidas((prev) => [nueva, ...prev]);
    return nueva;
  };

  const actualizarSalida = (id, cambios, mensaje, tipo = "exito") => {
    setSalidas((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...cambios } : s))
    );

    // Sincronizar en reservas si está ligada
    setReservas((prev) =>
      prev.map((r) => {
        if (r.salidaBienes?.id === id) {
          return {
            ...r,
            salidaBienes: { ...r.salidaBienes, ...cambios }
          };
        }
        return r;
      })
    );

    try {
      window.dispatchEvent(
        new CustomEvent("salida-estado-cambiado", {
          detail: { id, cambios }
        })
      );
    } catch (e) {}

    if (mensaje) mostrarNotificacion(mensaje, tipo);
  };

  const actualizarPaquete = (id, cambios) => {
    setPaquetes((prev) => prev.map((p) => (p.id === id ? { ...p, ...cambios } : p)));
  };

  const reiniciarDatos = () => {
    try {
      Object.values(STORAGE_KEYS)
        .filter((k) => k !== STORAGE_KEYS.SESION)
        .forEach((k) => localStorage.removeItem(k));
    } catch (e) {
      /* almacenamiento no disponible */
    }
    setUsuarios(usuariosIniciales);
    setReservas(reservasIniciales.map(conTrazabilidad));
    setEquipos(equiposIniciales);
    setEspacios(espaciosIniciales);
    setSalidas(salidasIniciales);
    setPaquetes(paquetesIniciales);
    mostrarNotificacion("Datos de demostración restablecidos.", "aviso");
  };

  return (
    <AppContext.Provider
      value={{
        usuarios,
        usuarioActual,
        rolActual,
        iniciarSesion,
        entrarComo,
        cerrarSesion,
        crearUsuario,
        actualizarUsuario,
        eliminarUsuario,
        reservas,
        espacios,
        equipos,
        paquetes,
        actualizarPaquete,
        practicas,
        agregarEquipo,
        actualizarEquipo,
        agregarEquiposMasivos,
        salidas,
        setSalidas,
        agregarSalida,
        actualizarSalida,
        agregarReserva,
        actualizarReserva,
        actualizarEstadoReserva,
        actualizarEstadoSesion,
        actualizarMontajeReserva,
        registrarAsistenciaReserva,
        reiniciarDatos,
        notificacion,
        mostrarNotificacion
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp debe usarse dentro de un AppProvider");
  }
  return context;
}
