import React, { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Send, PackageCheck, MapPin, CalendarClock, User } from "lucide-react";
import { useApp } from "../../context/AppContext";
import Tarjeta from "../../components/Tarjeta";
import Boton from "../../components/Boton";
import Alerta from "../../components/Alerta";
import CampoFormulario from "../../components/CampoFormulario";
import EtiquetaEstado from "../../components/EtiquetaEstado";
import Tabla from "../../components/Tabla";
import { hoyISO, sumarDias } from "../../utils/reglasReserva";
import { formatoFechaHora } from "../../utils/fechas";

const ACTIVAS = ["pendiente", "aprobada", "en_prestamo"];
const MOTIVOS = ["Clase en aula externa", "Práctica en otra sede", "Extensión / comunidad", "Evento institucional", "Otro"];

const ESTADO_PRESTAMO = {
  pendiente: ["pendiente", "Esperando visto bueno"],
  aprobada: ["confirmada", "Aprobado"],
  en_prestamo: ["reservado", "Entregado"],
  devuelta: ["disponible", "Devuelto"],
  rechazada: ["cancelada", "Rechazado"]
};

const elementosDe = (s) => s.elementos || [{ id: s.equipo, cantidad: 1 }];
const seCruzan = (a, b) => a.fechaSalida <= b.fechaRegreso && b.fechaSalida <= a.fechaRegreso;

function formVacio() {
  const salida = sumarDias(hoyISO(), 2);
  return { destino: "", motivo: MOTIVOS[0], fechaSalida: salida, horaSalida: "08:00", fechaRegreso: salida, observaciones: "" };
}

export function FormularioPrestamo({ onVerMisPrestamos }) {
  const { equipos, salidas, usuarioActual, agregarSalida, mostrarNotificacion } = useApp();

  const [form, setForm] = useState(formVacio);
  const [elementos, setElementos] = useState([]);
  const [seleccion, setSeleccion] = useState({ id: "", cantidad: 1 });
  const [errores, setErrores] = useState({});
  const [enviado, setEnviado] = useState(null);

  // Unidades libres de cada equipo en las fechas del préstamo
  const libres = useMemo(() => {
    const mapa = {};
    equipos.forEach((eq) => {
      const total = eq.estado === "fuera_de_servicio" ? 0 : eq.cantidadTotal || 1;
      const usadas = salidas
        .filter((s) => ACTIVAS.includes(s.estado) && form.fechaSalida && form.fechaRegreso && seCruzan(s, form))
        .flatMap(elementosDe)
        .filter((it) => it.id === eq.id)
        .reduce((suma, it) => suma + (Number(it.cantidad) || 1), 0);
      mapa[eq.id] = Math.max(0, total - usadas);
    });
    return mapa;
  }, [equipos, salidas, form.fechaSalida, form.fechaRegreso]);

  const opciones = equipos
    .filter((eq) => eq.estado !== "fuera_de_servicio" && !elementos.some((el) => el.id === eq.id))
    .map((eq) => ({ valor: eq.id, texto: eq.nombre }));

  const nombre = (id) => equipos.find((e) => e.id === id)?.nombre || id;

  const cambiar = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrores((prev) => ({ ...prev, [name]: undefined }));
  };

  const agregar = () => {
    if (!seleccion.id) return setErrores((p) => ({ ...p, elemento: "Elige un elemento del inventario." }));
    const cantidad = Number(seleccion.cantidad);
    if (!(cantidad >= 1)) return setErrores((p) => ({ ...p, elemento: "La cantidad debe ser al menos 1." }));
    setElementos((prev) => [...prev, { id: seleccion.id, cantidad }]);
    setSeleccion({ id: "", cantidad: 1 });
    setErrores((p) => ({ ...p, elemento: undefined, elementos: undefined }));
  };

  const enviar = () => {
    const e = {};
    if (!elementos.length) e.elementos = "Agrega al menos un elemento.";
    if (!form.destino.trim()) e.destino = "Indica el aula o lugar donde se usará.";
    if (!form.fechaSalida) e.fechaSalida = "Elige la fecha de retiro.";
    else if (form.fechaSalida < hoyISO()) e.fechaSalida = "La fecha de retiro no puede ser en el pasado.";
    if (!form.fechaRegreso) e.fechaRegreso = "La fecha de devolución es obligatoria.";
    else if (form.fechaRegreso < form.fechaSalida) e.fechaRegreso = "Debe ser igual o posterior al retiro.";
    if (Object.keys(e).length) return setErrores(e);

    const nueva = agregarSalida({
      ...form,
      tipo: "prestamo",
      elementos,
      equipo: elementos[0].id,
      solicitante: usuarioActual.nombre
    });
    mostrarNotificacion("Solicitud de préstamo enviada. El laboratorio debe dar el visto bueno.", "exito");
    setEnviado(nueva);
  };

  const reiniciar = () => {
    setForm(formVacio());
    setElementos([]);
    setErrores({});
    setEnviado(null);
  };

  if (enviado) {
    return (
      <Tarjeta className="prestamo-exito">
        <div className="prestamo-exito-icono"><PackageCheck size={36} /></div>
        <h3>Solicitud de préstamo enviada</h3>
        <p className="texto-suave">Código <strong>#{enviado.id}</strong> • registrada el {formatoFechaHora(enviado.fechaSolicitud)}</p>
        <ul className="prestamo-exito-lista">
          {enviado.elementos.map((el) => <li key={el.id}>{nombre(el.id)} <strong>×{el.cantidad}</strong></li>)}
        </ul>
        <p>Retiro el <strong>{formatoFechaHora(enviado.fechaSalida, false)}</strong> a las {enviado.horaSalida} • devolución el <strong>{formatoFechaHora(enviado.fechaRegreso, false)}</strong></p>
        <p className="texto-suave">Te avisaremos cuando Coordinación apruebe el préstamo. Mientras tanto queda en estado pendiente.</p>
        <div className="prestamo-exito-acciones">
          <Boton variante="secundario" onClick={onVerMisPrestamos}>Ver mis préstamos</Boton>
          <Boton icono={Plus} onClick={reiniciar}>Nueva solicitud</Boton>
        </div>
      </Tarjeta>
    );
  }

  return (
    <div className="prestamo-grid">
      <div className="prestamo-col">
        <Alerta tipo="info" titulo="Préstamo sin reserva de espacio">
          Úsalo cuando solo necesitas sacar elementos del laboratorio, por ejemplo para una clase en un aula externa.
        </Alerta>

        <Tarjeta titulo="1. Elementos que necesitas" subtitulo="El laboratorio validará la disponibilidad de lo que solicites">
          <div className="prestamo-agregar">
            <CampoFormulario
              label="Elemento"
              nombre="elemento"
              tipo="select"
              valor={seleccion.id}
              onChange={(e) => setSeleccion((p) => ({ ...p, id: e.target.value }))}
              opciones={opciones}
              placeholder="Selecciona del inventario"
              error={errores.elemento}
            />
            <CampoFormulario
              label="Cantidad"
              nombre="cantidadPrestamo"
              tipo="number"
              min={1}
              max={99}
              valor={seleccion.cantidad}
              onChange={(e) => setSeleccion((p) => ({ ...p, cantidad: e.target.value }))}
            />
            <Boton variante="secundario" icono={Plus} onClick={agregar} className="prestamo-btn-agregar">Agregar</Boton>
          </div>

          {errores.elementos && <span className="campo-mensaje-error">{errores.elementos}</span>}

          {elementos.length === 0 ? (
            <p className="texto-suave prestamo-vacio">Aún no has agregado elementos.</p>
          ) : (
            <ul className="prestamo-lista">
              {elementos.map((el) => (
                <li key={el.id}>
                  <span>
                    <strong>{nombre(el.id)}</strong>
                    <span className={`reservar-unidades ${el.cantidad <= libres[el.id] ? "ok" : "falta"}`}>
                      {el.cantidad <= libres[el.id] ? "Disponible" : "Esta cantidad podría no estar disponible. El laboratorio lo validará y te informará."}
                    </span>
                  </span>
                  <button type="button" className="btn-quitar-elemento" onClick={() => setElementos((prev) => prev.filter((x) => x.id !== el.id))} aria-label={`Quitar ${nombre(el.id)}`}>
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>

        <Tarjeta titulo="2. Uso y fechas">
          <div className="reservar-fila-doble">
            <CampoFormulario label="Lugar de uso" nombre="destino" valor={form.destino} onChange={cambiar} error={errores.destino} requerido placeholder="Ej. Aula 207, Bloque 7" />
            <CampoFormulario label="Motivo" nombre="motivo" tipo="select" valor={form.motivo} onChange={cambiar} opciones={MOTIVOS} />
          </div>
          <div className="reservar-fila-triple">
            <CampoFormulario label="Fecha de retiro" nombre="fechaSalida" tipo="date" min={hoyISO()} valor={form.fechaSalida} onChange={cambiar} error={errores.fechaSalida} requerido />
            <CampoFormulario label="Hora de retiro" nombre="horaSalida" tipo="time" min="06:00" max="19:00" valor={form.horaSalida} onChange={cambiar} />
            <CampoFormulario label="Fecha de devolución" nombre="fechaRegreso" tipo="date" min={form.fechaSalida || hoyISO()} valor={form.fechaRegreso} onChange={cambiar} error={errores.fechaRegreso} requerido />
          </div>
          <CampoFormulario label="Observaciones" nombre="observaciones" tipo="textarea" filas={2} valor={form.observaciones} onChange={cambiar} placeholder="Cuidados especiales, persona que recoge, etc." />
        </Tarjeta>
      </div>

      <aside className="prestamo-resumen">
        <Tarjeta titulo="Resumen del préstamo">
          <div className="prestamo-resumen-fila"><User size={15} /> {usuarioActual.nombre}</div>
          <div className="prestamo-resumen-fila"><MapPin size={15} /> {form.destino || "Lugar por definir"}</div>
          <div className="prestamo-resumen-fila"><CalendarClock size={15} /> {formatoFechaHora(form.fechaSalida, false)} → {formatoFechaHora(form.fechaRegreso, false)}</div>
          <div className="prestamo-resumen-total">
            <span>Elementos</span>
            <strong>{elementos.reduce((s, el) => s + el.cantidad, 0)}</strong>
          </div>
          <p className="texto-mini">La solicitud queda pendiente hasta el visto bueno de Coordinación. El técnico registra la entrega y la devolución.</p>
          <Boton icono={Send} onClick={enviar} className="prestamo-btn-enviar">Enviar solicitud</Boton>
        </Tarjeta>
      </aside>
    </div>
  );
}

export function MisPrestamos({ resaltada }) {
  const { salidas, equipos, usuarioActual } = useApp();
  // Llegada desde una notificación: desplaza hasta el elemento resaltado
  useEffect(() => {
    if (!resaltada) return;
    const t = setTimeout(() => {
      const el = document.querySelector(`[data-fila-id="${CSS.escape(resaltada)}"]`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
    return () => clearTimeout(t);
  }, [resaltada]);

  const mios = salidas.filter((s) => s.solicitanteId === usuarioActual.id || s.solicitante === usuarioActual.nombre);
  const nombre = (id) => equipos.find((e) => e.id === id)?.nombre || id;

  const columnas = [
    {
      header: "Elementos",
      render: (s) => (
        <div>
          <strong>{elementosDe(s).map((el) => `${nombre(el.id)}${el.cantidad > 1 ? ` ×${el.cantidad}` : ""}`).join(", ")}</strong>
          <div className="texto-mini">#{s.id} • {s.destino}</div>
        </div>
      )
    },
    { header: "Retiro", render: (s) => `${s.fechaSalida}${s.horaSalida ? ` ${s.horaSalida}` : ""}` },
    { header: "Devolución", render: (s) => s.fechaRegreso },
    { header: "Solicitado", render: (s) => <span className="texto-mini">{formatoFechaHora(s.fechaSolicitud)}</span> },
    {
      header: "Estado",
      render: (s) => {
        const [estado, texto] = ESTADO_PRESTAMO[s.estado] || ["pendiente", s.estado];
        return <EtiquetaEstado estado={estado} textoPersonalizado={texto} />;
      }
    }
  ];

  return (
    <Tarjeta titulo="Mis préstamos de elementos" subtitulo="Solicitudes para sacar elementos del laboratorio sin reservar espacio" padding="ninguno">
      <Tabla columnas={columnas} datos={mios} claseFila={(s) => (s.id === resaltada ? "tabla-fila-resaltada" : "")} mensajeVacio="No tienes préstamos solicitados." />
    </Tarjeta>
  );
}
