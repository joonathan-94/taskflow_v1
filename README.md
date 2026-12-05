# TaskFlow Pro v3.0 — Enterprise

Aplicación web de gestión de proyectos, tareas y productividad personal construida con **Vanilla JavaScript (ES Modules)**, **HTML5**, **CSS3** e **IndexedDB**. Todos los datos se guardan en tu navegador: no hay backend, cuentas ni dependencias de npm.

---

## Características Principales

### Vistas Globales de Trabajo
- **Centro de Mando (Dashboard):** panel estilo *Bento Box* con tasa de finalización animada, gráfico SVG de velocidad de los últimos 7 días, tareas superadas y horas de enfoque acumuladas.
- **Tablero Kanban:** columnas *Pendientes*, *En Progreso* y *Completadas* con *Drag & Drop*, bloqueo por dependencias, límite WIP configurable (aviso de *burnout*), checklists interactivos, cronómetro por tarjeta y efecto *3D Tilt*.
- **Lista Densa (Data Grid):** vista tabular con identificadores `TSK-XXXX`, proyecto, estado, prioridad, alertas de vencimiento y edición con doble clic.
- **Mi Día (Eat the Frog):** la tarea más crítica del día en primer plano, lista de reserva, captura rápida y ritual de cierre.
- **Gantt Global:** línea de tiempo con dependencias, ruta crítica real y edición directa (ver [Gantt](#gantt-global)).
- **Calendario Universal:** *heatmap* de los últimos 90 días estilo GitHub y radar de próximos vencimientos.
- **Grafo de Conocimiento 2D:** lienzo desplazable que organiza las tareas activas por capas según sus dependencias.

### Herramientas de Productividad
- **Deep Work HUD (Pomodoro):** sesiones de enfoque y descanso con anillo de progreso, registro automático del tiempo invertido y pantalla de recompensa.
- **Command Palette (`Ctrl + K` o `/`):** búsqueda de tareas por título o código y navegación entre vistas con el prefijo `>`; se maneja por completo con el teclado.
- **Scratchpad (`Alt + N`):** notas rápidas con autoguardado.
- **Editor de tareas:** formato Markdown rápido, checklist de pasos, fechas y horas, dependencia y prioridad.
- **Centro de Datos y Respaldo:** exportación JSON (copia maestra), CSV (Excel) y XML; restauración desde JSON con validación.
- **Temas oscuro y claro** con persistencia y sin parpadeo al cargar.

---

## Ejecución Local

> Desde la versión con **ES Modules**, `index.html` ya **no** se puede abrir con doble clic (`file://`): los navegadores bloquean la carga de módulos desde el sistema de archivos. Basta con cualquier servidor estático local.

1. **Clonar el repositorio**
   ```bash
   git clone https://github.com/joonathan-94/taskflow_v1.git
   cd taskflow_v1
   ```

2. **Servir la carpeta** (elige una opción)
   - **VS Code:** extensión *Live Server* → clic derecho en `index.html` → *Open with Live Server*.
   - **Python 3:** `python -m http.server 5500`
   - **Node.js:** `npx serve .`

3. Abrir `http://localhost:5500` (o el puerto que indique tu servidor).

**Navegadores compatibles:** Chrome / Edge 111+, Firefox 113+, Safari 16.4+.
Las fuentes (Inter, Space Mono) se cargan desde Google Fonts; sin conexión se usan las fuentes del sistema y la app funciona igual.

---

## Gantt Global

| Acción | Cómo |
| :--- | :--- |
| Mover una tarea | Arrastra la barra (se ajusta a días completos; el tooltip muestra las fechas nuevas) |
| Cambiar inicio o vencimiento | Arrastra el borde izquierdo o derecho de la barra |
| Crear una dependencia | Arrastra el punto ● del extremo de una barra hasta la tarea que debe esperar |
| Eliminar una dependencia | Clic sobre la línea |
| Cancelar un arrastre | `Esc` |
| Deshacer el último cambio | Botón **Deshacer** del aviso |
| Editar | Doble clic en la barra o en su nombre |
| Mover / cambiar duración con teclado | `Tab` hasta la barra · `←` `→` mueve un día · `Mayús + ←/→` cambia la duración · `Enter` edita |
| Zoom | Botones *Día / Semana / Mes* o `Ctrl + rueda` (anclado al puntero) |

- **Ruta crítica:** se calcula la *holgura total* de cada tarea (método CPM). Las tareas sin holgura, cuyo retraso retrasaría el proyecto, se resaltan con el botón **⚡ Ruta crítica**.
- **Conflictos:** si una tarea empieza antes de que termine aquella de la que depende, la línea y la barra se marcan en rojo; el chip **⚠ N conflictos** recorre cada uno.
- **Lectura del plan:** grupos por proyecto plegables con barra resumen y % de avance, línea base (plan original) con retraso en rojo, hitos (tareas con solo fecha de vencimiento), tareas vencidas, fines de semana, días libres configurables y línea de *hoy* a la hora actual.

---

## Atajos de Teclado

| Atajo | Acción |
| :--- | :--- |
| `Ctrl + K` / `Cmd + K` o `/` | Abrir la paleta de comandos |
| `>` *(en la paleta)* | Buscar vistas en lugar de tareas |
| `↑` `↓` · `Enter` *(en la paleta)* | Navegar resultados · abrir |
| `Alt + N` | Abrir o cerrar el Scratchpad |
| `Esc` | Cerrar el modal o panel activo · cancelar un arrastre del Gantt |
| `Enter` *(en "Añadir paso")* | Agregar el paso al checklist sin enviar el formulario |
| Doble clic *(Lista, Gantt, Grafo)* | Editar la tarea |

---

## Configuración

Los parámetros de la aplicación están en [`js/config.js`](js/config.js):

```js
export const APP_CONFIG = {
    wipLimit: 3,                                  // límite de tareas "En Progreso" del Kanban
    pomodoro: { focusMinutes: 25, breakMinutes: 5, sessionsPerCycle: 4 },
    diasLibres: []                                // días no laborables que el Gantt sombrea, ej. ['2026-12-25']
};
```

---

## Estructura del Proyecto

```text
taskflow/
├── index.html                  # Estructura, modales y punto de entrada (js/main.js)
├── css/
│   ├── styles.css              # Importa las capas en orden de cascada
│   ├── base/                   # tokens.css (temas) · base.css (reset, foco, utilidades)
│   ├── layout/                 # app.css (sidebar, topbar, responsive)
│   ├── components/             # botones, formularios, modales, avisos, paneles flotantes
│   └── views/                  # un archivo por vista (kanban, gantt, calendar...)
└── js/
    ├── main.js                 # Arranque de la aplicación
    ├── config.js               # Parámetros (WIP, Pomodoro, días libres)
    ├── core/
    │   ├── db.js               # IndexedDB: transacciones atómicas y migraciones
    │   ├── state.js            # Datos en memoria (persistir primero, luego memoria)
    │   └── events.js           # Bus de eventos (render, navegación, proyectos)
    ├── utils/                  # dom (plantillas seguras), date, format, storage, timing, download
    ├── ui/                     # modal (Esc, foco, clic fuera) · toast (avisos con "Deshacer")
    ├── features/               # formularios, Deep Work, cronómetros, paleta, datos, tema, scratchpad, efectos
    └── views/
        ├── router.js           # Navegación y ciclo de vida de cada vista
        ├── dashboard.js · kanban.js · list.js · myday.js · calendar.js · graph.js
        └── gantt/              # model · schedule (CPM) · template · links · interactions · scale
```

### Principios de la arquitectura
- **Un módulo, una responsabilidad.** Cada vista exporta `render(container, { signal })`; el router aborta el `AbortSignal` al cambiar de vista y todos sus listeners se eliminan solos.
- **Persistir primero.** `State` escribe en IndexedDB y solo después actualiza la memoria; las escrituras múltiples (reordenar, restaurar) usan una única transacción.
- **Render seguro.** Todo texto del usuario se interpola con la plantilla `html` de `utils/dom.js`, que lo escapa; los datos importados se validan y normalizan.
- **Tiempo exacto.** Cronómetros y Pomodoro se calculan con marcas de tiempo, no sumando ticks, y se guardan al ocultar o cerrar la pestaña.
- **Accesible.** Navegación con teclado, `:focus-visible`, roles ARIA en modales y respeto por *reducir movimiento*.

---

## Datos y Privacidad

- Todo se guarda localmente en **IndexedDB** (`TaskFlowDB_v3`) y en `localStorage` (tema, notas, preferencias del Gantt). Nada sale de tu navegador.
- Exporta una **copia maestra JSON** con regularidad desde *⚙️ Datos y Respaldo*: borrar los datos del sitio en el navegador elimina tus tareas.
- La importación pide confirmación, descarta registros inválidos e informa cuántos se omitieron.

## Limitaciones Conocidas
- Cada tarea admite **una** dependencia (fin → inicio).
- La descripción admite sintaxis Markdown, pero se muestra como texto plano.

---

## Autor

- **Jonathan** — [@joonathan-94](https://github.com/joonathan-94)
