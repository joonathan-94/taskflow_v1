// ==========================================
// ui.js - TASKFLOW ENTERPRISE V3.0 (CORREGIDO)
// ==========================================

const UI = {
    nodes: {
        // Navegación
        navViews: document.getElementById('nav-views'),
        navProjects: document.getElementById('nav-projects'),
        viewTitle: document.getElementById('current-view-title'),
        viewSubtitle: document.getElementById('current-view-subtitle'),
        viewContainer: document.getElementById('view-container'),
        
        // Botones Globales
        btnNewProject: document.getElementById('btn-new-project'),
        btnNewTask: document.getElementById('btn-new-task'),
        
        // Modal Nuevo Proyecto
        modalNewProject: document.getElementById('modal-new-project'),
        formNewProject: document.getElementById('form-new-project'),
        btnCancelProject: document.getElementById('btn-cancel-project'),
        projectName: document.getElementById('project-name'),
        projectColor: document.getElementById('project-color'),
        
        // Modal Nueva Tarea
        modalNewTask: document.getElementById('modal-new-task'),
        formNewTask: document.getElementById('form-new-task'),
        btnCancelTask: document.getElementById('btn-cancel-task'),
        taskTitle: document.getElementById('task-title'),
        taskProject: document.getElementById('task-project'),
        taskPriority: document.getElementById('task-priority'),
        taskStart: document.getElementById('task-start'),
        taskDue: document.getElementById('task-due'),
        taskDependency: document.getElementById('task-dependency'),
        taskDesc: document.getElementById('task-desc'),
        taskSubtaskInput: document.getElementById('task-subtask-input'),
        btnAddNewSubtask: document.getElementById('btn-add-new-subtask'),
        taskSubtasksList: document.getElementById('task-subtasks-list'),
        
        // Modal Editar Tarea
        modalEditTask: document.getElementById('modal-edit-task'),
        formEditTask: document.getElementById('form-edit-task'),
        editTaskId: document.getElementById('edit-task-id'),
        editTaskTitle: document.getElementById('edit-task-title'),
        editTaskProject: document.getElementById('edit-task-project'),
        editTaskPriority: document.getElementById('edit-task-priority'),
        editTaskDependency: document.getElementById('edit-task-dependency'),
        editTaskStart: document.getElementById('edit-task-start'),
        editTaskDue: document.getElementById('edit-task-due'),
        editTaskDesc: document.getElementById('edit-task-desc'),
        editSubtaskInput: document.getElementById('edit-subtask-input'),
        btnAddSubtask: document.getElementById('btn-add-subtask'),
        editSubtasksList: document.getElementById('edit-subtasks-list'),
        btnCancelEdit: document.getElementById('btn-cancel-edit'),

        // Deep Work Nodes
        dwModal: document.getElementById('deep-work-modal'),
        dwTitle: document.getElementById('dw-task-title'),
        dwTimerDisplay: document.getElementById('dw-timer'),
        dwStatus: document.getElementById('dw-status-text'),
        dwSessionCount: document.getElementById('dw-session-count'),
        btnDwStart: document.getElementById('btn-dw-start'),
        btnDwPause: document.getElementById('btn-dw-pause'),
        btnDwResume: document.getElementById('btn-dw-resume'),
        btnDwBreak: document.getElementById('btn-dw-break'),
        btnDwBackFocus: document.getElementById('btn-dw-back-focus'),
        dwCircle: document.getElementById('dw-progress-circle')
    },

    init() {
        this.setupEventListeners();
        this.renderProjects();
        this.renderCurrentView();
    },

    // ==========================================
    // UTILIDADES (Tiempo y Markdown)
    // ==========================================
    // Fecha local en formato YYYY-MM-DD (evita el desfase de toISOString(), que usa UTC)
    toLocalISODate(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    },

    // Interpreta 'YYYY-MM-DD' como medianoche local
    parseLocalDate(str) {
        return new Date(`${str}T00:00:00`);
    },

    // ¿La tarea se completó en el día local indicado (YYYY-MM-DD)?
    isCompletedOn(task, localDateStr) {
        return task.status === 'completed' && !!task.completedAt &&
            this.toLocalISODate(new Date(task.completedAt)) === localDateStr;
    },

    formatTime(secs) {
        const h = Math.floor(secs / 3600).toString().padStart(2, '0');
        const m = Math.floor((secs % 3600) / 60).toString().padStart(2, '0');
        const s = (secs % 60).toString().padStart(2, '0');
        return h === '00' ? `${m}:${s}` : `${h}:${m}:${s}`;
    },

    insertMarkdown(textarea, type) {
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const text = textarea.value;
        const selected = text.substring(start, end);
        let replace = '';
        
        switch(type) {
            case 'bold': replace = `**${selected || 'texto negrita'}**`; break;
            case 'italic': replace = `*${selected || 'texto cursiva'}*`; break;
            case 'ul': replace = `\n- ${selected || 'elemento de lista'}`; break;
            case 'ol': replace = `\n1. ${selected || 'elemento numerado'}`; break;
            case 'code': replace = `\`${selected || 'código inline'}\``; break;
            case 'sql': replace = `\n\`\`\`sql\n${selected || 'SELECT * FROM tabla;'}\n\`\`\`\n`; break;
            case 'js': replace = `\n\`\`\`javascript\n${selected || 'console.log("Hola");'}\n\`\`\`\n`; break;
            case 'html': replace = `\n\`\`\`html\n${selected || '<div></div>'}\n\`\`\`\n`; break;
            case 'css': replace = `\n\`\`\`css\n${selected || 'body { color: red; }'}\n\`\`\`\n`; break;
        }
        
        textarea.value = text.substring(0, start) + replace + text.substring(end);
        textarea.focus();
        textarea.selectionStart = start + replace.length;
        textarea.selectionEnd = start + replace.length;
    },

    // ==========================================
    // EVENT LISTENERS PRINCIPALES
    // ==========================================
    setupEventListeners() {
        // --- SPRINT 4.2: SCRATCHPAD DIARIO (NOTAS) ---
        const scratchpadPanel = document.getElementById('scratchpad-panel');
        const scratchpadText = document.getElementById('scratchpad-text');
        const btnCloseScratchpad = document.getElementById('btn-close-scratchpad');

        if (scratchpadPanel && scratchpadText) {
            // 1. Cargar el texto guardado previamente desde el almacenamiento local
            scratchpadText.value = localStorage.getItem('taskflow-scratchpad') || '';

            // 2. Guardar automáticamente cada vez que el usuario escribe algo
            scratchpadText.addEventListener('input', () => {
                localStorage.setItem('taskflow-scratchpad', scratchpadText.value);
            });

            // 3. Botón físico para cerrar el panel
            if (btnCloseScratchpad) {
                btnCloseScratchpad.addEventListener('click', () => {
                    scratchpadPanel.classList.remove('open');
                });
            }

            // 4. Lógica del atajo de teclado: Escuchamos todo el documento
            document.addEventListener('keydown', (e) => {
                // Comprobamos si presiona la tecla Alt Y la letra 'n' o 'N'
                if (e.altKey && e.key.toLowerCase() === 'n') {
                    e.preventDefault(); // Evitamos que el navegador haga cosas raras
                    scratchpadPanel.classList.toggle('open');
                    
                    // Si el panel se abrió, ponemos el cursor adentro para escribir de inmediato
                    if (scratchpadPanel.classList.contains('open')) {
                        scratchpadText.focus(); 
                    }
                }
            });
        }
        // ---------------------------------------------

        // --- SPRINT 1.4: Motor de Temas Eye-Care ---
        const btnTheme = document.getElementById('btn-theme-toggle');
        if (btnTheme) {
            // Cargar el tema guardado al iniciar la app
            const savedTheme = localStorage.getItem('taskflow-theme') || 'dark';
            document.body.setAttribute('data-theme', savedTheme);
            btnTheme.innerHTML = savedTheme === 'dark' ? '☀️ Cambiar Tema' : '🌙 Cambiar Tema';

            // Escuchar el clic del botón
            btnTheme.addEventListener('click', () => {
                const currentTheme = document.body.getAttribute('data-theme');
                const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
                
                document.body.setAttribute('data-theme', newTheme);
                localStorage.setItem('taskflow-theme', newTheme);
                btnTheme.innerHTML = newTheme === 'dark' ? '☀️ Cambiar Tema' : '🌙 Cambiar Tema';
            });
        }

        // --- Navegación Sidebar ---
        this.nodes.navViews.addEventListener('click', (e) => {
            const item = e.target.closest('.nav-item');
            if(!item) return;
            State.currentView = item.dataset.view;
            State.activeProjectId = null;
            this.updateActiveNav(item);
            this.renderCurrentView();
        });

        this.nodes.navProjects.addEventListener('click', (e) => {
            const item = e.target.closest('.nav-item');
            if(!item) return;
            if (!item.dataset.id) return; // p. ej. el aviso "Sin proyectos aún"
            State.activeProjectId = item.dataset.id;
            // Dashboard y Mi Día no filtran por proyecto: mostrar el Kanban del proyecto
            if (State.currentView === 'dashboard' || State.currentView === 'myday') {
                State.currentView = 'kanban';
            }
            this.updateActiveNav(item);
            this.renderCurrentView();
        });
        
        // --- Modal Nuevo Proyecto ---
        this.nodes.btnNewProject.addEventListener('click', () => {
            this.nodes.modalNewProject.classList.remove('u-hidden');
            setTimeout(() => this.nodes.projectName.focus(), 100);
        });

        this.nodes.btnCancelProject.addEventListener('click', () => {
            this.nodes.modalNewProject.classList.add('u-hidden');
            this.nodes.formNewProject.reset();
        });

        this.nodes.formNewProject.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = this.nodes.projectName.value.trim();
            if (!name) return;
            
            await State.addProject({
                id: State.newId('proj'),
                name: name,
                color: this.nodes.projectColor.value,
                createdAt: new Date().toISOString()
            });
            
            this.nodes.modalNewProject.classList.add('u-hidden');
            this.nodes.formNewProject.reset();
            this.renderProjects();
        });
        
        // --- Modal Nueva Tarea ---
        this.nodes.btnNewTask.addEventListener('click', () => {
            State.tempSubtasks = []; 
            this.nodes.taskSubtasksList.innerHTML = '';
            
            this.nodes.taskProject.innerHTML = '<option value="">Ninguno (Tarea individual)</option>';
            State.projects.forEach(p => {
                const selected = State.activeProjectId === p.id ? 'selected' : '';
                this.nodes.taskProject.innerHTML += `<option value="${p.id}" ${selected}>${p.name}</option>`;
            });
            
            this.nodes.taskDependency.innerHTML = '<option value="">Sin bloqueos</option>';
            State.tasks.filter(t => t.status !== 'completed' && !t.deleted).forEach(t => {
                this.nodes.taskDependency.innerHTML += `<option value="${t.id}">${t.title}</option>`;
            });
            
            this.nodes.modalNewTask.classList.remove('u-hidden');
            setTimeout(() => this.nodes.taskTitle.focus(), 100);
        });

        this.nodes.btnCancelTask.addEventListener('click', () => {
            this.nodes.modalNewTask.classList.add('u-hidden');
            this.nodes.formNewTask.reset();
        });

        this.nodes.btnAddNewSubtask.addEventListener('click', () => {
            const title = this.nodes.taskSubtaskInput.value.trim();
            if (title) {
                State.tempSubtasks.push({
                    id: State.newId('sub'),
                    title: title,
                    completed: false
                });
                this.nodes.taskSubtaskInput.value = '';
                this.renderSubtasksList(this.nodes.taskSubtasksList);
            }
        });

        this.nodes.formNewTask.addEventListener('submit', async (e) => {
            e.preventDefault();
            const title = this.nodes.taskTitle.value.trim();
            if (!title) return;
            
            const start = this.nodes.taskStart.value;
            const due = this.nodes.taskDue.value;
            
            // --- SPRINT 3.2: Capturar horas ---
            const startTimeEl = document.getElementById('task-start-time');
            const dueTimeEl = document.getElementById('task-due-time');
            const startTime = startTimeEl ? startTimeEl.value : '';
            const dueTime = dueTimeEl ? dueTimeEl.value : '';

            await State.addTask({
                id: State.newId('task'),
                title: title,
                projectId: this.nodes.taskProject.value || null,
                priority: this.nodes.taskPriority.value,
                status: 'pending',
                startDate: start,
                startTime: startTime, // Guardamos la hora
                dueDate: due,
                dueTime: dueTime,     // Guardamos la hora
                baselineStartDate: start, 
                baselineDueDate: due,
                dependencyId: this.nodes.taskDependency.value || null,
                description: this.nodes.taskDesc.value,
                createdAt: new Date().toISOString(),
                timeSpent: 0,
                subtasks: [...State.tempSubtasks]
            });
            
            this.nodes.modalNewTask.classList.add('u-hidden');
            this.nodes.formNewTask.reset();
            this.renderCurrentView();
        });
            

        // --- Modal Editar Tarea ---
        this.nodes.btnCancelEdit.addEventListener('click', () => {
            this.nodes.modalEditTask.classList.add('u-hidden');
            this.nodes.formEditTask.reset();
        });

        this.nodes.formEditTask.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = this.nodes.editTaskId.value;
            const task = State.tasks.find(t => t.id === id);
            if (!task) return;
            
            task.title = this.nodes.editTaskTitle.value.trim();
            task.projectId = this.nodes.editTaskProject.value || null;
            task.priority = this.nodes.editTaskPriority.value;
            task.dependencyId = this.nodes.editTaskDependency.value || null;
            task.startDate = this.nodes.editTaskStart.value;
            task.dueDate = this.nodes.editTaskDue.value;

            const startTimeEl = document.getElementById('edit-task-start-time');
            const dueTimeEl = document.getElementById('edit-task-due-time');
            if(startTimeEl) task.startTime = startTimeEl.value;
            if(dueTimeEl) task.dueTime = dueTimeEl.value;

            task.description = this.nodes.editTaskDesc.value;
            task.subtasks = [...State.tempSubtasks];
            
            await State.saveTask(task);
            this.nodes.modalEditTask.classList.add('u-hidden');
            this.nodes.formEditTask.reset();
            this.renderCurrentView();
        });

        this.nodes.btnAddSubtask.addEventListener('click', () => {
            const title = this.nodes.editSubtaskInput.value.trim();
            if (title) {
                State.tempSubtasks.push({
                    id: State.newId('sub'),
                    title: title,
                    completed: false
                });
                this.nodes.editSubtaskInput.value = '';
                this.renderSubtasksList(this.nodes.editSubtasksList);
            }
        });

        // --- Delegación Global (Body) para Markdown y Eliminar Subtareas ---
        document.body.addEventListener('click', (e) => {
            const btnRemove = e.target.closest('.btn-remove-subtask');
            if (btnRemove) {
                const index = parseInt(btnRemove.dataset.index);
                State.tempSubtasks.splice(index, 1);
                
                if (!this.nodes.modalEditTask.classList.contains('u-hidden')) {
                    this.renderSubtasksList(this.nodes.editSubtasksList);
                } else {
                    this.renderSubtasksList(this.nodes.taskSubtasksList);
                }
            }
            
            const btnMd = e.target.closest('.markdown-toolbar button');
            if (btnMd) {
                const type = btnMd.dataset.md;
                const textarea = btnMd.closest('.form-group').querySelector('textarea');
                if (textarea) this.insertMarkdown(textarea, type);
            }
        });

        // --- Eventos del Tablero (View Container) ---
        // 1. Checkboxes Interactivos
        this.nodes.viewContainer.addEventListener('change', async (e) => {
            if (e.target.classList.contains('chk-subtask')) {
                const taskId = e.target.dataset.taskId;
                const subId = e.target.dataset.subtaskId;
                const task = State.tasks.find(t => t.id === taskId);
                if(!task) return;
                
                const subtask = task.subtasks.find(s => s.id === subId);
                if(subtask) {
                    subtask.completed = e.target.checked;
                    await State.saveTask(task);

                    const label = e.target.closest('.card-subtask-item');
                    if (subtask.completed) {
                        label.classList.add('completed');
                    } else {
                        label.classList.remove('completed');
                    }

                    const card = e.target.closest('.task-card');
                    const completedCount = task.subtasks.filter(s => s.completed).length;
                    const percent = Math.round((completedCount / task.subtasks.length) * 100);
                    
                    const progressFill = card.querySelector('.progress-fill');
                    const progressText = card.querySelector('.progress-text-percent');
                    if (progressFill) progressFill.style.width = `${percent}%`;
                    if (progressText) progressText.innerText = `${percent}%`;
                }
            }
        });

        // 2. Clics en Botones de Tarjetas
        this.nodes.viewContainer.addEventListener('click', async (e) => {
            const btnMyDay = e.target.closest('.btn-myday');
            if (btnMyDay) {
                await State.toggleTaskToday(btnMyDay.dataset.id);
                this.renderCurrentView();
                return;
            }
            
            const btnFocus = e.target.closest('.btn-focus-task');
            if (btnFocus) {
                this.openDeepWork(btnFocus.dataset.id);
                return;
            }
            
            const btnTimer = e.target.closest('.btn-timer');
            if (btnTimer) {
                this.toggleCardTimer(btnTimer.dataset.id, btnTimer);
                return;
            }
            
            const btnEdit = e.target.closest('.btn-edit-task');
            if (btnEdit) {
                this.openEditModal(btnEdit.dataset.id);
                return;
            }
        });

        // --- Eventos Deep Work HUD ---
        if(this.nodes.btnDwStart) {
            this.nodes.btnDwStart.addEventListener('click', () => {
                State.dwState = 'focus';
                this.startDwTimer();
            });
        }
        
        if(this.nodes.btnDwResume) {
            this.nodes.btnDwResume.addEventListener('click', () => {
                State.dwState = State.dwState === 'paused' ? 'focus' : 'break';
                this.startDwTimer();
            });
        }
        
        if(this.nodes.btnDwPause) {
            this.nodes.btnDwPause.addEventListener('click', () => {
                if (State.dwTimer) { 
                    clearInterval(State.dwTimer); 
                    State.dwTimer = null; 
                }
                if (State.dwState === 'focus' && State.dwTaskId) {
                    State.saveTaskSilently(State.dwTaskId);
                }
                State.dwState = State.dwState === 'focus' ? 'paused' : 'break-paused';
                this.updateDwUI();
            });
        }
        
        if(this.nodes.btnDwBreak) {
            this.nodes.btnDwBreak.addEventListener('click', () => {
                if (State.dwTimer) clearInterval(State.dwTimer);
                if (State.dwTaskId) State.saveTaskSilently(State.dwTaskId);
                State.dwState = 'break';
                State.dwTotalTime = 5 * 60;
                State.dwTimeLeft = State.dwTotalTime;
                this.startDwTimer();
            });
        }
        
        if(this.nodes.btnDwBackFocus) {
            this.nodes.btnDwBackFocus.addEventListener('click', () => {
                if (State.dwTimer) clearInterval(State.dwTimer);
                State.dwState = 'focus';
                State.dwTotalTime = 25 * 60;
                State.dwTimeLeft = State.dwTotalTime;
                this.startDwTimer();
            });
        }
        
        const btnCloseDw = document.getElementById('btn-close-dw');
        if(btnCloseDw) {
            btnCloseDw.addEventListener('click', () => {
                if (State.dwTimer) { 
                    clearInterval(State.dwTimer); 
                    State.dwTimer = null; 
                }
                if (State.dwTaskId) State.saveTaskSilently(State.dwTaskId);
                this.nodes.dwModal.classList.add('u-hidden');
                this.renderCurrentView();
            });
        }

        // --- SPRINT 6: COMMAND PALETTE (CTRL + K) ---
        const cmdOverlay = document.getElementById('command-palette-overlay');
        const cmdInput = document.getElementById('cmd-input');
        const cmdResults = document.getElementById('cmd-results');

        // 1. Escuchar el Atajo Global
        document.addEventListener('keydown', (e) => {
            // Cmd + K (Mac) o Ctrl + K (Windows)
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                cmdOverlay.classList.remove('u-hidden');
                cmdInput.value = '';
                cmdResults.innerHTML = '<li class="cmd-item" style="opacity:0.5;">Escribe algo para buscar...</li>';
                setTimeout(() => cmdInput.focus(), 50);
            }
            // Cerrar con Escape
            if (e.key === 'Escape' && !cmdOverlay.classList.contains('u-hidden')) {
                cmdOverlay.classList.add('u-hidden');
            }
        });

        // 2. Motor de Búsqueda
        if (cmdInput && cmdResults) {
            cmdInput.addEventListener('input', (e) => {
                const val = e.target.value.toLowerCase();
                cmdResults.innerHTML = '';
                
                if (!val) {
                    cmdResults.innerHTML = '<li class="cmd-item" style="opacity:0.5;">Escribe algo para buscar...</li>';
                    return;
                }

                // A. MODO COMANDO (Navegación si empieza con ">")
                if (val.startsWith('>')) {
                    const search = val.replace('>', '').trim();
                    const views = [
                        { id: 'kanban', name: 'Tablero Kanban', icon: '📊' },
                        { id: 'list', name: 'Lista Densa', icon: '📑' },
                        { id: 'myday', name: 'Mi Día', icon: '☀️' },
                        { id: 'gantt', name: 'Gantt Global', icon: '🗓️' },
                        { id: 'calendar', name: 'Calendario Universal', icon: '📅' },
                        { id: 'graph', name: 'Grafo de Conocimiento', icon: '🌌' }
                    ];
                    
                    const filteredViews = views.filter(v => v.name.toLowerCase().includes(search));
                    filteredViews.forEach(v => {
                        cmdResults.innerHTML += `<li class="cmd-item" data-type="view" data-id="${v.id}">${v.icon} Ir a vista: <strong style="color:var(--primary);">${v.name}</strong></li>`;
                    });
                    if(filteredViews.length === 0) cmdResults.innerHTML = '<li class="cmd-item" style="opacity:0.5;">Vista no encontrada...</li>';
                } 
                // B. MODO BÚSQUEDA DE TAREAS
                else {
                    const tasks = State.tasks.filter(t => !t.deleted && (t.title.toLowerCase().includes(val) || t.id.toLowerCase().includes(val))).slice(0, 8); // Máximo 8 resultados
                    
                    tasks.forEach(t => {
                        const shortId = `TSK-${t.id.split('_')[1].slice(-4).toUpperCase()}`;
                        const statusIcon = t.status === 'completed' ? '✅' : '🎯';
                        cmdResults.innerHTML += `<li class="cmd-item" data-type="task" data-id="${t.id}">${statusIcon} <span class="task-id-badge">${shortId}</span> ${t.title}</li>`;
                    });
                    if(tasks.length === 0) cmdResults.innerHTML = '<li class="cmd-item" style="opacity:0.5;">No se encontraron tareas...</li>';
                }
            });

            // 3. Ejecutar la acción al hacer clic
            cmdResults.addEventListener('click', (e) => {
                const item = e.target.closest('.cmd-item');
                if (!item || !item.dataset.id) return;
                
                if (item.dataset.type === 'view') {
                    // Viajar a otra vista
                    State.currentView = item.dataset.id;
                    State.activeProjectId = null;
                    
                    // Actualizar el menú visualmente
                    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
                    const nav = document.querySelector(`.nav-item[data-view="${item.dataset.id}"]`);
                    if(nav) nav.classList.add('active');
                    
                    this.renderCurrentView();
                } else if (item.dataset.type === 'task') {
                    // Abrir editor de tarea
                    this.openEditModal(item.dataset.id);
                }
                
                cmdOverlay.classList.add('u-hidden');
            });
        }

        // --- SPRINT 7.2: CENTRO DE DATOS E IMPORTACIÓN/EXPORTACIÓN ---
        const btnOpenConfig = document.getElementById('btn-open-config');
        const dataModal = document.getElementById('data-modal-overlay');
        const btnCloseData = document.getElementById('btn-close-data');
        
        // Elementos de Exportación
        const btnExportJson = document.getElementById('btn-export-json');
        const btnExportCsv = document.getElementById('btn-export-csv');
        const btnExportXml = document.getElementById('btn-export-xml');
        
        // Elementos de Importación
        const dropzone = document.getElementById('import-dropzone');
        const fileImport = document.getElementById('file-import');

        if (btnOpenConfig && dataModal) {
            btnOpenConfig.addEventListener('click', () => dataModal.classList.remove('u-hidden'));
            btnCloseData.addEventListener('click', () => dataModal.classList.add('u-hidden'));

            // FUNCIÓN MAESTRA DE DESCARGA
            const downloadFile = (content, filename, mimeType) => {
                const blob = new Blob([content], { type: mimeType });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                a.click();
                URL.revokeObjectURL(url);
            };

            // 1. Exportar JSON (Maestro)
            btnExportJson.addEventListener('click', () => {
                const data = { tasks: State.tasks, projects: State.projects, exportDate: new Date().toISOString() };
                downloadFile(JSON.stringify(data, null, 2), `TaskFlow_Master_${Date.now()}.json`, 'application/json');
            });

            // 2. Exportar CSV (Para Reportes/Excel)
            btnExportCsv.addEventListener('click', () => {
                const headers = ['ID', 'Titulo', 'Estado', 'Prioridad', 'Fecha Vencimiento', 'Tiempo Invertido (Segundos)'];
                const rows = State.tasks.map(t => [
                    t.id,
                    `"${t.title.replace(/"/g, '""')}"`, // Escapar comillas para Excel
                    t.status,
                    t.priority,
                    t.dueDate || 'N/A',
                    t.timeSpent || 0
                ]);
                const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
                downloadFile('\uFEFF' + csvContent, `TaskFlow_Report_${Date.now()}.csv`, 'text/csv;charset=utf-8;');
            });

            // 3. Exportar XML (Para Sistemas Legacy)
            btnExportXml.addEventListener('click', () => {
                let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<TaskFlowDatabase>\n  <ExportDate>${new Date().toISOString()}</ExportDate>\n  <Tasks>\n`;
                State.tasks.forEach(t => {
                    xml += `    <Task id="${t.id}">\n      <Title>${t.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</Title>\n      <Status>${t.status}</Status>\n      <Priority>${t.priority}</Priority>\n    </Task>\n`;
                });
                xml += `  </Tasks>\n</TaskFlowDatabase>`;
                downloadFile(xml, `TaskFlow_Legacy_${Date.now()}.xml`, 'application/xml');
            });

            // LÓGICA DE IMPORTACIÓN (Drag & Drop + Clic)
            dropzone.addEventListener('click', () => fileImport.click());
            
            dropzone.addEventListener('dragover', (e) => {
                e.preventDefault();
                dropzone.classList.add('dragover');
            });
            
            dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
            
            dropzone.addEventListener('drop', (e) => {
                e.preventDefault();
                dropzone.classList.remove('dragover');
                if (e.dataTransfer.files.length) processImportFile(e.dataTransfer.files[0]);
            });

            fileImport.addEventListener('change', (e) => {
                if (e.target.files.length) processImportFile(e.target.files[0]);
            });

            const processImportFile = async (file) => {
                if (!file.name.toLowerCase().endsWith('.json')) {
                    alert('Por seguridad, solo se admiten archivos JSON maestros para la restauración.');
                    return;
                }
                try {
                    const importedData = JSON.parse(await file.text());
                    if (!importedData.tasks || !Array.isArray(importedData.tasks)) throw new Error('Estructura JSON inválida.');
                    if (importedData.projects && !Array.isArray(importedData.projects)) throw new Error('Estructura JSON inválida.');

                    // Reemplaza los datos en IndexedDB y en memoria
                    await State.replaceAll(importedData.tasks, importedData.projects || []);

                    alert('¡Base de datos restaurada con éxito! La aplicación se recargará para aplicar los cambios.');
                    window.location.reload(); // Recargar para limpiar la memoria y redibujar todo
                } catch (err) {
                    alert('Error al leer el archivo. Asegúrate de que sea un respaldo generado por esta aplicación.');
                    console.error(err);
                } finally {
                    fileImport.value = ''; // permite re-importar el mismo archivo
                }
            };
        }
    },

    // ==========================================
    // RENDERIZADO GENERAL Y LÓGICA DE UI
    // ==========================================
    updateActiveNav(el) {
        document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
        el.classList.add('active');
    },

    openEditModal(taskId) {
        const task = State.tasks.find(t => t.id === taskId);
        if (!task) return;
        
        this.nodes.editTaskId.value = task.id;
        this.nodes.editTaskTitle.value = task.title;
        this.nodes.editTaskPriority.value = task.priority || 'medium';
        this.nodes.editTaskStart.value = task.startDate || '';
        this.nodes.editTaskDue.value = task.dueDate || '';

        const startTimeEl = document.getElementById('edit-task-start-time');
        const dueTimeEl = document.getElementById('edit-task-due-time');
        if(startTimeEl) startTimeEl.value = task.startTime || '';
        if(dueTimeEl) dueTimeEl.value = task.dueTime || '';

        this.nodes.editTaskDesc.value = task.description || '';
        
        this.nodes.editTaskProject.innerHTML = '<option value="">Ninguno</option>';
        State.projects.forEach(p => {
            const selected = task.projectId === p.id ? 'selected' : '';
            this.nodes.editTaskProject.innerHTML += `<option value="${p.id}" ${selected}>${p.name}</option>`;
        });

        this.nodes.editTaskDependency.innerHTML = '<option value="">Sin bloqueos</option>';
        State.tasks.filter(t => t.id !== task.id && t.status !== 'completed' && !t.deleted).forEach(t => {
            const selected = task.dependencyId === t.id ? 'selected' : '';
            this.nodes.editTaskDependency.innerHTML += `<option value="${t.id}" ${selected}>${t.title}</option>`;
        });

        State.tempSubtasks = task.subtasks ? JSON.parse(JSON.stringify(task.subtasks)) : [];
        this.renderSubtasksList(this.nodes.editSubtasksList);
        
        this.nodes.modalEditTask.classList.remove('u-hidden');
    },

    renderSubtasksList(listElement) {
        listElement.innerHTML = '';
        State.tempSubtasks.forEach((sub, index) => {
            const li = document.createElement('li');
            li.className = 'subtask-modal-item';
            li.innerHTML = `
                <span contenteditable="true" class="editable-subtask" data-index="${index}">${sub.title}</span>
                <button type="button" class="btn-remove-subtask" data-index="${index}" title="Eliminar">✖</button>
            `;
            listElement.appendChild(li);
        });

        // Guardado de edición en vivo (al quitar el foco)
        listElement.querySelectorAll('.editable-subtask').forEach(span => {
            span.addEventListener('blur', (e) => {
                const idx = e.target.dataset.index;
                State.tempSubtasks[idx].title = e.target.innerText.trim();
            });
        });
    },

    toggleCardTimer(id, btn) {
        const task = State.tasks.find(t => t.id === id);
        if (!task) return;
        const widget = btn.closest('.timer-widget');
        
        if (State.activeTimers[id]) {
            clearInterval(State.activeTimers[id]);
            delete State.activeTimers[id];
            State.saveTaskSilently(id);
            btn.innerHTML = "▶️";
            btn.classList.replace('pause', 'play');
            if (widget) widget.classList.remove('running');
        } else {
            State.activeTimers[id] = setInterval(() => {
                // Se busca la tarea en cada tick: State puede haber reemplazado el objeto (reordenar, etc.)
                const current = State.tasks.find(t => t.id === id);
                if (!current) { clearInterval(State.activeTimers[id]); delete State.activeTimers[id]; return; }
                current.timeSpent = (current.timeSpent || 0) + 1;
                const td = document.getElementById(`timer-val-${id}`);
                if (td) td.innerText = this.formatTime(current.timeSpent);
                if (current.timeSpent % 5 === 0) State.saveTaskSilently(id);
            }, 1000);
            btn.innerHTML = "⏸️";
            btn.classList.replace('play', 'pause');
            if (widget) widget.classList.add('running');
        }
    },

    setProgressRing(percent) {
        if (!this.nodes.dwCircle) return;
        const radius = this.nodes.dwCircle.r.baseVal.value;
        const circumference = radius * 2 * Math.PI;
        this.nodes.dwCircle.style.strokeDasharray = `${circumference} ${circumference}`;
        this.nodes.dwCircle.style.strokeDashoffset = circumference - percent / 100 * circumference;
    },

    updateDwUI() {
        this.nodes.dwTimerDisplay.innerText = this.formatTime(State.dwTimeLeft);
        this.setProgressRing((State.dwTimeLeft / State.dwTotalTime) * 100);
        this.nodes.dwSessionCount.innerText = `Sesión ${State.dwSessionsCompleted + 1}/4`;
        
        if (State.dwState === 'focus' || State.dwState === 'break') {
            this.nodes.btnDwStart.classList.add('u-hidden');
            this.nodes.btnDwResume.classList.add('u-hidden');
            this.nodes.btnDwPause.classList.remove('u-hidden');
        } else if (State.dwState === 'idle') {
            this.nodes.btnDwStart.classList.remove('u-hidden');
            this.nodes.btnDwPause.classList.add('u-hidden');
            this.nodes.btnDwResume.classList.add('u-hidden');
        } else {
            this.nodes.btnDwStart.classList.add('u-hidden');
            this.nodes.btnDwPause.classList.add('u-hidden');
            this.nodes.btnDwResume.classList.remove('u-hidden');
        }
        
        if (State.dwState === 'break' || State.dwState === 'break-paused') {
            this.nodes.btnDwBackFocus.classList.remove('u-hidden');
            this.nodes.btnDwBreak.classList.add('u-hidden');
            this.nodes.dwStatus.innerText = "DESCANSO (5m)";
            this.nodes.dwStatus.style.color = "var(--color-success)";
            this.nodes.dwCircle.style.stroke = "var(--color-success)";
        } else {
            this.nodes.btnDwBackFocus.classList.add('u-hidden');
            this.nodes.btnDwBreak.classList.remove('u-hidden');
            this.nodes.dwStatus.innerText = "MODO ENFOQUE (25m)";
            this.nodes.dwStatus.style.color = "var(--focus-ring)";
            this.nodes.dwCircle.style.stroke = "var(--focus-ring)";
        }
    },

    openDeepWork(taskId) {
        const task = State.tasks.find(t => t.id === taskId);
        if(!task) return;
        
        if (State.dwTimer) {
            clearInterval(State.dwTimer);
            State.dwTimer = null;
        }
        
        State.dwTaskId = task.id;
        State.dwState = 'idle';
        State.dwTotalTime = 25 * 60;
        State.dwTimeLeft = State.dwTotalTime;
        State.dwSessionsCompleted = 0;
        
        this.nodes.dwTitle.innerText = task.title;
        this.updateDwUI();
        this.nodes.dwModal.classList.remove('u-hidden');
    },

    startDwTimer() {
        this.updateDwUI();
        if (State.dwTimer) clearInterval(State.dwTimer);
        
        State.dwTimer = setInterval(() => {
            State.dwTimeLeft--;
            this.updateDwUI();
            
            if (State.dwState === 'focus' && State.dwTaskId) {
                const t = State.tasks.find(x => x.id === State.dwTaskId);
                if (t) {
                    t.timeSpent = (t.timeSpent || 0) + 1;
                    if(t.timeSpent % 5 === 0) State.saveTaskSilently(t.id);
                }
            }
            
            if (State.dwTimeLeft <= 0) {
                clearInterval(State.dwTimer);
                State.dwTimer = null;
                if (State.dwState === 'focus') {
                    State.dwSessionsCompleted++;
                    if(State.dwTaskId) State.saveTaskSilently(State.dwTaskId);
                    this.triggerMissionPassed();
                } else {
                    State.dwState = 'break-paused';
                    alert("¡Descanso terminado!");
                    this.updateDwUI();
                }
            }
        }, 1000);
    },

    triggerMissionPassed() {
        const overlay = document.createElement('div');
        overlay.id = 'mission-passed-overlay';
        overlay.innerHTML = `
            <div class="mp-flash"></div>
            <div class="mp-content">
                <h1 class="mp-title">MISSION PASSED</h1>
                <p class="mp-subtitle">RESPECT +</p>
                <p class="mp-stats">POWER LEVEL UP &nbsp;|&nbsp; +25 MIN XP</p>
                <button id="btn-mp-continue" class="btn-primary" style="margin-top:40px; font-family:'Space Mono', monospace; font-size: 1.2rem; padding: 15px 40px; border:none; cursor:pointer; background:var(--focus-ring); color:white; border-radius:30px;">CONTINUE</button>
            </div>
        `;
        document.body.appendChild(overlay);
        
        const style = document.createElement('style');
        style.id = 'mp-styles';
        style.innerHTML = `
            #mission-passed-overlay { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.85); z-index: 9999; display: flex; justify-content: center; align-items: center; flex-direction: column; overflow: hidden; animation: slowMoBg 3s ease-out forwards; }
            .mp-flash { position: absolute; top:0; left:0; width:100%; height:100%; background: #fff; z-index: 10000; pointer-events: none; animation: kiFlash 1.2s ease-out forwards; }
            .mp-content { text-align: center; z-index: 10001; transform: scale(1.5); opacity: 0; animation: stampIn 0.8s cubic-bezier(0.1, 0.9, 0.2, 1) 0.8s forwards; }
            .mp-title { font-family: 'Arial Black', Impact, sans-serif; font-size: clamp(3rem, 8vw, 6rem); color: #ffcc00; -webkit-text-stroke: 2px #000; text-shadow: 5px 5px 0px #000, 0 0 30px rgba(255, 204, 0, 0.4); margin: 0; letter-spacing: 3px; }
            .mp-subtitle { font-family: 'Arial Black', Impact, sans-serif; font-size: clamp(1.5rem, 4vw, 3rem); color: #fff; margin: 15px 0 5px 0; text-shadow: 3px 3px 0px #000; letter-spacing: 2px; }
            .mp-stats { font-family: 'Space Mono', monospace; font-weight: bold; font-size: 1.1rem; color: #00ff9f; letter-spacing: 1px; text-shadow: 0 0 10px rgba(0, 255, 159, 0.5); }
            @keyframes kiFlash { 0% { opacity: 1; } 100% { opacity: 0; visibility: hidden; } }
            @keyframes slowMoBg { 0% { backdrop-filter: blur(0px); } 100% { backdrop-filter: blur(15px); } }
            @keyframes stampIn { 0% { transform: scale(2); opacity: 0; filter: blur(10px); } 100% { transform: scale(1); opacity: 1; filter: blur(0); } }
            .pixel-particle { position: absolute; width: 12px; height: 12px; z-index: 10000; box-shadow: 2px 2px 0 #000; }
        `;
        document.head.appendChild(style);
        
        for(let i=0; i<50; i++) {
            const p = document.createElement('div');
            p.className = 'pixel-particle';
            const colors = ['#ffcc00', '#00ff9f', '#00d4ff', '#ff003c', '#ffffff'];
            p.style.background = colors[Math.floor(Math.random() * colors.length)];
            p.style.left = '50%';
            p.style.top = '50%';
            const angle = Math.random() * Math.PI * 2;
            const velocity = 150 + Math.random() * 500;
            const tx = Math.cos(angle) * velocity;
            const ty = Math.sin(angle) * velocity - 250; 
            p.animate([
                { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
                { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0)`, opacity: 0 }
            ], { duration: 1500 + Math.random() * 1000, easing: 'cubic-bezier(0.25, 1, 0.5, 1)', fill: 'forwards', delay: 800 });
            overlay.appendChild(p);
        }
        
        document.getElementById('btn-mp-continue').addEventListener('click', () => {
            overlay.remove();
            style.remove();
            State.dwState = 'paused';
            this.updateDwUI();
        });
    },

    renderProjects() {
        this.nodes.navProjects.innerHTML = '';
        if (State.projects.length === 0) {
            this.nodes.navProjects.innerHTML = `<li class="nav-item" style="opacity: 0.5; cursor: default;">Sin proyectos aún</li>`;
            return;
        }
        
        State.projects.forEach(project => {
            const li = document.createElement('li');
            li.className = `nav-item project-item ${State.activeProjectId === project.id ? 'active' : ''}`;
            li.dataset.id = project.id;
            li.innerHTML = `<span class="project-color" style="background: ${project.color}; box-shadow: 0 0 8px ${project.color}80;"></span>${project.name}`;
            this.nodes.navProjects.appendChild(li);
        });
    },

    // Tabla vista -> título y renderizador
    VIEWS: {
        dashboard: { title: 'Centro de Mando',        render: 'renderDashboard' },
        kanban:    { title: 'Tablero Kanban',         render: 'renderKanban' },
        list:      { title: 'Lista Densa',            render: 'renderList' },
        myday:     { title: 'Mi Día',                 render: 'renderMyDay' },
        gantt:     { title: 'Gantt Global',           render: 'renderGantt' },
        calendar:  { title: 'Calendario Universal',   render: 'renderCalendar' },
        graph:     { title: 'Grafo de Conocimiento',  render: 'renderGraph' }
    },

    renderCurrentView() {
        const view = this.VIEWS[State.currentView];

        if (State.activeProjectId) {
            const project = State.projects.find(p => p.id === State.activeProjectId);
            this.nodes.viewTitle.innerText = project ? project.name : "Proyecto";
            this.nodes.viewSubtitle.innerText = `Tareas de este proyecto · ${view ? view.title : ''}`;
        } else {
            this.nodes.viewTitle.innerText = view ? view.title : 'Vista';
            this.nodes.viewSubtitle.innerText = State.currentView === 'myday' ? "Tu foco para hoy" : "Vista general de tus tareas";
        }

        if (view && typeof this[view.render] === 'function') {
            this[view.render]();
        } else {
            this.nodes.viewContainer.innerHTML = `<div class="empty-state-view"><p>Vista en construcción.</p></div>`;
        }
    },

    // ==========================================
    // SPRINT 3.1: MOTOR DE CALENDARIO Y TELEMETRÍA
    // ==========================================
    renderCalendar() {
        const tasks = State.getFilteredTasks();
        
        // 1. GENERADOR DEL HEATMAP (Últimos 90 días)
        const today = new Date();
        today.setHours(0,0,0,0);
        const heatmapDays = 90;
        let heatmapHtml = '';
        
        // Bucle temporal desde hace 90 días hasta hoy
        for (let i = heatmapDays; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            
            // Fecha local (evita saltos de día por UTC)
            const dateStr = this.toLocalISODate(d);

            // Rastrear la base de datos buscando tareas completadas en esa fecha local exacta
            const completedToday = tasks.filter(t => this.isCompletedOn(t, dateStr)).length;
            
            // Calcular intensidad lumínica (0 = apagado, 4 = neón máximo)
            let level = 0;
            if (completedToday === 1) level = 1;
            else if (completedToday === 2) level = 2;
            else if (completedToday === 3) level = 3;
            else if (completedToday > 3) level = 4;
            
            // Formatear fecha legible para el Tooltip
            const prettyDate = d.toLocaleDateString('es-ES', { weekday: 'short', month: 'short', day: 'numeric' });
            const title = `${prettyDate}: ${completedToday} tareas superadas`;
            
            heatmapHtml += `<div class="heatmap-cell" data-level="${level}" title="${title}"></div>`;
        }

        // 2. GENERADOR DE LA AGENDA (Radar de próximos 15 vencimientos)
        const upcomingTasks = tasks
            .filter(t => t.status !== 'completed' && t.dueDate)
            .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
            .slice(0, 15);
            
        let agendaHtml = upcomingTasks.length > 0 ? '' : '<p style="color:var(--text-muted); font-size:0.85rem; margin-top: 15px;">Mesa limpia. No hay tareas urgentes próximas.</p>';
        
        upcomingTasks.forEach(t => {
            // Si tiene hora, la mostramos con un badge elegante
            const timeHtml = t.dueTime ? `<span style="background: rgba(239, 68, 68, 0.1); color: #ef4444; padding: 2px 6px; border-radius: 4px; font-size: 0.65rem; margin-left: 8px; font-family: monospace;">⏱️ ${t.dueTime}</span>` : '';
            
            agendaHtml += `
                <div class="agenda-item">
                    <div class="agenda-date">${t.dueDate.substring(5)}</div>
                    <div class="agenda-title" style="display:flex; align-items:center; flex-wrap:wrap;">
                        ${t.title} ${timeHtml}
                    </div>
                </div>
            `;
        });

        // 3. INYECCIÓN EN EL DOM
        this.nodes.viewContainer.innerHTML = `
            <div class="calendar-view-layout">
                <div class="heatmap-panel">
                    <h3 style="font-weight:800; font-size: 1.4rem; color: var(--text-main);">🔥 Matriz de Productividad</h3>
                    <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 20px;">Tus tareas completadas en los últimos 90 días. Mantén la racha encendida.</p>
                    <div class="heatmap-grid">
                        ${heatmapHtml}
                    </div>
                </div>
                <div class="agenda-panel">
                    <h3 style="font-weight:800; font-size: 1.2rem; margin-bottom: 5px; color: var(--text-main);">📅 Radar de Vencimientos</h3>
                    <div class="custom-scroll" style="flex: 1; overflow-y: auto; padding-right: 10px; margin-top: 15px;">
                        ${agendaHtml}
                    </div>
                </div>
            </div>
        `;
    },

    // ==========================================
    // SPRINT 5.1: KNOWLEDGE GRAPH 2D (FIX & DAZZLE)
    // ==========================================
    renderGraph() {
        const tasks = State.getFilteredTasks().filter(t => t.status !== 'completed');
        if (tasks.length === 0) {
            this.nodes.viewContainer.innerHTML = `<div class="empty-state-view"><p>No hay tareas activas para mapear.</p></div>`;
            return;
        }

        // Nuevo fondo inmersivo
        this.nodes.viewContainer.innerHTML = `
            <div class="graph-wrapper" id="graph-wrapper" style="background: radial-gradient(circle at center, rgba(0, 163, 255, 0.08) 0%, transparent 80%);">
                <div class="graph-canvas" id="graph-canvas" style="transform: translate(0px, 0px);">
                    <svg id="graph-lines" style="position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; z-index:1; overflow:visible;"></svg>
                    <div id="graph-nodes" style="position:absolute; top:0; left:0; width:100%; height:100%; z-index:2;"></div>
                </div>
            </div>
        `;

        const canvas = document.getElementById('graph-canvas');
        const svgLines = document.getElementById('graph-lines');
        const nodesContainer = document.getElementById('graph-nodes');

        // FIX: Si el contenedor mide 0, forzamos un centro virtual de 1000px
        const rect = this.nodes.viewContainer.getBoundingClientRect();
        const centerX = rect.width > 0 ? rect.width / 2 : 1000;
        const centerY = rect.height > 0 ? rect.height / 2 : 500;

        const nodePositions = {};
        let xOffset = 0;
        let yLayer = 0;

        tasks.forEach((task, index) => {
            let x, y;
            if (task.dependencyId && nodePositions[task.dependencyId]) {
                const parentPos = nodePositions[task.dependencyId];
                x = parentPos.x + (Math.random() * 200 - 100); 
                y = parentPos.y + 160; 
            } else {
                x = centerX + (xOffset * 250) - 300;
                y = centerY - 200 + (yLayer * 120);
                xOffset++;
                if (xOffset > 3) { xOffset = 0; yLayer++; }
            }
            
            // Failsafe matemático por si algo falla
            if (isNaN(x) || isNaN(y)) { x = centerX; y = centerY; }

            const color = State.projects.find(p => p.id === task.projectId)?.color || '#00a3ff';
            nodePositions[task.id] = { x, y, title: task.title, color: color };

            const nodeEl = document.createElement('div');
            nodeEl.className = 'graph-node';
            nodeEl.style.left = `${x}px`;
            nodeEl.style.top = `${y}px`;
            nodeEl.style.boxShadow = `0 0 20px ${color}40`;
            nodeEl.style.borderLeft = `4px solid ${color}`;
            nodeEl.innerText = task.title;
            
            // Animación de entrada en cascada (Dazzle effect)
            nodeEl.animate([
                { opacity: 0, transform: 'translate(-50%, -50%) scale(0.5) translateY(20px)' },
                { opacity: 1, transform: 'translate(-50%, -50%) scale(1) translateY(0)' }
            ], { 
                duration: 500, 
                delay: index * 60, // Efecto dominó
                easing: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)', 
                fill: 'forwards' 
            });

            nodesContainer.appendChild(nodeEl);
        });

        // 2. Renderizar Conexiones animadas
        setTimeout(() => { // Esperamos un frame para que los nodos existan
            tasks.forEach(task => {
                if (task.dependencyId && nodePositions[task.dependencyId] && nodePositions[task.id]) {
                    const start = nodePositions[task.dependencyId];
                    const end = nodePositions[task.id];
                    
                    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
                    const d = `M ${start.x} ${start.y} C ${start.x} ${start.y + 70}, ${end.x} ${end.y - 70}, ${end.x} ${end.y}`;
                    
                    path.setAttribute("d", d);
                    path.setAttribute("class", "graph-connection");
                    path.setAttribute("stroke", end.color);
                    
                    // Animación de dibujado del láser (SVG Line Drawing)
                    const pathLength = 1000; // Valor alto seguro
                    path.style.strokeDasharray = pathLength;
                    path.style.strokeDashoffset = pathLength;
                    
                    path.animate([
                        { strokeDashoffset: pathLength },
                        { strokeDashoffset: 0 }
                    ], { 
                        duration: 1200, 
                        easing: 'ease-in-out', 
                        fill: 'forwards' 
                    });
                    
                    svgLines.appendChild(path);
                }
            });
        }, 100);

        // Habilitar Drag & Pan (Mover el lienzo)
        let isDragging = false, startX, startY, currentTransX = 0, currentTransY = 0;
        
        canvas.addEventListener('mousedown', (e) => {
            if(e.target.closest('.graph-node')) return; // No mover si tocamos un nodo
            isDragging = true;
            startX = e.clientX - currentTransX;
            startY = e.clientY - currentTransY;
            canvas.style.transition = 'none';
        });

        window.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            currentTransX = e.clientX - startX;
            currentTransY = e.clientY - startY;
            canvas.style.transform = `translate(${currentTransX}px, ${currentTransY}px)`;
        });

        window.addEventListener('mouseup', () => {
            isDragging = false;
            canvas.style.transition = 'transform 0.3s ease-out';
        });
    },

    getDragAfterElement(container, y) {
        const draggableElements = [...container.querySelectorAll('.task-card:not(.dragging)')];
        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;
            if (offset < 0 && offset > closest.offset) return { offset: offset, element: child };
            else return closest;
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    },

    // ==========================================
    // RENDERIZADO DEL KANBAN
    // ==========================================
    renderKanban() {
        const tasks = State.getFilteredTasks().sort((a, b) => (a.order || 0) - (b.order || 0));
        
        // --- SPRINT 4.1: ANÁLISIS DE WIP (Work In Progress) ---
        const inProgressCount = tasks.filter(t => t.status === 'in-progress').length;
        const wipLimit = 3; // Límite cognitivo recomendado
        
        let wipClass = '';
        let wipBanner = '';
        let countDisplay = `${inProgressCount}`;
        
        if (inProgressCount > wipLimit) {
            wipClass = 'wip-limit-reached';
            wipBanner = `<div class="wip-warning-banner">⚠️ LÍMITE WIP EXCEDIDO (${inProgressCount}/${wipLimit})<br>Riesgo de Burnout Detectado</div>`;
            countDisplay = `<span style="color:#ef4444;">${inProgressCount} / ${wipLimit}</span>`;
        } else {
            countDisplay = `${inProgressCount} / ${wipLimit}`;
        }
        // ------------------------------------------------------

        this.nodes.viewContainer.innerHTML = `
            <div class="kanban-board">
                <div class="kanban-column" data-status="pending">
                    <h3>Pendientes (${tasks.filter(t => t.status === 'pending').length})</h3>
                    <div class="task-list custom-scroll" id="col-pending"></div>
                </div>
                <div class="kanban-column ${wipClass}" data-status="in-progress">
                    <h3>En Progreso (${countDisplay})</h3>
                    ${wipBanner}
                    <div class="task-list custom-scroll" id="col-progress"></div>
                </div>
                <div class="kanban-column" data-status="completed">
                    <h3>Completadas (${tasks.filter(t => t.status === 'completed').length})</h3>
                    <div class="task-list custom-scroll" id="col-completed"></div>
                </div>
            </div>
        `;

        tasks.forEach(task => {
            const card = document.createElement('div');
            card.className = 'task-card';
            card.dataset.id = task.id;
            
            let isBlocked = false;
            let blockHtml = '';
            
            if (task.dependencyId) {
                const depTask = State.tasks.find(t => t.id === task.dependencyId);
                if (depTask && depTask.status !== 'completed') {
                    isBlocked = true;
                    blockHtml = `<div style="font-size: 0.75rem; color: #ef4444; margin-bottom: 8px; font-weight: 800; background: rgba(239, 68, 68, 0.1); padding: 4px 8px; border-radius: 4px; display: inline-block;">🔒 Bloqueada por: ${depTask.title}</div>`;
                    card.style.borderLeft = '4px dashed #ef4444';
                    card.style.opacity = '0.6';
                }
            }

            card.setAttribute('draggable', isBlocked ? 'false' : 'true'); 
            const myDayText = task.isForToday ? '☀️ Quitar' : '🌤️ Mi Día';
            const myDayClass = task.isForToday ? 'active-myday' : '';
            
            // --- SPRINT 2.3: GENERADOR DE IDENTIDAD (SHORT ID) ---
            // Tomamos los últimos 4 caracteres del ID único de la base de datos
            const shortCode = task.id.split('_')[1].slice(-4).toUpperCase();
            const shortId = `TSK-${shortCode}`;
            // -----------------------------------------------------

            let projectBadge = '';
            if (task.projectId) {
                const proj = State.projects.find(p => p.id === task.projectId);
                if (proj) {
                    if (!isBlocked) card.style.borderLeft = `4px solid ${proj.color}`;
                    projectBadge = `<span style="color: ${proj.color}; font-weight:bold;">${proj.name}</span> • `;
                }
            }

            let checklistHtml = '';
            if (task.subtasks && task.subtasks.length > 0) {
                const completedCount = task.subtasks.filter(s => s.completed).length;
                const totalCount = task.subtasks.length;
                const percent = Math.round((completedCount / totalCount) * 100);
                
                let itemsHtml = `<div class="card-checklist-items">`;
                task.subtasks.forEach(sub => {
                    itemsHtml += `
                        <label class="card-subtask-item ${sub.completed ? 'completed' : ''}">
                            <input type="checkbox" class="chk-subtask" data-task-id="${task.id}" data-subtask-id="${sub.id}" ${sub.completed ? 'checked' : ''}>
                            <span class="subtask-text">${sub.title}</span>
                        </label>
                    `;
                });
                itemsHtml += `</div>`;

                checklistHtml = `
                    <div style="margin-top: 15px; border-top: 1px dashed rgba(255,255,255,0.1); padding-top: 10px;">
                        <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:var(--text-muted); margin-bottom:6px; font-weight:bold;">
                            <span>Checklist</span> <span class="progress-text-percent">${percent}%</span>
                        </div>
                        <div style="width:100%; height:6px; background:rgba(255,255,255,0.05); border-radius:3px; overflow:hidden;">
                            <div class="progress-fill" style="width:${percent}%; height:100%; background:var(--color-info);"></div>
                        </div>
                        ${itemsHtml}
                    </div>
                `;
            }

            let timerUI = '';
            if (task.status === 'in-progress' && !isBlocked) {
                const isRun = State.activeTimers[task.id] !== undefined;
                timerUI = `
                <div class="timer-widget ${isRun ? 'running' : ''}" style="margin-top: 10px; background: rgba(0,0,0,0.1); padding: 8px 12px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center;">
                    <div style="display:flex; flex-direction:column;">
                        <span style="font-size:0.7em; font-weight:bold; color:var(--text-muted); text-transform:uppercase;">Tiempo Total</span>
                        <span id="timer-val-${task.id}" style="font-family:'Courier New', monospace; font-size:1.4em; font-weight:bold;">${this.formatTime(task.timeSpent || 0)}</span>
                    </div>
                    <div style="display:flex; gap:8px;">
                        <button class="btn-timer ${isRun ? 'pause' : 'play'}" data-id="${task.id}" style="width:35px; height:35px; border-radius:50%; border:none; cursor:pointer; font-size:1rem;">${isRun ? '⏸️' : '▶️'}</button>
                        <button class="btn-focus-task" data-id="${task.id}" style="background:var(--focus-ring); color:white; border:none; border-radius:8px; padding:0 12px; cursor:pointer; font-weight:bold; font-size:0.8rem;">🎯 Focus</button>
                    </div>
                </div>`;
            }

            card.innerHTML = `
                ${blockHtml}
                <h4 class="task-title" style="margin-bottom:5px; display:flex; align-items:center;">
                    <span class="task-id-badge">${shortId}</span> 
                    ${task.title}
                </h4>
                <div class="task-meta" style="font-size:0.8rem; color:var(--text-muted); font-weight:500;">
                    ${projectBadge} <span>Prioridad: ${task.priority}</span>
                </div>
                ${checklistHtml}
                ${timerUI}
                <div class="task-actions" style="margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border-color); display:flex; justify-content:space-between;">
                    <button class="btn-cancel btn-myday ${myDayClass}" data-id="${task.id}" style="padding: 4px 8px; font-size: 0.8rem;">${myDayText}</button>
                    <button class="btn-action btn-edit-task" data-id="${task.id}" style="padding: 4px 8px; font-size: 0.8rem; background:rgba(0,163,255,0.1); color:var(--primary); border:1px solid rgba(0,163,255,0.3);">✏️ Editar</button>
                </div>
            `;

            if (!isBlocked) {
                card.addEventListener('dragstart', (e) => {
                    e.dataTransfer.setData('text/plain', task.id);
                    setTimeout(() => card.classList.add('dragging'), 0);
                });
                
                card.addEventListener('dragend', async () => {
                    card.classList.remove('dragging');
                    const list = card.closest('.task-list');
                    if (list) {
                        const newStatus = list.parentElement.dataset.status;
                        
                        // Success Burst (Partículas)
                        if (newStatus === 'completed' && task.status !== 'completed') {
                            const rect = card.getBoundingClientRect();
                            if(typeof this.triggerSuccessBurst === 'function') this.triggerSuccessBurst(rect);
                        }

                        if (newStatus !== 'in-progress' && State.activeTimers[task.id]) {
                            clearInterval(State.activeTimers[task.id]);
                            delete State.activeTimers[task.id];
                        }
                        const orderedIds = [...list.querySelectorAll('.task-card')].map(el => el.dataset.id);
                        await State.updateTaskOrder(newStatus, orderedIds);
                        this.renderCurrentView();
                    }
                });
            }

            // --- SPRINT 2.1: KINETIC UI (FÍSICAS 3D TILT) ---
            card.addEventListener('mousemove', (e) => {
                if (card.classList.contains('dragging')) return; 
                
                const rect = card.getBoundingClientRect();
                const x = e.clientX - rect.left; 
                const y = e.clientY - rect.top;  
                
                const centerX = rect.width / 2;
                const centerY = rect.height / 2;
                
                const rotateX = ((y - centerY) / centerY) * -6; 
                const rotateY = ((x - centerX) / centerX) * 6;
                
                card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
                card.style.transition = 'none'; 
            });

            card.addEventListener('mouseleave', () => {
                if (card.classList.contains('dragging')) return;
                card.style.transform = ''; 
                card.style.transition = 'transform 0.4s cubic-bezier(0.25, 0.8, 0.25, 1), box-shadow 0.4s ease'; 
            });
            // ------------------------------------------------

            let targetCol = document.getElementById('col-pending');
            if (task.status === 'in-progress') targetCol = document.getElementById('col-progress');
            if (task.status === 'completed') targetCol = document.getElementById('col-completed');
            if (targetCol) targetCol.appendChild(card);
        });

        // Configuración de Drag & Drop y Auto-Scroll
        document.querySelectorAll('.task-list').forEach(list => {
            list.addEventListener('dragover', (e) => {
                e.preventDefault();
                list.parentElement.classList.add('drag-over');
                
                const rect = list.getBoundingClientRect();
                const scrollThreshold = 50; 
                if (e.clientY - rect.top < scrollThreshold) {
                    list.scrollTop -= 15;
                } else if (rect.bottom - e.clientY < scrollThreshold) {
                    list.scrollTop += 15;
                }
                
                const afterElement = this.getDragAfterElement(list, e.clientY);
                const draggable = document.querySelector('.dragging');
                if (draggable) {
                    if (afterElement == null) {
                        list.appendChild(draggable);
                    } else {
                        list.insertBefore(draggable, afterElement);
                    }
                }
            });
            
            list.addEventListener('dragleave', () => {
                list.parentElement.classList.remove('drag-over');
            });
            
            list.addEventListener('drop', (e) => {
                e.preventDefault();
                list.parentElement.classList.remove('drag-over');
                const draggable = document.querySelector('.dragging');
                if(!draggable) return;
                
                const taskToMove = State.tasks.find(t => t.id === draggable.dataset.id);
                if (taskToMove && taskToMove.dependencyId) {
                    const depTask = State.tasks.find(t => t.id === taskToMove.dependencyId);
                    if (depTask && depTask.status !== 'completed') {
                        alert(`⚠️ ACCIÓN DENEGADA: Esta tarea está bloqueada por "${depTask.title}".`);
                        this.renderCurrentView();
                        return;
                    }
                }
            });
        });
    },

    // ==========================================
    // FASE 4: MI DÍA (EAT THE FROG & THEATER MODE)
    // ==========================================
    renderMyDay() {
        let tasks = State.tasks.filter(t => !t.deleted && t.isForToday && t.status !== 'completed');
        
        // MODO ZEN: Si no hay tareas para hoy
        if (tasks.length === 0) {
            this.nodes.viewContainer.innerHTML = `
                <div class="myday-layout" style="justify-content: center;">
                    <div style="font-size: 5rem; margin-bottom: 20px; text-shadow: 0 0 30px rgba(0, 163, 255, 0.5);">🧘‍♂️</div>
                    <h2 style="font-size: 2.5rem; font-weight: 800; color: var(--text-main);">Día Despejado</h2>
                    <p style="color: var(--text-muted); margin-bottom: 40px; font-size: 1.1rem;">Tu mente está libre de pendientes. Respira.</p>
                    <input type="text" id="quick-add-myday" class="zero-gravity-input" placeholder="+ Escribe una nueva misión y presiona Enter..." style="max-width: 500px; text-align:center;">
                </div>
            `;
            this.attachQuickAdd();
            return;
        }

        // 🧠 ALGORITMO EAT THE FROG: Identificar la Tarea Crítica
        // 1. Alta prioridad primero. 2. Si hay empate, la que venza antes.
        tasks.sort((a, b) => {
            const pVal = { 'high': 1, 'medium': 2, 'low': 3 };
            if (pVal[a.priority] !== pVal[b.priority]) return pVal[a.priority] - pVal[b.priority];
            return new Date(a.dueDate || '2099') - new Date(b.dueDate || '2099');
        });

        const frog = tasks[0]; // El Sapo (La más crítica)
        const theRest = tasks.slice(1); // La Reserva

        let restHtml = '';
        theRest.forEach(t => {
            restHtml += `
                <div class="myday-list-item" data-id="${t.id}">
                    <input type="checkbox" class="chk-subtask chk-myday" data-id="${t.id}" style="transform: scale(1.2);">
                    <div style="flex: 1; font-weight: 600; font-size: 1.1rem;">${t.title}</div>
                    <button class="btn-icon-small btn-focus-task" data-id="${t.id}" title="Deep Work">🎯</button>
                </div>
            `;
        });

        this.nodes.viewContainer.innerHTML = `
            <div class="myday-layout custom-scroll">
                
                <div class="frog-card">
                    <div class="frog-title">${frog.title}</div>
                    <div style="font-size: 0.95rem; color: var(--text-muted); font-family: 'Space Mono', monospace; margin-bottom: 30px;">
                        ${frog.projectId ? (State.projects.find(p => p.id === frog.projectId)?.name || '') : 'Individual'} • ${frog.dueDate || 'Sin fecha límite'}
                    </div>
                    <div style="display: flex; gap: 20px; justify-content: center;">
                        <button class="btn-primary btn-focus-task" data-id="${frog.id}" style="font-size: 1rem; font-weight: 800; padding: 15px 40px; border-radius: 30px; box-shadow: 0 10px 25px rgba(0,163,255,0.4); text-transform: uppercase;">▶️ Iniciar Foco</button>
                        <button class="btn-cancel btn-complete-frog" data-id="${frog.id}" style="font-size: 1rem; font-weight: 800; border-radius: 30px; border: 2px solid var(--color-success, #10b981); color: var(--color-success, #10b981); padding: 15px 30px; background: rgba(16, 185, 129, 0.05); text-transform: uppercase;">✔ Destruir</button>
                    </div>
                </div>

                <div style="width: 100%; max-width: 600px;">
                    ${theRest.length > 0 ? `<h3 style="font-size: 0.9rem; color: var(--text-muted); text-transform: uppercase; letter-spacing: 2px; margin-bottom: 20px; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 10px;">En la Reserva (${theRest.length})</h3>` : ''}
                    ${restHtml}
                    <div style="margin-top: 30px;">
                        <input type="text" id="quick-add-myday" class="zero-gravity-input" placeholder=" + Añadir algo rápido para hoy...">
                    </div>
                </div>

                <div style="margin-top: 80px; text-align: center; padding-bottom: 40px;">
                    <button id="btn-shutdown" style="background: transparent; border: 1px dashed var(--text-muted); color: var(--text-muted); padding: 12px 30px; border-radius: 30px; cursor: pointer; transition: all 0.3s; font-family: 'Space Mono', monospace; letter-spacing: 1px;">🌙 Ejecutar Ritual de Cierre</button>
                </div>
            </div>
        `;

        this.attachQuickAdd();
        this.attachMyDayEvents();
    },

    // Funciones Auxiliares para Mi Día
    attachQuickAdd() {
        const input = document.getElementById('quick-add-myday');
        if(input) {
            input.addEventListener('keypress', async (e) => {
                if (e.key === 'Enter' && input.value.trim()) {
                    await State.addTask({
                        id: State.newId('task'),
                        title: input.value.trim(),
                        projectId: null,
                        priority: 'medium',
                        status: 'pending',
                        isForToday: true, // Se inyecta directo al día actual
                        createdAt: new Date().toISOString(),
                        timeSpent: 0
                    });
                    this.renderMyDay(); // Recargar con la animación del dom
                }
            });
        }
    },

    attachMyDayEvents() {
        // Completar la tarea crítica
        const btnFrog = document.querySelector('.btn-complete-frog');
        if(btnFrog) {
            btnFrog.addEventListener('click', async () => {
                const rect = btnFrog.getBoundingClientRect();
                if(typeof this.triggerSuccessBurst === 'function') this.triggerSuccessBurst(rect);
                await State.updateTaskStatus(btnFrog.dataset.id, 'completed');
                setTimeout(() => this.renderMyDay(), 600); 
            });
        }

        // Completar las reservas
        document.querySelectorAll('.chk-myday').forEach(chk => {
            chk.addEventListener('change', async (e) => {
                if (e.target.checked) {
                    const rect = e.target.getBoundingClientRect();
                    if(typeof this.triggerSuccessBurst === 'function') this.triggerSuccessBurst(rect);
                    await State.updateTaskStatus(e.target.dataset.id, 'completed');
                    setTimeout(() => this.renderMyDay(), 600);
                }
            });
        });

        // Ritual de Cierre (Snooze masivo)
        const btnShutdown = document.getElementById('btn-shutdown');
        if(btnShutdown) {
            btnShutdown.addEventListener('mouseover', () => { btnShutdown.style.background = 'rgba(255,255,255,0.05)'; btnShutdown.style.color = '#fff'; btnShutdown.style.borderColor = '#fff'; });
            btnShutdown.addEventListener('mouseout', () => { btnShutdown.style.background = 'transparent'; btnShutdown.style.color = 'var(--text-muted)'; btnShutdown.style.borderColor = 'var(--text-muted)'; });
            
            btnShutdown.addEventListener('click', async () => {
                const pendingTasks = State.tasks.filter(t => !t.deleted && t.isForToday && t.status !== 'completed');
                for (let task of pendingTasks) {
                    task.isForToday = false;
                    await State.saveTask(task);
                }
                alert("🌙 Ritual de Cierre ejecutado.\n\nTus tareas no terminadas han sido devueltas al Kanban general de forma segura. Has protegido tu tiempo personal.\n\n¡Buen trabajo hoy!");
                document.querySelector('[data-view="dashboard"]').click();
            });
        }
    },

    // ==========================================
    // SPRINT 7.1: LISTA DENSA (DATA GRID)
    // ==========================================
    renderList() {
        // Ordenamos por prioridad (high primero) y luego por fecha de vencimiento
        const tasks = State.getFilteredTasks().sort((a, b) => {
            const prioVal = { 'high': 1, 'medium': 2, 'low': 3 };
            if (prioVal[a.priority] !== prioVal[b.priority]) return prioVal[a.priority] - prioVal[b.priority];
            return new Date(a.dueDate || '2099') - new Date(b.dueDate || '2099');
        });

        if (tasks.length === 0) {
            this.nodes.viewContainer.innerHTML = `<div class="empty-state-view"><p>No hay tareas que mostrar en esta vista.</p></div>`;
            return;
        }

        let rowsHtml = '';
        const today = new Date();
        today.setHours(0,0,0,0);

        tasks.forEach(task => {
            // 1. Identidad Global
            const shortId = `TSK-${task.id.split('_')[1].slice(-4).toUpperCase()}`;
            
            // 2. Proyecto (Badge con círculo de color)
            let projHtml = '<span style="color:var(--text-muted)">—</span>';
            if (task.projectId) {
                const p = State.projects.find(x => x.id === task.projectId);
                if (p) projHtml = `<span style="color:${p.color}; font-weight:700;"><span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:${p.color}; margin-right:8px; box-shadow: 0 0 5px ${p.color};"></span>${p.name}</span>`;
            }

            // 3. Estado (Badge)
            const statusMap = { 'pending': 'Pendiente', 'in-progress': 'En curso', 'completed': 'Completado' };
            const statusClass = task.status === 'in-progress' ? 'progress' : task.status;
            const statusBadge = `<span class="badge-state ${statusClass}">${statusMap[task.status] || task.status}</span>`;

            // 4. Prioridad (Iconos limpios)
            const prioMap = { 'low': '🔵 Baja', 'medium': '🟡 Media', 'high': '🔴 Alta' };
            const prioText = prioMap[task.priority] || 'Media';

            // 5. Fecha de Vencimiento y Alerta de Atraso (Jira style)
            let dateText = '<span style="color:var(--text-muted)">—</span>';
            if (task.dueDate) {
                const d = new Date(task.dueDate + 'T00:00:00');
                dateText = d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
                
                // Si la tarea está atrasada y no está completada
                if (d < today && task.status !== 'completed') {
                    dateText = `<span style="color:#ef4444; font-weight:800;" title="¡Tarea Atrasada!">⚠️ ${dateText}</span>`;
                }
            }

            // 6. Progreso del Checklist (Notion style)
            let subHtml = '';
            if (task.subtasks && task.subtasks.length > 0) {
                const comp = task.subtasks.filter(s => s.completed).length;
                const isAllDone = comp === task.subtasks.length;
                subHtml = `<span style="font-size:0.7rem; color:${isAllDone ? '#10b981' : 'var(--text-muted)'}; background:rgba(0,0,0,0.15); padding:2px 8px; border-radius:12px; margin-left:10px; font-weight:bold;">${comp}/${task.subtasks.length}</span>`;
            }

            // 7. Renderizado de la Fila (Notar la clase 'btn-edit-task' para reusar tu evento de clic)
            rowsHtml += `
                <div class="dense-row" ondblclick="document.querySelector('.btn-edit-task[data-id=\\'${task.id}\\']').click()">
                    <div class="dense-cell" style="font-family:'Space Mono', monospace; color:var(--primary); font-weight:bold;">${shortId}</div>
                    <div class="dense-cell dense-title-cell">${task.title} ${subHtml}</div>
                    <div class="dense-cell">${projHtml}</div>
                    <div class="dense-cell">${statusBadge}</div>
                    <div class="dense-cell">${prioText}</div>
                    <div class="dense-cell">${dateText}</div>
                    <div class="dense-cell dense-actions">
                        <button class="btn-action btn-edit-task" data-id="${task.id}" style="padding: 4px 10px; font-size: 0.75rem; background:var(--primary); color:#fff; border:none; border-radius:4px;">Editar</button>
                    </div>
                </div>
            `;
        });

        this.nodes.viewContainer.innerHTML = `
            <div class="dense-table-wrapper">
                <div class="dense-table-scroll custom-scroll">
                    <div class="dense-header">
                        <div>ID Tarea</div>
                        <div>Título</div>
                        <div>Proyecto</div>
                        <div>Estado</div>
                        <div>Prioridad</div>
                        <div>Vencimiento</div>
                        <div>Acción</div>
                    </div>
                    <div class="custom-scroll" style="flex:1; overflow-y:auto;">
                        ${rowsHtml}
                    </div>
                </div>
            </div>
        `;
    },

renderGantt() {
        const rawTasks = State.getFilteredTasks().filter(t => t.startDate && t.dueDate);
        
        // 🔥 SANITIZACIÓN EXTREMA: Ignorar años absurdos (ej. 0202 en lugar de 2026)
        const tasks = rawTasks.filter(t => {
            const d1 = new Date(t.startDate + 'T00:00:00');
            const d2 = new Date(t.dueDate + 'T00:00:00');
            const y1 = d1.getFullYear();
            const y2 = d2.getFullYear();
            return !isNaN(d1.getTime()) && !isNaN(d2.getTime()) && y1 > 2000 && y2 < 2100;
        });

        if (tasks.length === 0) {
            this.nodes.viewContainer.innerHTML = `<div class="empty-state-view"><p>No hay tareas con fechas válidas (Años 2001-2099).</p></div>`;
            return;
        }

        // Guardar scroll
        const currentScrollArea = this.nodes.viewContainer.querySelector('.gantt-scroll-area');
        const savedScroll = currentScrollArea ? { left: currentScrollArea.scrollLeft, top: currentScrollArea.scrollTop } : { left: 0, top: 0 };

        // Math.min/max seguro extrayendo getTime()
        const minTime = Math.min(...tasks.map(t => new Date(t.startDate + 'T00:00:00').getTime()));
        const maxTime = Math.max(...tasks.map(t => new Date(t.dueDate + 'T00:00:00').getTime()));

        const minDate = new Date(minTime);
        minDate.setDate(minDate.getDate() - 3); 
        
        let maxDate = new Date(maxTime);
        maxDate.setDate(maxDate.getDate() + 15); 
        
        let totalDays = Math.round((maxDate - minDate) / (1000 * 60 * 60 * 24)) + 1;
        const today = new Date();
        today.setHours(0,0,0,0);

        // LÍMITE CSS GRID
        if (isNaN(totalDays) || totalDays < 1) totalDays = 30;
        if (totalDays > 730) {
            totalDays = 730; 
            maxDate = new Date(minDate);
            maxDate.setDate(maxDate.getDate() + 730);
        }

        const savedZoom = localStorage.getItem('gantt-zoom') || 'dia';
        let initialWidth = '60px';
        if (savedZoom === 'semana') initialWidth = '45px';
        if (savedZoom === 'mes') initialWidth = '35px';

        let html = `
            <div class="gantt-container" style="display: flex; flex-direction: column; height: 100%; gap: 15px;">
                <div class="gantt-toolbar-static" id="gantt-toolbar">
                    <div class="toolbar-group">
                        <button class="btn-tool zoom-btn" data-zoom="dia">DÍA</button>
                        <button class="btn-tool zoom-btn" data-zoom="semana">SEMANA</button>
                        <button class="btn-tool zoom-btn" data-zoom="mes">MES</button>
                    </div>
                    <div class="tool-divider"></div>
                    <button class="btn-tool" id="btn-gantt-today">📍 HOY</button>
                    <div class="tool-divider"></div>
                    <button class="btn-tool btn-critical" id="btn-gantt-critical">⚡ RUTA CRÍTICA</button>
                </div>
                <div class="gantt-wrapper" style="flex: 1; height: auto;">
                    <div class="gantt-scroll-area">
                        <div class="gantt-timeline zoom-${savedZoom}" style="--total-days: ${totalDays}; --col-width: ${initialWidth};">
                            <div class="gantt-corner"></div>
        `;

        const monthsMap = [];
        let currentMonth = -1;
        for (let i = 0; i < totalDays; i++) {
            let d = new Date(minDate);
            d.setDate(d.getDate() + i);
            let m = d.getMonth();
            if (m !== currentMonth) {
                monthsMap.push({ name: d.toLocaleDateString('es-ES', { month: 'long' }), startIdx: i + 2, count: 1 });
                currentMonth = m;
            } else { monthsMap[monthsMap.length - 1].count++; }
        }
        monthsMap.forEach(m => { html += `<div class="gantt-month-header" style="grid-column: ${m.startIdx} / span ${m.count}; grid-row: 1;">${m.name}</div>`; });

        for(let i = 0; i < totalDays; i++) {
            let d = new Date(minDate);
            d.setDate(d.getDate() + i);
            const isToday = d.toDateString() === today.toDateString();
            const isWeekend = (d.getDay() === 0 || d.getDay() === 6);
            let dayName = d.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '');
            let dayClass = 'gantt-day-header' + (isWeekend ? ' gantt-day-weekend' : '') + (isToday ? ' gantt-day-today' : '');
            
            html += `<div class="${dayClass}" style="grid-column: ${i + 2}; grid-row: 2;"><span>${d.getDate()}</span><span class="gantt-day-name">${dayName}</span></div>`;
            if (isToday) html += `<div class="gantt-today-line" style="grid-column: ${i + 2}; grid-row: 1 / -1;"></div>`;
        }

        const tasksByProject = {};
        tasks.forEach(task => {
            const pid = task.projectId || 'unassigned';
            if (!tasksByProject[pid]) tasksByProject[pid] = [];
            tasksByProject[pid].push(task);
        });

        let currentRow = 3;
        Object.keys(tasksByProject).forEach(projectId => {
            let projName = "Tareas sin proyecto"; let projColor = "#64748b";
            if (projectId !== 'unassigned') {
                const p = State.projects.find(x => x.id === projectId);
                if (p) { projName = p.name; projColor = p.color; }
            }

            html += `<div class="gantt-project-header" style="grid-column: 1 / -1; grid-row: ${currentRow}; border-left: 4px solid ${projColor}; color: ${projColor};">${projName}</div>`;
            currentRow++;

            tasksByProject[projectId].forEach(task => {
                html += `<div class="gantt-label-item" style="grid-column: 1; grid-row: ${currentRow};">↳ ${task.title}</div>`;

                // CÁLCULO DE ÍNDICES EXACTOS
                let startIdx = Math.round((new Date(task.startDate + 'T00:00:00').getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24)) + 2;
                let endIdx = Math.round((new Date(task.dueDate + 'T00:00:00').getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24)) + 3; 
                
                // 🔥 CANDADOS DE ORO: Evitar que las tareas se salgan del Grid y causen desbordamientos 🔥
                if (startIdx < 2) startIdx = 2;
                if (startIdx > totalDays + 1) startIdx = totalDays + 1; 
                if (endIdx > totalDays + 2) endIdx = totalDays + 2;     
                if (endIdx <= startIdx) endIdx = startIdx + 1;          

                let baselineHtml = ''; let delayedClass = '';
                if (task.baselineStartDate && task.baselineDueDate) {
                    let bStart = Math.round((new Date(task.baselineStartDate + 'T00:00:00').getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24)) + 2;
                    let bEnd = Math.round((new Date(task.baselineDueDate + 'T00:00:00').getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24)) + 3;
                    
                    if (bStart < 2) bStart = 2;
                    if (bStart > totalDays + 1) bStart = totalDays + 1;
                    if (bEnd > totalDays + 2) bEnd = totalDays + 2;
                    if (bEnd <= bStart) bEnd = bStart + 1;

                    baselineHtml = `<div class="gantt-baseline-bar" style="grid-column: ${bStart} / ${bEnd}; grid-row: ${currentRow};"></div>`;
                    if (this.parseLocalDate(task.startDate) > this.parseLocalDate(task.baselineStartDate)) delayedClass = 'is-delayed';
                }

                let percent = 0;
                if (task.subtasks && task.subtasks.length > 0) {
                    percent = Math.round((task.subtasks.filter(s => s.completed).length / task.subtasks.length) * 100);
                } else if (task.status === 'completed') { percent = 100; } 
                else if (task.status === 'in-progress') { percent = 50; }

                let criticalClass = (task.dependencyId || tasks.some(t => t.dependencyId === task.id)) ? 'is-critical' : '';

                html += baselineHtml; 
                html += `
                    <div id="gantt-task-${task.id}" class="gantt-bar-wrapper ${criticalClass} ${delayedClass}" style="grid-column: ${startIdx} / ${endIdx}; grid-row: ${currentRow};"
                         data-title="${task.title}" data-start="${task.startDate}" data-due="${task.dueDate}" data-percent="${percent}">
                        <div class="gantt-bar" style="background: ${projColor};">
                            <div class="gantt-resize-handle left"></div>
                            <div class="gantt-bar-progress" style="width: ${percent}%;"></div>
                            <span>${task.title}</span>
                            <div class="gantt-resize-handle right"></div>
                        </div>
                    </div>
                `;
                currentRow++;
            });
        });
        
        html += `<svg class="gantt-svg-canvas"></svg></div></div></div></div>`; 
        this.nodes.viewContainer.innerHTML = html;
        
        // Inicialización segura
        setTimeout(() => {
            const newScrollArea = this.nodes.viewContainer.querySelector('.gantt-scroll-area');
            if (newScrollArea) {
                newScrollArea.scrollLeft = savedScroll.left;
                newScrollArea.scrollTop = savedScroll.top;
            }

            this.drawGanttConnections(tasks);
            this.initGanttTooltips();
            this.initGanttInteractions();
            
            if(typeof this.initGanttLiveDraw === 'function') {
                this.initGanttLiveDraw(); 
            }
            this.syncZoomUI(); 
        }, 10);
    },

    // ==========================================
    // FASE 3: DASHBOARD BENTO BOX & TELEMETRÍA PRO
    // ==========================================
    renderDashboard() {
        const tasks = State.tasks.filter(t => !t.deleted);
        const today = new Date();
        today.setHours(0,0,0,0);
        
        // 1. Matemáticas Básicas
        const totalTasks = tasks.length;
        const completed = tasks.filter(t => t.status === 'completed').length;
        const inProgress = tasks.filter(t => t.status === 'in-progress').length;
        const pctCompleted = totalTasks === 0 ? 0 : Math.round((completed / totalTasks) * 100);
        
        const totalSeconds = tasks.reduce((acc, t) => acc + (t.timeSpent || 0), 0);
        const hours = Math.floor(totalSeconds / 3600);
        
        // 2. Cálculo para el Gráfico SVG (Últimos 7 días)
        const chartData = [];
        let maxCompletedInDay = 1; // Para escalar el eje Y (evitar dividir por 0)
        
        for (let i = 6; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const dateStr = this.toLocalISODate(d);

            const compToday = tasks.filter(t => this.isCompletedOn(t, dateStr)).length;
            chartData.push({ day: d.toLocaleDateString('es-ES', {weekday:'short'}), value: compToday });
            if (compToday > maxCompletedInDay) maxCompletedInDay = compToday;
        }

        // 3. Renderizado del Gráfico SVG Dinámico
        const svgW = 400, svgH = 100;
        const stepX = svgW / (chartData.length - 1);
        
        let pathLine = `M 0 ${svgH - (chartData[0].value / maxCompletedInDay) * (svgH - 20)}`;
        let pathArea = `${pathLine}`;
        let pointsHtml = '';

        chartData.forEach((d, i) => {
            const x = i * stepX;
            const y = svgH - (d.value / maxCompletedInDay) * (svgH - 20); // Margen superior de 20px
            if (i > 0) {
                // Curvas de Bezier suaves para el gráfico
                const prevX = (i - 1) * stepX;
                const prevY = svgH - (chartData[i-1].value / maxCompletedInDay) * (svgH - 20);
                const cpX1 = prevX + (stepX / 2);
                const cpX2 = x - (stepX / 2);
                pathLine += ` C ${cpX1} ${prevY}, ${cpX2} ${y}, ${x} ${y}`;
                pathArea += ` C ${cpX1} ${prevY}, ${cpX2} ${y}, ${x} ${y}`;
            }
            pointsHtml += `<circle cx="${x}" cy="${y}" r="4" class="svg-chart-point"><title>${d.day}: ${d.value} tareas</title></circle>`;
        });
        pathArea += ` L ${svgW} ${svgH} L 0 ${svgH} Z`;

        // 4. Inyección HTML (Bento Box)
        this.nodes.viewContainer.innerHTML = `
            <div class="bento-layout custom-scroll">
                <div class="bento-grid">
                    
                    <div class="bento-card bento-hero">
                        <div class="bento-title">Tasa de Finalización</div>
                        <div class="bento-ring-container">
                            <svg width="160" height="160">
                                <circle class="bento-ring-bg" cx="80" cy="80" r="70"></circle>
                                <circle id="dash-ring" class="bento-ring-fill" cx="80" cy="80" r="70" stroke-dasharray="439.8" stroke-dashoffset="439.8"></circle>
                            </svg>
                            <div class="bento-ring-text"><span id="dash-pct-val">0</span>%</div>
                        </div>
                        <div class="bento-desc">Basado en ${totalTasks} tareas totales</div>
                    </div>

                    <div class="bento-card bento-chart">
                        <div class="bento-title">Velocidad (Últimos 7 días)</div>
                        <div style="flex:1; display:flex; align-items:flex-end; padding-top:10px;">
                            <svg width="100%" height="100%" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="none" style="overflow:visible;">
                                <defs>
                                    <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stop-color="var(--color-success, #10b981)" stop-opacity="0.3"/>
                                        <stop offset="100%" stop-color="var(--color-success, #10b981)" stop-opacity="0"/>
                                    </linearGradient>
                                </defs>
                                <path d="${pathArea}" class="svg-chart-area"></path>
                                <path d="${pathLine}" class="svg-chart-line"></path>
                                ${pointsHtml}
                            </svg>
                        </div>
                    </div>

                    <div class="bento-card bento-mini">
                        <div class="bento-title">Tareas Superadas</div>
                        <div class="bento-value" style="color:var(--color-success, #10b981);"><span id="dash-comp-val">0</span></div>
                        <div class="bento-desc">Misión cumplida</div>
                    </div>

                    <div class="bento-card bento-mini">
                        <div class="bento-title">Horas Deep Work</div>
                        <div class="bento-value" style="color:var(--focus-ring, #8b5cf6);"><span id="dash-hours-val">0</span>h</div>
                        <div class="bento-desc">Enfoque absoluto</div>
                    </div>

                    <div class="bento-card bento-wide">
                        <div>
                            <div class="bento-title">Estado de Flujo</div>
                            <h3 style="font-size:1.1rem; margin-top:5px; color:var(--text-main);">Tienes <span style="color:#f59e0b;">${inProgress}</span> tareas en curso.</h3>
                        </div>
                        <button class="btn-primary" onclick="document.querySelector('[data-view=\\'myday\\']').click()" style="padding: 12px 25px; border-radius: 30px;">Planificar mi Día ➔</button>
                    </div>

                </div>
            </div>
        `;

        // 5. Motor de Animación de Números y Anillos
        setTimeout(() => {
            // Animar Anillo
            const ring = document.getElementById('dash-ring');
            if(ring) {
                const circumference = 2 * Math.PI * 70; // 439.8
                const offset = circumference - (pctCompleted / 100) * circumference;
                ring.style.strokeDashoffset = offset;
            }

            // Helper para animar números
            const animateValue = (id, start, end, duration) => {
                const obj = document.getElementById(id);
                if(!obj) return;
                let startTimestamp = null;
                const step = (timestamp) => {
                    if (!startTimestamp) startTimestamp = timestamp;
                    const progress = Math.min((timestamp - startTimestamp) / duration, 1);
                    // Curva ease-out
                    const easeOut = progress * (2 - progress);
                    obj.innerHTML = Math.floor(easeOut * (end - start) + start);
                    if (progress < 1) window.requestAnimationFrame(step);
                };
                window.requestAnimationFrame(step);
            };

            animateValue("dash-pct-val", 0, pctCompleted, 1500);
            animateValue("dash-comp-val", 0, completed, 1500);
            animateValue("dash-hours-val", 0, hours, 1500);
        }, 100);
    },

    // ==========================================
    // INICIALIZACIÓN DE TOOLTIPS FLOTANTES
    // ==========================================
    initGanttTooltips() {
        // Verificar si el tooltip ya existe, si no, crearlo
        let tooltip = document.getElementById('gantt-global-tooltip');
        if (!tooltip) {
            tooltip = document.createElement('div');
            tooltip.id = 'gantt-global-tooltip';
            tooltip.className = 'gantt-tooltip';
            document.body.appendChild(tooltip);
        }

        const bars = document.querySelectorAll('.gantt-bar-wrapper');
        
        bars.forEach(bar => {
            bar.addEventListener('mouseenter', (e) => {
                const title = bar.getAttribute('data-title');
                const start = bar.getAttribute('data-start');
                const due = bar.getAttribute('data-due');
                const percent = bar.getAttribute('data-percent');

                tooltip.innerHTML = `
                    <h4>${title}</h4>
                    <p>📅 Inicio: ${start}</p>
                    <p>🎯 Entrega: ${due}</p>
                    <div class="tt-progress">Progreso: ${percent}%</div>
                `;
                tooltip.classList.add('visible');
            });

            bar.addEventListener('mousemove', (e) => {
                // Posicionar el tooltip un poco a la derecha y abajo del cursor
                tooltip.style.left = (e.clientX + 15) + 'px';
                tooltip.style.top = (e.clientY + 15) + 'px';
            });

            bar.addEventListener('mouseleave', () => {
                tooltip.classList.remove('visible');
            });
        });
    },

    // ==========================================
    // MOTOR DE INTERACCIONES GANTT (ARRASTRE + TOOLBAR)
    // ==========================================
    initGanttInteractions() {
        const container = this.nodes.viewContainer;
        if (!container) return;

        // Candado de seguridad para no duplicar eventos
        if (this._ganttInteractionsBound) return;
        this._ganttInteractionsBound = true;

        // ---------------------------------------------------------
        // 1. EVENTOS DE LA TOOLBAR (ZOOM, HOY, RUTA CRÍTICA)
        // ---------------------------------------------------------
        container.addEventListener('click', (e) => {
            // Clic en botones de Zoom
            const zoomBtn = e.target.closest('.zoom-btn');
            if (zoomBtn) {
                this.setZoom(zoomBtn.getAttribute('data-zoom'));
                return;
            }

            // Clic en Botón Hoy
            if (e.target.closest('#btn-gantt-today')) {
                this.scrollToToday();
                return;
            }

            // Clic en Ruta Crítica
            const criticalBtn = e.target.closest('#btn-gantt-critical');
            if (criticalBtn) {
                this.toggleCriticalPath(criticalBtn);
                return;
            }
        });

        // ---------------------------------------------------------
        // 2. EVENTOS DE DRAG & DROP (Mover tareas)
        // ---------------------------------------------------------
        let dragState = null;

        // QUICK EDIT: Doble clic para editar
        container.addEventListener('dblclick', (e) => {
            const bar = e.target.closest('.gantt-bar-wrapper');
            if (!bar) return;
            const taskId = bar.id.replace('gantt-task-', '');
            this.openEditModal(taskId);
        });

        // INICIO DEL ARRASTRE (Mousedown)
        container.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return; // Solo clic izquierdo
            
            const wrapper = e.target.closest('.gantt-bar-wrapper');
            if (!wrapper) return;

            const scrollArea = e.target.closest('.gantt-scroll-area');
            if (!scrollArea) return;

            const handle = e.target.closest('.gantt-resize-handle');
            const mode = handle ? (handle.classList.contains('left') ? 'resize-left' : 'resize-right') : 'drag';

            const taskId = wrapper.id.replace('gantt-task-', '');
            const task = State.tasks.find(t => t.id === taskId);
            if (!task) return;

            // Ocultar tooltip al agarrar
            const tt = document.getElementById('gantt-global-tooltip');
            if(tt) tt.classList.remove('visible');

            // Crear "Fantasma" en la posición original
            const ghost = wrapper.cloneNode(true);
            ghost.id = '';
            ghost.classList.add('gantt-bar-ghost');
            wrapper.parentNode.insertBefore(ghost, wrapper);

            wrapper.classList.add('is-dragging');

            dragState = {
                taskId, task, mode, wrapper, ghost, scrollArea,
                startX: e.clientX,
                origStart: new Date(task.startDate + 'T00:00:00'),
                origDue: new Date(task.dueDate + 'T00:00:00'),
                colWidth: parseInt(getComputedStyle(document.documentElement).getPropertyValue('--col-width')) || 56, // Leemos el ancho actual
                currentOffsetDays: 0
            };
        });

        // MOVIMIENTO (Mousemove) + Auto-Scroll
        document.addEventListener('mousemove', (e) => {
            if (!dragState) return;
            
            const deltaX = e.clientX - dragState.startX;
            const daysOffset = Math.round(deltaX / dragState.colWidth);
            dragState.currentOffsetDays = daysOffset;

            // Auto-Scroll Lateral Inteligente referenciado al scrollArea actual
            const rect = dragState.scrollArea.getBoundingClientRect();
            if (e.clientX > rect.right - 60) dragState.scrollArea.scrollLeft += 15;
            if (e.clientX < rect.left + 60) dragState.scrollArea.scrollLeft -= 15;

            // Movimiento fluido temporal usando CSS Transform
            if (dragState.mode === 'drag') {
                dragState.wrapper.style.transform = `translateX(${deltaX}px)`;
            } else if (dragState.mode === 'resize-right') {
                dragState.wrapper.style.width = `calc(100% + ${deltaX}px)`;
            } else if (dragState.mode === 'resize-left') {
                dragState.wrapper.style.transform = `translateX(${deltaX}px)`;
                dragState.wrapper.style.width = `calc(100% - ${deltaX}px)`;
            }
        });

        // SOLTAR (Mouseup) + Smart Snapping
        document.addEventListener('mouseup', async (e) => {
            if (!dragState) return;

            const { task, mode, currentOffsetDays, wrapper, ghost } = dragState;
            
            // Limpieza visual
            wrapper.classList.remove('is-dragging');
            wrapper.style.transform = '';
            wrapper.style.width = '';
            if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);

            if (currentOffsetDays !== 0) {
                // Matemáticas de fechas según el modo de arrastre
                if (mode === 'drag') {
                    const newStart = new Date(dragState.origStart);
                    newStart.setDate(newStart.getDate() + currentOffsetDays);
                    const newDue = new Date(dragState.origDue);
                    newDue.setDate(newDue.getDate() + currentOffsetDays);
                    
                    task.startDate = this.toLocalISODate(newStart);
                    task.dueDate = this.toLocalISODate(newDue);
                }
                else if (mode === 'resize-right') {
                    const newDue = new Date(dragState.origDue);
                    newDue.setDate(newDue.getDate() + currentOffsetDays);
                    if (newDue >= this.parseLocalDate(task.startDate)) {
                        task.dueDate = this.toLocalISODate(newDue);
                    }
                }
                else if (mode === 'resize-left') {
                    const newStart = new Date(dragState.origStart);
                    newStart.setDate(newStart.getDate() + currentOffsetDays);
                    if (newStart <= this.parseLocalDate(task.dueDate)) {
                        task.startDate = this.toLocalISODate(newStart);
                    }
                }

                // Guardar y redibujar
                await State.saveTask(task);
                this.renderGantt(); 
            }

            dragState = null;
        });
    },

drawGanttConnections(tasks) {
        const svg = document.querySelector('.gantt-svg-canvas');
        if (!svg) return;
        
        svg.innerHTML = ''; 
        const svgRect = svg.getBoundingClientRect();
        if (svgRect.width === 0) return;

        svg.style.zIndex = '4';

        tasks.forEach(task => {
            if (!task.dependencyId) return;

            const parentEl = document.getElementById(`gantt-task-${task.dependencyId}`);
            const childEl = document.getElementById(`gantt-task-${task.id}`);
            if (!parentEl || !childEl) return;

            const pRect = parentEl.getBoundingClientRect();
            const cRect = childEl.getBoundingClientRect();

            const pLeft = pRect.left - svgRect.left;
            const pRight = pRect.right - svgRect.left;
            const pY = pRect.top + pRect.height / 2 - svgRect.top;

            const cLeft = cRect.left - svgRect.left;
            const endX = cLeft;
            const endY = cRect.top + cRect.height / 2 - svgRect.top;

            let color = task.projectId ? (State.projects.find(p => p.id === task.projectId)?.color || '#00a3ff') : '#00a3ff';

            // Hashing para micro-desplazamientos (Evita que líneas múltiples se fusionen)
            let hash = 0;
            for (let i = 0; i < task.id.length; i++) { hash = task.id.charCodeAt(i) + ((hash << 5) - hash); }
            const microOffset = (Math.abs(hash) % 12) - 6; 

            // 🧠 ALGORITMO DE ANCLAJE DINÁMICO
            let outDir = 'right';
            let startX = pRight;
            let startY = pY;

            // Si la tarea hija comienza ANTES de que termine la padre (Solapamiento)
            // Salimos por la izquierda de la Tarea A (Tu solicitud exacta)
            if (cLeft < pRight) {
                outDir = 'left';
                startX = pLeft;
            }

            let clearanceX = 15 + Math.abs(microOffset);
            let entryClearance = 15 + Math.abs(microOffset);

            // Ajuste fino para tareas que están muy cerca hacia adelante
            if (outDir === 'right' && startX < endX && startX + clearanceX + entryClearance > endX) {
                let half = (endX - startX) / 2;
                clearanceX = half;
                entryClearance = half;
            }

            let curX = startX + (outDir === 'right' ? clearanceX : -clearanceX);
            let safeToDrop = (curX <= endX - entryClearance);

            let pathD = `M ${startX} ${startY} L ${curX} ${startY}`;

            if (safeToDrop) {
                // Camino libre: Bajar y entrar directo
                pathD += ` L ${curX} ${endY} L ${endX} ${endY}`;
            } else {
                // Obstáculo detectado: Buscar pasillo seguro horizontal (Safe Gutter)
                let transitY = (endY >= startY) 
                    ? (pRect.bottom - svgRect.top + 2 + microOffset)  // Borde inferior
                    : (pRect.top - svgRect.top - 2 + microOffset);    // Borde superior
                
                pathD += ` L ${curX} ${transitY} L ${endX - entryClearance} ${transitY} L ${endX - entryClearance} ${endY} L ${endX} ${endY}`;
            }

            // Capa visual base (Codos suavizados a 90 grados)
            const pathBase = document.createElementNS("http://www.w3.org/2000/svg", "path");
            pathBase.setAttribute("d", pathD);
            pathBase.setAttribute("class", "gantt-path-base");
            pathBase.setAttribute("stroke", color);
            pathBase.setAttribute("stroke-linejoin", "round");
            pathBase.setAttribute("fill", "none");
            svg.appendChild(pathBase);

            const glowPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
            glowPath.setAttribute("d", pathD);
            glowPath.setAttribute("class", "gantt-path-glow");
            glowPath.setAttribute("stroke", color);
            glowPath.setAttribute("stroke-linejoin", "round");
            glowPath.setAttribute("fill", "none");
            svg.appendChild(glowPath);

            const arrowSize = 5;
            const arrowPoly = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
            arrowPoly.setAttribute("points", `${endX},${endY} ${endX-arrowSize},${endY-arrowSize} ${endX-arrowSize},${endY+arrowSize}`);
            arrowPoly.setAttribute("fill", color);
            svg.appendChild(arrowPoly);

            const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            circle.setAttribute("cx", startX); 
            circle.setAttribute("cy", startY);
            circle.setAttribute("r", "4"); 
            circle.setAttribute("fill", color);
            circle.setAttribute("stroke", "var(--bg-surface)"); 
            circle.setAttribute("stroke-width", "1.5");
            svg.appendChild(circle);
        });

        // Nodos invisibles para Live-Draw (Ahora por Izquierda y Derecha)
        tasks.forEach(task => {
            const barEl = document.getElementById(`gantt-task-${task.id}`);
            if (!barEl) return;
            const rect = barEl.getBoundingClientRect();
            
            const outNodeL = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            outNodeL.setAttribute("class", "gantt-node-port output-port");
            outNodeL.setAttribute("cx", rect.left - svgRect.left);
            outNodeL.setAttribute("cy", rect.top + rect.height / 2 - svgRect.top);
            outNodeL.setAttribute("data-task", task.id);
            svg.appendChild(outNodeL);

            const outNodeR = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            outNodeR.setAttribute("class", "gantt-node-port output-port");
            outNodeR.setAttribute("cx", rect.right - svgRect.left);
            outNodeR.setAttribute("cy", rect.top + rect.height / 2 - svgRect.top);
            outNodeR.setAttribute("data-task", task.id);
            svg.appendChild(outNodeR);

            const inNode = document.createElementNS("http://www.w3.org/2000/svg", "circle");
            inNode.setAttribute("class", "gantt-node-port input-port");
            inNode.setAttribute("cx", rect.left - svgRect.left);
            inNode.setAttribute("cy", rect.top + rect.height / 2 - svgRect.top);
            inNode.setAttribute("data-task", task.id);
            svg.appendChild(inNode);
        });
    },

        // (Mantén aquí el bloque de Nodos Interactivos que ya tienes)
        // ... tasks.forEach(task => { crear output-port y input-port ... })

    // ==========================================
    // MOTOR LIVE-DRAW: Dibujar dependencias
    // ==========================================
    initGanttLiveDraw() {
        if (this._liveDrawBound) return;
        this._liveDrawBound = true; // Solo se inicializa una vez en la vida útil de la app

        let isDrawing = false;
        let startTask = null;
        let startPoint = { x: 0, y: 0 };
        let tempPath = null;

        // Escuchamos al documento entero, no al SVG
        document.addEventListener('mousedown', (e) => {
            if (e.target.classList.contains('output-port')) {
                e.stopPropagation(); 
                e.preventDefault();
                
                const svg = document.querySelector('.gantt-svg-canvas');
                if(!svg) return;

                isDrawing = true;
                startTask = e.target.getAttribute('data-task');
                startPoint = { x: parseFloat(e.target.getAttribute('cx')), y: parseFloat(e.target.getAttribute('cy')) };
                
                tempPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
                tempPath.setAttribute("class", "gantt-path-drawing");
                svg.appendChild(tempPath);
            }
        });

        document.addEventListener('mousemove', (e) => {
            if (!isDrawing || !tempPath) return;
            const svg = document.querySelector('.gantt-svg-canvas');
            if(!svg) return;
            
            const svgRect = svg.getBoundingClientRect();
            const currentX = e.clientX - svgRect.left;
            const currentY = e.clientY - svgRect.top;
            
            // Calculamos la tensión para hacer una curva de Bézier fluida hacia el ratón
            const dist = Math.max(Math.abs(currentX - startPoint.x) / 2, 40);
            
            tempPath.setAttribute("d", `M ${startPoint.x} ${startPoint.y} C ${startPoint.x + dist} ${startPoint.y}, ${currentX - dist} ${currentY}, ${currentX} ${currentY}`);
        });

        document.addEventListener('mouseup', async (e) => {
            if (!isDrawing) return;
            isDrawing = false;
            if (tempPath) tempPath.remove();

            if (e.target.classList.contains('input-port')) {
                const endTask = e.target.getAttribute('data-task');
                if (startTask !== endTask) {
                    const task = State.tasks.find(t => t.id === endTask);
                    if (task) {
                        task.dependencyId = startTask;
                        await State.saveTask(task);
                        this.renderGantt(); // Repintamos la interfaz (ahora sin perder el scroll)
                    }
                }
            }
        });
    },
    setZoom(level) {
        const timeline = document.querySelector('.gantt-timeline');
        if (!timeline) return;

        // Anchos ajustados para que los textos NUNCA desaparezcan
        let width = '60px'; 
        if (level === 'semana') width = '45px'; 
        if (level === 'mes') width = '35px'; 
        
        // Aplicamos el tamaño correcto a las columnas
        timeline.style.setProperty('--col-width', width);
        
        timeline.classList.remove('zoom-dia', 'zoom-semana', 'zoom-mes');
        timeline.classList.add(`zoom-${level}`);
        
        localStorage.setItem('gantt-zoom', level);
        
        document.querySelectorAll('.zoom-btn').forEach(b => {
            if (b.getAttribute('data-zoom') === level) {
                b.classList.add('active');
            } else {
                b.classList.remove('active');
            }
        });
        
        const tasks = State.getFilteredTasks().filter(t => t.startDate && t.dueDate);
        setTimeout(() => {
            this.drawGanttConnections(tasks);
        }, 400); // Esperamos a que termine la animación para redibujar flechas
    },

    syncZoomUI() {
        // Leemos la memoria (por defecto 'dia') y ejecutamos la función maestra
        const savedZoom = localStorage.getItem('gantt-zoom') || 'dia';
        this.setZoom(savedZoom);
    },

    // 3. Scroll Suave hacia HOY (Cinemático)
    scrollToToday() {
        const todayLine = document.querySelector('.gantt-today-line');
        const scrollArea = document.querySelector('.gantt-scroll-area');
        
        if (todayLine && scrollArea) {
            // 1. Calculamos la posición para dejar la línea roja justo en el centro
            const offset = todayLine.offsetLeft - (scrollArea.offsetWidth / 2) + 20; 
            
            // 2. Desplazamiento suave de la cámara
            scrollArea.scrollTo({
                left: offset,
                behavior: 'smooth'
            });
            
            // 3. Reiniciar y aplicar la animación de "Pulso de Radar"
            todayLine.classList.remove('gantt-pulse-active');
            
            // Un pequeño truco (Reflow) para que la animación se pueda repetir si haces clic varias veces
            void todayLine.offsetWidth; 
            
            todayLine.classList.add('gantt-pulse-active');
            
            // Limpiar la clase cuando termine la animación (1.2s * 2 latidos = 2400ms)
            setTimeout(() => {
                if(todayLine) todayLine.classList.remove('gantt-pulse-active');
            }, 2500);
        }
    },

    // 4. Toggle de Ruta Crítica (Lógica inicial)
    toggleCriticalPath(btn) {
        btn.classList.toggle('active');
        const isEnabled = btn.classList.contains('active');
        
        // Resalta (vía CSS) las barras con dependencias
        this.nodes.viewContainer.classList.toggle('critical-path-mode', isEnabled);
    },

    // ==========================================
    // FX ENGINE: SUCCESS BURST (SPRINT 2.2)
    // ==========================================
    triggerSuccessBurst(rect) {
        const colors = ['#10b981', '#34d399', '#059669', '#00a3ff', '#fbbf24']; // Verde, cyan, dorado
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        for (let i = 0; i < 35; i++) { // Disparamos 35 partículas
            const particle = document.createElement('div');
            particle.className = 'success-particle';
            
            // Tamaño aleatorio
            const size = Math.random() * 8 + 4;
            particle.style.width = `${size}px`;
            particle.style.height = `${size}px`;
            particle.style.background = colors[Math.floor(Math.random() * colors.length)];
            
            // Posición inicial (centro de la tarjeta)
            particle.style.left = `${centerX}px`;
            particle.style.top = `${centerY}px`;
            
            document.body.appendChild(particle);

            // Físicas de la explosión trigonométrica
            const angle = Math.random() * Math.PI * 2;
            const velocity = Math.random() * 180 + 50;
            const tx = Math.cos(angle) * velocity;
            const ty = Math.sin(angle) * velocity - 60; // Gravedad: Ligera tendencia hacia arriba

            particle.animate([
                { transform: `translate(-50%, -50%) scale(1)`, opacity: 1 },
                { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0)`, opacity: 0 }
            ], {
                duration: Math.random() * 600 + 500, // Entre 0.5s y 1.1s
                easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
                fill: 'forwards'
            });

            // Basurero de memoria: Limpiar la partícula cuando termina
            setTimeout(() => particle.remove(), 1200);
        }
    }


};