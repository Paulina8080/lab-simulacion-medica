import React, { useRef, useState } from "react";
import { Plus, Upload, Download, FileSpreadsheet, Save, CheckCircle, AlertTriangle, Play } from "lucide-react";
import Papa from "papaparse";
import { useApp } from "../../context/AppContext";
import Boton from "../../components/Boton";
import Modal from "../../components/Modal";
import Alerta from "../../components/Alerta";
import CampoFormulario from "../../components/CampoFormulario";

const CATEGORIAS = [
  "Simuladores de Alta Fidelidad",
  "Reanimación",
  "Vía Aérea",
  "Soporte Respiratorio",
  "Obstetricia y Neonatos",
  "Trauma e Inmovilización",
  "Monitoreo",
  "Quirófano",
  "Habilidades Clínicas"
];

const DATOS_EJEMPLO = [
  { "Número de inventario": "N/A", "Nombre del equipo": "Bolso con tallímetro", "Descripción": "Bolso en lona azul con tallímetro pediátrico en madera" },
  { "Número de inventario": "N/A", "Nombre del equipo": "Bolso con tallímetro", "Descripción": "Bolso en lona azul con tallímetro pediátrico en madera" },
  { "Número de inventario": "N/A", "Nombre del equipo": "Bolso con tallímetro", "Descripción": "Bolso en lona azul con tallímetro pediátrico en madera" },
  { "Número de inventario": "203040", "Nombre del equipo": "Torso lactante-bebé RCP", "Descripción": "Simulador pediátrico lactante para maniobras de RCP y atragantamiento" },
  { "Número de inventario": "SM", "Nombre del equipo": "Camilla espinal rígida", "Descripción": "Camilla plástica de inmovilización espinal para trauma" },
  { "Número de inventario": "SM", "Nombre del equipo": "Camilla espinal rígida", "Descripción": "Camilla plástica de inmovilización espinal para trauma" }
];

const VACIO = {
  nombre: "",
  numeroInventario: "N/A",
  serial: "",
  descripcion: "",
  control: "unidad",
  categoria: CATEGORIAS[0],
  ubicacion: "esp-aph",
  cantidadTotal: 1,
  estado: "disponible"
};

export default function AltaEquipos() {
  const { equipos, espacios, agregarEquipo, agregarEquiposMasivos, mostrarNotificacion } = useApp();
  const [individual, setIndividual] = useState(false);
  const [masiva, setMasiva] = useState(false);
  const [form, setForm] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [archivo, setArchivo] = useState(null);
  const [previsualizacion, setPrevisualizacion] = useState(null);
  const inputArchivo = useRef(null);

  const siguienteSerial = () => {
    const max = Math.max(0, ...equipos.map((e) => Number(e.serial?.replace(/\D/g, "")) || 0));
    return `SN-${String(max + 1).padStart(4, "0")}`;
  };

  const abrirIndividual = () => {
    setForm({ ...VACIO, serial: siguienteSerial() });
    setErrores({});
    setIndividual(true);
  };

  const cambiar = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrores((prev) => ({ ...prev, [name]: undefined }));
  };

  const guardar = () => {
    const e = {};
    if (!form.nombre.trim()) e.nombre = "Escribe el nombre del equipo.";
    if (!form.serial.trim()) e.serial = "El serial o identificador es obligatorio.";
    else if (equipos.some((eq) => eq.serial.toLowerCase() === form.serial.trim().toLowerCase())) {
      e.serial = "Ya existe un equipo con ese serial.";
    }
    if (!(Number(form.cantidadTotal) >= 1)) e.cantidadTotal = "Debe haber al menos 1 unidad.";
    if (Object.keys(e).length) return setErrores(e);

    agregarEquipo({
      ...form,
      nombre: form.nombre.trim(),
      serial: form.serial.trim(),
      numeroInventario: form.numeroInventario?.trim() || "N/A",
      descripcion: form.descripcion?.trim() || "",
      cantidadTotal: Number(form.cantidadTotal),
      cantidadFueraDeServicio: 0,
      horasUso: 0,
      usos: 0
    });
    mostrarNotificacion(`${form.nombre} agregado al inventario.`, "exito");
    setIndividual(false);
  };

  // Descarga de la plantilla oficial de 3 columnas (Ítem 2 - A.2)
  const descargarPlantilla = () => {
    const encabezados = "Número de inventario;Nombre del equipo;Descripción";
    const filas = [
      "N/A;Bolso con tallímetro;Bolso lona azul con tallímetro en madera",
      "203040;Torso lactante-bebé RCP;Simulador lactante para RCP básico",
      "SM;Camilla espinal rígida;Camilla plástica espinal de inmovilización"
    ];
    const csvContent = "\uFEFF" + [encabezados, ...filas].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "plantilla_inventario_udea.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Procesamiento y consolidación de filas
  const procesarFilas = (filas) => {
    const procesadas = filas.map((f, i) => {
      const rawInv = (f["Número de inventario"] || f["numeroInventario"] || f["Numero de inventario"] || f["Inventario"] || "").toString().trim();
      const nombre = (f["Nombre del equipo"] || f["nombre"] || f["Nombre"] || "").toString().trim();
      const descripcion = (f["Descripción"] || f["descripcion"] || f["Descripcion"] || "").toString().trim();

      const erroresFila = [];
      if (!nombre) erroresFila.push("Nombre requerido");

      return {
        indice: i + 1,
        numeroInventario: rawInv || "N/A",
        nombre,
        descripcion,
        errores: erroresFila
      };
    }).filter((f) => f.nombre);

    // Agrupación automática por nombre e inventario (Ítem 2 - A.2)
    const grupos = {};
    procesadas.forEach((item) => {
      const clave = `${item.nombre.toLowerCase()}__${item.numeroInventario.toLowerCase()}`;
      if (!grupos[clave]) {
        grupos[clave] = {
          ...item,
          cantidadTotal: 1
        };
      } else {
        grupos[clave].cantidadTotal += 1;
      }
    });

    const consolidados = Object.values(grupos).map((g, idx) => {
      const esUnidad = /^\d+$/.test(g.numeroInventario) && g.cantidadTotal === 1;
      return {
        id: `eq-masivo-${Date.now()}-${idx}`,
        nombre: g.nombre,
        numeroInventario: g.numeroInventario,
        serial: g.numeroInventario !== "N/A" && g.numeroInventario !== "SM"
          ? `INV-${g.numeroInventario}`
          : `SN-IMP-${idx + 100}`,
        descripcion: g.descripcion || "",
        categoria: "Habilidades Clínicas",
        ubicacion: "esp-aph",
        control: esUnidad ? "unidad" : "cantidad",
        cantidadTotal: g.cantidadTotal,
        cantidadFueraDeServicio: 0,
        horasUso: 0,
        usos: 0,
        estado: "disponible",
        errores: g.errores
      };
    });

    setPrevisualizacion({ filasOriginales: procesadas, consolidados });
  };

  // Carga de archivo real con PapaParse
  const manejarArchivo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setArchivo(file);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        procesarFilas(results.data);
      },
      error: () => {
        mostrarNotificacion("Error al leer el archivo. Revisa el formato CSV.", "error");
      }
    });
  };

  // Carga instantánea de datos de ejemplo
  const cargarEjemplo = () => {
    setArchivo({ name: "ejemplo_inventario_udea.csv" });
    procesarFilas(DATOS_EJEMPLO);
  };

  // Confirmar la importación en lote
  const confirmarImportacion = () => {
    if (!previsualizacion?.consolidados?.length) return;
    agregarEquiposMasivos(previsualizacion.consolidados);
    mostrarNotificacion(`Se importaron con éxito ${previsualizacion.consolidados.length} registros (${previsualizacion.filasOriginales.length} ítems en total).`, "exito");
    setMasiva(false);
    setPrevisualizacion(null);
    setArchivo(null);
  };

  return (
    <div className="alta-equipos">
      <Boton variante="secundario" icono={Upload} onClick={() => { setArchivo(null); setPrevisualizacion(null); setMasiva(true); }}>
        Carga masiva
      </Boton>
      <Boton icono={Plus} onClick={abrirIndividual}>
        Agregar equipo
      </Boton>

      {/* MODAL DE ALTA INDIVIDUAL */}
      <Modal
        estaAbierto={individual}
        onCerrar={() => setIndividual(false)}
        titulo="Agregar equipo al inventario"
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setIndividual(false)}>Cancelar</Boton>
            <Boton icono={Save} onClick={guardar}>Guardar equipo</Boton>
          </>
        }
      >
        <div className="form-salida">
          <CampoFormulario
            label="Nombre del equipo"
            nombre="nombre"
            valor={form.nombre}
            onChange={cambiar}
            error={errores.nombre}
            requerido
            className="col-completa"
            placeholder="Ej. Simulador de venopunción pediátrico"
          />
          <CampoFormulario
            label="Nº Inventario / Placa"
            nombre="numeroInventario"
            valor={form.numeroInventario}
            onChange={cambiar}
            ayuda="Si no tiene placa coloque N/A o SM"
          />
          <CampoFormulario
            label="Serial de fábrica"
            nombre="serial"
            valor={form.serial}
            onChange={cambiar}
            error={errores.serial}
            requerido
          />
          <CampoFormulario
            label="Tipo de control"
            nombre="control"
            tipo="select"
            valor={form.control}
            onChange={cambiar}
            opciones={[
              { valor: "unidad", texto: "Control por unidad (Serial único)" },
              { valor: "cantidad", texto: "Control por cantidad (Fungibles / Múltiples)" }
            ]}
          />
          <CampoFormulario
            label="Unidades"
            nombre="cantidadTotal"
            tipo="number"
            min={1}
            valor={form.cantidadTotal}
            onChange={cambiar}
            error={errores.cantidadTotal}
            requerido
          />
          <CampoFormulario
            label="Categoría"
            nombre="categoria"
            tipo="select"
            valor={form.categoria}
            onChange={cambiar}
            opciones={CATEGORIAS}
          />
          <CampoFormulario
            label="Ubicación habitual"
            nombre="ubicacion"
            tipo="select"
            valor={form.ubicacion}
            onChange={cambiar}
            opciones={espacios.map((e) => ({ valor: e.id, texto: `${e.nombre} (${e.piso || ""})` }))}
          />
          <CampoFormulario
            label="Descripción del bien"
            nombre="descripcion"
            valor={form.descripcion}
            onChange={cambiar}
            className="col-completa"
            placeholder="Detalles sobre accesorios, maletines o componentes incluidos"
          />
          <CampoFormulario
            label="Estado inicial"
            nombre="estado"
            tipo="select"
            valor={form.estado}
            onChange={cambiar}
            opciones={[
              { valor: "disponible", texto: "Disponible" },
              { valor: "fuera_de_servicio", texto: "Fuera de servicio" }
            ]}
          />
        </div>
      </Modal>

      {/* MODAL DE CARGA MASIVA OFICIAL */}
      <Modal
        estaAbierto={masiva}
        onCerrar={() => setMasiva(false)}
        titulo="Carga masiva de inventario (Plantilla UdeA)"
        ancho="amplio"
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setMasiva(false)}>Cancelar</Boton>
            <Boton
              icono={CheckCircle}
              disabled={!previsualizacion?.consolidados?.length}
              onClick={confirmarImportacion}
            >
              Confirmar importación ({previsualizacion?.consolidados?.length || 0} registros)
            </Boton>
          </>
        }
      >
        <p className="texto-suave">
          Cargue la plantilla oficial de inventario de 3 columnas (<strong>Número de inventario</strong>, <strong>Nombre del equipo</strong>, <strong>Descripción</strong>). Los ítems repetidos sin placa o con placa idéntica se consolidarán automáticamente en control por cantidad.
        </p>

        <div style={{ display: "flex", gap: "0.75rem", margin: "0.85rem 0", flexWrap: "wrap" }}>
          <Boton variante="secundario" tamaño="sm" icono={Download} onClick={descargarPlantilla}>
            Descargar plantilla oficial (.csv)
          </Boton>
          <Boton variante="fantasma" tamaño="sm" icono={Play} onClick={cargarEjemplo}>
            Cargar datos de ejemplo
          </Boton>
        </div>

        <button
          type="button"
          className={`zona-archivo ${archivo ? "con-archivo" : ""}`}
          onClick={() => inputArchivo.current?.click()}
        >
          <FileSpreadsheet size={32} />
          {archivo ? (
            <div>
              <strong>{archivo.name}</strong>
              <div style={{ fontSize: "0.78rem", color: "var(--color-primario)", marginTop: "0.2rem" }}>
                Archivo analizado. Haz clic para cambiarlo.
              </div>
            </div>
          ) : (
            <div>
              <strong>Haz clic para seleccionar el archivo diligenciado</strong>
              <div style={{ fontSize: "0.78rem" }}>Soporta .csv con delimitador ; o ,</div>
            </div>
          )}
        </button>
        <input
          ref={inputArchivo}
          type="file"
          accept=".csv"
          hidden
          onChange={manejarArchivo}
        />

        {previsualizacion && (
          <div style={{ marginTop: "1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
              <strong style={{ fontSize: "0.9rem" }}>
                Previsualización consolidada ({previsualizacion.consolidados.length} registros creados a partir de {previsualizacion.filasOriginales.length} filas):
              </strong>
            </div>

            <div className="formato-tabla-wrap" style={{ maxHeight: "240px" }}>
              <table className="formato-tabla">
                <thead>
                  <tr>
                    <th>Nº Inventario</th>
                    <th>Nombre del equipo</th>
                    <th>Control asignado</th>
                    <th style={{ textAlign: "center" }}>Cantidad total</th>
                    <th>Descripción</th>
                  </tr>
                </thead>
                <tbody>
                  {previsualizacion.consolidados.map((item) => (
                    <tr key={item.id}>
                      <td><code>{item.numeroInventario}</code></td>
                      <td><strong>{item.nombre}</strong></td>
                      <td>
                        <span className={`badge-tipo-control ${item.control === "cantidad" ? "badge-control-cantidad" : "badge-control-unidad"}`}>
                          {item.control === "cantidad" ? "Por cantidad" : "Por unidad"}
                        </span>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <strong>{item.cantidadTotal}</strong>
                      </td>
                      <td style={{ fontSize: "0.8rem", color: "var(--texto-suave)" }}>
                        {item.descripcion}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <Alerta tipo="info" titulo="Reglas de consolidación automática">
          Los equipos con placa numérica única (ej. 203040) se gestionan por unidad. Ítems con N/A, SM o repetidos se agrupan automáticamente sumando sus unidades bajo control por cantidad.
        </Alerta>
      </Modal>
    </div>
  );
}
