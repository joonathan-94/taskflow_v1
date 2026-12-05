// js/features/timers.js
// Cronómetros libres por tarjeta.
//
// Antes: setInterval sumaba +1 por tick. Si el navegador ralentizaba la pestaña
// en segundo plano (los timers se limitan a 1/min), el tiempo se perdía.
// Ahora: se guarda el instante de inicio y el tiempo se CALCULA (Date.now()),
// así que es exacto aunque los ticks se retrasen. Un único intervalo refresca
// todos los cronómetros visibles.

import { State } from '../core/state.js';
import { formatTime } from '../utils/format.js';

const PERSIST_EVERY_MS = 10_000;
const running = new Map(); // taskId -> { startedAt, baseSeconds }
let ticker = null;
let lastPersist = 0;

const elapsedOf = (entry) => entry.baseSeconds + Math.floor((Date.now() - entry.startedAt) / 1000);

export const isRunning = (taskId) => running.has(taskId);

/** Refleja el tiempo actual en todos los displays [data-timer-display] de la tarea */
function paint(taskId, seconds) {
    document.querySelectorAll(`[data-timer-display="${CSS.escape(taskId)}"]`)
        .forEach(el => { el.textContent = formatTime(seconds); });
}

function syncToTask(taskId) {
    const entry = running.get(taskId);
    const task = State.getTask(taskId); // se busca siempre: State puede haber reemplazado el objeto
    if (!entry || !task) return null;
    task.timeSpent = elapsedOf(entry);
    return task;
}

function tick() {
    running.forEach((entry, taskId) => {
        const task = syncToTask(taskId);
        if (!task) { running.delete(taskId); return; }
        paint(taskId, task.timeSpent);
    });
    if (Date.now() - lastPersist >= PERSIST_EVERY_MS) persistAll();
    if (running.size === 0) { clearInterval(ticker); ticker = null; }
}

function persistAll() {
    lastPersist = Date.now();
    running.forEach((_, taskId) => State.saveTaskSilently(taskId));
}

export function start(taskId) {
    const task = State.getTask(taskId);
    if (!task || running.has(taskId)) return;
    running.set(taskId, { startedAt: Date.now(), baseSeconds: task.timeSpent || 0 });
    if (!ticker) { lastPersist = Date.now(); ticker = setInterval(tick, 1000); }
}

export function stop(taskId) {
    if (!running.has(taskId)) return;
    syncToTask(taskId);
    running.delete(taskId);
    State.saveTaskSilently(taskId);
}

export function toggle(taskId) {
    if (running.has(taskId)) stop(taskId); else start(taskId);
    return running.has(taskId);
}

/** Sincroniza y guarda todos los cronómetros activos (al ocultar/cerrar la pestaña) */
export function flushTimers() {
    running.forEach((_, taskId) => syncToTask(taskId));
    persistAll();
}
