-- 001_base.sql: esquema base completo del proyecto de reservas

CREATE TABLE usuarios (
  id             TEXT PRIMARY KEY,
  nombre         TEXT NOT NULL,
  correo         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  passwordHash   TEXT NOT NULL,
  rol            TEXT NOT NULL CHECK (rol IN ('docente','monitor','tecnico','coordinacion')),
  facultad       TEXT,
  programa       TEXT,
  cargo          TEXT,
  telefono       TEXT,
  estadoCuenta   TEXT NOT NULL DEFAULT 'pendiente'
                 CHECK (estadoCuenta IN ('pendiente','activa','rechazada','inactiva')),
  creadoEn       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  actualizadoEn  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE espacios (
  id             TEXT PRIMARY KEY,
  nombre         TEXT NOT NULL,
  aula           TEXT,
  zona           TEXT NOT NULL,
  capacidad      INTEGER NOT NULL CHECK (capacidad > 0),
  esModulo       INTEGER NOT NULL DEFAULT 0 CHECK (esModulo IN (0,1)),
  ruidoso        INTEGER NOT NULL DEFAULT 0 CHECK (ruidoso IN (0,1)),
  estado         TEXT NOT NULL DEFAULT 'disponible' CHECK (estado IN ('disponible','mantenimiento')),
  observaciones  TEXT
);

CREATE TABLE equipos (
  id                       TEXT PRIMARY KEY,
  nombre                   TEXT NOT NULL,
  descripcion              TEXT,
  numeroInventario         TEXT,
  serial                   TEXT,
  tipoUso                  TEXT,
  control                  TEXT NOT NULL DEFAULT 'cantidad' CHECK (control IN ('unidad','cantidad')),
  cantidadTotal            INTEGER NOT NULL DEFAULT 1 CHECK (cantidadTotal >= 0),
  cantidadFueraDeServicio  INTEGER NOT NULL DEFAULT 0 CHECK (cantidadFueraDeServicio >= 0),
  ubicacionEspacioId       TEXT REFERENCES espacios(id) ON DELETE SET NULL,
  fotoUrl                  TEXT,
  activo                   INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0,1)),
  CHECK (cantidadFueraDeServicio <= cantidadTotal)
);

CREATE TABLE paquetes (
  id           TEXT PRIMARY KEY,
  nombre       TEXT NOT NULL,
  descripcion  TEXT,
  estado       TEXT NOT NULL DEFAULT 'disponible'
               CHECK (estado IN ('disponible','reservado','fuera_de_servicio'))
);

CREATE TABLE paquete_piezas (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  paqueteId  TEXT NOT NULL REFERENCES paquetes(id) ON DELETE CASCADE,
  nombre     TEXT NOT NULL,
  cantidad   INTEGER NOT NULL DEFAULT 1 CHECK (cantidad > 0)
);

CREATE TABLE practicas (
  id                TEXT PRIMARY KEY,
  nombre            TEXT NOT NULL,
  descripcion       TEXT,
  espacioId         TEXT REFERENCES espacios(id) ON DELETE SET NULL,
  duracionMin       INTEGER CHECK (duracionMin > 0),
  tiempoMontajeMin  INTEGER NOT NULL DEFAULT 30 CHECK (tiempoMontajeMin >= 0),
  maxEstudiantes    INTEGER CHECK (maxEstudiantes > 0),
  activa            INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0,1))
);

CREATE TABLE practica_equipos (
  practicaId  TEXT NOT NULL REFERENCES practicas(id) ON DELETE CASCADE,
  equipoId    TEXT NOT NULL REFERENCES equipos(id) ON DELETE CASCADE,
  cantidad    INTEGER NOT NULL DEFAULT 1 CHECK (cantidad > 0),
  PRIMARY KEY (practicaId, equipoId)
);

CREATE TABLE practica_paquetes (
  practicaId  TEXT NOT NULL REFERENCES practicas(id) ON DELETE CASCADE,
  paqueteId   TEXT NOT NULL REFERENCES paquetes(id) ON DELETE CASCADE,
  PRIMARY KEY (practicaId, paqueteId)
);

-- Mapeo de prácticas por semestre y programa (el laboratorio aún no entrega los datos)
CREATE TABLE practica_semestre (
  practicaId  TEXT NOT NULL REFERENCES practicas(id) ON DELETE CASCADE,
  programa    TEXT NOT NULL,
  semestre    INTEGER NOT NULL CHECK (semestre > 0),
  PRIMARY KEY (practicaId, programa, semestre)
);

CREATE TABLE series_reservas (
  id           TEXT PRIMARY KEY,
  frecuencia   TEXT NOT NULL CHECK (frecuencia IN ('semanal','quincenal','mensual','fechas')),
  descripcion  TEXT,
  creadaPorId  TEXT NOT NULL REFERENCES usuarios(id),
  creadoEn     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE reservas (
  id                          TEXT PRIMARY KEY,
  espacioId                   TEXT NOT NULL REFERENCES espacios(id),
  practicaId                  TEXT REFERENCES practicas(id) ON DELETE SET NULL,
  fecha                       TEXT NOT NULL,
  horaInicio                  TEXT NOT NULL,
  horaFin                     TEXT NOT NULL,
  docenteId                   TEXT NOT NULL REFERENCES usuarios(id),
  creadaPorId                 TEXT NOT NULL REFERENCES usuarios(id),
  estudiantes                 INTEGER NOT NULL DEFAULT 0 CHECK (estudiantes >= 0),
  programa                    TEXT,
  tipo                        TEXT NOT NULL DEFAULT 'ocasional' CHECK (tipo IN ('ocasional','semestre')),
  serieId                     TEXT REFERENCES series_reservas(id) ON DELETE SET NULL,
  reservaOrigenId             TEXT REFERENCES reservas(id) ON DELETE SET NULL,
  estado                      TEXT NOT NULL DEFAULT 'pendiente'
                              CHECK (estado IN ('pendiente','confirmada','rechazada','cancelada')),
  motivoDecision              TEXT,
  decididaPorId               TEXT REFERENCES usuarios(id),
  decididaEn                  TEXT,
  estadoMontaje               TEXT NOT NULL DEFAULT 'pendiente_montaje'
                              CHECK (estadoMontaje IN ('pendiente_montaje','en_montaje','montaje_terminado','desmontado')),
  asistencia                  TEXT CHECK (asistencia IN ('asistio','no_asistio')),
  asistenciaRegistradaPorId   TEXT REFERENCES usuarios(id),
  asistenciaRegistradaEn      TEXT,
  apoyoTecnico                INTEGER NOT NULL DEFAULT 0 CHECK (apoyoTecnico IN (0,1)),
  pacientesSimulados          INTEGER NOT NULL DEFAULT 0 CHECK (pacientesSimulados >= 0),
  guionCaso                   TEXT,
  especificacionesSimulador   TEXT,
  observaciones               TEXT,
  origen                      TEXT NOT NULL DEFAULT 'plataforma' CHECK (origen IN ('plataforma','manual')),
  creadoEn                    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  actualizadoEn               TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  CHECK (horaFin > horaInicio)
);

CREATE TABLE reserva_equipos (
  reservaId  TEXT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
  equipoId   TEXT NOT NULL REFERENCES equipos(id),
  cantidad   INTEGER NOT NULL DEFAULT 1 CHECK (cantidad > 0),
  PRIMARY KEY (reservaId, equipoId)
);

CREATE TABLE reserva_paquetes (
  reservaId  TEXT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
  paqueteId  TEXT NOT NULL REFERENCES paquetes(id),
  PRIMARY KEY (reservaId, paqueteId)
);

-- Formato institucional VA-SL-FO-010 (Autorización salida de bienes)
CREATE TABLE salidas_bienes (
  id                       TEXT PRIMARY KEY,
  reservaId                TEXT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
  estado                   TEXT NOT NULL DEFAULT 'borrador'
                           CHECK (estado IN ('borrador','enviada','aprobada','rechazada')),
  dependenciaResponsable   TEXT NOT NULL DEFAULT 'Facultad de Medicina',
  autorizaUsuarioId        TEXT REFERENCES usuarios(id),
  autorizadoUsuarioId      TEXT REFERENCES usuarios(id),
  destino                  TEXT,
  fechaAutorizacion        TEXT,
  fechaSalida              TEXT,
  fechaRegreso             TEXT,
  observaciones            TEXT,
  enviadaEn                TEXT,
  respondidaEn             TEXT,
  motivoRespuesta          TEXT,
  codigoFormato            TEXT NOT NULL DEFAULT 'VA-SL-FO-010',
  versionFormato           TEXT NOT NULL DEFAULT '01',
  creadoEn                 TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TABLE salidas_bienes_items (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  salidaId          TEXT NOT NULL REFERENCES salidas_bienes(id) ON DELETE CASCADE,
  equipoId          TEXT REFERENCES equipos(id) ON DELETE SET NULL,
  cantidad          INTEGER NOT NULL CHECK (cantidad > 0),
  descripcion       TEXT NOT NULL,
  numeroInventario  TEXT,
  cantidadDevuelta  INTEGER NOT NULL DEFAULT 0 CHECK (cantidadDevuelta >= 0),
  CHECK (cantidadDevuelta <= cantidad)
);

-- Una fila por destinatario (las alertas de técnico se generan una vez por cada técnico)
CREATE TABLE notificaciones (
  id               TEXT PRIMARY KEY,
  tipo             TEXT NOT NULL,
  destinatarioId   TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  reservaId        TEXT REFERENCES reservas(id) ON DELETE CASCADE,
  equipoId         TEXT REFERENCES equipos(id) ON DELETE SET NULL,
  salidaId         TEXT REFERENCES salidas_bienes(id) ON DELETE CASCADE,
  titulo           TEXT NOT NULL,
  mensaje          TEXT NOT NULL,
  motivo           TEXT,
  severidad        TEXT NOT NULL DEFAULT 'info' CHECK (severidad IN ('info','exito','aviso','urgente')),
  estado           TEXT NOT NULL DEFAULT 'pendiente'
                   CHECK (estado IN ('pendiente','pospuesta','silenciada','revisada','hecha')),
  pospuestaHasta   TEXT,
  requiereHecho    INTEGER NOT NULL DEFAULT 0 CHECK (requiereHecho IN (0,1)),
  claveUnica       TEXT UNIQUE,
  creadaEn         TEXT NOT NULL
);

CREATE TABLE configuracion (
  clave        TEXT PRIMARY KEY,
  valor        TEXT NOT NULL,
  descripcion  TEXT
);

CREATE INDEX idx_reservas_espacio_fecha ON reservas(espacioId, fecha);
CREATE INDEX idx_reservas_fecha         ON reservas(fecha);
CREATE INDEX idx_reservas_docente       ON reservas(docenteId);
CREATE INDEX idx_reserva_equipos_equipo ON reserva_equipos(equipoId);
CREATE INDEX idx_salidas_reserva        ON salidas_bienes(reservaId);
CREATE INDEX idx_notif_dest_estado      ON notificaciones(destinatarioId, estado);
