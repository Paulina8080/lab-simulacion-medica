import jsPDF from "jspdf";
import { AlertCircle, Clock, CheckCircle2, Layers } from "lucide-react";

/**
 * Configuración de estados de montaje (Semáforo Ítem 5 - B.1)
 */
export const ESTADOS_MONTAJE = {
  pendiente_montaje: {
    id: "pendiente_montaje",
    texto: "Pendiente montaje",
    color: "#ef434d",
    bg: "rgba(239, 67, 77, 0.12)",
    borde: "#ef434d",
    orden: 0
  },
  en_montaje: {
    id: "en_montaje",
    texto: "En montaje",
    color: "#f9a12c",
    bg: "rgba(249, 161, 44, 0.15)",
    borde: "#f9a12c",
    orden: 1
  },
  montaje_terminado: {
    id: "montaje_terminado",
    texto: "Montaje terminado",
    color: "#43b649",
    bg: "rgba(67, 182, 73, 0.15)",
    borde: "#43b649",
    orden: 2
  },
  desmontado: {
    id: "desmontado",
    texto: "Desmontado",
    color: "#5b6b62",
    bg: "#eef2ef",
    borde: "#c3d1c8",
    orden: 3
  }
};

export const ORDEN_MONTAJE = ["pendiente_montaje", "en_montaje", "montaje_terminado", "desmontado"];

/**
 * Retorna el siguiente o anterior estado de montaje
 */
export function siguienteEstadoMontaje(actual) {
  const idx = ORDEN_MONTAJE.indexOf(actual || "pendiente_montaje");
  if (idx < ORDEN_MONTAJE.length - 1) {
    return ORDEN_MONTAJE[idx + 1];
  }
  return actual;
}

export function anteriorEstadoMontaje(actual) {
  const idx = ORDEN_MONTAJE.indexOf(actual || "pendiente_montaje");
  if (idx > 0) {
    return ORDEN_MONTAJE[idx - 1];
  }
  return actual;
}

/**
 * Calcula las horas de uso de un equipo a partir de las reservas confirmadas/usadas.
 */
export function calcularHorasUsoEquipo(equipoId, reservas = []) {
  let minutos = 0;
  reservas.forEach((r) => {
    // Si la reserva fue cancelada o el docente no asistió, no suma a horas efectivas
    if (r.estado === "cancelada" || r.estado === "rechazada" || r.asistencia === "no_asistio") {
      return;
    }

    const usaEquipo =
      r.equipos?.some((eq) => (typeof eq === "string" ? eq === equipoId : eq.equipoId === equipoId)) ||
      r.practicaEquipos?.includes(equipoId);

    if (usaEquipo && r.horaInicio && r.horaFin) {
      const [hIni, mIni] = r.horaInicio.split(":").map(Number);
      const [hFin, mFin] = r.horaFin.split(":").map(Number);
      const diff = hFin * 60 + mFin - (hIni * 60 + mIni);
      if (diff > 0) minutos += diff;
    }
  });

  return Math.round(minutos / 60);
}

/**
 * Calcula la disponibilidad de un equipo en una franja horaria dada.
 */
export function calcularDisponibilidadEquipo({
  equipo,
  fecha,
  horaInicio,
  horaFin,
  reservas = [],
  reservaIdActual = null
}) {
  const total = equipo.cantidadTotal || 1;
  const fuera = equipo.cantidadFueraDeServicio || (equipo.estado === "fuera_de_servicio" ? total : 0);

  if (!fecha || !horaInicio || !horaFin) {
    return {
      total,
      fuera,
      reservados: 0,
      disponibles: Math.max(0, total - fuera)
    };
  }

  const [hIni1, mIni1] = horaInicio.split(":").map(Number);
  const [hFin1, mFin1] = horaFin.split(":").map(Number);
  const minIni1 = hIni1 * 60 + mIni1;
  const minFin1 = hFin1 * 60 + mFin1;

  let reservados = 0;

  reservas.forEach((r) => {
    if (r.id === reservaIdActual) return;
    if (r.fecha !== fecha) return;
    if (r.estado === "cancelada" || r.estado === "rechazada" || r.asistencia === "no_asistio") return;
    if (!r.horaInicio || !r.horaFin) return;

    const [hIni2, mIni2] = r.horaInicio.split(":").map(Number);
    const [hFin2, mFin2] = r.horaFin.split(":").map(Number);
    const minIni2 = hIni2 * 60 + mIni2;
    const minFin2 = hFin2 * 60 + mFin2;

    const seCruzan = Math.max(minIni1, minIni2) < Math.min(minFin1, minFin2);

    if (seCruzan && r.equipos) {
      r.equipos.forEach((eq) => {
        const id = typeof eq === "string" ? eq : eq.equipoId;
        const cant = typeof eq === "string" ? 1 : Number(eq.cantidad) || 1;
        if (id === equipo.id) {
          reservados += cant;
        }
      });
    }
  });

  const disponibles = Math.max(0, total - fuera - reservados);

  return {
    total,
    fuera,
    reservados,
    disponibles
  };
}

/**
 * Genera el documento PDF oficial de Salida de Bienes (código VA-SL-FO-010, Versión: 01)
 * correspondiente al formato de la División de Servicios Logísticos de la Universidad de Antioquia.
 */
export function generarPDFSalidaBienes(param1, param2, param3) {
  let salida, reserva, equipos, usuarioAutoriza, usuarioAutorizado;
  if (param1 && (param1.salida || param1.reserva || param1.usuarioAutoriza || (param1.equipos && !param1.id))) {
    ({ salida, reserva, equipos = [], usuarioAutoriza, usuarioAutorizado } = param1);
  } else {
    if (param1?.salidaBienes || param1?.salidaDeBienes || param1?.docente) {
      reserva = param1;
      salida = param1.salidaBienes || param1.salidaDeBienes || param1;
    } else {
      salida = param1;
    }
    equipos = param2 || [];
  }
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  const azulUdeA = [2, 105, 55]; // Verde institucional UdeA
  const grisBorde = [200, 210, 205];
  const grisTexto = [80, 90, 85];
  const negro = [30, 40, 35];

  // Encabezado institucional
  doc.setDrawColor(...grisBorde);
  doc.setLineWidth(0.3);

  // Marco exterior
  doc.rect(14, 12, 182, 270);

  // Cuadro de encabezado
  doc.rect(14, 12, 182, 24);
  doc.line(55, 12, 55, 36);
  doc.line(145, 12, 145, 36);

  // Logo / Escudo texto
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...azulUdeA);
  doc.text("UNIVERSIDAD", 34, 20, { align: "center" });
  doc.text("DE ANTIOQUIA", 34, 25, { align: "center" });
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...grisTexto);
  doc.text("1803 • Medellín", 34, 30, { align: "center" });

  // Título central
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...negro);
  doc.text("AUTORIZACIÓN SALIDA DE BIENES", 100, 21, { align: "center" });
  doc.text("PROPIEDAD DE LA UNIVERSIDAD", 100, 26, { align: "center" });
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("División de Servicios Logísticos", 100, 31, { align: "center" });

  // Código y versión
  doc.setFontSize(7.5);
  doc.text("Código: VA-SL-FO-010", 148, 20);
  doc.text("Versión: 01", 148, 25);
  doc.text(`Solicitud: #${salida?.id || "N/A"}`, 148, 30);

  let y = 42;

  // Bloque 1: Dependencia Autorizada y Fecha
  doc.setFillColor(245, 248, 246);
  doc.rect(14, y, 182, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...azulUdeA);
  doc.text("1. INFORMACIÓN DE LA DEPENDENCIA AUTORIZADA", 18, y + 5);

  y += 7;
  doc.rect(14, y, 182, 12);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...grisTexto);
  doc.text("Dependencia responsable:", 18, y + 5);
  doc.text("Fecha de autorización (D/M/A):", 120, y + 5);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(...negro);
  doc.text("Facultad de Medicina — Laboratorio de Simulación Médica", 18, y + 9);
  const fechaHoy = salida?.fechaSalida || new Date().toISOString().slice(0, 10);
  doc.text(fechaHoy, 120, y + 9);

  y += 16;

  // Bloque 2: Persona que Autoriza
  doc.setFillColor(245, 248, 246);
  doc.rect(14, y, 182, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...azulUdeA);
  doc.text("2. PERSONA QUE AUTORIZA EN LA DEPENDENCIA", 18, y + 5);

  y += 7;
  doc.rect(14, y, 182, 16);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...grisTexto);
  doc.text("Nombre y apellidos:", 18, y + 5);
  doc.text("Cargo:", 110, y + 5);
  doc.text("Teléfono:", 18, y + 12);
  doc.text("Correo institucional:", 110, y + 12);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(...negro);
  const autorizaNombre = usuarioAutoriza?.nombre || "Tec. Santiago Ruiz";
  const autorizaCargo = usuarioAutoriza?.cargo || "Técnico de Laboratorio de Simulación";
  const autorizaTel = usuarioAutoriza?.telefono || "(604) 219 6000 ext. 1215";
  const autorizaCorreo = usuarioAutoriza?.correo || "santiago.ruiz@udea.edu.co";

  doc.text(autorizaNombre, 48, y + 5);
  doc.text(autorizaCargo, 122, y + 5);
  doc.text(autorizaTel, 34, y + 12);
  doc.text(autorizaCorreo, 138, y + 12);

  y += 20;

  // Bloque 3: Persona Autorizada a Sacar el Bien
  doc.setFillColor(245, 248, 246);
  doc.rect(14, y, 182, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...azulUdeA);
  doc.text("3. PERSONA AUTORIZADA A SACAR EL BIEN (RESPONSABLE DEL TRASLADO)", 18, y + 5);

  y += 7;
  doc.rect(14, y, 182, 16);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...grisTexto);
  doc.text("Nombre completo:", 18, y + 5);
  doc.text("Cargo / Rol:", 110, y + 5);
  doc.text("Teléfono celular:", 18, y + 12);
  doc.text("Correo institucional:", 110, y + 12);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(...negro);
  const autNombre = salida?.solicitante || usuarioAutorizado?.nombre || reserva?.docente || "Docente Solicitante";
  const autCargo = usuarioAutorizado?.rol || "Docente de Cátedra / Investigador";
  const autTel = usuarioAutorizado?.telefono || "300 456 7812";
  const autCorreo = usuarioAutorizado?.correo || "docente.solicitante@udea.edu.co";

  doc.text(autNombre, 45, y + 5);
  doc.text(autCargo, 128, y + 5);
  doc.text(autTel, 42, y + 12);
  doc.text(autCorreo, 138, y + 12);

  y += 20;

  // Bloque 4: Relación de Elementos
  doc.setFillColor(245, 248, 246);
  doc.rect(14, y, 182, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...azulUdeA);
  doc.text("4. RELACIÓN DE ELEMENTOS (BIENES A TRASLADAR)", 18, y + 5);

  y += 7;
  // Tabla encabezado
  doc.rect(14, y, 182, 7);
  doc.setFillColor(235, 240, 237);
  doc.rect(14, y, 182, 7, "F");
  doc.line(32, y, 32, y + 7);
  doc.line(145, y, 145, y + 7);

  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...negro);
  doc.text("Cant.", 23, y + 5, { align: "center" });
  doc.text("Descripción breve del equipo / material", 36, y + 5);
  doc.text("No. Inventario", 163, y + 5, { align: "center" });

  y += 7;

  // Extraer items de la salida
  const listaItems = [];
  if (salida?.elementos?.length) {
    salida.elementos.forEach((el) => {
      const eqObj = equipos.find((e) => e.id === el.id);
      listaItems.push({
        cantidad: el.cantidad || 1,
        descripcion: eqObj?.nombre || el.nombre || el.id,
        inventario: eqObj?.numeroInventario || eqObj?.serial || "N/A"
      });
    });
  } else if (salida?.equipo) {
    const eqObj = equipos.find((e) => e.id === salida.equipo);
    listaItems.push({
      cantidad: 1,
      descripcion: eqObj?.nombre || salida.equipo,
      inventario: eqObj?.numeroInventario || eqObj?.serial || "N/A"
    });
  } else if (reserva?.equipos?.length) {
    reserva.equipos.forEach((el) => {
      const id = typeof el === "string" ? el : el.equipoId;
      const cant = typeof el === "string" ? 1 : el.cantidad || 1;
      const eqObj = equipos.find((e) => e.id === id);
      listaItems.push({
        cantidad: cant,
        descripcion: eqObj?.nombre || id,
        inventario: eqObj?.numeroInventario || eqObj?.serial || "N/A"
      });
    });
  } else {
    listaItems.push({
      cantidad: 1,
      descripcion: "Simulador de entrenamiento médico",
      inventario: "SM"
    });
  }

  // Dibujar hasta 5 filas
  const filasMax = Math.max(4, listaItems.length);
  for (let i = 0; i < filasMax; i++) {
    const item = listaItems[i];
    doc.rect(14, y, 182, 7);
    doc.line(32, y, 32, y + 7);
    doc.line(145, y, 145, y + 7);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...negro);

    if (item) {
      doc.text(String(item.cantidad), 23, y + 5, { align: "center" });
      const descCorta = doc.splitTextToSize(item.descripcion, 108)[0];
      doc.text(descCorta, 36, y + 5);
      doc.text(item.inventario || "N/A", 163, y + 5, { align: "center" });
    }
    y += 7;
  }

  y += 4;

  // Bloque 5: Destino, Devolución y Observaciones
  doc.setFillColor(245, 248, 246);
  doc.rect(14, y, 182, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...azulUdeA);
  doc.text("5. DESTINO, FECHA DE REGRESO Y OBSERVACIONES", 18, y + 5);

  y += 7;
  doc.rect(14, y, 182, 28);
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...grisTexto);
  doc.text("Destino u objeto de la salida:", 18, y + 5);
  doc.text("Fecha tentativa de devolución:", 120, y + 5);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(...negro);
  const destino = salida?.destino || "Práctica extramural de simulación médica — Extensión universitaria";
  const fechaRegreso = salida?.fechaRegreso || "Por definir";
  doc.text(doc.splitTextToSize(destino, 95), 18, y + 9);
  doc.text(fechaRegreso, 120, y + 9);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(...grisTexto);
  doc.text("Observaciones y condiciones de custodia:", 18, y + 18);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(...negro);
  const obs = salida?.observaciones || salida?.motivo || "El responsable asume el cuidado y custodia de los bienes. Devolución en iguales condiciones.";
  doc.text(doc.splitTextToSize(obs, 170), 18, y + 23);

  y += 33;

  // Bloque 6: Firmas de Responsabilidad
  doc.setFillColor(245, 248, 246);
  doc.rect(14, y, 182, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...azulUdeA);
  doc.text("6. FIRMAS DE RESPONSABILIDAD Y AUTORIZACIÓN", 18, y + 5);

  y += 7;
  doc.rect(14, y, 182, 28);
  doc.line(105, y, 105, y + 28);

  doc.line(22, y + 18, 97, y + 18);
  doc.line(113, y + 18, 188, y + 18);

  doc.setFontSize(7.5);
  doc.setFont("helvetica", "bold");
  doc.text("FIRMA DE QUIEN AUTORIZA", 60, y + 22, { align: "center" });
  doc.text("FIRMA DE QUIEN RECIBE EL BIEN", 150, y + 22, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...grisTexto);
  doc.text("C.C. / T.P. del Técnico de Laboratorio", 60, y + 25, { align: "center" });
  doc.text("C.C. del Docente / Responsable externo", 150, y + 25, { align: "center" });

  // Pie de página oficial
  doc.setFontSize(6.5);
  doc.setTextColor(130, 140, 135);
  doc.text("Original: Vigilancia y Control • Copia 1: Inventarios • Copia 2: Dependencia Solicitante", 105, 286, { align: "center" });

  // Descarga del archivo
  const nombreArchivo = `Autorizacion_Salida_Bienes_${salida?.id || "VA-SL-FO-010"}.pdf`;
  doc.save(nombreArchivo);
  return nombreArchivo;
}
