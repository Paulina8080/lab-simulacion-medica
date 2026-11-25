import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

export const DURACION_RESALTADO_MS = 4000;

/**
 * Llegada desde una notificación con ?<nombre>=ID.
 * - `resaltado`: el id solo durante unos segundos (para marcar la fila y luego dejarla normal).
 * - `destino`: el id se conserva mientras la pantalla siga abierta (p. ej. para dejar la fila desplegada).
 * - `llegada`: contador que sube con cada llegada, incluso al mismo id.
 * Al aplicar el resaltado se quita el parámetro de la URL (replace), así recargar o volver
 * atrás no lo repite. También desplaza suavemente hasta la fila con data-fila-id.
 */
export default function useResaltadoTemporal(nombre) {
  const [params, setParams] = useSearchParams();
  const valor = params.get(nombre);
  const [estado, setEstado] = useState(() => ({
    resaltado: valor,
    destino: valor,
    llegada: valor ? 1 : 0
  }));

  // Nueva llegada (parámetro presente): se registra y se limpia la URL
  useEffect(() => {
    if (!valor) return;
    setEstado((prev) => ({ resaltado: valor, destino: valor, llegada: prev.llegada + 1 }));
    setParams(
      (prev) => {
        const siguiente = new URLSearchParams(prev);
        siguiente.delete(nombre);
        return siguiente;
      },
      { replace: true }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);

  // Scroll al elemento y fin del resaltado; el cleanup evita temporizadores acumulados
  useEffect(() => {
    if (!estado.resaltado) return undefined;
    const tScroll = setTimeout(() => {
      const el = document.querySelector(`[data-fila-id="${CSS.escape(estado.resaltado)}"]`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 200);
    const tFin = setTimeout(
      () => setEstado((prev) => ({ ...prev, resaltado: null })),
      DURACION_RESALTADO_MS
    );
    return () => {
      clearTimeout(tScroll);
      clearTimeout(tFin);
    };
  }, [estado.resaltado, estado.llegada]);

  return estado;
}
