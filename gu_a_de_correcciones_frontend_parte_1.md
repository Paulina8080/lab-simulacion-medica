# Parte 1: Roles, Permisos, Notificaciones y Corrección Crítica

## ⚠️ Reglas de Ejecución y Optimización de Tokens (OBLIGATORIO)
1. **Ahorro de tokens y lectura quirúrgica:** NO leas archivos completos innecesariamente, especialmente `Reservar.jsx`. Usa herramientas de búsqueda por texto (`grep` / búsqueda de cadenas) para localizar las líneas exactas y lee **únicamente** los rangos de líneas necesarios alrededor de cada coincidencia.
2. **Edición parcial:** Aplica ediciones puntuales (diffs / reemplazos por bloque). **NUNCA reescribas un archivo completo.**
3. **Verificación obligatoria antes de editar:** Esta guía fue redactada sin ejecución previa en navegador. Antes de modificar cualquier línea, **inspecciona el código real para confirmar cómo está implementado el error** y asegúrate de que la solución no rompa dependencias cercanas.
4. **Cierre de tarea:** Al finalizar todos los puntos, ejecuta `npm run build` para verificar que no haya errores de compilación/sintaxis y realiza un `commit` descriptivo con los cambios.

---

## 📋 Lista de Tareas a Ejecutar

### 1. [PRIORIDAD ALTA / CRÍTICO] Pantalla en blanco al abrir "Solicitar equipo adicional"
* **Problema:** Al hacer clic o interactuar con la opción de "Solicitar equipo adicional", la aplicación se rompe y muestra una pantalla en blanco (error de renderizado/excepción no controlada en React).
* **Acción:** 
  * Busca por texto `"Solicitar equipo adicional"` en el proyecto (probablemente en `Reservar.jsx` o componentes hijos).
  * Revisa el estado, props o mapeos (`map`, acceso a propiedades de objetos `undefined`, etc.) que se disparan al activar esta sección o modal.
  * Corrige la referencia nula o el error de renderizado verificando su causa raíz en el código.

### 2. Eliminar el perfil/rol "Monitor"
* **Problema:** El rol `Monitor` ya no debe existir en la aplicación.
* **Acción:**
  * Busca todas las referencias a `"Monitor"` o `"monitor"` en el proyecto (selectores de usuario/login simulado, arreglos de roles, permisos, constantes, mocks y renderizados condicionales).
  * Elimina este perfil y limpia las validaciones asociadas para evitar referencias huérfanas.

### 3. Actualizar nombre de Coordinación: "Adrian" → "Adriana"
* **Problema:** El nombre del perfil de coordinación figura como "Adrian" y debe corregirse a "Adriana".
* **Acción:**
  * Busca `"Adrian"` en los datos mock, usuarios de prueba, encabezados o constantes de roles.
  * Reemplázalo por `"Adriana"` (asegurándote de no alterar nombres de variables internas si no es necesario, solo los textos visibles/datos de usuario, o actualiza ambos de forma consistente si aplica).

### 4. Permisos de Coordinación (Modo solo seguimiento)
* **Problema:** El rol de Coordinación (Adriana) tiene habilitadas acciones de gestión operativa que no le corresponden.
* **Acción:**
  * Ubica las validaciones de rol para Coordinación.
  * Restringe sus permisos para que **solo pueda hacer seguimiento/visualización** (ocultar o deshabilitar botones de aprobar, rechazar, editar montajes, crear/modificar reservas si aplica según la lógica actual del tablero/calendario).

### 5. Visibilidad de Notificaciones por Rol
* **Problema:** Las notificaciones de reservas llegan a perfiles incorrectos o muestran información de terceros.
* **Acción:**
  * Busca el componente o lógica de notificaciones (campana, panel de alertas, filtro de notificaciones).
  * **Técnicos:** Deben recibir y ver las notificaciones de reservas.
  * **Docentes:** Deben ver **únicamente** las notificaciones asociadas a sus propias reservas (filtrar por ID/nombre del docente actual).
  * **Coordinación:** No debe recibir notificaciones operativas de reservas (o ajustar según el filtro de técnicos/docentes).

### 6. Restricción de edición en el Calendario para Docentes
* **Problema:** En la vista de calendario, el rol Docente puede alterar el estado del montaje y la asistencia.
* **Acción:**
  * Busca la lógica del modal o tarjeta de detalle en el Calendario (donde se gestiona el montaje y la asistencia).
  * Si el usuario activo es `Docente`, deshabilita u oculta los controles para cambiar el estado de **montaje** y **asistencia** (deben ser de solo lectura para este rol).

### 7. Bug de estado "Hecho" en reserva `#res-004`
* **Problema:** En los datos iniciales/mock o en la lógica de estados, la reserva `#res-004` marcada como `"Hecho"` muestra el estado/etiqueta `"aprobada"` aunque nunca fue aprobada.
* **Acción:**
  * Busca `"res-004"` en el código.
  * Verifica cómo se calculan o renderizan las etiquetas de estado cuando una reserva tiene estado `"Hecho"` vs `"Aprobada"`, y corrige la inconsistencia tanto en el dato mock (si está mal definido) como en la lógica condicional que muestra la etiqueta.

### 8. Solicitar motivo al rechazar desde el Tablero
* **Problema:** Al rechazar una solicitud directamente desde el Tablero, la acción se ejecuta sin pedir justificación.
* **Acción:**
  * Busca la función/botón de rechazar en el componente del Tablero.
  * Implementa o conecta el flujo para que exija ingresar un **motivo de rechazo** (modal o input obligatorio antes de confirmar) y guarda dicho motivo en el objeto de la reserva, igual que en otras vistas si ya existe ese patrón.

### 9. Corregir alertas repetidas
* **Problema:** Se están disparando notificaciones/toasts o alertas duplicadas al ejecutar ciertas acciones.
* **Acción:**
  * Busca el sistema de alertas/toasts o `useEffect` / manejadores de eventos donde se disparen mensajes al usuario.
  * Identifica por qué se ejecutan dos veces (ej. doble llamada en el handler, dependencias mal configuradas en `useEffect`, o disparo tanto en el componente hijo como en el padre) y asegúrate de que cada alerta se muestre una sola vez.

---

## ✅ Checklist Final antes de responder
- [ ] Todos los errores fueron confirmados en el código fuente antes de editar.
- [ ] `Reservar.jsx` fue editado por rangos sin reescribir el archivo entero.
- [ ] `npm run build` ejecutado con éxito (sin errores).
- [ ] Cambios guardados en un `commit` limpio.