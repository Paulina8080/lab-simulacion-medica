-- 002_ajustes_reunion.sql: ajustes por la reunión con técnicos y coordinación

-- 1) Montaje fijo de 15 minutos para todas las prácticas
ALTER TABLE practicas DROP COLUMN tiempoMontajeMin;
UPDATE configuracion SET valor = '15',
  descripcion = 'Minutos fijos entre prácticas del mismo espacio para montaje y desmontaje (promedio para todas las prácticas)'
  WHERE clave = 'tiempoMontajeMin';

-- 2) Una reserva puede ocupar varios módulos del mismo aula
CREATE TABLE reserva_espacios (
  reservaId TEXT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
  espacioId TEXT NOT NULL REFERENCES espacios(id),
  PRIMARY KEY (reservaId, espacioId)
);
CREATE INDEX idx_reserva_espacios_espacio ON reserva_espacios(espacioId);
INSERT OR IGNORE INTO reserva_espacios (reservaId, espacioId) SELECT id, espacioId FROM reservas;

-- 3) Trazabilidad al editar una reserva sin cancelarla
ALTER TABLE reservas ADD COLUMN modificadaPorId TEXT REFERENCES usuarios(id);
ALTER TABLE reservas ADD COLUMN modificadaEn TEXT;

-- 4) Verificación del instrumental guardada
ALTER TABLE paquete_piezas ADD COLUMN cantidadFaltante INTEGER NOT NULL DEFAULT 0 CHECK (cantidadFaltante >= 0);
ALTER TABLE paquetes ADD COLUMN verificadoPorId TEXT REFERENCES usuarios(id);
ALTER TABLE paquetes ADD COLUMN verificadoEn TEXT;

-- 5) Inicio de sesión con la cuenta institucional de Google
ALTER TABLE usuarios ADD COLUMN googleId TEXT;
ALTER TABLE usuarios ADD COLUMN fotoUrl TEXT;
CREATE UNIQUE INDEX idx_usuarios_googleId ON usuarios(googleId);
