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
| `/api/espacios` | `espacios` | Implementado (ver sección 10) |
| `/api/practicas` | `practicas` | Implementado (ver sección 11) |
| `/api/equipos` | `equipos` | Implementado |
| `/api/reservas` | `reservas` | Implementado: `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `POST /:id/aprobar`, `/rechazar`, `/cancelar`, `/asistencia` y `/montaje` |
| `/api/salidas-bienes` | `salidas-bienes` | Implementado |
| `/api/notificaciones` | `notificaciones` | Implementado |
| `/api/seguimiento` | `seguimiento` | Implementado: estadísticas y agenda (ver sección 12) |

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

4. **Hora actual**:
   - Todo cálculo con la fecha u hora actual usa `ahora()` de `src/utils/reloj.js` (hora real de Colombia), no `Date.now()` directamente.
   - No hay reloj simulado: ninguna petición puede cambiar la hora del servidor. Las pruebas fijan la hora con `fijarRelojDePrueba('AAAA-MM-DDTHH:MM:SS')`, que solo funciona dentro de `node --test`.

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

El instrumental de la práctica (`practica_paquetes`) queda apartado en `reserva_paquetes`: una caja no se puede usar en dos reservas que se cruzan en la misma sesión (409), una caja fuera de servicio no se puede reservar (400) y una caja con piezas faltantes solo genera un aviso. El detalle de la reserva y la agenda del técnico traen `paquetes`.

Si la práctica es "Otro" (opción del catálogo de IQ y APH), `practicaTexto` es obligatorio. Si el espacio no es uno de los de la práctica (`practica_espacios`) se agrega un aviso; un módulo cuenta como permitido cuando la práctica admite su aula completa.

Pendiente: la regla de silencio de maternidad/UCI (no hay datos de ruido).

---

## 10. Espacios

22 espacios: los 18 de `Aforos_2026.xlsx`, el **aula completa** de 207 y de 210 (`esp-207-completa`, `esp-210-completa`; reservarla bloquea sus módulos y viceversa) y dos lugares **externos** del histórico (`esp-aulas-facultad`, `esp-ceaph`), donde el laboratorio solo presta equipos. Cada espacio trae `clase`: `aula_completa`, `modulo` o `sala`.

| Método y ruta | Quién | Qué hace |
| --- | --- | --- |
| `GET /api/espacios` | todos | Lista. Filtros: `zona`, `aula`, `estado`, `tipo` (`laboratorio`/`externo`), `capacidadMin`, `buscar`. |
| `GET /api/espacios/arbol` | todos | Agrupados por zona y aula. |
| `GET /api/espacios/disponibles` | todos | `fecha`, `horaInicio`, `horaFin`, opcionales `estudiantes`, `practicaId`, `tipo`. Cada espacio con `libre`, `motivo`, `aforoSuficiente` y `permitidoParaPractica`; primero los libres y permitidos. |
| `GET /api/espacios/:id` | todos | Detalle con las prácticas que se hacen allí y los equipos ubicados. |
| `GET /api/espacios/:id/ocupacion?fecha=` | todos | Ocupaciones del día (incluye aula completa/módulos) y franjas libres ya descontando los 15 min de montaje. |
| `POST /api/espacios` | coordinación | Crea un espacio. |
| `PATCH /api/espacios/:id` | técnico, coordinación | Aforo, estado (`mantenimiento`), descripción, etc. Al pasar a mantenimiento devuelve `reservasAfectadas` (no cancela nada). |

## 11. Prácticas

Catálogo completo de `Prácticas_Simulación.xlsx` (141, ids `pr-<iq|aph|med|pos>-<nombre>`) más 8 **estandarizadas** del curso Paciente Crítico con estaciones, espacios, equipos del inventario real (con `estudiantesPorUnidad`), paquetes e insumos: `pr-001` a `pr-005` (las mismas del front) y `pr-006` Pediatría, `pr-007` Urgencias médicas y `pr-008` Evaluación final. Las tablas nuevas son `practica_estaciones`, `practica_espacios` y `practica_insumos` (instrumental e insumos que no están en el inventario y no bloquean la reserva).

| Método y ruta | Quién | Qué hace |
| --- | --- | --- |
| `GET /api/practicas` | todos | Solo activas por defecto (`activa=false` o `todas`). Filtros: `categoria`, `programa`, `area`, `estandarizada`, `espacioId`, `semestre`, `buscar`. |
| `GET /api/practicas/categorias` | todos | Categorías del catálogo con totales. |
| `GET /api/practicas/:id` | todos | Detalle con estaciones, espacios, equipos, paquetes, insumos y semestres. |
| `GET /api/practicas/:id/recursos?estudiantes=` | todos | Unidades necesarias de cada equipo e insumo. Con `fecha`, `horaInicio` y `horaFin` dice cuántas quedan libres y cuáles faltan. |
| `POST /api/practicas` | técnico, coordinación | Crea (con listas opcionales). |
| `PATCH /api/practicas/:id` | técnico, coordinación | Edita; cada lista que se envía reemplaza la anterior. `{ activa: false }` la retira del catálogo. |

## 12. Seguimiento y estadísticas

Técnico y coordinación. Todo se calcula **por sesión** (cada fecha de una recurrente cuenta aparte) y la métrica de uso es **por horas de reserva** (tarea #7). Rango por defecto: el mes actual (`desde`, `hasta`).

| Ruta | Qué devuelve |
| --- | --- |
| `GET /api/seguimiento/resumen` | Reservas, sesiones por estado, horas reservadas y efectivas, estudiantes, asistencia (asistió, no asistió, sin registro, tasa de ausentismo), por afiliación y por origen. |
| `GET /api/seguimiento/espacios` | Horas por espacio y ocupación sobre las horas de atención (lunes a sábado). |
| `GET /api/seguimiento/equipos` | Horas por equipo y `unidadesHora` (horas × unidades). `limite`. |
| `GET /api/seguimiento/practicas` | Prácticas más reservadas. `limite`. |
| `GET /api/seguimiento/ausentismo` | Tasa de "no asistió" por `agruparPor` = `docente`, `programa` o `practica`. |
| `GET /api/seguimiento/agenda?fecha=` | Sesiones del día con espacios, equipos, insumos calculados y estado de montaje. |

`GET /api/equipos/:id/uso` y `/api/equipos/mas-usados` también cuentan por sesión.

## 13. Inventario real e histórico

**Inventario.** La semilla `04_equipos.js` carga el inventario real (`src/db/datos/inventario_laboratorio.json`, 108 filas del Excel del laboratorio) agrupado en **37 tipos** de equipo (`Torso RCP adulto` × 8, `Carro de paro` × 3, ...). Cada número de inventario queda como **placa** en la tabla `equipo_placas` (con el kit cuando el número tiene sufijo, como `157739-1` a `-5` del SimMan 3G). Ya no hay equipos de demostración.

- `GET /api/equipos/:id` trae `placas`; la búsqueda `q` encuentra el tipo por número de placa.
- La carga masiva reconoce como existente un número que ya es placa, así que volver a subir el Excel no duplica.
- En una salida de bienes de un tipo con varias unidades, el número de inventario por defecto son las primeras placas (el técnico lo puede corregir).
- Lo que piden los formatos de práctica y **no está en el inventario entregado** (BVM, collares, férulas, pelvis, Megacode Junior, aspiradores, ...) queda en `practica_insumos` con categoría `equipo`: sale en la lista de chequeo pero no bloquea la reserva. Cuando el laboratorio entregue el inventario completo, se agregan como equipos y se pasan a `practica_equipos`.

**Histórico de reservas (opcional).**

```bash
npm run db:historico
```

Carga `src/db/datos/historico_abril_2026.json` (306 filas) como reservas `origen = 'manual'` a nombre de la cuenta inactiva `usr-historico` (el docente real queda en `aNombreDe`), para que las estadísticas tengan datos. Omite las filas sin horario, con hora final anterior a la inicial y las salidas de equipos fuera de la Facultad. El módulo de 207/210 se toma de la observación ("modulo medio", "primer y ultimo modulo", ...). Es idempotente.

Los JSON se generaron de los archivos `03`, `04` y `07` que entregó el laboratorio. Si ya tenías una base local de antes, corre `npm run db:reset` para cambiar los equipos de demostración por los reales.
