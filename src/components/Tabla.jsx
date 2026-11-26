import React from "react";
import "./Tabla.css";

/**
 * Componente Tabla responsive institucional.
 * @param {Array<{ header: string, clave?: string, render?: (fila: any) => React.ReactNode, align?: 'left'|'center'|'right' }>} columnas
 * @param {Array<any>} datos
 * @param {string} mensajeVacio
 */
export default function Tabla({
  columnas = [],
  datos = [],
  mensajeVacio = "No hay registros para mostrar",
  onFilaClick,
  claseFila,
  className = ""
}) {
  return (
    <div className={`tabla-contenedor-responsive ${className}`}>
      <table className="tabla-udea">
        <thead>
          <tr>
            {columnas.map((col, idx) => (
              <th
                key={idx}
                style={{ textAlign: col.align || "left", width: col.ancho || "auto" }}
                className="tabla-th"
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {datos.length === 0 ? (
            <tr>
              <td colSpan={columnas.length} className="tabla-td-vacio">
                {mensajeVacio}
              </td>
            </tr>
          ) : (
            datos.map((fila, filaIdx) => (
              <tr
                key={fila.id || filaIdx}
                data-fila-id={fila.id}
                onClick={() => onFilaClick && onFilaClick(fila)}
                className={`tabla-fila ${onFilaClick ? "tabla-fila-clickeable" : ""} ${claseFila ? claseFila(fila) || "" : ""}`}
              >
                {columnas.map((col, colIdx) => (
                  <td
                    key={colIdx}
                    style={{ textAlign: col.align || "left" }}
                    className="tabla-td"
                  >
                    {col.render ? col.render(fila) : fila[col.clave]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

