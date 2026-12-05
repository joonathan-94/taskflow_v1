// js/features/task-form.js
// Modal único para crear y editar tareas (antes había dos modales duplicados).
//
// Correcciones incluidas:
//  - Pulsar Enter en "Añadir paso" agregaba el paso Y enviaba el formulario.
//  - Editar una tarea cuya dependencia ya estaba completada borraba la
//    dependencia al guardar (la opción no existía en el <select>).
//  - Se podían crear ciclos de dependencias (A bloquea a B y B bloquea a A).
//  - Se aceptaba un vencimiento anterior al inicio.
//  - Títulos y subtareas se insertaban con innerHTML (inyección de HTML).

import { State } from '../core/state.js';
import { requestRender } from '../core/events.js';
import { byId, fillSelect } from '../utils/dom.js';
import { parseLocalDate } from '../utils/date.js';
import { shortId } from '../utils/format.js';
import { openModal, closeModal } from '../ui/modal.js';
import { notify } from '../ui/toast.js';

let n = {};
let draftSubtasks = []; // copia de trabajo del checklist mientras el modal está abierto

const MARKDOWN = {
    bold:   (s) => `**${s || 'texto negrita'}**`,
    italic: (s) => `*${s || 'texto cursiva'}*`,
    ul:     (s) => `\n- ${s || 'elemento de lista'}`,
    ol:     (s) => `\n1. ${s || 'elemento numerado'}`,
    code:   (s) => `\`${s || 'código inline'}\``,
    sql:    (s) => `\n\`\`\`sql\n${s || 'SELECT * FROM tabla;'}\n\`\`\`\n`,
    js:     (s) => `\n\`\`\`javascript\n${s || 'console.log("Hola");'}\n\`\`\`\n`,
    html:   (s) => `\n\`\`\`html\n${s || '<div></div>'}\n\`\`\`\n`,
    css:    (s) => `\n\`\`\`css\n${s || 'body { color: red; }'}\n\`\`\`\n`
};

function insertMarkdown(textarea, type) {
    const format = MARKDOWN[type];
    if (!format) return;
    const { selectionStart: start, selectionEnd: end, value } = textarea;
    const replacement = format(value.substring(start, end));
    // setRangeText conserva el historial de deshacer mejor que reasignar value
    textarea.setRangeText(replacement, start, end, 'end');
    textarea.focus();
}

// ---------- Checklist ----------
function renderSubtasks() {
    n.subtaskList.replaceChildren(...draftSubtasks.map((sub, index) => {
        const li = document.createElement('li');
        li.className = 'subtask-modal-item';

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'editable-subtask';
        input.value = sub.title;
        input.dataset.index = index;
        input.setAttribute('aria-label', `Paso ${index + 1}`);

        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'btn-remove-subtask';
        remove.dataset.index = index;
        remove.title = 'Eliminar paso';
        remove.setAttribute('aria-label', `Eliminar paso ${index + 1}`);
        remove.textContent = '✖';

        li.append(input, remove);
        return li;
    }));
}

function addSubtask() {
    const title = n.subtaskInput.value.trim();
    if (!title) return;
    draftSubtasks.push({ id: State.newId('sub'), title, completed: false });
    n.subtaskInput.value = '';
    renderSubtasks();
    n.subtaskInput.focus();
}

// ---------- Selects ----------
function fillProjectSelect(selected) {
    fillSelect(n.project,
        State.projects.map(p => ({ value: p.id, label: p.name })),
        { placeholder: 'Ninguno (Tarea individual)', selected: selected || '' });
}

function fillDependencySelect(taskId, selected) {
    const options = State.liveTasks()
        .filter(t => t.id !== taskId)
        // Las completadas no bloquean, pero se conserva la dependencia actual aunque esté completada
        .filter(t => t.status !== 'completed' || t.id === selected)
        // Excluye las que crearían un ciclo
        .filter(t => !taskId || !State.wouldCreateCycle(taskId, t.id))
        .map(t => ({ value: t.id, label: `${shortId(t.id)} · ${t.title}` }));
    fillSelect(n.dependency, options, { placeholder: 'Sin bloqueos', selected: selected || '' });
}

// ---------- Apertura ----------
function open(mode, task = {}) {
    n.form.reset();
    n.form.dataset.mode = mode;
    n.id.value = task.id || '';
    n.heading.textContent = mode === 'edit' ? '✏️ Editar Tarea' : '✨ Nueva Tarea';
    n.submit.textContent = mode === 'edit' ? '💾 Guardar Cambios' : '💾 Guardar Tarea';

    n.title.value = task.title || '';
    n.priority.value = task.priority || 'medium';
    n.start.value = task.startDate || '';
    n.startTime.value = task.startTime || '';
    n.due.value = task.dueDate || '';
    n.dueTime.value = task.dueTime || '';
    n.desc.value = task.description || '';
    n.due.setCustomValidity('');

    // Al crear se propone el proyecto activo; al editar se respeta el de la tarea (aunque sea ninguno)
    fillProjectSelect(mode === 'edit' ? task.projectId : State.activeProjectId);
    fillDependencySelect(task.id, task.dependencyId);

    draftSubtasks = structuredClone(task.subtasks || []);
    renderSubtasks();
    openModal(n.modal, { focus: n.title });
}

export const openTaskCreator = () => open('create');

export function openTaskEditor(taskId) {
    const task = State.getTask(taskId);
    if (task) open('edit', task);
}

// ---------- Guardado ----------
function validateDates() {
    const start = parseLocalDate(n.start.value);
    const due = parseLocalDate(n.due.value);
    n.due.setCustomValidity(start && due && due < start ? 'El vencimiento no puede ser anterior al inicio.' : '');
    return n.form.reportValidity();
}

async function handleSubmit(e) {
    e.preventDefault();
    n.title.value = n.title.value.trim();
    if (!validateDates()) return;

    const startDate = n.start.value;
    const dueDate = n.due.value;
    const fields = {
        title: n.title.value,
        projectId: n.project.value || null,
        priority: n.priority.value,
        startDate,
        startTime: startDate ? n.startTime.value : '',
        dueDate,
        dueTime: dueDate ? n.dueTime.value : '',
        dependencyId: n.dependency.value || null,
        description: n.desc.value,
        subtasks: draftSubtasks.filter(s => s.title.trim() !== '')
    };

    if (n.form.dataset.mode === 'edit') {
        const current = State.getTask(n.id.value);
        if (!current) return;
        // Si la tarea no tenía línea base y ahora tiene fechas, se fija como plan original
        if (!current.baselineStartDate && startDate && dueDate) {
            fields.baselineStartDate = startDate;
            fields.baselineDueDate = dueDate;
        }
        await State.updateTask(current.id, fields);
    } else {
        await State.addTask({
            id: State.newId('task'),
            ...fields,
            status: 'pending',
            baselineStartDate: startDate,
            baselineDueDate: dueDate,
            createdAt: new Date().toISOString(),
            timeSpent: 0
        });
        notify('Tarea creada.', { type: 'success', timeout: 2500 });
    }

    closeModal(n.modal);
    requestRender();
}

export function initTaskForm() {
    n = {
        modal: byId('modal-task'),
        form: byId('form-task'),
        heading: byId('task-modal-title'),
        submit: byId('btn-submit-task'),
        id: byId('task-id'),
        title: byId('task-title'),
        project: byId('task-project'),
        priority: byId('task-priority'),
        start: byId('task-start'),
        startTime: byId('task-start-time'),
        due: byId('task-due'),
        dueTime: byId('task-due-time'),
        dependency: byId('task-dependency'),
        desc: byId('task-desc'),
        subtaskInput: byId('task-subtask-input'),
        subtaskList: byId('task-subtasks-list')
    };

    byId('btn-new-task').addEventListener('click', openTaskCreator);
    byId('btn-cancel-task').addEventListener('click', () => closeModal(n.modal));
    byId('btn-add-subtask').addEventListener('click', addSubtask);
    n.form.addEventListener('submit', handleSubmit);
    n.start.addEventListener('change', () => n.due.setCustomValidity(''));
    n.due.addEventListener('change', () => n.due.setCustomValidity(''));

    // Enter en "Añadir paso" agrega el paso en vez de enviar el formulario
    n.subtaskInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); addSubtask(); }
    });

    // Edición en vivo y borrado de pasos (delegación)
    n.subtaskList.addEventListener('input', (e) => {
        const input = e.target.closest('.editable-subtask');
        if (input) draftSubtasks[Number(input.dataset.index)].title = input.value;
    });
    n.subtaskList.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.matches('.editable-subtask')) e.preventDefault();
    });
    n.subtaskList.addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-remove-subtask');
        if (!btn) return;
        draftSubtasks.splice(Number(btn.dataset.index), 1);
        renderSubtasks();
    });

    // Barra de Markdown
    n.form.addEventListener('click', (e) => {
        const btn = e.target.closest('.markdown-toolbar button[data-md]');
        if (btn) insertMarkdown(n.desc, btn.dataset.md);
    });
}
