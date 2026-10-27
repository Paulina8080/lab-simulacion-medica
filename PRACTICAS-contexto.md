# PRACTICAS-contexto.md

Especificación del frente **Persona C: Estandarización de prácticas**.
Se lee junto con `UI-contexto.md` (contexto general, identidad visual, componentes y reglas de trabajo). Si algo de este archivo contradice a `UI-contexto.md`, se respeta `UI-contexto.md` y se avisa.

> **Instrucción para Antigravity:** antes de escribir código, lee `UI-contexto.md`, `README.md` y este archivo; luego abre los archivos que ya existen (`src/pages/Practicas.jsx`, `src/pages/Practicas.css`, `src/data/practicas.js`, `src/data/equipos.js`, `src/data/espacios.js`, `src/pages/Reservar.jsx` y `src/utils/reglasReserva.js`) y **parte de lo que ya existe**, sin reescribirlo desde cero. Al terminar, entrega un resumen de lo que cambiaste y de lo que quedó pendiente (ver sección 11).

---

## 1. Objetivo del frente

Que cada práctica del laboratorio quede **estandarizada**: una definición única que dice en qué espacio se hace, cuánto dura, cuánto tiempo de montaje necesita, cuántos estudiantes admite y qué equipos e insumos requiere **según el número de estudiantes**. Así, cuando el docente elige una práctica en el formulario (Persona B), el espacio, el cupo y los recursos se cargan solos y el docente ya no tiene que listar equipos.

Esto resuelve directamente dos problemas del laboratorio: las solicitudes incompletas o excesivas, y la falta de estandarización (hoy cada docente pide distinto y lo que necesita cada práctica lo saben los técnicos por experiencia).

Este frente entrega:

1. Los datos de las **5 prácticas** en `src/data/practicas.js`, más la función que calcula los recursos según el número de estudiantes.
2. La pantalla `/practicas` (`Practicas.jsx` + `Practicas.css`) con el catálogo, el detalle de cada práctica y una calculadora de recursos.

## 2. Alcance y reglas de trabajo

- **Rama:** `feature/practicas`.
- **Solo se editan:** `src/pages/Practicas.jsx`, `src/pages/Practicas.css`, `src/data/practicas.js`.
- **Excepción acordada con la Persona D:** se amplía `src/data/equipos.js` con los equipos que usan las 5 prácticas (ver 5.4). Es el único archivo ajeno que se edita, y solo para agregar registros y los campos `tipo` y `cantidadTotal`; no se cambian los equipos existentes ni sus IDs.
- **No se tocan:** componentes compartidos, `tokens.css`, `global.css`, `Layout`, `espacios.js`, `paquetes.js`, `reservas.js`, `Reservar.jsx`, `reglasReserva.js`. Si hace falta un cambio en alguno, **no se hace**: se anota en la sección 11 para pedírselo a su dueño.
- **Compatibilidad con la Persona B (ya terminó su formulario):** el formulario de reservas ya lee de cada práctica el espacio sugerido, el cupo máximo, los equipos, el tiempo de montaje y la duración. Por eso **no se renombra ni se elimina ningún campo existente**; solo se **agregan** campos nuevos.
- Colores solo con variables de `tokens.css` (`var(--color-primario)`, `var(--estado-disponible)`, etc.). Nada de HEX escritos a mano.
- Solo componentes compartidos de `src/components/`: `Tarjeta`, `Boton`, `Tabla`, `Modal`, `EtiquetaEstado`, `Alerta`, `CampoFormulario`.
- Ningún dato dentro de la pantalla: todo se importa de `src/data/`.
- Sin datos reales de personas. Los documentos fuente traen nombres de docentes; **no se copian**.
- Todo el texto de la interfaz en español.

## 3. Fuentes de los datos

Los datos salen de los documentos reales del laboratorio para el curso *Habilidades en el cuidado del paciente crítico*:

| Fuente | Qué aporta |
| --- | --- |
| Formatos de solicitud por módulo (Adultos 1, Adultos 2, APH, Neonatos, Pediatría, Trauma, Urgencias Médicas, Examen Final) | Lista de equipos con **cantidad** y aula |
| Lista de chequeo Paciente Crítico 2026 | Estaciones de cada módulo y los **insumos** (medicamentos, tubos, lubricante, kits de heridas, etc.) |
| Programación del curso 2022-2 | **Duración** realista de cada módulo y estaciones |
| Cuadro de reservas de abril 2026 | Nombres reales de los espacios y su uso |

Todo lo que no está explícito en esas fuentes se marca como **supuesto** (campo `supuestos` en cada práctica) y se lista en la sección 10 para confirmarlo con el laboratorio.

## 4. Las 5 prácticas estandarizadas

| ID | Práctica | Módulo de origen | Espacio (ID del mockup) | Aula real |
| --- | --- | --- | --- | --- |
| `pr-001` | RCP básica y triage | APH | `esp-aph` | 207 Macrosimulación (apoyo 209) |
| `pr-002` | Vía aérea y ritmos de paro adulto | Adultos 1 | `esp-aph` | 207 Macrosimulación |
| `pr-003` | Código rojo y emergencia obstétrica | Adultos 2 | `esp-maternidad` | 210 Maternidad |
| `pr-004` | Reanimación neonatal | Neonatos | `esp-aph` | 207 (alterno 310 Sala de situaciones) |
| `pr-005` | Trauma | Trauma | `esp-aph` | 207 Macrosimulación |

**Fuera de esta etapa:** Pediatría, Urgencias Médicas y Examen Final (se agregan en una segunda etapa con la misma estructura). No se agregan prácticas extra ahora.

**Nota sobre los espacios.** `espacios.js` (Persona A) define estos IDs: `esp-quirofano` (cap. 12), `esp-maternidad` (cap. 10), `esp-aph` (cap. 15, ruidoso), `esp-uci` (cap. 8) y `esp-consulta` (cap. 6). Los espacios reales del laboratorio (207, 210, 310, etc.) no coinciden uno a uno, así que se usa esta equivalencia: **207 Macrosimulación → `esp-aph`** y **210 Maternidad → `esp-maternidad`**. El archivo exporta `espaciosIniciales` (con nombre y por defecto). Como `esp-aph` está marcado `ruidoso: true`, la regla de cruces de la Persona B tratará como ruidosas las cuatro prácticas asignadas a ese espacio; es coherente con lo que dijo el laboratorio sobre APH, pero hay que confirmarlo. Las capacidades de las prácticas (14, 12 y 10) no superan las del espacio. Si `espacios.js` cambia, solo se actualiza el campo `espacio` de cada práctica.

## 5. Modelo de datos

### 5.1 Campos existentes (NO cambiar nombres ni tipos)

```js
{
  id: "pr-001",
  nombre: "…",
  espacio: "esp-aph",           // ID existente en espacios.js
  equipos: [],                  // IDs de equipos.js (ver 5.4)
  paquetes: [],                 // IDs de paquetes.js (vacío en estas 5 prácticas, salvo `pr-002`, que usa `paq-004`)
  tiempoMontajeMin: 45,
  duracionMin: 330,
  maxEstudiantes: 14
}
```

### 5.2 Campos nuevos (solo se agregan)

| Campo | Tipo | Para qué sirve |
| --- | --- | --- |
| `categoria` | string | Módulo de origen, para filtrar en la pantalla (`"APH"`, `"Adultos"`, `"Obstetricia"`, `"Neonatos"`, `"Trauma"`) |
| `descripcion` | string | Una o dos frases sobre qué se practica |
| `estaciones` | string[] | Estaciones o temas que cubre la práctica |
| `ruidosa` | boolean | `true` si el escenario genera mucho ruido (informativo; la regla de cruces de la Persona B usa el campo `ruidoso` del **espacio**) |
| `espaciosAlternos` | string[] | IDs de espacios donde se podría mover la práctica si el principal está bloqueado |
| `grupoReferencia` | number | Número de estudiantes para el que la lista del laboratorio fue pensada |
| `recursos` | objeto[] | **Fuente de verdad** de equipos, instrumental e insumos con regla de cantidad (ver 5.3) |
| `fuente` | string | Documento de origen, para trazabilidad |
| `supuestos` | string[] | Datos inferidos que hay que confirmar con el laboratorio |

### 5.3 Estructura de un recurso y regla de cantidad

```js
{
  tipo: "torso-rcp-adulto",       // slug del tipo de equipo (ver sección 8)
  nombre: "Torso RCP adulto",
  categoria: "equipo",            // "equipo" | "instrumental" | "insumo"
  cantidadBase: 7,                // cantidad que pide el laboratorio para el grupo completo
  estudiantesPorUnidad: 2         // OPCIONAL. Si existe, la cantidad escala con los estudiantes
}
```

La cantidad que realmente se asocia a una reserva se calcula así:

- **Sin `estudiantesPorUnidad`** (cantidad fija, por ejemplo un SimMan o un DEA): la cantidad es `cantidadBase`.
- **Con `estudiantesPorUnidad`**: `cantidad = min(cantidadBase, max(1, ceil(estudiantes / estudiantesPorUnidad)))`. Ejemplo dado por el laboratorio: una RCP básica de 10 personas necesita 5 maniquíes, por parejas.

```js
export function calcularRecursos(practica, estudiantes) {
  const n = Number(estudiantes) || 0;
  return practica.recursos.map((r) => ({
    ...r,
    cantidad: r.estudiantesPorUnidad
      ? Math.min(r.cantidadBase, Math.max(1, Math.ceil(n / r.estudiantesPorUnidad)))
      : r.cantidadBase,
  }));
}
```

Esta función se exporta desde `practicas.js` (export con nombre) para que la Persona B pueda usarla en el formulario.

### 5.4 Relación con el inventario (Persona D)

El laboratorio pide **tipos de equipo con cantidad**, mientras que el inventario de la Persona D maneja registros con serial. Para que ambos encajen sin recargar el mockup:

1. `recursos` (por `tipo`, con `cantidadBase` y `estudiantesPorUnidad`) es la **fuente de verdad** de lo que necesita cada práctica.
2. `equipos.js` tiene **un registro por tipo de equipo**, con `tipo` (el mismo slug de la sección 8) y `cantidadTotal` (unidades que tiene el laboratorio). Un registro representa el lote de ese tipo. Los equipos existentes `eq-001` (monitor) y `eq-003` (DEA) se reutilizan agregándoles esos dos campos.
3. El campo `equipos` de cada práctica lista los IDs de esos registros (solo los de `categoria: "equipo"`; los kits de instrumental y los insumos no están en el inventario en esta etapa). Es lo que lee el formulario de la Persona B.

Los registros que se agregan están en `PEGAR-equipos-y-practicas.md`. Antigravity no debe inventar IDs: si falta un equipo, lo anota en la sección 11.

## 6. Datos de las 5 prácticas (`src/data/practicas.js`)

Usa estos datos tal cual. **Respeta la exportación que ya existe**: el archivo actual exporta `practicasIniciales` (con nombre y por defecto) y otras partes de la app dependen de ese nombre. No lo renombres. Estas 5 prácticas **reemplazan** a las 5 de ejemplo que dejó la base (colecistectomía, parto, ACLS, trauma prehospitalario y suturas); se conservan los IDs `pr-001` a `pr-005`. Agrega `calcularRecursos` como export con nombre.

```js
// src/data/practicas.js
// Prácticas estandarizadas del Laboratorio de Simulación (mockup, 5 iniciales).
// Fuente: formatos de solicitud por módulo, lista de chequeo 2026 y programación 2022-2.

export const practicasIniciales = [
  // ───────────────────────────── pr-001 ─────────────────────────────
  {
    id: "pr-001",
    nombre: "RCP básica y triage",
    categoria: "APH",
    descripcion:
      "Reanimación cardiopulmonar básica en adulto, niño y lactante, atención de OVACE y triage prehospitalario con seguridad en la escena.",
    estaciones: [
      "RCP adulto",
      "RCP niño",
      "RCP lactante",
      "OVACE (lactante, niño y adulto)",
      "Seguridad en la escena y soporte básico en trauma",
      "Triage prehospitalario",
    ],
    espacio: "esp-aph",
    espaciosAlternos: [],
    ruidosa: true,
    equipos: ["eq-baby-anne-rcp", "eq-torso-rcp-adulto", "eq-torso-rcp-pediatrico", "eq-bvm-adulto", "eq-bvm-pediatrico", "eq-bvm-lactante", "eq-003", "eq-simulador-ovace-adulto", "eq-simulador-ovace-pediatrico", "eq-bala-oxigeno", "eq-simulador-trauma", "eq-tabla-baxtrap", "eq-kit-ferulas", "eq-collar-cervical", "eq-botiquin-primeros-auxilios"],
    paquetes: [],
    tiempoMontajeMin: 45,
    duracionMin: 330,
    maxEstudiantes: 14,
    grupoReferencia: 14,
    recursos: [
      { tipo: "torso-rcp-adulto", nombre: "Torso RCP adulto", categoria: "equipo", cantidadBase: 7, estudiantesPorUnidad: 2 },
      { tipo: "torso-rcp-pediatrico", nombre: "Torso RCP pediátrico", categoria: "equipo", cantidadBase: 7, estudiantesPorUnidad: 2 },
      { tipo: "baby-anne-rcp", nombre: "Baby Anne RCP (lactante)", categoria: "equipo", cantidadBase: 7, estudiantesPorUnidad: 2 },
      { tipo: "bvm-adulto", nombre: "BVM adulto con máscara y reservorio", categoria: "equipo", cantidadBase: 7, estudiantesPorUnidad: 2 },
      { tipo: "bvm-pediatrico", nombre: "BVM pediátrico", categoria: "equipo", cantidadBase: 7, estudiantesPorUnidad: 2 },
      { tipo: "bvm-lactante", nombre: "BVM lactante", categoria: "equipo", cantidadBase: 7, estudiantesPorUnidad: 2 },
      { tipo: "dea", nombre: "DEA con parches", categoria: "equipo", cantidadBase: 2 },
      { tipo: "simulador-ovace-adulto", nombre: "Simulador OVACE adulto", categoria: "equipo", cantidadBase: 2 },
      { tipo: "simulador-ovace-pediatrico", nombre: "Simulador OVACE pediátrico", categoria: "equipo", cantidadBase: 2 },
      { tipo: "simulador-trauma", nombre: "Simulador de trauma", categoria: "equipo", cantidadBase: 2 },
      { tipo: "botiquin-primeros-auxilios", nombre: "Botiquín de primeros auxilios", categoria: "equipo", cantidadBase: 2 },
      { tipo: "tabla-baxtrap", nombre: "Tabla Baxtrap con araña e inmovilizadores", categoria: "equipo", cantidadBase: 2 },
      { tipo: "kit-ferulas", nombre: "Kit de férulas", categoria: "equipo", cantidadBase: 2 },
      { tipo: "collar-cervical", nombre: "Collar cervical graduable", categoria: "equipo", cantidadBase: 6 },
      { tipo: "bala-oxigeno", nombre: "Bala de oxígeno portátil con flujómetro", categoria: "equipo", cantidadBase: 1 },
      { tipo: "kit-tarjetas-triage", nombre: "Kit de tarjetas de triage", categoria: "insumo", cantidadBase: 1 },
      { tipo: "colchoneta", nombre: "Colchoneta", categoria: "insumo", cantidadBase: 6 },
      { tipo: "pocket-mascara", nombre: "Pocket mascarilla", categoria: "insumo", cantidadBase: 1 },
      { tipo: "kit-heridas-maquillaje", nombre: "Kit de heridas y maquillaje (pacientes simulados)", categoria: "insumo", cantidadBase: 4 },
    ],
    fuente: "Módulo APH (formato de solicitud) + lista de chequeo 2026, día 1 + programación 2022-2",
    supuestos: [
      "Parejas por maniquí (2 estudiantes por unidad), según el ejemplo dado por el laboratorio.",
      "Grupo de referencia de 14 estudiantes (7 maniquíes × 2).",
      "Duración de 330 min (07:30–13:00 en la programación 2022-2).",
      "Montaje de 45 min por el volumen de equipos.",
      "La lista de chequeo pide 3 simuladores de trauma para triage y el formato APH pide 2; se usa 2.",
    ],
  },

  // ───────────────────────────── pr-002 ─────────────────────────────
  {
    id: "pr-002",
    nombre: "Vía aérea y ritmos de paro adulto",
    categoria: "Adultos",
    descripcion:
      "Manejo de vía aérea básica y avanzada (incluida la difícil y la cricotiroidotomía), taqui y bradiarritmias y ritmos de paro desfibrilables y no desfibrilables en el paciente adulto.",
    estaciones: [
      "Taquicardias estables e inestables",
      "Bradicardias estables e inestables",
      "Vía aérea avanzada y vía aérea difícil (TOT, máscara laríngea, tubo laríngeo)",
      "Cricotiroidotomía",
      "Ritmos de paro: FV/TVsP",
      "Ritmos de paro: AESP/asistolia",
    ],
    espacio: "esp-aph",
    espaciosAlternos: [],
    ruidosa: false,
    equipos: ["eq-simman-3g", "eq-megacode-adulto", "eq-bvm-adulto", "eq-cabeza-via-aerea-adulto", "eq-simulador-cricotiroidotomia", "eq-desfibrilador-marcapasos", "eq-carro-paros-adulto-pediatrico", "eq-fuente-oxigeno"],
    paquetes: ["paq-004"], // Kit de vía aérea difícil e intubación (paquetes.js)
    tiempoMontajeMin: 45,
    duracionMin: 285,
    maxEstudiantes: 12,
    grupoReferencia: 12,
    recursos: [
      { tipo: "simman-3g", nombre: "SimMan 3G con monitoreo", categoria: "equipo", cantidadBase: 1 },
      { tipo: "megacode-adulto", nombre: "Megacode adulto con monitoreo", categoria: "equipo", cantidadBase: 1 },
      { tipo: "cabeza-via-aerea-adulto", nombre: "Cabeza de vía aérea adulto", categoria: "equipo", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "kit-laringoscopio", nombre: "Kit de laringoscopio y valvas", categoria: "instrumental", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "bvm-adulto", nombre: "BVM adulto con máscara y reservorio", categoria: "equipo", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "kit-mascaras-laringeas", nombre: "Kit de máscaras laríngeas (i-gel, Fastrach, Proseal, Supreme)", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "kit-tubos-orotraqueales-adulto", nombre: "Kit de tubos orotraqueales adulto", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "kit-cricotiroidotomia", nombre: "Kit de cricotiroidotomía (guías, agujas)", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "simulador-cricotiroidotomia", nombre: "Simulador de cricotiroidotomía", categoria: "equipo", cantidadBase: 3, estudiantesPorUnidad: 4 },
      { tipo: "kit-canulas-orofaringeas", nombre: "Kit de cánulas orofaríngeas (Guedel)", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "kit-canulas-nasofaringeas", nombre: "Kit de cánulas nasofaríngeas", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "carro-paros-adulto-pediatrico", nombre: "Carro de paros adulto/pediátrico (con desfibrilador)", categoria: "equipo", cantidadBase: 2 },
      { tipo: "desfibrilador-marcapasos", nombre: "Desfibrilador con marcapasos", categoria: "equipo", cantidadBase: 1 },
      { tipo: "fuente-oxigeno", nombre: "Fuente de oxígeno", categoria: "equipo", cantidadBase: 2 },
      { tipo: "guias-intubacion", nombre: "Guías de intubación", categoria: "insumo", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "lubricante", nombre: "Lubricante", categoria: "insumo", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "kit-medicamentos-paro", nombre: "Medicamentos de paro simulados (adrenalina, amiodarona, bicarbonato, lidocaína, vasopresina)", categoria: "insumo", cantidadBase: 4 },
    ],
    fuente: "Módulo Adultos 1 (formato de solicitud) + lista de chequeo 2026, día 2 + programación 2022-2",
    supuestos: [
      "Grupo de referencia de 12 estudiantes y 3 estudiantes por cabeza de vía aérea, kit de laringoscopio y BVM.",
      "Duración de 285 min (08:00–12:45 en la programación 2022-2).",
      "Montaje de 45 min por el volumen de equipos.",
      "El módulo se hace en el aula 207; se asigna al espacio de macrosimulación (esp-aph).",
    ],
  },

  // ───────────────────────────── pr-003 ─────────────────────────────
  {
    id: "pr-003",
    nombre: "Código rojo y emergencia obstétrica",
    categoria: "Obstetricia",
    descripcion:
      "Manejo de la hemorragia obstétrica (código rojo): maniobras y estrategias, taponamiento uterino, extracción manual de placenta y trauma o reanimación en la gestante.",
    estaciones: [
      "Taller de código rojo",
      "Maniobras y estrategias en código rojo",
      "Trauma y reanimación en la gestante",
    ],
    espacio: "esp-maternidad",
    espaciosAlternos: [],
    ruidosa: false,
    equipos: ["eq-simmom", "eq-simulador-trauma-materna", "eq-simulador-parto", "eq-pelvis-taponamiento-uterino", "eq-pelvis-extraccion-placenta", "eq-lampara-cuello-cisne", "eq-carro-paros-adulto", "eq-torre-oxigeno"],
    paquetes: [],
    tiempoMontajeMin: 30,
    duracionMin: 330,
    maxEstudiantes: 10,
    grupoReferencia: 10,
    recursos: [
      { tipo: "simmom", nombre: "SimMom con monitoreo", categoria: "equipo", cantidadBase: 1 },
      { tipo: "simulador-trauma-materna", nombre: "Simulador de trauma materna (embarazada con monitoreo)", categoria: "equipo", cantidadBase: 1 },
      { tipo: "pelvis-taponamiento-uterino", nombre: "Pelvis de taponamiento uterino (código rojo)", categoria: "equipo", cantidadBase: 2, estudiantesPorUnidad: 5 },
      { tipo: "simulador-parto", nombre: "Simulador de parto Susana", categoria: "equipo", cantidadBase: 1 },
      { tipo: "pelvis-extraccion-placenta", nombre: "Pelvis de extracción manual de placenta", categoria: "equipo", cantidadBase: 1 },
      { tipo: "lampara-cuello-cisne", nombre: "Lámpara de cuello de cisne", categoria: "equipo", cantidadBase: 2 },
      { tipo: "carro-paros-adulto", nombre: "Carro de paros adulto", categoria: "equipo", cantidadBase: 3 },
      { tipo: "torre-oxigeno", nombre: "Torre de oxígeno", categoria: "equipo", cantidadBase: 3 },
    ],
    fuente: "Módulo Adultos 2 (formato de solicitud) + lista de chequeo 2026, día 3 + programación 2022-2",
    supuestos: [
      "El formato de Adultos 2 incluye también estaciones de otros temas (post-reanimación, COVID-19) con SimMan y Megacode; aquí solo se estandariza la parte obstétrica.",
      "Las cantidades de carros de paro y torres de oxígeno (3) son las del formato del módulo completo; pueden ser menos para solo código rojo.",
      "Grupo de referencia de 10 estudiantes (capacidad de la sala de maternidad en espacios.js).",
      "Duración de 330 min (10:30–13:00 de la programación 2022-2 más práctica de estaciones).",
    ],
  },

  // ───────────────────────────── pr-004 ─────────────────────────────
  {
    id: "pr-004",
    nombre: "Reanimación neonatal",
    categoria: "Neonatos",
    descripcion:
      "Reanimación del recién nacido: minuto de oro, ventilación con presión positiva, masaje cardíaco, vía aérea neonatal, acceso vascular umbilical y casos clínicos.",
    estaciones: [
      "Minuto de oro y masaje cardíaco",
      "Vía aérea neonatal (intubación, máscara laríngea)",
      "Acceso vascular umbilical y medicamentos",
      "Caso 1: prematuro",
      "Caso 2: ventilación con presión positiva",
      "Caso 3: asfixia",
    ],
    espacio: "esp-aph",
    espaciosAlternos: ["esp-maternidad"], // solo sirve hasta 10 estudiantes (capacidad de la sala)
    ruidosa: false,
    equipos: ["eq-simulador-newborn", "eq-simulador-neosim", "eq-servocuna", "eq-modelo-bebe", "eq-cabeza-intubacion-neonatal", "eq-pelvis-parto", "eq-aspirador-secreciones", "eq-001", "eq-baby-anne-rcp", "eq-camilla"],
    paquetes: [],
    tiempoMontajeMin: 45,
    duracionMin: 330,
    maxEstudiantes: 12,
    grupoReferencia: 12,
    recursos: [
      { tipo: "simulador-newborn", nombre: "Simulador New Born", categoria: "equipo", cantidadBase: 3, estudiantesPorUnidad: 4 },
      { tipo: "servocuna", nombre: "Servocuna", categoria: "equipo", cantidadBase: 1 },
      { tipo: "simulador-neosim", nombre: "Simulador NeoSim", categoria: "equipo", cantidadBase: 1 },
      { tipo: "baby-anne-rcp", nombre: "Baby Anne RCP", categoria: "equipo", cantidadBase: 3, estudiantesPorUnidad: 4 },
      { tipo: "camilla", nombre: "Camilla", categoria: "equipo", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "caja-minuto-de-oro", nombre: "Caja minuto de oro", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "caja-cateterismo-umbilical", nombre: "Caja de cateterismo umbilical", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "caja-via-aerea-neonatal", nombre: "Caja de vía aérea neonatal", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "cabeza-intubacion-neonatal", nombre: "Cabeza de intubación neonatal", categoria: "equipo", cantidadBase: 2, estudiantesPorUnidad: 6 },
      { tipo: "kit-laringoscopio", nombre: "Kit de laringoscopio y valvas", categoria: "instrumental", cantidadBase: 4, estudiantesPorUnidad: 3 },
      { tipo: "modelo-bebe", nombre: "Modelo de bebé", categoria: "equipo", cantidadBase: 1 },
      { tipo: "aspirador-secreciones", nombre: "Aspirador de secreciones", categoria: "equipo", cantidadBase: 3, estudiantesPorUnidad: 4 },
      { tipo: "pelvis-parto", nombre: "Pelvis de parto", categoria: "equipo", cantidadBase: 3, estudiantesPorUnidad: 4 },
      { tipo: "monitor-signos-vitales", nombre: "Sistema de monitoreo de signos vitales", categoria: "equipo", cantidadBase: 3, estudiantesPorUnidad: 4 },
    ],
    fuente: "Módulo Neonatos (formato de solicitud) + lista de chequeo 2026, día 4 (marcado REVISAR) + programación 2022-2",
    supuestos: [
      "La lista de chequeo marca el día de neonatos como REVISAR; las cantidades vienen del formato de solicitud.",
      "Grupo de referencia de 12 estudiantes con rotación de 3 estaciones.",
      "El formato lista el aula 207 completa más la sala de situaciones (310); se toma 207 como principal. Como alterno se usa la sala de maternidad (tiene cuna térmica neonatal), válida solo hasta 10 estudiantes.",
      "Duración de 330 min (07:30–13:00 en la programación 2022-2).",
    ],
  },

  // ───────────────────────────── pr-005 ─────────────────────────────
  {
    id: "pr-005",
    nombre: "Trauma",
    categoria: "Trauma",
    descripcion:
      "Atención inicial del paciente con trauma: TEC, trauma raquimedular, cuello, abdomen, pelvis y tórax (toracostomía y descompresión torácica).",
    estaciones: [
      "Trauma craneoencefálico (TEC)",
      "Trauma raquimedular (TRM)",
      "Trauma de cuello",
      "Trauma de abdomen",
      "Trauma de pelvis",
      "Trauma de tórax (toracostomía)",
    ],
    espacio: "esp-aph",
    espaciosAlternos: [],
    ruidosa: true,
    equipos: ["eq-simman-3g", "eq-simman-clasico", "eq-megacode-adulto", "eq-carro-paros-adulto-pediatrico", "eq-carro-paros-adulto", "eq-torre-oxigeno", "eq-simulador-trauma", "eq-simulador-descompresion-toracica", "eq-cincha-pelvica"],
    paquetes: [],
    tiempoMontajeMin: 45,
    duracionMin: 330,
    maxEstudiantes: 12,
    grupoReferencia: 12,
    recursos: [
      { tipo: "simman-3g", nombre: "SimMan 3G con monitoreo", categoria: "equipo", cantidadBase: 1 },
      { tipo: "megacode-adulto", nombre: "Megacode adulto con monitoreo", categoria: "equipo", cantidadBase: 1 },
      { tipo: "simman-clasico", nombre: "SimMan clásico con monitoreo", categoria: "equipo", cantidadBase: 1 },
      { tipo: "simulador-trauma", nombre: "Simulador de trauma", categoria: "equipo", cantidadBase: 1 },
      { tipo: "kit-heridas", nombre: "Kit de heridas (TEC, cuello, raquimedular, quemaduras)", categoria: "insumo", cantidadBase: 1 },
      { tipo: "carro-paros-adulto", nombre: "Carro de paros adulto", categoria: "equipo", cantidadBase: 2 },
      { tipo: "carro-paros-adulto-pediatrico", nombre: "Carro de paros adulto/pediátrico", categoria: "equipo", cantidadBase: 1 },
      { tipo: "torre-oxigeno", nombre: "Torre de oxígeno", categoria: "equipo", cantidadBase: 3 },
      { tipo: "cincha-pelvica", nombre: "Cincha pélvica", categoria: "equipo", cantidadBase: 1 },
      { tipo: "caja-tubo-torax", nombre: "Caja de tubo a tórax", categoria: "instrumental", cantidadBase: 1 },
      { tipo: "simulador-descompresion-toracica", nombre: "Simulador de descompresión torácica", categoria: "equipo", cantidadBase: 2, estudiantesPorUnidad: 6 },
    ],
    fuente: "Módulo Trauma (formato de solicitud) + lista de chequeo 2026, día 6",
    supuestos: [
      "Grupo de referencia de 12 estudiantes.",
      "Duración de 330 min asumida (igual a los otros módulos de la programación 2022-2).",
      "Montaje de 45 min por el volumen de equipos.",
    ],
  },
];

// Recursos de una práctica según el número de estudiantes.
export function calcularRecursos(practica, estudiantes) {
  const n = Number(estudiantes) || 0;
  return practica.recursos.map((r) => ({
    ...r,
    cantidad: r.estudiantesPorUnidad
      ? Math.min(r.cantidadBase, Math.max(1, Math.ceil(n / r.estudiantesPorUnidad)))
      : r.cantidadBase,
  }));
}

export default practicasIniciales;
```

## 7. Pantalla `/practicas` (`Practicas.jsx` + `Practicas.css`)

### 7.1 Estructura

1. **Encabezado:** título "Prácticas estandarizadas" y una línea explicando que, al reservar una práctica, el espacio, el cupo y los recursos se asocian automáticamente.
2. **Filtros:** búsqueda por nombre y filtro por `categoria` (con la opción "Todas"). Usa `CampoFormulario`.
3. **Catálogo:** cuadrícula de tarjetas (`Tarjeta`), una por práctica, con:
   - nombre y categoría,
   - espacio, duración (en horas y minutos) y tiempo de montaje,
   - cupo máximo,
   - etiqueta "Escenario ruidoso" si `ruidosa` es `true` (con icono y texto, no solo color),
   - número de equipos e insumos requeridos,
   - botón **Ver detalle** (`Boton` secundario).
4. **Detalle de la práctica** (`Modal` o panel dentro de la página; el que ya tenga la base):
   - Datos generales: descripción, espacio, duración, montaje, cupo máximo.
   - **Estaciones** de la práctica, como lista.
   - **Calculadora de recursos:** un campo numérico "Número de estudiantes" (mínimo 1, máximo `maxEstudiantes`, valor inicial `grupoReferencia`). Debajo, una `Tabla` con los recursos calculados por `calcularRecursos`: nombre, categoría (equipo, instrumental, insumo) y cantidad. La tabla se recalcula al cambiar el número. Si el valor supera `maxEstudiantes`, muestra una `Alerta` de aviso y limita el cálculo al máximo.
   - Sección "Datos por confirmar con el laboratorio" con la lista `supuestos`, en una `Alerta` informativa, para que se note que es un mockup.
   - Botón primario **Reservar esta práctica**.
5. **Estado vacío:** si el filtro no encuentra nada, mensaje claro y botón para limpiar filtros.

### 7.2 Comportamiento

- `AppContext.jsx` ya expone `practicas`, `espacios`, `equipos` y `paquetes` mediante `useApp()` (las prácticas vienen de `practicasIniciales`). La pantalla debe leerlos de ahí, no importar los archivos de datos directamente, salvo `calcularRecursos`, que se importa de `src/data/practicas.js`. Los nombres de espacio se buscan por ID en `espacios`; si un ID no existe, muestra el ID tal cual y no rompas la pantalla.
- El botón **Reservar esta práctica** enlaza a `/reservar?practica=<id>` (con `Link` de react-router-dom, como ya hace la base). `Reservar.jsx` lee ese parámetro y preselecciona la práctica; no hace falta tocarlo desde esta pantalla.
- El estado de filtros y de la práctica seleccionada es local (`useState`); no necesita contexto global ni `localStorage`.
- La pantalla no crea ni modifica reservas.

### 7.3 Estilo y accesibilidad

- Solo variables de `tokens.css` y componentes compartidos. Tipografías: Roboto Slab para títulos, Roboto para texto.
- Los estados y avisos siempre con texto o icono, además del color.
- Etiquetas (`label`) asociadas a cada campo, navegación con teclado en el modal y foco visible.
- Diseño responsive: escritorio primero, que se vea bien en tablet. La cuadrícula pasa de 3 a 2 y a 1 columna.
- Las tablas largas hacen scroll horizontal dentro de su contenedor, no en toda la página.

## 8. Catálogo de tipos de equipo (para acordar con la Persona D)

Estos son los `tipo` usados en las prácticas. La Persona D debería usar los mismos slugs en un campo `tipo` de cada equipo de `equipos.js`, para que el inventario y las prácticas se puedan cruzar.

| Slug | Equipo | Se usa en |
| --- | --- | --- |
| `simman-3g` | SimMan 3G con monitoreo | pr-002, pr-005 |
| `simman-clasico` | SimMan clásico con monitoreo | pr-005 |
| `megacode-adulto` | Megacode adulto con monitoreo | pr-002, pr-005 |
| `simmom` | SimMom con monitoreo | pr-003 |
| `simulador-trauma-materna` | Simulador de trauma materna | pr-003 |
| `simulador-parto` | Simulador de parto Susana | pr-003 |
| `simulador-newborn` | Simulador New Born | pr-004 |
| `simulador-neosim` | Simulador NeoSim | pr-004 |
| `baby-anne-rcp` | Baby Anne RCP | pr-001, pr-004 |
| `modelo-bebe` | Modelo de bebé | pr-004 |
| `torso-rcp-adulto` | Torso RCP adulto | pr-001 |
| `torso-rcp-pediatrico` | Torso RCP pediátrico | pr-001 |
| `simulador-ovace-adulto` | Simulador OVACE adulto | pr-001 |
| `simulador-ovace-pediatrico` | Simulador OVACE pediátrico | pr-001 |
| `simulador-trauma` | Simulador de trauma | pr-001, pr-005 |
| `simulador-descompresion-toracica` | Simulador de descompresión torácica | pr-005 |
| `simulador-cricotiroidotomia` | Simulador de cricotiroidotomía | pr-002 |
| `cabeza-via-aerea-adulto` | Cabeza de vía aérea adulto | pr-002 |
| `cabeza-intubacion-neonatal` | Cabeza de intubación neonatal | pr-004 |
| `pelvis-taponamiento-uterino` | Pelvis de taponamiento uterino | pr-003 |
| `pelvis-extraccion-placenta` | Pelvis de extracción manual de placenta | pr-003 |
| `pelvis-parto` | Pelvis de parto | pr-004 |
| `bvm-adulto`, `bvm-pediatrico`, `bvm-lactante` | BVM por tamaño | pr-001, pr-002 |
| `dea` | DEA con parches | pr-001 |
| `desfibrilador-marcapasos` | Desfibrilador con marcapasos | pr-002 |
| `carro-paros-adulto`, `carro-paros-adulto-pediatrico` | Carros de paros | pr-002, pr-003, pr-005 |
| `torre-oxigeno`, `fuente-oxigeno`, `bala-oxigeno` | Fuentes de oxígeno | pr-001, pr-002, pr-003, pr-005 |
| `aspirador-secreciones` | Aspirador de secreciones | pr-004 |
| `servocuna` | Servocuna | pr-004 |
| `monitor-signos-vitales` | Sistema de monitoreo de signos vitales | pr-004 |
| `camilla`, `tabla-baxtrap`, `collar-cervical`, `cincha-pelvica` | Inmovilización y traslado | pr-001, pr-004, pr-005 |
| `botiquin-primeros-auxilios` | Botiquín de primeros auxilios | pr-001 |
| `lampara-cuello-cisne` | Lámpara de cuello de cisne | pr-003 |
| `kit-ferulas` | Kit de férulas | pr-001 |

Los kits de instrumental (laringoscopio, máscaras laríngeas, tubos, cricotiroidotomía, cánulas, cajas neonatales, tubo a tórax) y los insumos (colchonetas, lubricante, guías de intubación, medicamentos simulados, kit de heridas, tarjetas de triage) usan los slugs que aparecen en `practicas.js`; el inventario completo de insumos y el control pieza por pieza del instrumental quedan para la segunda etapa.

## 9. Reglas de negocio que esta pantalla debe respetar

- Horario del laboratorio: 6:00 a. m. a 7:00 p. m. Una práctica con `duracionMin` mayor que ese horario no se puede reservar completa en un día; si pasa, mostrar un aviso en el detalle. (Las prácticas de 330 min caben.)
- Debe haber tiempo de montaje entre una reserva y la siguiente en el mismo espacio (`tiempoMontajeMin`).
- Cada práctica respeta el cupo del espacio: `maxEstudiantes` no puede superar la `capacidad` del espacio en `espacios.js`.
- Un recurso no puede estar en dos reservas a la vez (lo valida la Persona B al reservar; aquí solo se informa).
- Los consumibles se descuentan cuando la práctica se marca como realizada (fuera del alcance de este mockup; no implementar).

## 10. Datos por confirmar con el laboratorio

Cuando se pueda preguntar, estos son los puntos concretos:

1. **Cantidad por estudiante.** Los formatos traen cantidades para el grupo completo, sin número de participantes. Confirmar el tamaño de grupo y cuántos estudiantes comparten cada equipo.
2. **Duración y montaje reales** de cada módulo (se tomaron de la programación 2022-2 y del volumen de equipos).
3. **Neonatos:** la lista de chequeo 2026 lo marca como REVISAR. Confirmar cantidades y si se hace en 207 o en 310.
4. **Trauma:** no hay programación detallada en los archivos; confirmar duración.
5. **Código rojo:** confirmar cuántos carros de paro y torres de oxígeno requiere solo esta práctica.
6. **Espacios:** confirmar las aulas reales y si el mockup debe incluir 207 y 210 como espacios propios.
7. **Simuladores de trauma en RCP/triage:** 2 (formato) o 3 (lista de chequeo).

## 11. Qué entregar al terminar

Al finalizar, Antigravity debe responder con:

1. Lista de archivos modificados (deben ser solo los tres de la sección 2).
2. Si `equipos` quedó vacío o con IDs, y por qué (sección 5.4).
3. Cualquier cambio que haga falta en archivos de otras personas, indicando de quién es y qué se necesita (por ejemplo: la Persona B debe leer `location.state.practicaId` y usar `calcularRecursos`; la Persona D debe agregar `tipo` a cada equipo; la Persona A debe confirmar los espacios).
4. Cómo probar la pantalla.
5. Si `reservas.js` (datos de ejemplo de la Persona B) todavía referencia las prácticas viejas con espacios que ya no corresponden, avisarlo; no editar ese archivo.

## 12. Criterios de aceptación

- `npm run dev` abre `/practicas` sin errores en la consola.
- Se ven las 5 prácticas con sus datos; la búsqueda y el filtro por categoría funcionan.
- En el detalle, al cambiar el número de estudiantes se recalculan las cantidades. Con el grupo de referencia de `pr-001` (14) salen 7 torsos de RCP adulto, y con 10 estudiantes salen 5.
- Un valor mayor que `maxEstudiantes` muestra aviso y no rompe el cálculo.
- `Reservar.jsx` sigue funcionando exactamente como antes (el formulario de la Persona B no se rompe) porque no se renombró ningún campo existente.
- La pantalla usa solo variables de `tokens.css` y componentes compartidos, y se ve bien en escritorio y tablet.
- Ningún nombre de persona real aparece en los datos.
