import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import VistaCalendario from "./calendario/VistaCalendario";
import logoUdeA from "../assets/logo-udea-medicina.png";
import "./Calendario.css";

// Calendario solo, para dejarlo abierto en otra pestaña o pantalla
export default function PantallaCalendario() {
  const { usuarioActual } = useApp();
  const [hora, setHora] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setHora(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  if (!usuarioActual) return <Navigate to="/login" replace />;

  return (
    <div className="pantalla-calendario">
      <header className="pantalla-cabecera">
        <div>
          <h1>Calendario del Laboratorio de Simulación</h1>
          <span>Se actualiza automáticamente con las reservas nuevas</span>
        </div>
        <div className="pantalla-derecha">
          <span className="pantalla-hora">
            {hora.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" })}
          </span>
          <img src={logoUdeA} alt="Universidad de Antioquia - Facultad de Medicina" />
        </div>
      </header>
      <main className="pantalla-contenido">
        <VistaCalendario pantallaCompleta />
      </main>
    </div>
  );
}
