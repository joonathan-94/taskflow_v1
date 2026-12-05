// js/views/router.js
// Navegación entre vistas y ciclo de vida de cada render.
//
// Cada vista exporta render(container, { signal }) y puede devolver una
// función de limpieza. Antes de dibujar la siguiente vista se aborta el
// AbortController anterior: todos los listeners registrados con { signal }
// (incluidos los de window/document) se eliminan solos. Antes, el Grafo y el
// Gantt acumulaban listeners globales en cada render.

import { State } from '../core/state.js';
import { bus } from '../core/events.js';
import { byId, html, setHTML, safeColor } from '../utils/dom.js';
import * as dashboard from './dashboard.js';
import * as kanban from './kanban.js';
import * as list from './list.js';
import * as myday from './myday.js';
import * as gantt from './gantt/index.js';
import * as calendar from './calendar.js';
import * as graph from './graph.js';

export const VIEWS = {
    dashboard: { title: 'Centro de Mando',       icon: '🏠', subtitle: 'Vista general de tus tareas', module: dashboard, byProject: false },
    kanban:    { title: 'Tablero Kanban',        icon: '📊', subtitle: 'Vista general de tus tareas', module: kanban,    byProject: true },
    list:      { title: 'Lista Densa',           icon: '📑', subtitle: 'Vista general de tus tareas', module: list,      byProject: true },
    myday:     { title: 'Mi Día',                icon: '☀️', subtitle: 'Tu foco para hoy',            module: myday,     byProject: false },
    gantt:     { title: 'Gantt Global',          icon: '🗓️', subtitle: 'Línea de tiempo y dependencias', module: gantt,  byProject: true },
    calendar:  { title: 'Calendario Universal',  icon: '📅', subtitle: 'Productividad y vencimientos', module: calendar, byProject: true },
    graph:     { title: 'Grafo de Conocimiento', icon: '🌌', subtitle: 'Relaciones entre tareas activas', module: graph, byProject: true }
};

let n = {};
let controller = null;
let cleanup = null;

export function navigate(view, { projectId = null } = {}) {
    if (!VIEWS[view]) return;
    State.currentView = view;
    State.activeProjectId = projectId;
    refresh();
}

function selectProject(projectId) {
    State.activeProjectId = projectId;
    // Dashboard y Mi Día no filtran por proyecto: se muestra el Kanban del proyecto
    if (!VIEWS[State.currentView]?.byProject) State.currentView = 'kanban';
    refresh();
}

function updateHeader(view) {
    const project = State.activeProjectId ? State.getProject(State.activeProjectId) : null;
    n.title.textContent = project ? project.name : view.title;
    n.subtitle.textContent = project ? `Tareas de este proyecto · ${view.title}` : view.subtitle;
    document.title = `${project ? project.name : view.title} · TaskFlow`;
}

function updateNav() {
    n.navViews.querySelectorAll('[data-view]').forEach(btn => {
        const active = !State.activeProjectId && btn.dataset.view === State.currentView;
        btn.classList.toggle('active', active);
        if (active) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
    });
    n.navProjects.querySelectorAll('[data-id]').forEach(btn => {
        const active = btn.dataset.id === State.activeProjectId;
        btn.classList.toggle('active', active);
        if (active) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
    });
}

export function refresh() {
    if (!VIEWS[State.currentView]) State.currentView = 'dashboard';
    const view = VIEWS[State.currentView];

    controller?.abort();
    if (typeof cleanup === 'function') cleanup();
    controller = new AbortController();

    updateHeader(view);
    updateNav();
    cleanup = view.module.render(n.container, { signal: controller.signal });
}

export function renderProjects() {
    if (State.projects.length === 0) {
        setHTML(n.navProjects, html`<li class="nav-empty">Sin proyectos aún</li>`);
        return;
    }
    setHTML(n.navProjects, State.projects.map(p => html`
        <li>
            <button type="button" class="nav-item project-item" data-id="${p.id}" style="--project-color: ${safeColor(p.color)}">
                <span class="project-color" aria-hidden="true"></span>
                <span class="nav-label">${p.name}</span>
            </button>
        </li>`));
    updateNav();
}

export function initRouter() {
    n = {
        container: byId('view-container'),
        title: byId('current-view-title'),
        subtitle: byId('current-view-subtitle'),
        navViews: byId('nav-views'),
        navProjects: byId('nav-projects')
    };

    n.navViews.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-view]');
        if (btn) navigate(btn.dataset.view);
    });
    n.navProjects.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-id]');
        if (btn) selectProject(btn.dataset.id);
    });

    bus.on('render', refresh);
    bus.on('navigate', (view) => navigate(view));
    bus.on('projects:changed', () => { renderProjects(); refresh(); });
}
