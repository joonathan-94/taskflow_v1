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

    async loadInitialData() {
        try {
            this.projects = await DB.getAll('projects');
            this.tasks = await DB.getAll('tasks');
        } catch (error) { console.error("Error:", error); }
    },
    // Restauración: persiste primero y solo entonces actualiza la memoria
    async replaceAll(tasks, projects) {
        await DB.replaceAll({ tasks, projects });
        this.tasks = tasks;
        this.projects = projects;
    },
    async addProject(project) { await DB.save('projects', project); this.projects.push(project); },
    async addTask(task) { await DB.save('tasks', task); const i = this.tasks.findIndex(t => t.id === task.id); if (i !== -1) { this.tasks[i] = task; } else { this.tasks.push(task); } },
    
    // Guardado silencioso de tiempos
    async saveTaskSilently(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (task) await DB.save('tasks', task);
    },

    async updateTaskStatus(taskId, newStatus) {
        const task = this.tasks.find(t => t.id === taskId);
        if (task) {
            task.status = newStatus;
            if (newStatus === 'completed') task.completedAt = new Date().toISOString();
            await DB.save('tasks', task);
        }
    },
    async updateTaskOrder(newStatus, orderedTaskIds) {
        for (let i = 0; i < orderedTaskIds.length; i++) {
            const task = this.tasks.find(t => t.id === orderedTaskIds[i]);
            if (task) { 
                // --- SPRINT 3.1: Sello de tiempo para el Heatmap ---
                if (newStatus === 'completed' && task.status !== 'completed') {
                    task.completedAt = new Date().toISOString();
                }
                // ---------------------------------------------------
                task.status = newStatus; 
                task.order = i; 
                await DB.save('tasks', task); 
            }
        }
    },
    async toggleTaskToday(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (task) { task.isForToday = !task.isForToday; await DB.save('tasks', task); }
    },
    getFilteredTasks() {
        let filtered = this.tasks.filter(t => !t.deleted);
        if (this.activeProjectId) filtered = filtered.filter(t => t.projectId === this.activeProjectId);
        if (this.currentView === 'myday') filtered = filtered.filter(t => t.isForToday);
        return filtered;
    }
};