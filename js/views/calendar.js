// js/views/calendar.js — Matriz de productividad (heatmap) y radar de vencimientos

import { State } from '../core/state.js';
import { html, setHTML } from '../utils/dom.js';
import { startOfToday, addDays, toLocalISODate, isCompletedOn, formatDate } from '../utils/date.js';
import { openTaskEditor } from '../features/task-form.js';

const HEATMAP_DAYS = 90;
const AGENDA_SIZE = 15;

const levelFor = (count) => (count > 3 ? 4 : count);

function heatmap(tasks) {
    const today = startOfToday();
    const completed = tasks.filter(t => t.status === 'completed' && t.completedAt);
    // Conteo por día local en una sola pasada (antes: un filter por cada uno de los 91 días)
    const counts = new Map();
    completed.forEach(t => {
        const day = toLocalISODate(new Date(t.completedAt));
        counts.set(day, (counts.get(day) || 0) + 1);
    });

    // Estilo GitHub: columnas = semanas, filas = lunes..domingo.
    // Se rellena el inicio para que la primera columna empiece en lunes.
    const first = addDays(today, -HEATMAP_DAYS);
    const padding = (first.getDay() + 6) % 7; // lunes = 0
    const blanks = Array.from({ length: padding }, () => html`<div class="heatmap-cell heatmap-cell--blank" aria-hidden="true"></div>`);

    const cells = Array.from({ length: HEATMAP_DAYS + 1 }, (_, i) => {
        const d = addDays(first, i);
        const count = counts.get(toLocalISODate(d)) || 0;
        const label = `${d.toLocaleDateString('es-ES', { weekday: 'short', month: 'short', day: 'numeric' })}: ${count} tareas superadas`;
        return html`<div class="heatmap-cell" data-level="${levelFor(count)}" title="${label}"></div>`;
    });
    return [...blanks, ...cells];
}

export function render(container, { signal }) {
    const tasks = State.getFilteredTasks();
    const upcoming = tasks
        .filter(t => t.status !== 'completed' && t.dueDate)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || (a.dueTime || '').localeCompare(b.dueTime || ''))
        .slice(0, AGENDA_SIZE);

    setHTML(container, html`
        <div class="calendar-view-layout">
            <section class="heatmap-panel">
                <h3 class="panel-title">🔥 Matriz de Productividad</h3>
                <p class="panel-subtitle">Tus tareas completadas en los últimos 90 días. Mantén la racha encendida.</p>
                <div class="heatmap-grid" role="img" aria-label="Mapa de calor de tareas completadas">${heatmap(tasks)}</div>
                <div class="heatmap-legend" aria-hidden="true">
                    <span>Menos</span>
                    ${[0, 1, 2, 3, 4].map(l => html`<span class="heatmap-cell heatmap-cell--legend" data-level="${l}"></span>`)}
                    <span>Más</span>
                </div>
            </section>
            <section class="agenda-panel">
                <h3 class="panel-title panel-title--sm">📅 Radar de Vencimientos</h3>
                <div class="agenda-list custom-scroll">
                    ${upcoming.length === 0
                        ? html`<p class="agenda-empty">Mesa limpia. No hay tareas urgentes próximas.</p>`
                        : upcoming.map(t => html`
                            <button type="button" class="agenda-item" data-id="${t.id}">
                                <span class="agenda-date">${formatDate(t.dueDate)}</span>
                                <span class="agenda-title">${t.title}
                                    ${t.dueTime ? html`<span class="agenda-time">⏱️ ${t.dueTime}</span>` : ''}
                                </span>
                            </button>`)}
                </div>
            </section>
        </div>`);

    container.addEventListener('click', (e) => {
        const item = e.target.closest('.agenda-item');
        if (item) openTaskEditor(item.dataset.id);
    }, { signal });
}
