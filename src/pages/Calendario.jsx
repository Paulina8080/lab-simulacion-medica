import React, { useState } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Filter,
  Clock,
  MapPin,
  Users,
  Info
} from "lucide-react";
import { useApp } from "../context/AppContext";
import Tarjeta from "../components/Tarjeta";
import Boton from "../components/Boton";
import EtiquetaEstado from "../components/EtiquetaEstado";
import Modal from "../components/Modal";
import {
  HORA_APERTURA,
  HORA_CIERRE,
  formatearFecha,
  horaAMinutos
} from "../utils/estado";
import "./Calendario.css";

// Bloques de horario en la cuadrícula de 7:00 a 19:00
const FRANJAS_HORARIAS = [
  "07:00",
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00"
];

export default function Calendario() {
  const { espacios, reservas, practicas } = useApp();

  const [fechaSeleccionada, setFechaSeleccionada] = useState("2026-10-27");
  const [espacioFiltro, setEspacioFiltro] = useState("todos");
  const [vista, setVista] = useState("dia"); // 'dia' | 'semana'
  const [reservaModal, setReservaModal] = useState(null);

  // Espacios a mostrar según filtro
  const espaciosVisibles =
    espacioFiltro === "todos"
      ? espacios
      : espacios.filter((e) => e.id === espacioFiltro);

  // Reservas del día seleccionado
  const reservasDelDia = reservas.filter((r) => r.fecha === fechaSeleccionada);

  // Manejo de cambio de día simulado
  const cambiarDia = (offsetDias) => {
    const [año, mes, dia] = fechaSeleccionada.split("-").map(Number);
    const fecha = new Date(año, mes - 1, dia + offsetDias);
    const nuevoMes = String(fecha.getMonth() + 1).padStart(2, "0");
    const nuevoDia = String(fecha.getDate()).padStart(2, "0");
    setFechaSeleccionada(`${fecha.getFullYear()}-${nuevoMes}-${nuevoDia}`);
  };

  return (
    <div className="calendario-pagina">
      {/* Encabezado con controles de navegación */}
      <div className="calendario-header">
        <div>
          <h2>Calendario de Espacios</h2>
          <p className="texto-suave">
            Visualización de disponibilidad, reservas y franjas de montaje
          </p>
        </div>

        <div className="calendario-controles-barra">
          {/* Selector de vista */}
          <div className="selector-vista-grupo">
            <button
              type="button"
              className={`btn-vista ${vista === "dia" ? "activo" : ""}`}
              onClick={() => setVista("dia")}
            >
              Día
            </button>
            <button
              type="button"
              className={`btn-vista ${vista === "semana" ? "activo" : ""}`}
              onClick={() => setVista("semana")}
            >
              Semana
            </button>
          </div>

          {/* Navegación de fecha */}
          <div className="navegacion-fecha">
            <button
              type="button"
              className="btn-fecha-flecha"
              onClick={() => cambiarDia(-1)}
              aria-label="Día anterior"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="fecha-actual-etiqueta">
              {formatearFecha(fechaSeleccionada)}
            </span>
            <button
              type="button"
              className="btn-fecha-flecha"
              onClick={() => cambiarDia(1)}
              aria-label="Día siguiente"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Filtro por espacio */}
          <div className="filtro-espacio-caja">
            <Filter size={16} className="icono-filtro" />
            <select
              value={espacioFiltro}
              onChange={(e) => setEspacioFiltro(e.target.value)}
              className="select-filtro-espacio"
            >
              <option value="todos">Todos los espacios</option>
              {espacios.map((esp) => (
                <option key={esp.id} value={esp.id}>
                  {esp.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Leyenda de estados */}
      <div className="calendario-leyenda">
        <span className="leyenda-titulo">Convenciones:</span>
        <div className="leyenda-item">
          <span className="leyenda-muestra muestra-disponible" />
          <span>Disponible</span>
        </div>
        <div className="leyenda-item">
          <span className="leyenda-muestra muestra-reservado" />
          <span>Reservado (Pendiente)</span>
        </div>
        <div className="leyenda-item">
          <span className="leyenda-muestra muestra-ocupado" />
          <span>Ocupado (Confirmado)</span>
        </div>
        <div className="leyenda-item">
          <span className="leyenda-muestra muestra-mantenimiento" />
          <span>Mantenimiento / Bloqueado</span>
        </div>
      </div>

      {/* Cuadrícula horaria */}
      <Tarjeta padding="ninguno" className="tarjeta-grilla-calendario">
        <div className="calendario-grilla-contenedor">
          <table className="tabla-calendario">
            <thead>
              <tr>
                <th className="col-hora-th">Hora</th>
                {espaciosVisibles.map((esp) => (
                  <th key={esp.id} className="col-espacio-th">
                    <div className="espacio-th-nombre">{esp.nombre}</div>
                    <div className="espacio-th-detalles">
                      <span>Cap: {esp.capacidad} est.</span>
                      {esp.ruidoso && <span className="tag-ruidoso">Ruidoso</span>}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FRANJAS_HORARIAS.map((hora) => {
                const minFranja = horaAMinutos(hora);

                return (
                  <tr key={hora} className="fila-horario">
                    <td className="celda-hora">
                      <span className="texto-hora">{hora}</span>
                    </td>

                    {espaciosVisibles.map((esp) => {
                      // Buscar si hay reserva que cubra esta hora
                      const reserva = reservasDelDia.find((r) => {
                        if (r.espacio !== esp.id) return false;
                        if (r.estado === "cancelada" || r.estado === "rechazada") return false;
                        const ini = horaAMinutos(r.horaInicio);
                        const fin = horaAMinutos(r.horaFin);
                        return minFranja >= ini && minFranja < fin;
                      });

                      const esInicioReserva = reserva && horaAMinutos(reserva.horaInicio) === minFranja;

                      return (
                        <td
                          key={esp.id}
                          className={`celda-slot ${reserva ? `slot-${reserva.estado}` : "slot-libre"}`}
                          onClick={() => reserva && setReservaModal(reserva)}
                        >
                          {reserva ? (
                            esInicioReserva ? (
                              <div className="bloque-reserva">
                                <div className="bloque-titulo">
                                  <strong>{practicas.find((p) => p.id === reserva.practica)?.nombre || reserva.practica}</strong>
                                </div>
                                <div className="bloque-profesor">{reserva.docente}</div>
                                <div className="bloque-horas">
                                  {reserva.horaInicio} - {reserva.horaFin}
                                </div>
                                <EtiquetaEstado estado={reserva.estado} mostrarIcono={false} />
                              </div>
                            ) : (
                              <div className="bloque-continuacion">
                                <span>... continúa #{reserva.id}</span>
                              </div>
                            )
                          ) : (
                            <span className="indicador-libre">+ Libre</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Tarjeta>

      {/* Modal de detalles de reserva */}
      <Modal
        estaAbierto={Boolean(reservaModal)}
        onCerrar={() => setReservaModal(null)}
        titulo={`Detalles de Reserva #${reservaModal?.id}`}
        acciones={
          <Boton variante="secundario" onClick={() => setReservaModal(null)}>
            Cerrar
          </Boton>
        }
      >
        {reservaModal && (
          <div className="modal-detalle-reserva">
            <div className="detalle-campo">
              <span className="detalle-etiqueta">Práctica:</span>
              <strong>{practicas.find((p) => p.id === reservaModal.practica)?.nombre || reservaModal.practica}</strong>
            </div>

            <div className="detalle-campo">
              <span className="detalle-etiqueta">Espacio:</span>
              <span>
                {espacios.find((e) => e.id === reservaModal.espacio)?.nombre || reservaModal.espacio}
              </span>
            </div>

            <div className="detalle-campo">
              <span className="detalle-etiqueta">Horario:</span>
              <span>
                {formatearFecha(reservaModal.fecha)} | {reservaModal.horaInicio} a {reservaModal.horaFin}
              </span>
            </div>

            <div className="detalle-campo">
              <span className="detalle-etiqueta">Docente solicitante:</span>
              <span>{reservaModal.docente}</span>
            </div>

            <div className="detalle-campo">
              <span className="detalle-etiqueta">Estudiantes y Programa:</span>
              <span>
                {reservaModal.estudiantes} estudiantes • {reservaModal.programa}
              </span>
            </div>

            <div className="detalle-campo">
              <span className="detalle-etiqueta">Estado actual:</span>
              <EtiquetaEstado estado={reservaModal.estado} />
            </div>

            {reservaModal.observaciones && (
              <div className="detalle-campo">
                <span className="detalle-etiqueta">Observaciones:</span>
                <p className="detalle-observacion">{reservaModal.observaciones}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

