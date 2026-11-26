import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { useNotificaciones } from "../context/NotificacionesContext";
import { rutaDeNotificacion } from "../utils/alertas";

/**
 * Clic en una notificación: la marca como leída (en silencio), cierra lo que esté abierto
 * y navega a la pantalla donde se atiende. Si no hay destino claro, no hace nada.
 */
export default function useIrANotificacion() {
  const navigate = useNavigate();
  const { rolActual, reservas } = useApp();
  const { marcarRevisada } = useNotificaciones();

  const rutaDe = (notificacion) => rutaDeNotificacion(notificacion, rolActual, reservas);

  const etiquetaDe = (notificacion) => {
    const ruta = rutaDe(notificacion) || "";
    return ruta.includes("salida=") ? "Ver salida" : "Ver reserva";
  };

  const ir = (notificacion, alTerminar) => {
    const ruta = rutaDe(notificacion);
    if (!ruta) return false;
    if (notificacion.estado === "pendiente" || notificacion.estado === "pospuesta") {
      marcarRevisada(notificacion.id, true);
    }
    if (alTerminar) alTerminar();
    navigate(ruta);
    return true;
  };

  return { rutaDe, etiquetaDe, ir };
}
