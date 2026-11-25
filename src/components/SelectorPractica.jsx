import React, { useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown, Search, Check } from "lucide-react";
import "./SelectorPractica.css";

function normalizar(str) {
  return (str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export default function SelectorPractica({
  practicas = [],
  valor = "",
  onChange,
  error,
  placeholder = "Escribe o selecciona una práctica estandarizada...",
  id = "selector-practica"
}) {
  const practicaSeleccionada = useMemo(
    () => practicas.find((p) => p.id === valor) || null,
    [practicas, valor]
  );

  const [abierto, setAbierto] = useState(false);
  const [textoBusqueda, setTextoBusqueda] = useState(practicaSeleccionada?.nombre || "");
  const [indiceResaltado, setIndiceResaltado] = useState(0);

  const contenedorRef = useRef(null);
  const inputRef = useRef(null);
  const listaRef = useRef(null);

  // Sincronizar texto cuando el valor cambie externamente
  useEffect(() => {
    if (practicaSeleccionada) {
      setTextoBusqueda(practicaSeleccionada.nombre);
    } else {
      setTextoBusqueda("");
    }
  }, [practicaSeleccionada]);

  // Filtrado en tiempo real sin distinguir mayúsculas/minúsculas ni tildes
  const filtradas = useMemo(() => {
    const q = normalizar(textoBusqueda);
    // Si el texto coincide exactamente con la práctica actual, mostrar todas para permitir explorar
    if (!q || (practicaSeleccionada && normalizar(practicaSeleccionada.nombre) === q)) {
      return practicas;
    }
    return practicas.filter((p) => normalizar(p.nombre).includes(q));
  }, [practicas, textoBusqueda, practicaSeleccionada]);

  // Mantener el índice resaltado dentro de rango
  useEffect(() => {
    setIndiceResaltado(0);
  }, [filtradas]);

  // Scroll automático para mantener el ítem resaltado a la vista
  useEffect(() => {
    if (abierto && listaRef.current) {
      const items = listaRef.current.querySelectorAll(".selector-practica-opcion");
      if (items[indiceResaltado]) {
        items[indiceResaltado].scrollIntoView({ block: "nearest" });
      }
    }
  }, [indiceResaltado, abierto]);

  // Cerrar al hacer clic fuera
  useEffect(() => {
    function manejarClicFuera(e) {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target)) {
        setAbierto(false);
        // Si no seleccionó nada nuevo, restaurar el nombre de la práctica seleccionada
        if (practicaSeleccionada) {
          setTextoBusqueda(practicaSeleccionada.nombre);
        } else {
          setTextoBusqueda("");
        }
      }
    }
    document.addEventListener("mousedown", manejarClicFuera);
    return () => document.removeEventListener("mousedown", manejarClicFuera);
  }, [practicaSeleccionada]);

  const seleccionarPractica = (practica) => {
    setTextoBusqueda(practica.nombre);
    setAbierto(false);
    if (onChange) {
      onChange({
        target: {
          name: "practicaId",
          value: practica.id
        }
      });
    }
  };

  const manejarCambioInput = (e) => {
    setTextoBusqueda(e.target.value);
    if (!abierto) {
      setAbierto(true);
    }
  };

  const manejarFocus = () => {
    setAbierto(true);
    // Seleccionar todo el texto para permitir escribir inmediatamente y filtrar estilo PSE
    if (inputRef.current) {
      inputRef.current.select();
    }
  };

  const manejarKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!abierto) {
        setAbierto(true);
      } else {
        setIndiceResaltado((prev) => (prev + 1 < filtradas.length ? prev + 1 : 0));
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!abierto) {
        setAbierto(true);
      } else {
        setIndiceResaltado((prev) => (prev - 1 >= 0 ? prev - 1 : filtradas.length - 1));
      }
    } else if (e.key === "Enter") {
      if (abierto && filtradas.length > 0) {
        e.preventDefault();
        const seleccion = filtradas[indiceResaltado] || filtradas[0];
        if (seleccion) {
          seleccionarPractica(seleccion);
        }
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setAbierto(false);
      if (practicaSeleccionada) {
        setTextoBusqueda(practicaSeleccionada.nombre);
      }
    }
  };

  const alternarDesplegable = () => {
    if (!abierto) {
      setAbierto(true);
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.select();
      }
    } else {
      setAbierto(false);
    }
  };

  return (
    <div
      className={`selector-practica-contenedor ${abierto ? "abierto" : ""} ${error ? "con-error" : ""}`}
      ref={contenedorRef}
    >
      <div className="selector-practica-campo">
        <Search size={16} className="selector-practica-icono-buscar" aria-hidden="true" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          className="selector-practica-input"
          value={textoBusqueda}
          placeholder={placeholder}
          onChange={manejarCambioInput}
          onFocus={manejarFocus}
          onKeyDown={manejarKeyDown}
          autoComplete="off"
          role="combobox"
          aria-expanded={abierto}
          aria-autocomplete="list"
          aria-controls={`${id}-lista`}
        />
        <button
          type="button"
          tabIndex={-1}
          className="selector-practica-btn-chevron"
          onClick={alternarDesplegable}
          aria-label={abierto ? "Cerrar listado de prácticas" : "Abrir listado de prácticas"}
        >
          <ChevronDown
            size={18}
            className={`selector-practica-chevron ${abierto ? "rotado" : ""}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {abierto && (
        <ul
          id={`${id}-lista`}
          className="selector-practica-desplegable"
          role="listbox"
          ref={listaRef}
        >
          {filtradas.length === 0 ? (
            <li className="selector-practica-vacio" role="status">
              No se encontraron prácticas
            </li>
          ) : (
            filtradas.map((p, index) => {
              const esSeleccionado = p.id === valor;
              const esResaltado = index === indiceResaltado;
              return (
                <li
                  key={p.id}
                  id={`${id}-opt-${p.id}`}
                  role="option"
                  aria-selected={esSeleccionado}
                  className={`selector-practica-opcion ${esResaltado ? "resaltada" : ""} ${esSeleccionado ? "seleccionada" : ""}`}
                  onMouseDown={(e) => {
                    // Prevenir blur del input antes de procesar el clic
                    e.preventDefault();
                    seleccionarPractica(p);
                  }}
                  onMouseEnter={() => setIndiceResaltado(index)}
                >
                  <div className="selector-practica-opcion-contenido">
                    <span className="selector-practica-opcion-nombre">{p.nombre}</span>
                    <span className="selector-practica-opcion-meta">
                      {p.categoria && <span className="selector-practica-opcion-cat">{p.categoria} · </span>}
                      ~{p.duracionMin} min ref. · cupo estándar {p.maxEstudiantes} est.
                    </span>
                  </div>
                  {esSeleccionado && (
                    <Check size={16} className="selector-practica-icono-check" aria-hidden="true" />
                  )}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
