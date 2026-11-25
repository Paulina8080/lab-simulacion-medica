import React, { useEffect, useState } from "react";
import useResaltadoTemporal from "../hooks/useResaltadoTemporal";
import { Stethoscope, Package, Truck, Boxes, CheckCircle2, Clock, Wrench } from "lucide-react";
import { useApp } from "../context/AppContext";
import PanelEquipos from "./equipos/PanelEquipos";
import PanelPaquetes from "./equipos/PanelPaquetes";
import PanelSalidas from "./equipos/PanelSalidas";
import AltaEquipos from "./equipos/AltaEquipos";
import { puedeGestionar } from "./equipos/utilidades";
import "./Equipos.css";

export default function Equipos() {
  const { equipos, paquetes, rolActual, salidas, setSalidas } = useApp();

  // Llegada desde una notificación: ?salida=ID abre "Salida de bienes" resaltando esa solicitud
  const { resaltado: salidaResaltada, llegada: llegadaSalida } = useResaltadoTemporal("salida");
  const [pestana, setPestana] = useState(llegadaSalida ? "salida" : "equipos");
  useEffect(() => {
    if (llegadaSalida) setPestana("salida");
  }, [llegadaSalida]);
  const [filtroEstado, setFiltroEstado] = useState("todos");
  // Cambios de estado hechos en la demo; no se persisten ni afectan otras pantallas
  const [estadosLocales, setEstadosLocales] = useState({});

  const inventario = equipos.map((eq) =>
    estadosLocales[eq.id] ? { ...eq, estado: estadosLocales[eq.id] } : eq
  );

  const unidades = (lista) => lista.reduce((suma, eq) => suma + (eq.cantidadTotal || 1), 0);
  const porEstado = (estado) => inventario.filter((eq) => eq.estado === estado);

  const indicadores = [
    { id: "todos", etiqueta: "Unidades en inventario", valor: unidades(inventario), detalle: `${inventario.length} referencias`, icono: Boxes, clase: "kpi-total" },
    { id: "disponible", etiqueta: "Disponibles", valor: porEstado("disponible").length, detalle: `${unidades(porEstado("disponible"))} unidades`, icono: CheckCircle2, clase: "kpi-disponible" },
    { id: "reservado", etiqueta: "Reservados", valor: porEstado("reservado").length, detalle: `${unidades(porEstado("reservado"))} unidades`, icono: Clock, clase: "kpi-reservado" },
    { id: "fuera_de_servicio", etiqueta: "Fuera de servicio", valor: porEstado("fuera_de_servicio").length, detalle: "requieren revisión", icono: Wrench, clase: "kpi-fuera" }
  ];

  const salidasActivas = salidas.filter((s) => s.estado === "en_prestamo" || s.estado === "pendiente").length;

  const pestanas = [
    { id: "equipos", texto: "Equipos", icono: Stethoscope, conteo: inventario.length },
    { id: "paquetes", texto: "Instrumental", icono: Package, conteo: paquetes.length },
    { id: "salida", texto: "Salida de bienes", icono: Truck, conteo: salidasActivas }
  ];

  const irAEstado = (estado) => {
    setFiltroEstado(estado);
    setPestana("equipos");
  };

  return (
    <div className="equipos-pagina">
      <div className="equipos-header">
        <div>
          <h2>Equipos e Inventario</h2>
          <p className="texto-suave">Simuladores, instrumental del quirófano y préstamos fuera de la facultad</p>
        </div>

        {puedeGestionar(rolActual) && <AltaEquipos />}

        <div className="pestanas-control" role="tablist">
          {pestanas.map(({ id, texto, icono: Icono, conteo }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={pestana === id}
              className={`btn-pestana ${pestana === id ? "activo" : ""}`}
              onClick={() => setPestana(id)}
            >
              <Icono size={16} /> {texto}
              <span className="pestana-conteo">{conteo}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="kpis-equipos">
        {indicadores.map(({ id, etiqueta, valor, detalle, icono: Icono, clase }) => (
          <button
            key={id}
            type="button"
            className={`kpi-equipo ${clase} ${pestana === "equipos" && filtroEstado === id ? "seleccionado" : ""}`}
            onClick={() => irAEstado(id)}
          >
            <span className="kpi-icono"><Icono size={20} /></span>
            <span className="kpi-textos">
              <span className="kpi-etiqueta">{etiqueta}</span>
              <span className="kpi-valor">{valor}</span>
              <span className="kpi-detalle">{detalle}</span>
            </span>
          </button>
        ))}
      </div>

      {pestana === "equipos" && (
        <PanelEquipos
          inventario={inventario}
          filtroEstado={filtroEstado}
          setFiltroEstado={setFiltroEstado}
          onCambiarEstado={(id, estado) => setEstadosLocales((prev) => ({ ...prev, [id]: estado }))}
        />
      )}

      {pestana === "paquetes" && <PanelPaquetes />}

      {pestana === "salida" && (
        <PanelSalidas salidas={salidas} setSalidas={setSalidas} inventario={inventario} resaltada={salidaResaltada} />
      )}
    </div>
  );
}
