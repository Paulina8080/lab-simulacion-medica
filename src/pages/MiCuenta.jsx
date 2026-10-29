import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Phone, GraduationCap, Building, CalendarDays, KeyRound, Save, Edit3, PlusCircle, AtSign } from "lucide-react";
import { useApp } from "../context/AppContext";
import Tarjeta from "../components/Tarjeta";
import Boton from "../components/Boton";
import CampoFormulario from "../components/CampoFormulario";
import EtiquetaEstado from "../components/EtiquetaEstado";
import Tabla from "../components/Tabla";
import Modal from "../components/Modal";
import { formatoFechaHora } from "../utils/fechas";
import "./Cuentas.css";

export default function MiCuenta() {
  const { usuarioActual: u, reservas, practicas, espacios, actualizarUsuario, mostrarNotificacion } = useApp();

  const [editando, setEditando] = useState(false);
  const [datos, setDatos] = useState({ correo: u.correo, telefono: u.telefono || "" });
  const [cambioClave, setCambioClave] = useState(false);
  const [claves, setClaves] = useState({ actual: "", nueva: "", confirmar: "" });
  const [errorClave, setErrorClave] = useState("");

  const esSolicitante = u.rol === "Docente" || u.rol === "Monitor";
  const misReservas = reservas.filter((r) => r.creadaPor === u.nombre || r.docente === u.nombre || r.aprobadaPor === u.nombre);

  const resumen = [
    { etiqueta: "Solicitudes", valor: misReservas.filter((r) => r.creadaPor === u.nombre || r.docente === u.nombre).length },
    { etiqueta: "Pendientes", valor: misReservas.filter((r) => r.estado === "pendiente").length },
    { etiqueta: "Confirmadas", valor: misReservas.filter((r) => r.estado === "confirmada").length },
    ...(u.rol === "Coordinación" ? [{ etiqueta: "Aprobadas por mí", valor: reservas.filter((r) => r.aprobadaPor === u.nombre).length }] : [])
  ];

  const guardarDatos = () => {
    actualizarUsuario(u.id, datos);
    setEditando(false);
    mostrarNotificacion("Datos de contacto actualizados.", "exito");
  };

  const guardarClave = () => {
    if (claves.actual !== u.contrasena) return setErrorClave("La contraseña actual no coincide.");
    if (claves.nueva.length < 6) return setErrorClave("La nueva contraseña debe tener al menos 6 caracteres.");
    if (claves.nueva !== claves.confirmar) return setErrorClave("Las contraseñas nuevas no coinciden.");
    actualizarUsuario(u.id, { contrasena: claves.nueva });
    setCambioClave(false);
    setClaves({ actual: "", nueva: "", confirmar: "" });
    setErrorClave("");
    mostrarNotificacion("Contraseña actualizada.", "exito");
  };

  const nombrePractica = (id) => practicas.find((p) => p.id === id)?.nombre || id;
  const nombreEspacio = (id) => espacios.find((e) => e.id === id)?.nombre || id;

  const columnas = [
    {
      header: "Práctica",
      render: (r) => (
        <div>
          <strong>{nombrePractica(r.practica)}</strong>
          <div className="texto-mini">{nombreEspacio(r.espacio)} • {r.fecha} {r.horaInicio}–{r.horaFin}</div>
        </div>
      )
    },
    { header: "Solicitada", render: (r) => <span className="texto-mini">{formatoFechaHora(r.fechaSolicitud)}</span> },
    { header: "Aprobada", render: (r) => <span className="texto-mini">{formatoFechaHora(r.fechaAprobacion)}</span> },
    { header: "Estado", render: (r) => <EtiquetaEstado estado={r.estado} /> }
  ];

  return (
    <div className="cuentas-pagina">
      <div className="cuentas-header">
        <div>
          <h2>Mi cuenta</h2>
          <p className="texto-suave">Tu perfil, datos de contacto y actividad en el laboratorio</p>
        </div>
        {esSolicitante && (
          <Link to="/reservar"><Boton icono={PlusCircle}>Nueva reserva</Boton></Link>
        )}
      </div>

      <div className="perfil-grid">
        <Tarjeta className="perfil-tarjeta">
          <div className="perfil-cabecera">
            <span className="perfil-avatar">{u.nombre.replace(/^(Dra?\.|Tec\.|Paramédico|Enf\.)\s*/i, "").split(" ").slice(0, 2).map((p) => p[0]).join("")}</span>
            <div>
              <h3>{u.nombre}</h3>
              <span className="chip-rol">{u.rol}</span>
            </div>
          </div>

          <dl className="perfil-datos">
            <div><dt><AtSign size={14} /> Usuario</dt><dd>{u.usuario}</dd></div>
            <div>
              <dt><Mail size={14} /> Correo</dt>
              <dd>{editando ? <CampoFormulario nombre="correo" tipo="email" valor={datos.correo} onChange={(e) => setDatos({ ...datos, correo: e.target.value })} /> : u.correo}</dd>
            </div>
            <div>
              <dt><Phone size={14} /> Teléfono</dt>
              <dd>{editando ? <CampoFormulario nombre="telefono" valor={datos.telefono} onChange={(e) => setDatos({ ...datos, telefono: e.target.value })} /> : u.telefono || "—"}</dd>
            </div>
            <div><dt><GraduationCap size={14} /> Programa / dependencia</dt><dd>{u.programa}</dd></div>
            <div><dt><Building size={14} /> Afiliación</dt><dd>{u.afiliacion}</dd></div>
            <div><dt><CalendarDays size={14} /> Cuenta creada</dt><dd>{formatoFechaHora(u.creado, false)}</dd></div>
          </dl>

          <div className="perfil-acciones">
            {editando ? (
              <>
                <Boton variante="secundario" tamaño="sm" onClick={() => { setEditando(false); setDatos({ correo: u.correo, telefono: u.telefono || "" }); }}>Cancelar</Boton>
                <Boton tamaño="sm" icono={Save} onClick={guardarDatos}>Guardar</Boton>
              </>
            ) : (
              <>
                <Boton variante="secundario" tamaño="sm" icono={KeyRound} onClick={() => setCambioClave(true)}>Cambiar contraseña</Boton>
                <Boton variante="secundario" tamaño="sm" icono={Edit3} onClick={() => setEditando(true)}>Editar contacto</Boton>
              </>
            )}
          </div>
        </Tarjeta>

        <div className="perfil-columna">
          <div className="perfil-resumen">
            {resumen.map((r) => (
              <div key={r.etiqueta} className="perfil-resumen-item">
                <span className="perfil-resumen-valor">{r.valor}</span>
                <span className="texto-mini">{r.etiqueta}</span>
              </div>
            ))}
          </div>

          <Tarjeta titulo={u.rol === "Coordinación" ? "Reservas en las que participaste" : "Mis reservas"} padding="ninguno">
            <Tabla columnas={columnas} datos={misReservas} mensajeVacio="Aún no tienes reservas registradas." />
          </Tarjeta>
        </div>
      </div>

      <Modal
        estaAbierto={cambioClave}
        onCerrar={() => { setCambioClave(false); setErrorClave(""); }}
        titulo="Cambiar contraseña"
        ancho="compacto"
        acciones={<Boton icono={Save} onClick={guardarClave}>Actualizar</Boton>}
      >
        <CampoFormulario label="Contraseña actual" nombre="actual" tipo="password" valor={claves.actual} onChange={(e) => setClaves({ ...claves, actual: e.target.value })} />
        <CampoFormulario label="Nueva contraseña" nombre="nueva" tipo="password" valor={claves.nueva} onChange={(e) => setClaves({ ...claves, nueva: e.target.value })} ayuda="Mínimo 6 caracteres" />
        <CampoFormulario label="Confirmar nueva contraseña" nombre="confirmar" tipo="password" valor={claves.confirmar} onChange={(e) => setClaves({ ...claves, confirmar: e.target.value })} error={errorClave} />
      </Modal>
    </div>
  );
}
