import React, { useRef, useState } from "react";
import { Plus, Upload, Download, FileSpreadsheet, Save } from "lucide-react";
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

const COLUMNAS_FORMATO = [
  ["nombre", "Nombre del equipo", "Torso RCP adulto"],
  ["serial", "Serial o placa de inventario", "SN-0047"],
  ["categoria", "Una de las categorías del sistema", "Reanimación"],
  ["ubicacion", "Código del espacio", "esp-aph"],
  ["cantidadTotal", "Unidades disponibles en el laboratorio", "4"],
  ["estado", "disponible | fuera_de_servicio", "disponible"]
];

const VACIO = { nombre: "", serial: "", categoria: CATEGORIAS[0], ubicacion: "esp-aph", cantidadTotal: 1, estado: "disponible" };

export default function AltaEquipos() {
  const { equipos, espacios, agregarEquipo, mostrarNotificacion } = useApp();
  const [individual, setIndividual] = useState(false);
  const [masiva, setMasiva] = useState(false);
  const [form, setForm] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [archivo, setArchivo] = useState(null);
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
    if (!form.serial.trim()) e.serial = "El serial es obligatorio.";
    else if (equipos.some((eq) => eq.serial.toLowerCase() === form.serial.trim().toLowerCase())) e.serial = "Ya existe un equipo con ese serial.";
    if (!(Number(form.cantidadTotal) >= 1)) e.cantidadTotal = "Debe haber al menos 1 unidad.";
    if (Object.keys(e).length) return setErrores(e);

    agregarEquipo({ ...form, nombre: form.nombre.trim(), serial: form.serial.trim(), cantidadTotal: Number(form.cantidadTotal) });
    mostrarNotificacion(`${form.nombre} agregado al inventario.`, "exito");
    setIndividual(false);
  };

  const descargarPlantilla = () => {
    const filas = [COLUMNAS_FORMATO.map((c) => c[0]), COLUMNAS_FORMATO.map((c) => c[2])];
    const csv = "﻿" + filas.map((f) => f.join(";")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "formato-carga-equipos.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="alta-equipos">
      <Boton variante="secundario" icono={Upload} onClick={() => { setArchivo(null); setMasiva(true); }}>Carga masiva</Boton>
      <Boton icono={Plus} onClick={abrirIndividual}>Agregar equipo</Boton>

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
          <CampoFormulario label="Nombre del equipo" nombre="nombre" valor={form.nombre} onChange={cambiar} error={errores.nombre} requerido className="col-completa" placeholder="Ej. Simulador de venopunción pediátrico" />
          <CampoFormulario label="Serial / placa" nombre="serial" valor={form.serial} onChange={cambiar} error={errores.serial} requerido ayuda="Sugerido según el último registro" />
          <CampoFormulario label="Unidades" nombre="cantidadTotal" tipo="number" min={1} valor={form.cantidadTotal} onChange={cambiar} error={errores.cantidadTotal} requerido />
          <CampoFormulario label="Categoría" nombre="categoria" tipo="select" valor={form.categoria} onChange={cambiar} opciones={CATEGORIAS} />
          <CampoFormulario label="Ubicación habitual" nombre="ubicacion" tipo="select" valor={form.ubicacion} onChange={cambiar} opciones={espacios.map((e) => ({ valor: e.id, texto: e.nombre }))} />
          <CampoFormulario label="Estado inicial" nombre="estado" tipo="select" valor={form.estado} onChange={cambiar} opciones={[{ valor: "disponible", texto: "Disponible" }, { valor: "fuera_de_servicio", texto: "Fuera de servicio" }]} />
        </div>
      </Modal>

      <Modal
        estaAbierto={masiva}
        onCerrar={() => setMasiva(false)}
        titulo="Carga masiva de equipos"
        ancho="amplio"
        acciones={
          <>
            <Boton variante="secundario" onClick={() => setMasiva(false)}>Cerrar</Boton>
            <Boton icono={Upload} disabled={!archivo} onClick={() => { mostrarNotificacion(`Archivo ${archivo.name} recibido para revisión.`, "info"); setMasiva(false); }}>
              Cargar equipos
            </Boton>
          </>
        }
      >
        <p className="texto-suave">Descarga el formato, diligencia una fila por equipo y súbelo para registrar varios equipos a la vez.</p>

        <div className="formato-tabla-wrap">
          <table className="formato-tabla">
            <thead>
              <tr><th>Columna</th><th>Descripción</th><th>Ejemplo</th></tr>
            </thead>
            <tbody>
              {COLUMNAS_FORMATO.map(([col, desc, ej]) => (
                <tr key={col}><td><code>{col}</code></td><td>{desc}</td><td>{ej}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <Boton variante="fantasma" icono={Download} onClick={descargarPlantilla}>Descargar formato (.csv)</Boton>

        <button type="button" className={`zona-archivo ${archivo ? "con-archivo" : ""}`} onClick={() => inputArchivo.current?.click()}>
          <FileSpreadsheet size={28} />
          {archivo ? (
            <span><strong>{archivo.name}</strong> listo para cargar</span>
          ) : (
            <span>Haz clic para seleccionar el archivo diligenciado<br /><small>.csv o .xlsx</small></span>
          )}
        </button>
        <input ref={inputArchivo} type="file" accept=".csv,.xlsx" hidden onChange={(e) => setArchivo(e.target.files?.[0] || null)} />

        <Alerta tipo="info">Antes de registrar, el sistema valida que los seriales no estén repetidos y que las categorías existan.</Alerta>
      </Modal>
    </div>
  );
}
