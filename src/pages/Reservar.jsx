import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { PlusCircle, Calendar, Clock, AlertTriangle, CheckCircle, Info } from "lucide-react";
import { useApp } from "../context/AppContext";
import Tarjeta from "../components/Tarjeta";
import Boton from "../components/Boton";
import CampoFormulario from "../components/CampoFormulario";
import Alerta from "../components/Alerta";
import { validarReserva } from "../utils/estado";
import "./Reservar.css";

export default function Reservar() {
  const navigate = useNavigate();
  const { espacios, practicas, reservas, agregarReserva, rolActual } = useApp();

  const [formulario, setFormulario] = useState({
    practicaId: "",
    espacio: "esp-quirofano",
    fecha: "2026-10-29",
    horaInicio: "08:00",
    horaFin: "10:00",
    estudiantes: 10,
    docente: rolActual === "Docente" ? "Dr. Usuario Actual" : "Docente Solicitante",
    aNombreDe: "Facultad de Medicina",
    programa: "Medicina",
    tipo: "ocasional",
    salidaDeBienes: false,
    observaciones: ""
  });

  const [errores, setErrores] = useState([]);
  const [advertencias, setAdvertencias] = useState([]);
  const [exito, setExito] = useState(false);

  // Al seleccionar una práctica, autorellenar espacio sugerido y estudiantes máximos
  useEffect(() => {
    if (formulario.practicaId) {
      const practica = practicas.find((p) => p.id === formulario.practicaId);
      if (practica) {
        setFormulario((prev) => ({
          ...prev,
          espacio: practica.espacio || prev.espacio,
          estudiantes: Math.min(prev.estudiantes, practica.maxEstudiantes || 12)
        }));
      }
    }
  }, [formulario.practicaId, practicas]);

  const manejarCambio = (e) => {
    const { name, value, type, checked } = e.target;
    setFormulario((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const manejarEnvio = (e) => {
    e.preventDefault();
    setErrores([]);
    setAdvertencias([]);

    // Validación de reglas de negocio
    const resultado = validarReserva(
      {
        espacio: formulario.espacio,
        fecha: formulario.fecha,
        horaInicio: formulario.horaInicio,
        horaFin: formulario.horaFin,
        estudiantes: Number(formulario.estudiantes)
      },
      reservas,
      espacios
    );

    if (!resultado.esValido) {
      setErrores(resultado.errores);
      return;
    }

    if (resultado.advertencias.length > 0) {
      setAdvertencias(resultado.advertencias);
    }

    // Buscar nombre de la práctica
    const practicaObj = practicas.find((p) => p.id === formulario.practicaId);
    const nombrePractica = practicaObj ? practicaObj.nombre : "Práctica Médica General";

    agregarReserva({
      ...formulario,
      practica: nombrePractica,
      estudiantes: Number(formulario.estudiantes)
    });

    setExito(true);
  };

  if (exito) {
    return (
      <div className="reservar-exito-contenedor">
        <Tarjeta className="tarjeta-exito" destacada>
          <div className="exito-icono-caja">
            <CheckCircle size={48} color="var(--color-primario)" />
          </div>
          <h2>¡Solicitud de Reserva Registrada!</h2>
          <p className="texto-suave">
            La solicitud ha ingresado al flujo en estado <strong>Pendiente</strong>. Recibirá notificación y podrá consultarla en el calendario.
          </p>

          <Alerta tipo="info" titulo="Recordatorio de asistencia">
            Por política del laboratorio, recuerde confirmar asistencia 24 horas antes de la sesión para evitar bloqueos innecesarios.
          </Alerta>

          <div className="exito-acciones">
            <Boton variante="primario" onClick={() => navigate("/calendario")}>
              Ver en el Calendario
            </Boton>
            <Boton variante="secundario" onClick={() => setExito(false)}>
              Registrar otra Reserva
            </Boton>
          </div>
        </Tarjeta>
      </div>
    );
  }

  return (
    <div className="reservar-pagina">
      <div className="reservar-header">
        <div>
          <h2>Formulario de Reservas</h2>
          <p className="texto-suave">
            Frente de trabajo Persona B • Módulo de solicitud y validación de turnos
          </p>
        </div>
      </div>

      <Alerta tipo="info" titulo="Anticipación recomendada">
        Se recomienda solicitar reservas con al menos <strong>5 a 7 días de anticipación</strong>.
        Para el mismo día solo se asignarán cupos si el espacio y los técnicos están disponibles.
      </Alerta>

      {errores.length > 0 && (
        <Alerta tipo="error" titulo="No es posible completar la reserva">
          <ul style={{ paddingLeft: "1.2rem", margin: 0 }}>
            {errores.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </Alerta>
      )}

      {advertencias.length > 0 && (
        <Alerta tipo="aviso" titulo="Observaciones">
          <ul style={{ paddingLeft: "1.2rem", margin: 0 }}>
            {advertencias.map((adv, i) => (
              <li key={i}>{adv}</li>
            ))}
          </ul>
        </Alerta>
      )}

      <form onSubmit={manejarEnvio} className="reservar-formulario-grid">
        <div className="reservar-col-form">
          <Tarjeta titulo="1. Datos de la Práctica y Espacio">
            <CampoFormulario
              label="Práctica Estandarizada"
              nombre="practicaId"
              tipo="select"
              valor={formulario.practicaId}
              onChange={manejarCambio}
              placeholder="-- Seleccione una práctica (rellena espacio sugerido) --"
              opciones={practicas.map((p) => ({
                valor: p.id,
                texto: `${p.nombre} (${p.duracionMin} min)`
              }))}
              ayuda="Al seleccionar una práctica se preconfiguran los requerimientos técnicos"
            />

            <CampoFormulario
              label="Espacio Solicitado"
              nombre="espacio"
              tipo="select"
              valor={formulario.espacio}
              onChange={manejarCambio}
              requerido
              opciones={espacios.map((e) => ({
                valor: e.id,
                texto: `${e.nombre} (Capacidad máx: ${e.capacidad} est.)${e.ruidoso ? " [Ruidoso]" : ""}`
              }))}
            />

            <div className="form-fila-doble">
              <CampoFormulario
                label="Fecha de la Práctica"
                nombre="fecha"
                tipo="date"
                valor={formulario.fecha}
                onChange={manejarCambio}
                requerido
              />
              <CampoFormulario
                label="Número de Estudiantes"
                nombre="estudiantes"
                tipo="number"
                min={1}
                max={30}
                valor={formulario.estudiantes}
                onChange={manejarCambio}
                requerido
              />
            </div>

            <div className="form-fila-doble">
              <CampoFormulario
                label="Hora Inicio"
                nombre="horaInicio"
                tipo="time"
                valor={formulario.horaInicio}
                onChange={manejarCambio}
                requerido
                ayuda="Laboratorio abierto desde las 06:00"
              />
              <CampoFormulario
                label="Hora Fin"
                nombre="horaFin"
                tipo="time"
                valor={formulario.horaFin}
                onChange={manejarCambio}
                requerido
                ayuda="Cierre del laboratorio a las 19:00"
              />
            </div>
          </Tarjeta>

          <Tarjeta titulo="2. Solicitante e Información Académica">
            <div className="form-fila-doble">
              <CampoFormulario
                label="Docente Responsable"
                nombre="docente"
                valor={formulario.docente}
                onChange={manejarCambio}
                requerido
              />
              <CampoFormulario
                label="A Nombre De"
                nombre="aNombreDe"
                valor={formulario.aNombreDe}
                onChange={manejarCambio}
              />
            </div>

            <div className="form-fila-doble">
              <CampoFormulario
                label="Programa Académico"
                nombre="programa"
                tipo="select"
                valor={formulario.programa}
                onChange={manejarCambio}
                opciones={[
                  "Medicina",
                  "Enfermería",
                  "Instrumentación Quirúrgica",
                  "Tecnología en APH",
                  "Posgrados Médico-Quirúrgicos"
                ]}
              />
              <CampoFormulario
                label="Tipo de Reserva"
                nombre="tipo"
                tipo="select"
                valor={formulario.tipo}
                onChange={manejarCambio}
                opciones={[
                  { valor: "ocasional", texto: "Ocasional (1 sola sesión)" },
                  { valor: "semestre", texto: "Semestre (Recurrente)" }
                ]}
              />
            </div>

            <CampoFormulario
              label="Observaciones o Requerimientos Especiales"
              nombre="observaciones"
              tipo="textarea"
              valor={formulario.observaciones}
              onChange={manejarCambio}
              placeholder="Especifique si requiere apoyo técnico especial, instrumental adicional o condiciones particulares..."
            />

            <div className="campo-checkbox-contenedor">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  name="salidaDeBienes"
                  checked={formulario.salidaDeBienes}
                  onChange={manejarCambio}
                />
                <span>Requiere solicitud de <strong>Salida de Bienes</strong> (traslado de equipos fuera del laboratorio).</span>
              </label>
            </div>
          </Tarjeta>

          <div className="formulario-acciones">
            <Boton tipo="submit" variante="primario" icono={PlusCircle} tamaño="lg">
              Enviar Solicitud de Reserva
            </Boton>
            <Boton tipo="button" variante="fantasma" onClick={() => navigate("/")}>
              Cancelar
            </Boton>
          </div>
        </div>

        {/* Resumen lateral */}
        <div className="reservar-col-resumen">
          <Tarjeta titulo="Resumen del Turno" destacada>
            <div className="resumen-item">
              <span className="resumen-label">Espacio:</span>
              <strong>{espacios.find((e) => e.id === formulario.espacio)?.nombre}</strong>
            </div>
            <div className="resumen-item">
              <span className="resumen-label">Fecha:</span>
              <span>{formulario.fecha}</span>
            </div>
            <div className="resumen-item">
              <span className="resumen-label">Horario:</span>
              <span>{formulario.horaInicio} - {formulario.horaFin}</span>
            </div>
            <div className="resumen-item">
              <span className="resumen-label">Cupo:</span>
              <span>{formulario.estudiantes} personas</span>
            </div>
            <div className="resumen-item">
              <span className="resumen-label">Tipo:</span>
              <span style={{ textTransform: "capitalize" }}>{formulario.tipo}</span>
            </div>
          </Tarjeta>
        </div>
      </form>
    </div>
  );
}

