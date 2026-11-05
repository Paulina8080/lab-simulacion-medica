# Notificaciones y alertas (ítem 4)

Contexto para el agente de código (Antigravity). Este archivo cubre **solo el ítem 4: Alertas y Notificaciones** del mockup funcional del software de reservas del Laboratorio de Simulación. Los ítems 1, 2 y 3 los desarrollan otros compañeros del equipo y el ítem 5 se hará después.

---

## 0. Antes de empezar (importante)

El proyecto ya tiene avances de otras personas. **No asumas el estado del código: revísalo primero.**

1. Lee `UI-contexto.md` (identidad visual, colores, tipografía, estructura de carpetas y formas de datos).
2. Revisa el repositorio: rutas, componentes compartidos en `src/components/`, datos en `src/data/`, utilidades en `src/utils/` y cómo se maneja hoy el estado de las reservas.
3. Reutiliza lo que ya existe (componentes, tokens de color, datos de reservas y equipos). No dupliques ni reescribas lo que otros ya hicieron.
4. Solo toca archivos del ítem 4 y los puntos de integración mínimos (por ejemplo, montar el banner en el `Layout` y emitir eventos cuando cambia una reserva). Si necesitas cambiar un componente compartido, hazlo con el menor cambio posible y déjalo anotado.
Entre algunos cambios que se hicieron es que la letra se puso más pequeña y msi compañers ya desarrollaron los ítems de inventario de equipos, reservas y estandarización de practicas

---

## 1. Qué es el proyecto (resumen)

Mockup funcional **solo de front-end**, sin backend, con datos simulados, para gestionar reservas de espacios, equipos e instrumental del Laboratorio de Simulación. Los roles son docente, monitor, técnico/administrador y coordinación.

## 2. Lo que se pide en el ítem 4

Según la reunión de retroalimentación del 29/10/2026:

### 2.1 Notificación de cambio de estado (para el docente)

- Cuando la reserva de un docente sea **aprobada, rechazada o cancelada**, se le debe avisar. Hoy el docente tiene que entrar a la plataforma a revisar el estado.
- El requerimiento original es **enviar un correo electrónico**.

### 2.2 Alarmas para técnicos

Para el perfil de Técnico/Administrador:

- **Reservas próximas a iniciar:** avisos como "En 30 minutos inicia práctica en…" y "En 1 hora…", con posibilidad de **posponer o silenciar**.
- **Montajes pendientes.**
- **Préstamos de equipos por vencer o pendientes de devolución.**

---

## 3. Decisiones del equipo

- **No se enviarán correos reales.** Está fuera del alcance de un mockup sin backend. El correo se **simula dentro de la interfaz**: al cambiar el estado de una reserva se genera una notificación y se puede mostrar una **vista previa del correo** (asunto y cuerpo) como si se hubiera enviado.
- **Las alertas deben ser muy visuales.** El laboratorio pidió algo como un **mensaje en la parte superior de la interfaz, tipo notificación, que no desaparezca hasta que la persona lo revise o marque que ya se hizo.**

---

## 4. Diseño propuesto

### 4.1 Banner de alertas persistente (parte superior)

- Franja fija en la parte superior del `Layout`, visible en todas las pantallas, debajo o encima de la cabecera verde.
- Muestra la alerta pendiente **más urgente** con icono, título, descripción corta y la hora o el tiempo restante.
- Si hay varias, muestra un contador ("3 alertas pendientes") y permite desplegar la lista.
- **No se cierra sola ni con una "X".** Solo desaparece cuando la persona:
  - pulsa **"Marcar como revisada"** (para avisos informativos), o
  - pulsa **"Hecho"** con check (para tareas, como un montaje o una devolución).
- Acciones adicionales según el tipo:
  - **Posponer** (10 min, 30 min, 1 hora): el banner se oculta y vuelve a aparecer al cumplirse ese tiempo.
  - **Silenciar**: deja de avisar sobre esa reserva o ese préstamo concreto.
  - **Ver reserva**: lleva al detalle o al calendario.
- Colores por severidad, usando los tokens de `UI-contexto.md`:

| Severidad | Cuándo | Color |
| --- | --- | --- |
| Informativa | Reserva aprobada, recordatorio lejano | azul `#137598` |
| Aviso | Práctica en 1 hora, montaje pendiente | naranja `#f9a12c` |
| Urgente | Práctica en 30 minutos o menos, préstamo vencido | rojo `#ef434d` |
| Éxito | Reserva aprobada | verde `#43b649` |

No depender solo del color: acompañar con icono y texto.

### 4.2 Campana con panel de notificaciones

- Icono de campana en la cabecera con un contador de pendientes.
- Panel desplegable con el historial: pendientes arriba y revisadas abajo, con filtros (todas, pendientes, revisadas).
- Cada notificación muestra tipo, mensaje, fecha y hora, y estado (pendiente, pospuesta, silenciada, revisada o hecha).

### 4.3 Vista previa del correo simulado

- En las notificaciones de cambio de estado, un botón **"Ver correo enviado"** abre un modal con el correo simulado.
- Debe verse como un correo real, con remitente del laboratorio, destinatario (docente), asunto y cuerpo.
- Ejemplo de asunto: `Tu reserva del 12 de noviembre fue aprobada`.
- El cuerpo incluye espacio, práctica, fecha, horario y, si fue rechazada o cancelada, el motivo.

---

## 5. Comportamiento y reglas

### 5.1 Alertas del docente

| Evento | Mensaje | Severidad |
| --- | --- | --- |
| Reserva aprobada | "Tu reserva fue aprobada." | éxito |
| Reserva rechazada | "Tu reserva fue rechazada." (con motivo) | aviso |
| Reserva cancelada | "Tu reserva fue cancelada." (con motivo) | aviso |

Se generan cuando cambia el estado de la reserva (por ejemplo, cuando el técnico o la coordinación la aprueba o la rechaza). Se ven en el banner del docente y en la campana.

### 5.2 Alertas del técnico/administrador

| Tipo | Cuándo se genera | Acciones |
| --- | --- | --- |
| Práctica próxima (1 hora) | Una hora antes de `horaInicio` de una reserva confirmada | Posponer, silenciar, revisada |
| Práctica próxima (30 min) | 30 minutos antes de `horaInicio` | Posponer, silenciar, revisada |
| Montaje pendiente | Reserva confirmada sin montaje terminado cerca de su inicio | Hecho, posponer |
| Préstamo por vencer | Salida de bienes con fecha de regreso próxima | Hecho (devuelto), posponer |
| Préstamo vencido o pendiente de devolución | Pasó la fecha tentativa de regreso | Hecho (devuelto), posponer |

Detalles:

- Si ya hay una alerta de 1 hora y llega la de 30 minutos para la misma reserva, **se reemplaza o se sube de severidad**, sin duplicar.
- Una alerta de montaje se resuelve con **"Hecho"**, que en el futuro se conectará con el estado de montaje del ítem 5.
- Una alerta de préstamo se resuelve cuando se marca el equipo como devuelto.
- El estado de cada alerta (pospuesta, silenciada, revisada, hecha) **se conserva al recargar la página** (usar `localStorage` o el contexto compartido con persistencia).

### 5.3 Reloj simulado para la demostración

Como es un mockup, no se puede esperar 30 minutos para ver una alerta. Incluir un **panel de demostración** (colapsable, en una esquina) con:

- Un reloj simulado que se pueda **adelantar** (+15 min, +30 min, +1 hora, +1 día) y **reiniciar**.
- Un selector de **rol** (docente, técnico) si el `Layout` aún no lo tiene.
- Botones para **disparar eventos de prueba**: aprobar, rechazar y cancelar una reserva.
- Todo el cálculo de "faltan X minutos" debe usar este reloj simulado, no `Date.now()` directo.

---

## 6. Estructura sugerida (adaptar a lo que ya exista)

```
src/
├── components/
│   ├── alertas/
│   │   ├── BannerAlertas.jsx         # franja superior persistente
│   │   ├── CampanaNotificaciones.jsx # icono con contador
│   │   ├── PanelNotificaciones.jsx   # historial y filtros
│   │   ├── CorreoSimulado.jsx        # modal con la vista previa del correo
│   │   └── PanelDemo.jsx             # reloj simulado y disparadores de prueba
├── context/
│   └── NotificacionesContext.jsx     # estado, acciones y persistencia
├── data/
│   └── notificaciones.js             # notificaciones iniciales de ejemplo
└── utils/
    └── alertas.js                    # reglas que generan alertas a partir de reservas y préstamos
```

### Forma de los datos

```js
// notificaciones.js
{
  id: "not-001",
  tipo: "reserva_aprobada",
  // reserva_aprobada | reserva_rechazada | reserva_cancelada |
  // practica_proxima | montaje_pendiente | prestamo_por_vencer | prestamo_vencido
  destinatarioRol: "docente",        // docente | tecnico
  destinatario: "Docente Ejemplo",
  reservaId: "res-001",
  equipoId: null,
  titulo: "Reserva aprobada",
  mensaje: "Tu reserva del 12/11 en el Quirófano simulado fue aprobada.",
  motivo: null,
  severidad: "exito",                // info | exito | aviso | urgente
  creadaEn: "2026-11-10T08:00:00",
  estado: "pendiente",               // pendiente | pospuesta | silenciada | revisada | hecha
  pospuestaHasta: null,
  requiereHecho: false               // true si se resuelve con "Hecho" y no con "Revisada"
}
```

Reutilizar los datos existentes de `reservas.js` y `equipos.js`. Si la reserva todavía no tiene campos como `estadoMontaje` o `fechaRegreso`, agregarlos de forma opcional y sin romper lo que ya hay.

---

## 7. Criterios de aceptación

- [ ] Al aprobar, rechazar o cancelar una reserva aparece la alerta del docente en el banner y en la campana.
- [ ] El banner superior no desaparece hasta marcar "Revisada" o "Hecho".
- [ ] Se puede ver el correo simulado de cada cambio de estado.
- [ ] El técnico ve avisos de práctica próxima a 1 hora y a 30 minutos.
- [ ] Se puede posponer una alerta (10 min, 30 min, 1 hora) y vuelve a aparecer.
- [ ] Se puede silenciar una alerta concreta.
- [ ] Hay alertas de montajes pendientes y de préstamos por vencer o sin devolver.
- [ ] El panel de demostración permite adelantar el reloj y se ven aparecer las alertas.
- [ ] Los estados de las alertas se conservan al recargar la página.
- [ ] Respeta colores, tipografía y componentes de `UI-contexto.md`.
- [ ] No rompe las pantallas de los demás ítems.

---

## 8. Fuera de alcance por ahora

- Envío real de correos, SMS o notificaciones push.
- Backend, base de datos o autenticación real.
- Ítem 5 (estado de montaje con semáforo, registro de asistencia, PDF de salida de equipos): se hará más adelante. Dejar los puntos de conexión listos (por ejemplo, el "Hecho" del montaje y la devolución de equipos).

---

## 9. Orden de trabajo sugerido

1. Revisar el repositorio y confirmar qué existe (sección 0).
2. Crear `NotificacionesContext` con persistencia y el reloj simulado.
3. Crear `BannerAlertas` y montarlo en el `Layout`.
4. Crear la campana y el panel de notificaciones.
5. Conectar los eventos de aprobar, rechazar y cancelar con las alertas del docente y el correo simulado.
6. Crear las reglas de alertas del técnico (práctica próxima, montaje, préstamos).
7. Agregar posponer, silenciar y "Hecho".
8. Crear el panel de demostración.
9. Probar el flujo completo y ajustar estilos.
