// js/views/graph.js — Grafo de Conocimiento 2D
// Antes añadía mousemove/mouseup a window en CADA render (fuga de listeners).
// Ahora usa Pointer Events con captura del puntero: sin listeners globales,
// y funciona también con pantallas táctiles.

import { State } from '../core/state.js';
import { html, setHTML, safeColor, prefersReducedMotion } from '../utils/dom.js';
import { openTaskEditor } from '../features/task-form.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const LAYER_GAP = 150;
const NODE_GAP = 240;

/**
 * Layout por capas: cada tarea queda una capa por debajo de la que la bloquea.
 * (Antes, si un hijo se procesaba antes que su padre, aparecía por encima y la
 * línea de dependencia "subía".) Dentro de cada capa los nodos se ordenan según
 * la posición de su padre para minimizar cruces.
 */
function layout(tasks, centerX, centerY) {
    const byId = new Map(tasks.map(t => [t.id, t]));
    const depthCache = new Map();
    const depthOf = (task, guard = new Set()) => {
        if (depthCache.has(task.id)) return depthCache.get(task.id);
        const parent = byId.get(task.dependencyId);
        const depth = parent && !guard.has(parent.id) ? depthOf(parent, guard.add(task.id)) + 1 : 0;
        depthCache.set(task.id, depth);
        return depth;
    };

    const layers = [];
    tasks.forEach(t => { (layers[depthOf(t)] ||= []).push(t); });

    const positions = new Map();
    const top = centerY - ((layers.length - 1) * LAYER_GAP) / 2;
    layers.forEach((layer, depth) => {
        layer.sort((a, b) => (positions.get(a.dependencyId)?.x ?? 0) - (positions.get(b.dependencyId)?.x ?? 0));
        const left = centerX - ((layer.length - 1) * NODE_GAP) / 2;
        layer.forEach((task, i) => positions.set(task.id, { x: left + i * NODE_GAP, y: top + depth * LAYER_GAP }));
    });
    return positions;
}

export function render(container, { signal }) {
    const tasks = State.getFilteredTasks().filter(t => t.status !== 'completed');
    if (tasks.length === 0) {
        setHTML(container, html`<div class="empty-state-view"><p>No hay tareas activas para mapear.</p></div>`);
        return;
    }

    setHTML(container, html`
        <div class="graph-wrapper">
            <div class="graph-canvas">
                <svg class="graph-lines" aria-hidden="true"></svg>
                <div class="graph-nodes"></div>
            </div>
            <p class="graph-hint">Arrastra el fondo para desplazarte · doble clic en un nodo para editar</p>
        </div>`);

    const wrapper = container.querySelector('.graph-wrapper');
    const canvas = container.querySelector('.graph-canvas');
    const svg = container.querySelector('.graph-lines');
    const nodes = container.querySelector('.graph-nodes');
    const rect = wrapper.getBoundingClientRect();
    const positions = layout(tasks, rect.width > 0 ? rect.width / 2 : 1000, rect.height > 0 ? rect.height / 2 : 500);
    const animate = !prefersReducedMotion();
    const colorOf = (task) => safeColor(State.getProject(task.projectId)?.color, '#00a3ff');

    const fragment = document.createDocumentFragment();
    tasks.forEach((task, index) => {
        const { x, y } = positions.get(task.id);
        const color = colorOf(task);
        const node = document.createElement('div');
        node.className = 'graph-node';
        node.dataset.id = task.id;
        node.textContent = task.title; // textContent: seguro
        node.title = task.title;
        node.style.left = `${x}px`;
        node.style.top = `${y}px`;
        node.style.setProperty('--node-color', color);
        if (animate) {
            node.animate([
                { opacity: 0, transform: 'translate(-50%, -50%) scale(0.5) translateY(20px)' },
                { opacity: 1, transform: 'translate(-50%, -50%) scale(1) translateY(0)' }
            ], { duration: 500, delay: index * 60, easing: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)', fill: 'backwards' });
        }
        fragment.append(node);
    });
    nodes.append(fragment);

    // Conexiones (curvas Bézier) con animación de "trazado láser"
    tasks.forEach(task => {
        const start = task.dependencyId && positions.get(task.dependencyId);
        const end = positions.get(task.id);
        if (!start) return;
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', `M ${start.x} ${start.y} C ${start.x} ${start.y + 70}, ${end.x} ${end.y - 70}, ${end.x} ${end.y}`);
        path.setAttribute('class', 'graph-connection');
        path.setAttribute('stroke', colorOf(task));
        svg.append(path);
        if (animate) {
            const length = path.getTotalLength();
            path.style.strokeDasharray = String(length);
            path.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { duration: 1200, easing: 'ease-in-out', fill: 'backwards', delay: 300 });
        }
    });

    // Pan con Pointer Events
    let pan = null;
    let offset = { x: 0, y: 0 };
    canvas.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || e.target.closest('.graph-node')) return;
        pan = { startX: e.clientX - offset.x, startY: e.clientY - offset.y };
        canvas.setPointerCapture(e.pointerId);
        canvas.classList.add('is-panning');
    }, { signal });
    canvas.addEventListener('pointermove', (e) => {
        if (!pan) return;
        offset = { x: e.clientX - pan.startX, y: e.clientY - pan.startY };
        canvas.style.transform = `translate(${offset.x}px, ${offset.y}px)`;
    }, { signal });
    const endPan = () => { pan = null; canvas.classList.remove('is-panning'); };
    canvas.addEventListener('pointerup', endPan, { signal });
    canvas.addEventListener('pointercancel', endPan, { signal });

    nodes.addEventListener('dblclick', (e) => {
        const node = e.target.closest('.graph-node');
        if (node) openTaskEditor(node.dataset.id);
    }, { signal });
}
