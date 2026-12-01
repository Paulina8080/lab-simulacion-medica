-- 007_espacios_practicas.sql: módulos de espacios, prácticas y seguimiento (Persona C)

-- 1) Espacios: descripción, tipo y orden de presentación.
--    tipo 'externo' = lugar fuera del laboratorio (aulas de la Facultad, CEAPH) donde solo se prestan equipos.
ALTER TABLE espacios ADD COLUMN descripcion TEXT;
ALTER TABLE espacios ADD COLUMN tipo TEXT NOT NULL DEFAULT 'laboratorio' CHECK (tipo IN ('laboratorio','externo'));
ALTER TABLE espacios ADD COLUMN orden INTEGER NOT NULL DEFAULT 0;

-- 2) Prácticas: datos del catálogo del laboratorio y de la estandarización.
--    categoria: código del Excel del laboratorio (IQ, APH, Pregrado_Laboratorio, Posgrado_Laboratorio).
--    area: agrupación de las prácticas estandarizadas (APH, Adultos, Obstetricia, Neonatos, ...).
ALTER TABLE practicas ADD COLUMN categoria TEXT;
ALTER TABLE practicas ADD COLUMN programa TEXT;
ALTER TABLE practicas ADD COLUMN area TEXT;
ALTER TABLE practicas ADD COLUMN estandarizada INTEGER NOT NULL DEFAULT 0 CHECK (estandarizada IN (0,1));
ALTER TABLE practicas ADD COLUMN ruidosa INTEGER NOT NULL DEFAULT 0 CHECK (ruidosa IN (0,1));
ALTER TABLE practicas ADD COLUMN grupoReferencia INTEGER CHECK (grupoReferencia > 0);
ALTER TABLE practicas ADD COLUMN fuente TEXT;
-- JSON: ["supuesto 1", "supuesto 2"]
ALTER TABLE practicas ADD COLUMN supuestos TEXT;
CREATE INDEX idx_practicas_categoria ON practicas(categoria, nombre);

-- Estaciones de la práctica (informativas, en orden)
CREATE TABLE practica_estaciones (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  practicaId  TEXT NOT NULL REFERENCES practicas(id) ON DELETE CASCADE,
  orden       INTEGER NOT NULL DEFAULT 0,
  nombre      TEXT NOT NULL
);
CREATE INDEX idx_practica_estaciones ON practica_estaciones(practicaId, orden);

-- Espacios donde se puede hacer la práctica (tarea #3). principal = 1 es el sugerido.
CREATE TABLE practica_espacios (
  practicaId  TEXT NOT NULL REFERENCES practicas(id) ON DELETE CASCADE,
  espacioId   TEXT NOT NULL REFERENCES espacios(id) ON DELETE CASCADE,
  principal   INTEGER NOT NULL DEFAULT 0 CHECK (principal IN (0,1)),
  PRIMARY KEY (practicaId, espacioId)
);
CREATE INDEX idx_practica_espacios_espacio ON practica_espacios(espacioId);
INSERT OR IGNORE INTO practica_espacios (practicaId, espacioId, principal)
  SELECT id, espacioId, 1 FROM practicas WHERE espacioId IS NOT NULL;

-- Insumos e instrumental que no están en el inventario (no bloquean la reserva; son la lista de chequeo).
-- Las unidades se calculan igual que en practica_equipos: max(1, ceil(estudiantes / estudiantesPorUnidad)).
CREATE TABLE practica_insumos (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  practicaId            TEXT NOT NULL REFERENCES practicas(id) ON DELETE CASCADE,
  nombre                TEXT NOT NULL,
  categoria             TEXT NOT NULL DEFAULT 'insumo' CHECK (categoria IN ('insumo','instrumental','equipo')),
  cantidad              INTEGER NOT NULL DEFAULT 1 CHECK (cantidad > 0),
  estudiantesPorUnidad  INTEGER CHECK (estudiantesPorUnidad > 0)
);
CREATE INDEX idx_practica_insumos ON practica_insumos(practicaId);

-- 3) Reservas: nombre libre de la práctica (opción "Otro" del catálogo y reservas del histórico)
ALTER TABLE reservas ADD COLUMN practicaTexto TEXT;
