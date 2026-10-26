import React, { useEffect } from "react";
import { X } from "lucide-react";
import "./Modal.css";

/**
 * Componente Modal accesible con overlay.
 */
export default function Modal({
  estaAbierto,
  onCerrar,
  titulo,
  children,
  acciones,
  ancho = "normal" // 'compacto' | 'normal' | 'amplio'
}) {
  useEffect(() => {
    const manejarEscape = (e) => {
      if (e.key === "Escape" && estaAbierto) {
        onCerrar();
      }
    };
    if (estaAbierto) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", manejarEscape);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", manejarEscape);
    };
  }, [estaAbierto, onCerrar]);

  if (!estaAbierto) return null;

  return (
    <div className="modal-overlay" onClick={onCerrar}>
      <div
        className={`modal-dialogo modal-ancho-${ancho}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-cabecera">
          <h3 className="modal-titulo">{titulo}</h3>
          <button
            type="button"
            className="modal-btn-cerrar"
            onClick={onCerrar}
            aria-label="Cerrar modal"
          >
            <X size={20} />
          </button>
        </div>

        <div className="modal-cuerpo">{children}</div>

        {acciones && <div className="modal-pie">{acciones}</div>}
      </div>
    </div>
  );
}

