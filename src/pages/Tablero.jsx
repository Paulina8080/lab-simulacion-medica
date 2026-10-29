import React from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Clock,
  DoorOpen,
  AlertCircle,
  PlusCircle,
  CheckCircle,
  ArrowRight,
  TrendingUp,
  Cpu
} from "lucide-react";
import { useApp } from "../context/AppContext";
import Tarjeta from "../components/Tarjeta";
import Boton from "../components/Boton";
import EtiquetaEstado from "../components/EtiquetaEstado";
import Tabla from "../components/Tabla";
import Alerta from "../components/Alerta";
import { formatearFecha } from "../utils/estado";
import "./Tablero.css";
import { formatoFechaHora } from "../utils/fechas";

export default function Tablero() {
  const { rolActual, reservas, espacios, equipos, practicas, actualizarEstadoReserva } = useApp();

  // Fecha de referencia del mockup (2026-10-27)
  const hoyStr = "2026-10-27";

  const reservasHoy = reservas.filter((r) => r.fecha === hoyStr);
  const pendientes = reservas.filter((r) => r.estado === "pendiente");
  const espaciosDisponibles = espacios.filter((e) => e.estado === "disponible").length;
  const equiposDisponibles = equipos.filter((e) => e.estado === "disponible").length;
  const equiposFuera = equipos.filter((e) => e.estado === "fuera_de_servicio").length;

  // Equipos ordenados por mayor cantidad de usos
  const equiposMasUsados = [...equipos]
    .sort((a, b) => (b.usos || 0) - (a.usos || 0))
    .slice(0, 4);

  const columnasReservas = [
    {
      header: "Código / Práctica",
      render: (fila) => (
        <div>
          <strong style={{ color: "var(--color-primario)" }}>#{fila.id}</strong>
          <div style={{ fontSize: "0.85rem", color: "var(--texto-suave)" }}>
            {practicas.find((p) => p.id === fila.practica)?.nombre || fila.practica}
          </div>
        </div>
      )
    },
    {
      header: "Espacio",
      render: (fila) => {
        const esp = espacios.find((e) => e.id === fila.espacio);
        return <span>{esp ? esp.nombre : fila.espacio}</span>;
      }
    },
    {
      header: "Horario",
      render: (fila) => (
        <span>
          {fila.horaInicio} - {fila.horaFin}
        </span>
      )
    },
    {
      header: "Solicitante",
      render: (fila) => (
        <div>
          <div>{fila.docente}</div>
          <span style={{ fontSize: "0.78rem", color: "var(--texto-suave)" }}>
            {fila.programa} ({fila.estudiantes} est.)
          </span>
          <div style={{ fontSize: "0.74rem", color: "var(--texto-suave)" }}>
            Solicitada {formatoFechaHora(fila.fechaSolicitud)}
            {fila.creadaPor && fila.creadaPor !== fila.docente ? ` por ${fila.creadaPor}` : ""}
          </div>
          {fila.fechaAprobacion && (
            <div style={{ fontSize: "0.74rem", color: "var(--color-primario)" }}>
              Aprobada {formatoFechaHora(fila.fechaAprobacion)} por {fila.aprobadaPor}
            </div>
          )}
        </div>
      )
    },
    {
      header: "Estado",
      render: (fila) => <EtiquetaEstado estado={fila.estado} />
    },
    {
      header: "Acción",
      align: "right",
      render: (fila) =>
        fila.estado === "pendiente" ? (
          <div style={{ display: "flex", gap: "0.35rem", justifyContent: "flex-end" }}>
            <Boton
              variante="primario"
              tamaño="sm"
              onClick={() => actualizarEstadoReserva(fila.id, "confirmada")}
              title="Confirmar reserva"
            >
              Aprobar
            </Boton>
            <Boton
              variante="peligro"
              tamaño="sm"
              onClick={() => actualizarEstadoReserva(fila.id, "rechazada")}
              title="Rechazar reserva"
            >
              Rechazar
            </Boton>
          </div>
        ) : (
          <span style={{ fontSize: "0.8rem", color: "var(--texto-suave)" }}>Procesada</span>
        )
    }
  ];

  return (
    <div className="tablero-pagina">
      {/* Cabecera de la página */}
      <div className="tablero-header">
        <div>
          <h2>Tablero de Mando</h2>
          <p className="texto-suave">
            Resumen operativo del Laboratorio de Simulación Médica • {formatearFecha(hoyStr)}
          </p>
        </div>
        <div className="tablero-header-acciones">
          <Link to="/reservar">
            <Boton variante="primario" icono={PlusCircle}>
              Nueva Reserva
            </Boton>
          </Link>
          <Link to="/calendario">
            <Boton variante="secundario" icono={CalendarDays}>
              Ver Calendario
            </Boton>
          </Link>
        </div>
      </div>

      {/* Alerta de coordinación o avisos */}
      {pendientes.length > 0 && (
        <Alerta tipo="aviso" titulo="Solicitudes pendientes de revisión">
          Hay <strong>{pendientes.length} solicitud(es) de reserva</strong> en espera de aprobación.
          Recuerde que el laboratorio responde en un plazo máximo de 5 días hábiles.
        </Alerta>
      )}

      {/* Tarjetas métricas rápidas */}
      <div className="tablero-metricas-grid">
        <Tarjeta className="metrica-tarjeta">
          <div className="metrica-contenido">
            <div className="metrica-icono-caja icono-verde">
              <CalendarDays size={24} />
            </div>
            <div>
              <span className="metrica-etiqueta">Reservas del Día</span>
              <div className="metrica-valor">{reservasHoy.length}</div>
              <span className="metrica-detalle">{pendientes.length} por confirmar</span>
            </div>
          </div>
        </Tarjeta>

        <Tarjeta className="metrica-tarjeta">
          <div className="metrica-contenido">
            <div className="metrica-icono-caja icono-azul">
              <DoorOpen size={24} />
            </div>
            <div>
              <span className="metrica-etiqueta">Espacios Activos</span>
              <div className="metrica-valor">
                {espaciosDisponibles} <small>/ {espacios.length}</small>
              </div>
              <span className="metrica-detalle">Disponibles actualmente</span>
            </div>
          </div>
        </Tarjeta>

        <Tarjeta className="metrica-tarjeta">
          <div className="metrica-contenido">
            <div className="metrica-icono-caja icono-naranja">
              <Cpu size={24} />
            </div>
            <div>
              <span className="metrica-etiqueta">Equipos en Servicio</span>
              <div className="metrica-valor">
                {equiposDisponibles} <small>/ {equipos.length}</small>
              </div>
              <span className="metrica-detalle">{equiposFuera} fuera de servicio</span>
            </div>
          </div>
        </Tarjeta>

        <Tarjeta className="metrica-tarjeta">
          <div className="metrica-contenido">
            <div className="metrica-icono-caja icono-morado">
              <Clock size={24} />
            </div>
            <div>
              <span className="metrica-etiqueta">Horas Simuladas (Mes)</span>
              <div className="metrica-valor">64 h</div>
              <span className="metrica-detalle">Meta semestral: 85%</span>
            </div>
          </div>
        </Tarjeta>
      </div>

      {/* Grid de contenido: Reservas recientes + Equipos más usados */}
      <div className="tablero-filas-grid">
        {/* Tabla de reservas principales */}
        <div className="tablero-col-principal">
          <Tarjeta
            titulo="Reservas Programadas y Solicitudes"
            subtitulo="Gestión de turnos de práctica en quirófano, maternidad y escenarios"
            accion={
              <Link to="/calendario" style={{ fontSize: "0.85rem", fontWeight: 500 }}>
                Ver cuadrícula completa →
              </Link>
            }
            padding="ninguno"
          >
            <Tabla
              columnas={columnasReservas}
              datos={reservas.slice(0, 5)}
              mensajeVacio="No hay reservas registradas en el sistema."
            />
          </Tarjeta>
        </div>

        {/* Panel lateral de equipos e información */}
        <div className="tablero-col-lateral">
          <Tarjeta
            titulo="Equipos más Utilizados"
            subtitulo="Historial acumulado de prácticas"
          >
            <div className="lista-equipos-uso">
              {equiposMasUsados.map((eq) => (
                <div key={eq.id} className="item-equipo-uso">
                  <div className="equipo-info">
                    <span className="equipo-nombre">{eq.nombre}</span>
                    <span className="equipo-serial">Serial: {eq.serial}</span>
                  </div>
                  <div className="equipo-usos-badge">
                    <TrendingUp size={13} />
                    <span>{eq.usos} usos</span>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: "1rem", textAlign: "right" }}>
              <Link to="/equipos" className="enlace-ver-mas">
                Ver inventario completo <ArrowRight size={14} />
              </Link>
            </div>
          </Tarjeta>

          <Tarjeta
            titulo="Normativa de Prácticas"
            subtitulo="Recordatorio de reglas de laboratorio"
            destacada
          >
            <ul className="lista-normas">
              <li>Horario oficial de atención: <strong>06:00 a 19:00</strong>.</li>
              <li>Anticipación requerida: <strong>5 a 7 días hábiles</strong>.</li>
              <li>Tiempos de montaje y asepsia obligatorios entre turnos.</li>
              <li>Salida de equipos fuera de sede exige solicitud formal.</li>
            </ul>
          </Tarjeta>
        </div>
      </div>
    </div>
  );
}

