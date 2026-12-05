// js/main.js — Punto de entrada (ES Module).
// Requiere servir la carpeta con un servidor local (Live Server o
// `python -m http.server`): los módulos ES no cargan desde file://.

import { DB } from './core/db.js';
import { State } from './core/state.js';
import { byId, html, setHTML } from './utils/dom.js';
import { storage, KEYS } from './utils/storage.js';
import { initModals } from './ui/modal.js';
import { notify } from './ui/toast.js';
import { initTheme } from './features/theme.js';
import { initScratchpad, flushScratchpad } from './features/scratchpad.js';
import { initProjectForm } from './features/project-form.js';
import { initTaskForm } from './features/task-form.js';
import { initDeepWork, flushDeepWork } from './features/deep-work.js';
import { initCommandPalette } from './features/command-palette.js';
import { initDataCenter } from './features/data-center.js';
import { flushTimers } from './features/timers.js';
import { initRouter, renderProjects, refresh } from './views/router.js';

// Red de seguridad: un error de IndexedDB en cualquier acción async no pasa inadvertido
window.addEventListener('unhandledrejection', (event) => {
    console.error('Error no controlado:', event.reason);
    notify('No se pudo completar la operación (error al guardar o leer datos). Revisa la consola.', { type: 'error', timeout: 7000 });
});

/** Guarda lo pendiente cuando la pestaña se oculta o se cierra */
function flushAll() {
    flushTimers();
    flushDeepWork();
    flushScratchpad();
}

function showFlashMessage() {
    const message = storage.get(KEYS.flash);
    if (!message) return;
    try { localStorage.removeItem(KEYS.flash); } catch { /* sin almacenamiento */ }
    notify(message, { type: 'success', timeout: 6000 });
}

async function boot() {
    initTheme(byId('btn-theme-toggle'));
    initModals();
    initScratchpad();

    try {
        await DB.init();
        await State.loadInitialData();
    } catch (error) {
        console.error('❌ Error crítico al iniciar la aplicación:', error);
        setHTML(byId('view-container'), html`
            <div class="empty-state-view" role="alert">
                <p>No se pudo abrir la base de datos local (IndexedDB).<br>
                Revisa que el navegador permita el almacenamiento para este sitio y recarga la página.</p>
            </div>`);
        return;
    }

    initProjectForm();
    initTaskForm();
    initDeepWork();
    initCommandPalette();
    initDataCenter();
    initRouter();
    renderProjects();
    refresh();

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushAll();
    });
    window.addEventListener('pagehide', flushAll);

    showFlashMessage();
}

boot();
