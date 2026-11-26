-- 003_equipos_salidas.sql: salidas de bienes con préstamos sin reserva y ciclo de vida completo

-- Guardia: esta migración reconstruye salidas_bienes. Si ya tiene filas se aborta
-- (el INSERT viola el CHECK y la transacción se revierte). Ver la sección de requisitos.
CREATE TABLE _guardia_003 (filas INTEGER CHECK (filas = 0));
INSERT INTO _guardia_003 SELECT count(*) FROM salidas_bienes;
DROP TABLE _guardia_003;

CREATE TABLE salidas_bienes_nueva (
  id                       TEXT PRIMARY KEY,
  reservaId                TEXT REFERENCES reservas(id) ON DELETE CASCADE,
  origen                   TEXT NOT NULL DEFAULT 'reserva' CHECK (origen IN ('reserva','prestamo')),
  solicitanteId            TEXT NOT NULL REFERENCES usuarios(id),
  estado                   TEXT NOT NULL DEFAULT 'borrador'
                           CHECK (estado IN ('borrador','enviada','aprobada','rechazada','fuera_de_sede','devuelta','cancelada')),
  dependenciaResponsable   TEXT NOT NULL DEFAULT 'Facultad de Medicina',
  autorizaUsuarioId        TEXT REFERENCES usuarios(id),
  autorizadoUsuarioId      TEXT REFERENCES usuarios(id),
  destino                  TEXT,
  motivo                   TEXT,
  fechaAutorizacion        TEXT,
  fechaSalida              TEXT,
  horaSalida               TEXT,
  fechaRegreso             TEXT,
  horaRegreso              TEXT,
  observaciones            TEXT,
  enviadaEn                TEXT,
  respondidaEn             TEXT,
  motivoRespuesta          TEXT,
  entregadaEn              TEXT,
  devueltaEn               TEXT,
  codigoFormato            TEXT NOT NULL DEFAULT 'VA-SL-FO-010',
  versionFormato           TEXT NOT NULL DEFAULT '01',
  creadoEn                 TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  CHECK (origen = 'prestamo' OR reservaId IS NOT NULL),
  CHECK (fechaRegreso IS NULL OR fechaSalida IS NULL OR fechaRegreso >= fechaSalida)
);

DROP TABLE salidas_bienes;
ALTER TABLE salidas_bienes_nueva RENAME TO salidas_bienes;

CREATE INDEX idx_salidas_reserva     ON salidas_bienes(reservaId);
CREATE INDEX idx_salidas_estado      ON salidas_bienes(estado, fechaRegreso);
CREATE INDEX idx_salidas_solicitante ON salidas_bienes(solicitanteId);
CREATE INDEX idx_salidas_items_equipo ON salidas_bienes_items(equipoId);

-- Alertas sobre paquetes de instrumental (por ejemplo, piezas faltantes)
ALTER TABLE notificaciones ADD COLUMN paqueteId TEXT REFERENCES paquetes(id) ON DELETE CASCADE;
