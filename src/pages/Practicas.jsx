import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Clock,
  Wrench,
  Users,
  Layers,
  PlusCircle,
  Eye,
  Search,
  RotateCcw,
  Volume2,
  MapPin,
  CheckCircle,
  Info,
  AlertTriangle,
  BookOpen
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { calcularRecursos } from "../data/practicas";
import Tarjeta from "../components/Tarjeta";
import Boton from "../components/Boton";
import CampoFormulario from "../components/CampoFormulario";
import Modal from "../components/Modal";
import Tabla from "../components/Tabla";
import Alerta from "../components/Alerta";
import "./Practicas.css";

/**
 * Convierte minutos a formato legible "X h Y min (Z min)"
 */
function formatearDuracion(minutos) {
  if (!minutos) return "0 min";
  const horas = Math.floor(minutos / 60);
  const minRestantes = minutos % 60;
  if (horas === 0) return `${minRestantes} min`;
  if (minRestantes === 0) return `${horas} h (${minutos} min)`;
  return `${horas} h ${minRestantes} min (${minutos} min)`;
}

export default function Practicas() {
  const { practicas, espacios, equipos, paquetes } = useApp();

  // Estados de filtros
  const [filtroTexto, setFiltroTexto] = useState("");
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState("Todas");

  // Estado del modal de detalle
  const [practicaModal, setPracticaModal] = useState(null);
  const [estudiantesInput, setEstudiantesInput] = useState("");

  // Categorías disponibles dinámicas + "Todas"
  const categoriasDisponibles = useMemo(() => {
    const cats = Array.from(
      new Set(practicas.map((p) => p.categoria).filter(Boolean))
    );
    return ["Todas", ...cats];
  }, [practicas]);

  // Filtrado reactivo de prácticas
  const practicasFiltradas = useMemo(() => {
    return practicas.filter((p) => {
      const coincideTexto =
        !filtroTexto.trim() ||
        p.nombre.toLowerCase().includes(filtroTexto.toLowerCase()) ||
        p.descripcion?.toLowerCase().includes(filtroTexto.toLowerCase()) ||
        p.categoria?.toLowerCase().includes(filtroTexto.toLowerCase());

      const coincideCategoria =
        categoriaSeleccionada === "Todas" ||
        p.categoria === categoriaSeleccionada;

      return coincideTexto && coincideCategoria;
    });
  }, [practicas, filtroTexto, categoriaSeleccionada]);

  // Abrir modal de detalle y precargar número de estudiantes
  const abrirDetalle = (practica) => {
    setPracticaModal(practica);
    setEstudiantesInput(String(practica.grupoReferencia || practica.maxEstudiantes || 10));
  };

  const cerrarDetalle = () => {
    setPracticaModal(null);
    setEstudiantesInput("");
  };

  const limpiarFiltros = () => {
    setFiltroTexto("");
    setCategoriaSeleccionada("Todas");
  };

  // Cálculo de recursos dentro del modal
  const maxEstudiantesPractica = practicaModal?.maxEstudiantes || 12;
  const numEstudiantesNum = Number(estudiantesInput);
  const superaAforoMaximo = numEstudiantesNum > maxEstudiantesPractica;
  const numEstudiantesCalculo = superaAforoMaximo
    ? maxEstudiantesPractica
    : Math.max(1, numEstudiantesNum || 1);

  const recursosCalculados = useMemo(() => {
    if (!practicaModal || !practicaModal.recursos) return [];
    return calcularRecursos(practicaModal, numEstudiantesCalculo);
  }, [practicaModal, numEstudiantesCalculo]);

  // Columnas para la tabla de recursos calculados
  const columnasRecursos = [
    {
      header: "Recurso / Insumo",
      clave: "nombre",
      render: (r) => (
        <div className="recurso-tabla-item">
          <strong>{r.nombre}</strong>
          {r.tipo && <span className="recurso-tipo-slug">Slug: {r.tipo}</span>}
        </div>
      ),
    },
    {
      header: "Categoría",
      clave: "categoria",
      render: (r) => (
        <span className={`badge-categoria-recurso badge-cat-${r.categoria}`}>
          {r.categoria === "equipo"
            ? "Equipo"
            : r.categoria === "instrumental"
            ? "Instrumental"
            : "Insumo"}
        </span>
      ),
    },
    {
      header: "Cantidad",
      clave: "cantidad",
      align: "center",
      render: (r) => (
        <span className="recurso-cantidad-resaltada">
          {r.cantidad}
        </span>
      ),
    },
    {
      header: "Criterio de Dotación",
      clave: "criterio",
      render: (r) => (
        <span className="texto-suave texto-criterio">
          {r.estudiantesPorUnidad
            ? `1 por cada ${r.estudiantesPorUnidad} est. (base: ${r.cantidadBase})`
            : `Dotación fija (${r.cantidadBase} unidad${r.cantidadBase > 1 ? "es" : ""})`}
        </span>
      ),
    },
  ];

  return (
    <div className="practicas-pagina">
      {/* 1. Encabezado */}
      <div className="practicas-header">
        <div>
          <h2>Prácticas estandarizadas</h2>
          <p className="texto-suave">
            Al reservar una práctica, el espacio, el cupo y los recursos se asocian automáticamente.
          </p>
        </div>
      </div>

      {/* 2. Barra de Filtros */}
      <div className="practicas-barra-filtros">
        <div className="filtro-campo-busqueda">
          <CampoFormulario
            label="Buscar práctica"
            nombre="busqueda"
            tipo="search"
            valor={filtroTexto}
            onChange={(e) => setFiltroTexto(e.target.value)}
            placeholder="Buscar por nombre, tema o palabra clave..."
          />
        </div>

        <div className="filtro-campo-categoria">
          <CampoFormulario
            label="Módulo / Categoría"
            nombre="categoria"
            tipo="select"
            valor={categoriaSeleccionada}
            onChange={(e) => setCategoriaSeleccionada(e.target.value)}
            opciones={categoriasDisponibles.map((c) => ({
              valor: c,
              texto: c === "Todas" ? "Todas las categorías" : c,
            }))}
          />
        </div>

        {(filtroTexto || categoriaSeleccionada !== "Todas") && (
          <div className="filtro-boton-limpiar">
            <Boton
              variante="fantasma"
              tamaño="md"
              icono={RotateCcw}
              onClick={limpiarFiltros}
            >
              Limpiar
            </Boton>
          </div>
        )}
      </div>

      {/* 3. Catálogo o Estado Vacío */}
      {practicasFiltradas.length === 0 ? (
        <div className="practicas-vacio">
          <Alerta tipo="info" titulo="No se encontraron prácticas">
            No existen prácticas estandarizadas que coincidan con los criterios de búsqueda aplicados.
          </Alerta>
          <div className="practicas-vacio-accion">
            <Boton
              variante="secundario"
              icono={RotateCcw}
              onClick={limpiarFiltros}
            >
              Restablecer filtros
            </Boton>
          </div>
        </div>
      ) : (
        <div className="practicas-grid">
          {practicasFiltradas.map((practica) => {
            const espacioObj = espacios.find((e) => e.id === practica.espacio);
            const nombreEspacio = espacioObj ? espacioObj.nombre : practica.espacio;

            // Recuento de recursos por categoría
            const recursosLista = practica.recursos || [];
            const cantEquipos = recursosLista.filter((r) => r.categoria === "equipo").length;
            const cantInstrumental = recursosLista.filter((r) => r.categoria === "instrumental").length;
            const cantInsumos = recursosLista.filter((r) => r.categoria === "insumo").length;
            const totalRecursos = recursosLista.length;

            return (
              <Tarjeta
                key={practica.id}
                className="tarjeta-practica"
                destacada
              >
                {/* Cabecera de la tarjeta con categoría y ruidosidad */}
                <div className="practica-tarjeta-top">
                  <span className="practica-tag-categoria">
                    {practica.categoria || "Módulo General"}
                  </span>
                  {practica.ruidosa && (
                    <span
                      className="etiqueta-ruidoso"
                      title="Escenario que genera volumen acústico alto"
                    >
                      <Volume2 size={13} aria-hidden="true" />
                      <span>Escenario ruidoso</span>
                    </span>
                  )}
                </div>

                <h3 className="practica-tarjeta-titulo">{practica.nombre}</h3>
                <p className="practica-descripcion">{practica.descripcion}</p>

                {/* Parámetros clave de simulación */}
                <div className="practica-parametros-grid">
                  <div className="parametro-item">
                    <MapPin size={16} className="icono-param" aria-hidden="true" />
                    <div>
                      <span className="param-label">Espacio</span>
                      <strong>{nombreEspacio}</strong>
                    </div>
                  </div>

                  <div className="parametro-item">
                    <Clock size={16} className="icono-param" aria-hidden="true" />
                    <div>
                      <span className="param-label">Duración</span>
                      <strong>{formatearDuracion(practica.duracionMin)}</strong>
                    </div>
                  </div>

                  <div className="parametro-item">
                    <Wrench size={16} className="icono-param" aria-hidden="true" />
                    <div>
                      <span className="param-label">Montaje</span>
                      <strong>{practica.tiempoMontajeMin} min</strong>
                    </div>
                  </div>

                  <div className="parametro-item">
                    <Users size={16} className="icono-param" aria-hidden="true" />
                    <div>
                      <span className="param-label">Cupo Máx.</span>
                      <strong>{practica.maxEstudiantes} estudiantes</strong>
                    </div>
                  </div>
                </div>

                {/* Resumen de dotación requerida */}
                <div className="practica-resumen-dotacion">
                  <div className="dotacion-conteo">
                    <Layers size={15} className="icono-param" aria-hidden="true" />
                    <span>
                      <strong>{totalRecursos} recursos estandarizados</strong>{" "}
                      ({cantEquipos} equipos
                      {cantInstrumental > 0 ? `, ${cantInstrumental} instrumental` : ""}
                      {cantInsumos > 0 ? `, ${cantInsumos} insumos` : ""})
                    </span>
                  </div>
                </div>

                {/* Pie de acciones de la tarjeta */}
                <div className="practica-pie-acciones">
                  <Boton
                    variante="secundario"
                    tamaño="sm"
                    icono={Eye}
                    onClick={() => abrirDetalle(practica)}
                  >
                    Ver detalle
                  </Boton>
                  <Link to={`/reservar?practica=${practica.id}`}>
                    <Boton
                      variante="primario"
                      tamaño="sm"
                      icono={PlusCircle}
                    >
                      Reservar
                    </Boton>
                  </Link>
                </div>
              </Tarjeta>
            );
          })}
        </div>
      )}

      {/* 4. Modal de Detalle y Calculadora de Recursos */}
      {practicaModal && (
        <Modal
          estaAbierto={Boolean(practicaModal)}
          onCerrar={cerrarDetalle}
          titulo={practicaModal.nombre}
          ancho="amplio"
          acciones={
            <div className="modal-acciones-practica">
              <Boton variante="secundario" onClick={cerrarDetalle}>
                Cerrar
              </Boton>
              <Link to={`/reservar?practica=${practicaModal.id}`}>
                <Boton variante="primario" icono={PlusCircle}>
                  Reservar esta práctica
                </Boton>
              </Link>
            </div>
          }
        >
          <div className="practica-modal-contenido">
            {/* Cabecera de metadatos en el modal */}
            <div className="modal-seccion-meta">
              <span className="practica-tag-categoria">
                Módulo: {practicaModal.categoria}
              </span>
              <span className="modal-codigo-id">ID: #{practicaModal.id}</span>
              {practicaModal.ruidosa && (
                <span className="etiqueta-ruidoso">
                  <Volume2 size={13} aria-hidden="true" />
                  <span>Escenario ruidoso</span>
                </span>
              )}
            </div>

            <p className="modal-descripcion-texto">{practicaModal.descripcion}</p>

            {/* Aviso si la duración excede el horario del laboratorio (780 min de 6am a 7pm) */}
            {practicaModal.duracionMin > 780 && (
              <Alerta tipo="aviso" titulo="Horario del laboratorio">
                La duración de esta práctica ({practicaModal.duracionMin} min) excede la jornada continua del laboratorio (6:00 a. m. a 7:00 p. m.). Debe programarse en varias sesiones.
              </Alerta>
            )}

            {/* Ficha técnica general */}
            <div className="modal-ficha-general">
              <div className="ficha-item">
                <span className="ficha-label">Espacio principal</span>
                <strong className="ficha-valor">
                  {espacios.find((e) => e.id === practicaModal.espacio)?.nombre ||
                    practicaModal.espacio}
                </strong>
                {espacios.find((e) => e.id === practicaModal.espacio)?.ubicacion && (
                  <span className="texto-suave ficha-subvalor">
                    {espacios.find((e) => e.id === practicaModal.espacio).ubicacion}
                  </span>
                )}
              </div>

              {practicaModal.espaciosAlternos?.length > 0 && (
                <div className="ficha-item">
                  <span className="ficha-label">Espacios alternos</span>
                  <strong className="ficha-valor">
                    {practicaModal.espaciosAlternos
                      .map((id) => espacios.find((e) => e.id === id)?.nombre || id)
                      .join(", ")}
                  </strong>
                  <span className="texto-suave ficha-subvalor">
                    Sujeto a capacidad máxima de cada sala
                  </span>
                </div>
              )}

              <div className="ficha-item">
                <span className="ficha-label">Duración programada</span>
                <strong className="ficha-valor">
                  {formatearDuracion(practicaModal.duracionMin)}
                </strong>
                <span className="texto-suave ficha-subvalor">
                  {practicaModal.duracionMin} minutos continuos
                </span>
              </div>

              <div className="ficha-item">
                <span className="ficha-label">Tiempo de montaje</span>
                <strong className="ficha-valor">
                  {practicaModal.tiempoMontajeMin} minutos
                </strong>
                <span className="texto-suave ficha-subvalor">
                  Asepsia y alistamiento previo
                </span>
              </div>

              <div className="ficha-item">
                <span className="ficha-label">Capacidad de estudiantes</span>
                <strong className="ficha-valor">
                  Máximo {practicaModal.maxEstudiantes} personas
                </strong>
                <span className="texto-suave ficha-subvalor">
                  Grupo base: {practicaModal.grupoReferencia} estudiantes
                </span>
              </div>
            </div>

            {/* Estaciones o temas de la práctica */}
            {practicaModal.estaciones?.length > 0 && (
              <div className="modal-seccion-bloque">
                <h4 className="modal-seccion-titulo">
                  <BookOpen size={17} className="icono-param" aria-hidden="true" />
                  Estaciones y contenidos de la práctica
                </h4>
                <ul className="modal-lista-estaciones">
                  {practicaModal.estaciones.map((estacion, idx) => (
                    <li key={idx} className="estacion-item">
                      <span className="estacion-numero">{idx + 1}</span>
                      <span>{estacion}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Calculadora interactiva de recursos según estudiantes */}
            <div className="modal-seccion-bloque">
              <h4 className="modal-seccion-titulo">
                <Layers size={17} className="icono-param" aria-hidden="true" />
                Calculadora de recursos según número de estudiantes
              </h4>
              <p className="texto-suave" style={{ marginBottom: "0.85rem" }}>
                Ingresa el tamaño del grupo para calcular automáticamente la dotación exacta de maniquíes, instrumental e insumos requeridos.
              </p>

              <div className="modal-calculadora-control">
                <CampoFormulario
                  label="Número de estudiantes a participar"
                  nombre="estudiantesCalculadora"
                  tipo="number"
                  min={1}
                  max={practicaModal.maxEstudiantes}
                  valor={estudiantesInput}
                  onChange={(e) => setEstudiantesInput(e.target.value)}
                  ayuda={`Rango válido: 1 a ${practicaModal.maxEstudiantes} estudiantes (referencia estándar: ${practicaModal.grupoReferencia}).`}
                />
              </div>

              {superaAforoMaximo && (
                <div style={{ marginTop: "0.75rem", marginBottom: "0.75rem" }}>
                  <Alerta tipo="aviso" titulo="Capacidad máxima superada">
                    El cupo máximo para esta práctica es de {practicaModal.maxEstudiantes} estudiantes según el aforo del espacio. El cálculo de dotación se ajustó automáticamente al límite máximo de {practicaModal.maxEstudiantes}.
                  </Alerta>
                </div>
              )}

              {/* Tabla de dotación calculada */}
              <div className="modal-tabla-recursos-wrapper">
                <Tabla
                  columnas={columnasRecursos}
                  datos={recursosCalculados}
                  mensajeVacio="No hay recursos registrados para esta práctica"
                />
              </div>
            </div>

            {/* Datos por confirmar con el laboratorio (supuestos) */}
            {practicaModal.supuestos?.length > 0 && (
              <div className="modal-seccion-bloque">
                <Alerta tipo="info" titulo="Datos por confirmar con el laboratorio (Mockup)">
                  <p style={{ marginBottom: "0.5rem" }}>
                    Los siguientes parámetros fueron inferidos a partir de los documentos del curso y deberán validarse en la etapa de puesta en marcha:
                  </p>
                  <ul className="modal-lista-supuestos">
                    {practicaModal.supuestos.map((supuesto, idx) => (
                      <li key={idx}>{supuesto}</li>
                    ))}
                  </ul>
                  {practicaModal.fuente && (
                    <div className="modal-fuente-trazabilidad">
                      <strong>Documento fuente:</strong> {practicaModal.fuente}
                    </div>
                  )}
                </Alerta>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
