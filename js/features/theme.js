// js/features/theme.js
// Motor de temas Eye-Care. El tema inicial se aplica en un script inline del
// <head> (antes de pintar) para evitar el parpadeo oscuro->claro al cargar.

import { storage, KEYS } from '../utils/storage.js';

const root = document.documentElement;

function apply(theme, button) {
    root.dataset.theme = theme;
    if (button) {
        const next = theme === 'dark' ? 'claro' : 'oscuro';
        button.textContent = theme === 'dark' ? '☀️ Cambiar Tema' : '🌙 Cambiar Tema';
        button.setAttribute('aria-label', `Cambiar a tema ${next}`);
    }
}

export function initTheme(button) {
    apply(storage.get(KEYS.theme, 'dark') === 'light' ? 'light' : 'dark', button);

    button?.addEventListener('click', () => {
        const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        apply(theme, button);
        storage.set(KEYS.theme, theme);
    });
}
