// js/views/myday.js — Mi Día (Eat the Frog & Theater Mode)

import { State } from '../core/state.js';
import { requestRender, requestNavigate } from '../core/events.js';
import { html, setHTML } from '../utils/dom.js';
import { byPriorityThenDue } from '../utils/format.js';
import { formatDate } from '../utils/date.js';
import { openDeepWork } from '../features/deep-work.js';
import { successBurst } from '../features/fx.js';
import { notify } from '../ui/toast.js';
import * as timers from '../features/timers.js';

const todayTasks = () => State.liveTasks().filter(t => t.isForToday && t.status !== 'completed');

function quickAddInput(placeholder, extraClass = '') {
    return html`<input type="text" id="quick-add-myday" class="zero-gravity-input ${extraClass}" placeholder="${placeholder}"
                       aria-label="Añadir tarea para hoy" maxlength="200" autocomplete="off">`;
}

function emptyState() {
    return html`
        <div class="myday-layout myday-layout--empty">
            <div class="myday-zen-icon" aria-hidden="true">🧘‍♂️</div>
            <h2 class="myday-zen-title">Día Despejado</h2>
            <p class="myday-zen-text">Tu mente está libre de pendientes. Respira.</p>
            ${quickAddInput('+ Escribe una nueva misión y presiona Enter...', 'zero-gravity-input--center')}
        </div>`;
}

function fullState(frog, rest) {
    const projectName = frog.projectId ? (State.getProject(frog.projectId)?.name || '') : 'Individual';
    return html`
        <div class="myday-layout custom-scroll">
            <section class="frog-card" aria-label="Misión crítica principal">
                <h2 class="frog-title">${frog.title}</h2>
                <p class="frog-meta">${projectName} • ${frog.dueDate ? formatDate(frog.dueDate, { day: 'numeric', month: 'long' }) : 'Sin fecha límite'}</p>
                <div class="frog-actions">
                    <button type="button" class="btn-primary btn-frog-focus" data-action="focus" data-id="${frog.id}">▶️ Iniciar Foco</button>
                    <button type="button" class="btn-cancel btn-complete-frog" data-action="complete" data-id="${frog.id}">✔ Destruir</button>
                </div>
            </section>

            <div class="myday-reserve">
                ${rest.length > 0 ? html`<h3 class="myday-reserve__title">En la Reserva (${rest.length})</h3>` : ''}
                ${rest.map(t => html`
                    <div class="myday-list-item" data-id="${t.id}">
                        <input type="checkbox" class="chk-subtask chk-myday" data-action="complete" data-id="${t.id}" aria-label="Completar ${t.title}">
                        <div class="myday-list-item__title">${t.title}</div>
                        <button type="button" class="btn-icon-small" data-action="focus" data-id="${t.id}" title="Deep Work" aria-label="Deep Work: ${t.title}">🎯</button>
                    </div>`)}
                <div class="myday-quick-add">${quickAddInput(' + Añadir algo rápido para hoy...')}</div>
            </div>

            <div class="myday-shutdown">
                <button type="button" id="btn-shutdown" class="btn-shutdown" data-action="shutdown">🌙 Ejecutar Ritual de Cierre</button>
            </div>
        </div>`;
}

async function complete(id, element, signal) {
    successBurst(element.getBoundingClientRect());
    timers.stop(id); // una tarea completada no sigue sumando tiempo
    await State.updateTaskStatus(id, 'completed');
    // Pequeña pausa para que se vea la animación; si ya cambiaste de vista, no se re-dibuja
    setTimeout(() => { if (!signal.aborted) requestRender(); }, 600);
}

async function shutdown() {
    const pending = todayTasks();
    await State.updateTasks(pending.map(t => ({ id: t.id, patch: { isForToday: false } })));
    notify('🌙 Ritual de Cierre ejecutado. Tus tareas pendientes volvieron al Kanban general. ¡Buen trabajo hoy!', { type: 'success', timeout: 6000 });
    requestNavigate('dashboard');
}

export function render(container, { signal }) {
    const tasks = todayTasks().sort(byPriorityThenDue); // Eat the Frog: la más crítica primero
    setHTML(container, tasks.length === 0 ? emptyState() : fullState(tasks[0], tasks.slice(1)));

    container.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        if (btn.dataset.action === 'focus') openDeepWork(btn.dataset.id);
        else if (btn.dataset.action === 'complete') complete(btn.dataset.id, btn, signal);
        else if (btn.dataset.action === 'shutdown') shutdown();
    }, { signal });

    container.addEventListener('change', (e) => {
        if (e.target.matches('.chk-myday') && e.target.checked) complete(e.target.dataset.id, e.target, signal);
    }, { signal });

    const input = container.querySelector('#quick-add-myday');
    input?.addEventListener('keydown', async (e) => {
        if (e.key !== 'Enter' || !input.value.trim()) return;
        await State.addTask({
            id: State.newId('task'),
            title: input.value.trim(),
            projectId: null,
            priority: 'medium',
            status: 'pending',
            isForToday: true,
            createdAt: new Date().toISOString(),
            timeSpent: 0,
            subtasks: []
        });
        requestRender();
        document.getElementById('quick-add-myday')?.focus();
    }, { signal });
}
