import React from "react";
import "./Tarjeta.css";

/**
 * Componente Tarjeta blanca con borde suave y elevación.
 * @param {string} titulo - Título opcional de la tarjeta
 * @param {string} subtitulo - Subtítulo opcional
 * @param {React.ReactNode} accion - Elemento extra en la cabecera (botón, filtro, etc.)
 */
export default function Tarjeta({
  titulo,
  subtitulo,
  accion,
  children,
  className = "",
  padding = "normal", // 'ninguno' | 'compacto' | 'normal' | 'amplio'
  destacada = false,
  ...props
}) {
  return (
    <div
      className={`tarjeta-udea tarjeta-pad-${padding} ${destacada ? "tarjeta-destacada" : ""} ${className}`}
      {...props}
    >
      {(titulo || accion) && (
        <div className="tarjeta-cabecera">
          <div>
            {titulo && <h3 className="tarjeta-titulo">{titulo}</h3>}
            {subtitulo && <p className="tarjeta-subtitulo">{subtitulo}</p>}
          </div>
          {accion && <div className="tarjeta-accion">{accion}</div>}
        </div>
      )}
      <div className="tarjeta-cuerpo">{children}</div>
    </div>
  );
}

