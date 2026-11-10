import React, { useState } from "react";
import { Mail, Copy, Check, Printer, X, ShieldCheck, Calendar, Clock, MapPin } from "lucide-react";
import Modal from "../Modal";
import Boton from "../Boton";
import logoUdeA from "../../assets/logo-udea-medicina.png";
import { formatoFechaHora } from "../../utils/fechas";
import "./CorreoSimulado.css";

export default function CorreoSimulado({ estaAbierto, onCerrar, correo, notificacion }) {
  const [copiado, setCopiado] = useState(false);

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

