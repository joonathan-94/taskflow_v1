// js/features/command-palette.js
// Paleta de comandos (Ctrl/Cmd + K, o "/" fuera de un campo de texto).
//  - Texto libre: busca tareas por título o código (TSK-XXXX).
//  - Prefijo ">": navega entre vistas.
// Ahora cumple lo que anunciaba su pie: ↑ ↓ para navegar, Enter para abrir.
// La caja "Buscar comando o tarea (/)" de la barra superior abre esta paleta.

import { State } from '../core/state.js';
import { byId, isTypingTarget } from '../utils/dom.js';
import { shortId } from '../utils/format.js';
import { openModal, closeModal, isOpen } from '../ui/modal.js';
import { VIEWS, navigate } from '../views/router.js';
import { openTaskEditor } from './task-form.js';

const MAX_RESULTS = 8;
let n = {};
let results = [];   // [{ type, id, label, ... }]
let selected = 0;

function search(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    if (q.startsWith('>')) {
        const term = q.slice(1).trim();
        return Object.entries(VIEWS)
            .filter(([, v]) => v.title.toLowerCase().includes(term))
            .map(([id, v]) => ({ type: 'view', id, icon: v.icon, label: v.title }));
    }

    return State.liveTasks()
        .filter(t => t.title.toLowerCase().includes(q) || shortId(t.id).toLowerCase().includes(q))
        .slice(0, MAX_RESULTS)
        .map(t => ({ type: 'task', id: t.id, icon: t.status === 'completed' ? '✅' : '🎯', label: t.title, code: shortId(t.id) }));
}

function renderResults(query) {
    results = search(query);
    selected = 0;

    if (results.length === 0) {
        const li = document.createElement('li');
        li.className = 'cmd-item cmd-item--empty';
        li.textContent = !query.trim() ? 'Escribe algo para buscar… (usa ">" para ir a una vista)'
            : query.trim().startsWith('>') ? 'Vista no encontrada…' : 'No se encontraron tareas…';
        n.results.replaceChildren(li);
        n.input.removeAttribute('aria-activedescendant');
        return;
    }

    n.results.replaceChildren(...results.map((r, i) => {
        const li = document.createElement('li');
        li.className = 'cmd-item';
        li.id = `cmd-option-${i}`;
        li.dataset.index = i;
        li.setAttribute('role', 'option');
        li.append(document.createTextNode(`${r.icon} `));

        if (r.type === 'view') {
            const strong = document.createElement('strong');
            strong.className = 'cmd-item__view';
            strong.textContent = r.label;
            li.append('Ir a vista: ', strong);
        } else {
            const badge = document.createElement('span');
            badge.className = 'task-id-badge';
            badge.textContent = r.code;
            li.append(badge, r.label);
        }
        return li;
    }));
    highlight(0);
}

function highlight(index) {
    if (results.length === 0) return;
    selected = (index + results.length) % results.length;
    n.results.querySelectorAll('.cmd-item').forEach((el, i) => {
        const active = i === selected;
        el.classList.toggle('selected', active);
        el.setAttribute('aria-selected', String(active));
        if (active) el.scrollIntoView({ block: 'nearest' });
    });
    n.input.setAttribute('aria-activedescendant', `cmd-option-${selected}`);
}

function activate(index) {
    const result = results[index];
    if (!result) return;
    closeModal(n.overlay);
    if (result.type === 'view') navigate(result.id);
    else openTaskEditor(result.id);
}

export function openPalette(initialQuery = '') {
    n.input.value = initialQuery;
    renderResults(initialQuery);
    openModal(n.overlay, { focus: n.input });
}

export function initCommandPalette() {
    n = {
        overlay: byId('command-palette-overlay'),
        input: byId('cmd-input'),
        results: byId('cmd-results'),
        globalSearch: byId('global-search')
    };
    if (!n.overlay) return;

    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            if (isOpen(n.overlay)) closeModal(n.overlay); else openPalette();
        } else if (e.key === '/' && !isTypingTarget(document.activeElement) && !isOpen(n.overlay)) {
            e.preventDefault();
            openPalette();
        }
    });

    n.input.addEventListener('input', () => renderResults(n.input.value));
    n.input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); highlight(selected + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(selected - 1); }
        else if (e.key === 'Enter') { e.preventDefault(); activate(selected); }
    });

    n.results.addEventListener('click', (e) => {
        const item = e.target.closest('.cmd-item[data-index]');
        if (item) activate(Number(item.dataset.index));
    });
    n.results.addEventListener('mousemove', (e) => {
        const item = e.target.closest('.cmd-item[data-index]');
        if (item && Number(item.dataset.index) !== selected) highlight(Number(item.dataset.index));
    });

    // La caja de búsqueda superior delega en la paleta
    n.globalSearch?.addEventListener('focus', () => {
        const query = n.globalSearch.value;
        n.globalSearch.value = '';
        n.globalSearch.blur();
        openPalette(query);
    });
}
