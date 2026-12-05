// js/utils/format.js
// Formatos y catálogos compartidos por todas las vistas.

/** Segundos -> 'mm:ss' o 'hh:mm:ss' */
export function formatTime(totalSeconds) {
    const secs = Math.max(0, Math.floor(totalSeconds || 0));
    const h = Math.floor(secs / 3600);
    const m = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return h === 0 ? `${m}:${s}` : `${String(h).padStart(2, '0')}:${m}:${s}`;
}

/** 'task_abc123' -> 'TSK-C123'. Tolera IDs sin prefijo. */
export function shortId(id) {
    const value = String(id ?? '');
    const tail = value.includes('_') ? value.split('_')[1] : value;
    return `TSK-${tail.slice(-4).toUpperCase()}`;
}

export const PRIORITIES = {
    high:   { label: 'Alta',  icon: '🔴', rank: 1 },
    medium: { label: 'Media', icon: '🟡', rank: 2 },
    low:    { label: 'Baja',  icon: '🔵', rank: 3 }
};

export const STATUSES = {
    'pending':     { label: 'Pendiente',  css: 'pending' },
    'in-progress': { label: 'En curso',   css: 'progress' },
    'completed':   { label: 'Completado', css: 'completed' }
};

export const priorityLabel = (p) => (PRIORITIES[p] || PRIORITIES.medium).label;

/** Orden: prioridad alta primero; a igual prioridad, vence antes primero (sin fecha al final). */
export function byPriorityThenDue(a, b) {
    const pa = (PRIORITIES[a.priority] || PRIORITIES.medium).rank;
    const pb = (PRIORITIES[b.priority] || PRIORITIES.medium).rank;
    if (pa !== pb) return pa - pb;
    return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
}

/** Porcentaje de checklist completado (null si no tiene subtareas) */
export function checklistProgress(task) {
    const subtasks = task.subtasks || [];
    if (subtasks.length === 0) return null;
    const done = subtasks.filter(s => s.completed).length;
    return { done, total: subtasks.length, percent: Math.round((done / subtasks.length) * 100) };
}
