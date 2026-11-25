import React, { useState } from "react";
import {
  AlertTriangle,
  AlertCircle,
  Clock,
  CheckCircle2,
  Mail,
  Check,
  VolumeX,
  ChevronDown,
  ChevronUp,
  Layers,
  Calendar,
  ExternalLink
} from "lucide-react";
import { useNotificaciones } from "../../context/NotificacionesContext";
import { configSeveridad } from "../../utils/alertas";
import useIrANotificacion from "../../hooks/useIrANotificacion";
import "./BannerAlertas.css";

export default function BannerAlertas() {
  const {
    alertasActivas,
    alertaPrincipal,
    marcarRevisada,
    marcarHecho,
    posponerAlerta,
    silenciarAlerta,
    abrirCorreoModal
  } = useNotificaciones();

  const { rutaDe, etiquetaDe, ir } = useIrANotificacion();
  const [expandido, setExpandido] = useState(false);
  const [menuPosponerAbierto, setMenuPosponerAbierto] = useState(null); // id de alerta activa con menú abierto

  if (!alertaPrincipal) {
    return null;
  }

  const renderIcono = (severidad, tipo) => {
    if (tipo === "reserva_aprobada") return <CheckCircle2 size={18} className="banner-icono" />;
    if (tipo === "reserva_rechazada" || tipo === "reserva_cancelada") return <AlertCircle size={18} className="banner-icono" />;
    if (severidad === "urgente") return <AlertTriangle size={18} className="banner-icono" />;
    if (severidad === "aviso") return <Clock size={18} className="banner-icono" />;
    return <AlertCircle size={18} className="banner-icono" />;
  };

  const renderItemAlerta = (alerta, esSecundaria = false) => {
    const config = configSeveridad(alerta.severidad);
    const tieneCorreo = Boolean(alerta.correoSimulado);
    const esPosponerActivo = menuPosponerAbierto === alerta.id;

    return (
      <div
        key={alerta.id}
        className={`banner-alerta-item banner-sev-${alerta.severidad} ${esSecundaria ? "banner-item-secundario" : ""}`}
        style={{
          borderLeftColor: config.borde
        }}
      >
        <div className="banner-contenido-principal">
          <div className="banner-icono-contenedor" style={{ color: config.colorTexto }}>
            {renderIcono(alerta.severidad, alerta.tipo)}
          </div>

          <div
            className={`banner-textos ${rutaDe(alerta) ? "banner-textos-clicable" : ""}`}
            {...(rutaDe(alerta)
              ? {
                  role: "button",
                  tabIndex: 0,
                  title: "Ir a atenderlo",
                  onClick: () => ir(alerta),
                  onKeyDown: (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      ir(alerta);
                    }
                  }
                }
              : {})}
          >
            <div className="banner-cabecera-linea">
              <span className={`banner-badge-sev badge-${alerta.severidad}`}>
                {config.etiqueta}
              </span>
              <strong className="banner-titulo">{alerta.titulo}</strong>
              {alerta.minRestantes !== undefined && alerta.minRestantes > 0 && (
                <span className="banner-tiempo-restante">
                  <Clock size={12} /> {alerta.minRestantes} min restantes
                </span>
              )}
            </div>
            <p className="banner-mensaje">{alerta.mensaje}</p>
          </div>
        </div>

        {/* Acciones principales del banner */}
        <div className="banner-acciones">
          {/* Botón principal: Hecho (si requiere acción) o Marcar como revisada */}
          {alerta.requiereHecho ? (
            <button
              type="button"
              className="btn-banner btn-banner-hecho"
              onClick={() => marcarHecho(alerta.id)}
              title="Marcar como completado"
            >
              <Check size={14} />
              <span>Hecho</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn-banner btn-banner-revisada"
              onClick={() => marcarRevisada(alerta.id)}
              title="Marcar como revisada para descartar"
            >
              <span>Marcar como revisada</span>
            </button>
          )}

          {/* Si tiene correo simulado, botón para abrir vista previa */}
          {tieneCorreo && (
            <button
              type="button"
              className="btn-banner btn-banner-correo"
              onClick={() => abrirCorreoModal(alerta)}
              title="Ver correo electrónico institucional simulado"
            >
              <Mail size={14} />
              <span>Ver correo</span>
            </button>
          )}

          {/* Enlace directo a lo que hay que atender (según tipo y rol) */}
          {rutaDe(alerta) && (
            <button
              type="button"
              className="btn-banner btn-banner-enlace"
              onClick={() => ir(alerta)}
              title="Ir directamente a atenderlo"
            >
              <Calendar size={13} />
              <span>{etiquetaDe(alerta)}</span>
            </button>
          )}

          {/* Menú de Posponer */}
          <div className="banner-dropdown-contenedor">
            <button
              type="button"
              className="btn-banner btn-banner-secundario"
              onClick={() => setMenuPosponerAbierto(esPosponerActivo ? null : alerta.id)}
              title="Posponer temporalmente esta alerta"
            >
              <Clock size={13} />
              <span>Posponer</span>
              <ChevronDown size={12} />
            </button>

            {esPosponerActivo && (
              <div className="banner-dropdown-menu">
                <button
                  type="button"
                  onClick={() => {
                    posponerAlerta(alerta.id, 10);
                    setMenuPosponerAbierto(null);
                  }}
                >
                  Por 10 minutos
                </button>
                <button
                  type="button"
                  onClick={() => {
                    posponerAlerta(alerta.id, 30);
                    setMenuPosponerAbierto(null);
                  }}
                >
                  Por 30 minutos
                </button>
                <button
                  type="button"
                  onClick={() => {
                    posponerAlerta(alerta.id, 60);
                    setMenuPosponerAbierto(null);
                  }}
                >
                  Por 1 hora
                </button>
              </div>
            )}
          </div>

          {/* Silenciar */}
          <button
            type="button"
            className="btn-banner btn-banner-icono"
            onClick={() => silenciarAlerta(alerta.id)}
            title="Silenciar esta alerta (no volver a mostrar)"
            aria-label="Silenciar"
          >
            <VolumeX size={15} />
          </button>
        </div>
      </div>
    );
  };

  const totalAlertas = alertasActivas.length;

  return (
    <div className="banner-alertas-wrapper" role="region" aria-label="Alertas persistentes del sistema">
      {/* Alerta principal (la más urgente) */}
      <div className="banner-alerta-contenedor">
        {renderItemAlerta(alertaPrincipal, false)}

        {/* Indicador de más alertas si hay más de 1 */}
        {totalAlertas > 1 && (
          <div className="banner-contador-barra">
            <button
              type="button"
              className="btn-toggle-multiples"
              onClick={() => setExpandido(!expandido)}
              aria-expanded={expandido}
            >
              <Layers size={14} />
              <span>
                {totalAlertas} alertas pendientes ({totalAlertas - 1} adicional{totalAlertas > 2 ? "es" : ""})
              </span>
              {expandido ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          </div>
        )}
      </div>

      {/* Lista expandida de las demás alertas secundarias */}
      {expandido && totalAlertas > 1 && (
        <div className="banner-alertas-expandidas">
          {alertasActivas.slice(1).map((alerta) => renderItemAlerta(alerta, true))}
        </div>
      )}
    </div>
  );
}

