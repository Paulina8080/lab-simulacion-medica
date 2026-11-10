import {
  Activity,
  PersonStanding,
  HeartPulse,
  Wind,
  Scissors,
  Syringe,
  Baby,
  Bandage,
  Stethoscope
} from "lucide-react";

const iconosCategoria = {
  "Monitoreo": Activity,
  "Simuladores de Alta Fidelidad": PersonStanding,
  "Reanimación": HeartPulse,
  "Soporte Respiratorio": Wind,
  "Vía Aérea": Wind,
  "Quirófano": Scissors,
  "Habilidades Clínicas": Syringe,
  "Obstetricia y Neonatos": Baby,
  "Trauma e Inmovilización": Bandage
};

export const iconoCategoria = (categoria) => iconosCategoria[categoria] || Stethoscope;

export function hoyISO() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

export const diasEntre = (desde, hasta) =>
  Math.round((Date.parse(hasta) - Date.parse(desde)) / 86400000);

export function formatoFecha(iso) {
  if (!iso) return "—";
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
}

export const puedeGestionar = (rol) => {
  const r = (rol || "").toLowerCase();
  return r.includes("coord") || r.includes("téc") || r.includes("tec") || r.includes("monit");
};
