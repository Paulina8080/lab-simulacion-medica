import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Search, Filter, LayoutGrid, List, TrendingUp, MapPin, Hash, Layers, Wrench, CheckCircle2, CalendarClock } from "lucide-react";
import { useApp } from "../../context/AppContext";
import Tarjeta from "../../components/Tarjeta";
import Boton from "../../components/Boton";
import EtiquetaEstado from "../../components/EtiquetaEstado";
import Tabla from "../../components/Tabla";
import Modal from "../../components/Modal";
import Alerta from "../../components/Alerta";
import { iconoCategoria, puedeGestionar } from "./utilidades";

export default function PanelEquipos({ inventario, filtroEstado, setFiltroEstado, onCambiarEstado }) {
  const { espacios, practicas, rolActual, mostrarNotificacion } = useApp();

  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [vista, setVista] = useState("tarjetas");
  const [seleccionadoId, setSeleccionadoId] = useState(null);

  const categorias = [...new Set(inventario.map((eq) => eq.categoria || "General"))];
  const nombreEspacio = (id) => espacios.find((e) => e.id === id)?.nombre || id;

  const texto = busqueda.trim().toLowerCase();
  const filtrados = inventario.filter((eq) => {
    const coincideTexto = !texto || eq.nombre.toLowerCase().includes(texto) || eq.serial.toLowerCase().includes(texto);
    const coincideEstado = filtroEstado === "todos" || eq.estado === filtroEstado;
    const coincideCategoria = categoria === "todas" || (eq.categoria || "General") === categoria;
    return coincideTexto && coincideEstado && coincideCategoria;
  });

  const masUsados = [...inventario].sort((a, b) => b.usos - a.usos).slice(0, 7);
  const maxUsos = masUsados[0]?.usos || 1;

  const seleccionado = inventario.find((eq) => eq.id === seleccionadoId);
  const practicasDelEquipo = seleccionado ? practicas.filter((p) => p.equipos?.includes(seleccionado.id)) : [];

  const cambiarEstado = (estado) => {
    onCambiarEstado(seleccionado.id, estado);
    mostrarNotificacion(
      estado === "fuera_de_servicio"
        ? `${seleccionado.nombre} quedó fuera de servicio. Las prácticas que lo usan mostrarán alerta.`
        : `${seleccionado.nombre} vuelve a estar disponible.`,
      estado === "fuera_de_servicio" ? "aviso" : "exito"
    );
    setSeleccionadoId(null);
  };

  const limpiarFiltros = () => {
    setBusqueda("");
    setCategoria("todas");
    setFiltroEstado("todos");
  };

  const columnas = [
    {
      header: "Equipo",
      render: (eq) => {
        const Icono = iconoCategoria(eq.categoria);
        return (
          <div className="celda-equipo">
            <span className="icono-categoria"><Icono size={16} /></span>
            <div>
              <strong>{eq.nombre}</strong>
              <div className="texto-mini">{eq.categoria || "General"}</div>
            </div>
          </div>
        );
      }
    },
    { header: "Serial", render: (eq) => <code className="serial-badge">{eq.serial}</code> },
    { header: "Ubicación", render: (eq) => nombreEspacio(eq.ubicacion) },
    { header: "Unidades", align: "center", render: (eq) => eq.cantidadTotal || 1 },
    { header: "Usos", align: "center", render: (eq) => <strong className="texto-primario">{eq.usos}</strong> },
    { header: "Estado", render: (eq) => <EtiquetaEstado estado={eq.estado} /> }
  ];

  return (
    <div className="panel-equipos">
      <div className="panel-equipos-principal">
        <div className="barra-filtros-equipos">
          <div className="busqueda-caja">
            <Search size={16} className="icono-busqueda" />
            <input
              type="search"
              placeholder="Buscar por nombre o serial..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="input-filtro-equipos"
            />
          </div>

          <div className="filtro-select-caja">
            <Filter size={16} />
            <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} className="select-filtro-estado">
              <option value="todos">Todos los estados</option>
              <option value="disponible">Disponible</option>
              <option value="reservado">Reservado</option>
              <option value="fuera_de_servicio">Fuera de servicio</option>
            </select>
          </div>

          <div className="selector-vista" role="group" aria-label="Tipo de vista">
            <button type="button" className={vista === "tarjetas" ? "activo" : ""} onClick={() => setVista("tarjetas")} aria-label="Vista en tarjetas">
              <LayoutGrid size={16} />
            </button>
            <button type="button" className={vista === "tabla" ? "activo" : ""} onClick={() => setVista("tabla")} aria-label="Vista en tabla">
              <List size={16} />
            </button>
          </div>
        </div>

        <div className="chips-categorias">
          <button type="button" className={`chip ${categoria === "todas" ? "activo" : ""}`} onClick={() => setCategoria("todas")}>
            Todas
          </button>
          {categorias.map((cat) => {
            const Icono = iconoCategoria(cat);
            return (
              <button key={cat} type="button" className={`chip ${categoria === cat ? "activo" : ""}`} onClick={() => setCategoria(cat)}>
                <Icono size={14} /> {cat}
              </button>
            );
          })}
        </div>

        <p className="resumen-resultados">
          Mostrando <strong>{filtrados.length}</strong> de {inventario.length} equipos
          {(texto || categoria !== "todas" || filtroEstado !== "todos") && (
            <button type="button" className="enlace-limpiar" onClick={limpiarFiltros}>Limpiar filtros</button>
          )}
        </p>

        {vista === "tabla" ? (
          <Tarjeta padding="ninguno">
            <Tabla
              columnas={columnas}
              datos={filtrados}
              onFilaClick={(eq) => setSeleccionadoId(eq.id)}
              mensajeVacio="No se encontraron equipos con esos filtros."
            />
          </Tarjeta>
        ) : filtrados.length === 0 ? (
          <Tarjeta><p className="texto-suave centrado">No se encontraron equipos con esos filtros.</p></Tarjeta>
        ) : (
          <div className="grid-equipos">
            {filtrados.map((eq) => {
              const Icono = iconoCategoria(eq.categoria);
              return (
                <button key={eq.id} type="button" className={`tarjeta-equipo borde-${eq.estado}`} onClick={() => setSeleccionadoId(eq.id)}>
                  <div className="tarjeta-equipo-top">
                    <span className="icono-categoria grande"><Icono size={20} /></span>
                    <EtiquetaEstado estado={eq.estado} />
                  </div>
                  <strong className="tarjeta-equipo-nombre">{eq.nombre}</strong>
                  <code className="serial-badge">{eq.serial}</code>
                  <div className="tarjeta-equipo-meta">
                    <span><Layers size={13} /> {eq.cantidadTotal || 1} und.</span>
                    <span><TrendingUp size={13} /> {eq.usos} usos</span>
                  </div>
                  <span className="texto-mini"><MapPin size={12} /> {nombreEspacio(eq.ubicacion)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <aside className="panel-equipos-lateral">
        <Tarjeta titulo="Equipos más usados" subtitulo="Prácticas registradas este semestre" accion={<TrendingUp size={18} className="texto-primario" />}>
          <ol className="ranking-uso">
            {masUsados.map((eq, i) => (
              <li key={eq.id}>
                <button type="button" onClick={() => setSeleccionadoId(eq.id)}>
                  <span className="ranking-posicion">{i + 1}</span>
                  <span className="ranking-cuerpo">
                    <span className="ranking-nombre">{eq.nombre}</span>
                    <span className="barra-uso"><span style={{ width: `${(eq.usos / maxUsos) * 100}%` }} /></span>
                  </span>
                  <span className="ranking-valor">{eq.usos}</span>
                </button>
              </li>
            ))}
          </ol>
        </Tarjeta>

        <Tarjeta titulo="Distribución por estado" padding="compacto">
          <BarraDistribucion inventario={inventario} />
        </Tarjeta>
      </aside>

      <Modal
        estaAbierto={Boolean(seleccionado)}
        onCerrar={() => setSeleccionadoId(null)}
        titulo={seleccionado?.nombre}
        ancho="normal"
        acciones={
          seleccionado && (
            <>
              {puedeGestionar(rolActual) ? (
                seleccionado.estado === "fuera_de_servicio" ? (
                  <Boton icono={CheckCircle2} onClick={() => cambiarEstado("disponible")}>Marcar disponible</Boton>
                ) : (
                  <Boton variante="peligro" icono={Wrench} onClick={() => cambiarEstado("fuera_de_servicio")}>Reportar fuera de servicio</Boton>
                )
              ) : (
                <Link to="/reservar"><Boton icono={CalendarClock}>Reservar una práctica</Boton></Link>
              )}
              <Boton variante="secundario" onClick={() => setSeleccionadoId(null)}>Cerrar</Boton>
            </>
          )
        }
      >
        {seleccionado && (
          <div className="detalle-equipo">
            <div className="detalle-encabezado">
              <EtiquetaEstado estado={seleccionado.estado} />
              <span className="texto-suave">{seleccionado.categoria || "General"}</span>
            </div>

            <dl className="detalle-datos">
              <div><dt><Hash size={14} /> Serial</dt><dd><code className="serial-badge">{seleccionado.serial}</code></dd></div>
              <div><dt><MapPin size={14} /> Ubicación</dt><dd>{nombreEspacio(seleccionado.ubicacion)}</dd></div>
              <div><dt><Layers size={14} /> Unidades</dt><dd>{seleccionado.cantidadTotal || 1}</dd></div>
              <div><dt><TrendingUp size={14} /> Usos</dt><dd>{seleccionado.usos} prácticas</dd></div>
            </dl>

            {seleccionado.estado === "fuera_de_servicio" && (
              <Alerta tipo="error" titulo="Equipo fuera de servicio">
                No se puede asignar a reservas hasta que un técnico lo marque como disponible.
              </Alerta>
            )}

            <h4 className="detalle-subtitulo">Prácticas que lo utilizan</h4>
            {practicasDelEquipo.length ? (
              <ul className="lista-practicas-equipo">
                {practicasDelEquipo.map((p) => (
                  <li key={p.id}>
                    <span>{p.nombre}</span>
                    <span className="texto-mini">{nombreEspacio(p.espacio)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="texto-suave">No está asociado a ninguna práctica estandarizada.</p>
            )}

            {!puedeGestionar(rolActual) && (
              <p className="texto-mini nota-rol">Cambia al rol Técnico o Coordinación para reportar novedades del equipo.</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function BarraDistribucion({ inventario }) {
  const total = inventario.length || 1;
  const tramos = [
    { estado: "disponible", texto: "Disponible" },
    { estado: "reservado", texto: "Reservado" },
    { estado: "fuera_de_servicio", texto: "Fuera de servicio" }
  ].map((t) => ({ ...t, cantidad: inventario.filter((eq) => eq.estado === t.estado).length }));

  return (
    <div className="distribucion">
      <div className="distribucion-barra">
        {tramos.map((t) => t.cantidad > 0 && (
          <span key={t.estado} className={`tramo tramo-${t.estado}`} style={{ width: `${(t.cantidad / total) * 100}%` }} />
        ))}
      </div>
      <ul className="distribucion-leyenda">
        {tramos.map((t) => (
          <li key={t.estado}>
            <span className={`punto tramo-${t.estado}`} /> {t.texto}
            <strong>{t.cantidad}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
