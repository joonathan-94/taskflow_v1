const State = {
    tasks: [],
    projects: [],
    currentView: 'dashboard',
    activeProjectId: null,

    // Cronómetros Libres en Tarjeta
    activeTimers: {},

    // FASE 3: Memoria temporal para la edición de Checklists
    tempSubtasks: [],

    // Variables Deep Work (Pomodoro)
    dwTimer: null,
    dwTotalTime: 25 * 60,
    dwTimeLeft: 25 * 60,
    dwTaskId: null,
    dwSessionsCompleted: 0,
    dwState: 'idle', // idle, focus, paused, break, break-paused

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
        // Si falla, se propaga: app.js muestra el error de arranque (no se arranca con datos vacíos)
        [this.projects, this.tasks] = await Promise.all([
            DB.getAll('projects'),
            DB.getAll('tasks')
        ]);
    },

    // Restauración: persiste primero (atómico) y solo entonces actualiza la memoria
    async replaceAll(tasks, projects) {
        await DB.replaceAll({ tasks, projects });
        this.tasks = tasks;
        this.projects = projects;
    },

    // Persiste primero y actualiza la memoria solo si la escritura tuvo éxito
    async addProject(project) {
        await DB.save('projects', project);
        this.projects.push(project);
    },
    async addTask(task) {
        await DB.save('tasks', task);
        const i = this.tasks.findIndex(t => t.id === task.id);
        if (i !== -1) this.tasks[i] = task; else this.tasks.push(task);
    },

    // Guarda una tarea que la UI ya modificó en memoria (edición, Gantt, checklist...)
    async saveTask(task) {
        await DB.save('tasks', task);
    },

    // Guardado silencioso de tiempos: nunca debe romper un temporizador
    async saveTaskSilently(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return;
        try { await DB.save('tasks', task); }
        catch (error) { console.error('No se pudo guardar el tiempo de la tarea:', error); }
    },

    async updateTaskStatus(taskId, newStatus) {
        const index = this.tasks.findIndex(t => t.id === taskId);
        if (index === -1) return;
        const updated = { ...this.tasks[index], status: newStatus };
        if (newStatus === 'completed') updated.completedAt = new Date().toISOString();
        await DB.save('tasks', updated);   // si falla, la memoria no cambia
        this.tasks[index] = updated;
    },

    // Reordena una columna: UNA transacción para todas las tarjetas
    async updateTaskOrder(newStatus, orderedTaskIds) {
        const updates = [];
        orderedTaskIds.forEach((id, order) => {
            const task = this.tasks.find(t => t.id === id);
            if (!task) return;
            const updated = { ...task, status: newStatus, order };
            // Sello de tiempo para el Heatmap
            if (newStatus === 'completed' && task.status !== 'completed') {
                updated.completedAt = new Date().toISOString();
            }
            updates.push(updated);
        });
        if (updates.length === 0) return;

        await DB.bulkSave('tasks', updates);
        updates.forEach(u => {
            const i = this.tasks.findIndex(t => t.id === u.id);
            if (i !== -1) this.tasks[i] = u;
        });
    },

    async toggleTaskToday(taskId) {
        const index = this.tasks.findIndex(t => t.id === taskId);
        if (index === -1) return;
        const updated = { ...this.tasks[index], isForToday: !this.tasks[index].isForToday };
        await DB.save('tasks', updated);
        this.tasks[index] = updated;
    },

    getFilteredTasks() {
        let filtered = this.tasks.filter(t => !t.deleted);
        if (this.activeProjectId) filtered = filtered.filter(t => t.projectId === this.activeProjectId);
        if (this.currentView === 'myday') filtered = filtered.filter(t => t.isForToday);
        return filtered;
    }
};
