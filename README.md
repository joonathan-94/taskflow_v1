# TaskFlow Pro v3.0 — Enterprise

Aplicación web de gestión de proyectos, tareas y productividad personal construida con **Vanilla JavaScript (ES6+)**, **HTML5**, **CSS3** e **IndexedDB** para persistencia local de datos sin dependencias externas ni backend requerido.

---

## Características Principales

### Vistas Globales de Trabajo
- **Centro de Mando (Dashboard):** Panel estilo *Bento Box* con métricas clave, tasa de finalización animada, gráfico SVG de velocidad de los últimos 7 días y horas de enfoque acumuladas.
- **Tablero Kanban:** Gestión visual por columnas (*Pendientes*, *En Progreso*, *Completadas*) con soporte *Drag & Drop*, detección de bloqueos por dependencias, control de límite WIP (máximo 3 tareas en curso para evitar *burnout*) y tarjetas con efecto *3D Tilt*.
- **Lista Densa (Data Grid):** Vista tabular de alta densidad con identificadores únicos (`TSK-XXXX`), etiquetas de proyecto, estado, prioridad, alertas de vencimiento y edición rápida con doble clic.
- **Mi Día (Eat the Frog):** Priorización automática de la misión crítica principal del día, lista de tareas en reserva, captura rápida y ritual de cierre diario.
- **Gantt Global:** Línea de tiempo interactiva agrupada por proyecto con niveles de zoom (*Día*, *Semana*, *Mes*), línea base (*baseline*), dependencias dinámicas trazadas en SVG, arrastre/redimensionamiento de barras y resaltado de ruta crítica.
- **Calendario Universal:** Matriz de productividad (*Heatmap* de los últimos 90 días estilo GitHub) y radar de próximos vencimientos.
- **Grafo de Conocimiento 2D:** Lienzo interactivo con desplazamiento (*pan*) que visualiza las relaciones y dependencias entre tareas activas.

### Herramientas de Productividad y Control
- **Deep Work HUD (Pomodoro):** Temporizador circular inmersivo de 25 minutos con ciclos de descanso de 5 minutos, registro automático de tiempo invertido y pantalla de recompensa al completar sesiones.
- **Cronómetro por Tarea:** Contador libre integrado directamente en las tarjetas en progreso.
- **Command Palette (`Ctrl + K` / `Cmd + K`):** Buscador rápido de tareas por título/ID y navegación instantánea entre vistas usando el prefijo `>`.
- **Scratchpad Diario (`Alt + N`):** Panel lateral deslizante de notas rápidas con autoguardado en `localStorage`.
- **Editor de Tareas con Markdown y Checklists:** Soporte para formato rápido (negrita, cursiva, listas, bloques de código SQL/JS/HTML/CSS) y subtareas interactivas con barra de progreso.
- **Centro de Datos y Respaldo:** Exportación de la base de datos en **JSON** (copia maestra), **CSV** (reportes) y **XML** (sistemas legacy), además de restauración mediante *Drag & Drop* de archivos `.json`.
- **Motor de Temas Eye-Care:** Alternancia entre modo oscuro (*WayneTech Dark*) y modo claro con persistencia en `localStorage`.

---

## Estructura del Proyecto

```text
taskflow/
├── index.html          # Estructura principal, modales y vistas de la aplicación
├── css/
│   └── styles.css      # Sistema de diseño, variables de tema, animaciones y layouts
└── js/
    ├── config.js       # Configuración regional y días libres personalizados
    ├── db.js           # Capa de persistencia sobre IndexedDB (TaskFlowDB_v3)
    ├── state.js        # Gestión centralizada del estado en memoria y temporizadores
    ├── ui.js           # Renderizado dinámico de vistas, eventos e interacciones
    └── app.js          # Punto de entrada e inicialización del ciclo de vida
```

---

## Instalación y Uso Local

Este proyecto no requiere compilación ni instalación de paquetes (`npm` o bundlers).

1. **Clonar el repositorio:**
   ```bash
   git clone https://github.com/joonathan-94/taskflow_v1.git
   cd taskflow_v1
   ```

2. **Ejecutar la aplicación:**
   - Abre el archivo `index.html` directamente en tu navegador web moderno favorito (Chrome, Edge, Firefox, Brave), **o**
   - Utiliza una extensión como **Live Server** en VS Code para servirlo en `http://localhost:5500`.

---

## Atajos de Teclado

| Atajo | Acción |
| :--- | :--- |
| `Ctrl + K` / `Cmd + K` | Abrir la paleta de comandos y búsqueda global |
| `>` *(dentro de Command Palette)* | Filtrar y navegar rápidamente entre vistas |
| `Alt + N` | Abrir o cerrar el panel de notas rápidas (*Scratchpad*) |
| `Esc` | Cerrar la paleta de comandos |
| `Doble clic` *(en Lista Densa o Gantt)* | Abrir el modal de edición de la tarea seleccionada |

---

## Autor

- **Jonathan** — [@joonathan-94](https://github.com/joonathan-94)