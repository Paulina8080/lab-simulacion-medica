import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from "react";
import { notificacionesIniciales } from "../data/notificaciones";
import {
  evaluarAlertasTecnicas,
  crearNotificacionDocente
} from "../utils/alertas";
import { ahoraISO } from "../utils/fechas";
import { useApp } from "./AppContext";

const NotificacionesContext = createContext();

const STORAGE_KEYS = {
  NOTIFICACIONES: "sim_lab_notificaciones_v2",
  ESTADOS_ALERTAS: "sim_lab_estados_alertas_v2"
};

function leerStorage(clave, fallback) {
  try {
    const val = localStorage.getItem(clave);
    return val ? JSON.parse(val) : fallback;
  } catch (e) {
    return fallback;
  }
}

function guardarStorage(clave, val) {
  try {
    localStorage.setItem(clave, JSON.stringify(val));
  } catch (e) {
    /* storage no disponible */
  }
}

export function NotificacionesProvider({ children }) {
  const {
    usuarioActual,
    rolActual,
    reservas,
    salidas,
    setSalidas,
    espacios,
    practicas,
    equipos,
    paquetes,
    usuarios,
    actualizarEstadoReserva: actualizarEstadoReservaApp,
    actualizarMontajeReserva: actualizarMontajeReservaApp,
    actualizarSalida: actualizarSalidaApp,
    mostrarNotificacion: toastApp
  } = useApp();

  // Hora real del sistema actualizada automáticamente cada 60 segundos
  const [ahora, setAhora] = useState(() => ahoraISO());

  useEffect(() => {
    const timer = setInterval(() => {
      setAhora(ahoraISO());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Lista base de notificaciones (docente y eventos explícitos)
  const [notificaciones, setNotificaciones] = useState(() =>
    leerStorage(STORAGE_KEYS.NOTIFICACIONES, notificacionesIniciales)
  );

  // Estados manuales asignados a alarmas dinámicas
  const [estadosAlertas, setEstadosAlertas] = useState(() =>
    leerStorage(STORAGE_KEYS.ESTADOS_ALERTAS, {})
  );

  // Estado para modal de correo simulado
  const [correoModal, setCorreoModal] = useState({
    estaAbierto: false,
    correo: null,
    notificacion: null
  });

  // Persistir notificaciones
  useEffect(() => {
    guardarStorage(STORAGE_KEYS.NOTIFICACIONES, notificaciones);
  }, [notificaciones]);

  // Persistir estados de alertas
  useEffect(() => {
    guardarStorage(STORAGE_KEYS.ESTADOS_ALERTAS, estadosAlertas);
  }, [estadosAlertas]);

  // Restablecer notificaciones a estado inicial
  const reiniciarNotificaciones = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEYS.NOTIFICACIONES);
      localStorage.removeItem(STORAGE_KEYS.ESTADOS_ALERTAS);
    } catch (e) {}
    setNotificaciones(notificacionesIniciales);
    setEstadosAlertas({});
  }, []);

  /* ---------------- Evaluación de Alertas Técnicas Dinámicas ---------------- */

  const alertasTecnicasDinamicas = useMemo(() => {
    const raw = evaluarAlertasTecnicas({
      ahoraISO: ahora,
      reservas,
      salidas,
      espacios,
      practicas,
      equipos,
      paquetes,
      notificacionesExistentes: notificaciones
    });

    return raw.map((a) => {
      const estadoGuardado = estadosAlertas[a.claveDeduplicacion] || estadosAlertas[a.id];
      if (estadoGuardado) {
        return {
          ...a,
          estado: estadoGuardado.estado,
          pospuestaHasta: estadoGuardado.pospuestaHasta || null
        };
      }
      return {
        ...a,
        estado: "pendiente",
        pospuestaHasta: null
      };
    });
  }, [ahora, reservas, salidas, espacios, practicas, equipos, paquetes, notificaciones, estadosAlertas]);

  /* ---------------- Combinación unificada de notificaciones ---------------- */

  const todasLasNotificaciones = useMemo(() => {
    const lista = [...notificaciones];

    alertasTecnicasDinamicas.forEach((dinamica) => {
      const yaExiste = lista.some(
        (n) =>
          n.id === dinamica.id ||
          (dinamica.claveDeduplicacion && n.claveDeduplicacion === dinamica.claveDeduplicacion) ||
          (n.reservaId && dinamica.reservaId && n.reservaId === dinamica.reservaId && n.tipo === dinamica.tipo) ||
          (n.prestamoId && dinamica.prestamoId && n.prestamoId === dinamica.prestamoId && n.tipo === dinamica.tipo)
      );
      if (!yaExiste) {
        lista.push(dinamica);
      }
    });

    return lista;
  }, [notificaciones, alertasTecnicasDinamicas]);

  /* ---------------- Filtrado por Perfil / Usuario Actual ---------------- */

  const rolNorm = (rolActual || "").toLowerCase();
  const esTecnico = rolNorm.includes("téc") || rolNorm.includes("tec");
  const esDocente = rolNorm.includes("docente");
  const esCoordinacion = rolNorm.includes("coord");

  const notificacionesUsuario = useMemo(() => {
    return todasLasNotificaciones.filter((notif) => {
      if (esTecnico) {
        return notif.destinatarioRol === "tecnico" || notif.destinatarioRol === "todos";
      }

      if (esDocente) {
        if (notif.destinatarioRol !== "docente" && notif.destinatarioRol !== "todos") return false;

        const porId = notif.destinatarioId && usuarioActual?.id && notif.destinatarioId === usuarioActual.id;
        const nomDoc = usuarioActual?.nombre?.toLowerCase() || "";
        const porNombre = notif.destinatario && nomDoc && notif.destinatario.toLowerCase().includes(nomDoc);

        let porReserva = false;
        if (notif.reservaId && reservas?.length) {
          const res = reservas.find((r) => r.id === notif.reservaId);
          if (res) {
            porReserva =
              (res.docente && res.docente.toLowerCase().includes(nomDoc)) ||
              (res.aNombreDe && res.aNombreDe.toLowerCase().includes(nomDoc)) ||
              (res.creadaPor && res.creadaPor.toLowerCase().includes(nomDoc));
          }
        }

        return Boolean(porId || porNombre || porReserva);
      }

      if (esCoordinacion) {
        // Coordinación no debe recibir notificaciones operativas de reservas
        return notif.destinatarioRol === "coordinacion";
      }

      return false;
    });
  }, [todasLasNotificaciones, esTecnico, esDocente, esCoordinacion, usuarioActual, reservas]);

  /* ---------------- Alertas Activas para el Banner y Campana ---------------- */

  const esAlertaActiva = useCallback(
    (notif) => {
      if (notif.estado === "revisada" || notif.estado === "hecha" || notif.estado === "silenciada") {
        return false;
      }
      if (notif.estado === "pospuesta" && notif.pospuestaHasta) {
        const dateAhora = new Date();
        const datePospuesta = new Date(notif.pospuestaHasta);
        if (dateAhora < datePospuesta) {
          return false;
        }
      }
      return true;
    },
    []
  );

  const alertasActivas = useMemo(() => {
    const activas = notificacionesUsuario.filter(esAlertaActiva);

    const pesoSeveridad = {
      urgente: 4,
      aviso: 3,
      exito: 2,
      info: 1
    };

    return activas.sort((a, b) => {
      const pesoA = pesoSeveridad[a.severidad] || 0;
      const pesoB = pesoSeveridad[b.severidad] || 0;
      if (pesoB !== pesoA) return pesoB - pesoA;
      return new Date(b.creadaEn || 0).getTime() - new Date(a.creadaEn || 0).getTime();
    });
  }, [notificacionesUsuario, esAlertaActiva]);

  const alertaPrincipal = alertasActivas[0] || null;

  /* ---------------- Acciones de Notificación ---------------- */

  const marcarRevisada = (id, silencioso = false) => {
    setEstadosAlertas((prev) => ({
      ...prev,
      [id]: { estado: "revisada" }
    }));

    setNotificaciones((prev) =>
      prev.map((n) => (n.id === id ? { ...n, estado: "revisada" } : n))
    );

    if (toastApp && !silencioso) toastApp("Alerta marcada como revisada.", "info");
  };

  const marcarHecho = (id) => {
    const notif = todasLasNotificaciones.find((n) => n.id === id);

    setEstadosAlertas((prev) => ({
      ...prev,
      [id]: { estado: "hecha" },
      ...(notif?.claveDeduplicacion ? { [notif.claveDeduplicacion]: { estado: "hecha" } } : {})
    }));

    setNotificaciones((prev) =>
      prev.map((n) => (n.id === id ? { ...n, estado: "hecha" } : n))
    );

    // Si la alerta corresponde a nueva solicitud de préstamo: marcar como atendida sin auto-aprobar
    if (notif?.tipo === "solicitud_prestamo_pendiente" && notif?.prestamoId) {
      if (toastApp) toastApp(`Alerta de solicitud de préstamo #${notif.prestamoId} marcada como atendida.`, "exito");
      return;
    }

    // Si la alerta corresponde a solicitud de reserva pendiente:
    // Marcar la alerta/tarea como atendida sin auto-aprobar la reserva indebidamente a "confirmada"
    if (notif?.tipo === "solicitud_reserva_pendiente" && notif?.reservaId) {
      if (toastApp) toastApp(`Alerta de solicitud #${notif.reservaId} marcada como atendida.`, "exito");
      return;
    }

    // Integración Ítem 5: Si la alerta es de montaje, pasar la reserva a 'montaje_terminado'
    if (notif?.tipo === "montaje_pendiente" && notif?.reservaId && actualizarMontajeReservaApp) {
      actualizarMontajeReservaApp(notif.reservaId, "montaje_terminado", notif.fechaSesion || null);
      return;
    }

    if (toastApp) toastApp("Tarea marcada como hecha (completada).", "exito");
  };

  const posponerAlerta = (id, minutos = 15) => {
    const d = new Date();
    d.setMinutes(d.getMinutes() + minutos);
    const pospuestaHasta = d.toISOString();

    const notif = todasLasNotificaciones.find((n) => n.id === id);

    setEstadosAlertas((prev) => ({
      ...prev,
      [id]: { estado: "pospuesta", pospuestaHasta },
      ...(notif?.claveDeduplicacion ? { [notif.claveDeduplicacion]: { estado: "pospuesta", pospuestaHasta } } : {})
    }));

    setNotificaciones((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, estado: "pospuesta", pospuestaHasta } : n
      )
    );

    if (toastApp) toastApp(`Alerta pospuesta por ${minutos} minutos.`, "info");
  };

  const silenciarAlerta = (id) => {
    const notif = todasLasNotificaciones.find((n) => n.id === id);

    setEstadosAlertas((prev) => ({
      ...prev,
      [id]: { estado: "silenciada" },
      ...(notif?.claveDeduplicacion ? { [notif.claveDeduplicacion]: { estado: "silenciada" } } : {})
    }));

    setNotificaciones((prev) =>
      prev.map((n) => (n.id === id ? { ...n, estado: "silenciada" } : n))
    );

    if (toastApp) toastApp("Alerta silenciada. No se mostrará en el banner.", "info");
  };

  const marcarTodasRevisadas = () => {
    const nuevosEstados = { ...estadosAlertas };
    alertasActivas.forEach((a) => {
      nuevosEstados[a.id] = { estado: a.requiereHecho ? "hecha" : "revisada" };
      if (a.claveDeduplicacion) nuevosEstados[a.claveDeduplicacion] = { estado: a.requiereHecho ? "hecha" : "revisada" };
    });
    setEstadosAlertas(nuevosEstados);

    setNotificaciones((prev) =>
      prev.map((n) => {
        if (esAlertaActiva(n)) {
          return { ...n, estado: n.requiereHecho ? "hecha" : "revisada" };
        }
        return n;
      })
    );

    if (toastApp) toastApp("Todas las notificaciones pendientes fueron revisadas.", "info");
  };

  /* ---------------- Modal de Correo Simulado ---------------- */

  const abrirCorreoModal = (notificacion) => {
    if (notificacion?.correoSimulado) {
      setCorreoModal({
        estaAbierto: true,
        correo: notificacion.correoSimulado,
        notificacion
      });
    }
  };

  const cerrarCorreoModal = () => {
    setCorreoModal({
      estaAbierto: false,
      correo: null,
      notificacion: null
    });
  };

  /* ---------------- Crear Alerta por Cambio de Reserva ---------------- */

  const generarNotificacionCambioReserva = useCallback(
    ({ reserva, nuevoEstado, motivo = "", observacionTecnico = "" }) => {
      const espacioObj = espacios.find((e) => e.id === reserva.espacio);
      const practicaObj = practicas.find((p) => p.id === reserva.practica);
      const docenteUser = usuarios.find(
        (u) =>
          u.nombre === reserva.docente ||
          u.nombre === reserva.creadaPor ||
          u.id === reserva.creadaPorId
      );

      const nuevaNotif = crearNotificacionDocente({
        reserva,
        nuevoEstado,
        motivo,
        observacionTecnico,
        docenteUsuario: docenteUser,
        espacioNombre: espacioObj?.nombre || reserva.espacio,
        practicaNombre: practicaObj?.nombre || reserva.practica,
        fechaHoraActual: ahora
      });

      setNotificaciones((prev) => {
        const existe = prev.some(
          (n) => n.reservaId === reserva.id && n.tipo === nuevaNotif.tipo
        );
        if (existe) return prev;
        return [nuevaNotif, ...prev];
      });

      return nuevaNotif;
    },
    [espacios, practicas, usuarios, ahora]
  );

  // Escuchar eventos globales de cambio de reserva
  useEffect(() => {
    const manejarEventoCambioReserva = (e) => {
      const { id, nuevoEstado, motivo, observacionTecnico, informarFaltantes, reserva: reservaEvento } = e.detail || {};
      // Una reserva recién creada (por Coordinación) aún no está en la lista: viene en el evento
      const res = reservas.find((r) => r.id === id) || reservaEvento;
      if (res && ["confirmada", "rechazada", "cancelada"].includes(nuevoEstado)) {
        generarNotificacionCambioReserva({
          reserva: {
            ...res,
            estado: nuevoEstado,
            ...(observacionTecnico ? { observacionTecnico } : {}),
            ...(informarFaltantes === false ? { informarFaltantes: false } : {})
          },
          nuevoEstado,
          motivo,
          observacionTecnico
        });
      }
    };

    window.addEventListener("reserva-estado-cambiado", manejarEventoCambioReserva);
    return () => {
      window.removeEventListener("reserva-estado-cambiado", manejarEventoCambioReserva);
    };
  }, [reservas, generarNotificacionCambioReserva]);

  // Escuchar eventos globales de montaje (Ítem 5: resolución de alerta al pasar a terminado/desmontado)
  useEffect(() => {
    const manejarEventoMontaje = (e) => {
      const { id, nuevoEstadoMontaje, fecha } = e.detail || {};
      if (nuevoEstadoMontaje === "montaje_terminado" || nuevoEstadoMontaje === "desmontado") {
        // En recurrentes la alerta es por sesión: solo se cierra la de esa fecha
        const sufijo = fecha ? `${id}-${fecha}` : id;
        setEstadosAlertas((prev) => ({
          ...prev,
          [`montaje-${sufijo}`]: { estado: "hecha" },
          [`alarm-montaje-${sufijo}`]: { estado: "hecha" }
        }));
        setNotificaciones((prev) =>
          prev.map((n) =>
            n.reservaId === id &&
            n.tipo === "montaje_pendiente" &&
            (!fecha || !n.fechaSesion || n.fechaSesion === fecha)
              ? { ...n, estado: "hecha" }
              : n
          )
        );
      }
    };

    window.addEventListener("montaje-estado-cambiado", manejarEventoMontaje);
    return () => {
      window.removeEventListener("montaje-estado-cambiado", manejarEventoMontaje);
    };
  }, []);

  // Escuchar eventos globales de asistencia (Ítem 5: si no asistió, cerrar alertas)
  useEffect(() => {
    const manejarEventoAsistencia = (e) => {
      const { id, asistencia } = e.detail || {};
      if (asistencia === "no_asistio") {
        setEstadosAlertas((prev) => ({
          ...prev,
          [`montaje-${id}`]: { estado: "silenciada" },
          [`proxima-${id}`]: { estado: "silenciada" },
          [`alarm-montaje-${id}`]: { estado: "silenciada" },
          [`alarm-proxima-${id}-30m`]: { estado: "silenciada" },
          [`alarm-proxima-${id}-1h`]: { estado: "silenciada" }
        }));
        setNotificaciones((prev) =>
          prev.map((n) =>
            n.reservaId === id ? { ...n, estado: "silenciada" } : n
          )
        );
      }
    };

    window.addEventListener("asistencia-registrada", manejarEventoAsistencia);
    return () => {
      window.removeEventListener("asistencia-registrada", manejarEventoAsistencia);
    };
  }, []);

  // Escuchar eventos globales de salida de bienes (Ítem 5: notificar al docente ante visto bueno)
  useEffect(() => {
    const manejarEventoSalida = (e) => {
      const { id, cambios } = e.detail || {};
      if (cambios?.estado === "aprobada" || cambios?.estado === "rechazada") {
        const salObj = salidas.find((s) => s.id === id);
        const docenteNombre = salObj?.solicitante || "Docente Solicitante";
        const docenteUser = usuarios.find((u) => u.nombre === docenteNombre);
        const esAprobada = cambios.estado === "aprobada";

        const notifSalida = {
          id: `not-sal-${Date.now().toString().slice(-4)}`,
          tipo: esAprobada ? "reserva_aprobada" : "reserva_rechazada",
          destinatarioRol: "docente",
          destinatario: docenteNombre,
          destinatarioId: docenteUser?.id || null,
          reservaId: salObj?.reservaId || null,
          prestamoId: id,
          titulo: esAprobada ? `Salida de bienes #${id} autorizada` : `Salida de bienes #${id} no autorizada`,
          mensaje: esAprobada
            ? `Inventarios y Vigilancia otorgaron visto bueno a la salida de bienes con destino a "${salObj?.destino || "externo"}".`
            : `La solicitud de salida de bienes #${id} fue rechazada por Inventarios y Vigilancia.`,
          severidad: esAprobada ? "exito" : "aviso",
          creadaEn: ahora,
          estado: "pendiente",
          requiereHecho: false,
          correoSimulado: {
            de: "División de Servicios Logísticos <inventarios.vigilancia@udea.edu.co>",
            para: `${docenteNombre} <${docenteUser?.correo || "docente@udea.edu.co"}>`,
            asunto: `Visto bueno salida de bienes #${id} - ${esAprobada ? "APROBADA" : "RECHAZADA"}`,
            fechaEnvio: ahora,
            cuerpo: `Estimado(a) ${docenteNombre},

Le notificamos que la solicitud de Autorización Salida de Bienes #${id} (Código VA-SL-FO-010) para el traslado con destino "${salObj?.destino || "externo"}" ha sido ${esAprobada ? "APROBADA" : "RECHAZADA"} por la División de Servicios Logísticos e Inventarios de la Universidad de Antioquia.

${esAprobada ? "Puede descargar el formato PDF oficial firmado y presentarlo ante el personal de vigilancia en portería." : "Comuníquese con Coordinación para verificar motivos de la negativa."}

Atentamente,
División de Servicios Logísticos
Universidad de Antioquia`
          }
        };

        setNotificaciones((prev) => [notifSalida, ...prev]);
      }
    };

    window.addEventListener("salida-estado-cambiado", manejarEventoSalida);
    return () => {
      window.removeEventListener("salida-estado-cambiado", manejarEventoSalida);
    };
  }, [salidas, usuarios, ahora]);

  return (
    <NotificacionesContext.Provider
      value={{
        ahora,
        reiniciarNotificaciones,
        notificaciones: notificacionesUsuario,
        todasLasNotificaciones,
        alertasActivas,
        alertaPrincipal,
        conteoPendientes: alertasActivas.length,
        marcarRevisada,
        marcarHecho,
        posponerAlerta,
        silenciarAlerta,
        marcarTodasRevisadas,
        correoModal,
        abrirCorreoModal,
        cerrarCorreoModal,
        generarNotificacionCambioReserva
      }}
    >
      {children}
    </NotificacionesContext.Provider>
  );
}

export function useNotificaciones() {
  const context = useContext(NotificacionesContext);
  if (!context) {
    throw new Error("useNotificaciones debe usarse dentro de un NotificacionesProvider");
  }
  return context;
}
