import React from "react";
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from "lucide-react";
import "./Alerta.css";

/**
 * Componente Alerta para mensajes del sistema.
 * @param {'exito' | 'aviso' | 'error' | 'info'} tipo
 */
export default function Alerta({
  tipo = "info",
  titulo,
  children,
  onCerrar,
  className = ""
}) {
  const iconMap = {
    exito: CheckCircle2,
    aviso: AlertTriangle,
    error: XCircle,
    info: Info
  };

  const Icono = iconMap[tipo] || Info;

  return (
    <div className={`alerta-udea alerta-${tipo} ${className}`} role="alert">
      <div className="alerta-icono-contenedor">
        <Icono size={20} className="alerta-icono" />
      </div>
      <div className="alerta-contenido">
        {titulo && <h4 className="alerta-titulo">{titulo}</h4>}
        <div className="alerta-cuerpo">{children}</div>
      </div>
      {onCerrar && (
        <button
          type="button"
          className="alerta-btn-cerrar"
          onClick={onCerrar}
          aria-label="Cerrar alerta"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}

