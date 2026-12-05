// js/ui/modal.js
// Gestor único de modales: Esc cierra el modal superior, clic en el fondo
// cierra (salvo data-backdrop-close="false"), el foco entra al abrir, queda
// atrapado dentro con Tab y vuelve al elemento que lo abrió al cerrar.
//
// Al cerrar se emite el evento DOM 'modal:close' sobre el overlay, para que
// cada funcionalidad haga su limpieza (p. ej. Deep Work guarda el tiempo).

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const stack = []; // [{ el, returnFocus }]

const isVisible = (el) => el.offsetParent !== null || el.getClientRects().length > 0;

export const isOpen = (el) => stack.some(entry => entry.el === el);

export function openModal(el, { focus } = {}) {
    if (!el || isOpen(el)) return;
    stack.push({ el, returnFocus: document.activeElement });
    el.classList.remove('u-hidden');
    el.removeAttribute('aria-hidden');
    requestAnimationFrame(() => {
        const target = focus || el.querySelector('[autofocus]') || el.querySelector(FOCUSABLE);
        target?.focus();
    });
}

export function closeModal(el) {
    const index = stack.findIndex(entry => entry.el === el);
    if (index === -1) return;
    const [{ returnFocus }] = stack.splice(index, 1);
    el.classList.add('u-hidden');
    el.setAttribute('aria-hidden', 'true');
    el.dispatchEvent(new CustomEvent('modal:close'));
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
}

export function initModals() {
    document.addEventListener('keydown', (e) => {
        const top = stack[stack.length - 1];
        if (!top) return;

        if (e.key === 'Escape') {
            e.preventDefault();
            closeModal(top.el);
            return;
        }

        // Trampa de foco: Tab no sale del modal superior
        if (e.key === 'Tab') {
            const items = [...top.el.querySelectorAll(FOCUSABLE)].filter(isVisible);
            if (items.length === 0) return;
            const first = items[0];
            const last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    });

    // Cerrar al hacer clic en el fondo. Exigimos que pulsar y soltar ocurran
    // sobre el fondo, para no cerrar al seleccionar texto y soltar fuera.
    let downOnBackdrop = null;
    document.addEventListener('mousedown', (e) => { downOnBackdrop = e.target; });
    document.addEventListener('click', (e) => {
        const top = stack[stack.length - 1];
        if (!top || e.target !== top.el || downOnBackdrop !== top.el) return;
        if (top.el.dataset.backdropClose === 'false') return;
        closeModal(top.el);
    });
}
