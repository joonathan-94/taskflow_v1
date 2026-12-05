// js/config.js
// Parámetros de la aplicación en un solo lugar (antes eran "números mágicos"
// repartidos por el código).

export const APP_CONFIG = Object.freeze({
    // Límite de tareas "En Progreso" antes de mostrar el aviso de burnout (Kanban)
    wipLimit: 3,

    // Deep Work (Pomodoro)
    pomodoro: Object.freeze({
        focusMinutes: 25,
        breakMinutes: 5,
        sessionsPerCycle: 4
    }),

    // Días libres personales (YYYY-MM-DD). El Gantt los sombrea como no laborables.
    diasLibres: Object.freeze([])
});
