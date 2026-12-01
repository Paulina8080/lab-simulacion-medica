-- 008_equipo_placas.sql: inventario real agrupado por tipo de equipo.
-- Cada fila de equipos es un TIPO (por ejemplo "Torso RCP adulto", 8 unidades) y cada número de
-- inventario del Excel del laboratorio es una placa de ese tipo. Las prácticas y las reservas
-- trabajan con el tipo; las placas sirven para buscar, para la carga masiva y para el formato de salida.
-- kit: prefijo de los números con sufijo (157739-1 ... 157739-5 = SimMan 3G y sus componentes).

CREATE TABLE equipo_placas (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  equipoId          TEXT NOT NULL REFERENCES equipos(id) ON DELETE CASCADE,
  numeroInventario  TEXT NOT NULL,
  descripcion       TEXT,
  kit               TEXT
);
CREATE INDEX idx_equipo_placas_equipo ON equipo_placas(equipoId);
CREATE INDEX idx_equipo_placas_numero ON equipo_placas(numeroInventario);
