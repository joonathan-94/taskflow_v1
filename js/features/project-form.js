// js/features/project-form.js

import { State } from '../core/state.js';
import { bus } from '../core/events.js';
import { byId } from '../utils/dom.js';
import { openModal, closeModal } from '../ui/modal.js';
import { notify } from '../ui/toast.js';

export function initProjectForm() {
    const modal = byId('modal-new-project');
    const form = byId('form-new-project');
    const name = byId('project-name');
    const color = byId('project-color');

    byId('btn-new-project').addEventListener('click', () => openModal(modal, { focus: name }));
    byId('btn-cancel-project').addEventListener('click', () => closeModal(modal));
    modal.addEventListener('modal:close', () => form.reset());

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const projectName = name.value.trim();
        if (!projectName) { name.focus(); return; }

        await State.addProject({
            id: State.newId('proj'),
            name: projectName,
            color: color.value,
            createdAt: new Date().toISOString()
        });
        closeModal(modal);
        bus.emit('projects:changed');
        notify(`Proyecto "${projectName}" creado.`, { type: 'success' });
    });
}
