// js/views/gantt/index.js — Gantt Global
//
//   model.js        tareas -> rango, grupos, filas, línea base
//   schedule.js     ruta crítica (holgura CPM) y conflictos
//   template.js     marcado (cabecera, etiquetas, rejilla, barras, toolbar)
//   links.js        dependencias como rutas ortogonales redondeadas
//   interactions.js arrastre, enlaces, teclado, zoom, tooltips
//   scale.js        geometría compartida

import { State } from '../../core/state.js';
import { html, setHTML } from '../../utils/dom.js';
import { startOfToday, diffDays } from '../../utils/date.js';
import { storage, KEYS } from '../../utils/storage.js';
import { ZOOMS } from './scale.js';
import { buildModel } from './model.js';
import { computeSchedule } from './schedule.js';
import { ganttTemplate } from './template.js';
import { renderLinks } from './links.js';
import { bindGantt, flash } from './interactions.js';

// Estado de la vista que sobrevive a los re-render (zoom, posición, modo crítico)
const savedZoom = storage.get(KEYS.ganttZoom);
const view = {
    zoom: ZOOMS[savedZoom] ? savedZoom : 'dia',
    critical: false,
    position: null,     // { date, frac, top } borde izquierdo visible
    anchor: null,       // { date, frac, offsetPx } punto fijo al cambiar el zoom
    focusId: null,      // barra que recupera el foco tras moverla con el teclado
    flashId: null,      // barra que destella tras un cambio
    conflictIndex: -1,
    lastZoomAt: 0
};

const collapsed = {
    load() {
        try { return new Set(JSON.parse(storage.get(KEYS.ganttCollapsed, '[]'))); }
        catch { return new Set(); }
    },
    save(set) { storage.set(KEYS.ganttCollapsed, JSON.stringify([...set])); }
};

function restorePosition(root, model, colWidth) {
    const scroll = root.querySelector('.gantt-scroll');
    const viewport = scroll.clientWidth - root.querySelector('.gantt-labels').offsetWidth;
    let left;
    if (view.anchor) {
        left = (diffDays(model.rangeStart, view.anchor.date) + view.anchor.frac) * colWidth - view.anchor.offsetPx;
        view.anchor = null;
    } else if (view.position?.date) {
        left = (diffDays(model.rangeStart, view.position.date) + view.position.frac) * colWidth;
    } else {
        left = model.todayIdx * colWidth - viewport * 0.3; // primera visita: hoy cerca del margen izquierdo
    }
    scroll.scrollLeft = Math.max(0, left);
    if (view.position?.top) scroll.scrollTop = view.position.top;
    root.classList.toggle('is-scrolled-x', scroll.scrollLeft > 0);
}

export function render(container, { signal }) {
    const model = buildModel({
        tasks: State.getFilteredTasks(),
        projects: State.projects,
        collapsed: collapsed.load(),
        today: startOfToday(),
        minDays: Math.ceil(container.clientWidth / ZOOMS[view.zoom].colWidth)
    });

    if (model.empty) {
        setHTML(container, html`
            <div class="empty-state-view">
                <p>🗓️ No hay tareas con fecha de vencimiento.<br>
                ${model.undated ? html`Tienes ${model.undated} ${model.undated === 1 ? 'tarea' : 'tareas'} sin fechas: ` : ''}
                asígnales inicio y vencimiento para verlas en la línea de tiempo.</p>
            </div>`);
        return;
    }

    const schedule = computeSchedule(model);
    setHTML(container, ganttTemplate(model, schedule, view));

    const root = container.querySelector('.gantt');
    const colWidth = ZOOMS[view.zoom].colWidth;
    renderLinks(root.querySelector('.gantt-links'), schedule.links, colWidth);
    restorePosition(root, model, colWidth);
    bindGantt({ root, model, schedule, view, signal, colWidth, collapsed });

    const byId = (id) => root.querySelector(`.gantt-bar[data-id="${CSS.escape(id)}"]`);
    if (view.flashId) { flash(byId(view.flashId)); view.flashId = null; }
    if (view.focusId) { byId(view.focusId)?.focus({ preventScroll: true }); view.focusId = null; }
}
