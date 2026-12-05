// js/views/dashboard.js — Centro de Mando (Bento Box)

import { State } from '../core/state.js';
import { requestNavigate } from '../core/events.js';
import { html, setHTML, prefersReducedMotion } from '../utils/dom.js';
import { startOfToday, addDays, toLocalISODate, isCompletedOn } from '../utils/date.js';

const RING_RADIUS = 70;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** Datos de los últimos 7 días para el gráfico de velocidad */
function velocity(tasks) {
    const today = startOfToday();
    return Array.from({ length: 7 }, (_, i) => {
        const d = addDays(today, i - 6);
        const dateStr = toLocalISODate(d);
        return {
            day: d.toLocaleDateString('es-ES', { weekday: 'short' }),
            value: tasks.filter(t => isCompletedOn(t, dateStr)).length
        };
    });
}

/** Curva Bézier suave a través de los puntos */
function chartPaths(data, width, height) {
    const max = Math.max(1, ...data.map(d => d.value));
    const stepX = width / (data.length - 1);
    const point = (d, i) => ({ x: i * stepX, y: height - (d.value / max) * (height - 20) });
    const points = data.map(point);

    let line = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const cur = points[i];
        line += ` C ${prev.x + stepX / 2} ${prev.y}, ${cur.x - stepX / 2} ${cur.y}, ${cur.x} ${cur.y}`;
    }
    return { line, area: `${line} L ${width} ${height} L 0 ${height} Z`, points };
}

function animateValue(el, end, duration, signal) {
    if (!el) return;
    if (prefersReducedMotion() || end === 0) { el.textContent = String(end); return; }
    const startTime = performance.now();
    const step = (now) => {
        if (signal.aborted) return;
        const progress = Math.min((now - startTime) / duration, 1);
        el.textContent = String(Math.floor(progress * (2 - progress) * end)); // ease-out
        if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

export function render(container, { signal }) {
    const tasks = State.liveTasks();
    const total = tasks.length;
    const completed = tasks.filter(t => t.status === 'completed').length;
    const inProgress = tasks.filter(t => t.status === 'in-progress').length;
    const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
    const hours = Math.floor(tasks.reduce((acc, t) => acc + (t.timeSpent || 0), 0) / 3600);

    const W = 400, H = 100;
    const data = velocity(tasks);
    const chart = chartPaths(data, W, H);

    setHTML(container, html`
        <div class="bento-layout custom-scroll">
            <div class="bento-grid">
                <section class="bento-card bento-hero">
                    <h2 class="bento-title">Tasa de Finalización</h2>
                    <div class="bento-ring-container">
                        <svg width="160" height="160" aria-hidden="true">
                            <circle class="bento-ring-bg" cx="80" cy="80" r="${RING_RADIUS}"></circle>
                            <circle class="bento-ring-fill" data-ring cx="80" cy="80" r="${RING_RADIUS}"
                                stroke-dasharray="${RING_CIRCUMFERENCE}" stroke-dashoffset="${RING_CIRCUMFERENCE}"></circle>
                        </svg>
                        <div class="bento-ring-text"><span data-count="${pct}">0</span>%</div>
                    </div>
                    <p class="bento-desc">Basado en ${total} tareas totales</p>
                </section>

                <section class="bento-card bento-chart">
                    <h2 class="bento-title">Velocidad (Últimos 7 días)</h2>
                    <div class="bento-chart__canvas">
                        <svg width="100%" height="100%" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img"
                             aria-label="Tareas completadas por día: ${data.map(d => `${d.day} ${d.value}`).join(', ')}">
                            <defs>
                                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stop-color="var(--color-success)" stop-opacity="0.3"/>
                                    <stop offset="100%" stop-color="var(--color-success)" stop-opacity="0"/>
                                </linearGradient>
                            </defs>
                            <path d="${chart.area}" class="svg-chart-area"></path>
                            <path d="${chart.line}" class="svg-chart-line"></path>
                            ${chart.points.map((p, i) => html`
                                <circle cx="${p.x}" cy="${p.y}" r="4" class="svg-chart-point"><title>${data[i].day}: ${data[i].value} tareas</title></circle>`)}
                        </svg>
                    </div>
                </section>

                <section class="bento-card bento-mini">
                    <h2 class="bento-title">Tareas Superadas</h2>
                    <div class="bento-value bento-value--success"><span data-count="${completed}">0</span></div>
                    <p class="bento-desc">Misión cumplida</p>
                </section>

                <section class="bento-card bento-mini">
                    <h2 class="bento-title">Horas Deep Work</h2>
                    <div class="bento-value bento-value--focus"><span data-count="${hours}">0</span>h</div>
                    <p class="bento-desc">Enfoque absoluto</p>
                </section>

                <section class="bento-card bento-wide">
                    <div>
                        <h2 class="bento-title">Estado de Flujo</h2>
                        <p class="bento-flow">Tienes <span class="bento-flow__count">${inProgress}</span> tareas en curso.</p>
                    </div>
                    <button type="button" class="btn-primary btn-pill" data-action="plan-day">Planificar mi Día ➔</button>
                </section>
            </div>
        </div>
    `);

    container.querySelector('[data-action="plan-day"]')
        .addEventListener('click', () => requestNavigate('myday'), { signal });

    // Animaciones de entrada (en el siguiente frame para que la transición CSS se dispare)
    requestAnimationFrame(() => {
        if (signal.aborted) return;
        const ring = container.querySelector('[data-ring]');
        if (ring) ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - pct / 100));
        container.querySelectorAll('[data-count]').forEach(el => animateValue(el, Number(el.dataset.count), 1500, signal));
    });
}
