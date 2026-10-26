import React, { useState } from "react";
import {
  Stethoscope,
  Search,
  Filter,
  Package,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Clock,
  TrendingUp
} from "lucide-react";
import { useApp } from "../context/AppContext";
import Tarjeta from "../components/Tarjeta";
import Boton from "../components/Boton";
import EtiquetaEstado from "../components/EtiquetaEstado";
import Tabla from "../components/Tabla";
import Alerta from "../components/Alerta";
import Modal from "../components/Modal";
import "./Equipos.css";

export default function Equipos() {
  const { equipos, paquetes, espacios } = useApp();

  const [pestaña, setPestaña] = useState("equipos"); // 'equipos' | 'paquetes' | 'salida'
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("todos");
  const [paqueteSeleccionado, setPaqueteSeleccionado] = useState(null);

  // Filtros de equipos
  const equiposFiltrados = equipos.filter((eq) => {
    const coincideTexto =
      eq.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      eq.serial.toLowerCase().includes(busqueda.toLowerCase());
    const coincideEstado = filtroEstado === "todos" || eq.estado === filtroEstado;
    return coincideTexto && coincideEstado;
  });

  const columnasEquipos = [
    {
      header: "Equipo",
      render: (fila) => (
        <div>
          <strong>{fila.nombre}</strong>
          <div style={{ fontSize: "0.78rem", color: "var(--texto-suave)" }}>
            Categoría: {fila.categoria || "General"}
          </div>
        </div>
      )
    },
    {
      header: "Serial / Placa",
      render: (fila) => <code className="serial-badge">{fila.serial}</code>
    },
    {
      header: "Ubicación Habitual",
      render: (fila) => {
        const esp = espacios.find((e) => e.id === fila.ubicacion);
        return <span>{esp ? esp.nombre : fila.ubicacion}</span>;
      }
    },
    {
      header: "Usos Registrados",
      render: (fila) => (
        <span style={{ fontWeight: 600, color: "var(--color-primario)" }}>
          {fila.usos} prácticas
        </span>
      )
    },
    {
      header: "Estado",
      render: (fila) => <EtiquetaEstado estado={fila.estado} />
    }
  ];

  return (
    <div className="equipos-pagina">
      <div className="equipos-header">
        <div>
          <h2>Equipos e Inventario</h2>
          <p className="texto-suave">
            Frente de trabajo Persona D • Control de simuladores, instrumental y salida de bienes
          </p>
        </div>

        {/* Pestañas de sección */}
        <div className="pestanas-control">
          <button
            type="button"
            className={`btn-pestana ${pestaña === "equipos" ? "activo" : ""}`}
            onClick={() => setPestaña("equipos")}
          >
            <Stethoscope size={16} /> Equipos ({equipos.length})
          </button>
          <button
            type="button"
            className={`btn-pestana ${pestaña === "paquetes" ? "activo" : ""}`}
            onClick={() => setPestaña("paquetes")}
          >
            <Package size={16} /> Paquetes de Instrumental ({paquetes.length})
          </button>
          <button
            type="button"
            className={`btn-pestana ${pestaña === "salida" ? "activo" : ""}`}
            onClick={() => setPestaña("salida")}
          >
            <FileText size={16} /> Salida de Bienes
          </button>
        </div>
      </div>

      {pestaña === "equipos" && (
        <div className="seccion-equipos-vista">
          {/* Barra de filtros */}
          <div className="barra-filtros-equipos">
            <div className="busqueda-caja">
              <Search size={16} className="icono-busqueda" />
              <input
                type="search"
                placeholder="Buscar por nombre o número de serie..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="input-filtro-equipos"
              />
            </div>

            <div className="filtro-select-caja">
              <Filter size={16} />
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="select-filtro-estado"
              >
                <option value="todos">Todos los estados</option>
                <option value="disponible">Disponible</option>
                <option value="reservado">Reservado</option>
                <option value="fuera_de_servicio">Fuera de servicio</option>
              </select>
            </div>
          </div>

          <Tarjeta padding="ninguno">
            <Tabla
              columnas={columnasEquipos}
              datos={equiposFiltrados}
              mensajeVacio="No se encontraron equipos con los criterios especificados."
            />
          </Tarjeta>
        </div>
      )}

      {pestaña === "paquetes" && (
        <div className="seccion-paquetes-vista">
          <Alerta tipo="info" titulo="Trazabilidad de instrumental quirúrgico">
            Cada paquete de instrumental de quirófano cuenta con lista de verificación (checklist)
            para evitar pérdidas de piezas al finalizar la práctica.
          </Alerta>

          <div className="paquetes-grid">
            {paquetes.map((paq) => (
              <Tarjeta
                key={paq.id}
                titulo={paq.nombre}
                subtitulo={`Código: #${paq.id} • ${paq.piezas.length} piezas`}
                accion={<EtiquetaEstado estado={paq.estado} />}
              >
                <p style={{ fontSize: "0.85rem", color: "var(--texto-suave)", marginBottom: "0.75rem" }}>
                  Piezas incluidas en la caja:
                </p>
                <ul className="lista-piezas-instrumental">
                  {paq.piezas.map((pieza, idx) => (
                    <li key={idx}>{pieza}</li>
                  ))}
                </ul>
              </Tarjeta>
            ))}
          </div>
        </div>
      )}

      {pestaña === "salida" && (
        <div className="seccion-salida-vista">
          <Alerta tipo="aviso" titulo="Reglamento de Salida de Bienes">
            Todo préstamo de equipo fuera de las instalaciones de la Facultad de Medicina requiere
            un visto bueno de Coordinación y el registro formal del serial y fecha de retorno.
          </Alerta>

          <Tarjeta titulo="Solicitudes de Traslado de Equipos Externos" destacada>
            <div className="salida-bienes-ejemplo">
              <div className="salida-item">
                <div>
                  <strong>Monitor de Signos Vitales (SN-0001)</strong>
                  <div className="texto-suave">Destino: Jornada de Extensión Universitaria Salud Rural</div>
                  <div className="texto-suave">Retorno pactado: 2026-11-02</div>
                </div>
                <EtiquetaEstado estado="confirmada" textoPersonalizado="Aprobada" />
              </div>

              <div className="salida-item">
                <div>
                  <strong>Desfibrilador de Entrenamiento DEA (SN-0003)</strong>
                  <div className="texto-suave">Destino: Simulación Masiva Cruz Roja Seccional</div>
                  <div className="texto-suave">Retorno pactado: 2026-10-31</div>
                </div>
                <EtiquetaEstado estado="pendiente" textoPersonalizado="En revisión técnica" />
              </div>
            </div>
          </Tarjeta>
        </div>
      )}
    </div>
  );
}

