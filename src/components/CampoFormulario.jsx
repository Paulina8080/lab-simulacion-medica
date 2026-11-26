import React from "react";
import "./CampoFormulario.css";

/**
 * Componente unificado de entrada para formularios: texto, número, select, fecha, hora, textarea.
 */
export default function CampoFormulario({
  label,
  nombre,
  tipo = "text",
  valor,
  onChange,
  opciones = [], // [{ valor, texto, deshabilitado }] para tipo="select"
  placeholder = "",
  ayuda,
  error,
  requerido = false,
  deshabilitado = false,
  filas = 3,
  min,
  max,
  step,
  maxLength,
  className = "",
  ...props
}) {
  const inputId = `campo-${nombre || Math.random().toString(36).substring(2, 7)}`;

  return (
    <div className={`campo-formulario-grupo ${error ? "con-error" : ""} ${className}`}>
      {label && (
        <label htmlFor={inputId} className="campo-label">
          {label} {requerido && <span className="campo-requerido">*</span>}
        </label>
      )}

      {tipo === "select" ? (
        <select
          id={inputId}
          name={nombre}
          value={valor}
          onChange={onChange}
          disabled={deshabilitado}
          required={requerido}
          className="campo-control campo-select"
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {opciones.map((opt, i) => {
            const val = typeof opt === "object" ? opt.valor : opt;
            const text = typeof opt === "object" ? opt.texto : opt;
            const dis = typeof opt === "object" ? opt.deshabilitado : false;
            return (
              <option key={i} value={val} disabled={dis}>
                {text}
              </option>
            );
          })}
        </select>
      ) : tipo === "textarea" ? (
        <textarea
          id={inputId}
          name={nombre}
          value={valor}
          onChange={onChange}
          placeholder={placeholder}
          rows={filas}
          maxLength={maxLength}
          disabled={deshabilitado}
          required={requerido}
          className="campo-control campo-textarea"
          {...props}
        />
      ) : (
        <input
          id={inputId}
          name={nombre}
          type={tipo}
          value={valor}
          onChange={onChange}
          placeholder={placeholder}
          disabled={deshabilitado}
          required={requerido}
          min={min}
          max={max}
          step={step}
          className="campo-control"
          {...props}
        />
      )}

      {maxLength && tipo === "textarea" && (
        <span className="campo-contador">{String(valor ?? "").length}/{maxLength}</span>
      )}
      {error && <span className="campo-mensaje-error">{error}</span>}
      {ayuda && !error && <span className="campo-mensaje-ayuda">{ayuda}</span>}
    </div>
  );
}

