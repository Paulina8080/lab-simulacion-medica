import React, { useState } from "react";
import {
  CheckCheck,
  Check,
  Mail,
  Clock,
  VolumeX,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Calendar,
  X,
  Inbox
} from "lucide-react";
import { useNotificaciones } from "../../context/NotificacionesContext";
import { configSeveridad } from "../../utils/alertas";
import useIrANotificacion from "../../hooks/useIrANotificacion";
import { formatoFechaHora } from "../../utils/fechas";
import "./PanelNotificaciones.css";

export default function PanelNotificaciones({ onCerrar }) {
  const {
    notificaciones,
    conteoPendientes,
    marcarRevisada,
    marcarHecho,
    posponerAlerta,
    silenciarAlerta,
    marcarTodasRevisadas,
    abrirCorreoModal
  } = useNotificaciones();
  const { rutaDe, ir } = useIrANotificacion();

  const [filtro, setFiltro] = useState("todas"); // 'todas' | 'pendientes' | 'revisadas'
  const [posponerId, setPosponerId] = useState(null);

  const notificacionesFiltradas = notificaciones.filter((n) => {
    const esPendiente = n.estado === "pendiente" || n.estado === "pospuesta";
    if (filtro === "pendientes") return esPendiente;
    if (filtro === "revisadas") return n.estado === "revisada" || n.estado === "hecha" || n.estado === "silenciada";
    return true; // 'todas'
  });

  // Ordenar: pendientes primero, luego revisadas por fecha
  const notificacionesOrdenadas = [...notificacionesFiltradas].sort((a, b) => {
    const aPend = a.estado === "pendiente" ? 1 : 0;
    const bPend = b.estado === "pendiente" ? 1 : 0;
    if (bPend !== aPend) return bPend - aPend;
    return new Date(b.creadaEn || 0).getTime() - new Date(a.creadaEn || 0).getTime();
  });

  const renderIcono = (severidad, tipo) => {
    if (tipo === "reserva_aprobada") return <CheckCircle2 size={16} />;
    if (tipo === "reserva_rechazada" || tipo === "reserva_cancelada") return <AlertCircle size={16} />;
    if (severidad === "urgente") return <AlertTriangle size={16} />;
    if (severidad === "aviso") return <Clock size={16} />;
    return <AlertCircle size={16} />;
  };

  const badgeEstadoTexto = (estado, pospuestaHasta) => {
    switch (estado) {
      case "pendiente":
        return <span className="badge-estado badge-est-pendiente">Pendiente</span>;
      case "pospuesta":
        return <span className="badge-estado badge-est-pospuesta">Pospuesta</span>;
      case "silenciada":
        return <span className="badge-estado badge-est-silenciada">Silenciada</span>;
      case "hecha":
        return <span className="badge-estado badge-est-hecha">Hecho ✓</span>;
      case "revisada":
      default:
        return <span className="badge-estado badge-est-revisada">Revisada</span>;
    }
  };

  return (
    <div className="panel-notificaciones-flyout" role="dialog" aria-label="Historial de notificaciones">
      {/* Cabecera del panel */}
      <div className="panel-cabecera">
        <div className="panel-titulos">
          <h4>Notificaciones y Alertas</h4>
          <span className="panel-subtitulo">{conteoPendientes} pendiente{conteoPendientes !== 1 ? "s" : ""}</span>
        </div>

        <div className="panel-cabecera-acciones">
          {conteoPendientes > 0 && (
            <button
              type="button"
              className="btn-marcar-todas"
              onClick={marcarTodasRevisadas}
              title="Marcar todas como revisadas"
            >
              <CheckCheck size={14} />
              <span>Marcar todas</span>
            </button>
          )}
          <button
            type="button"
            className="btn-cerrar-panel"
            onClick={onCerrar}
            aria-label="Cerrar panel"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Pestañas de filtro */}
      <div className="panel-filtros-pestanas">
        <button
          type="button"
          className={`btn-filtro-pestana ${filtro === "todas" ? "activo" : ""}`}
          onClick={() => setFiltro("todas")}
        >
          Todas ({notificaciones.length})
        </button>
        <button
          type="button"
          className={`btn-filtro-pestana ${filtro === "pendientes" ? "activo" : ""}`}
          onClick={() => setFiltro("pendientes")}
        >
          Pendientes ({notificaciones.filter((n) => n.estado === "pendiente" || n.estado === "pospuesta").length})
        </button>
        <button
          type="button"
          className={`btn-filtro-pestana ${filtro === "revisadas" ? "activo" : ""}`}
          onClick={() => setFiltro("revisadas")}
        >
          Revisadas / Hechas
        </button>
      </div>

      {/* Lista de notificaciones */}
      <div className="panel-lista-notificaciones">
        {notificacionesOrdenadas.length === 0 ? (
          <div className="panel-vacio">
            <Inbox size={32} className="icono-vacio" />
            <p>No tienes notificaciones en esta categoría.</p>
          </div>
        ) : (
          notificacionesOrdenadas.map((item) => {
            const config = configSeveridad(item.severidad);
            const esPendiente = item.estado === "pendiente" || item.estado === "pospuesta";

            return (
              <div
                key={item.id}
                className={`panel-item-notif ${esPendiente ? "item-pendiente" : "item-atendida"}`}
                style={{ borderLeftColor: config.borde }}
              >
                <div
                  className={rutaDe(item) ? "item-zona-clic" : undefined}
                  {...(rutaDe(item)
                    ? {
                        role: "button",
                        tabIndex: 0,
                        title: "Ir a atenderlo",
                        onClick: () => ir(item, onCerrar),
                        onKeyDown: (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            ir(item, onCerrar);
                          }
                        }
                      }
                    : {})}
                >
                <div className="item-fila-superior">
                  <div className="item-icono-sev" style={{ color: config.colorTexto }}>
                    {renderIcono(item.severidad, item.tipo)}
                  </div>
                  <strong className="item-titulo">{item.titulo}</strong>
                  <div className="item-badges-grupo">
                    <span className={`badge-sev badge-${item.severidad}`}>
                      {config.etiqueta}
                    </span>
                    {badgeEstadoTexto(item.estado, item.pospuestaHasta)}
                  </div>
                </div>

                <p className="item-mensaje">{item.mensaje}</p>
                </div>

                {item.motivo && (
                  <div className="item-motivo-caja">
                    <strong>Motivo:</strong> {item.motivo}
                  </div>
                )}

                <div className="item-pie">
                  <span className="item-fecha">
                    {formatoFechaHora(item.creadaEn || new Date().toISOString())}
                  </span>

                  {/* Acciones por cada notificación */}
                  <div className="item-acciones">
                    {item.correoSimulado && (
                      <button
                        type="button"
                        className="btn-item-accion btn-item-correo"
                        onClick={() => {
                          abrirCorreoModal(item);
                          onCerrar();
                        }}
                        title="Ver correo simulado"
                      >
                        <Mail size={12} />
                        <span>Ver correo</span>
                      </button>
                    )}

                    {esPendiente && (
                      <>
                        {item.requiereHecho ? (
                          <button
                            type="button"
                            className="btn-item-accion btn-item-hecho"
                            onClick={() => marcarHecho(item.id)}
                            title="Marcar como hecho"
                          >
                            <Check size={12} />
                            <span>Hecho</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn-item-accion btn-item-revisar"
                            onClick={() => marcarRevisada(item.id)}
                            title="Marcar como revisada"
                          >
                            <span>Revisada</span>
                          </button>
                        )}

                        {/* Menú posponer */}
                        <div className="posponer-inline">
                          <button
                            type="button"
                            className="btn-item-accion btn-item-secundario"
                            onClick={() => setPosponerId(posponerId === item.id ? null : item.id)}
                            title="Posponer"
                          >
                            <Clock size={11} />
                            <span>Posponer</span>
                          </button>

                          {posponerId === item.id && (
                            <div className="posponer-mini-menu">
                              <button
                                type="button"
                                onClick={() => {
                                  posponerAlerta(item.id, 10);
                                  setPosponerId(null);
                                }}
                              >
                                10 min
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  posponerAlerta(item.id, 30);
                                  setPosponerId(null);
                                }}
                              >
                                30 min
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  posponerAlerta(item.id, 60);
                                  setPosponerId(null);
                                }}
                              >
                                1 hora
                              </button>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          className="btn-item-accion btn-item-icono"
                          onClick={() => silenciarAlerta(item.id)}
                          title="Silenciar alerta"
                          aria-label="Silenciar"
                        >
                          <VolumeX size={12} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

