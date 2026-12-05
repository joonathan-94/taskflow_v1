// js/views/gantt/links.js
// Dibujo de dependencias (fin -> inicio) como rutas ortogonales con esquinas
// redondeadas, calculadas desde el modelo (sin medir el DOM).

import { html, setHTML } from '../../utils/dom.js';
import { barBox, rowTop, ROW_HEIGHT } from './scale.js';

const ELBOW = 12;   // separación horizontal al salir/entrar de una barra
const RADIUS = 6;   // radio de las esquinas
const ARROW = 7;    // largo de la punta de flecha

const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const towards = (from, to, d) => {
    const len = dist(from, to) || 1;
    return [from[0] + ((to[0] - from[0]) / len) * d, from[1] + ((to[1] - from[1]) / len) * d];
};
const fmt = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;

/** Polilínea con esquinas redondeadas (curva cuadrática en cada vértice) */
export function roundedPath(points, radius = RADIUS) {
    let d = `M ${fmt(points[0])}`;
    for (let i = 1; i < points.length - 1; i++) {
        const [prev, corner, next] = [points[i - 1], points[i], points[i + 1]];
        const r = Math.min(radius, dist(prev, corner) / 2, dist(corner, next) / 2);
        d += ` L ${fmt(towards(corner, prev, r))} Q ${fmt(corner)} ${fmt(towards(corner, next, r))}`;
    }
    return `${d} L ${fmt(points[points.length - 1])}`;
}

/**
 * Ruta de una dependencia.
 *  - Hay espacio entre ambas barras: sale a la derecha, baja/sube y entra.
 *  - No hay espacio (o se solapan): rodea por el pasillo entre filas para
 *    no cruzar por encima de las barras.
 */
export function linkGeometry(link, colWidth, ranges) {
    const a = barBox(link.from, colWidth, ranges?.get(link.from.task.id));
    const b = barBox(link.to, colWidth, ranges?.get(link.to.task.id));
    const start = [a.right, a.cy];
    const tip = [b.left, b.cy];
    const end = [b.left - ARROW, b.cy];

    let points;
    if (end[0] - start[0] >= ELBOW * 2) {
        const x = start[0] + ELBOW;
        points = start[1] === end[1] ? [start, end] : [start, [x, start[1]], [x, end[1]], end];
    } else {
        const corridor = end[1] > start[1] ? rowTop(link.from.row) + ROW_HEIGHT : rowTop(link.from.row);
        const outX = start[0] + ELBOW;
        const inX = end[0] - ELBOW;
        points = [start, [outX, start[1]], [outX, corridor], [inX, corridor], [inX, end[1]], end];
    }
    return { d: roundedPath(points), tip };
}

const arrowPath = ([x, y]) => `M ${x.toFixed(1)} ${y.toFixed(1)} l -${ARROW} -${ARROW * 0.65} v ${ARROW * 1.3} z`;

function linkMarkup(link, colWidth, ranges) {
    const { d, tip } = linkGeometry(link, colWidth, ranges);
    const classes = ['gantt-link', link.conflict && 'is-conflict', link.critical && 'is-critical'].filter(Boolean).join(' ');
    return html`
        <g class="${classes}" data-link="${link.id}" data-from="${link.from.task.id}" data-to="${link.to.task.id}" style="--link-color: ${link.to.color}">
            <path class="gantt-link__hit" d="${d}"><title>${link.from.task.title} → ${link.to.task.title}${link.conflict ? ' (conflicto de fechas)' : ''} · clic para eliminar</title></path>
            <path class="gantt-link__line" d="${d}"></path>
            <path class="gantt-link__arrow" d="${arrowPath(tip)}"></path>
        </g>`;
}

const isVisible = (link) => link.from.row !== null && link.to.row !== null;

/** Dibuja todas las dependencias visibles + la línea "borrador" para enlazar */
export function renderLinks(svg, links, colWidth) {
    setHTML(svg, html`${links.filter(isVisible).map(l => linkMarkup(l, colWidth))}<path class="gantt-link-draft" d=""></path>`);
}

/** Actualiza solo las dependencias de una tarea (durante un arrastre en vivo) */
export function updateLinksFor(svg, links, taskId, colWidth, ranges) {
    for (const link of links) {
        if (!isVisible(link) || (link.from.task.id !== taskId && link.to.task.id !== taskId)) continue;
        const g = svg.querySelector(`[data-link="${CSS.escape(link.id)}"]`);
        if (!g) continue;
        const { d, tip } = linkGeometry(link, colWidth, ranges);
        g.querySelector('.gantt-link__hit').setAttribute('d', d);
        g.querySelector('.gantt-link__line').setAttribute('d', d);
        g.querySelector('.gantt-link__arrow').setAttribute('d', arrowPath(tip));
    }
}
