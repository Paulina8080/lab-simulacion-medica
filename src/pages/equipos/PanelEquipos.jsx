import React, { useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  Filter,
  LayoutGrid,
  List,
  TrendingUp,
  MapPin,
  Hash,
  Layers,
  Wrench,
  CheckCircle2,
  CalendarClock,
  Camera,
  Clock,
  Package
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import Tarjeta from "../../components/Tarjeta";
import Boton from "../../components/Boton";
import EtiquetaEstado from "../../components/EtiquetaEstado";
import Tabla from "../../components/Tabla";
import Modal from "../../components/Modal";
import Alerta from "../../components/Alerta";
import { iconoCategoria, puedeGestionar } from "./utilidades";
import { calcularHorasUsoEquipo } from "../../utils/trazabilidad";

export default function PanelEquipos({ inventario, filtroEstado, setFiltroEstado, onCambiarEstado }) {
  const { espacios, practicas, rolActual, mostrarNotificacion, reservas, actualizarEquipo } = useApp();

  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [vista, setVista] = useState("tarjetas");
  const [seleccionadoId, setSeleccionadoId] = useState(null);
  const inputFotoRef = useRef(null);

  const categorias = [...new Set(inventario.map((eq) => eq.categoria || "General"))];
  const nombreEspacio = (id) => espacios.find((e) => e.id === id)?.nombre || id;

  const texto = busqueda.trim().toLowerCase();
  const filtrados = inventario.filter((eq) => {
    const coincideTexto =
      !texto ||
      eq.nombre.toLowerCase().includes(texto) ||
      (eq.serial && eq.serial.toLowerCase().includes(texto)) ||
      (eq.numeroInventario && String(eq.numeroInventario).toLowerCase().includes(texto));
    const coincideEstado = filtroEstado === "todos" || eq.estado === filtroEstado;
    const coincideCategoria = categoria === "todas" || (eq.categoria || "General") === categoria;
    return coincideTexto && coincideEstado && coincideCategoria;
  });

  // Ranking ordenado por horas acumuladas de uso (Ítem 2 - A.4)
  const masUsados = [...inventario]
    .map((eq) => ({
      ...eq,
      horasCalculadas: eq.horasUso ?? calcularHorasUsoEquipo(eq.id, reservas)
    }))
    .sort((a, b) => b.horasCalculadas - a.horasCalculadas)
    .slice(0, 7);

  const maxHoras = Math.max(...masUsados.map((eq) => eq.horasCalculadas), 1);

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

  // Redimensión en cliente a thumbnail en Canvas (Ítem 2 - A.3)
  const manejarCambioFoto = (e) => {
    const archivo = e.target.files?.[0];
    if (!archivo || !seleccionado) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxDim = 300;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxDim) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          }
        } else {
          if (height > maxDim) {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);

        actualizarEquipo(seleccionado.id, { fotoUrl: dataUrl });
        mostrarNotificacion(`Foto actualizada para ${seleccionado.nombre}.`, "exito");
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(archivo);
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
            {eq.fotoUrl ? (
              <img src={eq.fotoUrl} alt={eq.nombre} style={{ width: 32, height: 32, borderRadius: 4, objectFit: "cover" }} />
            ) : (
              <span className="icono-categoria"><Icono size={16} /></span>
            )}
            <div>
              <strong>{eq.nombre}</strong>
              <div className="texto-mini" style={{ gap: "0.35rem", alignItems: "center" }}>
                <span>{eq.categoria || "General"}</span>
                <span className={`badge-tipo-control ${eq.control === "cantidad" ? "badge-control-cantidad" : "badge-control-unidad"}`}>
                  {eq.control === "cantidad" ? "Por cantidad" : "Por unidad"}
                </span>
              </div>
            </div>
          </div>
        );
      }
    },
    {
      header: "Nº Inventario / Serial",
      render: (eq) => (
        <div>
          <code className="serial-badge">{eq.numeroInventario || eq.serial}</code>
          {eq.numeroInventario && eq.serial && eq.numeroInventario !== eq.serial && (
            <div className="texto-mini" style={{ color: "var(--texto-suave)" }}>S/N: {eq.serial}</div>
          )}
        </div>
      )
    },
    { header: "Ubicación", render: (eq) => nombreEspacio(eq.ubicacion) },
    {
      header: "Unidades",
      align: "center",
      render: (eq) => {
        if (eq.control === "cantidad") {
          const fuera = eq.cantidadFueraDeServicio || 0;
          const total = eq.cantidadTotal || 1;
          const disponibles = Math.max(0, total - fuera);
          return (
            <span title={`${total} total, ${fuera} fuera de servicio`}>
              <strong>{disponibles}</strong> / {total} disp.
            </span>
          );
        }
        return eq.cantidadTotal || 1;
      }
    },
    {
      header: "Horas de uso",
      align: "center",
      render: (eq) => {
        const h = eq.horasUso ?? calcularHorasUsoEquipo(eq.id, reservas);
        return <strong className="texto-primario">{h} h</strong>;
      }
    },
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
              placeholder="Buscar por nombre, serial o Nº inventario..."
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
              const horas = eq.horasUso ?? calcularHorasUsoEquipo(eq.id, reservas);
              return (
                <button key={eq.id} type="button" className={`tarjeta-equipo borde-${eq.estado}`} onClick={() => setSeleccionadoId(eq.id)}>
                  <div className="tarjeta-equipo-top">
                    {eq.fotoUrl ? (
                      <img src={eq.fotoUrl} alt={eq.nombre} style={{ width: 40, height: 40, borderRadius: 6, objectFit: "cover" }} />
                    ) : (
                      <span className="icono-categoria grande"><Icono size={20} /></span>
                    )}
                    <EtiquetaEstado estado={eq.estado} />
                  </div>
                  <strong className="tarjeta-equipo-nombre">{eq.nombre}</strong>
                  <div style={{ display: "flex", gap: "0.4rem", alignItems: "center", flexWrap: "wrap" }}>
                    <code className="serial-badge">{eq.numeroInventario || eq.serial}</code>
                    <span className={`badge-tipo-control ${eq.control === "cantidad" ? "badge-control-cantidad" : "badge-control-unidad"}`}>
                      {eq.control === "cantidad" ? "Cantidad" : "Unidad"}
                    </span>
                  </div>
                  <div className="tarjeta-equipo-meta">
                    <span>
                      <Layers size={13} />{" "}
                      {eq.control === "cantidad"
                        ? `${(eq.cantidadTotal || 1) - (eq.cantidadFueraDeServicio || 0)}/${eq.cantidadTotal || 1} und.`
                        : `${eq.cantidadTotal || 1} und.`}
                    </span>
                    <span><Clock size={13} /> {horas} h</span>
                  </div>
                  <span className="texto-mini"><MapPin size={12} /> {nombreEspacio(eq.ubicacion)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <aside className="panel-equipos-lateral">
        <Tarjeta titulo="Equipos más usados" subtitulo="Horas acumuladas este semestre" accion={<TrendingUp size={18} className="texto-primario" />}>
          <ol className="ranking-uso">
            {masUsados.map((eq, i) => (
              <li key={eq.id}>
                <button type="button" onClick={() => setSeleccionadoId(eq.id)}>
                  <span className="ranking-posicion">{i + 1}</span>
                  <span className="ranking-cuerpo">
                    <span className="ranking-nombre">{eq.nombre}</span>
                    <span className="barra-uso"><span style={{ width: `${(eq.horasCalculadas / maxHoras) * 100}%` }} /></span>
                  </span>
                  <span className="ranking-valor">{eq.horasCalculadas} h</span>
                </button>
              </li>
            ))}
          </ol>
        </Tarjeta>

        <Tarjeta titulo="Distribución por estado" padding="compacto">
          <BarraDistribucion inventario={inventario} />
        </Tarjeta>
      </aside>

      {/* Modal detalle del equipo con foto y gestión de unidades */}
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
            {/* Foto y botón de cambio con redimensión a thumbnail (Ítem 2 - A.3) */}
            <div className="foto-equipo-caja">
              {seleccionado.fotoUrl ? (
                <img src={seleccionado.fotoUrl} alt={seleccionado.nombre} className="foto-equipo-img" />
              ) : (
                <div className="foto-equipo-placeholder">
                  <Package size={36} />
                </div>
              )}
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: "0.9rem", marginBottom: "0.25rem" }}>
                  Fotografía del equipo
                </div>
                <div className="texto-mini" style={{ color: "var(--texto-suave)", marginBottom: "0.5rem" }}>
                  Optimizado automáticamente en miniatura (thumbnail) de 300px.
                </div>
                {puedeGestionar(rolActual) && (
                  <>
                    <input
                      type="file"
                      ref={inputFotoRef}
                      accept="image/*"
                      style={{ display: "none" }}
                      onChange={manejarCambioFoto}
                    />
                    <Boton
                      variante="secundario"
                      tamaño="sm"
                      icono={Camera}
                      onClick={() => inputFotoRef.current?.click()}
                    >
                      {seleccionado.fotoUrl ? "Cambiar foto" : "Subir foto"}
                    </Boton>
                  </>
                )}
              </div>
            </div>

            <div className="detalle-encabezado">
              <EtiquetaEstado estado={seleccionado.estado} />
              <span className="texto-suave">{seleccionado.categoria || "General"}</span>
              <span className={`badge-tipo-control ${seleccionado.control === "cantidad" ? "badge-control-cantidad" : "badge-control-unidad"}`}>
                Control {seleccionado.control === "cantidad" ? "por cantidad" : "por unidad"}
              </span>
            </div>

            {seleccionado.descripcion && (
              <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--texto-suave)" }}>
                {seleccionado.descripcion}
              </p>
            )}

            <dl className="detalle-datos">
              <div>
                <dt><Hash size={14} /> Nº Inventario / Placa</dt>
                <dd><code className="serial-badge">{seleccionado.numeroInventario || seleccionado.serial}</code></dd>
              </div>
              <div>
                <dt><Hash size={14} /> Serial de Fábrica</dt>
                <dd><code className="serial-badge">{seleccionado.serial}</code></dd>
              </div>
              <div>
                <dt><MapPin size={14} /> Ubicación</dt>
                <dd>{nombreEspacio(seleccionado.ubicacion)}</dd>
              </div>
              <div>
                <dt><Clock size={14} /> Uso acumulado</dt>
                <dd className="texto-primario">
                  {seleccionado.horasUso ?? calcularHorasUsoEquipo(seleccionado.id, reservas)} horas
                </dd>
              </div>
              <div>
                <dt><Layers size={14} /> Total de unidades</dt>
                <dd>{seleccionado.cantidadTotal || 1} und.</dd>
              </div>
              <div>
                <dt><Wrench size={14} /> Fuera de servicio</dt>
                <dd>{seleccionado.cantidadFueraDeServicio || 0} und.</dd>
              </div>
            </dl>

            {/* Ajuste rápido de unidades fuera de servicio para equipos por cantidad */}
            {seleccionado.control === "cantidad" && puedeGestionar(rolActual) && (
              <div style={{ background: "var(--fondo-suave)", border: "1px solid var(--borde)", borderRadius: "var(--radio-md)", padding: "0.75rem" }}>
                <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Gestión de unidades operativas:</span>
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginTop: "0.5rem" }}>
                  <button
                    type="button"
                    className="btn-estado-montaje"
                    disabled={(seleccionado.cantidadFueraDeServicio || 0) <= 0}
                    onClick={() => {
                      const nuevo = Math.max(0, (seleccionado.cantidadFueraDeServicio || 0) - 1);
                      actualizarEquipo(seleccionado.id, {
                        cantidadFueraDeServicio: nuevo,
                        estado: nuevo >= seleccionado.cantidadTotal ? "fuera_de_servicio" : "disponible"
                      });
                    }}
                  >
                    + 1 unidad disponible
                  </button>
                  <button
                    type="button"
                    className="btn-estado-montaje"
                    disabled={(seleccionado.cantidadFueraDeServicio || 0) >= seleccionado.cantidadTotal}
                    onClick={() => {
                      const nuevo = (seleccionado.cantidadFueraDeServicio || 0) + 1;
                      actualizarEquipo(seleccionado.id, {
                        cantidadFueraDeServicio: nuevo,
                        estado: nuevo >= seleccionado.cantidadTotal ? "fuera_de_servicio" : seleccionado.estado
                      });
                    }}
                  >
                    - 1 unidad (dañada/taller)
                  </button>
                </div>
              </div>
            )}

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
