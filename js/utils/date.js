// js/utils/date.js
// Fechas "de calendario" (YYYY-MM-DD) siempre en hora LOCAL.
// Nunca usar toISOString() para obtener el día: convierte a UTC y desplaza
// la fecha un día según la zona horaria.

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Date -> 'YYYY-MM-DD' (hora local) */
export function toLocalISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/** 'YYYY-MM-DD' -> Date a medianoche local, o null si no es válida */
export function parseLocalDate(str) {
    if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
    const [y, m, d] = str.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    // Rechaza desbordes como 2026-02-31 y años de dos dígitos que JS reinterpreta
    if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
    return date;
}

export const isValidISODate = (str) => parseLocalDate(str) !== null;

/** Hoy a medianoche local */
export function startOfToday() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
}

export function addDays(date, days) {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
}

/** Días enteros entre dos fechas locales (b - a). Math.round absorbe los cambios de horario (DST). */
export const diffDays = (a, b) => Math.round((b - a) / DAY_MS);

export const isWeekend = (date) => date.getDay() === 0 || date.getDay() === 6;

/** ¿La tarea se completó en el día local indicado ('YYYY-MM-DD')? completedAt se guarda en UTC. */
export function isCompletedOn(task, localDateStr) {
    return task.status === 'completed' && !!task.completedAt &&
        toLocalISODate(new Date(task.completedAt)) === localDateStr;
}

/** Formatea 'YYYY-MM-DD' para mostrar (por defecto "12 dic") */
export function formatDate(str, options = { day: '2-digit', month: 'short' }) {
    const date = parseLocalDate(str);
    return date ? date.toLocaleDateString('es-ES', options) : '';
}
