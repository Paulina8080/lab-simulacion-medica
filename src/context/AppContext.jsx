import React, { createContext, useContext, useState, useEffect } from "react";
import { espaciosIniciales } from "../data/espacios";
import { equiposIniciales } from "../data/equipos";
import { paquetesIniciales } from "../data/paquetes";
import { practicasIniciales } from "../data/practicas";
import { reservasIniciales } from "../data/reservas";
import { usuariosIniciales } from "../data/usuarios";
import { salidasIniciales } from "../data/salidas";
import { ahoraISO, desplazarDias } from "../utils/fechas";

const AppContext = createContext();

const STORAGE_KEYS = {
  SESION: "sim_lab_sesion",
  USUARIOS: "sim_lab_usuarios_v2",
  SALIDAS: "sim_lab_salidas",
  RESERVAS: "sim_lab_reservas_v2",
  EQUIPOS: "sim_lab_equipos",
  ESPACIOS: "sim_lab_espacios"
};

const COORDINACION_DEMO = "Adrian Gil";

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
  if (r.fechaSolicitud) return r;
  const fechaSolicitud = desplazarDias(r.fecha, -8, "09:15");
  const aprobada = ["confirmada", "usada", "no_asistio"].includes(r.estado);
  const fechaAprobacion = aprobada ? desplazarDias(r.fecha, -6, "14:30") : null;
  const historial = [{ accion: "Solicitud creada", por: r.docente, fecha: fechaSolicitud }];
  if (aprobada) historial.push({ accion: "Aprobada", por: COORDINACION_DEMO, fecha: fechaAprobacion });
  return {
    ...r,
    creadaPor: r.creadaPor || r.docente,
    fechaSolicitud,
    fechaAprobacion,
    aprobadaPor: aprobada ? COORDINACION_DEMO : null,
    historial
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

  const [practicas] = useState(practicasIniciales);
  const [paquetes] = useState(paquetesIniciales);

  const [notificacion, setNotificacion] = useState(null);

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

  // Mantiene sincronizadas otras pestañas abiertas (p. ej. el calendario en pantalla aparte)
  useEffect(() => {
    const setters = {
      [STORAGE_KEYS.RESERVAS]: (v) => setReservas(v.map(conTrazabilidad)),
      [STORAGE_KEYS.EQUIPOS]: setEquipos,
      [STORAGE_KEYS.SALIDAS]: setSalidas,
      [STORAGE_KEYS.USUARIOS]: setUsuarios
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
    setNotificacion({ mensaje, tipo, id: Date.now() });
    setTimeout(() => setNotificacion(null), 4500);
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
    const nuevo = { ...datos, id: `eq-${Date.now().toString().slice(-5)}`, usos: 0 };
    setEquipos((prev) => [nuevo, ...prev]);
    return nuevo;
  };

  /* ---------- reservas ---------- */

  const agregarReserva = (nuevaReserva) => {
    const id = `res-${Date.now().toString().slice(-4)}`;
    const ahora = ahoraISO();
    const por = usuarioActual?.nombre || nuevaReserva.docente;
    const reservaCompleta = {
      id,
      estado: "pendiente",
      ...nuevaReserva,
      creadaPor: por,
      creadaPorId: usuarioActual?.id || null,
      creadaPorRol: usuarioActual?.rol || null,
      fechaSolicitud: ahora,
      fechaAprobacion: null,
      aprobadaPor: null,
      historial: [
        ...(nuevaReserva.historial || []),
        { accion: nuevaReserva.historial ? "Solicitud modificada" : "Solicitud creada", por, fecha: ahora }
      ]
    };

    setReservas((prev) => [reservaCompleta, ...prev]);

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

    mostrarNotificacion(`Reserva creada con éxito (#${id}). Pendiente de confirmación.`, "exito");
    return reservaCompleta;
  };

  const actualizarEstadoReserva = (id, nuevoEstado, motivo = "") => {
    const ahora = ahoraISO();
    const por = usuarioActual?.nombre || "Sistema";
    setReservas((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const entrada = { accion: TEXTO_ESTADO[nuevoEstado] || nuevoEstado, por, fecha: ahora, motivo: motivo || undefined };
        return {
          ...r,
          estado: nuevoEstado,
          ...(nuevoEstado === "confirmada" ? { fechaAprobacion: ahora, aprobadaPor: por } : {}),
          historial: [...(r.historial || []), entrada]
        };
      })
    );
    try { window.dispatchEvent(new CustomEvent('reserva-estado-cambiado', { detail: { id, nuevoEstado, motivo } })); } catch (e) {}
    mostrarNotificacion(`Reserva #${id} actualizada a estado: ${nuevoEstado}`, "info");
  };

  /* ---------- préstamos / salida de bienes ---------- */

  const agregarSalida = (datos) => {
    const nueva = {
      ...datos,
      id: `sal-${Date.now().toString().slice(-4)}`,
      estado: "pendiente",
      solicitanteId: usuarioActual?.id || null,
      fechaSolicitud: ahoraISO()
    };
    setSalidas((prev) => [nueva, ...prev]);
    return nueva;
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
        practicas,
        agregarEquipo,
        salidas,
        setSalidas,
        agregarSalida,
        agregarReserva,
        actualizarEstadoReserva,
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
