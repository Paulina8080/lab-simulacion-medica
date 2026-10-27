import React, { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Calendar,
  PlusCircle,
  BookOpen,
  Stethoscope,
  UserCheck,
  Menu,
  X,
  RotateCcw
} from "lucide-react";
import { useApp } from "../context/AppContext";
import Alerta from "./Alerta";
import "./Layout.css";
import logoUdeA from "../assets/logo-udea-medicina.png";

const MENU_ITEMS = [
  { nombre: "Tablero", ruta: "/", icono: LayoutDashboard },
  { nombre: "Calendario", ruta: "/calendario", icono: Calendar },
  { nombre: "Reservar", ruta: "/reservar", icono: PlusCircle },
  { nombre: "Prácticas", ruta: "/practicas", icono: BookOpen },
  { nombre: "Equipos", ruta: "/equipos", icono: Stethoscope }
];

const ROLES = ["Docente", "Monitor", "Técnico", "Coordinación"];

export default function Layout({ children }) {
  const { rolActual, setRolActual, notificacion, reiniciarDatos } = useApp();
  const [sidebarAbierto, setSidebarAbierto] = useState(false);

  const toggleSidebar = () => setSidebarAbierto(!sidebarAbierto);
  const cerrarSidebar = () => setSidebarAbierto(false);

  return (
    <div className="layout-contenedor">
      {/* Cabecera institucional UdeA */}
      <header className="layout-cabecera">
        <div className="cabecera-izquierda">
          <button
            type="button"
            className="btn-toggle-menu"
            onClick={toggleSidebar}
            aria-label="Abrir menú"
          >
            {sidebarAbierto ? <X size={22} /> : <Menu size={22} />}
          </button>
          <div className="cabecera-titulos">
            <h1 className="cabecera-titulo">Laboratorio de Simulación Médica</h1>
            <span className="cabecera-subtitulo">Facultad de Medicina • Universidad de Antioquia</span>
          </div>
        </div>

        <div className="cabecera-derecha">
          {/* Selector de rol simulado */}
          <div className="selector-rol-contenedor">
            <UserCheck size={16} className="icono-rol" />
            <label htmlFor="selector-rol" className="sr-only">Rol de usuario</label>
            <select
              id="selector-rol"
              value={rolActual}
              onChange={(e) => setRolActual(e.target.value)}
              className="selector-rol"
              title="Cambiar rol simulado para ver vistas específicas"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  Rol: {r}
                </option>
              ))}
            </select>
          </div>

          {/* Logo institucional UdeA (mínimo 130px de ancho según regla 3.6) */}
          <div className="logo-udea-contenedor" title="Universidad de Antioquia - Facultad de Medicina">
            <img
              src={logoUdeA}
              alt="Universidad de Antioquia - Facultad de Medicina"
              className="logo-udea-img"
            />
          </div>
        </div>
      </header>

      <div className="layout-cuerpo">
        {/* Menú lateral de navegación */}
        <aside className={`layout-sidebar ${sidebarAbierto ? "sidebar-abierto" : ""}`}>
          <div className="sidebar-seccion-titulo">Navegación</div>
          <nav className="sidebar-nav">
            {MENU_ITEMS.map((item) => {
              const Icono = item.icono;
              return (
                <NavLink
                  key={item.ruta}
                  to={item.ruta}
                  end={item.ruta === "/"}
                  className={({ isActive }) =>
                    `sidebar-enlace ${isActive ? "activo" : ""}`
                  }
                  onClick={cerrarSidebar}
                >
                  <Icono size={18} className="sidebar-icono" />
                  <span>{item.nombre}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="sidebar-footer">
            <div className="sidebar-info-rol">
              <span className="info-rol-label">Vista activa:</span>
              <strong className="info-rol-nombre">{rolActual}</strong>
            </div>
            <button
              type="button"
              className="btn-reiniciar-datos"
              onClick={reiniciarDatos}
              title="Restablece las reservas y datos de prueba a su estado original"
            >
              <RotateCcw size={14} />
              <span>Restablecer mockup</span>
            </button>
          </div>
        </aside>

        {/* Overlay para móvil al abrir sidebar */}
        {sidebarAbierto && (
          <div className="sidebar-backdrop" onClick={cerrarSidebar} />
        )}

        {/* Área de contenido principal */}
        <main className="layout-contenido">
          {notificacion && (
            <div className="layout-notificacion-flotante">
              <Alerta tipo={notificacion.tipo} titulo="Notificación">
                {notificacion.mensaje}
              </Alerta>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

