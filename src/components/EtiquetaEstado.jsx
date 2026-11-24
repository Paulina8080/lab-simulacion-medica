import React from "react";
import { CheckCircle2, Clock, AlertOctagon, Wrench, AlertCircle } from "lucide-react";
import { mapearConfigEstado } from "../utils/estado";
import "./EtiquetaEstado.css";

/**
 * Componente para mostrar estados con color + icono + texto accesible.
 * @param {string} estado - 'disponible' | 'reservado' | 'ocupado' | 'mantenimiento' | 'pendiente' | 'confirmada'
 */
export default function EtiquetaEstado({ estado, mostrarIcono = true, textoPersonalizado = null }) {
  const config = mapearConfigEstado(estado);

  const renderIcono = () => {
    switch (estado) {
      case "disponible":
      case "confirmada":
      case "hecho":
      case "hecha":
        return <CheckCircle2 size={13} className="etiqueta-icono" />;
      case "reservado":
      case "pendiente":
        return <Clock size={13} className="etiqueta-icono" />;
      case "ocupado":
      case "cancelada":
        return <AlertOctagon size={13} className="etiqueta-icono" />;
      case "mantenimiento":
      case "fuera_de_servicio":
        return <Wrench size={13} className="etiqueta-icono" />;
      default:
        return <AlertCircle size={13} className="etiqueta-icono" />;
    }
  };

  return (
    <span className={`etiqueta-estado ${config.bgClase}`}>
      {mostrarIcono && renderIcono()}
      <span>{textoPersonalizado || config.texto}</span>
    </span>
  );
}

