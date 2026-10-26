import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BookOpen, Clock, Users, Wrench, Layers, PlusCircle, ArrowRight } from "lucide-react";
import { useApp } from "../context/AppContext";
import Tarjeta from "../components/Tarjeta";
import Boton from "../components/Boton";
import "./Practicas.css";

export default function Practicas() {
  const navigate = useNavigate();
  const { practicas, espacios, equipos, paquetes } = useApp();
  const [filtroTexto, setFiltroTexto] = useState("");

  const practicasFiltradas = practicas.filter((p) =>
    p.nombre.toLowerCase().includes(filtroTexto.toLowerCase()) ||
    p.descripcion?.toLowerCase().includes(filtroTexto.toLowerCase())
  );

  return (
    <div className="practicas-pagina">
      <div className="practicas-header">
        <div>
          <h2>Estandarización de Prácticas</h2>
          <p className="texto-suave">
            Frente de trabajo Persona C • Catálogo de prácticas institucionales estandarizadas
          </p>
        </div>

        <div className="practicas-busqueda">
          <input
            type="search"
            placeholder="Buscar práctica médica..."
            value={filtroTexto}
            onChange={(e) => setFiltroTexto(e.target.value)}
            className="input-busqueda-practica"
          />
        </div>
      </div>

      <div className="practicas-grid">
        {practicasFiltradas.map((practica) => {
          const espacioObj = espacios.find((e) => e.id === practica.espacio);
          const equiposAsociados = equipos.filter((eq) =>
            practica.equipos?.includes(eq.id)
          );
          const paquetesAsociados = paquetes.filter((pq) =>
            practica.paquetes?.includes(pq.id)
          );

          return (
            <Tarjeta
              key={practica.id}
              className="tarjeta-practica"
              titulo={practica.nombre}
              subtitulo={`Código: #${practica.id} • Espacio: ${espacioObj ? espacioObj.nombre : practica.espacio}`}
              destacada
            >
              <p className="practica-descripcion">{practica.descripcion}</p>

              <div className="practica-parametros-grid">
                <div className="parametro-item">
                  <Clock size={16} className="icono-param" />
                  <div>
                    <span className="param-label">Duración</span>
                    <strong>{practica.duracionMin} min</strong>
                  </div>
                </div>

                <div className="parametro-item">
                  <Wrench size={16} className="icono-param" />
                  <div>
                    <span className="param-label">Montaje / Asepsia</span>
                    <strong>{practica.tiempoMontajeMin} min</strong>
                  </div>
                </div>

                <div className="parametro-item">
                  <Users size={16} className="icono-param" />
                  <div>
                    <span className="param-label">Máx. Estudiantes</span>
                    <strong>{practica.maxEstudiantes} personas</strong>
                  </div>
                </div>
              </div>

              {/* Equipos requeridos */}
              <div className="practica-seccion-equipos">
                <span className="seccion-subtitulo">
                  <Layers size={14} /> Equipos e instrumental preconfigurados:
                </span>
                <div className="tags-equipos-lista">
                  {equiposAsociados.map((eq) => (
                    <span key={eq.id} className="badge-equipo-item">
                      {eq.nombre}
                    </span>
                  ))}
                  {paquetesAsociados.map((paq) => (
                    <span key={paq.id} className="badge-paquete-item">
                      📦 {paq.nombre}
                    </span>
                  ))}
                </div>
              </div>

              <div className="practica-pie-acciones">
                <Link to={`/reservar?practica=${practica.id}`}>
                  <Boton variante="primario" tamaño="sm" icono={PlusCircle}>
                    Reservar esta práctica
                  </Boton>
                </Link>
              </div>
            </Tarjeta>
          );
        })}
      </div>
    </div>
  );
}

