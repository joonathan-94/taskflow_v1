// js/features/scratchpad.js
// Panel de notas rápidas (Alt + N) con autoguardado en localStorage.
// El guardado se agrupa (debounce) en lugar de escribir en cada tecla.

import { byId } from '../utils/dom.js';
import { storage, KEYS } from '../utils/storage.js';
import { debounce } from '../utils/timing.js';

let save = null;

export function initScratchpad() {
    const panel = byId('scratchpad-panel');
    const text = byId('scratchpad-text');
    const btnClose = byId('btn-close-scratchpad');
    if (!panel || !text) return;

    text.value = storage.get(KEYS.scratchpad, '');
    save = debounce(() => storage.set(KEYS.scratchpad, text.value), 400);
    text.addEventListener('input', save);
    text.addEventListener('blur', () => save.flush());

    const setOpen = (open) => {
        panel.classList.toggle('open', open);
        panel.setAttribute('aria-hidden', String(!open));
        // Evita que el foco con Tab entre al panel mientras está fuera de pantalla
        panel.inert = !open;
        if (open) text.focus();
        else save.flush();
    };
    setOpen(false);

    btnClose?.addEventListener('click', () => setOpen(false));

    document.addEventListener('keydown', (e) => {
        if (e.altKey && e.key.toLowerCase() === 'n') {
            e.preventDefault();
            setOpen(!panel.classList.contains('open'));
        } else if (e.key === 'Escape' && panel.classList.contains('open') && panel.contains(document.activeElement)) {
            setOpen(false);
        }
    });
}

/** Fuerza el guardado pendiente (al ocultar/cerrar la pestaña). */
export function flushScratchpad() {
    save?.flush();
}
