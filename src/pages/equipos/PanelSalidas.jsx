import React, { useState } from "react";
import { Plus, User, MapPin, CalendarClock, Check, X, Truck, Undo2, AlertTriangle, Download, ShieldCheck } from "lucide-react";
import { useApp } from "../../context/AppContext";
import Tarjeta from "../../components/Tarjeta";
import Boton from "../../components/Boton";
import EtiquetaEstado from "../../components/EtiquetaEstado";
import Modal from "../../components/Modal";
import Alerta from "../../components/Alerta";
import CampoFormulario from "../../components/CampoFormulario";
import { diasEntre, formatoFecha, hoyISO, puedeGestionar } from "./utilidades";
import { generarPDFSalidaBienes } from "../../utils/trazabilidad";

const PASOS = ["Solicitada", "Visto bueno (Vigilancia e Inv.)", "Fuera de sede", "Devuelta"];
const PASO_POR_ESTADO = { pendiente: 0, aprobada: 1, en_prestamo: 2, devuelta: 3, rechazada: 0 };

const FILTROS = [
  { id: "todas", texto: "Todas" },
  { id: "pendiente", texto: "Por aprobar" },
  { id: "aprobada", texto: "Aprobadas" },
  { id: "en_prestamo", texto: "Fuera de sede" },
  { id: "vencida", texto: "Vencidas" },
  { id: "cerradas", texto: "Cerradas" }
];

const FORM_VACIO = { equipo: "", solicitante: "", destino: "", motivo: "Docencia", fechaSalida: "", fechaRegreso: "" };

const estaVencida = (s, hoy) => s.estado === "en_prestamo" && s.fechaRegreso < hoy;

function EstadoSalida({ salida, hoy }) {
  if (estaVencida(salida, hoy)) return <EtiquetaEstado estado="cancelada" textoPersonalizado="Regreso vencido" />;
  const mapa = {
    pendiente: ["pendiente", "Esperando visto bueno"],
    aprobada: ["confirmada", "Aprobada"],
    en_prestamo: ["reservado", "Fuera de sede"],
    devuelta: ["disponible", "Devuelta"],
    rechazada: ["cancelada", "Rechazada"]
  };
  const [estado, texto] = mapa[salida.estado];
  return <EtiquetaEstado estado={estado} textoPersonalizado={texto} />;
}

export default function PanelSalidas({ salidas, setSalidas, inventario, resaltada }) {
  const { rolActual, usuarioActual, mostrarNotificacion, actualizarSalida } = useApp();
  const hoy = hoyISO();

  const [filtro, setFiltro] = useState("todas");

  const [formAbierto, setFormAbierto] = useState(false);
  const [form, setForm] = useState(FORM_VACIO);
  const [errores, setErrores] = useState({});

  const [salidaARechazar, setSalidaARechazar] = useState(null);
  const [motivoRechazo, setMotivoRechazo] = useState("");
  const [errorMotivo, setErrorMotivo] = useState("");

  const equipo = (id) => inventario.find((eq) => eq.id === id);
  const esCoordinacion = rolActual === "Coordinación" || rolActual === "coordinacion";

  const conteo = {
    pendiente: salidas.filter((s) => s.estado === "pendiente").length,
    fuera: salidas.filter((s) => s.estado === "en_prestamo").length,
    vencidas: salidas.filter((s) => estaVencida(s, hoy)).length
  };

  const visibles = salidas.filter((s) => {
    if (filtro === "todas") return true;
    if (filtro === "vencida") return estaVencida(s, hoy);
    if (filtro === "cerradas") return s.estado === "devuelta" || s.estado === "rechazada";
    return s.estado === filtro;
  });

  const actualizar = (id, cambios, mensaje, tipo = "exito") => {
    if (actualizarSalida) {
      actualizarSalida(id, cambios, mensaje, tipo);
    } else {
      setSalidas((prev) => prev.map((s) => (s.id === id ? { ...s, ...cambios } : s)));
      mostrarNotificacion(mensaje, tipo);
    }
  };

  const abrirRechazo = (s) => {
    setSalidaARechazar(s);
    setMotivoRechazo("");
    setErrorMotivo("");
  };

  const confirmarRechazo = () => {
    if (!motivoRechazo.trim()) {
      setErrorMotivo("Debes ingresar obligatoriamente el motivo del rechazo.");
      return;
    }
    actualizar(
      salidaARechazar.id,
      { estado: "rechazada", observacion: motivoRechazo.trim() },
      `Solicitud #${salidaARechazar.id} rechazada.`,
      "aviso"
    );
    setSalidaARechazar(null);
    setMotivoRechazo("");
  };

  const abrirFormulario = () => {
    setForm({ ...FORM_VACIO, solicitante: usuarioActual?.nombre || "" });
    setErrores({});
    setFormAbierto(true);
  };

  const cambiar = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrores((prev) => ({ ...prev, [name]: undefined }));
  };

  const enviar = () => {
    const nuevos = {};
    if (!form.equipo) nuevos.equipo = "Selecciona el equipo que sale.";
    if (!form.solicitante.trim()) nuevos.solicitante = "Indica quién responde por el equipo.";
    if (!form.destino.trim()) nuevos.destino = "Indica a dónde va el equipo.";
    if (!form.fechaSalida) nuevos.fechaSalida = "Elige la fecha de salida.";
    else if (form.fechaSalida < hoy) nuevos.fechaSalida = "La salida no puede ser en el pasado.";
    if (!form.fechaRegreso) nuevos.fechaRegreso = "La fecha tentativa de regreso es obligatoria.";
    else if (form.fechaSalida && form.fechaRegreso < form.fechaSalida) nuevos.fechaRegreso = "Debe ser igual o posterior a la salida.";

    if (Object.keys(nuevos).length) {
      setErrores(nuevos);
      return;
    }

    const nueva = {
      ...form,
      id: `sal-${Date.now().toString().slice(-4)}`,
      estado: "pendiente",
      vistoBuenoInventarios: false,
      vistoBuenoVigilancia: false
    };
    setSalidas((prev) => [nueva, ...prev]);
    setFormAbierto(false);
    setFiltro("todas");
    mostrarNotificacion("Solicitud de salida radicada. Requiere visto bueno de Inventarios y Vigilancia.", "exito");
  };

  const equiposDisponibles = inventario
    .filter((eq) => eq.estado === "disponible")
    .map((eq) => ({ valor: eq.id, texto: `${eq.nombre}${eq.numeroInventario ? ` (${eq.numeroInventario})` : ""}` }));

  const diasTexto = (s) => {
    if (s.estado !== "en_prestamo" && s.estado !== "aprobada") return null;
    const dias = diasEntre(hoy, s.fechaRegreso);
    if (dias < 0) return { texto: `Vencido hace ${-dias} día(s)`, clase: "vencido" };
    if (dias === 0) return { texto: "Regresa hoy", clase: "pronto" };
    return { texto: `Regresa en ${dias} día(s)`, clase: dias <= 2 ? "pronto" : "" };
  };

  return (
    <div className="seccion-salida-vista">
      {conteo.vencidas > 0 && (
        <Alerta tipo="error" titulo={`${conteo.vencidas} equipo(s) no han regresado en la fecha pactada`}>
          Contacta al responsable y registra la devolución apenas el equipo llegue al laboratorio.
        </Alerta>
      )}

      <div className="resumen-salidas">
        <div className="resumen-item"><span className="resumen-num naranja">{conteo.pendiente}</span> por visto bueno</div>
        <div className="resumen-item"><span className="resumen-num azul">{conteo.fuera}</span> fuera de sede</div>
        <div className="resumen-item"><span className="resumen-num rojo">{conteo.vencidas}</span> vencidas</div>
        {!esCoordinacion && (
          <Boton icono={Plus} onClick={abrirFormulario} className="resumen-boton">Nueva solicitud de salida</Boton>
        )}
      </div>

      <div className="chips-categorias">
        {FILTROS.map((f) => (
          <button key={f.id} type="button" className={`chip ${filtro === f.id ? "activo" : ""}`} onClick={() => setFiltro(f.id)}>
            {f.texto}
          </button>
        ))}
      </div>

      {visibles.length === 0 && <Tarjeta><p className="texto-suave centrado">No hay solicitudes en esta categoría.</p></Tarjeta>}

      <div className="lista-salidas">
        {visibles.map((s) => {
          const items = s.elementos || [{ id: s.equipo, cantidad: 1 }];
          const eq = items.length === 1 ? equipo(items[0].id) : null;
          const paso = PASO_POR_ESTADO[s.estado];
          const dias = diasTexto(s);
          return (
            <Tarjeta key={s.id} data-fila-id={s.id} className={`salida-tarjeta ${estaVencida(s, hoy) ? "salida-vencida" : ""} ${s.id === resaltada ? "tarjeta-resaltada" : ""}`} padding="compacto">
              <div className="salida-cabecera">
                <div>
                  <strong>
                    {items.map((it) => `${equipo(it.id)?.nombre || it.id}${it.cantidad > 1 ? ` ×${it.cantidad}` : ""}`).join(", ")}
                  </strong>
                  {eq && eq.numeroInventario && <code className="serial-badge">{eq.numeroInventario}</code>}
                  {s.tipo === "prestamo" && <span className="tag-prestamo">Préstamo solicitado por docente</span>}
                  <span className="texto-mini"> #{s.id} • {s.motivo}</span>
                </div>
                <EstadoSalida salida={s} hoy={hoy} />
              </div>

              <div className="salida-datos">
                <span><User size={14} /> Responsable: {s.solicitante}</span>
                <span><MapPin size={14} /> Destino: {s.destino}</span>
                <span><CalendarClock size={14} /> {formatoFecha(s.fechaSalida)} → {formatoFecha(s.fechaRegreso)}</span>
                {dias && <span className={`dias-regreso ${dias.clase}`}>{dias.texto}</span>}
              </div>

              {s.estado === "rechazada" ? (
                <p className="salida-observacion"><X size={14} /> {s.observacion || "Solicitud rechazada por Coordinación o Vigilancia."}</p>
              ) : (
                <ol className="stepper-salida">
                  {PASOS.map((nombre, i) => (
                    <li key={nombre} className={i < paso || s.estado === "devuelta" ? "hecho" : i === paso ? "actual" : ""}>
                      <span className="stepper-punto">{i < paso || s.estado === "devuelta" ? <Check size={12} /> : i + 1}</span>
                      <span className="stepper-texto">{nombre}</span>
                    </li>
                  ))}
                </ol>
              )}

              <div className="salida-acciones" style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                {/* Botón de descarga de PDF oficial VA-SL-FO-010 (Ítem 5 - B.3) */}
                <Boton
                  tamaño="sm"
                  variante="secundario"
                  icono={Download}
                  onClick={() => generarPDFSalidaBienes(s, inventario)}
                  title="Descargar formato oficial VA-SL-FO-010 para portería y vigilancia"
                >
                  Descargar PDF (VA-SL-FO-010)
                </Boton>

                {s.estado === "pendiente" && esCoordinacion && (
                  <>
                    <Boton
                      tamaño="sm"
                      icono={ShieldCheck}
                      onClick={() =>
                        actualizar(
                          s.id,
                          { estado: "aprobada", vistoBuenoInventarios: true, vistoBuenoVigilancia: true },
                          "Visto bueno otorgado por Inventarios y Vigilancia institucional."
                        )
                      }
                      title="Dar visto bueno y autorizar salida de bienes"
                    >
                      Dar visto bueno (Vigilancia e Inv.)
                    </Boton>
                    <Boton
                      tamaño="sm"
                      variante="peligro"
                      icono={X}
                      onClick={() => abrirRechazo(s)}
                    >
                      Rechazar
                    </Boton>
                  </>
                )}

                {s.estado === "aprobada" && puedeGestionar(rolActual) && (
                  <Boton
                    tamaño="sm"
                    variante="secundario"
                    icono={Truck}
                    onClick={() =>
                      actualizar(
                        s.id,
                        { estado: "en_prestamo" },
                        "Salida registrada con autorización en portería. El equipo queda fuera de sede.",
                        "info"
                      )
                    }
                  >
                    Registrar entrega (salida portería)
                  </Boton>
                )}

                {s.estado === "en_prestamo" && puedeGestionar(rolActual) && (
                  <Boton
                    tamaño="sm"
                    variante={estaVencida(s, hoy) ? "primario" : "secundario"}
                    icono={Undo2}
                    onClick={() =>
                      actualizar(
                        s.id,
                        { estado: "devuelta" },
                        "Devolución registrada en el sistema. El equipo vuelve al inventario disponible."
                      )
                    }
                  >
                    Registrar reingreso al laboratorio
                  </Boton>
                )}
              </div>
            </Tarjeta>
          );
        })}
      </div>

      <Modal
        estaAbierto={formAbierto}
        onCerrar={() => setFormAbierto(false)}
        titulo="Solicitud de salida de bienes (VA-SL-FO-010)"
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setFormAbierto(false)}>Cancelar</Boton>
            <Boton icono={Truck} onClick={enviar}>Radicar solicitud</Boton>
          </>
        }
      >
        <Alerta tipo="aviso" titulo="Procedimiento institucional">
          La reserva asociada no podrá ser ejecutada hasta que la salida de bienes cuente con el visto bueno formal de Vigilancia e Inventarios. Al radicar se genera el borrador del formato oficial VA-SL-FO-010.
        </Alerta>
        <div className="form-salida">
          <CampoFormulario
            label="Equipo a trasladar"
            nombre="equipo"
            tipo="select"
            valor={form.equipo}
            onChange={cambiar}
            opciones={equiposDisponibles}
            placeholder="Selecciona un equipo disponible"
            error={errores.equipo}
            requerido
            className="col-completa"
          />
          <CampoFormulario
            label="Responsable del traslado"
            nombre="solicitante"
            valor={form.solicitante}
            onChange={cambiar}
            placeholder="Nombre de quien responde"
            error={errores.solicitante}
            requerido
          />
          <CampoFormulario
            label="Motivo"
            nombre="motivo"
            tipo="select"
            valor={form.motivo}
            onChange={cambiar}
            opciones={["Docencia", "Extensión", "Convenio", "Evento institucional", "Evento externo"]}
          />
          <CampoFormulario
            label="Destino"
            nombre="destino"
            valor={form.destino}
            onChange={cambiar}
            placeholder="Institución, sede o municipio"
            error={errores.destino}
            requerido
            className="col-completa"
          />
          <CampoFormulario
            label="Fecha de salida"
            nombre="fechaSalida"
            tipo="date"
            valor={form.fechaSalida}
            onChange={cambiar}
            min={hoy}
            error={errores.fechaSalida}
            requerido
          />
          <CampoFormulario
            label="Regreso tentativo"
            nombre="fechaRegreso"
            tipo="date"
            valor={form.fechaRegreso}
            onChange={cambiar}
            min={form.fechaSalida || hoy}
            error={errores.fechaRegreso}
            requerido
          />
        </div>
        {equiposDisponibles.length === 0 && (
          <p className="texto-mini"><AlertTriangle size={12} /> No hay equipos disponibles para salida externa.</p>
        )}
      </Modal>

      <Modal
        estaAbierto={Boolean(salidaARechazar)}
        onCerrar={() => {
          setSalidaARechazar(null);
          setMotivoRechazo("");
          setErrorMotivo("");
        }}
        titulo={`Rechazar solicitud de salida #${salidaARechazar?.id || ""}`}
        acciones={
          <>
            <Boton
              variante="secundario"
              onClick={() => {
                setSalidaARechazar(null);
                setMotivoRechazo("");
                setErrorMotivo("");
              }}
            >
              Cancelar
            </Boton>
            <Boton variante="peligro" onClick={confirmarRechazo}>
              Confirmar rechazo
            </Boton>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <p className="texto-suave">
            Indica el motivo institucional por el cual se rechaza la salida de bienes. Este motivo se notificará al solicitante y quedará registrado en la trazabilidad.
          </p>
          <CampoFormulario
            label="Motivo del rechazo"
            requerido
            error={errorMotivo}
          >
            <textarea
              className={`campo-control ${errorMotivo ? "con-error" : ""}`}
              rows={3}
              placeholder="Ej. Los simuladores de alta fidelidad no salen de la sede institucional / Conflicto de horario con prácticas de pregrado."
              value={motivoRechazo}
              onChange={(e) => {
                setMotivoRechazo(e.target.value);
                if (e.target.value.trim()) setErrorMotivo("");
              }}
            />
          </CampoFormulario>
        </div>
      </Modal>
    </div>
  );
}
