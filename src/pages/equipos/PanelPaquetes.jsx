import React, { useState } from "react";
import { ClipboardCheck, MapPin, CalendarClock, CheckCheck, PackageCheck, AlertTriangle } from "lucide-react";
import { useApp } from "../../context/AppContext";
import Tarjeta from "../../components/Tarjeta";
import Boton from "../../components/Boton";
import EtiquetaEstado from "../../components/EtiquetaEstado";
import Modal from "../../components/Modal";
import Alerta from "../../components/Alerta";
import { formatoFecha, hoyISO, puedeGestionar } from "./utilidades";

function EstadoPaquete({ estado }) {
  if (estado === "incompleto") return <EtiquetaEstado estado="cancelada" textoPersonalizado="Incompleto" />;
  return <EtiquetaEstado estado={estado} />;
}

export default function PanelPaquetes() {
  const { paquetes: iniciales, espacios, rolActual, mostrarNotificacion } = useApp();

  const [paquetes, setPaquetes] = useState(iniciales);
  const [enRevision, setEnRevision] = useState(null);
  const [marcadas, setMarcadas] = useState([]);

  const nombreEspacio = (id) => espacios.find((e) => e.id === id)?.nombre || id;
  const incompletos = paquetes.filter((p) => p.estado === "incompleto");

  const abrirChecklist = (paq) => {
    setEnRevision(paq);
    setMarcadas([]);
  };

  const alternar = (pieza) =>
    setMarcadas((prev) => (prev.includes(pieza) ? prev.filter((p) => p !== pieza) : [...prev, pieza]));

  const confirmarRevision = () => {
    const faltantes = enRevision.piezas.filter((p) => !marcadas.includes(p));
    setPaquetes((prev) =>
      prev.map((p) =>
        p.id === enRevision.id
          ? { ...p, faltantes, estado: faltantes.length ? "incompleto" : "disponible", ultimaRevision: hoyISO() }
          : p
      )
    );
    mostrarNotificacion(
      faltantes.length
        ? `${enRevision.nombre}: faltan ${faltantes.length} pieza(s). Se notificó a Coordinación.`
        : `${enRevision.nombre} recibido completo y listo para la próxima práctica.`,
      faltantes.length ? "error" : "exito"
    );
    setEnRevision(null);
  };

  const faltantesEnRevision = enRevision ? enRevision.piezas.length - marcadas.length : 0;

  return (
    <div className="seccion-paquetes-vista">
      {incompletos.length > 0 ? (
        <Alerta tipo="error" titulo={`${incompletos.length} paquete(s) con piezas faltantes`}>
          {incompletos.map((p) => p.nombre).join(", ")}. No se pueden asignar hasta completar la caja.
        </Alerta>
      ) : (
        <Alerta tipo="exito" titulo="Todo el instrumental está completo">
          Cada caja se verifica pieza por pieza al devolverse para evitar pérdidas.
        </Alerta>
      )}

      <div className="paquetes-grid">
        {paquetes.map((paq) => {
          const completas = paq.piezas.length - paq.faltantes.length;
          const porcentaje = Math.round((completas / paq.piezas.length) * 100);
          return (
            <Tarjeta
              key={paq.id}
              titulo={paq.nombre}
              subtitulo={`#${paq.id} • ${paq.piezas.length} piezas`}
              accion={<EstadoPaquete estado={paq.estado} />}
              className={paq.estado === "incompleto" ? "paquete-alerta" : ""}
            >
              <div className="paquete-meta">
                <span><MapPin size={13} /> {nombreEspacio(paq.ubicacion)}</span>
                <span><CalendarClock size={13} /> Revisado {formatoFecha(paq.ultimaRevision)}</span>
              </div>

              <div className="progreso-piezas" aria-label={`${completas} de ${paq.piezas.length} piezas`}>
                <div className="progreso-barra">
                  <span className={porcentaje < 100 ? "incompleto" : ""} style={{ width: `${porcentaje}%` }} />
                </div>
                <span className="texto-mini">{completas}/{paq.piezas.length}</span>
              </div>

              <ul className="lista-piezas-instrumental">
                {paq.piezas.map((pieza) => (
                  <li key={pieza} className={paq.faltantes.includes(pieza) ? "pieza-faltante" : ""}>
                    {pieza}
                    {paq.faltantes.includes(pieza) && <span className="tag-faltante">Falta</span>}
                  </li>
                ))}
              </ul>

              <div className="paquete-acciones">
                <Boton
                  variante={paq.estado === "incompleto" ? "primario" : "secundario"}
                  tamaño="sm"
                  icono={ClipboardCheck}
                  onClick={() => abrirChecklist(paq)}
                  disabled={!puedeGestionar(rolActual)}
                  title={puedeGestionar(rolActual) ? "" : "Solo Técnico o Coordinación"}
                >
                  Verificar devolución
                </Boton>
              </div>
            </Tarjeta>
          );
        })}
      </div>

      {!puedeGestionar(rolActual) && (
        <p className="texto-mini nota-rol">La verificación de cajas la hace el rol Técnico o Coordinación. Cámbialo en la cabecera para probarla.</p>
      )}

      <Modal
        estaAbierto={Boolean(enRevision)}
        onCerrar={() => setEnRevision(null)}
        titulo={`Checklist de devolución — ${enRevision?.nombre || ""}`}
        acciones={
          <>
            <Boton variante="fantasma" icono={CheckCheck} onClick={() => setMarcadas(enRevision.piezas)}>Marcar todas</Boton>
            <Boton icono={faltantesEnRevision ? AlertTriangle : PackageCheck} variante={faltantesEnRevision ? "peligro" : "primario"} onClick={confirmarRevision}>
              {faltantesEnRevision ? `Registrar con ${faltantesEnRevision} faltante(s)` : "Recibir completo"}
            </Boton>
          </>
        }
      >
        {enRevision && (
          <>
            <p className="texto-suave">Marca cada pieza a medida que la cuentas en la caja.</p>
            <ul className="checklist-piezas">
              {enRevision.piezas.map((pieza) => (
                <li key={pieza}>
                  <label className={marcadas.includes(pieza) ? "marcada" : ""}>
                    <input type="checkbox" checked={marcadas.includes(pieza)} onChange={() => alternar(pieza)} />
                    <span>{pieza}</span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="progreso-piezas">
              <div className="progreso-barra">
                <span style={{ width: `${(marcadas.length / enRevision.piezas.length) * 100}%` }} />
              </div>
              <span className="texto-mini">{marcadas.length}/{enRevision.piezas.length}</span>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
