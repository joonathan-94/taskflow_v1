// js/views/gantt/template.js
// Marcado del Gantt. Todo texto del usuario pasa por html`` (escapado).

import { html } from '../../utils/dom.js';
import { addDays, toLocalISODate, isWeekend, DAY_MS } from '../../utils/date.js';
import { STATUSES } from '../../utils/format.js';
import { APP_CONFIG } from '../../config.js';
import { ZOOMS, HEADER_HEIGHT, ROW_HEIGHT, SUMMARY_HEIGHT, barBox, rowTop, rowCenter } from './scale.js';

const daysOff = new Set(APP_CONFIG.diasLibres);

function isoWeek(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil(((d - yearStart) / DAY_MS + 1) / 7);
}

/** Recorre los días del rango una sola vez y devuelve todo lo que el calendario necesita */
function calendar(model) {
    const months = [];
    const weeks = [];
    const days = [];
    const offRuns = [];   // bloques contiguos de fin de semana / días libres
    let run = null;

    for (let i = 0; i < model.days; i++) {
        const date = addDays(model.rangeStart, i);
        const monthKey = date.getFullYear() * 12 + date.getMonth();
        if (!months.length || months[months.length - 1].key !== monthKey) {
            months.push({ key: monthKey, start: i, count: 1, label: date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) });
        } else months[months.length - 1].count++;

        if (date.getDay() === 1 || i === 0) {
            weeks.push({ start: i, count: 1, label: `S${isoWeek(date)}`, sub: date.getDate() });
        } else weeks[weeks.length - 1].count++;

        const weekend = isWeekend(date);
        const dayOff = daysOff.has(toLocalISODate(date));
        days.push({ i, date, weekend, dayOff });

        const kind = dayOff ? 'dayoff' : weekend ? 'weekend' : null;
        if (kind && run && run.kind === kind && run.end === i - 1) run.end = i;
        else if (kind) { run = { kind, start: i, end: i }; offRuns.push(run); }
    }
    return { months, weeks, days, offRuns };
}

// ---------- Cabecera ----------
function header(model, cal, zoom, width) {
    const col = zoom.colWidth;
    const today = model.todayIdx;
    const scale = zoom.id === 'mes'
        ? cal.weeks.map(w => html`
            <div class="gantt-week ${today >= w.start && today < w.start + w.count ? 'is-today' : ''}" style="left:${w.start * col}px;width:${w.count * col}px">
                ${w.count >= 4 ? html`<b>${w.label}</b><small>${w.sub}</small>` : ''}
            </div>`)
        : cal.days.map(d => html`
            <div class="gantt-day ${d.weekend ? 'is-weekend' : ''} ${d.dayOff ? 'is-dayoff' : ''} ${d.i === today ? 'is-today' : ''}"
                 style="left:${d.i * col}px;width:${col}px" title="${d.date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}">
                <b>${d.date.getDate()}</b>
                ${zoom.id === 'dia' ? html`<small>${d.date.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '')}</small>` : ''}
            </div>`);

    return html`
        <div class="gantt-header" style="height:${HEADER_HEIGHT}px">
            <div class="gantt-corner">
                <span class="gantt-corner__title">Tareas</span>
                <span class="gantt-corner__meta">${model.items.length} en el plan</span>
            </div>
            <div class="gantt-scale" style="width:${width}px">
                ${cal.months.map(m => html`
                    <div class="gantt-month" style="left:${m.start * col}px;width:${m.count * col}px"><span>${m.label}</span></div>`)}
                ${scale}
                ${today >= 0 && today < model.days ? html`<div class="gantt-today-mark" style="left:${todayX(model, col)}px"></div>` : ''}
            </div>
        </div>`;
}

const todayX = (model, col) => {
    const now = new Date();
    const fraction = (now.getHours() * 60 + now.getMinutes()) / 1440;
    return (model.todayIdx + fraction) * col;
};

// ---------- Columna de etiquetas ----------
function labels(model) {
    return model.rows.map((row, index) => {
        const top = rowTop(index);
        if (row.type === 'group') {
            const g = row.group;
            return html`
                <div class="gantt-label gantt-label--group" data-row="${index}" data-group="${g.id}" style="top:${top}px;--bar-color:${g.color}">
                    <button type="button" class="gantt-collapse" data-action="toggle-group" data-group="${g.id}"
                            aria-expanded="${g.collapsed ? 'false' : 'true'}" aria-label="${g.collapsed ? 'Expandir' : 'Contraer'} ${g.name}">▾</button>
                    <span class="gantt-label__title">${g.name}</span>
                    <span class="gantt-label__meta" title="${g.done} de ${g.items.length} completadas · ${g.progress}% de avance">${g.done}/${g.items.length} · ${g.progress}%</span>
                </div>`;
        }
        const it = row.item;
        const status = STATUSES[it.task.status] || STATUSES.pending;
        return html`
            <div class="gantt-label ${it.task.status === 'completed' ? 'is-completed' : ''}" data-row="${index}" data-id="${it.task.id}" style="top:${top}px"
                 title="${it.task.title} · doble clic para editar">
                <span class="gantt-status gantt-status--${status.css}" title="${status.label}"></span>
                <span class="gantt-label__title">${it.task.title}</span>
                ${it.conflict ? html`<span class="gantt-label__flag" title="Conflicto de fechas con su dependencia">⚠</span>` : ''}
                <span class="gantt-label__dur">${it.milestone ? '◆' : `${it.duration}d`}</span>
            </div>`;
    });
}

// ---------- Rejilla ----------
function barAriaLabel(it) {
    const fmt = (d) => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    const range = it.milestone ? `hito el ${fmt(it.end)}` : `del ${fmt(it.start)} al ${fmt(it.end)}`;
    return `${it.task.title}: ${range}, ${it.progress}% completado. Enter para editar, flechas para mover, Mayús + flechas para cambiar la duración.`;
}

function bar(it, col) {
    const box = barBox(it, col);
    const narrow = !it.milestone && box.width < 28;
    const labelInside = !it.milestone && box.width >= it.task.title.length * 6.4 + 24;
    const classes = [
        'gantt-bar',
        it.milestone && 'is-milestone',
        narrow && 'is-narrow',
        it.task.status === 'completed' && 'is-completed',
        it.critical && 'is-critical',
        it.conflict && 'is-conflict',
        it.overdue && 'is-overdue'
    ].filter(Boolean).join(' ');

    return html`
        <div class="${classes}" data-id="${it.task.id}" tabindex="0" role="button" aria-label="${barAriaLabel(it)}"
             style="left:${box.left}px;top:${box.top}px;width:${box.width}px;--bar-color:${it.color};--progress:${it.progress}%">
            ${it.milestone ? '' : html`<div class="gantt-bar__progress"></div>`}
            ${labelInside ? html`<span class="gantt-bar__label">${it.task.status === 'completed' ? '✓ ' : ''}${it.task.title}</span>` : ''}
            ${it.milestone || narrow ? '' : html`<span class="gantt-handle gantt-handle--start" data-edge="start" title="Cambiar inicio"></span><span class="gantt-handle gantt-handle--end" data-edge="end" title="Cambiar vencimiento"></span>`}
            <span class="gantt-port" title="Arrastra hasta otra tarea para crear una dependencia"></span>
        </div>
        ${labelInside ? '' : html`<span class="gantt-bar__outside" data-for="${it.task.id}" style="left:${box.right + 18}px;top:${box.cy}px">${it.task.title}</span>`}`;
}

function grid(model, schedule, cal, zoom, width, height) {
    const col = zoom.colWidth;
    const visibleItems = model.items.filter(it => it.row !== null);

    return html`
        <div class="gantt-grid" style="width:${width}px;--col-width:${col}px">
            ${cal.offRuns.map(r => html`<div class="gantt-offday ${r.kind === 'dayoff' ? 'is-dayoff' : ''}" style="left:${r.start * col}px;width:${(r.end - r.start + 1) * col}px"></div>`)}
            ${cal.months.slice(1).map(m => html`<div class="gantt-month-line" style="left:${m.start * col}px"></div>`)}
            ${zoom.id === 'mes' ? cal.weeks.slice(1).map(w => html`<div class="gantt-week-line" style="left:${w.start * col}px"></div>`) : ''}
            ${model.groups.map(g => html`<div class="gantt-group-band" style="top:${rowTop(g.row)}px;--bar-color:${g.color}"></div>`)}
            <div class="gantt-hover-band" aria-hidden="true"></div>

            <svg class="gantt-links" width="${width}" height="${height}" aria-hidden="true"></svg>

            ${visibleItems.filter(it => it.baseline).map(it => {
                const b = barBox(it, col, it.baseline);
                const late = it.slip > 0 || it.baseline.startIdx < it.startIdx;
                return html`<div class="gantt-baseline ${late ? 'is-late' : ''}" style="left:${b.left}px;width:${b.width}px;top:${rowTop(it.row) + ROW_HEIGHT - 8}px"></div>`;
            })}

            ${model.groups.map(g => html`
                <div class="gantt-summary" style="left:${g.startIdx * col}px;width:${(g.endIdx - g.startIdx + 1) * col}px;top:${rowCenter(g.row) - SUMMARY_HEIGHT / 2}px;--bar-color:${g.color};--progress:${g.progress}%"
                     title="${g.name}: ${g.progress}% de avance">
                    <div class="gantt-summary__fill"></div>
                </div>`)}

            ${visibleItems.map(it => bar(it, col))}

            ${model.todayIdx >= 0 && model.todayIdx < model.days ? html`<div class="gantt-today" style="left:${todayX(model, col)}px" title="Hoy"></div>` : ''}
        </div>`;
}

// ---------- Barra de herramientas ----------
function toolbar(model, schedule, view) {
    const conflicts = schedule.conflicts.length;
    const allCollapsed = model.groups.every(g => g.collapsed);
    return html`
        <div class="gantt-toolbar" role="toolbar" aria-label="Controles del Gantt">
            <div class="gantt-toolbar__group" role="group" aria-label="Escala de tiempo">
                ${Object.values(ZOOMS).map(z => html`
                    <button type="button" class="btn-tool ${view.zoom === z.id ? 'active' : ''}" data-action="zoom" data-zoom="${z.id}" aria-pressed="${view.zoom === z.id ? 'true' : 'false'}">${z.label}</button>`)}
            </div>
            <button type="button" class="btn-tool" data-action="today">📍 Hoy</button>
            <button type="button" class="btn-tool btn-critical ${view.critical ? 'active' : ''}" data-action="critical" aria-pressed="${view.critical ? 'true' : 'false'}"
                    title="Resalta las tareas sin holgura: si se retrasan, se retrasa el proyecto">⚡ Ruta crítica</button>
            <button type="button" class="btn-tool" data-action="${allCollapsed ? 'expand-all' : 'collapse-all'}">${allCollapsed ? '⊞ Expandir todo' : '⊟ Contraer todo'}</button>

            <div class="gantt-toolbar__spacer"></div>

            ${conflicts ? html`<button type="button" class="gantt-chip gantt-chip--danger" data-action="next-conflict" title="Ir al siguiente conflicto">⚠ ${conflicts} ${conflicts === 1 ? 'conflicto' : 'conflictos'}</button>` : ''}
            ${model.undated ? html`<span class="gantt-chip" title="Las tareas sin fecha de vencimiento no aparecen en el Gantt">🗓️ ${model.undated} sin fecha</span>` : ''}
            <div class="gantt-legend" aria-hidden="true">
                <span><i class="gantt-legend__swatch gantt-legend__swatch--critical"></i>Crítica</span>
                <span><i class="gantt-legend__swatch gantt-legend__swatch--baseline"></i>Plan original</span>
                <span><i class="gantt-legend__swatch gantt-legend__swatch--milestone"></i>Hito</span>
                <span><i class="gantt-legend__swatch gantt-legend__swatch--today"></i>Hoy</span>
            </div>
        </div>`;
}

export function ganttTemplate(model, schedule, view) {
    const zoom = ZOOMS[view.zoom];
    const cal = calendar(model);
    const width = model.days * zoom.colWidth;
    const height = model.rows.length * ROW_HEIGHT;

    return html`
        <div class="gantt zoom-${zoom.id} ${view.critical ? 'is-critical-mode' : ''}">
            ${toolbar(model, schedule, view)}
            <div class="gantt-frame">
                <div class="gantt-scroll custom-scroll" tabindex="-1">
                    <div class="gantt-canvas" style="width:calc(var(--gantt-label-width) + ${width}px)">
                        ${header(model, cal, zoom, width)}
                        <div class="gantt-body" style="min-height:${height}px">
                            <div class="gantt-labels" role="list" aria-label="Tareas del Gantt">${labels(model)}</div>
                            ${grid(model, schedule, cal, zoom, width, height)}
                        </div>
                    </div>
                </div>
            </div>
            <p class="gantt-hint">Arrastra una barra para moverla · sus bordes cambian la duración · el punto ● crea dependencias · clic en una línea la elimina · Ctrl + rueda: zoom · Esc cancela</p>
            <div class="gantt-tooltip" role="tooltip"></div>
        </div>`;
}
