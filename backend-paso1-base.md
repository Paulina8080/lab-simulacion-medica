# Backend, paso 1: solo la base

Contexto para el agente de código (Antigravity). Backend del software de reservas del Laboratorio de Simulación (Universidad de Antioquia, Facultad de Medicina).

> ## Alcance: SOLO LA BASE
> En este paso **únicamente** se construye la base común del backend: servidor, conexión a SQLite, esquema completo de tablas, datos semilla, convenciones, usuarios y login por rol. **No** se construye la lógica de reservas, equipos, espacios, prácticas, salidas de bienes, notificaciones ni estadísticas. Esos módulos los harán otras personas del equipo en pasos posteriores, sobre esta base. Si te parece útil adelantar algo de eso, **no lo hagas**: déjalo anotado como sugerencia al final.

---

## 0. Reglas de trabajo

1. **Revisa el repositorio antes de escribir código.** El frontend ya existe (React + Vite, carpeta `src/`). **No lo modifiques**: ni `src/`, ni el `package.json` de la raíz, ni la configuración de Vite. Conectar el front al backend es un paso posterior.
2. El backend va en una carpeta nueva `backend/` en la raíz del repositorio, con su propio `package.json`. Si el repositorio ya tiene otra organización, adáptate y avisa.
3. Trabaja en una rama nueva: `feature_backend_base`. Haz commits pequeños, uno por pieza que funcione.
4. Verifica la versión de Node con `node -v` y reporta cuál es. El módulo `node:sqlite` solo existe en versiones recientes; según la documentación de Node, en algunas (22.5 a 22.12) hay que activar `--experimental-sqlite`, y en otras imprime una advertencia de módulo experimental. Revisa la documentación de la versión instalada.
5. Mantén el proyecto liviano: pocas dependencias, sin Docker, sin servicios externos, sin ORM.
6. Todos los textos visibles (mensajes de error, comentarios clave, README) van en español.
7. **No inventes reglas de negocio.** Si algo no está en este archivo, pregunta o déjalo como pendiente.

---

## 1. Contexto del proyecto

- Mockup funcional del frontend ya construido: reservas, calendario, prácticas, equipos e inventario, alertas y notificaciones. Los datos hoy son simulados en el navegador.
- Roles del sistema: `docente`, `monitor`, `tecnico` (técnico/administrador) y `coordinacion`.
- Base de datos: **SQLite** (un solo archivo, sin servidor), accedida con el módulo `node:sqlite` de Node.
- Reglas del laboratorio que afectan la base (las usarán los módulos posteriores):
  - Horario de reservas: 6:00 a. m. a 7:00 p. m.
  - Tiempo de montaje entre prácticas: 30 minutos (configurable).
  - El laboratorio responde las solicitudes en máximo 5 días.
  - Las cuentas de docentes las valida la **coordinación del laboratorio**.
  - El número de inventario de un equipo **no es único** (hay equipos que comparten número, o tienen `N/A` o `SM`), por eso cada equipo tiene un `id` interno propio y se controla por cantidad.
  - La métrica de uso de equipos es **por horas de reserva**.

---

## 2. Qué se entrega en este paso

- [ ] Servidor Node (Express) que arranca y responde en `/api`.
- [ ] Conexión a SQLite con las llaves foráneas activadas.
- [ ] Sistema de migraciones y migración `001_base.sql` con **todas** las tablas del proyecto (sección 6).
- [ ] Semillas (datos de ejemplo): usuarios de demostración, los 18 espacios reales y la configuración.
- [ ] Autenticación y usuarios por rol (sección 7).
- [ ] Middlewares comunes: autenticación, permisos por rol, validación, errores.
- [ ] Carpetas vacías (con ruta de relleno) para los módulos de los demás (sección 8).
- [ ] Reloj simulado para la demostración (sección 9).
- [ ] Pruebas mínimas (sección 11) y `backend/README.md`.

## 3. Qué NO se hace en este paso

- Ningún endpoint de reservas, espacios, prácticas, equipos, paquetes, salidas de bienes, notificaciones o estadísticas (solo rutas de relleno que responden 501).
- Ninguna validación de cruces de horarios, aforo, disponibilidad por cantidad o tiempo de montaje.
- Ninguna lógica de alertas ni generación de notificaciones.
- Ni carga de fotos, ni carga masiva, ni generación de PDF, ni envío de correos.
- Ningún cambio en el frontend ni conexión entre front y back.
- Despliegue, Docker, integración continua.

---

## 4. Dependencias y variables de entorno

### Dependencias

| Paquete | Para qué |
| --- | --- |
| `express` | Servidor y rutas (usa la versión estable actual) |
| `cors` | Permitir el origen del frontend en desarrollo |
| `bcryptjs` | Hash de contraseñas (versión en JavaScript puro, sin compilación nativa) |
| `jsonwebtoken` | Tokens de sesión |
| `zod` | Validación de los datos que llegan |

Base de datos: `node:sqlite` (módulo integrado). Pruebas: `node:test` (integrado). Si `node:sqlite` no está disponible en la versión instalada, usa `better-sqlite3` y avisa; **todo acceso a la base debe pasar por `src/db/index.js`** (sección 5), de modo que cambiar de librería sea tocar un solo archivo.

### Variables de entorno (`backend/.env.example`)

```
PORT=3001
DB_PATH=./data/reservas.db
JWT_SECRET=cambia-esto-por-un-texto-largo-y-aleatorio
JWT_EXPIRA_EN=8h
CORS_ORIGEN=http://localhost:5173
```

- `.env` **no se sube a Git**. Se sube solo `.env.example`.
- Usa `node --env-file=.env` para cargar las variables, sin agregar `dotenv`.
- Si `JWT_SECRET` falta o sigue con el valor de ejemplo, el servidor debe avisar al arrancar.

### Scripts de `backend/package.json`

| Script | Qué hace |
| --- | --- |
| `dev` | Arranca el servidor con recarga automática (`node --watch --env-file=.env src/server.js`) |
| `start` | Arranca el servidor sin recarga |
| `db:migrate` | Aplica las migraciones pendientes |
| `db:seed` | Ejecuta las semillas |
| `db:reset` | Borra el archivo `.db`, aplica migraciones y semillas |
| `test` | Ejecuta las pruebas con `node --test` |

### `.gitignore` (dentro de `backend/`)

```
node_modules/
.env
data/*.db
data/*.db-wal
data/*.db-shm
```

Cada integrante tiene **su propia base local**. Lo que se comparte por Git es el esquema (migraciones) y las semillas, no el archivo `.db`.

---

## 5. Estructura de carpetas

```
backend/
├── package.json
├── README.md
├── .env.example
├── .gitignore
├── data/                         # aquí vive el .db (ignorado por Git)
├── tests/
│   └── base.test.js
└── src/
    ├── server.js                 # arranca el servidor
    ├── app.js                    # crea la app Express y monta los módulos
    ├── config.js                 # lee y valida las variables de entorno
    ├── db/
    │   ├── index.js              # ÚNICO punto de acceso a SQLite
    │   ├── migrar.js             # aplica migraciones pendientes
    │   ├── sembrar.js            # ejecuta las semillas en orden
    │   ├── migraciones/
    │   │   └── 001_base.sql
    │   └── semillas/
    │       ├── 01_usuarios.js
    │       ├── 02_espacios.js
    │       └── 03_configuracion.js
    ├── middleware/
    │   ├── autenticar.js
    │   ├── requerirRol.js
    │   ├── validar.js
    │   └── manejarErrores.js
    ├── utils/
    │   ├── errores.js            # clase ApiError
    │   ├── respuestas.js         # ok(res, data, status) y error estándar
    │   ├── ids.js                # nuevoId('res') -> 'res-a1b2c3d4'
    │   └── reloj.js              # ahora(req), ver sección 9
    └── modulos/
        ├── index.js              # registro de módulos: prefijo -> router
        ├── auth/                 # IMPLEMENTADO en este paso
        ├── usuarios/             # IMPLEMENTADO en este paso
        ├── espacios/             # solo rutas de relleno (501)
        ├── practicas/            # solo rutas de relleno (501)
        ├── equipos/              # solo rutas de relleno (501)
        ├── reservas/             # solo rutas de relleno (501)
        ├── salidas-bienes/       # solo rutas de relleno (501)
        ├── notificaciones/       # solo rutas de relleno (501)
        └── estadisticas/         # solo rutas de relleno (501)
```

Cada carpeta de módulo contiene `rutas.js` (el router), y quienes la implementen después agregarán sus archivos de controlador y servicio. **`app.js` recorre `modulos/index.js` y monta cada router en su prefijo**, para que quien agregue un módulo no tenga que editar `app.js` (evita conflictos entre compañeros).

### `src/db/index.js` (reglas)

- Abre el archivo de `DB_PATH` (crea la carpeta `data/` si no existe).
- Al abrir cada conexión ejecuta `PRAGMA foreign_keys = ON;` (en SQLite viene desactivado por defecto) y `PRAGMA journal_mode = WAL;`.
- Expone funciones simples: `obtener(sql, params)` (una fila), `listar(sql, params)` (todas), `ejecutar(sql, params)` (devuelve cambios) y `transaccion(fn)` (BEGIN / COMMIT / ROLLBACK con reversión si `fn` lanza error).
- Usa siempre **consultas con parámetros** (`?`), nunca texto concatenado.
- Ningún otro archivo importa `node:sqlite` directamente.

### `src/db/migrar.js` (reglas)

- Crea la tabla `_migraciones (nombre TEXT PRIMARY KEY, aplicadaEn TEXT NOT NULL)` si no existe.
- Aplica, en orden alfabético, los archivos de `migraciones/` que no estén registrados, cada uno dentro de una transacción.
- No incluyas `PRAGMA foreign_keys` dentro de los archivos `.sql` (no tiene efecto dentro de una transacción; ya se activa en `db/index.js`).
- Convención para quienes continúen: cada cambio al esquema es un **archivo nuevo** numerado (`002_...sql`, `003_...sql`). Nunca se edita una migración ya aplicada.

### `src/db/sembrar.js` (reglas)

- Ejecuta los archivos de `semillas/` en orden. Deben poder correrse más de una vez sin duplicar datos (`INSERT OR IGNORE` o verificación previa).
- `db:reset` sí borra todo y vuelve a empezar.
- Convención para quienes continúen: cada módulo agrega su propio archivo numerado (`04_equipos.js`, `05_practicas.js`, `06_reservas.js`, ...).

---

## 6. Esquema de la base de datos

### 6.1 Convenciones

- Tablas en `snake_case` plural; **columnas en `camelCase`, iguales a los campos que ya usa el frontend** (`horaInicio`, `numeroInventario`, `estadoMontaje`...). Así la API devuelve las filas sin conversión.
- Identificadores `TEXT` con prefijo legible, igual que el front (`res-a1b2c3d4`, `eq-torso`). Se generan con `nuevoId('prefijo')`.
- Fechas de negocio: `'YYYY-MM-DD'`. Horas: `'HH:MM'` con cero a la izquierda (así se pueden comparar como texto).
- Marcas de tiempo de auditoría (`creadoEn`, `actualizadoEn`): ISO 8601 en UTC. Las marcas de tiempo de negocio que dependen del reloj simulado (por ejemplo `creadaEn` de una notificación) las asigna la aplicación con `ahora(req)`.
- Booleanos: `INTEGER` 0 o 1.
- Valores de estado: se restringen con `CHECK` solo cuando el conjunto es estable. Los tipos de notificación **no** llevan `CHECK` (otros módulos pueden agregar tipos); se validan en la aplicación.

### 6.2 Migración `001_base.sql`

Copia este SQL tal cual en `src/db/migraciones/001_base.sql`.

```sql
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
```

### 6.3 Decisiones del esquema (para quienes continúen)

- **Equipos por cantidad.** `numeroInventario` no es único y puede ser `NULL`, `N/A` o `SM`. La disponibilidad **no se guarda**: se calcula como `cantidadTotal − cantidadFueraDeServicio − suma de reserva_equipos.cantidad` en las reservas confirmadas que se cruzan con la franja.
- **Estado de la reserva y asistencia son campos separados.** `estado` (pendiente, confirmada, rechazada, cancelada), `estadoMontaje` (el semáforo) y `asistencia` (asistió o no). Esto reemplaza los valores `usada` y `no_asistio` que `UI-contexto.md` proponía dentro de `estado`.
- **Estados derivados del espacio.** `espacios.estado` solo guarda `disponible` o `mantenimiento`. "Reservado" y "ocupado" se calculan a partir de las reservas.
- **Reservas recurrentes y clonadas.** `serieId` agrupa las reservas de una serie; `reservaOrigenId` indica de cuál se clonó.
- **Contingencia.** `origen = 'manual'` marca las reservas hechas fuera del sistema y registradas después.
- **Métrica de uso.** Las horas de uso salen de `horaFin − horaInicio` de las reservas. Se guardan también `estudiantes` y el conteo de reservas para poder cambiar la métrica.
- **Salidas de bienes.** Una salida pertenece a una reserva y se aprueba por correo en el proceso real (inventarios y vigilancia); aquí solo se guarda su estado. `cantidadDevuelta` por ítem permite saber qué falta devolver.
- **Notificaciones.** Una fila por destinatario, con su propio estado (pendiente, pospuesta, silenciada, revisada, hecha). `claveUnica` evita duplicados (por ejemplo `practica_proxima:res-001:usr-tec-001`).

---

## 7. Autenticación y usuarios (único módulo funcional de este paso)

### 7.1 Reglas

- Inicio de sesión con correo y contraseña. La respuesta incluye un **token JWT** (`sub` = id del usuario, `rol`), que se envía en el encabezado `Authorization: Bearer <token>`.
- Contraseñas: mínimo 8 caracteres, guardadas con `bcryptjs` (nunca se devuelven ni se registran en logs).
- Registro público (`POST /api/auth/registro`): solo para `docente` y `monitor`. La cuenta nace con `estadoCuenta = 'pendiente'` y **no puede iniciar sesión** hasta que la coordinación la apruebe. (Se asume que los monitores se validan igual que los docentes; confirmar con el laboratorio.)
- Las cuentas de `tecnico` y `coordinacion` las crea la coordinación (o la semilla) directamente como `activa`.
- Iniciar sesión con una cuenta no activa devuelve 403 con el código `CUENTA_NO_ACTIVA` y el estado actual.
- El mensaje de credenciales incorrectas es genérico (no revela si el correo existe).
- La coordinación no puede inactivarse a sí misma.

### 7.2 Endpoints

| Método y ruta | Acceso | Qué hace |
| --- | --- | --- |
| `GET /api/salud` | público | Devuelve `{ estado: "ok", hora }`. Sirve para comprobar que el servidor corre. |
| `POST /api/auth/login` | público | Entrada: `{ correo, password }`. Salida: `{ token, usuario }`. |
| `POST /api/auth/registro` | público | Entrada: `{ nombre, correo, password, rol, facultad?, programa?, cargo?, telefono? }` con `rol` = `docente` o `monitor`. Crea la cuenta pendiente. |
| `GET /api/auth/yo` | autenticado | Devuelve el usuario de la sesión. |
| `GET /api/usuarios` | coordinación | Lista usuarios. Filtros opcionales: `rol`, `estadoCuenta`. |
| `GET /api/usuarios/:id` | coordinación, o el propio usuario | Devuelve un usuario. |
| `POST /api/usuarios` | coordinación | Crea una cuenta `activa` de cualquier rol. |
| `PATCH /api/usuarios/:id/estado-cuenta` | coordinación | Entrada: `{ estadoCuenta }` con `activa`, `rechazada` o `inactiva`. |

El objeto `usuario` que devuelve la API **nunca** incluye `passwordHash`:
`{ id, nombre, correo, rol, facultad, programa, cargo, telefono, estadoCuenta }`.

---

## 8. Módulos de relleno (para los siguientes pasos)

Cada uno tiene su carpeta y un `rutas.js` registrado en `modulos/index.js`. Mientras nadie los implemente, **cualquier ruta bajo su prefijo responde 501** con el error estándar (código `NO_IMPLEMENTADO`).

| Prefijo | Carpeta | Responsable futuro | Estado en este paso |
| --- | --- | --- | --- |
| `/api/espacios` | `modulos/espacios` | Persona C | relleno (501) |
| `/api/practicas` | `modulos/practicas` | Persona C | relleno (501) |
| `/api/estadisticas` | `modulos/estadisticas` | Persona C | relleno (501) |
| `/api/reservas` | `modulos/reservas` | Persona B | relleno (501) |
| `/api/equipos` | `modulos/equipos` | Persona D | relleno (501) |
| `/api/salidas-bienes` | `modulos/salidas-bienes` | Persona D | relleno (501) |
| `/api/notificaciones` | `modulos/notificaciones` | Persona A | relleno (501) |

---

## 9. Convenciones de la API

### Formato de respuesta

Éxito:

```json
{ "ok": true, "data": { } }
```

Las listas van en `data` como arreglo. Error:

```json
{ "ok": false, "error": { "codigo": "VALIDACION", "mensaje": "Texto en español", "detalles": [] } }
```

| Código HTTP | `codigo` | Cuándo |
| --- | --- | --- |
| 400 | `VALIDACION` | Datos de entrada inválidos (`detalles` lista los campos) |
| 401 | `NO_AUTENTICADO` | Falta el token, es inválido o venció; o credenciales incorrectas |
| 403 | `SIN_PERMISO` | El rol no puede hacer esto |
| 403 | `CUENTA_NO_ACTIVA` | Cuenta pendiente, rechazada o inactiva |
| 404 | `NO_ENCONTRADO` | El recurso no existe |
| 409 | `CONFLICTO` | Por ejemplo, correo ya registrado |
| 501 | `NO_IMPLEMENTADO` | Módulo de relleno |
| 500 | `ERROR_INTERNO` | Error inesperado (el mensaje no revela detalles internos) |

### Middlewares

- `autenticar`: valida el token, carga el usuario desde la base y exige `estadoCuenta = 'activa'`.
- `requerirRol(...roles)`: exige que el rol del usuario esté en la lista.
- `validar(esquemaZod)`: valida `body`, `query` o `params` y devuelve `VALIDACION` con los detalles.
- `manejarErrores`: último middleware; convierte `ApiError` y errores inesperados al formato estándar. También maneja las rutas no encontradas.

### Reloj simulado

El frontend tiene un reloj simulado para la demostración (base 27/10/2026 06:00 a. m.). Para que el backend pueda respetarlo:

- `utils/reloj.js` exporta `ahora(req)`.
- Si la petición trae el encabezado `X-Reloj-Simulado` con una fecha y hora local en formato `YYYY-MM-DDTHH:MM:SS`, `ahora(req)` devuelve ese valor. Si el formato es inválido, lo ignora.
- Si no trae el encabezado, devuelve la hora real de Colombia (`America/Bogota`) en el mismo formato.
- **Todo cálculo que dependa de la hora actual en los módulos posteriores debe usar `ahora(req)`**, nunca `Date.now()` directo. En este paso solo se crea la utilidad y se usa en `GET /api/salud`.

---

## 10. Semillas del paso 1

### 10.1 Usuarios de demostración (`01_usuarios.js`)

Usa **los mismos nombres de los cuatro perfiles que ya tiene el panel de demostración del frontend** (revísalos en el código y reutilízalos tal cual), uno por rol: técnico, docente, coordinación y monitor. Correos ficticios `@demo.local`. Agrega además un docente con la cuenta **pendiente**, para poder probar la validación por la coordinación.

| id | Rol | Correo | Estado |
| --- | --- | --- | --- |
| `usr-tec-001` | `tecnico` | `tecnico@demo.local` | activa |
| `usr-doc-001` | `docente` (facultad y programa: Medicina) | `docente@demo.local` | activa |
| `usr-coo-001` | `coordinacion` | `coordinacion@demo.local` | activa |
| `usr-mon-001` | `monitor` | `monitor@demo.local` | activa |
| `usr-doc-002` | `docente` (nombre ficticio) | `docente.pendiente@demo.local` | **pendiente** |

Contraseña de desarrollo para todos: `Demo1234!`. **Solo para desarrollo**; se guarda con hash, y el README debe advertir que se cambia antes de cualquier uso real.

### 10.2 Espacios reales (`02_espacios.js`)

Datos de `Aforos_2026.xlsx`, entregado por el laboratorio. El `capacidad` es el aforo máximo de estudiantes. Corrige solo la ortografía de los nombres; conserva el código de aula.

| id | nombre | aula | zona | capacidad | esModulo |
| --- | --- | --- | --- | --- | --- |
| `esp-111-microcirugia` | Microcirugía | 111 | Piso 1 | 8 | 0 |
| `esp-207-m1` | Macrosimulación, módulo 1 | 207 | Piso 2 | 8 | 1 |
| `esp-207-m2` | Macrosimulación, módulo 2 | 207 | Piso 2 | 8 | 1 |
| `esp-207-m3` | Macrosimulación, módulo 3 | 207 | Piso 2 | 8 | 1 |
| `esp-207-m4` | Macrosimulación, módulo 4 | 207 | Piso 2 | 8 | 1 |
| `esp-208-consultorio` | Consultorio | 208 | Piso 2 | 8 | 0 |
| `esp-209-debriefing` | Sala de debriefing | 209 | Piso 2 | 10 | 0 |
| `esp-210-m1` | Maternidad, módulo 1 | 210 | Piso 2 | 8 | 1 |
| `esp-210-m2` | Maternidad, módulo 2 | 210 | Piso 2 | 8 | 1 |
| `esp-210-m3` | Maternidad, módulo 3 | 210 | Piso 2 | 8 | 1 |
| `esp-201-maternidad` | Maternidad, un solo escenario | 201 | Piso 2 | 25 | 0 |
| `esp-307-quirofano` | Quirófano | 307 | Piso 3 | 8 | 0 |
| `esp-307-sectra` | Sectra | 307 | Piso 3 | 10 | 0 |
| `esp-307-laparoscopia` | Laparoscopia | 307 | Piso 3 | 6 | 0 |
| `esp-309-debriefing` | Sala de debriefing | 309 | Piso 3 | 10 | 0 |
| `esp-310-ecografia` | Ecografía | 310 | Piso 3 | 10 | 0 |
| `esp-310-situaciones` | Sala de situaciones | 310 | Piso 3 | 20 | 0 |
| `esp-casa-transmision` | Sala de transmisión | (vacío) | Casa simulada | 35 | 0 |

Puntos por confirmar con el laboratorio (anótalos en el campo `observaciones` del espacio correspondiente, no los resuelvas tú):

- `esp-201-maternidad`: el código 201 puede ser un error de digitación del 210.
- Las aulas 307 y 310 agrupan varios espacios; no se sabe si pueden usarse a la vez.

El front puede tener datos de ejemplo de espacios con otros nombres o ids; **no los modifiques**. La coincidencia entre ambos se resuelve cuando se conecte el front.

### 10.3 Configuración (`03_configuracion.js`)

| clave | valor | descripción |
| --- | --- | --- |
| `tiempoMontajeMin` | `30` | Minutos entre prácticas del mismo espacio para montaje y desmontaje |
| `horaApertura` | `06:00` | Hora desde la que se puede reservar |
| `horaCierre` | `19:00` | Hora hasta la que se puede reservar |
| `diasRespuestaMax` | `5` | Días máximos que tiene el laboratorio para responder una solicitud |

---

## 11. Pruebas mínimas (`tests/base.test.js`)

Con `node:test`. Cada ejecución usa una base temporal (`DB_PATH` apuntando a un archivo temporal), aplica migraciones y semillas, y arranca la app en un puerto libre. Casos:

1. `GET /api/salud` responde `ok`.
2. Login correcto con el técnico semilla devuelve token y usuario sin `passwordHash`.
3. Login con contraseña incorrecta responde 401.
4. Login con la cuenta pendiente responde 403 `CUENTA_NO_ACTIVA`.
5. `GET /api/auth/yo` sin token responde 401, y con token devuelve el usuario.
6. El docente recibe 403 en `GET /api/usuarios`; la coordinación recibe la lista.
7. `POST /api/auth/registro` crea una cuenta pendiente; con rol `tecnico` responde 400.
8. Registrar un correo repetido responde 409.
9. Tras aprobar una cuenta con `PATCH /api/usuarios/:id/estado-cuenta`, esa persona puede iniciar sesión.
10. Una ruta de un módulo de relleno (por ejemplo `GET /api/reservas`, con token) responde 501 `NO_IMPLEMENTADO`.
11. La base creada tiene las 18 filas de `espacios`, y una reserva con `horaFin` menor o igual a `horaInicio` es rechazada por la restricción de la tabla.

---

## 12. README del backend (`backend/README.md`)

Breve, en español, con: requisitos (versión de Node), instalación, cómo crear la base (`npm run db:reset`), cómo arrancar, cómo correr las pruebas, las convenciones de las secciones 5, 6.1 y 9, las cuentas de demostración, y la advertencia sobre las contraseñas de desarrollo.

---

## 13. Criterios de aceptación

- [ ] `npm install` y `npm run db:reset` funcionan desde cero en una carpeta limpia.
- [ ] `npm run dev` arranca el servidor y `GET /api/salud` responde.
- [ ] La base tiene las 17 tablas del esquema y `_migraciones` registra `001_base.sql`.
- [ ] `PRAGMA foreign_keys` está activo en la conexión (borrar un espacio con reservas falla).
- [ ] Hay 5 usuarios, 18 espacios y 4 claves de configuración tras la semilla; correr `db:seed` dos veces no duplica datos.
- [ ] Todos los endpoints de la sección 7.2 cumplen sus permisos y devuelven el formato estándar.
- [ ] Los módulos de relleno responden 501 con `NO_IMPLEMENTADO`.
- [ ] `npm test` pasa los 11 casos.
- [ ] Ningún archivo fuera de `backend/` fue modificado.
- [ ] El `.db`, `.env` y `node_modules` no están en Git.
- [ ] Ningún archivo, aparte de `db/index.js`, importa `node:sqlite`.

### Cómo probar a mano

```bash
curl http://localhost:3001/api/salud

curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"correo":"coordinacion@demo.local","password":"Demo1234!"}'

curl http://localhost:3001/api/usuarios \
  -H "Authorization: Bearer <TOKEN>"

curl http://localhost:3001/api/reservas \
  -H "Authorization: Bearer <TOKEN>"
# esperado: 501 NO_IMPLEMENTADO
```

---

## 14. Qué debes reportar al terminar

1. La versión de Node usada y si `node:sqlite` requirió alguna bandera.
2. La lista de archivos creados.
3. El resultado de `npm test`.
4. Cualquier decisión que tomaste y que no esté en este archivo.
5. Sugerencias para los siguientes pasos (sin implementarlas).

---

## 15. Después de este paso (no implementar ahora)

Cuando esta base esté en la rama principal, las demás personas implementan su módulo, cada una en su rama y solo en su carpeta, con migraciones y semillas propias numeradas. Los cambios a tablas de otro módulo se coordinan con quien las creó. El orden de trabajo y las instrucciones de cada módulo se entregarán en archivos aparte.
