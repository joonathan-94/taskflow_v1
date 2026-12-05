// js/features/data-center.js
// Centro de Datos y Respaldo: exportar (JSON / CSV / XML) e importar JSON.
//
// Correcciones:
//  - La importación llamaba a una función inexistente y nunca guardaba.
//  - Ahora valida y NORMALIZA cada registro (un JSON manipulado no puede
//    meter tipos inesperados ni HTML que luego se ejecute).
//  - CSV: escape completo (comas, saltos de línea, comillas) y protección
//    contra "inyección de fórmulas" de Excel (=, +, -, @).
//  - XML: todos los campos relevantes, con escape de texto y atributos.

import { State } from '../core/state.js';
import { byId, safeColor } from '../utils/dom.js';
import { isValidISODate } from '../utils/date.js';
import { PRIORITIES, STATUSES, formatTime } from '../utils/format.js';
import { downloadFile, fileStamp } from '../utils/download.js';
import { storage, KEYS } from '../utils/storage.js';
import { openModal, closeModal } from '../ui/modal.js';
import { notify } from '../ui/toast.js';

const BACKUP_VERSION = 3;

// ---------- Exportación ----------
function exportJSON() {
    const data = { app: 'TaskFlow', version: BACKUP_VERSION, exportDate: new Date().toISOString(), tasks: State.tasks, projects: State.projects };
    downloadFile(JSON.stringify(data, null, 2), `TaskFlow_Master_${fileStamp()}.json`, 'application/json');
}

function csvCell(value) {
    let text = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;          // anti inyección de fórmulas
    return /[",;\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function exportCSV() {
    const headers = ['ID', 'Titulo', 'Proyecto', 'Estado', 'Prioridad', 'Fecha Inicio', 'Fecha Vencimiento', 'Tiempo Invertido (Segundos)', 'Tiempo Invertido'];
    const rows = State.liveTasks().map(t => [
        t.id,
        t.title,
        State.getProject(t.projectId)?.name || '',
        STATUSES[t.status]?.label || t.status,
        PRIORITIES[t.priority]?.label || t.priority,
        t.startDate || '',
        t.dueDate || '',
        t.timeSpent || 0,
        formatTime(t.timeSpent || 0)
    ]);
    const csv = [headers, ...rows].map(r => r.map(csvCell).join(',')).join('\r\n');
    downloadFile('﻿' + csv, `TaskFlow_Report_${fileStamp()}.csv`, 'text/csv;charset=utf-8');
}

const xmlEscape = (value) => String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

function exportXML() {
    const tag = (name, value, indent) => `${indent}<${name}>${xmlEscape(value)}</${name}>`;
    const tasks = State.liveTasks().map(t => {
        const i = '      ';
        const subtasks = (t.subtasks || []).map(s =>
            `${i}  <Subtask id="${xmlEscape(s.id)}" completed="${!!s.completed}">${xmlEscape(s.title)}</Subtask>`).join('\n');
        return [
            `    <Task id="${xmlEscape(t.id)}">`,
            tag('Title', t.title, i),
            tag('Status', t.status, i),
            tag('Priority', t.priority, i),
            tag('ProjectId', t.projectId || '', i),
            tag('StartDate', t.startDate || '', i),
            tag('DueDate', t.dueDate || '', i),
            tag('DependencyId', t.dependencyId || '', i),
            tag('TimeSpentSeconds', t.timeSpent || 0, i),
            subtasks ? `${i}<Subtasks>\n${subtasks}\n${i}</Subtasks>` : `${i}<Subtasks/>`,
            '    </Task>'
        ].join('\n');
    }).join('\n');
    const projects = State.projects.map(p =>
        `    <Project id="${xmlEscape(p.id)}" color="${xmlEscape(p.color)}">${xmlEscape(p.name)}</Project>`).join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<TaskFlowDatabase>
  <ExportDate>${new Date().toISOString()}</ExportDate>
  <Projects>
${projects}
  </Projects>
  <Tasks>
${tasks}
  </Tasks>
</TaskFlowDatabase>`;
    downloadFile(xml, `TaskFlow_Legacy_${fileStamp()}.xml`, 'application/xml');
}

// ---------- Importación ----------
const str = (v, max = 500) => (typeof v === 'string' ? v.slice(0, max) : '');
const date = (v) => (isValidISODate(v) ? v : '');
const time = (v) => (typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) ? v : '');
const isoTimestamp = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : undefined);

function normalizeProject(raw) {
    if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
    return { id: raw.id, name: str(raw.name, 120), color: safeColor(raw.color, '#00a3ff'), createdAt: isoTimestamp(raw.createdAt) || new Date().toISOString() };
}

function normalizeTask(raw) {
    if (!raw || typeof raw.id !== 'string' || typeof raw.title !== 'string') return null;
    const task = {
        id: raw.id,
        title: str(raw.title, 300),
        projectId: typeof raw.projectId === 'string' ? raw.projectId : null,
        priority: raw.priority in PRIORITIES ? raw.priority : 'medium',
        status: raw.status in STATUSES ? raw.status : 'pending',
        startDate: date(raw.startDate),
        startTime: time(raw.startTime),
        dueDate: date(raw.dueDate),
        dueTime: time(raw.dueTime),
        baselineStartDate: date(raw.baselineStartDate),
        baselineDueDate: date(raw.baselineDueDate),
        dependencyId: typeof raw.dependencyId === 'string' ? raw.dependencyId : null,
        description: str(raw.description, 20000),
        createdAt: isoTimestamp(raw.createdAt) || new Date().toISOString(),
        timeSpent: Number.isFinite(raw.timeSpent) ? Math.max(0, Math.floor(raw.timeSpent)) : 0,
        order: Number.isFinite(raw.order) ? raw.order : 0,
        isForToday: raw.isForToday === true,
        deleted: raw.deleted === true,
        subtasks: Array.isArray(raw.subtasks)
            ? raw.subtasks.filter(s => s && typeof s.title === 'string')
                .map(s => ({ id: typeof s.id === 'string' ? s.id : State.newId('sub'), title: str(s.title, 300), completed: s.completed === true }))
            : []
    };
    const completedAt = isoTimestamp(raw.completedAt);
    if (completedAt) task.completedAt = completedAt;
    return task;
}

function parseBackup(text) {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.tasks)) throw new Error('Estructura JSON inválida: falta "tasks".');
    if (data.projects !== undefined && !Array.isArray(data.projects)) throw new Error('Estructura JSON inválida: "projects" no es una lista.');

    const projects = (data.projects || []).map(normalizeProject).filter(Boolean);
    const tasks = data.tasks.map(normalizeTask).filter(Boolean);
    const ids = new Set(tasks.map(t => t.id));
    const projectIds = new Set(projects.map(p => p.id));
    // Referencias huérfanas -> null (no rompen vistas)
    tasks.forEach(t => {
        if (t.dependencyId && (!ids.has(t.dependencyId) || t.dependencyId === t.id)) t.dependencyId = null;
        if (t.projectId && !projectIds.has(t.projectId)) t.projectId = null;
    });
    return { tasks, projects, skipped: data.tasks.length - tasks.length };
}

async function importFile(file, input) {
    try {
        if (!file.name.toLowerCase().endsWith('.json')) {
            notify('Por seguridad, solo se admiten archivos JSON maestros para la restauración.', { type: 'warning' });
            return;
        }
        const { tasks, projects, skipped } = parseBackup(await file.text());
        const ok = confirm(`Se restaurarán ${tasks.length} tareas y ${projects.length} proyectos.\n\nEsto SOBRESCRIBIRÁ todos tus datos actuales. ¿Continuar?`);
        if (!ok) return;

        await State.replaceAll(tasks, projects);
        const extra = skipped ? ` (${skipped} registros inválidos omitidos)` : '';
        // El aviso se muestra tras recargar (la recarga limpia temporizadores y vistas)
        storage.set(KEYS.flash, `¡Base de datos restaurada con éxito!${extra}`);
        window.location.reload();
    } catch (error) {
        console.error(error);
        notify('Error al leer el archivo. Asegúrate de que sea un respaldo generado por esta aplicación.', { type: 'error', timeout: 6000 });
    } finally {
        if (input) input.value = ''; // permite volver a elegir el mismo archivo
    }
}

export function initDataCenter() {
    const modal = byId('data-modal-overlay');
    const dropzone = byId('import-dropzone');
    const fileInput = byId('file-import');
    if (!modal) return;

    byId('btn-open-config').addEventListener('click', () => openModal(modal));
    byId('btn-close-data').addEventListener('click', () => closeModal(modal));
    byId('btn-export-json').addEventListener('click', exportJSON);
    byId('btn-export-csv').addEventListener('click', exportCSV);
    byId('btn-export-xml').addEventListener('click', exportXML);

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
    });
    dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        const [file] = e.dataTransfer.files;
        if (file) importFile(file);
    });
    fileInput.addEventListener('change', () => {
        const [file] = fileInput.files;
        if (file) importFile(file, fileInput);
    });
}
