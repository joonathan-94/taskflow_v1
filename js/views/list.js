// js/views/list.js — Lista Densa (Data Grid)

import { State } from '../core/state.js';
import { html, setHTML, safeColor } from '../utils/dom.js';
import { parseLocalDate, startOfToday, formatDate } from '../utils/date.js';
import { shortId, PRIORITIES, STATUSES, byPriorityThenDue, checklistProgress } from '../utils/format.js';
import { openTaskEditor } from '../features/task-form.js';

function row(task, today) {
    const project = State.getProject(task.projectId);
    const status = STATUSES[task.status] || STATUSES.pending;
    const priority = PRIORITIES[task.priority] || PRIORITIES.medium;
    const progress = checklistProgress(task);
    const due = parseLocalDate(task.dueDate);
    const overdue = due && due < today && task.status !== 'completed';

    return html`
        <div class="dense-row" role="row" data-id="${task.id}" title="Doble clic para editar">
            <div class="dense-cell dense-id" role="cell">${shortId(task.id)}</div>
            <div class="dense-cell dense-title-cell" role="cell">
                <span class="dense-title-text">${task.title}</span>
                ${progress ? html`<span class="dense-progress ${progress.done === progress.total ? 'is-done' : ''}">${progress.done}/${progress.total}</span>` : ''}
            </div>
            <div class="dense-cell" role="cell">
                ${project
                    ? html`<span class="dense-project" style="--project-color: ${safeColor(project.color)}"><span class="dense-project__dot" aria-hidden="true"></span>${project.name}</span>`
                    : html`<span class="text-muted">—</span>`}
            </div>
            <div class="dense-cell" role="cell"><span class="badge-state ${status.css}">${status.label}</span></div>
            <div class="dense-cell" role="cell">${priority.icon} ${priority.label}</div>
            <div class="dense-cell" role="cell">
                ${!due ? html`<span class="text-muted">—</span>`
                    : overdue ? html`<span class="dense-overdue" title="¡Tarea Atrasada!">⚠️ ${formatDate(task.dueDate)}</span>`
                    : formatDate(task.dueDate)}
            </div>
            <div class="dense-cell dense-actions" role="cell">
                <button type="button" class="btn-action btn-edit-task btn-edit-task--solid" data-action="edit" data-id="${task.id}">Editar</button>
            </div>
        </div>`;
}

export function render(container, { signal }) {
    const tasks = State.getFilteredTasks().sort(byPriorityThenDue);
    if (tasks.length === 0) {
        setHTML(container, html`<div class="empty-state-view"><p>No hay tareas que mostrar en esta vista.</p></div>`);
        return;
    }

    const today = startOfToday();
    setHTML(container, html`
        <div class="dense-table-wrapper">
            <div class="dense-table-scroll custom-scroll" role="table" aria-label="Lista de tareas">
                <div class="dense-header" role="row">
                    <div role="columnheader">ID Tarea</div>
                    <div role="columnheader">Título</div>
                    <div role="columnheader">Proyecto</div>
                    <div role="columnheader">Estado</div>
                    <div role="columnheader">Prioridad</div>
                    <div role="columnheader">Vencimiento</div>
                    <div role="columnheader">Acción</div>
                </div>
                <div class="dense-body custom-scroll" role="rowgroup">
                    ${tasks.map(t => row(t, today))}
                </div>
            </div>
        </div>`);

    // Antes: ondblclick inline con el id interpolado en JS. Ahora: delegación.
    container.addEventListener('dblclick', (e) => {
        const rowEl = e.target.closest('.dense-row');
        if (rowEl) openTaskEditor(rowEl.dataset.id);
    }, { signal });
    container.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action="edit"]');
        if (btn) openTaskEditor(btn.dataset.id);
    }, { signal });
}
