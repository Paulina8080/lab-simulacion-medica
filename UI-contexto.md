# UI-contexto.md

Contexto de diseño y estructura base del mockup funcional del software de reservas del Laboratorio de Simulación.
Este archivo es para quien construya la plantilla base (persona A) y para que los demás integrantes mantengan el mismo estilo en sus pantallas.

---

## 1. Qué estamos construyendo

Un **mockup funcional solo de front-end** (sin backend) de una aplicación web para gestionar las reservas de espacios, equipos e instrumental del Laboratorio de Simulación.

- **Para qué:** mostrar a quienes nos pidieron el proyecto cómo sería el flujo completo: reservar, ver disponibilidad, ver el estado de los equipos.
- **Datos:** simulados ("quemados") en archivos locales. No hay servidor ni base de datos real.
- **Entrega:** mañana (martes 27 de octubre de 2026).
- **Usuarios del laboratorio:** docentes y monitores (reservan), técnicos (preparan espacios y paquetes), coordinación (supervisa y ve el tablero).

### Problema que resuelve (resumen)

Hoy las reservas llegan en archivos de Word por correo y se pasan a un Excel a mano. Las solicitudes son incompletas o no están estandarizadas, hay cruces entre reservas, no hay inventario ni tablero de espacios y equipos bloqueados, no hay alertas, y el instrumental del quirófano se pierde con facilidad.

---

## 2. Alcance del mockup

Cuatro frentes de trabajo en paralelo, cada uno con su pantalla:

| Persona | Frente | Pantalla principal |
| --- | --- | --- |
| A | Base del proyecto, calendario de espacios y tablero de mando | `/` (tablero) y `/calendario` |
| B | Formulario de reservas | `/reservar` |
| C | Estandarización de prácticas | `/practicas` |
| D | Equipos e inventario | `/equipos` |

El flujo que debe poder recorrerse de principio a fin: **elegir práctica → reservar → verla en el calendario → ver el equipo marcado como reservado.**

Fuera de alcance: backend, login real, envío real de correos o alertas (todo se simula en pantalla).

---

## 3. Identidad visual

Basada en el Manual de Identidad Institucional de la Universidad de Antioquia.

### 3.1 Color principal (verde oscuro)

El manual lo identifica como **Pantone 349 C**:

| Uso | Nombre | HEX | RGB |
| --- | --- | --- | --- |
| **Color primario (verde oscuro)** | 349 C | `#026937` | 2, 105, 55 |
| Verde medio (hover, acentos) | 7740 C | `#35944b` | 53, 148, 75 |
| Verde vivo (éxito, disponible) | 361 C | `#43b649` | 67, 182, 73 |
| Verde lima (resaltados) | 375 C | `#8dc63f` | 141, 198, 63 |
| Turquesa claro | 7465 C | `#3ebdac` | 62, 189, 172 |
| Verde azulado | 334 C | `#069a7e` | 6, 154, 126 |
| Verde petróleo | 7718 C | `#0e7774` | 14, 119, 116 |

### 3.2 Colores complementarios (para estados y alertas)

El manual indica que sirven para acompañar los diseños con flexibilidad:

| Color | HEX | Uso sugerido en el mockup |
| --- | --- | --- |
| 137 C (naranja) | `#f9a12c` | Reservado / pendiente / advertencia |
| 032 C (rojo) | `#ef434d` | Ocupado / fuera de servicio / error |
| 633 C (azul) | `#137598` | Información / mantenimiento |
| 7650 C (morado) | `#70205b` | Detalles secundarios o categorías |

### 3.3 Estados del sistema (propuesta)

| Estado | Color |
| --- | --- |
| Disponible | `#43b649` |
| Reservado | `#f9a12c` |
| Ocupado | `#ef434d` |
| Mantenimiento / fuera de servicio | `#137598` |

Siempre acompañar el color con texto o icono; no depender solo del color.

### 3.4 Variables CSS (copiar a `src/styles/tokens.css`)

```css
:root {
  /* Marca */
  --color-primario: #026937;
  --color-primario-hover: #35944b;
  --color-verde-vivo: #43b649;
  --color-verde-lima: #8dc63f;
  --color-turquesa: #3ebdac;
  --color-verde-azulado: #069a7e;
  --color-petroleo: #0e7774;

  /* Complementarios */
  --color-naranja: #f9a12c;
  --color-rojo: #ef434d;
  --color-azul: #137598;
  --color-morado: #70205b;

  /* Estados */
  --estado-disponible: var(--color-verde-vivo);
  --estado-reservado: var(--color-naranja);
  --estado-ocupado: var(--color-rojo);
  --estado-mantenimiento: var(--color-azul);

  /* Neutros */
  --fondo: #ffffff;
  --fondo-suave: #f4f7f5;
  --borde: #d9e2dc;
  --texto: #1f2a24;
  --texto-suave: #5b6b62;

  /* Tipografía */
  --fuente-titulos: "Roboto Slab", "Times New Roman", serif;
  --fuente-texto: "Roboto", Arial, sans-serif;
}
```

### 3.5 Tipografía

El manual define como institucional **Times New Roman** (usada en el logotipo). Para interfaces propone alternativas:

- **Títulos y encabezados:** Roboto Slab Bold, Roboto Bold/Black o DIN.
- **Subtítulos y texto corrido:** Roboto Regular, Roboto Slab Regular o DIN-Medium.
- **Texto secundario:** versiones Light.

Propuesta para el mockup: **Roboto Slab Bold** para títulos y **Roboto Regular** para texto (ambas disponibles en Google Fonts).

### 3.6 Reglas del logo (importante)

- Usar el **logosímbolo horizontal** oficial, en la **parte superior derecha** de las pantallas o en la cabecera.
- Solo en **verde institucional, blanco o negro** (blanco sobre fondos oscuros o verde).
- No rotar, deformar, cambiar tipografía ni color. No poner dos logos en una misma pieza.
- Tamaño mínimo en digital: **130 px** de ancho para el logosímbolo horizontal.
- Respetar el área de reserva alrededor del logo.
- No recrear el logo a mano: usar el archivo oficial del Banco de Recursos Multimedia de la Universidad (Anexo 1 del manual). Mientras se consigue, dejar un espacio con un texto provisional.
- Es un mockup de estudiantes: antes de usarlo fuera del curso, confirmar con el profesor si se puede usar el logo y cómo nombrar la dependencia.

---

## 4. Diseño de la plantilla base

### 4.1 Layout general

- **Cabecera** verde oscuro (`--color-primario`) con título de la app a la izquierda y el logo en blanco a la derecha.
- **Menú lateral** con: Tablero, Calendario, Reservar, Prácticas, Equipos.
- **Contenido** sobre fondo claro (`--fondo-suave`), con tarjetas blancas y bordes suaves.
- **Selector de rol** simulado en la cabecera (Docente, Monitor, Técnico, Coordinación) para mostrar cómo cambia la vista.
- Diseño **responsive** simple (escritorio primero, que se vea bien en tablet).

### 4.2 Componentes compartidos (`src/components/`)

Los crea la persona A y los usan todos:

- `Layout` (cabecera + menú + contenido)
- `Tarjeta`
- `Boton` (primario verde oscuro, secundario con borde, peligro rojo)
- `EtiquetaEstado` (disponible, reservado, ocupado, mantenimiento)
- `Tabla`
- `Modal`
- `Alerta` (éxito, aviso, error)
- `CampoFormulario` (input, select, fecha, hora)

---

## 5. Estructura del proyecto

Sugerida: **React + Vite** (editable si el grupo prefiere otra herramienta).

```
reservas-simulacion/
├── UI-contexto.md
├── package.json
├── index.html
└── src/
    ├── main.jsx
    ├── App.jsx                 # rutas
    ├── styles/
    │   ├── tokens.css          # variables de color y tipografía
    │   └── global.css
    ├── components/             # componentes compartidos (persona A)
    ├── data/                   # datos simulados compartidos
    │   ├── espacios.js         # persona A
    │   ├── reservas.js         # persona B
    │   ├── practicas.js        # persona C
    │   ├── equipos.js          # persona D
    │   └── paquetes.js         # persona D
    ├── pages/
    │   ├── Tablero.jsx         # persona A
    │   ├── Calendario.jsx      # persona A
    │   ├── Reservar.jsx        # persona B
    │   ├── Practicas.jsx       # persona C
    │   └── Equipos.jsx         # persona D
    └── utils/
        └── estado.js           # funciones compartidas (ej. espacio ocupado en un horario)
```

Reglas de trabajo en paralelo:

- Cada persona trabaja en **su rama** (`feature/tablero`, `feature/reservas`, `feature/practicas`, `feature/equipos`) y solo edita sus archivos.
- Los componentes compartidos y `tokens.css` solo los cambia la persona A; los demás piden cambios.
- Los datos viven en `src/data/`. No se escriben datos dentro de las pantallas.
- Como no hay backend, el estado compartido (reservas nuevas) se guarda en un contexto de React o en `localStorage`.

---

## 6. Datos simulados (formas acordadas)

Estas formas deben respetarse para que las piezas encajen. Los valores son de ejemplo.

```js
// espacios.js
{ id: "esp-quirofano", nombre: "Quirófano simulado", capacidad: 12, tipo: "fijo", estado: "disponible" }
{ id: "esp-maternidad", nombre: "Sala de maternidad", capacidad: 10, tipo: "movil", estado: "disponible" }
{ id: "esp-aph", nombre: "Escenario APH", capacidad: 15, tipo: "movil", ruidoso: true, estado: "disponible" }

// equipos.js
{ id: "eq-001", nombre: "Monitor de signos vitales", serial: "SN-0001",
  estado: "disponible", // disponible | reservado | fuera_de_servicio
  usos: 24, ubicacion: "esp-quirofano" }

// paquetes.js (instrumental del quirófano)
{ id: "paq-001", nombre: "Paquete de laparoscopia básica", piezas: ["Pinza Kelly", "Tijera Mayo"], estado: "disponible" }

// practicas.js (las 5 más comunes, estandarizadas)
{ id: "pr-001", nombre: "Práctica de ejemplo", espacio: "esp-quirofano",
  equipos: ["eq-001"], paquetes: [], tiempoMontajeMin: 30, duracionMin: 120, maxEstudiantes: 12 }

// reservas.js
{ id: "res-001", espacio: "esp-quirofano", practica: "pr-001",
  fecha: "2026-10-28", horaInicio: "08:00", horaFin: "10:00",
  docente: "Docente Ejemplo", aNombreDe: "Docente Ejemplo",
  estudiantes: 10, programa: "Medicina",
  tipo: "ocasional", // ocasional | semestre
  estado: "pendiente", // pendiente | confirmada | rechazada | cancelada | usada | no_asistio
  salidaDeBienes: false }
```

Las 5 prácticas reales y sus equipos se cargan en `practicas.js` y `equipos.js` con la información que entregó el laboratorio (pendiente de pegar aquí).

---

## 7. Pantallas y comportamiento

### A. Tablero y calendario

- **Tablero de mando:** reservas del día, espacios disponibles/reservados/ocupados, equipos más usados, equipos disponibles/reservados/fuera de servicio, horas reservadas en el mes, alertas pendientes.
- **Calendario:** vista de día, semana y mes por espacio, con colores de estado. Espacios y equipos bloqueados visibles.

### B. Formulario de reservas

- Campos: práctica, espacio, fecha, hora de inicio y fin, número de estudiantes, equipos, a nombre de quién, tipo (ocasional o por semestre).
- Horario permitido: **6:00 a. m. a 7:00 p. m.**
- Validaciones: espacio ocupado, capacidad superada, falta de tiempo de montaje entre reservas, escenario ruidoso junto a uno que requiere silencio.
- Mensaje de anticipación: se recomienda reservar con 1 semana o 5 días de antelación; el mismo día solo si el espacio está disponible.
- Pantalla de confirmación y alerta simulada de "confirma tu asistencia".

### C. Prácticas estandarizadas

- Catálogo de las 5 prácticas más comunes con espacio, equipos, instrumental, tiempo de montaje y máximo de estudiantes.
- Al elegir una práctica en el formulario, se rellenan sus equipos y espacio automáticamente.

### D. Equipos e inventario

- Lista con filtros por estado y búsqueda.
- Estados: disponible, reservado, fuera de servicio.
- Equipos más usados.
- Paquetes de instrumental del quirófano con sus piezas.
- Salida de bienes: serial del inventario, fecha tentativa de regreso, estado de la aprobación.

---

## 8. Reglas de negocio (resumen para el mockup)

- Reservan **docentes y monitores**; los técnicos preparan; coordinación supervisa.
- Horario de **6 a. m. a 7 p. m.**; el docente indica el tiempo que necesita.
- Reserva con **1 semana o 5 días** de anticipación; el laboratorio responde en máximo 5 días. Se puede reservar horas antes si el espacio está libre.
- **Prioridad** para la Facultad de Medicina.
- Debe haber **tiempo de montaje** entre una reserva y la siguiente.
- El docente **confirma** que sí asiste; se marca si el espacio realmente se usó.
- Reservas **ocasionales o por semestre**; también se puede reservar a nombre de otra persona.
- Límite de estudiantes por espacio y por equipo.
- Sacar equipos de la facultad exige una **solicitud de salida de bienes** con serial y fecha tentativa de regreso; la reserva no se aprueba hasta tener el visto bueno.

---

## 9. Tareas de la persona A (plantilla base)

1. [ ] Crear el proyecto (React + Vite) y subirlo a un repositorio compartido.
2. [ ] Crear `tokens.css` y `global.css` con los colores y tipografías de la sección 3.
3. [ ] Crear `Layout` (cabecera verde oscuro, menú lateral, selector de rol, espacio para el logo).
4. [ ] Crear los componentes compartidos de la sección 4.2.
5. [ ] Crear las rutas y las cinco páginas vacías con su título.
6. [ ] Crear `src/data/` con los archivos vacíos y las formas de la sección 6.
7. [ ] Escribir `espacios.js` y `utils/estado.js`.
8. [ ] Avisar al grupo para que cada quien cree su rama y empiece.
9. [ ] Construir el tablero y el calendario.
10. [ ] Integrar las ramas y recorrer el flujo completo antes de la entrega.

---

## 10. Criterios de calidad del mockup

- Se ve consistente: mismos colores, tipografías y componentes en todas las pantallas.
- Se puede recorrer el flujo completo con datos simulados sin errores.
- Es legible y claro para personas que no son técnicas.
- No contiene datos reales de personas.
