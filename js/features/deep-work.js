// js/features/deep-work.js
// Deep Work HUD (Pomodoro).
//
// Mejoras respecto a la versión anterior:
//  - La cuenta atrás se calcula contra una hora de fin (endsAt), no restando 1
//    por tick: no deriva si la pestaña se ralentiza.
//  - El tiempo de enfoque se acredita a la tarea con precisión de segundos.
//  - Al terminar el descanso ya no aparece un alert() bloqueante ni queda el
//    contador en 00:00 (antes "Retomar" volvía a terminar al instante).
//  - Cerrar con ✖, con Esc o con el fondo pasa por la misma limpieza.

import { State } from '../core/state.js';
import { requestRender } from '../core/events.js';
import { APP_CONFIG } from '../config.js';
import { byId } from '../utils/dom.js';
import { formatTime } from '../utils/format.js';
import { openModal, closeModal } from '../ui/modal.js';
import { notify } from '../ui/toast.js';
import { missionPassed } from './fx.js';
import * as timers from './timers.js';

const FOCUS_SECS = APP_CONFIG.pomodoro.focusMinutes * 60;
const BREAK_SECS = APP_CONFIG.pomodoro.breakMinutes * 60;
const SESSIONS = APP_CONFIG.pomodoro.sessionsPerCycle;
const PERSIST_EVERY_MS = 10_000;

// Estados: idle | focus | paused | break | break-paused
const dw = {
    taskId: null,
    state: 'idle',
    total: FOCUS_SECS,
    remaining: FOCUS_SECS,
    endsAt: 0,
    sessions: 0,
    interval: null,
    lastTick: 0,
    carryMs: 0,
    lastPersist: 0
};

let n = {}; // nodos
let circumference = 0;

const isRunningPhase = () => dw.state === 'focus' || dw.state === 'break';
const isBreakPhase = () => dw.state === 'break' || dw.state === 'break-paused';

/** Suma a la tarea el tiempo de enfoque transcurrido desde el último tick */
function creditFocusTime(now = Date.now()) {
    if (dw.state !== 'focus') { dw.lastTick = now; return; }
    dw.carryMs += now - dw.lastTick;
    dw.lastTick = now;
    const seconds = Math.floor(dw.carryMs / 1000);
    if (seconds <= 0) return;
    dw.carryMs -= seconds * 1000;
    const task = State.getTask(dw.taskId);
    if (task) task.timeSpent = (task.timeSpent || 0) + seconds;
    if (now - dw.lastPersist >= PERSIST_EVERY_MS) persist();
}

function persist() {
    dw.lastPersist = Date.now();
    if (dw.taskId) State.saveTaskSilently(dw.taskId);
}

function stopInterval() {
    clearInterval(dw.interval);
    dw.interval = null;
}

function run() {
    stopInterval();
    const now = Date.now();
    dw.endsAt = now + dw.remaining * 1000;
    dw.lastTick = now;
    dw.lastPersist = now;
    dw.interval = setInterval(tick, 250);
    updateUI();
}

function tick() {
    const now = Date.now();
    creditFocusTime(now);
    dw.remaining = Math.max(0, Math.ceil((dw.endsAt - now) / 1000));
    updateUI();
    if (dw.remaining === 0) finishPhase();
}

function finishPhase() {
    stopInterval();
    if (dw.state === 'focus') {
        dw.sessions++;
        persist();
        dw.state = 'break-paused';
        dw.total = dw.remaining = BREAK_SECS;
        updateUI();
        missionPassed(() => n.btnResume?.focus());
    } else {
        dw.state = 'idle';
        dw.total = dw.remaining = FOCUS_SECS;
        updateUI();
        notify('¡Descanso terminado! Listo para la siguiente sesión.', { type: 'success' });
    }
}

function pause() {
    creditFocusTime();
    stopInterval();
    dw.remaining = Math.max(0, Math.ceil((dw.endsAt - Date.now()) / 1000));
    if (dw.state === 'focus') persist();
    dw.state = dw.state === 'focus' ? 'paused' : 'break-paused';
    updateUI();
}

function startPhase(state, seconds) {
    creditFocusTime();
    if (dw.state === 'focus') persist();
    dw.state = state;
    dw.total = dw.remaining = seconds;
    run();
}

function setProgressRing(fraction) {
    if (!n.circle) return;
    n.circle.style.strokeDashoffset = String(circumference * (1 - fraction));
}

function updateUI() {
    n.timer.textContent = formatTime(dw.remaining);
    setProgressRing(dw.total ? dw.remaining / dw.total : 0);
    n.sessions.textContent = `Sesión ${(dw.sessions % SESSIONS) + 1}/${SESSIONS}`;

    n.btnStart.classList.toggle('u-hidden', dw.state !== 'idle');
    n.btnPause.classList.toggle('u-hidden', !isRunningPhase());
    n.btnResume.classList.toggle('u-hidden', !(dw.state === 'paused' || dw.state === 'break-paused'));
    n.btnBreak.classList.toggle('u-hidden', isBreakPhase());
    n.btnBackFocus.classList.toggle('u-hidden', !isBreakPhase());

    n.modal.classList.toggle('is-break', isBreakPhase());
    n.status.textContent = isBreakPhase()
        ? `DESCANSO (${APP_CONFIG.pomodoro.breakMinutes}m)`
        : `MODO ENFOQUE (${APP_CONFIG.pomodoro.focusMinutes}m)`;
}

/** Limpieza común a cualquier forma de cerrar el HUD */
function onClose() {
    creditFocusTime();
    stopInterval();
    persist();
    dw.state = 'idle';
    requestRender();
}

export function openDeepWork(taskId) {
    const task = State.getTask(taskId);
    if (!task) return;
    // Evita contar doble: si la tarjeta tenía su cronómetro libre corriendo, se detiene
    timers.stop(taskId);
    stopInterval();
    Object.assign(dw, {
        taskId, state: 'idle', total: FOCUS_SECS, remaining: FOCUS_SECS,
        sessions: 0, carryMs: 0
    });
    n.title.textContent = task.title;
    updateUI();
    openModal(n.modal, { focus: n.btnStart });
}

export function initDeepWork() {
    n = {
        modal: byId('deep-work-modal'),
        title: byId('dw-task-title'),
        timer: byId('dw-timer'),
        status: byId('dw-status-text'),
        sessions: byId('dw-session-count'),
        circle: byId('dw-progress-circle'),
        btnStart: byId('btn-dw-start'),
        btnPause: byId('btn-dw-pause'),
        btnResume: byId('btn-dw-resume'),
        btnBreak: byId('btn-dw-break'),
        btnBackFocus: byId('btn-dw-back-focus'),
        btnClose: byId('btn-close-dw')
    };
    if (!n.modal) return;

    if (n.circle) {
        circumference = 2 * Math.PI * n.circle.r.baseVal.value;
        n.circle.style.strokeDasharray = `${circumference} ${circumference}`;
    }

    n.btnStart.addEventListener('click', () => startPhase('focus', FOCUS_SECS));
    n.btnPause.addEventListener('click', pause);
    n.btnResume.addEventListener('click', () => {
        dw.state = dw.state === 'paused' ? 'focus' : 'break';
        run();
    });
    n.btnBreak.addEventListener('click', () => startPhase('break', BREAK_SECS));
    n.btnBackFocus.addEventListener('click', () => startPhase('focus', FOCUS_SECS));
    n.btnClose.addEventListener('click', () => closeModal(n.modal));
    n.modal.addEventListener('modal:close', onClose);
}

/** Guarda el tiempo de enfoque acumulado (al ocultar/cerrar la pestaña) */
export function flushDeepWork() {
    if (dw.state === 'focus') { creditFocusTime(); persist(); }
}
