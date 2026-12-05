// js/core/state.js
// Estado de DATOS (tareas y proyectos) + estado de navegación.
// El estado efímero de cada funcionalidad (cronómetros, Pomodoro, borradores
// de formulario) vive en su propio módulo.
//
// Regla: toda escritura persiste PRIMERO en IndexedDB y solo después actualiza
// la memoria. Si la escritura falla, la memoria no queda desincronizada.

import { DB } from './db.js';

export const State = {
    tasks: [],
    projects: [],
    currentView: 'dashboard',
    activeProjectId: null,

    // ID único con prefijo (task_, proj_, sub_). El prefijo se conserva porque
    // la UI deriva el código corto "TSK-XXXX" de lo que hay tras el "_".
    newId(prefix) {
        let unique;
        if (globalThis.crypto && typeof crypto.randomUUID === 'function') {
            unique = crypto.randomUUID().replace(/-/g, '');
        } else {
            unique = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        }
        return `${prefix}_${unique}`;
    },

    async loadInitialData() {
        // Si falla, se propaga: main.js muestra el error de arranque (no se arranca con datos vacíos)
        [this.projects, this.tasks] = await Promise.all([
            DB.getAll('projects'),
            DB.getAll('tasks')
        ]);
    },

    // ---------- Lectura ----------
    getTask(id) { return this.tasks.find(t => t.id === id); },
    getProject(id) { return this.projects.find(p => p.id === id); },

    /** Tareas no eliminadas */
    liveTasks() { return this.tasks.filter(t => !t.deleted); },

    /** Tareas visibles según el proyecto activo */
    getFilteredTasks() {
        const tasks = this.liveTasks();
        return this.activeProjectId ? tasks.filter(t => t.projectId === this.activeProjectId) : tasks;
    },

    /** ¿La tarea está bloqueada por una dependencia sin completar? Devuelve la tarea bloqueante o null. */
    blockerOf(task) {
        if (!task.dependencyId) return null;
        const dep = this.getTask(task.dependencyId);
        return dep && !dep.deleted && dep.status !== 'completed' ? dep : null;
    },

    /** ¿Hacer que `taskId` dependa de `dependencyId` crearía un ciclo (A→B→…→A)? */
    wouldCreateCycle(taskId, dependencyId) {
        const seen = new Set();
        let current = dependencyId;
        while (current) {
            if (current === taskId) return true;
            if (seen.has(current)) return true; // ciclo previo en datos importados
            seen.add(current);
            current = this.getTask(current)?.dependencyId || null;
        }
        return false;
    },

    // ---------- Escritura ----------
    async replaceAll(tasks, projects) {
        await DB.replaceAll({ tasks, projects });
        this.tasks = tasks;
        this.projects = projects;
    },

    async addProject(project) {
        await DB.save('projects', project);
        this.projects.push(project);
    },

    /** Crea o reemplaza una tarea completa */
    async addTask(task) {
        await DB.save('tasks', task);
        this._put(task);
    },

    /** Aplica `patch` a una tarea (copia), persiste y luego actualiza la memoria. */
    async updateTask(id, patch) {
        const current = this.getTask(id);
        if (!current) return null;
        const updated = { ...current, ...patch };
        await DB.save('tasks', updated);
        this._put(updated);
        return updated;
    },

    /** Varios parches en UNA transacción: [{ id, patch }] */
    async updateTasks(changes) {
        const updates = changes
            .map(({ id, patch }) => {
                const current = this.getTask(id);
                return current ? { ...current, ...patch } : null;
            })
            .filter(Boolean);
        if (updates.length === 0) return;
        await DB.bulkSave('tasks', updates);
        updates.forEach(u => this._put(u));
    },

    /** Guardado de tiempos (cronómetros): nunca debe romper un temporizador */
    async saveTaskSilently(taskId) {
        const task = this.getTask(taskId);
        if (!task) return;
        try { await DB.save('tasks', task); }
        catch (error) { console.error('No se pudo guardar el tiempo de la tarea:', error); }
    },

    updateTaskStatus(taskId, status) {
        const patch = { status };
        if (status === 'completed') patch.completedAt = new Date().toISOString();
        return this.updateTask(taskId, patch);
    },

    /** Reordena una columna del Kanban en una sola transacción */
    updateTaskOrder(status, orderedTaskIds) {
        return this.updateTasks(orderedTaskIds.map((id, order) => {
            const patch = { status, order };
            // Sello de tiempo para el heatmap y el dashboard
            if (status === 'completed' && this.getTask(id)?.status !== 'completed') {
                patch.completedAt = new Date().toISOString();
            }
            return { id, patch };
        }));
    },

    toggleTaskToday(taskId) {
        const task = this.getTask(taskId);
        return task ? this.updateTask(taskId, { isForToday: !task.isForToday }) : null;
    },

    _put(task) {
        const i = this.tasks.findIndex(t => t.id === task.id);
        if (i === -1) this.tasks.push(task); else this.tasks[i] = task;
    }
};
