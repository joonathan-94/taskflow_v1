// js/utils/dom.js
// Helpers de DOM y plantillas HTML seguras.
//
// Regla del proyecto: TODO texto que venga del usuario (títulos, nombres de
// proyecto, subtareas, archivos importados) se interpola con la plantilla
// etiquetada `html`, que lo escapa automáticamente. Solo `raw()` marca un
// fragmento como HTML de confianza (generado por nuestro propio código).

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

class SafeHtml {
    constructor(value) { this.value = value; }
    toString() { return this.value; }
}

/** Marca un string como HTML de confianza (no se escapará). */
export const raw = (value) => new SafeHtml(String(value ?? ''));

function stringify(value) {
    if (value === null || value === undefined || value === false) return '';
    if (value instanceof SafeHtml) return value.value;
    if (Array.isArray(value)) return value.map(stringify).join('');
    return escapeHtml(value);
}

/** Plantilla etiquetada: html`<p>${texto}</p>` escapa cada interpolación. */
export function html(strings, ...values) {
    let out = strings[0];
    values.forEach((value, i) => { out += stringify(value) + strings[i + 1]; });
    return new SafeHtml(out);
}

/** Reemplaza el contenido de `el` con un fragmento SafeHtml (o texto plano escapado). */
export function setHTML(el, content) {
    el.innerHTML = stringify(content);
}

export const byId = (id) => document.getElementById(id);

/** Acepta solo colores hexadecimales (#rgb, #rrggbb, #rrggbbaa); evita inyección CSS desde datos importados. */
export function safeColor(color, fallback = '#64748b') {
    return /^#[0-9a-f]{3}([0-9a-f]{3})?([0-9a-f]{2})?$/i.test(color || '') ? color : fallback;
}

/** Rellena un <select> con <option> creados por DOM (sin innerHTML). */
export function fillSelect(select, items, { placeholder, selected = '' } = {}) {
    select.replaceChildren();
    if (placeholder !== undefined) select.append(new Option(placeholder, ''));
    items.forEach(({ value, label }) => select.append(new Option(label, value, false, value === selected)));
    select.value = selected || '';
}

export const prefersReducedMotion = () =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** ¿El foco está en un campo de texto? (para no secuestrar atajos de teclado mientras se escribe) */
export function isTypingTarget(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}
