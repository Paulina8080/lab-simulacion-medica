import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Filter, ExternalLink, CalendarCheck2 } from "lucide-react";
import { useApp } from "../../context/AppContext";
import Tarjeta from "../../components/Tarjeta";
import Boton from "../../components/Boton";
import EtiquetaEstado from "../../components/EtiquetaEstado";
import Modal from "../../components/Modal";
import { formatearFecha, horaAMinutos } from "../../utils/estado";
import { formatoFechaHora } from "../../utils/fechas";
import { fechasDe } from "../../utils/reglasReserva";

export const FECHA_REFERENCIA = "2026-10-27";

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
  const { espacios, reservas, practicas } = useApp();

  const [searchParams] = useSearchParams();
  const fechaParam = searchParams.get("fecha");
  const [fecha, setFecha] = useState(/^\d{4}-\d{2}-\d{2}$/.test(fechaParam || "") ? fechaParam : FECHA_REFERENCIA);
  const [vista, setVista] = useState(pantallaCompleta ? "semana" : "dia");
  const [espacioFiltro, setEspacioFiltro] = useState("todos");
  const [reservaModal, setReservaModal] = useState(null);

  const espaciosVisibles = espacioFiltro === "todos" ? espacios : espacios.filter((e) => e.id === espacioFiltro);
  const activas = reservas.filter((r) => !INACTIVAS.includes(r.estado));
  const delDia = (dia) => activas.filter((r) => fechasDe(r).includes(dia) && espaciosVisibles.some((e) => e.id === r.espacio));

  const semana = diasSemana(fecha);
  const paso = vista === "semana" ? 7 : 1;
  const etiqueta = vista === "semana"
    ? `${textoCorto(semana[0], { day: "numeric", month: "short" })} – ${textoCorto(semana[5], { day: "numeric", month: "short", year: "numeric" })}`
    : formatearFecha(fecha);

  const nombrePractica = (id) => practicas.find((p) => p.id === id)?.nombre || id;

  const abrirPantalla = () => window.open("/pantalla/calendario", "calendario-laboratorio", "noopener");

  return (
    <div className={`calendario-pagina ${pantallaCompleta ? "modo-pantalla" : ""}`}>
      <div className="calendario-header">
        {!pantallaCompleta && (
          <div>
            <h2>Calendario de Espacios</h2>
            <p className="texto-suave">Disponibilidad, reservas y franjas de montaje por espacio</p>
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

          <div className="filtro-espacio-caja">
            <Filter size={16} className="icono-filtro" />
            <select value={espacioFiltro} onChange={(e) => setEspacioFiltro(e.target.value)} className="select-filtro-espacio">
              <option value="todos">Todos los espacios</option>
              {espacios.map((esp) => (
                <option key={esp.id} value={esp.id}>{esp.nombre}</option>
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
      </div>

      {vista === "dia" ? (
        <Tarjeta padding="ninguno" className="tarjeta-grilla-calendario">
          <GrillaDia espacios={espaciosVisibles} reservas={delDia(fecha)} nombrePractica={nombrePractica} onSeleccionar={setReservaModal} />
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
                  <GrillaDia espacios={espaciosVisibles} reservas={lista} nombrePractica={nombrePractica} onSeleccionar={setReservaModal} compacta />
                )}
              </section>
            );
          })}
        </div>
      )}

      <Modal
        estaAbierto={Boolean(reservaModal)}
        onCerrar={() => setReservaModal(null)}
        titulo={`Detalles de la reserva #${reservaModal?.id}`}
        acciones={<Boton variante="secundario" onClick={() => setReservaModal(null)}>Cerrar</Boton>}
      >
        {reservaModal && (
          <div className="modal-detalle-reserva">
            <div className="detalle-campo"><span className="detalle-etiqueta">Práctica</span><strong>{nombrePractica(reservaModal.practica)}</strong></div>
            <div className="detalle-campo"><span className="detalle-etiqueta">Espacio</span><span>{espacios.find((e) => e.id === reservaModal.espacio)?.nombre || reservaModal.espacio}</span></div>
            <div className="detalle-campo"><span className="detalle-etiqueta">Horario</span><span>{formatearFecha(reservaModal.fecha)} | {reservaModal.horaInicio} a {reservaModal.horaFin}</span></div>
            <div className="detalle-campo"><span className="detalle-etiqueta">Docente</span><span>{reservaModal.docente}</span></div>
            <div className="detalle-campo"><span className="detalle-etiqueta">Estudiantes y programa</span><span>{reservaModal.estudiantes} estudiantes • {reservaModal.programa}</span></div>
            <div className="detalle-campo"><span className="detalle-etiqueta">Solicitud</span><span>{formatoFechaHora(reservaModal.fechaSolicitud)} por {reservaModal.creadaPor || reservaModal.docente}</span></div>
            {reservaModal.fechaAprobacion && (
              <div className="detalle-campo"><span className="detalle-etiqueta">Aprobación</span><span>{formatoFechaHora(reservaModal.fechaAprobacion)} por {reservaModal.aprobadaPor}</span></div>
            )}
            <div className="detalle-campo"><span className="detalle-etiqueta">Estado</span><EtiquetaEstado estado={reservaModal.estado} /></div>
            {reservaModal.observaciones && (
              <div className="detalle-campo"><span className="detalle-etiqueta">Observaciones</span><p className="detalle-observacion">{reservaModal.observaciones}</p></div>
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
                return (
                  <td key={esp.id} rowSpan={filas} className={`celda-slot celda-con-bloque slot-${r.estado}`} onClick={() => onSeleccionar(r)}>
                    <div className="bloque-reserva">
                      <div className="bloque-titulo"><strong>{nombrePractica(r.practica)}</strong></div>
                      <div className="bloque-profesor">{r.docente}</div>
                      <div className="bloque-horas">{r.horaInicio} – {r.horaFin} • {r.estudiantes} est.</div>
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
