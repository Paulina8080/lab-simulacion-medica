import React from "react";
import "./Boton.css";

/**
 * Componente Boton institucional.
 * @param {'primario' | 'secundario' | 'peligro' | 'fantasma'} variante
 * @param {'sm' | 'md' | 'lg'} tamaño
 */
export default function Boton({
  children,
  variante = "primario",
  tamaño = "md",
  icono: Icono,
  disabled = false,
  onClick,
  tipo = "button",
  className = "",
  ...props
}) {
  return (
    <button
      type={tipo}
      className={`btn-udea btn-${variante} btn-${tamaño} ${className}`}
      disabled={disabled}
      onClick={onClick}
      {...props}
    >
      {Icono && <Icono className="btn-icono" size={tamaño === "sm" ? 16 : 18} />}
      <span>{children}</span>
    </button>
  );
}

