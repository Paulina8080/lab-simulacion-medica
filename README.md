# Mockup Funcional - Reservas Laboratorio de Simulación Médica

Aplicación front-end desarrollada en **React + Vite** para la gestión y reserva de espacios, equipos e instrumental médico del **Laboratorio de Simulación Médica - Universidad de Antioquia (UdeA)**.

---

## 🎨 Identidad Visual y Reglas de Estilo

Este proyecto implementa fielmente las pautas definidas en `UI-contexto.md`:

- **Color Primario Institucional:** Verde UdeA Pantone 349 C (`#026937`) y hover `#35944b`.
- **Colores de Estado:**
  - 🟢 **Disponible / Confirmada:** `#43b649`
  - 🟠 **Reservado / Pendiente:** `#f9a12c`
  - 🔴 **Ocupado / Cancelada:** `#ef434d`
  - 🔵 **Mantenimiento / Fuera de servicio:** `#137598`
- **Tipografías Google Fonts:**
  - Títulos y encabezados: **Roboto Slab** (con serif institucional).
  - Texto de lectura y controles: **Roboto**.
- **Variables de Estilos:** Configuradas en [`src/styles/tokens.css`](src/styles/tokens.css).

---

## 🚀 Inicio Rápido

### Prerrequisitos
- Node.js (v18 o superior)
- npm o pnpm

### Instalación y Ejecución

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo local
npm run dev

# 3. Compilar para producción
npm run build
```

El servidor local abrirá la aplicación en `http://localhost:3000`.

---

## 📂 Estructura del Proyecto

```
lab-simulacion-medica/
├── UI-contexto.md               # Especificación de requerimientos y diseño
├── package.json
├── vite.config.js
├── index.html                  # Fuentes institucionales y meta
└── src/
    ├── main.jsx                # Punto de entrada React
    ├── App.jsx                 # Rutas de navegación principales
    ├── styles/
    │   ├── tokens.css          # Variables CSS (colores UdeA, tipografía, sombras)
    │   └── global.css          # Reseteo y utilidades generales
    ├── context/
    │   └── AppContext.jsx      # Estado global simulado (localStorage) y selector de rol
    ├── components/             # Componentes compartidos del sistema de diseño
    │   ├── Layout.jsx          # Cabecera verde UdeA + menú lateral + selector de rol
    │   ├── Tarjeta.jsx         # Card contenedor estilizado
    │   ├── Boton.jsx           # Botones primario, secundario, peligro, fantasma
    │   ├── EtiquetaEstado.jsx  # Badges accesibles con icono + texto
    │   ├── Tabla.jsx           # Tabla responsiva para listados y turnos
    │   ├── Modal.jsx           # Ventana modal accesible con backdrop
    │   ├── Alerta.jsx          # Banners de éxito, aviso, error e información
    │   └── CampoFormulario.jsx # Inputs, selects, fechas y áreas de texto
    ├── data/                   # Datos locales simulados ("quemados")
    │   ├── espacios.js         # Espacios y salas del laboratorio
    │   ├── equipos.js          # Inventario de simuladores y equipos
    │   ├── paquetes.js         # Cajas e instrumental quirúrgico
    │   ├── practicas.js        # 5 prácticas estandarizadas
    │   └── reservas.js         # Solicitudes y reservas iniciales
    ├── utils/
    │   └── estado.js           # Validaciones de horario (6 a 19h), aforo y solapamiento
    └── pages/
        ├── Tablero.jsx         # Frente Persona A: Dashboard y métricas
        ├── Calendario.jsx      # Frente Persona A: Cuadrícula horaria por espacios
        ├── Reservar.jsx        # Frente Persona B: Formulario con validaciones
        ├── Practicas.jsx       # Frente Persona C: Catálogo estandarizado
        └── Equipos.jsx         # Frente Persona D: Inventario y salida de bienes
```

---

## 👥 Organización de Trabajo en Paralelo

Para mantener la consistencia y evitar conflictos al integrar:

| Integrante | Frente de Trabajo | Pantallas / Archivos | Rama sugerida |
|---|---|---|---|
| **Persona A** | Base, Calendario y Tablero | `Tablero.jsx`, `Calendario.jsx`, `Layout.jsx`, `tokens.css` | `feature/tablero` |
| **Persona B** | Formulario de Reservas | `Reservar.jsx`, `reservas.js` | `feature/reservas` |
| **Persona C** | Estandarización de Prácticas | `Practicas.jsx`, `practicas.js` | `feature/practicas` |
| **Persona D** | Equipos e Inventario | `Equipos.jsx`, `equipos.js`, `paquetes.js` | `feature/equipos` |

### Reglas para los integrantes:
1. Usar únicamente los componentes compartidos de `src/components/` (`Boton`, `Tarjeta`, `CampoFormulario`, etc.).
2. No usar colores manuales "hardcodeados"; usar las variables de `tokens.css` (`var(--color-primario)`, `var(--estado-disponible)`, etc.).
3. No colocar datos directos en las vistas; importarlos desde `src/data/` o usar las funciones del `useApp()` (`agregarReserva`, etc.).

