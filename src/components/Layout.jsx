import React, { useState } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Calendar,
  PlusCircle,
  BookOpen,
  Stethoscope,
  Menu,
  X,
  RotateCcw,
  UserCircle,
  UsersRound,
  LogOut
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { useNotificaciones } from "../context/NotificacionesContext";
import Alerta from "./Alerta";
import BannerAlertas from "./alertas/BannerAlertas";
import CampanaNotificaciones from "./alertas/CampanaNotificaciones";
import CorreoSimulado from "./alertas/CorreoSimulado";
import PanelDemo from "./alertas/PanelDemo";
import "./Layout.css";
import logoUdeA from "../assets/logo-udea-medicina.png";

const MENU_ITEMS = [
  { nombre: "Tablero", ruta: "/", icono: LayoutDashboard, soloGestion: true },
  { nombre: "Calendario", ruta: "/calendario", icono: Calendar },
  { nombre: "Reservar", ruta: "/reservar", icono: PlusCircle },
  { nombre: "Prácticas", ruta: "/practicas", icono: BookOpen },
  { nombre: "Equipos", ruta: "/equipos", icono: Stethoscope, soloGestion: true }
];

const MENU_CUENTA = [
  { nombre: "Mi cuenta", ruta: "/mi-cuenta", icono: UserCircle },
  { nombre: "Usuarios", ruta: "/usuarios", icono: UsersRound, soloCoordinacion: true }
];

const iniciales = (nombre = "") =>
  nombre.replace(/^(Dra?\.|Tec\.|Paramédico|Enf\.)\s*/i, "").split(" ").slice(0, 2).map((p) => p[0]).join("").toUpperCase();

export default function Layout({ children }) {
  const { usuarioActual, rolActual, cerrarSesion, notificacion, reiniciarDatos } = useApp();
  const { correoModal, cerrarCorreoModal } = useNotificaciones();
  const navigate = useNavigate();

  const salir = () => {
    cerrarSesion();
    navigate("/login", { replace: true });
  };

  const rolNorm = (rolActual || "").toLowerCase();
  const gestion =
    rolNorm.includes("coord") ||
    rolNorm.includes("téc") ||
    rolNorm.includes("tec") ||
    rolNorm.includes("monit");
  const menuPrincipal = MENU_ITEMS.filter((item) => !item.soloGestion || gestion);
  const menuCuenta = MENU_CUENTA.filter((item) => !item.soloCoordinacion || rolActual === "Coordinación");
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
          {/* Campana de Notificaciones (Ítem 4) */}
          <CampanaNotificaciones />

          <Link to="/mi-cuenta" className="usuario-cabecera" title="Ver mi cuenta">
            <span className="usuario-avatar">{iniciales(usuarioActual?.nombre)}</span>
            <span className="usuario-textos">
              <strong>{usuarioActual?.nombre}</strong>
              <span>{rolActual}</span>
            </span>
          </Link>
          <button type="button" className="btn-cerrar-sesion" onClick={salir} title="Cerrar sesión" aria-label="Cerrar sesión">
            <LogOut size={18} />
          </button>

          <div className="logo-udea-contenedor" title="Universidad de Antioquia - Facultad de Medicina">
            <img
              src={logoUdeA}
              alt="Universidad de Antioquia - Facultad de Medicina"
              className="logo-udea-img"
            />
          </div>
        </div>
      </header>

      {/* Banner de alertas persistente superior (Ítem 4) */}
      <BannerAlertas />

      <div className="layout-cuerpo">
        {/* Menú lateral de navegación */}
        <aside className={`layout-sidebar ${sidebarAbierto ? "sidebar-abierto" : ""}`}>
          <div className="sidebar-seccion-titulo">Navegación</div>
          <nav className="sidebar-nav">
            {menuPrincipal.map((item) => {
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

          <div className="sidebar-seccion-titulo">Cuenta</div>
          <nav className="sidebar-nav">
            {menuCuenta.map((item) => {
              const Icono = item.icono;
              return (
                <NavLink
                  key={item.ruta}
                  to={item.ruta}
                  className={({ isActive }) => `sidebar-enlace ${isActive ? "activo" : ""}`}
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
              <span className="info-rol-label">Perfil:</span>
              <strong className="info-rol-nombre">{rolActual}</strong>
            </div>
            <button
              type="button"
              className="btn-reiniciar-datos"
              onClick={reiniciarDatos}
              title="Restablece reservas, equipos y usuarios a su estado inicial"
            >
              <RotateCcw size={14} />
              <span>Restablecer datos de demostración</span>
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

      {/* Modal de correo simulado para notificaciones de cambio de estado (Ítem 4) */}
      <CorreoSimulado
        estaAbierto={correoModal.estaAbierto}
        onCerrar={cerrarCorreoModal}
        correo={correoModal.correo}
        notificacion={correoModal.notificacion}
      />

      {/* Panel de demostración de reloj y disparadores (Ítem 4) */}
      <PanelDemo />
    </div>
  );
}
