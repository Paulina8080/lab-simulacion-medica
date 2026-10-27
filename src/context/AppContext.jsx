import React, { createContext, useContext, useState, useEffect } from "react";
import { espaciosIniciales } from "../data/espacios";
import { equiposIniciales } from "../data/equipos";
import { paquetesIniciales } from "../data/paquetes";
import { practicasIniciales } from "../data/practicas";
import { reservasIniciales } from "../data/reservas";

const AppContext = createContext();

const STORAGE_KEYS = {
  ROL: "sim_lab_rol",
  RESERVAS: "sim_lab_reservas",
  EQUIPOS: "sim_lab_equipos",
  ESPACIOS: "sim_lab_espacios"
};

export function AppProvider({ children }) {
  // Selector de rol simulado (Docente, Monitor, Técnico, Coordinación)
  const [rolActual, setRolActual] = useState(() => {
    return localStorage.getItem(STORAGE_KEYS.ROL) || "Docente";
  });

  // Reservas compartidas
  const [reservas, setReservas] = useState(() => {
    const guardadas = localStorage.getItem(STORAGE_KEYS.RESERVAS);
    if (guardadas) {
      try {
        const parsed = JSON.parse(guardadas);
        if (parsed.length > 0 && parsed[0].espacio === "esp-quirofano") {
          return reservasIniciales;
        }
        return parsed;
      } catch (e) {
        console.error("Error al cargar reservas de localStorage", e);
      }
    }
    return reservasIniciales;
  });

  // Equipos compartidos
  const [equipos, setEquipos] = useState(() => {
    const guardados = localStorage.getItem(STORAGE_KEYS.EQUIPOS);
    if (guardados) {
      try {
        return JSON.parse(guardados);
      } catch (e) {
        console.error("Error al cargar equipos de localStorage", e);
      }
    }
    return equiposIniciales;
  });

  // Espacios
  const [espacios, setEspacios] = useState(() => {
    const guardados = localStorage.getItem(STORAGE_KEYS.ESPACIOS);
    if (guardados) {
      try {
        return JSON.parse(guardados);
      } catch (e) {
        console.error("Error al cargar espacios de localStorage", e);
      }
    }
    return espaciosIniciales;
  });

  // Prácticas y paquetes de solo lectura en mockup
  const [practicas] = useState(practicasIniciales);
  const [paquetes] = useState(paquetesIniciales);

  // Alertas flotantes del sistema (toast)
  const [notificacion, setNotificacion] = useState(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ROL, rolActual);
  }, [rolActual]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.RESERVAS, JSON.stringify(reservas));
  }, [reservas]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.EQUIPOS, JSON.stringify(equipos));
  }, [equipos]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ESPACIOS, JSON.stringify(espacios));
  }, [espacios]);

  const mostrarNotificacion = (mensaje, tipo = "exito") => {
    setNotificacion({ mensaje, tipo, id: Date.now() });
    setTimeout(() => {
      setNotificacion(null);
    }, 4500);
  };

  /**
   * Crea una nueva reserva e impacta el estado de equipos asociados si aplica.
   */
  const agregarReserva = (nuevaReserva) => {
    const id = `res-${Date.now().toString().slice(-4)}`;
    const reservaCompleta = {
      id,
      estado: "pendiente",
      ...nuevaReserva
    };

    setReservas((prev) => [reservaCompleta, ...prev]);

    // Marcar equipos asociados como reservados si la práctica los incluye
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

  /**
   * Actualiza el estado de una reserva (confirmar, rechazar, cancelar, etc.)
   */
  const actualizarEstadoReserva = (id, nuevoEstado) => {
    setReservas((prev) =>
      prev.map((r) => (r.id === id ? { ...r, estado: nuevoEstado } : r))
    );
    mostrarNotificacion(`Reserva #${id} actualizada a estado: ${nuevoEstado}`, "info");
  };

  /**
   * Restablecer los datos de ejemplo del mockup
   */
  const reiniciarDatos = () => {
    localStorage.removeItem(STORAGE_KEYS.RESERVAS);
    localStorage.removeItem(STORAGE_KEYS.EQUIPOS);
    localStorage.removeItem(STORAGE_KEYS.ESPACIOS);
    setReservas(reservasIniciales);
    setEquipos(equiposIniciales);
    setEspacios(espaciosIniciales);
    mostrarNotificacion("Datos restaurados a valores iniciales de prueba.", "aviso");
  };

  return (
    <AppContext.Provider
      value={{
        rolActual,
        setRolActual,
        reservas,
        espacios,
        equipos,
        paquetes,
        practicas,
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

