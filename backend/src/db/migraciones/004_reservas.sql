-- 004_reservas.sql: módulo de reservas (campos nuevos, sesiones por fecha e historial)

-- 1) Campos nuevos de la reserva
ALTER TABLE reservas ADD COLUMN estaciones INTEGER NOT NULL DEFAULT 1 CHECK (estaciones BETWEEN 1 AND 10);
ALTER TABLE reservas ADD COLUMN excedeMaximo INTEGER NOT NULL DEFAULT 0 CHECK (excedeMaximo IN (0,1));
ALTER TABLE reservas ADD COLUMN justificacionExceso TEXT;
-- JSON: [{ "equipoId": "...", "nombre": "...", "necesarias": 4, "libres": 2 }]
ALTER TABLE reservas ADD COLUMN faltantesEquipos TEXT;
ALTER TABLE reservas ADD COLUMN informarFaltantes INTEGER NOT NULL DEFAULT 1 CHECK (informarFaltantes IN (0,1));
ALTER TABLE reservas ADD COLUMN observacionTecnico TEXT;

-- 2) Sesiones: una fila por fecha de la reserva (única o recurrente).
--    estado NULL = hereda el estado de la reserva; el resto guarda la excepción por fecha.
CREATE TABLE reserva_sesiones (
  reservaId       TEXT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
  fecha           TEXT NOT NULL,
  estado          TEXT CHECK (estado IN ('pendiente','confirmada','rechazada','cancelada')),
  asistencia      TEXT CHECK (asistencia IN ('asistio','no_asistio')),
  estadoMontaje   TEXT NOT NULL DEFAULT 'pendiente_montaje'
                  CHECK (estadoMontaje IN ('pendiente_montaje','en_montaje','montaje_terminado','desmontado')),
  motivo          TEXT,
  actualizadoEn   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  PRIMARY KEY (reservaId, fecha)
);
CREATE INDEX idx_reserva_sesiones_fecha ON reserva_sesiones(fecha);

-- Las reservas existentes pasan a tener una sesión con su fecha, asistencia y montaje
INSERT INTO reserva_sesiones (reservaId, fecha, asistencia, estadoMontaje)
  SELECT id, fecha, asistencia, estadoMontaje FROM reservas;

-- 3) Historial de la reserva
CREATE TABLE reserva_historial (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  reservaId    TEXT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
  fecha        TEXT NOT NULL,
  usuarioId    TEXT REFERENCES usuarios(id),
  accion       TEXT NOT NULL,
  detalle      TEXT,
  sesionFecha  TEXT
);
CREATE INDEX idx_reserva_historial_reserva ON reserva_historial(reservaId, id);

-- 4) Equipos de la práctica: si estudiantesPorUnidad tiene valor, las unidades necesarias son
--    max(1, ceil(estudiantes / estudiantesPorUnidad)); si es NULL, son siempre `cantidad`.
--    Equivale a calcularRecursos / unidadesNecesarias del front.
ALTER TABLE practica_equipos ADD COLUMN estudiantesPorUnidad INTEGER CHECK (estudiantesPorUnidad > 0);
