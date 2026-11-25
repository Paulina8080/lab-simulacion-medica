// src/db/semillas/03_configuracion.js
// Parámetros globales del laboratorio. INSERT OR IGNORE para idempotencia.

import { obtenerDB } from '../index.js';

const CONFIG = [
  {
    clave: 'tiempoMontajeMin',
    valor: '15',
    descripcion: 'Minutos fijos entre prácticas del mismo espacio para montaje y desmontaje (promedio para todas las prácticas)'
  },
  {
    clave: 'horaApertura',
    valor: '06:00',
    descripcion: 'Hora desde la que se puede reservar (HH:MM)'
  },
  {
    clave: 'horaCierre',
    valor: '19:00',
    descripcion: 'Hora hasta la que se puede reservar (HH:MM)'
  },
  {
    clave: 'diasRespuestaMax',
    valor: '5',
    descripcion: 'Días máximos que tiene el laboratorio para responder una solicitud'
  }
];

export default function sembrarConfiguracion() {
  const db = obtenerDB();
  const insertar = db.prepare(
    'INSERT OR IGNORE INTO configuracion (clave, valor, descripcion) VALUES (?, ?, ?)'
  );

  for (const c of CONFIG) {
    insertar.run(c.clave, c.valor, c.descripcion ?? null);
  }
}
