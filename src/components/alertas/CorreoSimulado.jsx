import React, { useState } from "react";
import { Mail, Copy, Check, Printer, X, ShieldCheck, Calendar, Clock, MapPin } from "lucide-react";
import Modal from "../Modal";
import Boton from "../Boton";
import logoUdeA from "../../assets/logo-udea-medicina.png";
import { formatoFechaHora } from "../../utils/fechas";
import useIrANotificacion from "../../hooks/useIrANotificacion";
import "./CorreoSimulado.css";

export default function CorreoSimulado({ estaAbierto, onCerrar, correo, notificacion }) {
  const [copiado, setCopiado] = useState(false);
  const { rutaDe, etiquetaDe, ir } = useIrANotificacion();

  if (!estaAbierto || !correo) return null;

  const copiarContenido = () => {
    const texto = `Asunto: ${correo.asunto}\nDe: ${correo.de}\nPara: ${correo.para}\n\n${correo.cuerpo}`;
    navigator.clipboard.writeText(texto).then(() => {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    });
  };

  const imprimir = () => {
    window.print();
  };

  return (
    <Modal
      estaAbierto={estaAbierto}
      onCerrar={onCerrar}
      titulo="Vista Previa de Correo Institucional"
      ancho="amplio"
      acciones={
        <div className="correo-modal-acciones">
          {notificacion && rutaDe(notificacion) && (
            <Boton variante="secundario" tamaño="sm" onClick={() => ir(notificacion, onCerrar)}>
              {etiquetaDe(notificacion)}
            </Boton>
          )}
          <Boton
            variante="secundario"
            tamaño="sm"
            icono={copiado ? Check : Copy}
            onClick={copiarContenido}
          >
            {copiado ? "Copiado al portapapeles" : "Copiar texto"}
          </Boton>
          <Boton
            variante="primario"
            tamaño="sm"
            onClick={onCerrar}
          >
            Entendido
          </Boton>
        </div>
      }
    >
      <div className="correo-simulado-contenedor">
        {/* Banner de aviso del mockup */}
        <div className="correo-simulado-aviso">
          <Mail size={16} />
          <span>
            <strong>Simulación de Correo:</strong> Este mensaje representa el correo electrónico automático enviado a la cuenta del docente ante el cambio de estado de su solicitud.
          </span>
        </div>

        {/* Encabezado del mensaje de correo */}
        <div className="correo-cliente-cabecera">
          <div className="correo-campo">
            <span className="correo-campo-label">De:</span>
            <div className="correo-campo-valor">
              <strong>Laboratorio de Simulación Médica</strong>
              <span className="correo-email">&lt;simulacion.medicina@udea.edu.co&gt;</span>
            </div>
          </div>

          <div className="correo-campo">
            <span className="correo-campo-label">Para:</span>
            <div className="correo-campo-valor">
              <span>{correo.para}</span>
            </div>
          </div>

          <div className="correo-campo">
            <span className="correo-campo-label">Fecha:</span>
            <div className="correo-campo-valor">
              <span>{formatoFechaHora(correo.fechaEnvio || new Date().toISOString())}</span>
            </div>
          </div>

          <div className="correo-campo campo-asunto">
            <span className="correo-campo-label">Asunto:</span>
            <strong className="correo-asunto-texto">{correo.asunto}</strong>
          </div>
        </div>

        {/* Cuerpo del correo con plantilla institucional */}
        <div className="correo-papel-institucional">
          {/* Membrete UdeA */}
          <div className="correo-membrete">
            <img src={logoUdeA} alt="Universidad de Antioquia - Facultad de Medicina" className="correo-logo" />
            <div className="correo-membrete-textos">
              <span className="correo-inst-nombre">UNIVERSIDAD DE ANTIOQUIA</span>
              <span className="correo-inst-facultad">Facultad de Medicina • Laboratorio de Simulación</span>
            </div>
          </div>

          <div className="correo-separador" />

          {/* Contenido formateado del mensaje */}
          <div className="correo-cuerpo-texto">
            {correo.cuerpo.split("\n\n").map((parrafo, idx) => {
              if (parrafo.startsWith("Observaciones del laboratorio:\n")) {
                // Texto corrido: párrafo + tabla sobria de equipos + salvedad, y luego las indicaciones
                const lineas = parrafo.split("\n").slice(1);
                const filas = [];
                const textoPrevio = [];
                const textoPosterior = [];
                const indicaciones = [];
                let enIndicaciones = false;
                lineas.forEach((l) => {
                  if (enIndicaciones) indicaciones.push(l);
                  else if (l.startsWith("Indicaciones: ")) {
                    enIndicaciones = true;
                    indicaciones.push(l.slice("Indicaciones: ".length));
                  } else if (l.startsWith("Equipo: ") && l.split(" | ").length === 3) {
                    const [eq, rec, req] = l.split(" | ");
                    filas.push({
                      equipo: eq.replace(/^Equipo:\s*/, ""),
                      aRecibir: rec.replace(/^A recibir:\s*/, ""),
                      requeridas: req.replace(/^Requeridas:\s*/, "")
                    });
                  } else if (filas.length === 0) textoPrevio.push(l);
                  else textoPosterior.push(l);
                });
                return (
                  <div key={idx} className="correo-observacion">
                    <strong className="correo-subtitulo">Observaciones del laboratorio</strong>
                    {textoPrevio.length > 0 && <p className="correo-parrafo">{textoPrevio.join("\n")}</p>}
                    {filas.length > 0 && (
                      <div className="correo-tabla-contenedor">
                        <table className="correo-tabla">
                          <thead>
                            <tr>
                              <th scope="col">Equipo</th>
                              <th scope="col" className="correo-tabla-cifra">A recibir</th>
                              <th scope="col" className="correo-tabla-cifra">Requeridas por la práctica</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filas.map((f, i) => (
                              <tr key={i}>
                                <td>{f.equipo}</td>
                                <td className="correo-tabla-cifra">{f.aRecibir}</td>
                                <td className="correo-tabla-cifra">{f.requeridas}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    {textoPosterior.length > 0 && <p className="correo-salvedad">{textoPosterior.join("\n")}</p>}
                    {indicaciones.length > 0 && (
                      <p className="correo-parrafo">
                        <strong>Indicaciones:</strong> {indicaciones.join("\n")}
                      </p>
                    )}
                  </div>
                );
              }
              // Encabezado seguido de viñetas o numeración: el encabezado va en negrita, no como ítem
              const primera = parrafo.split("\n")[0];
              const resto = parrafo.split("\n").slice(1);
              if (
                primera.endsWith(":") &&
                !primera.toLowerCase().startsWith("motivo") &&
                resto.length > 0 &&
                resto.every((l) => /^(•|\d+\.)\s/.test(l))
              ) {
                const numerada = /^\d+\./.test(resto[0]);
                const Lista = numerada ? "ol" : "ul";
                return (
                  <div key={idx} className="correo-bloque-titulado">
                    <strong className="correo-subtitulo">{primera.replace(/:$/, "")}</strong>
                    <Lista className={numerada ? "correo-lista-numerada" : "correo-lista-bullets"}>
                      {resto.map((linea, lIdx) => (
                        <li key={lIdx}>{linea.replace(/^(•|\d+\.)\s*/, "")}</li>
                      ))}
                    </Lista>
                  </div>
                );
              }
              if (primera.endsWith(":") && primera.length <= 60 && resto.length === 0 && !primera.toLowerCase().startsWith("motivo")) {
                return (
                  <strong key={idx} className="correo-subtitulo">
                    {primera.replace(/:$/, "")}
                  </strong>
                );
              }
              if (parrafo.startsWith("•") || parrafo.includes("\n•")) {
                const lineas = parrafo.split("\n");
                return (
                  <ul key={idx} className="correo-lista-bullets">
                    {lineas.map((linea, lIdx) => (
                      <li key={lIdx}>{linea.replace(/^[•\-]\s*/, "")}</li>
                    ))}
                  </ul>
                );
              }
              if (parrafo.startsWith("1.") || parrafo.includes("\n1.")) {
                const lineas = parrafo.split("\n");
                return (
                  <ol key={idx} className="correo-lista-numerada">
                    {lineas.map((linea, lIdx) => (
                      <li key={lIdx}>{linea.replace(/^\d+\.\s*/, "")}</li>
                    ))}
                  </ol>
                );
              }
              if (parrafo.toLowerCase().startsWith("motivo")) {
                return (
                  <div key={idx} className="correo-caja-motivo">
                    {parrafo}
                  </div>
                );
              }
              return (
                <p key={idx} className="correo-parrafo">
                  {parrafo}
                </p>
              );
            })}
          </div>

          <div className="correo-pie-firma">
            <div className="correo-firma-linea" />
            <div className="correo-firma-datos">
              <strong>Laboratorio de Simulación Médica</strong>
              <span>Facultad de Medicina • Universidad de Antioquia</span>
              <span className="correo-direccion">Calle 67 No. 53 - 108 • Medellín, Colombia</span>
              <span className="correo-contacto">simulacion.medicina@udea.edu.co • PBX: (604) 219 6000</span>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

