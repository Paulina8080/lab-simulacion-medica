import React, { useState } from "react";
import { Search, UserPlus, Edit3, Trash2, UserX, UserCheck, ShieldCheck, Save } from "lucide-react";
import { useApp } from "../context/AppContext";
import { ROLES } from "../data/usuarios";
import Tarjeta from "../components/Tarjeta";
import Boton from "../components/Boton";
import CampoFormulario from "../components/CampoFormulario";
import EtiquetaEstado from "../components/EtiquetaEstado";
import Tabla from "../components/Tabla";
import Modal from "../components/Modal";
import Alerta from "../components/Alerta";
import { formatoFechaHora } from "../utils/fechas";
import "./Cuentas.css";

const VACIO = {
  nombre: "",
  usuario: "",
  contrasena: "",
  rol: "Docente",
  correo: "",
  telefono: "",
  programa: "Medicina",
  afiliacion: "Facultad de Medicina"
};

const PROGRAMAS = [
  "Medicina",
  "Enfermería",
  "Instrumentación Quirúrgica",
  "Tecnología en APH",
  "Posgrados Médico-Quirúrgicos",
  "Laboratorio de Simulación",
  "Coordinación Laboratorio de Simulación"
];

export default function Usuarios() {
  const { usuarios, usuarioActual, crearUsuario, actualizarUsuario, eliminarUsuario, mostrarNotificacion } = useApp();

  const [busqueda, setBusqueda] = useState("");
  const [filtroRol, setFiltroRol] = useState("todos");
  const [form, setForm] = useState(null);
  const [errores, setErrores] = useState({});
  const [aEliminar, setAEliminar] = useState(null);

  const texto = busqueda.trim().toLowerCase();
  const visibles = usuarios.filter((u) => {
    const coincide = !texto || u.nombre.toLowerCase().includes(texto) || u.usuario.toLowerCase().includes(texto) || u.correo.toLowerCase().includes(texto);
    return coincide && (filtroRol === "todos" || u.rol === filtroRol);
  });

  const conteoRol = (rol) => usuarios.filter((u) => u.rol === rol).length;

  const abrirNuevo = () => { setForm({ ...VACIO }); setErrores({}); };
  const abrirEdicion = (u) => { setForm({ ...u }); setErrores({}); };

  const cambiar = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrores((prev) => ({ ...prev, [name]: undefined }));
  };

  const guardar = () => {
    const e = {};
    if (!form.nombre.trim()) e.nombre = "Escribe el nombre completo.";
    if (!/^[a-z0-9._-]{3,}$/i.test(form.usuario)) e.usuario = "Mínimo 3 caracteres, sin espacios.";
    else if (usuarios.some((u) => u.usuario.toLowerCase() === form.usuario.toLowerCase() && u.id !== form.id)) e.usuario = "Ese usuario ya existe.";
    if (!form.id || form.contrasena) {
      if ((form.contrasena || "").length < 6) e.contrasena = "Mínimo 6 caracteres.";
    }
    if (!/^\S+@\S+\.\S+$/.test(form.correo)) e.correo = "Correo no válido.";
    if (Object.keys(e).length) return setErrores(e);

    if (form.id) {
      actualizarUsuario(form.id, form);
      mostrarNotificacion(`Cuenta de ${form.nombre} actualizada.`, "exito");
    } else {
      crearUsuario(form);
      mostrarNotificacion(`Cuenta creada: ${form.usuario} (${form.rol}).`, "exito");
    }
    setForm(null);
  };

  const alternarEstado = (u) => {
    const estado = u.estado === "activo" ? "inactivo" : "activo";
    actualizarUsuario(u.id, { estado });
    mostrarNotificacion(estado === "activo" ? `${u.nombre} puede volver a ingresar.` : `${u.nombre} ya no puede iniciar sesión.`, estado === "activo" ? "exito" : "aviso");
  };

  const confirmarEliminar = () => {
    eliminarUsuario(aEliminar.id);
    mostrarNotificacion(`Cuenta de ${aEliminar.nombre} eliminada.`, "aviso");
    setAEliminar(null);
  };

  const columnas = [
    {
      header: "Usuario",
      render: (u) => (
        <div className="celda-usuario">
          <span className="mini-avatar">{u.nombre.replace(/^(Dra?\.|Tec\.|Paramédico|Enf\.)\s*/i, "").split(" ").slice(0, 2).map((p) => p[0]).join("")}</span>
          <div>
            <strong>{u.nombre}</strong>
            {u.id === usuarioActual.id && <span className="tag-tu">Tú</span>}
            <div className="texto-mini">{u.correo}</div>
          </div>
        </div>
      )
    },
    { header: "Usuario de acceso", render: (u) => <code className="serial-badge">{u.usuario}</code> },
    { header: "Perfil", render: (u) => <span className="chip-rol">{u.rol}</span> },
    { header: "Programa", render: (u) => <span className="texto-mini">{u.programa}</span> },
    { header: "Creada", render: (u) => <span className="texto-mini">{formatoFechaHora(u.creado, false)}</span> },
    {
      header: "Estado",
      render: (u) => u.estado === "activo"
        ? <EtiquetaEstado estado="disponible" textoPersonalizado="Activa" />
        : <EtiquetaEstado estado="fuera_de_servicio" textoPersonalizado="Inactiva" />
    },
    {
      header: "Acciones",
      align: "right",
      render: (u) => {
        const propio = u.id === usuarioActual.id;
        return (
          <div className="acciones-fila">
            <button type="button" className="btn-accion-fila" onClick={() => abrirEdicion(u)} title="Editar" aria-label={`Editar ${u.nombre}`}><Edit3 size={16} /></button>
            <button type="button" className="btn-accion-fila" onClick={() => alternarEstado(u)} disabled={propio} title={u.estado === "activo" ? "Desactivar" : "Activar"} aria-label={u.estado === "activo" ? `Desactivar ${u.nombre}` : `Activar ${u.nombre}`}>
              {u.estado === "activo" ? <UserX size={16} /> : <UserCheck size={16} />}
            </button>
            <button type="button" className="btn-accion-fila peligro" onClick={() => setAEliminar(u)} disabled={propio} title="Eliminar" aria-label={`Eliminar ${u.nombre}`}><Trash2 size={16} /></button>
          </div>
        );
      }
    }
  ];

  return (
    <div className="cuentas-pagina">
      <div className="cuentas-header">
        <div>
          <h2>Administración de usuarios</h2>
          <p className="texto-suave">Crea, edita, desactiva o elimina las cuentas de acceso al sistema</p>
        </div>
        <Boton icono={UserPlus} onClick={abrirNuevo}>Nuevo usuario</Boton>
      </div>

      <div className="chips-categorias">
        <button type="button" className={`chip ${filtroRol === "todos" ? "activo" : ""}`} onClick={() => setFiltroRol("todos")}>
          Todos <span className="chip-conteo">{usuarios.length}</span>
        </button>
        {ROLES.map((rol) => (
          <button key={rol} type="button" className={`chip ${filtroRol === rol ? "activo" : ""}`} onClick={() => setFiltroRol(rol)}>
            {rol} <span className="chip-conteo">{conteoRol(rol)}</span>
          </button>
        ))}
        <div className="busqueda-caja busqueda-usuarios">
          <Search size={16} className="icono-busqueda" />
          <input type="search" placeholder="Buscar por nombre, usuario o correo..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="input-filtro-equipos" />
        </div>
      </div>

      <Tarjeta padding="ninguno">
        <Tabla columnas={columnas} datos={visibles} mensajeVacio="No hay usuarios con esos criterios." />
      </Tarjeta>

      <Modal
        estaAbierto={Boolean(form)}
        onCerrar={() => setForm(null)}
        titulo={form?.id ? `Editar cuenta — ${form.nombre}` : "Nuevo usuario"}
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setForm(null)}>Cancelar</Boton>
            <Boton icono={Save} onClick={guardar}>{form?.id ? "Guardar cambios" : "Crear cuenta"}</Boton>
          </>
        }
      >
        {form && (
          <div className="form-usuario">
            <CampoFormulario label="Nombre completo" nombre="nombre" valor={form.nombre} onChange={cambiar} error={errores.nombre} requerido className="col-completa" placeholder="Ej. Dr. Juan Pérez" />
            <CampoFormulario label="Usuario de acceso" nombre="usuario" valor={form.usuario} onChange={cambiar} error={errores.usuario} requerido placeholder="jperez" />
            <CampoFormulario
              label={form.id ? "Nueva contraseña" : "Contraseña"}
              nombre="contrasena"
              tipo="text"
              valor={form.id && form.contrasena === usuarios.find((u) => u.id === form.id)?.contrasena ? "" : form.contrasena}
              onChange={cambiar}
              error={errores.contrasena}
              requerido={!form.id}
              ayuda={form.id ? "Déjala vacía para conservar la actual" : "Mínimo 6 caracteres"}
            />
            <CampoFormulario label="Perfil" nombre="rol" tipo="select" valor={form.rol} onChange={cambiar} opciones={ROLES} disabled={form.id === usuarioActual.id} />
            <CampoFormulario label="Correo institucional" nombre="correo" tipo="email" valor={form.correo} onChange={cambiar} error={errores.correo} requerido placeholder="usuario@udea.edu.co" />
            <CampoFormulario label="Programa o dependencia" nombre="programa" tipo="select" valor={form.programa} onChange={cambiar} opciones={PROGRAMAS} />
            <CampoFormulario label="Teléfono" nombre="telefono" valor={form.telefono} onChange={cambiar} placeholder="300 000 0000" />
            {form.rol === "Coordinación" && (
              <div className="col-completa">
                <Alerta tipo="info" titulo="Perfil administrador">
                  <ShieldCheck size={14} /> Coordinación puede aprobar reservas y administrar todas las cuentas.
                </Alerta>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        estaAbierto={Boolean(aEliminar)}
        onCerrar={() => setAEliminar(null)}
        titulo="Eliminar cuenta"
        ancho="compacto"
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setAEliminar(null)}>Cancelar</Boton>
            <Boton variante="peligro" icono={Trash2} onClick={confirmarEliminar}>Eliminar</Boton>
          </>
        }
      >
        <p>¿Eliminar la cuenta de <strong>{aEliminar?.nombre}</strong>? Sus reservas se conservan en el historial.</p>
        <p className="texto-suave">Si solo quieres impedir el acceso temporalmente, mejor desactívala.</p>
      </Modal>
    </div>
  );
}
