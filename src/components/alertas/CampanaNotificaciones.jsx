import React, { useState, useRef, useEffect } from "react";
import { Bell } from "lucide-react";
import { useNotificaciones } from "../../context/NotificacionesContext";
import PanelNotificaciones from "./PanelNotificaciones";
import "./CampanaNotificaciones.css";

export default function CampanaNotificaciones() {
  const { conteoPendientes } = useNotificaciones();
  const [panelAbierto, setPanelAbierto] = useState(false);
  const contenedorRef = useRef(null);

  // Cerrar panel al hacer clic por fuera
  useEffect(() => {
    const clickAfuera = (e) => {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target)) {
        setPanelAbierto(false);
      }
    };
    if (panelAbierto) {
      document.addEventListener("mousedown", clickAfuera);
    }
    return () => {
      document.removeEventListener("mousedown", clickAfuera);
    };
  }, [panelAbierto]);

  return (
    <div className="campana-contenedor" ref={contenedorRef}>
      <button
        type="button"
        className={`btn-campana ${panelAbierto ? "activo" : ""}`}
        onClick={() => setPanelAbierto(!panelAbierto)}
        title="Notificaciones y alertas del sistema"
        aria-label={`Notificaciones. ${conteoPendientes} pendientes.`}
        aria-expanded={panelAbierto}
      >
        <Bell size={20} />
        {conteoPendientes > 0 && (
          <span className="campana-badge">{conteoPendientes > 9 ? "9+" : conteoPendientes}</span>
        )}
      </button>

      {panelAbierto && <PanelNotificaciones onCerrar={() => setPanelAbierto(false)} />}
    </div>
  );
}

