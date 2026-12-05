// js/utils/storage.js
// localStorage puede lanzar excepciones (modo privado, cuota llena, cookies
// bloqueadas). Estas preferencias son "nice to have": si fallan, la app sigue.

export const storage = {
    get(key, fallback = null) {
        try {
            const value = localStorage.getItem(key);
            return value === null ? fallback : value;
        } catch {
            return fallback;
        }
    },
    set(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (error) {
            console.warn(`No se pudo guardar "${key}" en localStorage:`, error);
        }
    }
};

export const KEYS = {
    theme: 'taskflow-theme',
    scratchpad: 'taskflow-scratchpad',
    ganttZoom: 'gantt-zoom',
    ganttCollapsed: 'gantt-collapsed',
    flash: 'taskflow-flash'
};
