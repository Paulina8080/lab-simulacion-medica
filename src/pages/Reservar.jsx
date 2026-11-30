import React, { useState, useMemo, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Calendar,
  Clock,
  PlusCircle,
  CheckCircle2,
  AlertTriangle,
  Printer,
  ArrowLeft,
  ArrowRight,
  X,
  Edit3,
  Trash2,
  Check,
  Building,
  User,
  Users,
  Layers,
  Wrench,
  Package,
  BookOpen,
  Send,
  List,
  Copy
} from "lucide-react";
import { useApp } from "../context/AppContext";
import Tarjeta from "../components/Tarjeta";
import Boton from "../components/Boton";
import CampoFormulario from "../components/CampoFormulario";
import Alerta from "../components/Alerta";
import Tabla from "../components/Tabla";
import Modal from "../components/Modal";
import EtiquetaEstado from "../components/EtiquetaEstado";
import SelectorPractica from "../components/SelectorPractica";
import {
  validarReservaCompleta,
  buscarPractica,
  mensajeConfirmacionAsistencia,
  hoyISO,
  sumarDias,
  DIAS_SEMANA,
  diasEfectivos,
  describirRecurrencia,
  unidadesNecesarias,
  estudiantesPorEstacion,
  TOPE_ESTUDIANTES
} from "../utils/reglasReserva";
import { horaAMinutos, minutosAHora } from "../utils/estado";
import { calcularRecursos } from "../data/practicas";
import { formatoFechaHora } from "../utils/fechas";
import { calcularDisponibilidadEquipo } from "../utils/trazabilidad";
import { observacionParaDocente } from "../utils/alertas";
import useResaltadoTemporal from "../hooks/useResaltadoTemporal";
import { FormularioPrestamo, MisPrestamos } from "./reservar/Prestamo";
import "./Reservar.css";
 
export const NOMBRE_USUARIO_DEMO = "Dra. Carmen Salazar";
 
// Datos del solicitante tomados de la cuenta en sesión
const PROGRAMAS_ACADEMICOS = ["Medicina", "Enfermería", "Instrumentación Quirúrgica", "Tecnología en APH", "Posgrados Médico-Quirúrgicos"];
const fechaCorta = (f) =>
  new Date(`${f}T00:00:00`).toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short" });

function textoEspacios(espacioId, espaciosUnidos = [], espacios = []) {
  const ids = [espacioId, ...(Array.isArray(espaciosUnidos) ? espaciosUnidos : [])].filter(Boolean);
  if (!ids.length) return "";
  return ids.map((id) => espacios.find((e) => e.id === id)?.nombre || id).join(" + ");
}
 
function datosDeCuenta(u) {
  return {
    docente: u?.nombre || "",
    correo: u?.correo || "",
    aNombreDe: u?.nombre || "",
    afiliacion: u?.afiliacion || "Facultad de Medicina",
    programa: PROGRAMAS_ACADEMICOS.includes(u?.programa) ? u.programa : "Medicina"
  };
}

function formularioLimpio(u) {
  return {
    // Datos personales del solicitante (tomados de usuarioActual)
    ...datosDeCuenta(u),
    // Datos de la reserva (en blanco por defecto)
    practicaId: "",
    espacio: "",
    espaciosUnidos: [],
    fecha: "",
    horaInicio: "",
    horaFin: "",
    semestre: "",
    tipo: "ocasional",
    fechaHasta: "",
    frecuencia: "semanal",
    diasSemana: [], // 0-6 (Date.getDay); vacío = día de la fecha inicial
    fechasElegidas: [],
    estudiantes: "",
    estaciones: 1,
    apoyoTecnico: "",
    observaciones: "",
    equiposAdicionales: [], // [{ id, motivo }]
    // Pacientes simulados, especificaciones y duración editable
    pacientesSimulados: false,
    cantidadPacientes: 1,
    guionCaso: "",
    especSimuladores: "",
    duracionMinPersonalizada: "",
    justificacionExceso: ""
  };
}

function datosDesdeReservaAnterior(reserva, practicas, usuarioActual) {
  const p = buscarPractica(practicas, reserva.practica);
  return {
    ...datosDeCuenta(usuarioActual),
    docente: reserva.docente || usuarioActual?.nombre || "",
    correo: reserva.correo || usuarioActual?.correo || "",
    aNombreDe: reserva.aNombreDe || reserva.docente || usuarioActual?.nombre || "",
    afiliacion: reserva.afiliacion || usuarioActual?.afiliacion || "Facultad de Medicina",
    programa: reserva.programa || (PROGRAMAS_ACADEMICOS.includes(usuarioActual?.programa) ? usuarioActual.programa : "Medicina"),
    practicaId: p ? p.id : reserva.practica || "",
    espacio: reserva.espacio || "",
    espaciosUnidos: Array.isArray(reserva.espaciosUnidos) ? reserva.espaciosUnidos : [],
    fecha: "",
    horaInicio: reserva.horaInicio || "",
    horaFin: reserva.horaFin || "",
    semestre: reserva.semestre || "",
    tipo: reserva.tipo || "ocasional",
    fechaHasta: "",
    frecuencia: reserva.frecuencia || "semanal",
    diasSemana: reserva.diasSemana || [],
    fechasElegidas: [],
    estudiantes: reserva.estudiantes || "",
    estaciones: reserva.estaciones || 1,
    apoyoTecnico: reserva.apoyoTecnico || "",
    observaciones: reserva.observaciones || "",
    equiposAdicionales: reserva.equiposAdicionales || [],
    pacientesSimulados: reserva.pacientesSimulados || false,
    cantidadPacientes: reserva.cantidadPacientes || 1,
    guionCaso: reserva.guionCaso || "",
    especSimuladores: reserva.especSimuladores || "",
    duracionMinPersonalizada: reserva.duracionMinPersonalizada ? String(reserva.duracionMinPersonalizada) : "",
    justificacionExceso: reserva.justificacionExceso || ""
  };
}
 
// Expresa minutos como "45 min", "3 h" o "1 h 30 min"
function formatoDuracion(minutos) {
  const m = Math.round(Number(minutos));
  if (!Number.isFinite(m) || m <= 0) return "";
  const h = Math.floor(m / 60);
  const resto = m % 60;
  if (h === 0) return `${resto} min`;
  return resto === 0 ? `${h} h` : `${h} h ${resto} min`;
}

// Minutos → texto en horas con hasta 2 decimales (90 → "1.5")
const minutosATextoHoras = (min) =>
  min === "" || !Number.isFinite(Number(min)) ? "" : String(Math.round((Number(min) / 60) * 100) / 100);

// Aviso al docente cuando podrían faltar equipos (sin mostrar cantidades de inventario)
const MENSAJE_FALTANTES_DOCENTE =
  "Tu solicitud quedó pendiente. El equipo del laboratorio validará si los equipos alcanzan para este número de estudiantes y te informará.";

// "N estaciones · ≈ X estudiantes por estación"
function textoEstaciones({ estudiantes, estaciones }) {
  const n = Number(estaciones) || 1;
  return `${n} ${n === 1 ? "estación" : "estaciones"} · ≈ ${estudiantesPorEstacion(estudiantes, n)} estudiantes por estación`;
}

// Texto en horas → minutos enteros como texto; vacío si es inválido o no positivo
const textoHorasAMinutos = (texto) => {
  const horas = Number(texto);
  return texto !== "" && Number.isFinite(horas) && horas > 0 ? String(Math.round(horas * 60)) : "";
};

export default function Reservar() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    espacios,
    practicas,
    equipos,
    reservas,
    agregarReserva,
    actualizarReserva,
    actualizarEstadoReserva,
    rolActual,
    usuarioActual
  } = useApp();
 
  // Selector de pestañas principales: 'nueva' | 'mis-reservas'
  // Coordinación también puede crear y gestionar reservas (casos extraordinarios)
  const [pestanaActiva, setPestanaActiva] = useState("nueva");

  // Llegada desde una notificación: ?reserva=ID o ?salida=ID abre "Mis solicitudes" resaltando el elemento
  const { resaltado: reservaResaltada, llegada: llegadaReserva } = useResaltadoTemporal("reserva");
  const { resaltado: salidaResaltada, llegada: llegadaSalida } = useResaltadoTemporal("salida");
  useEffect(() => {
    if (llegadaReserva || llegadaSalida) setPestanaActiva("mis-reservas");
  }, [llegadaReserva, llegadaSalida]);
  // 'espacio' = reserva de práctica con espacio | 'prestamo' = solo sacar elementos
  const [tipoSolicitud, setTipoSolicitud] = useState("espacio");
 
  // Pasos del flujo de reserva: 1: Formulario, 2: Resumen, 3: Éxito
  const [paso, setPaso] = useState(1);
 
  // Reserva en edición (cuando se carga desde Mis Reservas)
  const [reservaEnEdicion, setReservaEnEdicion] = useState(null);
 
  // Reserva anterior que se está reutilizando como base (clonar)
  const [reutilizandoDe, setReutilizandoDe] = useState(null);

  // Decisión del aviso de precarga desde la reserva anterior: null | "si" | "no"
  const [decisionPrecarga, setDecisionPrecarga] = useState(null);
  const [formularioTocado, setFormularioTocado] = useState(false);

  // Reserva recién creada o actualizada para mostrar en el comprobante de éxito
  const [reservaCreada, setReservaCreada] = useState(null);
  const [fueEdicion, setFueEdicion] = useState(false);

  // Cancelación de reservas
  const [reservaACancelar, setReservaACancelar] = useState(null);
  const [motivoCancelacion, setMotivoCancelacion] = useState("");

  const [formulario, setFormulario] = useState(() => formularioLimpio(usuarioActual));

  // Sincronizar automáticamente si llega o cambia el parámetro ?practica= en la URL
  useEffect(() => {
    const paramPractica = searchParams.get("practica");
    if (paramPractica && practicas.some((p) => p.id === paramPractica)) {
      const pObj = practicas.find((p) => p.id === paramPractica);
      setFormulario((prev) => {
        if (prev.practicaId === paramPractica && prev.espacio === pObj?.espacio) return prev;
        const pEquipos = pObj?.equipos || [];
        const adicionalesLimpios = prev.equiposAdicionales.filter(
          (ad) => !pEquipos.includes(ad.id)
        );
        const finCalculada = prev.horaInicio
          ? minutosAHora(Math.min(1140, horaAMinutos(prev.horaInicio) + (pObj?.duracionMin || 180)))
          : prev.horaFin;

        return {
          ...prev,
          practicaId: pObj.id,
          espacio: pObj.espacio || prev.espacio,
          espaciosUnidos: pObj.espacio && pObj.espacio !== prev.espacio ? [] : prev.espaciosUnidos,
          horaFin: finCalculada,
          estudiantes: pObj.grupoReferencia || pObj.maxEstudiantes || prev.estudiantes,
          equiposAdicionales: adicionalesLimpios,
        };
      });
      setFormularioTocado(true);
      setPestanaActiva("nueva");
      setPaso(1);
    }
  }, [searchParams, practicas]);
 
  // Campos temporales para agregar equipo adicional
  const [equipoAdicionalId, setEquipoAdicionalId] = useState("");
  const [equipoAdicionalMotivo, setEquipoAdicionalMotivo] = useState("");
  const [equipoAdicionalCantidad, setEquipoAdicionalCantidad] = useState(1);
  const [errorAdicional, setErrorAdicional] = useState("");
 
  // Práctica actualmente seleccionada
  const practicaSeleccionada = useMemo(() => {
    return practicas.find((p) => p.id === formulario.practicaId) || null;
  }, [practicas, formulario.practicaId]);
 
  // Validación reactiva en vivo mediante validarReservaCompleta
  const resultadoValidacion = useMemo(() => {
    return validarReservaCompleta(
      {
        id: reservaEnEdicion?.id,
        practicaId: formulario.practicaId,
        espacio: formulario.espacio,
        espaciosUnidos: formulario.espaciosUnidos,
        fecha: formulario.fecha,
        horaInicio: formulario.horaInicio,
        horaFin: formulario.horaFin,
        estudiantes: formulario.estudiantes,
        tipo: formulario.tipo,
        fechaHasta: formulario.fechaHasta,
        frecuencia: formulario.frecuencia,
        diasSemana: formulario.diasSemana,
        fechasElegidas: formulario.fechasElegidas,
        equiposAdicionales: formulario.equiposAdicionales,
        estaciones: formulario.estaciones,
        justificacionExceso: formulario.justificacionExceso,
        afiliacion: formulario.afiliacion
      },
      {
        reservas,
        espacios,
        practicas,
        equipos,
        hoy: hoyISO()
      }
    );
  }, [
    formulario,
    reservas,
    espacios,
    practicas,
    equipos,
    reservaEnEdicion
  ]);

  // Si deja de exceder el máximo de la práctica, la justificación se limpia
  const excedeMaximoActual = Boolean(resultadoValidacion.excedeMaximo);
  useEffect(() => {
    if (!excedeMaximoActual && formulario.justificacionExceso) {
      setFormulario((prev) => ({ ...prev, justificacionExceso: "" }));
    }
  }, [excedeMaximoActual, formulario.justificacionExceso]);
 
  // Manejo de cambios estándar en inputs del formulario
  const manejarCambio = (e) => {
    const { name, value, type, checked } = e.target;
    setFormularioTocado(true);

    if (name === "duracionMinPersonalizada") {
      const dur = Number(value);
      setFormulario((prev) => {
        let nuevoFin = prev.horaFin;
        if (dur > 0 && prev.horaInicio) {
          const iniMin = horaAMinutos(prev.horaInicio);
          nuevoFin = minutosAHora(Math.min(1140, iniMin + dur));
        }
        return {
          ...prev,
          duracionMinPersonalizada: value,
          horaFin: nuevoFin
        };
      });
      return;
    }

    if (name === "horaInicio") {
      setFormulario((prev) => {
        if (!value) {
          return {
            ...prev,
            horaInicio: ""
          };
        }
        const dur = Number(prev.duracionMinPersonalizada) || practicaSeleccionada?.duracionMin || 180;
        const iniMin = horaAMinutos(value);
        const finCalculada = minutosAHora(Math.min(1140, iniMin + dur));
        return {
          ...prev,
          horaInicio: value,
          horaFin: finCalculada
        };
      });
      return;
    }

    if (name === "espacio") {
      setFormulario((prev) => ({
        ...prev,
        espacio: value,
        espaciosUnidos: []
      }));
      return;
    }

    setFormulario((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  };
 
  // Al elegir una práctica: se rellena el espacio sugerido y estudiantes ajustado
  const manejarCambioPractica = (e) => {
    const pId = e.target.value;
    const pObj = practicas.find((p) => p.id === pId);
    setFormularioTocado(true);
    setFormulario((prev) => {
      const pEquipos = pObj?.equipos || [];
      // Excluir de adicionales los que ya estén incluidos en la nueva práctica
      const adicionalesLimpios = prev.equiposAdicionales.filter(
        (ad) => !pEquipos.includes(ad.id)
      );
      const nuevosEstudiantes = pObj
        ? (pObj.grupoReferencia || Math.min(Number(prev.estudiantes) || 1, pObj.maxEstudiantes || 14))
        : prev.estudiantes;
      const finCalculada = prev.horaInicio
        ? minutosAHora(Math.min(1140, horaAMinutos(prev.horaInicio) + (pObj?.duracionMin || 180)))
        : prev.horaFin;
 
      return {
        ...prev,
        practicaId: pId,
        espacio: pObj?.espacio || prev.espacio,
        espaciosUnidos: pObj?.espacio && pObj.espacio !== prev.espacio ? [] : prev.espaciosUnidos,
        horaFin: finCalculada,
        estudiantes: nuevosEstudiantes,
        equiposAdicionales: adicionalesLimpios,
      };
    });
  };
 
  // Manejo de equipos adicionales
  const agregarEquipoAdicional = () => {
    if (!equipoAdicionalId) {
      setErrorAdicional("Selecciona un equipo para agregar.");
      return;
    }
    if (!equipoAdicionalMotivo.trim()) {
      setErrorAdicional("Indica el motivo obligatorio para solicitar este equipo adicional.");
      return;
    }

    const eqObj = equipos.find((e) => e.id === equipoAdicionalId);
    const disp = eqObj
      ? calcularDisponibilidadEquipo({
          equipo: eqObj,
          fecha: formulario.fecha,
          horaInicio: formulario.horaInicio,
          horaFin: formulario.horaFin,
          reservas,
          reservaIdActual: reservaEnEdicion?.id
        })
      : null;

    const cantSolicitada = Number(equipoAdicionalCantidad) || 1;
    if (disp && disp.disponibles < cantSolicitada) {
      setErrorAdicional(`Solo hay ${disp.disponibles} unidad(es) disponible(s) en esta franja horaria.`);
      return;
    }

    setFormularioTocado(true);
    setFormulario((prev) => ({
      ...prev,
      equiposAdicionales: [
        ...prev.equiposAdicionales,
        { id: equipoAdicionalId, motivo: equipoAdicionalMotivo.trim(), cantidad: cantSolicitada }
      ]
    }));
    setEquipoAdicionalId("");
    setEquipoAdicionalMotivo("");
    setEquipoAdicionalCantidad(1);
    setErrorAdicional("");
  };
 
  const removerEquipoAdicional = (id) => {
    setFormularioTocado(true);
    setFormulario((prev) => ({
      ...prev,
      equiposAdicionales: prev.equiposAdicionales.filter((e) => e.id !== id),
    }));
  };
 
  // Manejo de módulos unidos
  const alternarModuloUnido = (modId) => {
    setFormularioTocado(true);
    setFormulario((prev) => {
      const actuales = prev.espaciosUnidos || [];
      const existe = actuales.includes(modId);
      return {
        ...prev,
        espaciosUnidos: existe ? actuales.filter((id) => id !== modId) : [...actuales, modId]
      };
    });
  };

 
  // Aplicar sugerencias de horarios y espacios alternativos
  const aplicarHorarioAlternativo = (horaInicio, horaFin) => {
    setFormularioTocado(true);
    setFormulario((prev) => ({
      ...prev,
      horaInicio,
      horaFin
    }));
  };
 
  const aplicarEspacioAlternativo = (espacioId) => {
    setFormularioTocado(true);
    setFormulario((prev) => ({
      ...prev,
      espacio: espacioId,
      espaciosUnidos: []
    }));
  };
 
  // Confirmar reserva final
  const confirmarReservaFinal = () => {
    // Cantidad estándar por equipo (las estaciones no multiplican los equipos)
    const equiposBase = (practicaSeleccionada?.equipos || []).map((eqId) => ({
      equipoId: eqId,
      cantidad: unidadesNecesarias(
        practicaSeleccionada,
        formulario.estudiantes,
        equipos.find((e) => e.id === eqId)
      )
    }));
    const equiposAdic = (formulario.equiposAdicionales || []).map((e) => ({
      equipoId: e.id,
      cantidad: e.cantidad || 1,
      motivo: e.motivo
    }));

    const payload = {
      practica: formulario.practicaId, // ID pr-00X
      espacio: formulario.espacio,
      espaciosUnidos: formulario.espaciosUnidos || [],
      fecha: formulario.fecha,
      horaInicio: formulario.horaInicio,
      horaFin: formulario.horaFin,
      docente: formulario.docente,
      aNombreDe: formulario.aNombreDe,
      estudiantes: Number(formulario.estudiantes),
      programa: formulario.programa,
      tipo: formulario.tipo,
      observaciones: formulario.observaciones,
      ...(!reservaEnEdicion
        ? { estadoMontaje: "pendiente_montaje", asistencia: null, salidaDeBienes: false }
        : {}),
      equipos: [...equiposBase, ...equiposAdic],
      // Extras y complementos acordados
      correo: formulario.correo,
      afiliacion: formulario.afiliacion,
      semestre: formulario.semestre ? Number(formulario.semestre) : undefined,
      estaciones: Number(formulario.estaciones),
      apoyoTecnico: formulario.apoyoTecnico || "Sin apoyo",
      equiposAdicionales: formulario.equiposAdicionales,
      fechaHasta: formulario.fechaHasta,
      frecuencia: formulario.frecuencia,
      diasSemana: formulario.diasSemana,
      fechasElegidas: formulario.fechasElegidas,
      fechasSemestre:
        formulario.tipo === "semestre" ? resultadoValidacion.fechas : undefined,
      // Nuevos campos
      pacientesSimulados: Boolean(formulario.pacientesSimulados),
      cantidadPacientes: formulario.pacientesSimulados ? Number(formulario.cantidadPacientes) : 0,
      guionCaso: formulario.pacientesSimulados ? formulario.guionCaso : "",
      especSimuladores: formulario.especSimuladores || "",
      duracionMinPersonalizada: formulario.duracionMinPersonalizada ? Number(formulario.duracionMinPersonalizada) : undefined,
      // Exceso sobre el máximo de la práctica (requiere aprobación especial)
      excedeMaximo: Boolean(resultadoValidacion.excedeMaximo),
      justificacionExceso: resultadoValidacion.excedeMaximo ? formulario.justificacionExceso.trim() : "",
      // Se recalcula en cada guardado: queda vacío si ya no excede o ya alcanzan los equipos
      faltantesEquipos: resultadoValidacion.excedeMaximo ? resultadoValidacion.faltantesEquipos || [] : []
    };

    if (reservaEnEdicion) {
      const actualizada = actualizarReserva(reservaEnEdicion.id, payload);
      setReservaCreada(actualizada);
      setFueEdicion(true);
    } else {
      const nueva = agregarReserva(payload);
      setReservaCreada(nueva);
      setFueEdicion(false);
    }

    setReservaEnEdicion(null);
    setReutilizandoDe(null);
    setPaso(3);
  };
 
  // Reiniciar formulario a valores por defecto (en blanco + datos de cuenta)
  const reiniciarFormulario = () => {
    setFormulario(formularioLimpio(usuarioActual));
    setReservaEnEdicion(null);
    setReutilizandoDe(null);
    setDecisionPrecarga(null);
    setFormularioTocado(false);
    setReservaCreada(null);
    setFueEdicion(false);
    setPaso(1);
  };
 
  // Impresión en PDF sin librerías externas
  const imprimirPDF = () => {
    document.body.classList.add("imprimiendo-reserva");
    const limpiar = () => {
      document.body.classList.remove("imprimiendo-reserva");
      window.removeEventListener("afterprint", limpiar);
    };
    window.addEventListener("afterprint", limpiar);
    window.print();
    setTimeout(limpiar, 1000);
  };
 
  // Edición desde Mis Reservas
  const iniciarEdicion = (reserva) => {
    const p = buscarPractica(practicas, reserva.practica);
    const practicaId = p ? p.id : reserva.practica;
 
    setFormulario({
      practicaId,
      espacio: reserva.espacio,
      espaciosUnidos: Array.isArray(reserva.espaciosUnidos) ? reserva.espaciosUnidos : [],
      fecha: reserva.fecha,
      horaInicio: reserva.horaInicio,
      horaFin: reserva.horaFin,
      docente: reserva.docente || usuarioActual?.nombre,
      correo: reserva.correo || usuarioActual?.correo,
      aNombreDe: reserva.aNombreDe || reserva.docente,
      afiliacion: reserva.afiliacion || "Facultad de Medicina",
      programa: reserva.programa || "Medicina",
      semestre: reserva.semestre || 5,
      tipo: reserva.tipo || "ocasional",
      fechaHasta: reserva.fechaHasta || "",
      frecuencia: reserva.frecuencia || "semanal",
      diasSemana: reserva.diasSemana || [],
      fechasElegidas: reserva.fechasElegidas || [],
      estudiantes: reserva.estudiantes || 10,
      estaciones: reserva.estaciones || 1,
      apoyoTecnico: reserva.apoyoTecnico || "Montaje y desmontaje",
      observaciones: reserva.observaciones || "",
      equiposAdicionales: reserva.equiposAdicionales || [],
      pacientesSimulados: reserva.pacientesSimulados || false,
      cantidadPacientes: reserva.cantidadPacientes || 1,
      guionCaso: reserva.guionCaso || "",
      especSimuladores: reserva.especSimuladores || "",
      duracionMinPersonalizada: reserva.duracionMinPersonalizada ? String(reserva.duracionMinPersonalizada) : "",
      justificacionExceso: reserva.justificacionExceso || ""
    });
    setReservaEnEdicion(reserva);
    setReutilizandoDe(null);
    setDecisionPrecarga(null);
    setFormularioTocado(true);
    setFueEdicion(false);
    setPaso(1);
    setPestanaActiva("nueva");
  };
 
  // Reutilizar una reserva anterior: precarga práctica, espacio, horario y equipos;
  // solo falta elegir la nueva fecha.
  const reutilizarReserva = (reserva) => {
    setFormulario(datosDesdeReservaAnterior(reserva, practicas, usuarioActual));
    setReservaEnEdicion(null);
    setReservaCreada(null);
    setFueEdicion(false);
    setReutilizandoDe(reserva.id);
    setDecisionPrecarga("si");
    setFormularioTocado(true);
    setTipoSolicitud("espacio");
    setPaso(1);
    setPestanaActiva("nueva");
  };

  // Reserva más reciente del usuario actual (ignorando canceladas/rechazadas si hay otra)
  const reservaAnterior = useMemo(() => {
    if (!usuarioActual) return null;
    const propias = reservas.filter(
      (r) =>
        (usuarioActual.id && r.creadaPorId === usuarioActual.id) ||
        (usuarioActual.nombre &&
          (r.creadaPor === usuarioActual.nombre || r.docente === usuarioActual.nombre))
    );
    if (!propias.length) return null;
    const noAnuladas = propias.filter(
      (r) => r.estado !== "cancelada" && r.estado !== "rechazada"
    );
    const pool = noAnuladas.length > 0 ? noAnuladas : propias;
    return (
      [...pool].sort((a, b) => {
        const fa = a.fechaSolicitud || a.fecha || "";
        const fb = b.fechaSolicitud || b.fecha || "";
        return fb.localeCompare(fa);
      })[0] || null
    );
  }, [reservas, usuarioActual]);

  const aceptarPrecargaAnterior = () => {
    if (!reservaAnterior) return;
    setFormulario(datosDesdeReservaAnterior(reservaAnterior, practicas, usuarioActual));
    setDecisionPrecarga("si");
  };

  const rechazarPrecargaAnterior = () => {
    setFormulario(formularioLimpio(usuarioActual));
    setDecisionPrecarga("no");
  };

  const mostrarAvisoPrecarga =
    pestanaActiva === "nueva" &&
    tipoSolicitud === "espacio" &&
    paso === 1 &&
    !reservaEnEdicion &&
    !reutilizandoDe &&
    !formularioTocado &&
    decisionPrecarga === null &&
    Boolean(reservaAnterior);
 
  // Cancelar reserva desde Mis Reservas
  const ejecutarCancelacion = () => {
    if (!reservaACancelar || !motivoCancelacion.trim()) return;
    actualizarEstadoReserva(reservaACancelar.id, "cancelada", motivoCancelacion.trim());
    setReservaACancelar(null);
    setMotivoCancelacion("");
  };
 
  // Filtrado de Mis Reservas
  const misReservas = useMemo(() => {
    if (rolActual === "Docente") {
      return reservas.filter(
        (r) =>
          r.docente === usuarioActual?.nombre || r.creadaPor === usuarioActual?.nombre
      );
    }
    return reservas;
  }, [reservas, rolActual, usuarioActual]);
 
  return (
    <div className="reservar-pagina">
      {/* Cabecera institucional con pestañas */}
      <div className="reservar-cabecera reservar-no-imprimir">
        <div className="reservar-titulos-area">
          <div>
            <h2 className="reservar-titulo">Gestión de Reservas</h2>
            <p className="reservar-subtitulo">
              Laboratorio de Simulación Médica • Solicitud, validación de turnos y control de bienes
            </p>
          </div>
          {reutilizandoDe && !reservaEnEdicion && pestanaActiva === "nueva" && paso === 1 && (
            <Alerta tipo="info" titulo="Reutilizando una reserva anterior">
              Cargamos la práctica, el espacio, el horario y los equipos de la reserva <strong>#{reutilizandoDe}</strong>. Solo falta elegir la nueva fecha.
            </Alerta>
          )}
          {reservaEnEdicion && pestanaActiva === "nueva" && (
            <Alerta tipo="aviso" titulo="Modo edición activo">
              Estás modificando la reserva <strong>#{reservaEnEdicion.id}</strong>. Al confirmar se actualiza la misma reserva (conserva su número).
            </Alerta>
          )}
        </div>
 
        <nav className="reservar-pestanas-nav" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={pestanaActiva === "nueva"}
            className={`reservar-pestana-btn ${pestanaActiva === "nueva" ? "activa" : ""}`}
            onClick={() => setPestanaActiva("nueva")}
          >
            <PlusCircle size={18} />
            <span>Nueva solicitud</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={pestanaActiva === "mis-reservas"}
            className={`reservar-pestana-btn ${pestanaActiva === "mis-reservas" ? "activa" : ""}`}
            onClick={() => setPestanaActiva("mis-reservas")}
          >
            <List size={18} />
            <span>Mis solicitudes</span>
            <span className="reservar-pestana-badge">{misReservas.length}</span>
          </button>
        </nav>
      </div>
 
      {/* Pestaña: Nueva Reserva (en 3 pasos) */}
      {pestanaActiva === "nueva" && paso === 1 && !reservaEnEdicion && (
        <div className="tipo-solicitud reservar-no-imprimir" role="radiogroup" aria-label="Tipo de solicitud">
          <button type="button" role="radio" aria-checked={tipoSolicitud === "espacio"} className={`tipo-solicitud-opcion ${tipoSolicitud === "espacio" ? "activa" : ""}`} onClick={() => setTipoSolicitud("espacio")}>
            <Building size={22} />
            <span>
              <strong>Reservar un espacio</strong>
              <small>Práctica en el laboratorio con sus equipos e instrumental</small>
            </span>
          </button>
          <button type="button" role="radio" aria-checked={tipoSolicitud === "prestamo"} className={`tipo-solicitud-opcion ${tipoSolicitud === "prestamo" ? "activa" : ""}`} onClick={() => setTipoSolicitud("prestamo")}>
            <Package size={22} />
            <span>
              <strong>Solicitar préstamo de elementos</strong>
              <small>Solo sacar equipos para usarlos fuera, sin reservar espacio</small>
            </span>
          </button>
        </div>
      )}
 
      {pestanaActiva === "nueva" && tipoSolicitud === "prestamo" && !reservaEnEdicion && (
        <FormularioPrestamo onVerMisPrestamos={() => setPestanaActiva("mis-reservas")} />
      )}
 
      {pestanaActiva === "nueva" && (tipoSolicitud === "espacio" || reservaEnEdicion) && (
        <div className="reservar-nueva-flujo">
          {/* Indicador de pasos (Stepper) */}
          <div className="reservar-stepper reservar-no-imprimir">
            <div
              className={`reservar-stepper-item ${paso === 1 ? "activo" : ""} ${paso > 1 ? "completado" : ""}`}
            >
              <div className="reservar-stepper-numero">
                {paso > 1 ? <Check size={16} /> : "1"}
              </div>
              <span>Formulario y Requisitos</span>
            </div>
            <div className={`reservar-stepper-linea ${paso > 1 ? "activa" : ""}`} />
            <div
              className={`reservar-stepper-item ${paso === 2 ? "activo" : ""} ${paso > 2 ? "completado" : ""}`}
            >
              <div className="reservar-stepper-numero">
                {paso > 2 ? <Check size={16} /> : "2"}
              </div>
              <span>Revisión y Resumen</span>
            </div>
            <div className={`reservar-stepper-linea ${paso > 2 ? "activa" : ""}`} />
            <div className={`reservar-stepper-item ${paso === 3 ? "activo" : ""}`}>
              <div className="reservar-stepper-numero">3</div>
              <span>Confirmación y Comprobante</span>
            </div>
          </div>
 
          {/* Paso 1: Formulario */}
          {paso === 1 && (
            <>
              {mostrarAvisoPrecarga && (
                <div className="reservar-precarga-aviso">
                  <Alerta
                    tipo="info"
                    titulo="¿Quieres llenar el formulario con la información de tu reserva anterior?"
                  >
                    <p className="reservar-precarga-resumen">
                      Última reserva registrada:{" "}
                      <strong>
                        {buscarPractica(practicas, reservaAnterior.practica)?.nombre ||
                          reservaAnterior.practica}
                      </strong>
                      {reservaAnterior.espacio && (
                        <>
                          {" "}
                          ·{" "}
                          {textoEspacios(
                            reservaAnterior.espacio,
                            reservaAnterior.espaciosUnidos,
                            espacios
                          )}
                        </>
                      )}
                      . Las fechas quedan en blanco para que las elijas de nuevo.
                    </p>
                    <div className="reservar-precarga-acciones">
                      <Boton
                        variante="primario"
                        tamaño="sm"
                        icono={Copy}
                        onClick={aceptarPrecargaAnterior}
                      >
                        Sí, usar mi reserva anterior
                      </Boton>
                      <Boton
                        variante="secundario"
                        tamaño="sm"
                        onClick={rechazarPrecargaAnterior}
                      >
                        No, empezar en blanco
                      </Boton>
                    </div>
                  </Alerta>
                </div>
              )}
              <PasoFormulario
                formulario={formulario}
                manejarCambio={manejarCambio}
                setFormulario={setFormulario}
                manejarCambioPractica={manejarCambioPractica}
                practicaSeleccionada={practicaSeleccionada}
                practicas={practicas}
                espacios={espacios}
                equipos={equipos}
                reservas={reservas}
                resultadoValidacion={resultadoValidacion}
                mostrarValidacion={
                  formularioTocado ||
                  Boolean(reservaEnEdicion) ||
                  Boolean(reutilizandoDe) ||
                  decisionPrecarga === "si"
                }
                equipoAdicionalId={equipoAdicionalId}
                setEquipoAdicionalId={setEquipoAdicionalId}
                equipoAdicionalMotivo={equipoAdicionalMotivo}
                setEquipoAdicionalMotivo={setEquipoAdicionalMotivo}
                equipoAdicionalCantidad={equipoAdicionalCantidad}
                setEquipoAdicionalCantidad={setEquipoAdicionalCantidad}
                errorAdicional={errorAdicional}
                setErrorAdicional={setErrorAdicional}
                agregarEquipoAdicional={agregarEquipoAdicional}
                removerEquipoAdicional={removerEquipoAdicional}
                alternarModuloUnido={alternarModuloUnido}
                aplicarHorarioAlternativo={aplicarHorarioAlternativo}
                aplicarEspacioAlternativo={aplicarEspacioAlternativo}
                onContinuar={() => setPaso(2)}
                reservaEnEdicion={reservaEnEdicion}
                onCancelarEdicion={reiniciarFormulario}
              />
            </>
          )}
 
          {/* Paso 2: Resumen Previo */}
          {paso === 2 && (
            <PasoResumen
              formulario={formulario}
              practicaSeleccionada={practicaSeleccionada}
              espacios={espacios}
              equipos={equipos}
              resultadoValidacion={resultadoValidacion}
              onEditar={() => setPaso(1)}
              onConfirmar={confirmarReservaFinal}
              onDescartar={reiniciarFormulario}
              onImprimir={imprimirPDF}
            />
          )}
 
          {/* Paso 3: Éxito y Comprobante */}
          {paso === 3 && reservaCreada && (
            <PasoExito
              reserva={reservaCreada}
              fueEdicion={fueEdicion}
              practicas={practicas}
              espacios={espacios}
              equipos={equipos}
              onHacerOtra={reiniciarFormulario}
              onReutilizar={() => reutilizarReserva(reservaCreada)}
              onImprimir={imprimirPDF}
              onIrCalendario={() => navigate(`/calendario?fecha=${reservaCreada?.fecha || ""}`)}
            />
          )}
        </div>
      )}
 
      {/* Pestaña: Mis Reservas */}
      {pestanaActiva === "mis-reservas" && (
        <MisReservas
          reservas={misReservas}
          practicas={practicas}
          espacios={espacios}
          rolActual={rolActual}
          resaltada={reservaResaltada}
          onEditar={iniciarEdicion}
          onReutilizar={reutilizarReserva}
          onSolicitarCancelar={(r) => setReservaACancelar(r)}
        />
      )}
      {pestanaActiva === "mis-reservas" && <MisPrestamos resaltada={salidaResaltada} />}
 
      {/* Modal accesible de cancelación */}
      <Modal
        estaAbierto={Boolean(reservaACancelar)}
        onCerrar={() => {
          setReservaACancelar(null);
          setMotivoCancelacion("");
        }}
        titulo="Cancelar Reserva"
        acciones={
          <>
            <Boton
              variante="secundario"
              onClick={() => {
                setReservaACancelar(null);
                setMotivoCancelacion("");
              }}
            >
              Volver
            </Boton>
            <Boton
              variante="peligro"
              disabled={!motivoCancelacion.trim()}
              onClick={ejecutarCancelacion}
            >
              Sí, cancelar reserva
            </Boton>
          </>
        }
      >
        <div className="reservar-modal-cancelar-cuerpo">
          <p>
            El espacio y los equipos quedan libres; la reserva queda en el historial como <strong>cancelada</strong>.
          </p>
          {reservaACancelar && (
            <div className="reservar-modal-resumen-reserva">
              <strong>Práctica:</strong>{" "}
              {buscarPractica(practicas, reservaACancelar.practica)?.nombre ||
                reservaACancelar.practica}
              <br />
              <strong>Fecha y Horario:</strong> {reservaACancelar.fecha} (
              {reservaACancelar.horaInicio} - {reservaACancelar.horaFin})
              <br />
              <strong>Espacio:</strong>{" "}
              {espacios.find((e) => e.id === reservaACancelar.espacio)?.nombre ||
                reservaACancelar.espacio}
            </div>
          )}
          <CampoFormulario
            label="Motivo de la cancelación"
            nombre="motivoCancelacion"
            tipo="textarea"
            valor={motivoCancelacion}
            onChange={(e) => setMotivoCancelacion(e.target.value)}
            placeholder="Especifica la razón por la que cancelas este turno..."
            requerido
            filas={3}
          />
        </div>
      </Modal>
 
      {/* Documento oficial para exportación / impresión a PDF */}
      <DocumentoImprimible
        formulario={reservaCreada || formulario}
        esConfirmada={Boolean(reservaCreada)}
        folioId={reservaCreada?.id || "BORRADOR-PREVIO"}
        practicas={practicas}
        espacios={espacios}
        equipos={equipos}
        resultadoValidacion={resultadoValidacion}
      />
    </div>
  );
}
 
/* ==========================================================================
   Subcomponente Interno: PasoFormulario (Paso 1)
   ========================================================================== */
function PasoFormulario({
  formulario,
  manejarCambio,
  setFormulario,
  manejarCambioPractica,
  practicaSeleccionada,
  practicas,
  espacios,
  equipos,
  reservas,
  resultadoValidacion,
  mostrarValidacion = true,
  equipoAdicionalId,
  setEquipoAdicionalId,
  equipoAdicionalMotivo,
  setEquipoAdicionalMotivo,
  equipoAdicionalCantidad,
  setEquipoAdicionalCantidad,
  errorAdicional,
  setErrorAdicional,
  agregarEquipoAdicional,
  removerEquipoAdicional,
  alternarModuloUnido,
  aplicarHorarioAlternativo,
  aplicarEspacioAlternativo,
  onContinuar,
  reservaEnEdicion,
  onCancelarEdicion
}) {
  const { porCampo: porCampoRaw, errores: erroresRaw, advertencias, esValido, alternativas } =
    resultadoValidacion;
  // Justificación vacía y sin escribir: se muestra como ayuda, no como error (la regla sigue bloqueando)
  const justificacionSinEscribir = !String(formulario.justificacionExceso || "").trim();
  const errorJustificacionOculto = justificacionSinEscribir ? porCampoRaw.justificacionExceso : null;
  const porCampo = mostrarValidacion
    ? errorJustificacionOculto
      ? { ...porCampoRaw, justificacionExceso: undefined }
      : porCampoRaw
    : {};
  const errores = mostrarValidacion
    ? erroresRaw.filter((m) => m !== errorJustificacionOculto)
    : [];
  const { rolActual } = useApp();
  const datosBloqueados = rolActual === "Docente";

  // Duración: se guarda siempre en minutos; solo cambia cómo se muestra y escribe
  const [unidadDuracion, setUnidadDuracion] = useState("min"); // "min" | "h"
  const [textoHoras, setTextoHoras] = useState(() => minutosATextoHoras(formulario.duracionMinPersonalizada));

  // Si los minutos cambian desde fuera (reinicio, edición), re-sincroniza el texto en horas
  useEffect(() => {
    const guardado = formulario.duracionMinPersonalizada;
    if (guardado !== textoHorasAMinutos(textoHoras)) setTextoHoras(minutosATextoHoras(guardado));
  }, [formulario.duracionMinPersonalizada]);

  const emitirDuracionMin = (valorMin) =>
    manejarCambio({ target: { name: "duracionMinPersonalizada", value: valorMin, type: "number" } });

  const cambiarDuracion = (e) => {
    const { value } = e.target;
    if (unidadDuracion === "min") {
      emitirDuracionMin(value);
      return;
    }
    setTextoHoras(value);
    emitirDuracionMin(textoHorasAMinutos(value));
  };

  const cambiarUnidadDuracion = (e) => {
    const nueva = e.target.value;
    if (nueva === "h") setTextoHoras(minutosATextoHoras(formulario.duracionMinPersonalizada));
    setUnidadDuracion(nueva);
  };

  const equivalenciaDuracion = (() => {
    const min = Number(formulario.duracionMinPersonalizada);
    if (!formulario.duracionMinPersonalizada || !Number.isFinite(min) || min <= 0) return "";
    return unidadDuracion === "min" ? `= ${formatoDuracion(min)}` : `= ${Math.round(min)} min`;
  })();

  // Espacio elegido y, si es un módulo, el aula a la que pertenece
  const espacioSeleccionado = espacios.find((e) => e.id === formulario.espacio) || null;
  const aulaDelModulo = espacioSeleccionado?.padre
    ? espacios.find((e) => e.id === espacioSeleccionado.padre)
    : null;
  const modulosHermanos = espacioSeleccionado?.padre
    ? espacios.filter((e) => e.padre === espacioSeleccionado.padre && e.id !== espacioSeleccionado.id)
    : [];
  const nombreAulaModulo =
    aulaDelModulo?.nombre ||
    (espacioSeleccionado?.aula ? `Aula ${espacioSeleccionado.aula}` : espacioSeleccionado?.padre);
 
  // Reservas recurrentes: días de la semana y fechas específicas
  const [fechaNueva, setFechaNueva] = useState("");
  const diasMarcados = diasEfectivos(formulario);
  const alternarDia = (n) =>
    setFormulario((prev) => {
      const actuales = diasEfectivos(prev);
      if (actuales.includes(n) && actuales.length === 1) return prev; // al menos un día
      const nuevos = actuales.includes(n) ? actuales.filter((d) => d !== n) : [...actuales, n];
      return { ...prev, diasSemana: nuevos };
    });
  const agregarFechaElegida = () => {
    if (!fechaNueva) return;
    setFormulario((prev) =>
      fechaNueva === prev.fecha || prev.fechasElegidas.includes(fechaNueva)
        ? prev
        : { ...prev, fechasElegidas: [...prev.fechasElegidas, fechaNueva].sort() }
    );
    setFechaNueva("");
  };
  const quitarFechaElegida = (f) =>
    setFormulario((prev) => ({ ...prev, fechasElegidas: prev.fechasElegidas.filter((x) => x !== f) }));
 
  // Equipos disponibles para solicitar como adicional:
  // Excluye: los que están fuera_de_servicio, los de la práctica actual y los ya agregados
  const equiposDisponiblesParaAdicional = useMemo(() => {
    const idsPractica = practicaSeleccionada?.equipos || [];
    const idsYaAdicionales = formulario.equiposAdicionales.map((e) => e.id);
    return equipos.filter(
      (eq) =>
        eq.estado !== "fuera_de_servicio" &&
        !idsPractica.includes(eq.id) &&
        !idsYaAdicionales.includes(eq.id)
    );
  }, [equipos, practicaSeleccionada, formulario.equiposAdicionales]);
 
  return (
    <div className="reservar-formulario-grid">
      {/* Columna Principal: Datos del solicitante y de la práctica */}
      <div className="reservar-col-principal">
        {/* Banner de errores generales si existen */}
        {errores.length > 0 && (
          <div aria-live="polite">
            <Alerta tipo="error" titulo="Verifica los siguientes requisitos">
              <ul style={{ paddingLeft: "1.2rem", margin: 0 }}>
                {errores.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </Alerta>
          </div>
        )}
 
        {/* Banner de advertencias informativas */}
        {advertencias.length > 0 && (
          <div aria-live="polite">
            <Alerta tipo="aviso" titulo="Observaciones y sugerencias">
              <ul style={{ paddingLeft: "1.2rem", margin: 0 }}>
                {advertencias.map((adv, i) => (
                  <li key={i}>{adv}</li>
                ))}
              </ul>
            </Alerta>
          </div>
        )}
 
        {/* Tarjeta 1: Quién reserva */}
        <Tarjeta
          titulo="1. Quién reserva"
          subtitulo="Información académica y de contacto del docente o responsable"
          accion={<span className="reservar-tag-cuenta">Datos de tu cuenta</span>}
        >
          <div className="reservar-fila-doble">
            <CampoFormulario
              label="Docente responsable"
              nombre="docente"
              valor={formulario.docente}
              onChange={manejarCambio}
              error={porCampo.docente}
              requerido
              placeholder="Nombre completo del docente"
              deshabilitado={datosBloqueados}
              ayuda={datosBloqueados ? "Tomado de tu cuenta" : "Puedes registrar la reserva para otro docente"}
            />
            <CampoFormulario
              label="Correo institucional"
              nombre="correo"
              tipo="email"
              valor={formulario.correo}
              onChange={manejarCambio}
              placeholder="usuario@udea.edu.co"
              requerido
              deshabilitado={datosBloqueados}
            />
          </div>
 
          <div className="reservar-fila-doble">
            <CampoFormulario
              label="A nombre de"
              nombre="aNombreDe"
              valor={formulario.aNombreDe}
              onChange={manejarCambio}
              placeholder="Ej. Cátedra de Cirugía, Posgrado, etc."
              ayuda="Dependencia o curso que convoca la práctica"
            />
            <CampoFormulario
              label="Afiliación institucional"
              nombre="afiliacion"
              tipo="select"
              valor={formulario.afiliacion}
              onChange={manejarCambio}
              opciones={[
                { valor: "Facultad de Medicina", texto: "Facultad de Medicina (Prioridad 1)" },
                { valor: "Otra facultad de la UdeA", texto: "Otra facultad de la UdeA" },
                { valor: "Externo a la UdeA", texto: "Externo a la UdeA" }
              ]}
              ayuda="La Facultad de Medicina cuenta con asignación preferente"
            />
          </div>
 
          <div className="reservar-fila-triple">
            <CampoFormulario
              label="Programa académico"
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
              label="Semestre"
              nombre="semestre"
              tipo="number"
              min={1}
              max={12}
              valor={formulario.semestre}
              onChange={manejarCambio}
              placeholder="Ej. 5"
            />
            <CampoFormulario
              label="Tipo de reserva"
              nombre="tipo"
              tipo="select"
              valor={formulario.tipo}
              onChange={manejarCambio}
              opciones={[
                { valor: "ocasional", texto: "Ocasional (1 sola sesión)" },
                { valor: "semestre", texto: "Recurrente (varias sesiones)" }
              ]}
            />
          </div>
 
          {formulario.tipo === "semestre" && (
            <div className="reservar-recurrencia-caja">
              <div className="reservar-fila-doble">
                <CampoFormulario
                  label="Frecuencia"
                  nombre="frecuencia"
                  tipo="select"
                  valor={formulario.frecuencia}
                  onChange={manejarCambio}
                  opciones={[
                    { valor: "semanal", texto: "Semanal" },
                    { valor: "quincenal", texto: "Quincenal (cada 2 semanas)" },
                    { valor: "fechas", texto: "Fechas específicas" }
                  ]}
                  ayuda="La fecha de la práctica (tarjeta 2) es la primera sesión"
                />
                {formulario.frecuencia !== "fechas" && (
                  <CampoFormulario
                    label="Repetir hasta"
                    nombre="fechaHasta"
                    tipo="date"
                    min={formulario.fecha || hoyISO()}
                    valor={formulario.fechaHasta}
                    onChange={manejarCambio}
                    error={porCampo.fechaHasta}
                    requerido
                    ayuda="Último día posible; mismo horario en todas las sesiones"
                  />
                )}
              </div>
 
              {formulario.frecuencia !== "fechas" ? (
                <div className="reservar-dias-semana">
                  <span className="reservar-dias-etiqueta">Días de la semana</span>
                  <div className="reservar-dias-lista">
                    {DIAS_SEMANA.map((d) => (
                      <button
                        key={d.n}
                        type="button"
                        title={d.nombre}
                        aria-label={d.nombre}
                        aria-pressed={diasMarcados.includes(d.n)}
                        className={`reservar-dia-btn ${diasMarcados.includes(d.n) ? "activo" : ""}`}
                        onClick={() => alternarDia(d.n)}
                      >
                        {d.corto}
                      </button>
                    ))}
                  </div>
                  <span className="texto-suave" style={{ fontSize: "0.8rem" }}>
                    Ej.: marca M y J para todos los martes y jueves hasta la fecha final.
                  </span>
                </div>
              ) : (
                <div className="reservar-fechas-especificas">
                  <div className="reservar-fechas-agregar">
                    <CampoFormulario
                      label="Agregar otra fecha"
                      nombre="fechaNueva"
                      tipo="date"
                      min={hoyISO()}
                      valor={fechaNueva}
                      onChange={(e) => setFechaNueva(e.target.value)}
                      error={porCampo.fechasElegidas}
                    />
                    <Boton
                      variante="secundario"
                      tamaño="sm"
                      icono={PlusCircle}
                      onClick={agregarFechaElegida}
                      disabled={!fechaNueva}
                    >
                      Agregar fecha
                    </Boton>
                  </div>
                  {formulario.fechasElegidas.length > 0 && (
                    <div className="reservar-chips-fechas">
                      {formulario.fechasElegidas.map((f) => (
                        <span key={f} className="reservar-chip-fecha">
                          {fechaCorta(f)}
                          <button
                            type="button"
                            aria-label={`Quitar ${f}`}
                            onClick={() => quitarFechaElegida(f)}
                          >
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
 
              {resultadoValidacion.fechas.length > 0 && (
                <Alerta tipo="info" titulo={describirRecurrencia(formulario, resultadoValidacion.fechas)}>
                  {resultadoValidacion.fechas.map(fechaCorta).join(" · ")}
                </Alerta>
              )}
            </div>
          )}
        </Tarjeta>
 
        {/* Tarjeta 2: Práctica, espacio y horario */}
        <Tarjeta
          titulo="2. Práctica, espacio y horario"
          subtitulo="Selecciona los requerimientos metodológicos y temporales de la simulación"
        >
          <div className="campo-formulario">
            <label className="campo-label" htmlFor="selector-practica-reservar">
              Práctica estandarizada <span className="campo-requerido">*</span>
            </label>
            <SelectorPractica
              id="selector-practica-reservar"
              practicas={practicas}
              valor={formulario.practicaId}
              onChange={manejarCambioPractica}
              error={porCampo.practicaId}
            />
            {porCampo.practicaId && (
              <span className="campo-error">{porCampo.practicaId}</span>
            )}
          </div>
 
          {practicaSeleccionada && (
            <div className="reservar-practica-info">
              <span style={{ fontWeight: 600 }}>Parámetros de referencia de la práctica seleccionada:</span>
              <div className="reservar-practica-metricas">
                <span>Montaje: <strong>{practicaSeleccionada.tiempoMontajeMin} min</strong></span>
                <span>
                  Duración de referencia: <strong>{practicaSeleccionada.duracionMin} min</strong>
                  <span className="reservar-ref-nota"> (ajustable abajo)</span>
                </span>
                <span>Cupo estándar: <strong>{practicaSeleccionada.maxEstudiantes} estudiantes</strong></span>
              </div>
              <div className="reservar-duracion-editable">
                <label className="reservar-duracion-label" htmlFor="duracionMinPersonalizada">
                  Duración real de tu sesión ({unidadDuracion === "h" ? "horas" : "min"})
                  <span className="reservar-ref-nota"> — el valor de referencia es {practicaSeleccionada.duracionMin} min ({formatoDuracion(practicaSeleccionada.duracionMin)}), ajústalo si necesitas más o menos tiempo</span>
                </label>
                <div className="reservar-duracion-fila">
                  <input
                    id="duracionMinPersonalizada"
                    type="number"
                    name="duracionMinPersonalizada"
                    className="reservar-duracion-input"
                    min={unidadDuracion === "h" ? 0.5 : 30}
                    max={unidadDuracion === "h" ? 10 : 600}
                    step={unidadDuracion === "h" ? 0.25 : undefined}
                    placeholder={
                      unidadDuracion === "h"
                        ? minutosATextoHoras(practicaSeleccionada.duracionMin)
                        : `${practicaSeleccionada.duracionMin}`
                    }
                    value={unidadDuracion === "h" ? textoHoras : formulario.duracionMinPersonalizada}
                    onChange={cambiarDuracion}
                  />
                  <select
                    className="reservar-duracion-unidad"
                    aria-label="Unidad de la duración"
                    value={unidadDuracion}
                    onChange={cambiarUnidadDuracion}
                  >
                    <option value="min">minutos</option>
                    <option value="h">horas</option>
                  </select>
                </div>
                {equivalenciaDuracion && (
                  <span className="reservar-duracion-equivalencia">{equivalenciaDuracion}</span>
                )}
              </div>
            </div>
          )}
 
          <CampoFormulario
            label="Espacio solicitado"
            nombre="espacio"
            tipo="select"
            valor={formulario.espacio}
            onChange={manejarCambio}
            error={porCampo.espacio}
            requerido
            placeholder="-- Seleccionar espacio --"
            ayuda={
              espacioSeleccionado
                ? `Capacidad máxima: ${espacioSeleccionado.capacidad} estudiantes${
                    nombreAulaModulo ? ` · módulo de ${nombreAulaModulo}` : ""
                  }`
                : undefined
            }
            opciones={espacios.map((e) => ({
              valor: e.id,
              texto: `${e.padre ? "   ↳ " : ""}${e.nombre} (Capacidad: ${e.capacidad} est.)${e.ruidoso ? " [Ruidoso]" : ""}`
            }))}
          />

          {espacioSeleccionado && (
            <div className="reservar-aforo-caja">
              <div className="reservar-aforo-total">
                Aforo total: <strong>{resultadoValidacion.capacidadTotal ?? espacioSeleccionado.capacidad} estudiantes</strong>
              </div>
              {espacioSeleccionado.padre && modulosHermanos.length > 0 && (
                <div className="reservar-modulos-unir">
                  <span className="reservar-modulos-titulo">
                    Unir con otros módulos de {nombreAulaModulo}
                  </span>
                  <div className="reservar-modulos-lista">
                    {modulosHermanos.map((mod) => {
                      const marcado = (formulario.espaciosUnidos || []).includes(mod.id);
                      const disponible = (resultadoValidacion.modulosParaUnir || []).some(
                        (m) => m.id === mod.id
                      );
                      const deshabilitado = !disponible && !marcado;
                      return (
                        <label
                          key={mod.id}
                          className={`reservar-modulo-check ${deshabilitado ? "deshabilitado" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={marcado}
                            disabled={deshabilitado}
                            onChange={() => alternarModuloUnido(mod.id)}
                          />
                          <span>
                            <strong>{mod.nombre}</strong> ({mod.capacidad} est.)
                          </span>
                          {deshabilitado && <span className="reservar-modulo-ocupado">ocupado</span>}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
 
          <div className="reservar-fila-triple">
            <CampoFormulario
              label="Fecha de la práctica"
              nombre="fecha"
              tipo="date"
              valor={formulario.fecha}
              onChange={manejarCambio}
              error={porCampo.fecha}
              requerido
            />
            <CampoFormulario
              label="Hora de inicio"
              nombre="horaInicio"
              tipo="time"
              valor={formulario.horaInicio}
              onChange={manejarCambio}
              error={porCampo.horaInicio}
              requerido
              ayuda="Apertura desde las 06:00"
            />
            <CampoFormulario
              label="Hora de finalización"
              nombre="horaFin"
              tipo="time"
              valor={formulario.horaFin}
              onChange={manejarCambio}
              error={porCampo.horaFin}
              requerido
              ayuda="Cierre a las 19:00"
            />
          </div>
 
          <div className="reservar-fila-triple">
            <CampoFormulario
              label="Número de estudiantes"
              nombre="estudiantes"
              tipo="number"
              min={1}
              max={TOPE_ESTUDIANTES}
              valor={formulario.estudiantes}
              onChange={manejarCambio}
              error={porCampo.estudiantes}
              requerido
              placeholder="Ej. 12"
              ayuda={`Aforo del espacio: ${resultadoValidacion.capacidadTotal ?? espacioSeleccionado?.capacidad ?? "—"} · Cupo estándar de la práctica: ${practicaSeleccionada?.maxEstudiantes ?? "—"}. Si pides más, la solicitud requiere aprobación especial.`}
            />
            <CampoFormulario
              label="Estaciones en paralelo"
              nombre="estaciones"
              tipo="number"
              min={1}
              max={10}
              valor={formulario.estaciones}
              onChange={manejarCambio}
              error={porCampo.estaciones}
              ayuda={
                <>
                  {Number(formulario.estudiantes) > 0 && Number(formulario.estaciones) >= 1
                    ? `≈ ${estudiantesPorEstacion(formulario.estudiantes, formulario.estaciones)} estudiantes por estación`
                    : "Número de grupos simultáneos"}
                  {Number.isInteger(Number(formulario.estaciones)) && Number(formulario.estaciones) >= 2 && (
                    <span className="reservar-ayuda-estaciones">
                      Los equipos de la práctica se reservan una sola vez. Si necesitas más para tus estaciones, solicítalos como equipo adicional.
                    </span>
                  )}
                </>
              }
            />
            <CampoFormulario
              label="Apoyo técnico"
              nombre="apoyoTecnico"
              tipo="select"
              valor={formulario.apoyoTecnico}
              onChange={manejarCambio}
              placeholder="-- Seleccionar apoyo --"
              opciones={[
                "Montaje y desmontaje",
                "Solo montaje",
                "Sin apoyo"
              ]}
            />
          </div>

          {resultadoValidacion.excedeMaximo && (
            <div className="reservar-exceso-maximo">
              <CampoFormulario
                label="Justificación del exceso de cupo"
                nombre="justificacionExceso"
                tipo="textarea"
                valor={formulario.justificacionExceso}
                onChange={manejarCambio}
                error={porCampo.justificacionExceso}
                requerido
                filas={2}
                maxLength={500}
                placeholder="Ej. Se unen dos grupos de la misma asignatura por cruce de horario..."
                ayuda="Cuéntanos por qué tu grupo supera el cupo estándar de la práctica (mínimo 15 caracteres)."
              />
            </div>
          )}

          <CampoFormulario
            label="Observaciones o requerimientos particulares"
            nombre="observaciones"
            tipo="textarea"
            valor={formulario.observaciones}
            onChange={manejarCambio}
            placeholder="Especificaciones de calibración, simuladores especiales o condiciones requeridas..."
            filas={2}
            maxLength={500}
          />

          {/* Sección: Pacientes Simulados */}
          <div className="reservar-seccion-simulados">
            <label className="reservar-toggle-label">
              <input
                type="checkbox"
                name="pacientesSimulados"
                checked={formulario.pacientesSimulados}
                onChange={manejarCambio}
              />
              <span>Solicitar pacientes simulados (actores / voluntarios para el caso clínico)</span>
            </label>
            {formulario.pacientesSimulados && (
              <div className="reservar-simulados-detalle">
                <CampoFormulario
                  label="Cantidad de pacientes simulados"
                  nombre="cantidadPacientes"
                  tipo="number"
                  min={1}
                  max={20}
                  valor={formulario.cantidadPacientes}
                  onChange={manejarCambio}
                  requerido
                  ayuda="Número de actores o voluntarios necesarios para la sesión"
                />
                <CampoFormulario
                  label="Guión / descripción del caso clínico"
                  nombre="guionCaso"
                  tipo="textarea"
                  valor={formulario.guionCaso}
                  onChange={manejarCambio}
                  placeholder="Describe el caso clínico, contexto del paciente simulado, síntomas a representar, instrucciones para el actor..."
                  filas={4}
                  ayuda="El técnico usará este guión para preparar la escena y hacer el briefing del paciente simulado"
                />
              </div>
            )}
          </div>

          {/* Sección: Especificaciones especiales de simuladores */}
          <CampoFormulario
            label="Especificaciones especiales de simuladores"
            nombre="especSimuladores"
            tipo="textarea"
            valor={formulario.especSimuladores}
            onChange={manejarCambio}
            placeholder="Ej: SimMan con quemadura en brazo derecho · Feto en posición podálica · Paro cardíaco al minuto 5 · Simulador de trauma con herida penetrante en abdomen..."
            filas={2}
            ayuda="Configuraciones o escenarios específicos que el técnico debe preparar en los simuladores"
          />

        </Tarjeta>
 
        {/* Botones de acción del formulario */}
        <div className="reservar-formulario-pie">
          <Boton
            variante="primario"
            tamaño="lg"
            icono={ArrowRight}
            onClick={onContinuar}
            disabled={!esValido}
          >
            Revisar y continuar
          </Boton>
          {reservaEnEdicion && (
            <Boton
              variante="fantasma"
              tamaño="md"
              icono={X}
              onClick={onCancelarEdicion}
            >
              Cancelar edición
            </Boton>
          )}
        </div>
      </div>
 
      {/* Columna Lateral: Panel de Equipos, Montaje y Alternativas */}
      <div className="reservar-col-lateral">
        {/* Panel de Equipos */}
        <Tarjeta
          titulo="Equipos de la Reserva"
          subtitulo="Instrumental y simuladores asociados"
        >
          <div className="reservar-lista-equipos">
            {resultadoValidacion.equipos.length === 0 ? (
              <span className="texto-suave" style={{ fontSize: "0.85rem" }}>
                No hay equipos asignados aún. Elige una práctica.
              </span>
            ) : (
              resultadoValidacion.equipos.map((eq) => (
                <div
                  key={eq.id}
                  className={`reservar-equipo-item ${eq.adicional ? "adicional" : ""}`}
                >
                  <div className="reservar-equipo-info">
                    <span className="reservar-equipo-nombre">{eq.nombre}</span>
                    {eq.numeroInventario && <span className="reservar-equipo-serial">Placa: {eq.numeroInventario}</span>}
                    {eq.necesarias !== undefined && !eq.adicional && <IndicadorUnidades eq={eq} />}
                    {eq.adicional && (
                      <span className="reservar-equipo-motivo">
                        {(() => {
                          const ad = formulario.equiposAdicionales.find((a) => a.id === eq.id);
                          return (
                            <>
                              {ad?.cantidad > 1 && <strong>({ad.cantidad} und.) </strong>}
                              Motivo: {ad?.motivo}
                            </>
                          );
                        })()}
                      </span>
                    )}
                  </div>
                  <div className="reservar-equipo-estado-wrap">
                    {eq.adicional ? (
                      <>
                        <EtiquetaEstado
                          estado="pendiente"
                          textoPersonalizado="Por revisar"
                        />
                        <button
                          type="button"
                          className="btn-udea btn-fantasma btn-sm"
                          onClick={() => removerEquipoAdicional(eq.id)}
                          title="Eliminar equipo adicional"
                          aria-label={`Eliminar equipo adicional ${eq.nombre}`}
                          style={{ padding: "0.2rem" }}
                        >
                          <Trash2 size={15} color="var(--color-rojo)" />
                        </button>
                      </>
                    ) : (
                      <EtiquetaEstado estado={eq.estado} textoPersonalizado={eq.estado === "ocupado" ? "No alcanza" : undefined} />
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
 
          {/* Formulario para solicitar equipo adicional */}
          <div className="reservar-solicitar-adicional-box">
            <h4 className="reservar-adicional-subtitulo">Solicitar equipo adicional</h4>
            {errorAdicional && (
              <span className="campo-mensaje-error">{errorAdicional}</span>
            )}
            <CampoFormulario
              nombre="adicionalSelect"
              tipo="select"
              valor={equipoAdicionalId}
              onChange={(e) => {
                setEquipoAdicionalId(e.target.value);
                setEquipoAdicionalCantidad(1);
                setErrorAdicional("");
              }}
              placeholder="-- Seleccionar equipo del inventario --"
              opciones={equiposDisponiblesParaAdicional.map((eq) => ({
                valor: eq.id,
                texto: `${eq.nombre}${eq.numeroInventario ? ` (${eq.numeroInventario})` : ""}`
              }))}
            />
            {(() => {
              const eqObj = equipos.find((e) => e.id === equipoAdicionalId);
              if (!eqObj) return null;
              const disp = calcularDisponibilidadEquipo({
                equipo: eqObj,
                fecha: formulario.fecha,
                horaInicio: formulario.horaInicio,
                horaFin: formulario.horaFin,
                reservas,
                reservaIdActual: reservaEnEdicion?.id
              });
              return (
                <div style={{ marginBottom: "0.6rem" }}>
                  <div
                    style={{
                      fontSize: "0.78rem",
                      color: disp.disponibles > 0 ? "var(--color-primario)" : "#ef434d",
                      fontWeight: 500,
                      marginBottom: "0.35rem"
                    }}
                  >
                    Disponibilidad en horario: <strong>{disp.disponibles}</strong> de {disp.total} unidades ({disp.reservados} en uso, {disp.fuera} fuera de servicio)
                  </div>
                  {eqObj.control === "cantidad" && disp.disponibles > 0 && (
                    <CampoFormulario
                      label="Cantidad requerida"
                      nombre="adicionalCantidad"
                      tipo="number"
                      min={1}
                      max={disp.disponibles}
                      valor={equipoAdicionalCantidad}
                      onChange={(e) =>
                        setEquipoAdicionalCantidad(
                          Math.max(1, Math.min(disp.disponibles, Number(e.target.value)))
                        )
                      }
                      ayuda={`Disponibles para este turno: ${disp.disponibles} und.`}
                    />
                  )}
                </div>
              );
            })()}
            <CampoFormulario
              nombre="adicionalMotivo"
              tipo="text"
              valor={equipoAdicionalMotivo}
              onChange={(e) => {
                setEquipoAdicionalMotivo(e.target.value);
                setErrorAdicional("");
              }}
              placeholder="Motivo obligatorio para la solicitud..."
            />
            <Boton
              variante="secundario"
              tamaño="sm"
              icono={PlusCircle}
              onClick={agregarEquipoAdicional}
              disabled={!equipoAdicionalId || !equipoAdicionalMotivo.trim()}
            >
              Agregar equipo adicional
            </Boton>
          </div>
        </Tarjeta>
 
        {/* Tarjeta de Revisión de Montaje y Alternativas */}
        <Tarjeta titulo="Revisión del Turno">
          <div className="reservar-revision-montaje">
            <Clock size={18} color="var(--color-azul)" style={{ flexShrink: 0 }} />
            <div>
              <strong>Tiempo de montaje:</strong> {resultadoValidacion.montajeMin} min
              <br />
              <span className="texto-suave">
                {formulario.horaInicio
                  ? `Desde las ${resultadoValidacion.inicioMontaje} hasta las ${formulario.horaInicio}`
                  : "Selecciona una hora de inicio para calcular el montaje"}
              </span>
            </div>
          </div>
 
          {/* Sugerencias alternativas si hay conflictos */}
          {(alternativas.horarios.length > 0 || alternativas.espacios.length > 0) && (
            <div className="reservar-alternativas-seccion">
              <h5 className="reservar-alternativas-titulo">Alternativas sugeridas sin conflicto:</h5>
              {alternativas.horarios.length > 0 && (
                <div>
                  <span className="texto-suave" style={{ fontSize: "0.8rem" }}>
                    Horarios libres en este espacio:
                  </span>
                  <div className="reservar-alternativas-botones" style={{ marginTop: "0.3rem" }}>
                    {alternativas.horarios.map((alt, i) => (
                      <Boton
                        key={i}
                        variante="secundario"
                        tamaño="sm"
                        onClick={() => aplicarHorarioAlternativo(alt.horaInicio, alt.horaFin)}
                      >
                        {alt.horaInicio} a {alt.horaFin}
                      </Boton>
                    ))}
                  </div>
                </div>
              )}
 
              {alternativas.espacios.length > 0 && (
                <div style={{ marginTop: "0.5rem" }}>
                  <span className="texto-suave" style={{ fontSize: "0.8rem" }}>
                    Espacios disponibles en el mismo horario:
                  </span>
                  <div className="reservar-alternativas-botones" style={{ marginTop: "0.3rem" }}>
                    {alternativas.espacios.map((esp) => (
                      <Boton
                        key={esp.id}
                        variante="secundario"
                        tamaño="sm"
                        onClick={() => aplicarEspacioAlternativo(esp.id)}
                      >
                        {esp.nombre}
                      </Boton>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Tarjeta>
      </div>
    </div>
  );
}
 
/* ==========================================================================
   Subcomponente Interno: PasoResumen (Paso 2)
   ========================================================================== */
function PasoResumen({
  formulario,
  practicaSeleccionada,
  espacios,
  equipos,
  resultadoValidacion,
  onEditar,
  onConfirmar,
  onDescartar,
  onImprimir
}) {
  const espacioObj = espacios.find((e) => e.id === formulario.espacio);
  const { rolActual } = useApp();
  const apruebaAlCrear = rolActual === "Coordinación";

  return (
    <div className="reservar-resumen-contenedor">
      <div className="reservar-no-imprimir">
        <Alerta tipo="info" titulo="Revisa tu reserva antes de confirmar">
          Verifica que la información académica, los horarios y los equipos solicitados sean correctos. La reserva aún no ha sido guardada.
        </Alerta>
 
        {apruebaAlCrear && (
          <div style={{ marginTop: "0.75rem" }}>
            <Alerta tipo="info" titulo="Se aprueba al confirmar">
              Como Coordinación, la reserva quedará <strong>Aprobada</strong> de una vez y se avisará al técnico para el montaje.
            </Alerta>
          </div>
        )}
        {!apruebaAlCrear && resultadoValidacion.requiereRevision && (
          <div style={{ marginTop: "0.75rem" }}>
            <Alerta tipo="aviso" titulo="Requiere visto bueno técnico">
              La reserva quedará en estado <strong>Pendiente</strong> hasta la revisión y validación del personal técnico del laboratorio.
            </Alerta>
          </div>
        )}
        {resultadoValidacion.faltantesEquipos?.length > 0 && (
          <div style={{ marginTop: "0.75rem" }}>
            <Alerta tipo="aviso" titulo="Validación de equipos">
              {MENSAJE_FALTANTES_DOCENTE}
            </Alerta>
          </div>
        )}
      </div>
 
      <div className="reservar-resumen-grid">
        {/* Tarjeta: Quién reserva */}
        <Tarjeta
          titulo="Quién reserva"
          accion={
            <Boton variante="fantasma" tamaño="sm" icono={Edit3} onClick={onEditar}>
              Editar
            </Boton>
          }
        >
          <div className="reservar-datos-lista">
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Docente:</span>
              <span className="reservar-dato-valor">{formulario.docente}</span>
            </div>
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Correo:</span>
              <span className="reservar-dato-valor">{formulario.correo}</span>
            </div>
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">A nombre de:</span>
              <span className="reservar-dato-valor">{formulario.aNombreDe || "—"}</span>
            </div>
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Afiliación:</span>
              <span className="reservar-dato-valor">{formulario.afiliacion}</span>
            </div>
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Programa:</span>
              <span className="reservar-dato-valor">
                {formulario.programa}
                {formulario.semestre ? ` (Semestre ${formulario.semestre})` : ""}
              </span>
            </div>
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Tipo de sesión:</span>
              <span className="reservar-dato-valor" style={{ textTransform: "capitalize" }}>
                {describirRecurrencia(formulario, resultadoValidacion.fechas)}
              </span>
            </div>
            {formulario.tipo === "semestre" && (
              <div className="reservar-dato-fila">
                <span className="reservar-dato-label">Fechas:</span>
                <span className="reservar-dato-valor">{resultadoValidacion.fechas.join(", ")}</span>
              </div>
            )}
          </div>
        </Tarjeta>
 
        {/* Tarjeta: Práctica, espacio y horario */}
        <Tarjeta
          titulo="Práctica y Espacio"
          accion={
            <Boton variante="fantasma" tamaño="sm" icono={Edit3} onClick={onEditar}>
              Editar
            </Boton>
          }
        >
          <div className="reservar-datos-lista">
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Práctica:</span>
              <span className="reservar-dato-valor">
                {practicaSeleccionada?.nombre || formulario.practicaId}
              </span>
            </div>
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Espacio:</span>
              <span className="reservar-dato-valor">
                {textoEspacios(formulario.espacio, formulario.espaciosUnidos, espacios)}
              </span>
            </div>
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Fecha inicial:</span>
              <span className="reservar-dato-valor">{formulario.fecha}</span>
            </div>
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Horario:</span>
              <span className="reservar-dato-valor">
                {formulario.horaInicio} a {formulario.horaFin}
              </span>
            </div>
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Montaje técnico:</span>
              <span className="reservar-dato-valor">
                {resultadoValidacion.inicioMontaje} a {formulario.horaInicio} (
                {resultadoValidacion.montajeMin} min)
              </span>
            </div>
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Asistentes:</span>
              <span className="reservar-dato-valor">
                {formulario.estudiantes} estudiantes · {textoEstaciones(formulario)}
              </span>
            </div>
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Apoyo técnico:</span>
              <span className="reservar-dato-valor">{formulario.apoyoTecnico || "No especificado"}</span>
            </div>
            {formulario.duracionMinPersonalizada && (
              <div className="reservar-dato-fila">
                <span className="reservar-dato-label">Duración ajustada:</span>
                <span className="reservar-dato-valor">
                  {formulario.duracionMinPersonalizada} min (ref. {practicaSeleccionada?.duracionMin || 330} min)
                </span>
              </div>
            )}
            {resultadoValidacion.excedeMaximo && (
              <div className="reservar-dato-fila reservar-fila-exceso">
                <span className="reservar-dato-label">Excede el cupo estándar de la práctica:</span>
                <span className="reservar-dato-valor">
                  {formulario.estudiantes} de {practicaSeleccionada?.maxEstudiantes ?? "—"} — {formulario.justificacionExceso}
                </span>
              </div>
            )}
          </div>
        </Tarjeta>
 
        {/* Tarjeta: Equipos solicitados */}
        <Tarjeta
          titulo="Equipos e Instrumental"
          accion={
            <Boton variante="fantasma" tamaño="sm" icono={Edit3} onClick={onEditar}>
              Editar
            </Boton>
          }
        >
          <div className="reservar-datos-lista">
            {resultadoValidacion.equipos.map((eq) => (
              <div key={eq.id} className="reservar-dato-fila">
                <div>
                  <span className="reservar-dato-label">{eq.nombre}</span>
                  {eq.numeroInventario && (
                    <span className="reservar-equipo-serial" style={{ display: "block" }}>
                      Placa: {eq.numeroInventario}
                    </span>
                  )}
                  {eq.necesarias !== undefined && !eq.adicional && <IndicadorUnidades eq={eq} />}
                  {eq.adicional && (
                    <span className="reservar-equipo-motivo" style={{ display: "block" }}>
                      Motivo: {formulario.equiposAdicionales.find((a) => a.id === eq.id)?.motivo}
                    </span>
                  )}
                </div>
                <div>
                  {eq.adicional ? (
                    <EtiquetaEstado estado="pendiente" textoPersonalizado="Por revisar" />
                  ) : (
                    <EtiquetaEstado estado={eq.estado} />
                  )}
                </div>
              </div>
            ))}
          </div>
 
          {practicaSeleccionada?.recursos?.length > 0 && (
            <div style={{ marginTop: "1rem", paddingTop: "0.75rem", borderTop: "1px dashed var(--borde)" }}>
              <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--color-primario)", display: "block", marginBottom: "0.5rem" }}>
                Dotación estandarizada calculada ({formulario.estudiantes} estudiantes):
              </span>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.4rem", fontSize: "0.8rem" }}>
                {calcularRecursos(practicaSeleccionada, formulario.estudiantes).map((rec, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", background: "var(--fondo-suave)", padding: "0.3rem 0.5rem", borderRadius: "var(--radio-sm)" }}>
                    <span>{rec.nombre}</span>
                    {/* Misma regla que la validación: dotación estándar, sin multiplicar por estaciones */}
                    <strong style={{ color: "var(--color-primario)" }}>
                      {unidadesNecesarias(practicaSeleccionada, formulario.estudiantes, { tipo: rec.tipo })}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Tarjeta>
 
        {/* Tarjeta: Requerimientos especiales y Observaciones */}
        <Tarjeta
          titulo="Requerimientos de Simulación y Observaciones"
          accion={
            <Boton variante="fantasma" tamaño="sm" icono={Edit3} onClick={onEditar}>
              Editar
            </Boton>
          }
        >
          <div className="reservar-datos-lista">
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Pacientes simulados:</span>
              <span className="reservar-dato-valor">
                {formulario.pacientesSimulados
                  ? `Sí (${formulario.cantidadPacientes} paciente${formulario.cantidadPacientes > 1 ? "s" : ""})`
                  : "No solicitados"}
              </span>
            </div>
            {formulario.pacientesSimulados && formulario.guionCaso && (
              <div className="reservar-dato-fila" style={{ flexDirection: "column", alignItems: "flex-start", gap: "0.25rem" }}>
                <span className="reservar-dato-label">Guión del caso clínico:</span>
                <p className="reservar-dato-valor" style={{ margin: 0, whiteSpace: "pre-wrap", background: "var(--fondo-suave)", padding: "0.5rem", borderRadius: "var(--radio-sm)", width: "100%" }}>
                  {formulario.guionCaso}
                </p>
              </div>
            )}
            {formulario.especSimuladores && (
              <div className="reservar-dato-fila" style={{ flexDirection: "column", alignItems: "flex-start", gap: "0.25rem" }}>
                <span className="reservar-dato-label">Especificaciones de simuladores:</span>
                <p className="reservar-dato-valor" style={{ margin: 0, whiteSpace: "pre-wrap", background: "var(--fondo-suave)", padding: "0.5rem", borderRadius: "var(--radio-sm)", width: "100%" }}>
                  {formulario.especSimuladores}
                </p>
              </div>
            )}
            <div className="reservar-dato-fila">
              <span className="reservar-dato-label">Observaciones generales:</span>
              <span className="reservar-dato-valor">
                {formulario.observaciones || "Sin observaciones adicionales"}
              </span>
            </div>
          </div>
        </Tarjeta>
      </div>
 
      {/* Acciones del Paso Resumen */}
      <div className="reservar-resumen-acciones reservar-no-imprimir">
        <Boton variante="peligro" tamaño="md" icono={Trash2} onClick={onDescartar}>
          Descartar
        </Boton>
        <Boton variante="secundario" tamaño="md" icono={ArrowLeft} onClick={onEditar}>
          Volver y editar
        </Boton>
        <Boton variante="secundario" tamaño="md" icono={Printer} onClick={onImprimir}>
          Descargar resumen en PDF
        </Boton>
        <Boton variante="primario" tamaño="lg" icono={Check} onClick={onConfirmar}>
          Confirmar reserva
        </Boton>
      </div>
    </div>
  );
}
 
/* ==========================================================================
   Subcomponente Interno: PasoExito (Paso 3)
   ========================================================================== */
function PasoExito({
  reserva,
  fueEdicion = false,
  practicas,
  espacios,
  equipos,
  onHacerOtra,
  onReutilizar,
  onImprimir,
  onIrCalendario
}) {
  const practicaObj = buscarPractica(practicas, reserva.practica);
  const idsEquipos = useMemo(() => {
    return [
      ...(practicaObj?.equipos || []),
      ...(reserva.equiposAdicionales?.map((e) => e.id) || [])
    ];
  }, [practicaObj, reserva]);
 
  return (
    <div className="reservar-exito-contenedor">
      <Tarjeta className="reservar-tarjeta-exito" destacada>
        <div className="reservar-exito-icono">
          <CheckCircle2 size={44} />
        </div>
        <h3 className="reservar-exito-titulo">
          {fueEdicion ? "Reserva actualizada" : "¡Solicitud Registrada con Éxito!"}
        </h3>
        <p className="reservar-exito-folio">
          Identificador de la reserva: <strong>#{reserva.id}</strong> •{" "}
          <EtiquetaEstado estado={reserva.estado || "pendiente"} />
        </p>

        {fueEdicion && reserva.estado === "pendiente" && (
          <div style={{ width: "100%", textAlign: "left" }}>
            <Alerta tipo="aviso" titulo="Nueva aprobación requerida">
              Los cambios requieren nueva aprobación.
            </Alerta>
          </div>
        )}

        {reserva.excedeMaximo && reserva.estado !== "confirmada" && (
          <div style={{ width: "100%", textAlign: "left" }}>
            <Alerta tipo="aviso" titulo="Aprobación especial">
              Tu solicitud requiere aprobación especial del técnico.
            </Alerta>
          </div>
        )}

        {reserva.faltantesEquipos?.length > 0 && (
          <div style={{ width: "100%", textAlign: "left" }}>
            <Alerta tipo="aviso" titulo="Validación de equipos">
              {MENSAJE_FALTANTES_DOCENTE}
            </Alerta>
          </div>
        )}

 
        {/* Resumen del turno */}
        <div className="reservar-exito-resumen-mini">
          <div>
            <strong>Práctica:</strong> {practicaObj?.nombre || reserva.practica}
          </div>
          <div>
            <strong>Espacio:</strong>{" "}
            {textoEspacios(reserva.espacio, reserva.espaciosUnidos, espacios)}
          </div>
          <div>
            <strong>Fecha y horario:</strong> {reserva.fecha} ({reserva.horaInicio} - {reserva.horaFin})
          </div>
          <div>
            <strong>Docente:</strong> {reserva.docente}
          </div>
          <div>
            <strong>Registrada por:</strong> {reserva.creadaPor} • {formatoFechaHora(reserva.fechaSolicitud)}
          </div>
          {reserva.pacientesSimulados && (
            <div>
              <strong>Pacientes simulados:</strong> {reserva.cantidadPacientes} paciente{reserva.cantidadPacientes > 1 ? "s" : ""}
            </div>
          )}
          {reserva.especSimuladores && (
            <div>
              <strong>Especificaciones de simuladores:</strong> {reserva.especSimuladores}
            </div>
          )}
          {reserva.excedeMaximo && (
            <div>
              <strong>Excede el cupo estándar de la práctica:</strong> {reserva.estudiantes} de {practicaObj?.maxEstudiantes ?? "—"} — {reserva.justificacionExceso}
            </div>
          )}
        </div>
 
        {/* Equipos reservados */}
        <div style={{ width: "100%", textAlign: "left" }}>
          <h5 style={{ margin: "0 0 0.5rem 0", fontSize: "0.9rem", color: "var(--texto)" }}>
            Equipos bloqueados para este turno:
          </h5>
          <div className="reservar-lista-equipos">
            {idsEquipos.map((eqId) => {
              const eq = equipos.find((e) => e.id === eqId);
              if (!eq) return null;
              return (
                <div key={eqId} className="reservar-equipo-item">
                  <div className="reservar-equipo-info">
                    <span className="reservar-equipo-nombre">{eq.nombre}</span>
                    {eq.numeroInventario && <span className="reservar-equipo-serial">Placa: {eq.numeroInventario}</span>}
                  </div>
                  <EtiquetaEstado estado="reservado" />
                </div>
              );
            })}
          </div>
        </div>
 
        {/* Alerta de confirmación de asistencia simulada */}
        <div style={{ width: "100%", textAlign: "left" }}>
          <Alerta tipo="info" titulo="Recordatorio institucional">
            {mensajeConfirmacionAsistencia(reserva, practicas)}
          </Alerta>
        </div>
 
        {/* Botones de acción */}
        <div className="reservar-exito-acciones reservar-no-imprimir">
          <Boton variante="primario" onClick={onIrCalendario}>
            Ver en el calendario
          </Boton>
          <Boton variante="secundario" onClick={onHacerOtra}>
            Hacer otra reserva
          </Boton>
          <Boton variante="secundario" icono={Copy} onClick={onReutilizar}>
            Reutilizar para otra fecha
          </Boton>
          <Boton variante="secundario" icono={Printer} onClick={onImprimir}>
            Descargar comprobante en PDF
          </Boton>
        </div>
      </Tarjeta>
    </div>
  );
}
 
/* ==========================================================================
   Subcomponente Interno: MisReservas
   ========================================================================== */
function MisReservas({
  reservas,
  practicas,
  espacios,
  rolActual,
  resaltada,
  onEditar,
  onReutilizar,
  onSolicitarCancelar
}) {
  const hoy = hoyISO();

  const { usuarioActual } = useApp();
 
  const columnas = [
    {
      header: "Fecha",
      render: (r) => (
        <div>
          <span style={{ fontWeight: 600 }}>{r.fecha}</span>
          {r.tipo === "semestre" && (
            <div>
              <span className="reservar-badge-semestre">
                Recurrente{r.fechasSemestre?.length > 1 ? ` · ${r.fechasSemestre.length} sesiones` : ""}
              </span>
            </div>
          )}
        </div>
      )
    },
    {
      header: "Horario",
      render: (r) => `${r.horaInicio} - ${r.horaFin}`
    },
    {
      header: "Práctica",
      render: (r) => buscarPractica(practicas, r.practica)?.nombre ?? r.practica
    },
    {
      header: "Espacio",
      render: (r) => textoEspacios(r.espacio, r.espaciosUnidos, espacios)
    },
    {
      header: "Registro",
      render: (r) => (
        <div className="reservar-registro">
          <span>Solicitada {formatoFechaHora(r.fechaSolicitud)}</span>
          <span className="texto-suave">por {r.creadaPor || r.docente}</span>
          {r.fechaAprobacion && (
            <span className="reservar-registro-aprobada">Aprobada {formatoFechaHora(r.fechaAprobacion)}</span>
          )}
        </div>
      )
    },
    {
      header: "Estado",
      render: (r) => {
        let etiqueta = <EtiquetaEstado estado={r.estado} />;
        if (r.estado === "hecho" || r.estado === "hecha") {
          etiqueta = <EtiquetaEstado estado="hecho" textoPersonalizado="Hecho" />;
        } else if (r.estado === "usada") {
          etiqueta = <EtiquetaEstado estado="confirmada" textoPersonalizado="Usada" />;
        } else if (r.estado === "rechazada") {
          etiqueta = <EtiquetaEstado estado="cancelada" textoPersonalizado="Rechazada" />;
        } else if (r.estado === "no_asistio") {
          etiqueta = <EtiquetaEstado estado="cancelada" textoPersonalizado="No asistió" />;
        }
        const obsLab = observacionParaDocente(r);
        if (!obsLab.indicaciones && obsLab.equipos.length === 0) return etiqueta;
        return (
          <div className="reservar-estado-con-observacion">
            {etiqueta}
            <span className="reservar-observacion-tecnico">
              <strong>Observación del laboratorio:</strong>
              {obsLab.equipos.length > 0 && (
                <>
                  <br />
                  Equipos con disponibilidad limitada: {obsLab.equipos.join(", ")}.
                </>
              )}
              {obsLab.indicaciones && (
                <>
                  <br />
                  Indicaciones: {obsLab.indicaciones}
                </>
              )}
            </span>
          </div>
        );
      }
    },
    {
      header: "Acciones",
      align: "center",
      render: (r) => {
        const esActiva = r.estado === "pendiente" || r.estado === "confirmada";
        const esFutura = r.fecha >= hoy;

        const puedeModificar = esActiva && esFutura;
 
        return (
          <div className="reservar-tabla-acciones">
            {puedeModificar && (<>
            <Boton
              variante="secundario"
              tamaño="sm"
              icono={Edit3}
              onClick={() => onEditar(r)}
              title="Editar esta reserva"
            >
              Editar
            </Boton>
            <Boton
              variante="peligro"
              tamaño="sm"
              icono={Trash2}
              onClick={() => onSolicitarCancelar(r)}
              title="Cancelar reserva"
            >
              Cancelar
            </Boton>
            </>)}
            <Boton
              variante="fantasma"
              tamaño="sm"
              icono={Copy}
              onClick={() => onReutilizar(r)}
              title="Crear una reserva nueva con estos mismos datos"
            >
              Reutilizar
            </Boton>
          </div>
        );
      }
    }
  ];
 
  return (
    <div className="reservar-mis-reservas-seccion">
      <div className="reservar-banner-usuario">
        <div>
          <span>Viendo reservas de: </span>
          <span className="reservar-usuario-tag">
            {rolActual === "Docente"
              ? usuarioActual?.nombre
              : `Todas las reservas (${rolActual})`}
          </span>
        </div>
        <span className="texto-suave" style={{ fontSize: "0.82rem" }}>
          Solo es posible editar o cancelar reservas en estado pendiente o confirmada con fecha futura.
        </span>
      </div>
 
      <Tarjeta padding="ninguno">
        <Tabla
          columnas={columnas}
          datos={reservas}
          claseFila={(r) => (r.id === resaltada ? "tabla-fila-resaltada" : "")}
          mensajeVacio="No tienes reservas registradas en este momento."
        />
      </Tarjeta>
    </div>
  );
}
 
/* ==========================================================================
   Subcomponente Interno: DocumentoImprimible
   Plantilla formal UdeA para impresión y PDF nativo (@media print)
   ========================================================================== */
function DocumentoImprimible({
  formulario,
  esConfirmada,
  folioId,
  practicas,
  espacios,
  equipos,
  resultadoValidacion
}) {
  const practicaObj = buscarPractica(practicas, formulario.practica || formulario.practicaId);
  const espacioObj = espacios.find((e) => e.id === formulario.espacio);
  const listaEquipos = resultadoValidacion.equipos || [];
 
  return (
    <div className="reservar-imprimible">
      {/* Cabecera del Documento */}
      <div className="reservar-print-cabecera">
        <div>
          <h2 className="reservar-print-logo-texto">UNIVERSIDAD DE ANTIOQUIA</h2>
          <p className="reservar-print-sublogo">
            Facultad de Medicina • Laboratorio de Simulación Médica
          </p>
          <span style={{ fontSize: "0.85rem", fontWeight: "bold" }}>
            COMPROBANTE OFICIAL DE RESERVA DE ESPACIOS Y EQUIPOS
          </span>
        </div>
        <div className="reservar-print-folio-box">
          <div className="reservar-print-folio-titulo">Folio de Control</div>
          <div className="reservar-print-folio-numero">#{folioId}</div>
          <div style={{ fontSize: "0.75rem", color: "var(--texto-suave)" }}>
            Expedición: {hoyISO()}
          </div>
        </div>
      </div>
 
      {/* Sección 1: Datos del Solicitante */}
      <div className="reservar-print-seccion">
        <div className="reservar-print-seccion-titulo">1. Información del Solicitante</div>
        <div className="reservar-print-grid-2">
          <div>
            <strong>Docente Responsable:</strong> {formulario.docente}
          </div>
          <div>
            <strong>Correo Institucional:</strong> {formulario.correo || "—"}
          </div>
          <div>
            <strong>A Nombre De:</strong> {formulario.aNombreDe || formulario.docente}
          </div>
          <div>
            <strong>Afiliación:</strong> {formulario.afiliacion || "Facultad de Medicina"}
          </div>
          <div>
            <strong>Programa Académico:</strong> {formulario.programa}
            {formulario.semestre ? ` (Semestre ${formulario.semestre})` : ""}
          </div>
          <div>
            <strong>Tipo de Reserva:</strong>{" "}
            {describirRecurrencia(formulario, formulario.fechasSemestre || resultadoValidacion.fechas)}
          </div>
        </div>
      </div>
 
      {/* Sección 2: Práctica y Espacio */}
      <div className="reservar-print-seccion">
        <div className="reservar-print-seccion-titulo">2. Práctica, Espacio y Horario</div>
        <div className="reservar-print-grid-2">
          <div>
            <strong>Práctica:</strong> {practicaObj?.nombre || formulario.practicaId}
          </div>
          <div>
            <strong>Espacio Físico:</strong>{" "}
            {textoEspacios(formulario.espacio, formulario.espaciosUnidos, espacios)}
          </div>
          <div>
            <strong>Fecha de la Sesión:</strong> {formulario.fecha}
          </div>
          <div>
            <strong>Horario Programado:</strong> {formulario.horaInicio} - {formulario.horaFin}
          </div>
          <div>
            <strong>Tiempo Técnico de Montaje:</strong> {resultadoValidacion.montajeMin} min (Desde las {resultadoValidacion.inicioMontaje})
          </div>
          <div>
            <strong>Capacidad / Asistentes:</strong> {formulario.estudiantes} estudiantes · {textoEstaciones(formulario)}
          </div>
          <div>
            <strong>Apoyo Técnico Requerido:</strong> {formulario.apoyoTecnico || "No especificado"}
          </div>
        </div>
      </div>
 
      {/* Sección 3: Equipos e Instrumental */}
      <div className="reservar-print-seccion">
        <div className="reservar-print-seccion-titulo">3. Equipos e Instrumental Asignados</div>
        <table className="reservar-print-tabla">
          <thead>
            <tr>
              <th>Equipo / Simulador</th>
              <th>Nº Inventario / Placa</th>
              <th>Tipo</th>
              <th>Estado Asignado</th>
            </tr>
          </thead>
          <tbody>
            {listaEquipos.map((eq) => (
              <tr key={eq.id}>
                <td>{eq.nombre}</td>
                <td style={{ fontFamily: "monospace" }}>{eq.numeroInventario || "—"}</td>
                <td>{eq.adicional ? "Adicional solicitado" : "Base de práctica"}</td>
                <td>{esConfirmada ? "Reservado" : eq.adicional ? "Por revisar" : eq.estado}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
 
      {/* Sección 4: Requerimientos Especiales de Simulación y Observaciones */}
      <div className="reservar-print-seccion">
        <div className="reservar-print-seccion-titulo">4. Requerimientos Especiales de Simulación y Observaciones</div>
        <div className="reservar-print-grid-2">
          <div>
            <strong>Pacientes Simulados:</strong>{" "}
            {formulario.pacientesSimulados
              ? `Sí (${formulario.cantidadPacientes} paciente${formulario.cantidadPacientes > 1 ? "s" : ""})`
              : "No solicitados"}
          </div>
          {formulario.duracionMinPersonalizada && (
            <div>
              <strong>Duración Personalizada:</strong> {formulario.duracionMinPersonalizada} min
            </div>
          )}
          {resultadoValidacion.excedeMaximo && (
            <div>
              <strong>Excede el cupo estándar de la práctica:</strong> {formulario.estudiantes} de {practicaObj?.maxEstudiantes ?? "—"} — {formulario.justificacionExceso}
            </div>
          )}
        </div>
        {formulario.pacientesSimulados && formulario.guionCaso && (
          <div style={{ marginTop: "0.5rem", fontSize: "0.85rem" }}>
            <strong>Guión / Caso Clínico:</strong>
            <p style={{ margin: "0.25rem 0", whiteSpace: "pre-wrap" }}>{formulario.guionCaso}</p>
          </div>
        )}
        {formulario.especSimuladores && (
          <div style={{ marginTop: "0.5rem", fontSize: "0.85rem" }}>
            <strong>Especificaciones de Simuladores:</strong>
            <p style={{ margin: "0.25rem 0", whiteSpace: "pre-wrap" }}>{formulario.especSimuladores}</p>
          </div>
        )}
        {formulario.observaciones && (
          <div style={{ marginTop: "0.5rem", fontSize: "0.85rem" }}>
            <strong>Observaciones Generales:</strong>
            <p style={{ margin: "0.25rem 0", whiteSpace: "pre-wrap" }}>{formulario.observaciones}</p>
          </div>
        )}
      </div>

      {/* Sección 5: Firmas de Conformidad */}
      <div className="reservar-print-firmas">
        <div className="reservar-print-firma-linea">
          <strong>Firma del Docente Solicitante</strong>
          <br />
          C.C. / T.P.
        </div>
        <div className="reservar-print-firma-linea">
          <strong>Visto Bueno Técnico de Simulación</strong>
          <br />
          Laboratorio de Simulación Médica UdeA
        </div>
      </div>
    </div>
  );
}
function IndicadorUnidades({ eq }) {
  const clase = eq.suficiente ? "ok" : "falta";
  return (
    <span className={`reservar-unidades ${clase}`}>
      Necesitas {eq.necesarias} · {eq.libres} libre{eq.libres === 1 ? "" : "s"} de {eq.totales}
    </span>
  );
}
 
 