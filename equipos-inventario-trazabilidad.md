# Equipos, inventario y trazabilidad (ítems 2 y 5)

Contexto para el agente de código (Antigravity). Documento del 9/11/2026, para la demostración del 10/11/2026.

Este archivo cubre:

- **Ítem 2 del PDF de tareas: Gestión de inventario y equipos**, completado con la información que entregó el laboratorio el 9/11/2026.
- **Ítem 5 del PDF de tareas: Gestión interna y trazabilidad** (estado de montaje, asistencia y PDF de salida de equipos).

El ítem 4 (alertas y notificaciones) **ya está construido**; se resume en la sección 1 porque estas nuevas funciones deben conectarse con él. Los ítems 1 y 3 los hicieron otras personas del equipo.

---

## 0. Reglas para no romper lo que ya existe

La demostración muestra los cambios solicitados sobre el proyecto actual. **No se rediseña nada; se extiende.**

1. **Antes de escribir código, revisa el repositorio.** Lo que describe este archivo sale de documentos (`UI-contexto.md` y el resumen del ítem 4), no del código real. Si algo difiere, manda lo que haya en el código.
2. Lee `UI-contexto.md` (colores, tipografía, estructura y formas de datos) y reutiliza `tokens.css`, el `Layout`, los componentes compartidos (`Tarjeta`, `Boton`, `EtiquetaEstado`, `Tabla`, `Modal`, `Alerta`, `CampoFormulario`) y los contextos existentes (`AppContext`, `NotificacionesContext`).
3. **No renombres, muevas ni borres** archivos, rutas, componentes ni campos de datos existentes. Todo campo nuevo es **opcional** y debe tener un valor por defecto, para que las pantallas de los demás ítems sigan funcionando.
4. Si un componente compartido necesita un cambio, que sea mínimo, y déjalo anotado al final de tu respuesta.
5. Trabaja en una rama nueva (por ejemplo `feature_equipos_trazabilidad`), sin tocar la rama de las demás personas.
6. Sigue siendo un **mockup solo de front-end**: sin backend, con datos simulados y persistencia en `localStorage` o en el contexto compartido.
7. Todo cálculo con tiempo usa el **reloj simulado** que ya existe en `NotificacionesContext` (no `Date.now()` directo).
8. Al terminar, ejecuta `npm run build` y recorre el flujo completo.

---

## 1. Estado actual del proyecto

### 1.1 Proyecto y estructura documentada

Mockup funcional de la aplicación de reservas del Laboratorio de Simulación (Universidad de Antioquia, Facultad de Medicina): React + Vite, identidad visual institucional con verde oscuro `#026937` como color primario. Roles: docente, monitor, técnico/administrador y coordinación.

Estructura documentada (puede haber cambiado):

```
src/
├── components/        # compartidos + components/alertas/*
├── context/           # AppContext.jsx, NotificacionesContext.jsx
├── data/              # espacios, reservas, practicas, equipos, paquetes, notificaciones
├── pages/             # Tablero, Calendario, Reservar, Practicas, Equipos
├── styles/            # tokens.css, global.css
└── utils/             # estado.js, alertas.js
```

### 1.2 Ítem 4 ya construido (alertas y notificaciones)

Rama: `feature_notificaciones`. Validado con `npm run build`.

| Pieza | Archivos | Qué hace |
| --- | --- | --- |
| Banner superior | `components/alertas/BannerAlertas` | Franja fija con la alerta más urgente; sin "X"; se quita con "Marcar como revisada" o "Hecho"; permite posponer (10 min, 30 min, 1 h) y silenciar. |
| Campana y panel | `CampanaNotificaciones`, `PanelNotificaciones` | Contador en la cabecera e historial con pestañas (Todas, Pendientes, Revisadas/Hechas). |
| Correo simulado | `CorreoSimulado` | Modal con vista previa del correo institucional al aprobar, rechazar o cancelar una reserva. |
| Alarmas del técnico | `utils/alertas.js` | Práctica próxima (1 h y 30 min), montaje pendiente, préstamos por vencer y vencidos. Al pulsar "Hecho" en un préstamo se registra la devolución. |
| Panel de demostración | `PanelDemo` | Reloj simulado (+15 min, +30 min, +1 h, +1 día; base 27/10/2026 06:00 a. m.), cambio rápido de perfil y botones para aprobar, rechazar y cancelar. |
| Estado y persistencia | `context/NotificacionesContext.jsx`, `data/notificaciones.js` | Estado de alertas con `localStorage`. |

Puntos de integración que ya existen:

- `AppContext.jsx` emite el evento `reserva-estado-cambiado` al aprobar, rechazar o cancelar.
- `App.jsx` envuelve la app con `NotificacionesProvider`.
- `Layout.jsx` incluye la campana, el banner, el modal de correo y el panel de demostración.

Perfiles de demostración: Técnico (Santiago Ruiz), Docente (Dra. Carmen Salazar), Coordinación (Adrian Gil) y Monitor (Andrés Gómez).

---

## 2. Respuestas del laboratorio (Tareas.xlsx, 9/11/2026)

| # | Tarea | Respuesta del laboratorio | Qué implica para el mockup |
| --- | --- | --- | --- |
| 1 | Formato de carga masiva de inventario | "Se remite Excel" (`Inventario_simulacion.xlsx`) | Ver 3.2. El formato tiene solo 3 columnas y no trae filas. |
| 2 | Inventario real y actualizado | "Se está preparando el archivo separando los equipos" (el texto termina ahí) | **Pendiente.** Usar datos simulados con cantidades. |
| 3 | Subdivisión de espacios y capacidades | "Se remite Excel" (`Aforos_2026.xlsx`) | Ver 3.1. Trae espacios, módulos y aforo; **no** trae qué práctica va en cada espacio. |
| 4 | Formato físico de salida de equipos | "Se remite archivo" (`Salida_equipos_semillero_posgrados_parque_de_la_vida.xlsx`) | Ver 3.3. Es un formato ya diligenciado, no una plantilla en blanco. |
| 5 | Mapeo de prácticas por semestre | "Se está preparando el archivo" | **Pendiente.** No implementar reglas reales; dejar el punto de extensión. |
| 7 | Métrica de uso de equipos | **Por hora de reserva** | El indicador de uso se calcula en horas. Se siguen guardando también las veces y los estudiantes. |
| 8 | Tiempo de montaje entre prácticas | **30 minutos para montaje y desmontaje de equipos** | Parámetro configurable, 30 min por defecto. Ver "puntos por confirmar". |
| 9 | Validación de docentes | La valida la **coordinación del laboratorio** | Proceso interno; no exige pantalla nueva (ver prioridad P2). |
| 10 | Gestión de préstamos de equipos | Por correo: se envía el formato a **inventarios y vigilancia**; cuando ellos aprueban, se confirma al docente | Define el flujo de la salida de bienes (sección 4.B.3). |
| 11 | Probar el flujo de reservas recurrentes | Sin respuesta | Validación del laboratorio; no hay desarrollo nuevo. |
| — | Consulta del laboratorio | "Backup por contingencias: si hay problemas con el sistema, cómo se hace la reserva manual" | Pregunta abierta. Ver prioridad P2. |

La numeración del Excel salta del 5 al 7; no hay ítem 6.

---

## 3. Datos recibidos

### 3.1 Espacios y aforos (Aforos_2026.xlsx)

18 espacios reservables, agrupados por piso. El **aforo** es el máximo de estudiantes por espacio o módulo; úsalo como el campo de capacidad que pide el ítem 1.

| Piso | Aula (código) | Espacio / módulo | Aforo |
| --- | --- | --- | --- |
| 1 | 111 | Microcirugía | 8 |
| 2 | 207 | Macrosimulación, módulo 1 | 8 |
| 2 | 207 | Macrosimulación, módulo 2 | 8 |
| 2 | 207 | Macrosimulación, módulo 3 | 8 |
| 2 | 207 | Macrosimulación, módulo 4 | 8 |
| 2 | 208 | Consultorio | 8 |
| 2 | 209 | Sala de debriefing | 10 |
| 2 | 210 | Maternidad, módulo 1 | 8 |
| 2 | 210 | Maternidad, módulo 2 | 8 |
| 2 | 210 | Maternidad, módulo 3 | 8 |
| 2 | 201 | Maternidad, un solo escenario | 25 |
| 3 | 307 | Quirófano | 8 |
| 3 | 307 | Sectra | 10 |
| 3 | 307 | Laparoscopia | 6 |
| 3 | 309 | Sala de debriefing | 10 |
| 3 | 310 | Ecografía | 10 |
| 3 | 310 | Sala de situaciones | 20 |
| Casa simulada | — | Sala de transmisión | 35 |

Notas:

- Los nombres vienen con errores de ortografía ("debrifing", "Macrosimulacion"); en la interfaz se pueden normalizar (acentos, "debriefing"). Conserva el código de aula.
- "Maternidad (201), un solo escenario" tiene código 201, mientras que los módulos de maternidad son del 210. Puede ser un error de digitación; trátalo como un espacio aparte y márcalo para confirmar.
- Las aulas 207, 210, 307 y 310 agrupan varios espacios. El archivo no dice si se pueden usar a la vez; por ahora, cada fila es un espacio reservable independiente.
- **No** indica qué práctica se puede hacer en cada espacio (la tarea 3 lo pedía).

Si el módulo de espacios (ítem 1) ya admite módulos y capacidad, **solo reemplaza los datos de ejemplo por esta lista**. Si no los admite, no lo implementes tú: avisa.

### 3.2 Formato de carga masiva (Inventario_simulacion.xlsx)

Plantilla titulada "Carga masiva inventario", **vacía** (sin filas de ejemplo), con tres columnas:

| Columna | Nombre | Uso propuesto |
| --- | --- | --- |
| A | Número de inventario | `numeroInventario` (texto, opcional, puede repetirse) |
| B | Nombre del equipo | `nombre` (genérico, por ejemplo "Torso") |
| C | Descripción | `descripcion` |

Diferencias con lo que se había pedido:

- Faltan `cantidad`, tipo de uso, serial y ubicación habitual, que la tarea 1 sugería incluir.
- El número de inventario **no puede ser la llave única**. El formato de salida de bienes (3.3) lo confirma: aparece como número, como `N/A` y como `SM`. Por eso cada equipo necesita un `id` interno propio.

Regla propuesta para la carga (mientras el laboratorio no agregue columnas): agrupar filas con el mismo nombre normalizado y el mismo número de inventario en **un solo equipo** con `cantidad` igual al número de filas. Si el laboratorio agrega una columna "Cantidad", esa tiene prioridad.

### 3.3 Formato de salida de bienes (código VA-SL-FO-010, versión 01)

El archivo recibido es un formato **ya diligenciado**: la salida de unos equipos del semillero al "Parque de la vida" (autorización el 6/11/2026, devolución el 7/11/2026). Pertenece a la División de Servicios Logísticos y se titula "Autorización salida de bienes propiedad de la Universidad". Trae el escudo de la Universidad como imagen (usa esa imagen del archivo; no la redibujes).

**Importante:** el ejemplo contiene nombres, teléfonos y correos reales de personas. **No los copies al código ni al PDF.** Usa datos ficticios.

Campos del formato, en orden:

| Bloque | Campos |
| --- | --- |
| Encabezado | Título, "División de Servicios Logísticos" y código al pie (`VA-SL-FO-010, Versión:01`) |
| Dependencia autorizada | Dependencia responsable (en el ejemplo, "Facultad de Medicina"); fecha de autorización (día, mes, año) |
| Persona que autoriza en la dependencia | Nombre, cargo (en el ejemplo, técnico de laboratorio), teléfono, correo institucional |
| Persona autorizada a sacar el bien | Nombre, cargo, teléfono, correo institucional |
| Relación de elementos | Una fila por elemento: cantidad, descripción breve, número de inventario |
| Destino u objeto de la salida | Texto libre |
| Fecha de devolución | Día, mes, año |
| Observaciones | Texto libre |

Ejemplos de elementos del formato (sirven como datos simulados):

| Cantidad | Descripción | Número de inventario |
| --- | --- | --- |
| 1 | Bolso con tallímetro, infantómetro, cinta métrica y pesa de pie | N/A |
| 1 | Torso lactante-bebé RCP semillero | SM |
| 1 | Camilla | (numérico) |

---

## 4. Qué hay que construir

### 4.A Equipos e inventario (ítem 2)

Primero revisa qué parte ya existe en `pages/Equipos.jsx` y `data/equipos.js`, y completa lo que falte.

**A.1 Identificador y control por cantidad**

- Cada equipo tiene un `id` interno único. El número de inventario es solo un dato más, opcional y repetible.
- Un equipo puede controlarse **por unidad** (cada pieza con su serial) o **por cantidad** (por ejemplo "Torso", total 6).
- Para los equipos por cantidad, la vista muestra total, disponibles, reservados y fuera de servicio.
- Disponibles en una franja horaria = total − fuera de servicio − suma de lo reservado en reservas que se cruzan con esa franja.
- En el formulario de reservas, el equipo se pide con cantidad. Valida que no se pida más de lo disponible.

**A.2 Carga masiva simulada**

- Botón "Carga masiva" en la pantalla de equipos.
- Permite subir `.xlsx` o `.csv` con las 3 columnas de 3.2. Si hace falta, agrega una dependencia ligera (`xlsx` o `papaparse`); si no, acepta solo CSV.
- Botón "Descargar plantilla" que genera el archivo de 3 columnas.
- Botón "Cargar archivo de ejemplo", porque la plantilla del laboratorio viene vacía.
- Antes de confirmar, muestra una **vista previa** con validaciones: nombre vacío, filas repetidas (se agrupan según 3.2) y número de inventario no numérico (`N/A`, `SM`, se acepta como texto).
- Al confirmar, los equipos se agregan al inventario simulado.

**A.3 Fotografía del equipo**

El flujo definitivo lo decide el laboratorio (la carga masiva sería sin foto, y luego se actualiza una por una). Para el mockup:

- Campo `fotoUrl` opcional, con una imagen genérica o un icono cuando no hay foto.
- En el detalle del equipo, botón "Cambiar foto" que muestra una vista previa. Redimensiona la imagen (por ejemplo a 300 px de ancho) antes de guardarla en `localStorage`, para no pasar su límite de tamaño.

**A.4 Métrica de uso en horas**

- El uso de un equipo se calcula en **horas de reserva** (hora fin − hora inicio), contando las reservas confirmadas.
- Guarda además el número de usos y de estudiantes por reserva, para que el laboratorio pueda cambiar de métrica.
- "Equipos más usados" en el tablero y en la pantalla de equipos se ordena por horas y muestra la unidad ("h").
- Opcional: mostrar aparte las horas efectivas (sin las reservas en las que el docente no asistió; ver 4.B.2).

### 4.B Gestión interna y trazabilidad (ítem 5, perfil técnico/administrador)

**B.1 Estado de montaje con semáforo**

El técnico cambia el estado de una reserva confirmada entre cuatro valores:

| Estado | Valor interno | Color sugerido |
| --- | --- | --- |
| Pendiente de montaje | `pendiente_montaje` | rojo `#ef434d` |
| En montaje | `en_montaje` | naranja `#f9a12c` |
| Montaje terminado | `montaje_terminado` | verde `#43b649` |
| Desmontado | `desmontado` | gris neutro (`--texto-suave`) |

- Una reserva nueva confirmada empieza en `pendiente_montaje`.
- Los estados avanzan en orden. Permite retroceder un paso para corregir errores.
- Se ve en el **calendario** y en el detalle de la reserva. Para no chocar con los colores de estado del espacio (disponible, reservado, ocupado), muéstralo como **punto o etiqueta con texto e icono** dentro del bloque de la reserva, sin pintar el bloque entero.
- Filtro rápido "Montajes pendientes hoy" para el técnico.
- Solo el técnico/administrador (y coordinación) puede cambiarlo; el docente lo ve en modo lectura.

**B.2 Registro de asistencia**

- En el detalle de la reserva, un control para el técnico: **"Asistió" / "No asistió"**.
- Se habilita cuando la hora de inicio ya pasó según el reloj simulado. Debe poder corregirse.
- Si se marca **"No asistió"**, el espacio queda liberado: en el calendario el bloque aparece como "Liberado, no asistió" y el horario puede reservarse de nuevo.
- Estadísticas de ausentismo en el tablero: porcentaje del mes y ranking por docente o programa (con datos simulados).

**B.3 Formato de salida de equipos en PDF**

- En una reserva que incluya equipos para llevar fuera de la facultad, botón **"Generar solicitud de salida"**. Carga el formulario con los datos de la reserva.
- Replica el formato de 3.3 (mismos bloques, orden y código `VA-SL-FO-010, Versión:01`) y se descarga como **PDF**. Hazlo en el navegador con una librería ligera (`jsPDF` o `pdf-lib`).
- Precarga: fecha de autorización (reloj simulado), persona que autoriza (el técnico en sesión), persona autorizada (docente de la reserva), elementos (con cantidad, descripción y número de inventario, `N/A` si no tiene), destino y fecha de devolución (se piden al generar) y observaciones.
- Todos los campos quedan editables antes de generar. Usa **datos ficticios** para teléfonos y correos.
- **Flujo según el laboratorio** (tarea 10): el formato se envía por correo a inventarios y vigilancia, y cuando ellos aprueban se confirma al docente. En el mockup, la salida tiene estados: `borrador` → `enviada` → `aprobada` o `rechazada`.
  - "Enviar" abre una vista previa del correo simulado (reutiliza `CorreoSimulado`).
  - Un botón del panel de demostración simula la respuesta de inventarios y vigilancia.
  - Mientras la salida no esté aprobada, la reserva **no puede aprobarse** (regla de la reunión inicial con el laboratorio).

### 4.C Datos de espacios

Carga los 18 espacios de 3.1 si el módulo de espacios lo permite (ver la nota de esa sección).

---

## 5. Integración con las alertas (ítem 4)

Reutiliza lo que existe; no crees estructuras paralelas.

| Evento nuevo | Efecto en alertas |
| --- | --- |
| El técnico pasa la reserva a `montaje_terminado` o `desmontado` | La alerta "montaje pendiente" de esa reserva queda como hecha. |
| El técnico pulsa "Hecho" en la alerta "montaje pendiente" | La reserva pasa a `montaje_terminado`. |
| Se marca "No asistió" | Se cierran las alertas pendientes de esa reserva (práctica próxima y montaje). |
| Se crea una salida de bienes con fecha de devolución | Alimenta las alertas "préstamo por vencer" y "préstamo vencido", con la misma fuente de datos que ya usa `utils/alertas.js`. |
| Se registra la devolución de un equipo | Se resuelve la alerta de préstamo (ya funciona; verifica que siga funcionando). |
| Se aprueba o rechaza la salida de bienes | Genera notificación al docente (tipo nuevo, con el mismo patrón de correo simulado). |

---

## 6. Campos nuevos (todos opcionales)

Adáptalos a los nombres que ya existan en el código.

```js
// equipos
{
  id: "eq-torso-adulto",          // id interno único
  nombre: "Torso",                // nombre genérico
  numeroInventario: null,         // string | null; puede repetirse, "N/A" o "SM"
  descripcion: "",
  control: "cantidad",            // "unidad" | "cantidad"
  cantidadTotal: 6,
  cantidadFueraDeServicio: 0,
  serial: null,                   // solo para control por unidad
  fotoUrl: null
}

// espacios
{ id: "esp-207-m1", nombre: "Macrosimulación, módulo 1", aula: "207", piso: 2, esModulo: true, capacidad: 8 }

// reservas
{
  // ...campos existentes
  equipos: [{ equipoId: "eq-torso-adulto", cantidad: 2 }],
  estadoMontaje: "pendiente_montaje",   // pendiente_montaje | en_montaje | montaje_terminado | desmontado
  asistencia: null,                      // null | "asistio" | "no_asistio"
  salidaBienes: null                     // null | { id, estado, destino, fechaSalida, fechaRegreso, observaciones, items: [...] }
}
```

Constante de configuración: `TIEMPO_MONTAJE_MIN = 30`.

---

## 7. Prioridades para la demostración de mañana

| Prioridad | Qué | Por qué |
| --- | --- | --- |
| **P0** | B.1 Estado de montaje con semáforo en el calendario | Es lo más visual y responde directo al pedido. |
| **P0** | B.2 Registro de asistencia y liberación del espacio | Pedido explícito del laboratorio. |
| **P0** | B.3 PDF de salida de equipos con el flujo de aprobación | Usa el formato real que enviaron. |
| **P0** | A.1 Equipos por cantidad (vista y formulario) | Responde a la tarea de identificadores. |
| **P1** | A.2 Carga masiva simulada | Usa la plantilla que enviaron. |
| **P1** | A.4 Métrica en horas y 4.C espacios reales | Datos reales y respuesta del laboratorio. |
| **P1** | Integración con alertas (sección 5) | Muestra el sistema conectado de punta a punta. |
| **P2** | A.3 Fotos | El flujo aún no está definido. |
| **P2** | Reserva manual por contingencia: botón "Exportar reservas" (Excel o PDF) y origen `manual` | Responde la consulta abierta del laboratorio; es una propuesta nuestra. |
| **P2** | Pantalla "Solicitudes de cuenta de docente" para coordinación | Proceso de validación definido, pero el PDF no lo pide como desarrollo. |

Si el tiempo no alcanza, termina completo los P0 antes de empezar los P1.

---

## 8. Pendientes y puntos por confirmar con el laboratorio

**Datos que aún no llegan**

- Inventario real con cantidades exactas (en preparación).
- Mapeo de prácticas por semestre y programa (en preparación).
- Qué práctica se puede hacer en cada espacio.
- Validación del flujo de reservas recurrentes (sin respuesta).

**Puntos por confirmar**

- Tiempo de montaje: "30 minutos para montaje y desmontaje". No queda claro si son 30 minutos en total entre dos prácticas o 30 para montar y 30 para desmontar. Se asume **30 minutos en total** entre reservas del mismo espacio, configurable.
- Aforo "Maternidad (201)": ¿es el 210?
- ¿Se pueden usar a la vez los espacios que comparten aula (307 y 310)?
- Carga masiva: ¿el laboratorio agregará columnas de cantidad, tipo de uso y ubicación?
- Métrica de horas: ¿cuentan las horas reservadas o solo las efectivas (sin las ausencias)? Se muestra la reservada como principal.
- Fotos: ¿se cargan una por una después de la carga masiva?

---

## 9. Criterios de aceptación

- [ ] Una reserva confirmada muestra su estado de montaje con color, icono y texto en el calendario y en el detalle.
- [ ] El técnico recorre los cuatro estados; el docente solo los ve.
- [ ] El técnico registra "Asistió" o "No asistió" desde que pasa la hora de inicio (reloj simulado).
- [ ] "No asistió" libera el espacio en el calendario y actualiza el ausentismo del tablero.
- [ ] Se genera y descarga un PDF con el formato VA-SL-FO-010, con los datos de la reserva y datos ficticios de contacto.
- [ ] La salida de bienes pasa por borrador, enviada y aprobada o rechazada; sin aprobación, la reserva no se aprueba.
- [ ] Un equipo por cantidad (por ejemplo "Torso") muestra total, disponibles, reservados y fuera de servicio, y el formulario respeta la disponibilidad.
- [ ] La carga masiva muestra vista previa, valida y agrega los equipos.
- [ ] "Equipos más usados" se ordena por horas de reserva.
- [ ] Las alertas del ítem 4 reaccionan a los cambios de montaje, asistencia y devolución (sección 5).
- [ ] Respeta colores, tipografía y componentes de `UI-contexto.md`, y no rompe las pantallas de los demás ítems.
- [ ] `npm run build` pasa sin errores.

---

## 10. Fuera de alcance

- Backend, base de datos, autenticación real y envío real de correos.
- Reglas reales de prácticas por semestre (el archivo aún no llega).
- Cambiar la estructura, las rutas o la identidad visual existentes.
- Usar datos personales reales del archivo de salida de bienes.
