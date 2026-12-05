// js/ui/toast.js
// Avisos no bloqueantes. Reemplazan a alert(), que congelaba la app
// (incluidos los temporizadores) hasta que el usuario pulsaba "Aceptar".

const ICONS = { info: 'ℹ️', success: '✅', warning: '⚠️', error: '❌' };

function region() {
    let el = document.getElementById('toast-region');
    if (!el) {
        el = document.createElement('div');
        el.id = 'toast-region';
        el.className = 'toast-region';
        el.setAttribute('aria-live', 'polite');
        document.body.append(el);
    }
    return el;
}

export function notify(message, { type = 'info', timeout = 4000 } = {}) {
    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

    const icon = document.createElement('span');
    icon.className = 'toast__icon';
    icon.textContent = ICONS[type] || ICONS.info;

    const text = document.createElement('span');
    text.className = 'toast__text';
    text.textContent = message; // textContent: nunca se interpreta como HTML

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'toast__close';
    close.setAttribute('aria-label', 'Cerrar aviso');
    close.textContent = '✖';

    toast.append(icon, text, close);
    region().append(toast);

    const dismiss = () => {
        toast.classList.add('is-leaving');
        setTimeout(() => toast.remove(), 250);
    };
    close.addEventListener('click', dismiss);
    if (timeout > 0) setTimeout(dismiss, timeout);
    return dismiss;
}
