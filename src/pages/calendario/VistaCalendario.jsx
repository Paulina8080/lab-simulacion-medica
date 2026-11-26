import React, { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  ExternalLink,
  CalendarCheck2,
  Layers,
  CheckCircle2,
  XCircle,
  Clock,
  Download,
  FileText,
  Users
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { useNotificaciones } from "../../context/NotificacionesContext";
import Tarjeta from "../../components/Tarjeta";
import Boton from "../../components/Boton";
import EtiquetaEstado from "../../components/EtiquetaEstado";
import Modal from "../../components/Modal";
import { formatearFecha, horaAMinutos } from "../../utils/estado";
import { formatoFechaHora } from "../../utils/fechas";
import { fechasDe } from "../../utils/reglasReserva";
import { estadoDeSesion } from "../../utils/sesiones";
import { observacionParaDocente } from "../../utils/alertas";
import {
  ESTADOS_MONTAJE,
  ORDEN_MONTAJE,
  siguienteEstadoMontaje,
  generarPDFSalidaBienes
} from "../../utils/trazabilidad";

export const FECHA_REFERENCIA = "2026-11-10";

const FRANJAS = ["06:00", "07:00", "08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"];
const INACTIVAS = ["cancelada", "rechazada"];

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const aFecha = (s) => {
  const [a, m, d] = s.split("-").map(Number);
  return new Date(a, m - 1, d);
};
const sumar = (s, dias) => {
  const d = aFecha(s);
  d.setDate(d.getDate() + dias);
  return iso(d);
};

// Lunes a sábado de la semana que contiene la fecha
function diasSemana(fecha) {
  const d = aFecha(fecha);
  const lunes = sumar(fecha, -((d.getDay() + 6) % 7));
  return Array.from({ length: 6 }, (_, i) => sumar(lunes, i));
}

const textoCorto = (s, opciones) => aFecha(s).toLocaleDateString("es-CO", opciones);

export default function VistaCalendario({ pantallaCompleta = false }) {
  const {
    espacios,
    reservas,
    practicas,
    equipos,
    rolActual,
    actualizarMontajeReserva,
    registrarAsistenciaReserva
  } = useApp();
  const { relojSimulado } = useNotificaciones();

  const puedeEditarOperacion = rolActual === "Técnico";

  const [searchParams] = useSearchParams();
  const fechaParam = searchParams.get("fecha");
  const [fecha, setFecha] = useState(/^\d{4}-\d{2}-\d{2}$/.test(fechaParam || "") ? fechaParam : FECHA_REFERENCIA);
  const [vista, setVista] = useState(pantallaCompleta ? "semana" : "dia");
  const [espacioFiltro, setEspacioFiltro] = useState("todos");
  const [filtroMontajesPendientes, setFiltroMontajesPendientes] = useState(false);
  const [reservaModal, setReservaModal] = useState(null);

  // Llegada desde una notificación: ?reserva=ID abre el modal de esa reserva en su fecha
  const ubicacion = useLocation();
  const reservaParam = searchParams.get("reserva");
  useEffect(() => {
    if (!reservaParam) return;
    const res = reservas.find((r) => r.id === reservaParam);
    if (!res) return; // no existe o no es visible: se muestra el calendario normal
    const dia = /^\d{4}-\d{2}-\d{2}$/.test(fechaParam || "") ? fechaParam : fechasDe(res)[0] || res.fecha;
    setFecha(dia);
    setReservaModal({ ...res, fechaSesion: dia });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reservaParam, fechaParam, ubicacion.key]);

  const espaciosVisibles = espacioFiltro === "todos" ? espacios : espacios.filter((e) => e.id === espacioFiltro);
  const activas = reservas.filter((r) => !INACTIVAS.includes(r.estado));

  const delDia = (dia) =>
    activas
      .filter((r) => {
        const matchFecha = fechasDe(r).includes(dia);
        const matchEspacio = espaciosVisibles.some((e) => e.id === r.espacio);
        if (!matchFecha || !matchEspacio) return false;
        if (filtroMontajesPendientes) {
          return r.estadoMontaje !== "montaje_terminado" && r.estadoMontaje !== "desmontado";
        }
        return true;
      })
      .map((r) => ({ ...r, estado: estadoDeSesion(r, dia) }))
      .filter((r) => !INACTIVAS.includes(r.estado));

  const semana = diasSemana(fecha);
  const paso = vista === "semana" ? 7 : 1;
  const etiqueta = vista === "semana"
    ? `${textoCorto(semana[0], { day: "numeric", month: "short" })} – ${textoCorto(semana[5], { day: "numeric", month: "short", year: "numeric" })}`
    : formatearFecha(fecha);

  const nombrePractica = (id) => practicas.find((p) => p.id === id)?.nombre || id;

  const abrirPantalla = () => window.open("/pantalla/calendario", "calendario-laboratorio", "noopener");

  // Mantener reserva seleccionada sincronizada con los cambios de estado en tiempo real
  const reservaBaseModal = reservaModal
    ? reservas.find((r) => r.id === reservaModal.id) || reservaModal
    : null;
  const fechaSesionModal = reservaModal?.fechaSesion || reservaBaseModal?.fecha || null;
  const reservaModalActual = reservaBaseModal
    ? {
        ...reservaBaseModal,
        estado: estadoDeSesion(reservaBaseModal, fechaSesionModal),
        asistencia:
          reservaBaseModal.asistenciaPorFecha?.[fechaSesionModal] ??
          (reservaBaseModal.fechasSemestre?.length > 1 ? null : reservaBaseModal.asistencia)
      }
    : null;

  // Validación de inicio de sesión según reloj simulado para habilitar asistencia
  const inicioSesion = reservaModalActual && fechaSesionModal
    ? new Date(`${fechaSesionModal}T${reservaModalActual.horaInicio}:00`)
    : null;
  const fechaHoraActual = new Date(relojSimulado);
  const sesionIniciada = Boolean(
    inicioSesion &&
    !isNaN(inicioSesion.getTime()) &&
    !isNaN(fechaHoraActual.getTime()) &&
    fechaHoraActual >= inicioSesion
  );

  return (
    <div className={`calendario-pagina ${pantallaCompleta ? "modo-pantalla" : ""}`}>
      <div className="calendario-header">
        {!pantallaCompleta && (
          <div>
            <h2>Calendario de Espacios</h2>
            <p className="texto-suave">Disponibilidad, reservas, trazabilidad de montaje y asistencia</p>
          </div>
        )}

        <div className="calendario-controles-barra">
          <div className="selector-vista-grupo">
            <button type="button" className={`btn-vista ${vista === "dia" ? "activo" : ""}`} onClick={() => setVista("dia")}>Día</button>
            <button type="button" className={`btn-vista ${vista === "semana" ? "activo" : ""}`} onClick={() => setVista("semana")}>Semana</button>
          </div>

          <div className="navegacion-fecha">
            <button type="button" className="btn-fecha-flecha" onClick={() => setFecha(sumar(fecha, -paso))} aria-label={vista === "semana" ? "Semana anterior" : "Día anterior"}>
              <ChevronLeft size={18} />
            </button>
            <span className={`fecha-actual-etiqueta ${vista === "semana" ? "sin-mayusculas" : ""}`}>{etiqueta}</span>
            <button type="button" className="btn-fecha-flecha" onClick={() => setFecha(sumar(fecha, paso))} aria-label={vista === "semana" ? "Semana siguiente" : "Día siguiente"}>
              <ChevronRight size={18} />
            </button>
          </div>

          <button type="button" className="btn-hoy" onClick={() => setFecha(FECHA_REFERENCIA)}>
            <CalendarCheck2 size={15} /> Hoy
          </button>

          <button
            type="button"
            className={`btn-filtro-montajes ${filtroMontajesPendientes ? "activo" : ""}`}
            onClick={() => setFiltroMontajesPendientes((prev) => !prev)}
            title="Filtrar reservas con montaje pendiente o en curso"
          >
            <Layers size={15} /> Montajes pendientes hoy
          </button>

          <div className="filtro-espacio-caja">
            <Filter size={16} className="icono-filtro" />
            <select value={espacioFiltro} onChange={(e) => setEspacioFiltro(e.target.value)} className="select-filtro-espacio">
              <option value="todos">Todos los espacios (18)</option>
              {espacios.map((esp) => (
                <option key={esp.id} value={esp.id}>{esp.nombre} {esp.piso ? `(${esp.piso})` : ""}</option>
              ))}
            </select>
          </div>

          {!pantallaCompleta && (
            <Boton variante="secundario" tamaño="sm" icono={ExternalLink} onClick={abrirPantalla} title="Abrir el calendario solo en otra pestaña">
              Abrir en pantalla aparte
            </Boton>
          )}
        </div>
      </div>

      <div className="calendario-leyenda">
        <span className="leyenda-titulo">Convenciones:</span>
        <div className="leyenda-item"><span className="leyenda-muestra muestra-disponible" /><span>Disponible</span></div>
        <div className="leyenda-item"><span className="leyenda-muestra muestra-reservado" /><span>Reservado (pendiente)</span></div>
        <div className="leyenda-item"><span className="leyenda-muestra muestra-ocupado" /><span>Ocupado (confirmado)</span></div>
        <div className="leyenda-item"><span className="leyenda-muestra muestra-mantenimiento" /><span>Mantenimiento / bloqueado</span></div>
        <div className="leyenda-item" style={{ marginLeft: "1rem" }}>
          <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--texto-suave)" }}>Semáforo de montaje:</span>
          <span className="badge-montaje" style={{ color: ESTADOS_MONTAJE.pendiente_montaje.color, backgroundColor: ESTADOS_MONTAJE.pendiente_montaje.bg, borderColor: ESTADOS_MONTAJE.pendiente_montaje.borde, marginLeft: "0.35rem" }}>
            <span className="dot-montaje" style={{ backgroundColor: ESTADOS_MONTAJE.pendiente_montaje.color }} /> Pendiente
          </span>
          <span className="badge-montaje" style={{ color: ESTADOS_MONTAJE.en_montaje.color, backgroundColor: ESTADOS_MONTAJE.en_montaje.bg, borderColor: ESTADOS_MONTAJE.en_montaje.borde, marginLeft: "0.35rem" }}>
            <span className="dot-montaje" style={{ backgroundColor: ESTADOS_MONTAJE.en_montaje.color }} /> En montaje
          </span>
          <span className="badge-montaje" style={{ color: ESTADOS_MONTAJE.montaje_terminado.color, backgroundColor: ESTADOS_MONTAJE.montaje_terminado.bg, borderColor: ESTADOS_MONTAJE.montaje_terminado.borde, marginLeft: "0.35rem" }}>
            <span className="dot-montaje" style={{ backgroundColor: ESTADOS_MONTAJE.montaje_terminado.color }} /> Terminado
          </span>
        </div>
      </div>

      {vista === "dia" ? (
        <Tarjeta padding="ninguno" className="tarjeta-grilla-calendario">
          <GrillaDia
            espacios={espaciosVisibles}
            reservas={delDia(fecha)}
            nombrePractica={nombrePractica}
            onSeleccionar={(r) => setReservaModal({ ...r, fechaSesion: fecha })}
          />
        </Tarjeta>
      ) : (
        <div className="semana-bloques">
          {semana.map((dia) => {
            const lista = delDia(dia);
            const esHoy = dia === FECHA_REFERENCIA;
            return (
              <section key={dia} className={`bloque-dia ${esHoy ? "es-hoy" : ""}`}>
                <header className="bloque-dia-cabecera">
                  <div className="bloque-dia-fecha">
                    <span className="bloque-dia-num">{aFecha(dia).getDate()}</span>
                    <div>
                      <strong>{textoCorto(dia, { weekday: "long" })}</strong>
                      <span>{textoCorto(dia, { month: "long", year: "numeric" })}</span>
                    </div>
                    {esHoy && <span className="tag-hoy">Hoy</span>}
                  </div>
                  <div className="bloque-dia-resumen">
                    {lista.length === 0 ? (
                      <span className="texto-suave">Sin reservas • todos los espacios disponibles</span>
                    ) : (
                      <>
                        <span><strong>{lista.length}</strong> reserva{lista.length === 1 ? "" : "s"}</span>
                        <span className="resumen-pendientes">{lista.filter((r) => r.estado === "pendiente").length} pendientes</span>
                        <button type="button" className="enlace-ver-dia" onClick={() => { setFecha(dia); setVista("dia"); }}>Ver día</button>
                      </>
                    )}
                  </div>
                </header>
                {lista.length > 0 && (
                  <GrillaDia
                    espacios={espaciosVisibles}
                    reservas={lista}
                    nombrePractica={nombrePractica}
                    onSeleccionar={(r) => setReservaModal({ ...r, fechaSesion: dia })}
                    compacta
                  />
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Modal de Detalle con Gestión de Trazabilidad, Montaje, Asistencia y PDF */}
      <Modal
        estaAbierto={Boolean(reservaModalActual)}
        onCerrar={() => setReservaModal(null)}
        titulo={`Detalles de la reserva #${reservaModalActual?.id}`}
        acciones={<Boton variante="secundario" onClick={() => setReservaModal(null)}>Cerrar</Boton>}
      >
        {reservaModalActual && (
          <div className="modal-detalle-reserva">
            <div className="detalle-campo">
              <span className="detalle-etiqueta">Práctica</span>
              <strong>{nombrePractica(reservaModalActual.practica)}</strong>
            </div>
            <div className="detalle-campo">
              <span className="detalle-etiqueta">Espacio</span>
              <span>{espacios.find((e) => e.id === reservaModalActual.espacio)?.nombre || reservaModalActual.espacio}</span>
            </div>
            <div className="detalle-campo">
              <span className="detalle-etiqueta">Horario</span>
              <span>{formatearFecha(fechaSesionModal)} | {reservaModalActual.horaInicio} a {reservaModalActual.horaFin}</span>
            </div>
            <div className="detalle-campo">
              <span className="detalle-etiqueta">Docente</span>
              <span>{reservaModalActual.docente}</span>
            </div>
            <div className="detalle-campo">
              <span className="detalle-etiqueta">Estudiantes y programa</span>
              <span>{reservaModalActual.estudiantes} estudiantes • {reservaModalActual.programa}</span>
            </div>
            {reservaModalActual.excedeMaximo && (
              <div className="detalle-campo detalle-exceso-cupo">
                <span className="detalle-etiqueta">
                  <Users size={13} /> Excede el cupo estándar de la práctica
                </span>
                <span>{reservaModalActual.justificacionExceso || "Sin justificación registrada"}</span>
              </div>
            )}
            {(() => {
              const obsLab = observacionParaDocente(reservaModalActual);
              if (!obsLab.indicaciones && obsLab.equipos.length === 0) return null;
              return (
                <div className="detalle-campo detalle-observacion-tecnico">
                  <span className="detalle-etiqueta">
                    <FileText size={13} /> Observación del laboratorio
                  </span>
                  {obsLab.equipos.length > 0 && (
                    <span>Equipos con disponibilidad limitada: {obsLab.equipos.join(", ")}.</span>
                  )}
                  {obsLab.indicaciones && <span>Indicaciones: {obsLab.indicaciones}</span>}
                </div>
              );
            })()}
            <div className="detalle-campo">
              <span className="detalle-etiqueta">Solicitud</span>
              <span>{formatoFechaHora(reservaModalActual.fechaSolicitud)} por {reservaModalActual.creadaPor || reservaModalActual.docente}</span>
            </div>
            {reservaModalActual.fechaAprobacion && (
              <div className="detalle-campo">
                <span className="detalle-etiqueta">Aprobación</span>
                <span>{formatoFechaHora(reservaModalActual.fechaAprobacion)} por {reservaModalActual.aprobadaPor}</span>
              </div>
            )}
            <div className="detalle-campo">
              <span className="detalle-etiqueta">Estado de la reserva</span>
              <div>
                <EtiquetaEstado estado={reservaModalActual.estado} />
                {reservaModalActual.liberadoPorAusencia && (
                  <span className="badge-asistencia badge-no-asistio" style={{ marginLeft: "0.5rem" }}>
                    Liberado por inasistencia
                  </span>
                )}
              </div>
            </div>

            {/* SECCIÓN B.1: ESTADO DE MONTAJE (SEMÁFORO) */}
            <div className="modal-seccion-trazabilidad">
              <div className="modal-seccion-titulo">
                <Layers size={16} /> Estado del Montaje de Equipos
              </div>
              <div className="montaje-controles-fila">
                {ORDEN_MONTAJE.map((estKey) => {
                  const estInfo = ESTADOS_MONTAJE[estKey];
                  const esActual = (reservaModalActual.estadoMontaje || "pendiente_montaje") === estKey;
                  return (
                    <button
                      key={estKey}
                      type="button"
                      className={`btn-estado-montaje ${esActual ? "seleccionado" : ""}`}
                      style={{
                        borderColor: esActual ? estInfo.borde : "var(--borde)",
                        backgroundColor: esActual ? estInfo.bg : "#ffffff",
                        color: esActual ? estInfo.color : "var(--texto)",
                        cursor: puedeEditarOperacion ? "pointer" : "default",
                        opacity: puedeEditarOperacion || esActual ? 1 : 0.5
                      }}
                      disabled={!puedeEditarOperacion}
                      onClick={() => puedeEditarOperacion && actualizarMontajeReserva(reservaModalActual.id, estKey)}
                      title={puedeEditarOperacion ? `Cambiar estado de montaje a ${estInfo.texto}` : "Solo Técnico puede modificar el montaje"}
                    >
                      <span className="dot-montaje" style={{ backgroundColor: estInfo.color }} />
                      <span>{estInfo.texto}</span>
                    </button>
                  );
                })}
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--texto-suave)" }}>
                {puedeEditarOperacion
                  ? "Haz clic en cualquier fase para avanzar o retroceder el estado del montaje."
                  : "Solo el rol Técnico puede modificar el estado del montaje (modo lectura)."}
              </div>
            </div>

            {/* SECCIÓN B.2: REGISTRO DE ASISTENCIA Y LIBERACIÓN */}
            <div className="modal-seccion-trazabilidad">
              <div className="modal-seccion-titulo">
                <Clock size={16} /> Registro de Asistencia
              </div>
              <div className="asistencia-controles-fila">
                <button
                  type="button"
                  className={`btn-estado-montaje ${reservaModalActual.asistencia === "asistio" ? "seleccionado" : ""}`}
                  style={{
                    borderColor: reservaModalActual.asistencia === "asistio" ? "#43b649" : "var(--borde)",
                    backgroundColor: reservaModalActual.asistencia === "asistio" ? "rgba(67, 182, 73, 0.15)" : "#ffffff",
                    color: reservaModalActual.asistencia === "asistio" ? "#026937" : "var(--texto)",
                    opacity: puedeEditarOperacion && sesionIniciada ? 1 : 0.6,
                    cursor: puedeEditarOperacion && sesionIniciada ? "pointer" : "not-allowed"
                  }}
                  disabled={!puedeEditarOperacion || !sesionIniciada}
                  onClick={() => puedeEditarOperacion && registrarAsistenciaReserva(reservaModalActual.id, "asistio", fechaSesionModal)}
                  title={!puedeEditarOperacion ? "Solo Técnico puede registrar asistencia" : ""}
                >
                  <CheckCircle2 size={15} style={{ color: "#43b649" }} />
                  <strong>Asistió</strong>
                </button>

                <button
                  type="button"
                  className={`btn-estado-montaje ${reservaModalActual.asistencia === "no_asistio" ? "seleccionado" : ""}`}
                  style={{
                    borderColor: reservaModalActual.asistencia === "no_asistio" ? "#ef434d" : "var(--borde)",
                    backgroundColor: reservaModalActual.asistencia === "no_asistio" ? "rgba(239, 67, 77, 0.15)" : "#ffffff",
                    color: reservaModalActual.asistencia === "no_asistio" ? "#ef434d" : "var(--texto)",
                    opacity: puedeEditarOperacion && sesionIniciada ? 1 : 0.6,
                    cursor: puedeEditarOperacion && sesionIniciada ? "pointer" : "not-allowed"
                  }}
                  disabled={!puedeEditarOperacion || !sesionIniciada}
                  onClick={() => puedeEditarOperacion && registrarAsistenciaReserva(reservaModalActual.id, "no_asistio", fechaSesionModal)}
                  title={!puedeEditarOperacion ? "Solo Técnico puede registrar asistencia" : ""}
                >
                  <XCircle size={15} style={{ color: "#ef434d" }} />
                  <strong>No asistió (Liberar espacio)</strong>
                </button>
              </div>

              {!puedeEditarOperacion ? (
                <div style={{ fontSize: "0.75rem", color: "var(--texto-suave)", marginTop: "0.35rem" }}>
                  Solo el rol Técnico puede registrar asistencia (modo lectura).
                </div>
              ) : !sesionIniciada ? (
                <div className="aviso-reloj-deshabilitado">
                  El registro de asistencia se habilitará al iniciar la sesión ({reservaModalActual.horaInicio}).
                  <br />
                  <span style={{ fontSize: "0.72rem" }}>
                    Hora simulada del sistema: {relojSimulado ? relojSimulado.slice(11, 16) : "06:00"}.
                  </span>
                </div>
              ) : reservaModalActual.asistencia === "no_asistio" ? (
                <div style={{ fontSize: "0.75rem", color: "#ef434d", fontWeight: 500 }}>
                  Espacio liberado y disponible para reasignación o uso espontáneo. Registro de ausentismo contabilizado.
                </div>
              ) : null}
            </div>

            {/* SECCIÓN B.3: SALIDA DE BIENES Y PDF OFICIAL VA-SL-FO-010 */}
            {(reservaModalActual.salidaBienes || reservaModalActual.salidaDeBienes) && (
              <div className="modal-seccion-trazabilidad">
                <div className="modal-seccion-titulo">
                  <FileText size={16} /> Salida Externa de Bienes (VA-SL-FO-010)
                </div>
                <div className="salida-bienes-info-caja">
                  <div>
                    <strong>Destino:</strong> {reservaModalActual.salidaBienes?.destino || "Práctica extramural"}
                  </div>
                  <div>
                    <strong>Responsable:</strong> {reservaModalActual.salidaBienes?.responsable || reservaModalActual.docente}
                  </div>
                  <div>
                    <strong>Estado visto bueno:</strong>{" "}
                    <span style={{
                      fontWeight: 600,
                      color: reservaModalActual.salidaBienes?.estado === "aprobada" ? "#026937" : "#ad6004"
                    }}>
                      {reservaModalActual.salidaBienes?.estado === "aprobada"
                        ? "Aprobado por Inventarios y Vigilancia"
                        : "Pendiente de visto bueno institucional"}
                    </span>
                  </div>
                </div>
                <Boton
                  variante="primario"
                  tamaño="sm"
                  icono={Download}
                  onClick={() => generarPDFSalidaBienes(reservaModalActual, equipos, espacios)}
                >
                  Descargar autorización salida (PDF VA-SL-FO-010)
                </Boton>
              </div>
            )}

            {reservaModalActual.observaciones && (
              <div className="detalle-campo">
                <span className="detalle-etiqueta">Observaciones</span>
                <p className="detalle-observacion">{reservaModalActual.observaciones}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function GrillaDia({ espacios, reservas, nombrePractica, onSeleccionar, compacta = false }) {
  // Primera franja visible de cada reserva y cuántas franjas ocupa
  const ubicar = (r) => {
    const ini = horaAMinutos(r.horaInicio);
    const fin = horaAMinutos(r.horaFin);
    const indices = FRANJAS.map((f, i) => [horaAMinutos(f), i]).filter(([m]) => m + 60 > ini && m < fin).map(([, i]) => i);
    return { inicio: indices[0], filas: indices.length };
  };

  const mapa = {};
  reservas.forEach((r) => {
    const { inicio, filas } = ubicar(r);
    if (inicio === undefined) return;
    for (let i = 0; i < filas; i++) mapa[`${r.espacio}|${inicio + i}`] = i === 0 ? { r, filas } : "cubierta";
  });

  return (
    <div className="calendario-grilla-contenedor">
      <table className={`tabla-calendario ${compacta ? "compacta" : ""}`}>
        <thead>
          <tr>
            <th className="col-hora-th">Hora</th>
            {espacios.map((esp) => (
              <th key={esp.id} className="col-espacio-th">
                <div className="espacio-th-nombre">{esp.nombre}</div>
                <div className="espacio-th-detalles">
                  <span>Cap: {esp.capacidad} est.</span>
                  {esp.piso && <span style={{ marginLeft: "0.25rem", color: "var(--texto-suave)" }}>• {esp.piso}</span>}
                  {esp.ruidoso && <span className="tag-ruidoso">Ruidoso</span>}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {FRANJAS.map((hora, i) => (
            <tr key={hora} className="fila-horario">
              <td className="celda-hora"><span className="texto-hora">{hora}</span></td>
              {espacios.map((esp) => {
                const celda = mapa[`${esp.id}|${i}`];
                if (celda === "cubierta") return null;
                if (!celda) {
                  return (
                    <td key={esp.id} className={`celda-slot ${esp.estado === "mantenimiento" ? "slot-mantenimiento" : "slot-libre"}`}>
                      {!compacta && <span className="indicador-libre">Libre</span>}
                    </td>
                  );
                }
                const { r, filas } = celda;
                const esNoAsistio = r.asistencia === "no_asistio" || r.liberadoPorAusencia;
                const estadoMontajeInfo = ESTADOS_MONTAJE[r.estadoMontaje || "pendiente_montaje"] || ESTADOS_MONTAJE.pendiente_montaje;

                return (
                  <td
                    key={esp.id}
                    rowSpan={filas}
                    className={`celda-slot celda-con-bloque slot-${r.estado} ${esNoAsistio ? "slot-liberado-ausencia" : ""}`}
                    onClick={() => onSeleccionar(r)}
                  >
                    <div className="bloque-reserva">
                      <div className="bloque-titulo"><strong>{nombrePractica(r.practica)}</strong></div>
                      <div className="bloque-profesor">{r.docente}</div>
                      <div className="bloque-horas">
                        {r.horaInicio} – {r.horaFin} • {r.estudiantes} est.
                        {r.excedeMaximo && (
                          <span
                            className="bloque-exceso-cupo"
                            title={`Excede el cupo estándar de la práctica${r.justificacionExceso ? `: ${r.justificacionExceso}` : ""}`}
                            aria-label="Excede el cupo estándar de la práctica"
                          >
                            <Users size={11} />
                          </span>
                        )}
                      </div>

                      {/* Semáforo de montaje */}
                      <div
                        className="badge-montaje"
                        style={{
                          color: estadoMontajeInfo.color,
                          backgroundColor: estadoMontajeInfo.bg,
                          borderColor: estadoMontajeInfo.borde
                        }}
                        title={`Montaje: ${estadoMontajeInfo.texto}`}
                      >
                        <span className="dot-montaje" style={{ backgroundColor: estadoMontajeInfo.color }} />
                        <span>{estadoMontajeInfo.texto}</span>
                      </div>

                      {/* Estado de asistencia o liberación */}
                      {esNoAsistio ? (
                        <span className="badge-asistencia badge-no-asistio">
                          Liberado, no asistió
                        </span>
                      ) : r.asistencia === "asistio" ? (
                        <span className="badge-asistencia badge-asistio">
                          ✓ Asistió
                        </span>
                      ) : null}

                      <EtiquetaEstado estado={r.estado} mostrarIcono={false} />
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
