# Backend — Laboratorio de Simulación Médica (UdeA)

Base del backend para el sistema de reservas y gestión del Laboratorio de Simulación Médica de la Facultad de Medicina, Universidad de Antioquia.

---

## 1. Requisitos

- **Node.js**: Versión `>= 22.5.0` (Probado y verificado en Node **v24.22.0**).
  - Utiliza el módulo nativo `node:sqlite` (`DatabaseSync`), sin necesidad de compiladores C++ ni librerías nativas externas.
  - No requiere Docker ni bases de datos externas (usa SQLite con WAL y llaves foráneas habilitadas).

---

## 2. Instalación

1. Entra en la carpeta `backend`:
   ```bash
   cd backend
   ```
2. Instala las dependencias:
   ```bash
   npm install
   ```
3. Copia el archivo de variables de entorno:
   ```bash
   cp .env.example .env
   # En Windows PowerShell:
   Copy-Item .env.example .env
   ```

---

## 3. Base de datos y Semillas

- **Crear y sembrar la base de datos desde cero**:
  ```bash
  npm run db:reset
  ```
  *(Borra `./data/reservas.db` si existe, aplica la migración `001_base.sql` y siembra usuarios, espacios y configuración).*

- **Solo aplicar migraciones pendientes**:
  ```bash
  npm run db:migrate
  ```

- **Solo correr semillas** (idempotente):
  ```bash
  npm run db:seed
  ```

---

## 4. Ejecución

- **Modo desarrollo (con recarga automática)**:
  ```bash
  npm run dev
  ```
- **Modo normal**:
  ```bash
  npm start
  ```
  El servidor escuchará en `http://localhost:3001` (o el puerto configurado en `.env`).
  Puedes verificar su funcionamiento en `GET http://localhost:3001/api/salud`.

---

## 5. Pruebas

Ejecuta la suite de pruebas unitarias y de integración construida con el runner nativo `node:test`:
```bash
npm test
```
Todas las pruebas corren en una base de datos temporal aislada en memoria/tmp.

---

## 6. Cuentas de demostración

| Rol | Correo | Contraseña de desarrollo | Estado de la cuenta |
|---|---|---|---|
| **Técnico** | `tecnico@demo.local` | `Demo1234!` | Activa |
| **Docente** | `docente@demo.local` | `Demo1234!` | Activa |
| **Coordinación** | `coordinacion@demo.local` | `Demo1234!` | Activa |
| **Docente pendiente** | `docente.pendiente@demo.local` | `Demo1234!` | **Pendiente** (para probar validación) |

> ⚠️ **ADVERTENCIA DE SEGURIDAD**: Las contraseñas de desarrollo (`Demo1234!`) y el valor predeterminado de `JWT_SECRET` son exclusivamente para entornos locales de desarrollo y pruebas. Deben cambiarse obligatoriamente antes de cualquier despliegue a producción.

---

## 7. Matriz de permisos

| Acción | Docente | Técnico | Coordinación |
| --- | --- | --- | --- |
| Crear, editar y cancelar **sus** reservas | sí | no | no |
| Crear, editar, aprobar, rechazar y cancelar reservas de cualquier docente (lo que crea queda `confirmada`) | no | no | **sí** |
| Ver reservas | solo las suyas | todas | todas |
| Aprobar o rechazar reservas | no | **sí** | **sí** |
| Cambiar estado de montaje y registrar asistencia | no | **sí** | **sí** |
| Inventario, instrumental y salidas de bienes (gestión y visto bueno) | no | **sí** | solo lectura |
| Notificaciones operativas (por autorizar, práctica próxima, montaje, préstamos) | no | **sí** | no |
| Notificaciones de **sus** reservas y salidas | **sí** | no | no |
| Administrar usuarios y validar cuentas | no | no | **sí** |

---

## 8. Módulos registrados

| Prefijo | Módulo | Estado |
| --- | --- | --- |
| `/api/auth` | `auth` | Implementado |
| `/api/usuarios` | `usuarios` | Implementado |
| `/api/espacios` | `espacios` | Pendiente (501) |
| `/api/practicas` | `practicas` | Pendiente (501) |
| `/api/equipos` | `equipos` | Pendiente (501) |
| `/api/reservas` | `reservas` | Implementado: `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `POST /:id/aprobar`, `/rechazar`, `/cancelar`, `/asistencia` y `/montaje` |
| `/api/salidas-bienes` | `salidas-bienes` | Pendiente (501) |
| `/api/notificaciones` | `notificaciones` | Implementado |
| `/api/seguimiento` | `seguimiento` | Pendiente (501) |

---

## 9. Convenciones para los siguientes pasos

1. **Acceso a la base de datos**:
   - Todo acceso pasa **únicamente** por `src/db/index.js` (`obtener`, `listar`, `ejecutar`, `transaccion`).
   - Siempre utiliza consultas parametrizadas con `?`. Nunca concatenes valores en strings SQL.

2. **Migraciones**:
   - Cada cambio al esquema de la base de datos debe ser un archivo nuevo numerado en `src/db/migraciones/` (ej. `002_equipos.sql`).
   - **Nunca** edites una migración ya aplicada.

3. **Módulos**:
   - Cada módulo reside en `src/modulos/<nombre-modulo>/` con su propio `rutas.js`.
   - `src/modulos/index.js` monta los routers automáticamente bajo el prefijo `/api/<nombre-modulo>`.
   - Los módulos pendientes de implementar responden con `501 NO_IMPLEMENTADO`.

4. **Reloj simulado**:
   - Para soportar la demostración del laboratorio, cualquier cálculo dependiente de la fecha/hora actual debe invocar a `ahora(req)` de `src/utils/reloj.js`, en lugar de llamar a `Date.now()` directamente.

5. **Formato de Respuestas**:
   - Éxito: `{ "ok": true, "data": { ... } }`
   - Error: `{ "ok": false, "error": { "codigo": "...", "mensaje": "...", "detalles": [] } }`

---

## 9. Reservas

Cada reserva tiene una **sesión** por fecha (`reserva_sesiones`). El estado, la asistencia y el montaje se guardan por sesión; si una sesión no tiene estado propio hereda el general de la reserva. Las acciones aprobar, rechazar y cancelar aceptan `fecha` para actuar sobre una sola sesión; asistencia y montaje la exigen en reservas recurrentes.

| Método y ruta | Quién | Qué hace |
| --- | --- | --- |
| `GET /api/reservas` | todos | Lista (el docente solo ve las suyas). Filtros: `estado`, `fecha`, `desde`, `hasta`, `espacioId`, `docenteId`, `practicaId`. |
| `GET /api/reservas/:id` | dueño, técnico, coordinación | Detalle con sesiones, equipos e historial. |
| `POST /api/reservas` | docente, coordinación | Crea. La del docente queda `pendiente`; la de coordinación (a nombre de un docente con `docenteId`) queda `confirmada`. |
| `PATCH /api/reservas/:id` | docente dueño, coordinación | Edita en el lugar. Si estaba `confirmada` y cambia un campo crítico (fechas, horario, espacio, módulos unidos, práctica o `excedeMaximo` pasando a verdadero) vuelve a `pendiente`, salvo que edite coordinación. |
| `POST /api/reservas/:id/aprobar` | técnico, coordinación | `observacionTecnico`, `informarFaltantes`, `fecha`. No se bloquea por equipos faltantes; sí por salidas de bienes sin autorizar. |
| `POST /api/reservas/:id/rechazar` | técnico, coordinación | `motivo` obligatorio, `observacionTecnico`, `fecha`. |
| `POST /api/reservas/:id/cancelar` | docente dueño, técnico, coordinación | `motivo` obligatorio, `fecha`. Si todas las sesiones quedan canceladas, la reserva queda cancelada. |
| `POST /api/reservas/:id/asistencia` | técnico, coordinación | `{ asistencia, fecha? }`. `no_asistio` libera el espacio y los equipos solo en esa fecha. |
| `POST /api/reservas/:id/montaje` | técnico, coordinación | `{ estadoMontaje, fecha? }`. |

Reglas de negocio: montaje fijo de 15 min; el aforo es solo un aviso; módulos unidos solo del mismo aula; el cupo estándar de la práctica se puede superar hasta 60 estudiantes con una justificación de 15 a 500 caracteres; si se excede el cupo y faltan equipos no se bloquea (queda en `faltantesEquipos`), pero dentro del cupo faltar equipos es error; las estaciones son informativas (1 a 10) y no multiplican los equipos; reservar un aula completa bloquea sus módulos y viceversa.

Pendiente: la regla de silencio de maternidad/UCI (no hay datos de ruido) y la semilla de prácticas con `practica_equipos.estudiantesPorUnidad`.
