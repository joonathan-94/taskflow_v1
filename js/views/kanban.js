// js/views/kanban.js — Tablero Kanban con Drag & Drop, límite WIP y bloqueos

import { State } from '../core/state.js';
import { requestRender } from '../core/events.js';
import { APP_CONFIG } from '../config.js';
import { html, raw, setHTML, safeColor, prefersReducedMotion } from '../utils/dom.js';
import { formatTime, shortId, priorityLabel, checklistProgress } from '../utils/format.js';
import { openTaskEditor } from '../features/task-form.js';
import { openDeepWork } from '../features/deep-work.js';
import { successBurst } from '../features/fx.js';
import * as timers from '../features/timers.js';

const COLUMNS = [
    { status: 'pending',     title: 'Pendientes' },
    { status: 'in-progress', title: 'En Progreso' },
    { status: 'completed',   title: 'Completadas' }
];

// ---------- Plantillas ----------
function checklist(task, progress) {
    return html`
        <div class="card-checklist">
            <div class="card-checklist__head">
                <span>Checklist</span> <span class="progress-text-percent">${progress.percent}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${progress.percent}%"></div></div>
            <div class="card-checklist-items">
                ${task.subtasks.map(sub => html`
                    <label class="card-subtask-item ${sub.completed ? 'completed' : ''}">
                        <input type="checkbox" class="chk-subtask" data-task-id="${task.id}" data-subtask-id="${sub.id}" ${sub.completed ? raw('checked') : ''}>
                        <span class="subtask-text">${sub.title}</span>
                    </label>`)}
            </div>
        </div>`;
}

function timerWidget(task) {
    const running = timers.isRunning(task.id);
    return html`
        <div class="timer-widget ${running ? 'running' : ''}">
            <div class="timer-widget__info">
                <span class="timer-widget__label">Tiempo Total</span>
                <span class="timer-widget__value" data-timer-display="${task.id}">${formatTime(task.timeSpent)}</span>
            </div>
            <div class="timer-widget__actions">
                <button type="button" class="btn-timer ${running ? 'pause' : 'play'}" data-action="timer" data-id="${task.id}"
                        aria-label="${running ? 'Pausar cronómetro' : 'Iniciar cronómetro'}">${running ? '⏸️' : '▶️'}</button>
                <button type="button" class="btn-focus-task" data-action="focus" data-id="${task.id}">🎯 Focus</button>
            </div>
        </div>`;
}

function card(task) {
    const blocker = State.blockerOf(task);
    const project = State.getProject(task.projectId);
    const progress = checklistProgress(task);
    return html`
        <article class="task-card ${blocker ? 'is-blocked' : ''} ${project ? 'has-project' : ''}" data-id="${task.id}"
                 draggable="${blocker ? 'false' : 'true'}" style="--project-color: ${safeColor(project?.color, 'transparent')}">
            ${blocker ? html`<div class="badge-blocked">🔒 Bloqueada por: ${blocker.title}</div>` : ''}
            <h4 class="task-title"><span class="task-id-badge">${shortId(task.id)}</span> <span>${task.title}</span></h4>
            <div class="task-meta">
                ${project ? html`<span class="task-project">${project.name}</span> • ` : ''}<span>Prioridad: ${priorityLabel(task.priority)}</span>
            </div>
            ${progress ? checklist(task, progress) : ''}
            ${task.status === 'in-progress' && !blocker ? timerWidget(task) : ''}
            <div class="task-actions">
                <button type="button" class="btn-cancel btn-myday ${task.isForToday ? 'active-myday' : ''}" data-action="myday" data-id="${task.id}"
                        aria-pressed="${task.isForToday ? 'true' : 'false'}">${task.isForToday ? '☀️ Quitar' : '🌤️ Mi Día'}</button>
                <button type="button" class="btn-action btn-edit-task" data-action="edit" data-id="${task.id}">✏️ Editar</button>
            </div>
        </article>`;
}

function column({ status, title }, tasks) {
    const isProgress = status === 'in-progress';
    const limit = APP_CONFIG.wipLimit;
    const over = isProgress && tasks.length > limit;
    const count = isProgress ? html`<span class="${over ? 'wip-count is-over' : 'wip-count'}">${tasks.length} / ${limit}</span>` : tasks.length;
    return html`
        <section class="kanban-column ${over ? 'wip-limit-reached' : ''}" data-status="${status}" aria-label="${title}">
            <h3>${title} (${count})</h3>
            ${over ? html`<div class="wip-warning-banner" role="status">⚠️ LÍMITE WIP EXCEDIDO (${tasks.length}/${limit})<br>Riesgo de Burnout Detectado</div>` : ''}
            <div class="task-list custom-scroll" data-status="${status}">
                ${tasks.map(card)}
            </div>
        </section>`;
}

// ---------- Interacciones ----------
function getDragAfterElement(list, y) {
    const cards = [...list.querySelectorAll('.task-card:not(.dragging)')];
    return cards.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        return offset < 0 && offset > closest.offset ? { offset, element: child } : closest;
    }, { offset: Number.NEGATIVE_INFINITY }).element;
}

function updateTimerButton(btn, running) {
    btn.textContent = running ? '⏸️' : '▶️';
    btn.classList.toggle('pause', running);
    btn.classList.toggle('play', !running);
    btn.setAttribute('aria-label', running ? 'Pausar cronómetro' : 'Iniciar cronómetro');
    btn.closest('.timer-widget')?.classList.toggle('running', running);
}

async function toggleSubtask(checkbox) {
    const task = State.getTask(checkbox.dataset.taskId);
    if (!task) return;
    const subtasks = task.subtasks.map(s => s.id === checkbox.dataset.subtaskId ? { ...s, completed: checkbox.checked } : s);
    await State.updateTask(task.id, { subtasks });

    // Actualización en sitio (sin re-render, conserva el scroll y la animación)
    checkbox.closest('.card-subtask-item')?.classList.toggle('completed', checkbox.checked);
    const cardEl = checkbox.closest('.task-card');
    const { percent } = checklistProgress({ subtasks });
    cardEl.querySelector('.progress-fill').style.width = `${percent}%`;
    cardEl.querySelector('.progress-text-percent').textContent = `${percent}%`;
}

function bindTilt(container, signal) {
    if (prefersReducedMotion()) return;
    container.querySelectorAll('.task-card').forEach(cardEl => {
        cardEl.addEventListener('mousemove', (e) => {
            if (cardEl.classList.contains('dragging')) return;
            const rect = cardEl.getBoundingClientRect();
            const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -12;
            const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 12;
            cardEl.style.setProperty('--tilt-x', `${rx.toFixed(2)}deg`);
            cardEl.style.setProperty('--tilt-y', `${ry.toFixed(2)}deg`);
        }, { signal });
        cardEl.addEventListener('mouseleave', () => {
            cardEl.style.removeProperty('--tilt-x');
            cardEl.style.removeProperty('--tilt-y');
        }, { signal });
    });
}

function bindDragAndDrop(container, signal) {
    let dragged = null;
    const clearHighlights = () => container.querySelectorAll('.drag-over').forEach(c => c.classList.remove('drag-over'));

    container.addEventListener('dragstart', (e) => {
        const cardEl = e.target.closest('.task-card[draggable="true"]');
        if (!cardEl) return;
        dragged = cardEl;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', cardEl.dataset.id);
        requestAnimationFrame(() => cardEl.classList.add('dragging'));
    }, { signal });

    container.addEventListener('dragover', (e) => {
        const list = e.target.closest('.task-list');
        if (!list || !dragged) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';

        const columnEl = list.closest('.kanban-column');
        if (!columnEl.classList.contains('drag-over')) { clearHighlights(); columnEl.classList.add('drag-over'); }

        // Auto-scroll cerca de los bordes
        const rect = list.getBoundingClientRect();
        if (e.clientY - rect.top < 50) list.scrollTop -= 15;
        else if (rect.bottom - e.clientY < 50) list.scrollTop += 15;

        const after = getDragAfterElement(list, e.clientY);
        if (after) list.insertBefore(dragged, after); else list.append(dragged);
    }, { signal });

    container.addEventListener('drop', (e) => { e.preventDefault(); clearHighlights(); }, { signal });

    container.addEventListener('dragend', async (e) => {
        const cardEl = dragged;
        dragged = null;
        clearHighlights();
        if (!cardEl) return;
        cardEl.classList.remove('dragging');

        // Arrastre cancelado (Esc o soltar fuera): se restaura el tablero
        if (e.dataTransfer.dropEffect === 'none') { requestRender(); return; }

        const list = cardEl.closest('.task-list');
        const task = State.getTask(cardEl.dataset.id);
        if (!list || !task) return;
        const newStatus = list.dataset.status;

        if (newStatus === 'completed' && task.status !== 'completed') successBurst(cardEl.getBoundingClientRect());
        if (newStatus !== 'in-progress') timers.stop(task.id);

        const orderedIds = [...list.querySelectorAll('.task-card')].map(el => el.dataset.id);
        await State.updateTaskOrder(newStatus, orderedIds);
        requestRender();
    }, { signal });
}

export function render(container, { signal }) {
    const tasks = State.getFilteredTasks().sort((a, b) => (a.order || 0) - (b.order || 0));
    const byStatus = { 'pending': [], 'in-progress': [], 'completed': [] };
    tasks.forEach(t => (byStatus[t.status] || byStatus.pending).push(t));

    setHTML(container, html`<div class="kanban-board">${COLUMNS.map(col => column(col, byStatus[col.status]))}</div>`);

    container.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const id = btn.dataset.id;
        switch (btn.dataset.action) {
            case 'myday': await State.toggleTaskToday(id); requestRender(); break;
            case 'focus': openDeepWork(id); break;
            case 'timer': updateTimerButton(btn, timers.toggle(id)); break;
            case 'edit': openTaskEditor(id); break;
        }
    }, { signal });

    container.addEventListener('change', (e) => {
        if (e.target.matches('.chk-subtask')) toggleSubtask(e.target);
    }, { signal });

    bindDragAndDrop(container, signal);
    bindTilt(container, signal);
}
