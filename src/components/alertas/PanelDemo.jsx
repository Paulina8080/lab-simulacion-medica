import React, { useState } from "react";
import {
  Wrench,
  Clock,
  RotateCcw,
  FastForward,
  UserCheck,
  CheckCircle,
  XCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Calendar
} from "lucide-react";
import { useNotificaciones } from "../../context/NotificacionesContext";
import { useApp } from "../../context/AppContext";
import { formatoFechaHora } from "../../utils/fechas";
import "./PanelDemo.css";

export default function PanelDemo() {
  const {
    relojSimulado,
    adelantarReloj,
    reiniciarReloj,
    alertasActivas
  } = useNotificaciones();

  const {
    usuarios,
    usuarioActual,
    rolActual,
    entrarComo,
    reservas,
    actualizarEstadoReserva,
    mostrarNotificacion
  } = useApp();

  const [colapsado, setColapsado] = useState(true);

  // Buscar reservas para los disparadores de prueba
  const reservaPendiente = reservas.find((r) => r.estado === "pendiente") || reservas[0];
  const reservaConfirmada = reservas.find((r) => r.estado === "confirmada") || reservas[0];

  const handleSimularAprobacion = () => {
    if (!reservaPendiente) {
      mostrarNotificacion("No hay reservas pendientes disponibles para aprobar.", "aviso");
      return;
    }
    actualizarEstadoReserva(reservaPendiente.id, "confirmada");
    mostrarNotificacion(`Reserva #${reservaPendiente.id} aprobada. Se generó notificación y correo para el docente.`, "exito");
  };

  const handleSimularRechazo = () => {
    if (!reservaPendiente) {
      mostrarNotificacion("No hay reservas pendientes disponibles para rechazar.", "aviso");
      return;
    }
    actualizarEstadoReserva(
      reservaPendiente.id,
      "rechazada",
      "Conflicto de disponibilidad: mantenimiento programado de la torre de anestesia simulada."
    );
    mostrarNotificacion(`Reserva #${reservaPendiente.id} rechazada con motivo. Correo simulado generado.`, "aviso");
  };

  const handleSimularCancelacion = () => {
    if (!reservaConfirmada) {
      mostrarNotificacion("No hay reservas confirmadas para cancelar.", "aviso");
      return;
    }
    actualizarEstadoReserva(
      reservaConfirmada.id,
      "cancelada",
      "Docente solicitó cancelación por reprogramación de rotación clínica."
    );
    mostrarNotificacion(`Reserva #${reservaConfirmada.id} cancelada. Correo de cancelación generado.`, "aviso");
  };

  const usuariosDemo = [
    { rol: "Técnico", id: "usr-004", nombre: "Tec. Santiago Ruiz" },
    { rol: "Docente", id: "usr-002", nombre: "Dra. Carmen Salazar" },
    { rol: "Coordinación", id: "usr-001", nombre: "Adrian Gil" },
    { rol: "Monitor", id: "usr-003", nombre: "Paramédico Andrés Gómez" }
  ];

  return (
    <div className={`panel-demo-flotante ${colapsado ? "colapsado" : "expandido"}`}>
      {/* Botón barra superior para colapsar/expandir */}
      <button
        type="button"
        className="demo-barra-toggle"
        onClick={() => setColapsado(!colapsado)}
        aria-expanded={!colapsado}
        title="Panel de Demostración del Ítem 4 (Reloj y eventos simulados)"
      >
        <div className="demo-toggle-izquierda">
          <Wrench size={14} className="icono-demo-engrane" />
          <span className="demo-toggle-titulo">Demo Alertas & Reloj</span>
          <span className="demo-reloj-chip">
            <Clock size={11} /> {formatoFechaHora(relojSimulado)}
          </span>
        </div>
        <div className="demo-toggle-derecha">
          {alertasActivas.length > 0 && (
            <span className="demo-alertas-badge">{alertasActivas.length}</span>
          )}
          {colapsado ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </button>

      {/* Contenido cuando está expandido */}
      {!colapsado && (
        <div className="demo-contenido">
          {/* Sección 1: Reloj Simulado */}
          <div className="demo-seccion">
            <div className="demo-seccion-titulo">
              <Clock size={13} />
              <span>Reloj Simulado (Pruebas de tiempo)</span>
            </div>
            <div className="demo-reloj-visual">
              <strong>{formatoFechaHora(relojSimulado)}</strong>
            </div>

            <div className="demo-botones-reloj">
              <button
                type="button"
                className="btn-demo-tiempo"
                onClick={() => adelantarReloj(15)}
                title="Adelantar 15 minutos"
              >
                +15 min
              </button>
              <button
                type="button"
                className="btn-demo-tiempo"
                onClick={() => adelantarReloj(30)}
                title="Adelantar 30 minutos (activa alarmas de 30 min)"
              >
                +30 min
              </button>
              <button
                type="button"
                className="btn-demo-tiempo"
                onClick={() => adelantarReloj(60)}
                title="Adelantar 1 hora"
              >
                +1 hora
              </button>
              <button
                type="button"
                className="btn-demo-tiempo"
                onClick={() => adelantarReloj(1440)}
                title="Adelantar 1 día"
              >
                +1 día
              </button>
              <button
                type="button"
                className="btn-demo-reinicio"
                onClick={reiniciarReloj}
                title="Volver a la fecha base (27 oct 2026, 06:00)"
              >
                <RotateCcw size={12} /> Reiniciar
              </button>
            </div>
          </div>

          {/* Sección 2: Selector de Rol / Perfil */}
          <div className="demo-seccion">
            <div className="demo-seccion-titulo">
              <UserCheck size={13} />
              <span>Cambiar Perfil de Usuario Rápido</span>
            </div>
            <div className="demo-perfiles-grid">
              {usuariosDemo.map((u) => {
                const esActivo = usuarioActual?.id === u.id || rolActual === u.rol;
                return (
                  <button
                    key={u.id}
                    type="button"
                    className={`btn-demo-perfil ${esActivo ? "activo" : ""}`}
                    onClick={() => entrarComo(u.id)}
                    title={`Entrar como ${u.nombre} (${u.rol})`}
                  >
                    <strong>{u.rol}</strong>
                    <span className="perfil-nombre-mini">{u.nombre.split(" ")[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sección 3: Disparadores de Eventos */}
          <div className="demo-seccion">
            <div className="demo-seccion-titulo">
              <Sparkles size={13} />
              <span>Disparar Eventos de Cambio de Reserva</span>
            </div>
            <div className="demo-disparadores-lista">
              <button
                type="button"
                className="btn-demo-evento btn-evento-aprobar"
                onClick={handleSimularAprobacion}
                title="Aprueba una reserva pendiente y genera alerta de docente + correo"
              >
                <CheckCircle size={13} />
                <span>Aprobar Reserva Pendiente</span>
              </button>

              <button
                type="button"
                className="btn-demo-evento btn-evento-rechazar"
                onClick={handleSimularRechazo}
                title="Rechaza con motivo y genera correo"
              >
                <XCircle size={13} />
                <span>Rechazar con Motivo</span>
              </button>

              <button
                type="button"
                className="btn-demo-evento btn-evento-cancelar"
                onClick={handleSimularCancelacion}
                title="Cancela reserva confirmada y notifica"
              >
                <AlertTriangle size={13} />
                <span>Cancelar Reserva</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

