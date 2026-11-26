import React, { useEffect, useState } from "react";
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
  Cpu,
  UserX,
  Layers,
  ShieldAlert,
  Search
} from "lucide-react";
import { useApp } from "../context/AppContext";
import Tarjeta from "../components/Tarjeta";
import Boton from "../components/Boton";
import EtiquetaEstado from "../components/EtiquetaEstado";
import Tabla from "../components/Tabla";
import Alerta from "../components/Alerta";
import Modal from "../components/Modal";
import CampoFormulario from "../components/CampoFormulario";
import { formatearFecha } from "../utils/estado";
import useResaltadoTemporal from "../hooks/useResaltadoTemporal";
import "./Tablero.css";
import { formatoFechaHora } from "../utils/fechas";
import { ESTADOS_MONTAJE, calcularHorasUsoEquipo } from "../utils/trazabilidad";
import { hoyISO, sumarDias } from "../utils/reglasReserva";

/* Resumen de una línea con detalle desplegable (estado local por fila, no se guarda) */
function DetalleFila({ fila, abiertoInicial = false }) {
  const [abierto, setAbierto] = useState(abiertoInicial);
  useEffect(() => {
    if (abiertoInicial) setAbierto(true);
  }, [abiertoInicial]);
  const faltantes = fila.faltantesEquipos || [];
  const resumen = [];
  if (fila.excedeMaximo) resumen.push("Excede el cupo");
  if (faltantes.length > 0) resumen.push(`Faltan equipos (${faltantes.length})`);
  if (resumen.length === 0) return null;
  const idDetalle = `detalle-fila-${fila.id}`;

  return (
    <div className="tablero-detalle-fila">
      <div className="tablero-detalle-resumen">
        <span className="tablero-detalle-texto" title="Supera el cupo estándar o faltan equipos: el técnico decide">
          <AlertCircle size={12} /> {resumen.join(" · ")}
        </span>
        <button
          type="button"
          className="tablero-btn-vermas"
          aria-expanded={abierto}
          aria-controls={idDetalle}
          onClick={() => setAbierto((v) => !v)}
        >
          {abierto ? "Ver menos" : "Ver más"}
        </button>
      </div>
      {abierto && (
        <div id={idDetalle} className="tablero-detalle-contenido">
          {fila.excedeMaximo && (
            <p>
              <strong>Justificación del docente:</strong> {fila.justificacionExceso || "sin justificación registrada"}
            </p>
          )}
          {faltantes.length > 0 && (
            <div>
              <strong>Equipos con disponibilidad limitada:</strong>
              <ul>
                {faltantes.map((f) => (
                  <li key={f.equipoId || f.nombre}>
                    {f.nombre} <span className="tablero-cifras">(necesarias {f.necesarias}, libres {f.libres})</span>
                  </li>
                ))}
              </ul>
              <p className="tablero-cifras">Puedes aprobar la solicitud aunque no se cumpla la cantidad de equipos; queda a tu criterio.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function Tablero() {
  const { rolActual, reservas, espacios, equipos, practicas, actualizarEstadoReserva } = useApp();

  // Llegada desde una notificación: ?reserva=ID resalta un momento la fila y deja desplegado su detalle
  const { resaltado: reservaResaltada, destino: reservaDestino } = useResaltadoTemporal("reserva");

  const [reservaARechazar, setReservaARechazar] = useState(null);
  const [motivoRechazo, setMotivoRechazo] = useState("");
  const [errorRechazo, setErrorRechazo] = useState("");

  const confirmarRechazo = () => {
    if (!motivoRechazo.trim()) {
      setErrorRechazo("El motivo de rechazo es obligatorio.");
      return;
    }
    actualizarEstadoReserva(reservaARechazar.id, "rechazada", motivoRechazo.trim());
    setReservaARechazar(null);
    setMotivoRechazo("");
    setErrorRechazo("");
  };

  // Aprobación con observación opcional para el docente
  const [reservaAAprobar, setReservaAAprobar] = useState(null);
  const [observacionAprobacion, setObservacionAprobacion] = useState("");

  const [informarFaltantes, setInformarFaltantes] = useState(true);

  const abrirAprobacion = (fila) => {
    setObservacionAprobacion("");
    setInformarFaltantes(true);
    setReservaAAprobar(fila);
  };

  const cerrarAprobacion = () => {
    setReservaAAprobar(null);
    setObservacionAprobacion("");
    setInformarFaltantes(true);
  };

  const confirmarAprobacion = () => {
    const hayFaltantes = (reservaAAprobar.faltantesEquipos || []).length > 0;
    actualizarEstadoReserva(
      reservaAAprobar.id,
      "confirmada",
      "",
      observacionAprobacion.trim(),
      hayFaltantes ? informarFaltantes : true
    );
    cerrarAprobacion();
  };

  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [filtroRango, setFiltroRango] = useState("todas");
  const [busqueda, setBusqueda] = useState("");

  const hoyStr = hoyISO();
  const limite7dias = sumarDias(hoyStr, 7);

  const reservasHoy = reservas.filter((r) => r.fecha === hoyStr);
  const pendientes = reservas.filter((r) => r.estado === "pendiente");
  const espaciosDisponibles = espacios.filter((e) => e.estado === "disponible").length;
  const equiposDisponibles = equipos.filter((e) => e.estado === "disponible").length;
  const equiposFuera = equipos.filter((e) => e.estado === "fuera_de_servicio").length;

  // Estadísticas reales de asistencia y ausentismo por sesión individual (Ítem D6)
  let totalSesionesEvaluadas = 0;
  let totalNoAsistidas = 0;

  reservas.forEach((r) => {
    if (r.asistenciaPorFecha && typeof r.asistenciaPorFecha === "object" && Object.keys(r.asistenciaPorFecha).length > 0) {
      Object.values(r.asistenciaPorFecha).forEach((asis) => {
        if (asis === "asistio") {
          totalSesionesEvaluadas++;
        } else if (asis === "no_asistio") {
          totalSesionesEvaluadas++;
          totalNoAsistidas++;
        }
      });
    } else {
      if (r.asistencia === "asistio") {
        totalSesionesEvaluadas++;
      } else if (r.asistencia === "no_asistio" || r.liberadoPorAusencia) {
        totalSesionesEvaluadas++;
        totalNoAsistidas++;
      }
    }
  });

  const textoAusentismo = totalSesionesEvaluadas > 0
    ? `${Math.round((totalNoAsistidas / totalSesionesEvaluadas) * 100)}%`
    : "Sin datos";
  const detalleAusentismo = totalSesionesEvaluadas > 0
    ? `${totalNoAsistidas} de ${totalSesionesEvaluadas} sesión(es) liberada(s)`
    : "Sin sesiones registradas aún";

  // Filtros y ordenamiento cronológico para tabla completa (Ítem D5)
  const reservasFiltradas = reservas.filter((r) => {
    // 1. Filtro temporal
    if (filtroRango === "hoy") {
      if (r.fecha !== hoyStr) return false;
    } else if (filtroRango === "7dias") {
      if (r.fecha < hoyStr || r.fecha > limite7dias) return false;
    }

    // 2. Filtro de estado
    if (filtroEstado === "pendiente" && r.estado !== "pendiente") return false;
    if (filtroEstado === "confirmada" && r.estado !== "confirmada") return false;
    if (filtroEstado === "usada" && r.estado !== "usada") return false;
    if (filtroEstado === "cancelada" && !["cancelada", "rechazada", "no_asistio"].includes(r.estado)) return false;

    // 3. Búsqueda por texto
    if (busqueda.trim()) {
      const q = busqueda.trim().toLowerCase();
      const matchDocente = (r.docente || "").toLowerCase().includes(q) || (r.creadaPor || "").toLowerCase().includes(q);
      const matchId = (r.id || "").toLowerCase().includes(q);
      const practicaObj = practicas.find((p) => p.id === r.practica);
      const matchPractica = (practicaObj?.nombre || r.practica || "").toLowerCase().includes(q);
      const espacioObj = espacios.find((e) => e.id === r.espacio);
      const matchEspacio = (espacioObj?.nombre || r.espacio || "").toLowerCase().includes(q);
      if (!matchDocente && !matchId && !matchPractica && !matchEspacio) return false;
    }

    return true;
  });

  // Primero hoy y las próximas (más cercana arriba); después las pasadas (más reciente arriba)
  const reservasOrdenadas = [...reservasFiltradas].sort((a, b) => {
    const fA = `${a.fecha || ""}T${a.horaInicio || "00:00"}`;
    const fB = `${b.fecha || ""}T${b.horaInicio || "00:00"}`;
    const pasadaA = (a.fecha || "") < hoyStr;
    const pasadaB = (b.fecha || "") < hoyStr;
    if (pasadaA !== pasadaB) return pasadaA ? 1 : -1;
    return pasadaA ? fB.localeCompare(fA) : fA.localeCompare(fB);
  });

  const datosTabla = (() => {
    if (!reservaDestino) return reservasOrdenadas;
    const destacada = reservas.find((r) => r.id === reservaDestino);
    if (destacada && !reservasOrdenadas.some((r) => r.id === destacada.id)) {
      return [destacada, ...reservasOrdenadas];
    }
    return reservasOrdenadas;
  })();

  // Equipos ordenados por horas acumuladas de uso (Ítem 2 - A.4)
  const equiposMasUsados = [...equipos]
    .map((eq) => ({
      ...eq,
      horasCalculadas: eq.horasUso ?? calcularHorasUsoEquipo(eq.id, reservas)
    }))
    .sort((a, b) => b.horasCalculadas - a.horasCalculadas)
    .slice(0, 4);

  const columnasReservas = [
    {
      header: "Código / Práctica",
      render: (fila) => {
        const estMontaje = ESTADOS_MONTAJE[fila.estadoMontaje || "pendiente_montaje"] || ESTADOS_MONTAJE.pendiente_montaje;
        return (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <strong style={{ color: "var(--color-primario)" }}>#{fila.id}</strong>
              <span
                style={{
                  fontSize: "0.68rem",
                  fontWeight: 600,
                  padding: "0.1rem 0.35rem",
                  borderRadius: "10px",
                  color: estMontaje.color,
                  backgroundColor: estMontaje.bg,
                  border: `1px solid ${estMontaje.borde}`
                }}
              >
                {estMontaje.texto}
              </span>
            </div>
            <div style={{ fontSize: "0.85rem", color: "var(--texto-suave)" }}>
              {practicas.find((p) => p.id === fila.practica)?.nombre || fila.practica}
            </div>
          </div>
        );
      }
    },
    {
      header: "Espacio",
      render: (fila) => {
        const esp = espacios.find((e) => e.id === fila.espacio);
        return <span>{esp ? `${esp.nombre} (${esp.piso || ""})` : fila.espacio}</span>;
      }
    },
    {
      header: "Fecha y Horario",
      render: (fila) => (
        <div>
          <strong style={{ display: "block", fontSize: "0.85rem" }}>{formatearFecha(fila.fecha)}</strong>
          <span style={{ fontSize: "0.8rem", color: "var(--texto-suave)" }}>
            {fila.horaInicio} - {fila.horaFin}
          </span>
          {fila.tipo === "semestre" && (
            <div>
              <span className="reservar-badge-semestre" style={{ fontSize: "0.68rem" }}>
                Recurrente
              </span>
            </div>
          )}
        </div>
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
          <DetalleFila fila={fila} abiertoInicial={fila.id === reservaDestino} />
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
      render: (fila) => (
        <div>
          <EtiquetaEstado estado={fila.estado} />
          {fila.liberadoPorAusencia && (
            <div style={{ fontSize: "0.72rem", color: "#ef434d", fontWeight: 600, marginTop: "0.2rem" }}>
              Liberado (Inasistencia)
            </div>
          )}
          {fila.salidaBienes && (
            <div style={{ fontSize: "0.72rem", color: fila.salidaBienes.estado === "aprobada" ? "#026937" : "#ad6004", fontWeight: 600, marginTop: "0.2rem" }}>
              {fila.salidaBienes.estado === "aprobada" ? "Salida autorizada" : "Salida pendiente V.B."}
            </div>
          )}
        </div>
      )
    },
    {
      header: "Acción",
      align: "right",
      render: (fila) => {
        // Coordinación está en modo solo seguimiento (no ejecuta gestión operativa)
        if (rolActual === "Coordinación") {
          return (
            <span style={{ fontSize: "0.8rem", color: "var(--texto-suave)", fontStyle: "italic" }}>
              Solo seguimiento
            </span>
          );
        }

        // Regla de negocio crítica: Bloqueo de aprobación si salida de bienes no está aprobada (Ítem 5 - B.3)
        const salidaPendiente = fila.salidaBienes && fila.salidaBienes.estado !== "aprobada";

        return fila.estado === "pendiente" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem", alignItems: "flex-end" }}>
            <div style={{ display: "flex", gap: "0.35rem" }}>
              <Boton
                variante="primario"
                tamaño="sm"
                disabled={salidaPendiente}
                onClick={() => abrirAprobacion(fila)}
                title={
                  salidaPendiente
                    ? "Bloqueado: La salida de bienes requiere visto bueno formal de Inventarios y Vigilancia antes de aprobar la reserva."
                    : "Confirmar y autorizar reserva"
                }
              >
                Aprobar
              </Boton>
              <Boton
                variante="peligro"
                tamaño="sm"
                onClick={() => {
                  setReservaARechazar(fila);
                  setMotivoRechazo("");
                  setErrorRechazo("");
                }}
                title="Rechazar reserva"
              >
                Rechazar
              </Boton>
            </div>
            {salidaPendiente && (
              <span style={{ fontSize: "0.7rem", color: "#ad6004", fontWeight: 500, display: "flex", alignItems: "center", gap: "0.2rem" }}>
                <ShieldAlert size={12} /> Requiere V.B. salida
              </span>
            )}
          </div>
        ) : (
          <span style={{ fontSize: "0.8rem", color: "var(--texto-suave)" }}>Procesada</span>
        );
      }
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

      {/* Tarjetas métricas rápidas con ausentismo (Ítem 5 - B.2) */}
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
              <span className="metrica-detalle">18 espacios catalogados</span>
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
            <div className="metrica-icono-caja icono-rojo">
              <UserX size={24} />
            </div>
            <div>
              <span className="metrica-etiqueta">Ausentismo Semestral</span>
              <div className="metrica-valor">{textoAusentismo}</div>
              <span className="metrica-detalle">{detalleAusentismo}</span>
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
            subtitulo="Gestión de turnos de práctica, control de montaje y visto bueno de salida"
            accion={
              <Link to="/calendario" style={{ fontSize: "0.85rem", fontWeight: 500 }}>
                Ver cuadrícula completa →
              </Link>
            }
            padding="ninguno"
          >
            {/* Filtros D5 */}
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center", padding: "0.75rem 1rem", borderBottom: "1px solid var(--borde)" }}>
              {["todos", "pendiente", "confirmada", "usada", "cancelada"].map((e) => (
                <button key={e} type="button" className={`chip ${filtroEstado === e ? "activo" : ""}`} onClick={() => setFiltroEstado(e)}>
                  {e === "todos" ? "Todos" : e === "pendiente" ? "Pendientes" : e === "confirmada" ? "Confirmadas" : e === "usada" ? "Usadas" : "Canceladas"}
                </button>
              ))}
              <span style={{ width: "1px", height: "1.2rem", background: "var(--borde)" }} />
              {[["hoy", "Hoy"], ["7dias", "Próx. 7 días"], ["todas", "Todas"]].map(([v, l]) => (
                <button key={v} type="button" className={`chip ${filtroRango === v ? "activo" : ""}`} onClick={() => setFiltroRango(v)}>
                  {l}
                </button>
              ))}
              <span style={{ width: "1px", height: "1.2rem", background: "var(--borde)" }} />
              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flex: 1, minWidth: "160px" }}>
                <Search size={14} style={{ color: "var(--texto-suave)", flexShrink: 0 }} />
                <input
                  type="text"
                  placeholder="Buscar por docente, práctica, espacio…"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  style={{ border: "none", outline: "none", fontSize: "0.85rem", width: "100%", background: "transparent", color: "var(--texto)" }}
                />
              </div>
            </div>
            <Tabla
              columnas={columnasReservas}
              datos={datosTabla}
              claseFila={(f) => (f.id === reservaResaltada ? "tabla-fila-resaltada" : "")}
              mensajeVacio="No hay reservas que coincidan con los filtros aplicados."
            />
          </Tarjeta>
        </div>

        {/* Panel lateral de equipos en horas de uso (Ítem 2 - A.4) */}
        <div className="tablero-col-lateral">
          <Tarjeta
            titulo="Equipos más Utilizados"
            subtitulo="Horas acumuladas de simulación médica"
          >
            <div className="lista-equipos-uso">
              {equiposMasUsados.map((eq) => (
                <div key={eq.id} className="item-equipo-uso">
                  <div className="equipo-info">
                    <span className="equipo-nombre">{eq.nombre}</span>
                    {eq.numeroInventario && eq.numeroInventario !== "N/A" && (
                      <span className="equipo-serial">
                        Placa: {eq.numeroInventario}
                      </span>
                    )}
                  </div>
                  <div className="equipo-usos-badge" title={`${eq.horasCalculadas} horas acumuladas`}>
                    <Clock size={13} />
                    <span>{eq.horasCalculadas} h</span>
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
              <li>Salida de equipos fuera de sede exige formato <strong>VA-SL-FO-010</strong> y visto bueno institucional.</li>
            </ul>
          </Tarjeta>
        </div>
      </div>

      {/* Modal para solicitar motivo al rechazar desde el Tablero */}
      <Modal
        estaAbierto={Boolean(reservaARechazar)}
        onCerrar={() => {
          setReservaARechazar(null);
          setMotivoRechazo("");
          setErrorRechazo("");
        }}
        titulo="Rechazar Solicitud de Reserva"
        acciones={
          <>
            <Boton
              variante="secundario"
              onClick={() => {
                setReservaARechazar(null);
                setMotivoRechazo("");
                setErrorRechazo("");
              }}
            >
              Cancelar
            </Boton>
            <Boton
              variante="peligro"
              disabled={!motivoRechazo.trim()}
              onClick={confirmarRechazo}
            >
              Confirmar rechazo
            </Boton>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--texto)" }}>
            Indica el motivo obligatorio por el cual se rechaza esta solicitud. Esta justificación quedará registrada en el historial y será visible para el solicitante.
          </p>
          {reservaARechazar && (
            <div
              style={{
                backgroundColor: "var(--fondo-suave)",
                padding: "0.75rem",
                borderRadius: "var(--radio-md)",
                fontSize: "0.85rem",
                lineHeight: "1.4"
              }}
            >
              <strong>Reserva:</strong> #{reservaARechazar.id}
              <br />
              <strong>Docente:</strong> {reservaARechazar.docente}
              <br />
              <strong>Fecha:</strong> {reservaARechazar.fecha} ({reservaARechazar.horaInicio} - {reservaARechazar.horaFin})
            </div>
          )}
          <CampoFormulario
            label="Motivo del rechazo"
            nombre="motivoRechazo"
            tipo="textarea"
            requerido
            filas={3}
            valor={motivoRechazo}
            onChange={(e) => {
              setMotivoRechazo(e.target.value);
              if (errorRechazo) setErrorRechazo("");
            }}
            error={errorRechazo}
            placeholder="Describe detalladamente el motivo de rechazo..."
          />
        </div>
      </Modal>

      {/* Modal para aprobar con observación opcional para el docente */}
      <Modal
        estaAbierto={Boolean(reservaAAprobar)}
        onCerrar={cerrarAprobacion}
        titulo="Aprobar Solicitud de Reserva"
        acciones={
          <>
            <Boton variante="secundario" onClick={cerrarAprobacion}>
              Cancelar
            </Boton>
            <Boton variante="primario" onClick={confirmarAprobacion}>
              Confirmar aprobación
            </Boton>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {reservaAAprobar && (
            <div className="tablero-aprobacion-resumen">
              <strong>Reserva:</strong> #{reservaAAprobar.id}
              <br />
              <strong>Docente:</strong> {reservaAAprobar.docente}
              <br />
              <strong>Fecha:</strong> {reservaAAprobar.fecha} ({reservaAAprobar.horaInicio} - {reservaAAprobar.horaFin})
              {reservaAAprobar.excedeMaximo && (
                <>
                  <br />
                  <strong>Excede el cupo:</strong> {reservaAAprobar.justificacionExceso || "sin justificación registrada"}
                </>
              )}
            </div>
          )}
          {rolActual === "Técnico" && reservaAAprobar?.faltantesEquipos?.length > 0 && (
            <div className="tablero-aprobacion-faltantes">
              <strong>Equipos con disponibilidad limitada:</strong>
              <ul>
                {reservaAAprobar.faltantesEquipos.map((f) => (
                  <li key={f.equipoId || f.nombre}>
                    {f.nombre} <span className="tablero-cifras">(necesarias {f.necesarias}, libres {f.libres})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {reservaAAprobar?.faltantesEquipos?.length > 0 && (
            <label className="tablero-casilla-informar">
              <input
                type="checkbox"
                checked={informarFaltantes}
                onChange={(e) => setInformarFaltantes(e.target.checked)}
              />
              <span>Informar al docente sobre los equipos con disponibilidad limitada</span>
            </label>
          )}
          <CampoFormulario
            label="Indicaciones para el docente"
            nombre="observacionAprobacion"
            tipo="textarea"
            filas={4}
            maxLength={500}
            valor={observacionAprobacion}
            onChange={(e) => setObservacionAprobacion(e.target.value)}
            placeholder="Ej. Comparte los equipos entre estaciones o trae el material adicional X"
            ayuda="Opcional. Llegará al docente en la notificación, en el correo y en su reserva."
          />
        </div>
      </Modal>
    </div>
  );
}
