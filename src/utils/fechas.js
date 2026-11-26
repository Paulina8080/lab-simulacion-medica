const dos = (n) => String(n).padStart(2, "0");

// Fecha y hora local en formato YYYY-MM-DDTHH:mm:ss
export function ahoraISO(d = new Date()) {
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
}

export function desplazarDias(fechaISO, dias, hora = "09:00") {
  const d = new Date(`${fechaISO.slice(0, 10)}T00:00:00`);
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${hora}`;
}

export function formatoFechaHora(valor, conHora = true) {
  if (!valor) return "—";
  const [fecha, hora] = valor.split("T");
  const [a, m, d] = fecha.split("-").map(Number);
  const texto = new Date(a, m - 1, d).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
  if (!conHora || !hora) return texto;
  const [h, min] = hora.split(":").map(Number);
  const sufijo = h >= 12 ? "p. m." : "a. m.";
  return `${texto}, ${((h + 11) % 12) + 1}:${dos(min)} ${sufijo}`;
}
