// js/views/gantt/model.js
// Convierte tareas en un modelo de Gantt: rango de fechas, grupos por
// proyecto, filas y métricas. Funciones puras (sin DOM) => fáciles de probar.

import { parseLocalDate, addDays, diffDays } from '../../utils/date.js';
import { checklistProgress } from '../../utils/format.js';
import { safeColor } from '../../utils/dom.js';
import { MAX_DAYS, PADDING_BEFORE_DAYS, PADDING_AFTER_DAYS } from './scale.js';

export const NO_PROJECT = '__none__';

export function taskProgress(task) {
    if (task.status === 'completed') return 100;
    const checklist = checklistProgress(task);
    if (checklist) return checklist.percent;
    return task.status === 'in-progress' ? 50 : 0;
}

/**
 * @returns {{empty: true, undated: number} | object}
 *  - Tareas con inicio y vencimiento -> barras.
 *  - Tareas solo con vencimiento     -> hitos (rombo).
 *  - Sin vencimiento                 -> se cuentan como "sin fecha".
 */
export function buildModel({ tasks, projects, collapsed, today, minDays = 0 }) {
    const items = [];
    let undated = 0;

    for (const task of tasks) {
        const due = parseLocalDate(task.dueDate);
        if (!due) { undated++; continue; }
        const start = parseLocalDate(task.startDate);
        items.push({ task, milestone: !start, start: start && start <= due ? start : due, end: due });
    }
    if (items.length === 0) return { empty: true, undated };

    // Rango visible: tareas + hoy, con margen antes y después
    const minTime = Math.min(today.getTime(), ...items.map(i => i.start.getTime()));
    const maxTime = Math.max(today.getTime(), ...items.map(i => i.end.getTime()));
    const rangeStart = addDays(new Date(minTime), -PADDING_BEFORE_DAYS);
    // minDays: suficientes días para llenar el ancho visible (zoom lejano con pocas tareas)
    const days = Math.min(Math.max(diffDays(rangeStart, addDays(new Date(maxTime), PADDING_AFTER_DAYS)) + 1, minDays), MAX_DAYS);
    const clamp = (i) => Math.max(0, Math.min(days - 1, i));
    const index = (date) => diffDays(rangeStart, date);
    const todayIdx = index(today);

    for (const it of items) {
        it.startIdx = clamp(index(it.start));
        it.endIdx = clamp(index(it.end));
        it.duration = it.endIdx - it.startIdx + 1;
        it.progress = taskProgress(it.task);
        it.overdue = it.task.status !== 'completed' && it.endIdx < todayIdx;

        const bStart = parseLocalDate(it.task.baselineStartDate);
        const bEnd = parseLocalDate(it.task.baselineDueDate);
        if (bStart && bEnd && bStart <= bEnd) {
            it.baseline = { startIdx: clamp(index(bStart)), endIdx: clamp(index(bEnd)) };
            it.slip = it.endIdx - it.baseline.endIdx; // > 0: retraso respecto al plan
        }
    }

    // Grupos por proyecto (en el orden de la barra lateral; "sin proyecto" al final)
    const projectIndex = new Map(projects.map((p, i) => [p.id, { project: p, order: i }]));
    const groupMap = new Map();
    for (const it of items) {
        const entry = projectIndex.get(it.task.projectId);
        const id = entry ? entry.project.id : NO_PROJECT;
        if (!groupMap.has(id)) {
            groupMap.set(id, {
                id,
                name: entry ? entry.project.name : 'Tareas sin proyecto',
                color: entry ? safeColor(entry.project.color) : '#64748b',
                order: entry ? entry.order : Number.MAX_SAFE_INTEGER,
                collapsed: collapsed.has(id),
                items: []
            });
        }
        const group = groupMap.get(id);
        it.group = group;
        it.color = group.color;
        group.items.push(it);
    }

    const groups = [...groupMap.values()].sort((a, b) => a.order - b.order);
    for (const g of groups) {
        // Orden cronológico (antes: orden de inserción en la base de datos)
        g.items.sort((a, b) => a.startIdx - b.startIdx || a.endIdx - b.endIdx || a.task.title.localeCompare(b.task.title, 'es'));
        g.startIdx = Math.min(...g.items.map(i => i.startIdx));
        g.endIdx = Math.max(...g.items.map(i => i.endIdx));
        const totalDays = g.items.reduce((sum, i) => sum + i.duration, 0);
        g.progress = Math.round(g.items.reduce((sum, i) => sum + i.progress * i.duration, 0) / totalDays);
        g.done = g.items.filter(i => i.task.status === 'completed').length;
    }

    // Filas (los grupos plegados solo muestran su fila resumen)
    const rows = [];
    const itemById = new Map();
    for (const g of groups) {
        g.row = rows.length;
        rows.push({ type: 'group', group: g });
        for (const it of g.items) {
            itemById.set(it.task.id, it);
            it.row = g.collapsed ? null : rows.length;
            if (!g.collapsed) rows.push({ type: 'task', item: it });
        }
    }

    return { empty: false, undated, rangeStart, days, todayIdx, groups, rows, items, itemById };
}
