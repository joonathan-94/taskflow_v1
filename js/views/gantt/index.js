// js/views/gantt/index.js
// Gantt Global — portado desde el antiguo ui.js (mismo comportamiento).
// Cambios mínimos en este paso: módulo ES, textos escapados y fechas locales.
// El rediseño completo del motor llega en el siguiente commit.

import { State } from '../../core/state.js';
import { escapeHtml, safeColor } from '../../utils/dom.js';
import { toLocalISODate, parseLocalDate } from '../../utils/date.js';
import { storage, KEYS } from '../../utils/storage.js';
import { openTaskEditor } from '../../features/task-form.js';

const Gantt = {
    get nodes() { return { viewContainer: document.getElementById('view-container') }; },
    toLocalISODate,
    parseLocalDate,
    openEditModal: (id) => openTaskEditor(id),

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

        const savedZoom = storage.get(KEYS.ganttZoom, 'dia');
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
                if (p) { projName = p.name; projColor = safeColor(p.color); }
            }

            html += `<div class="gantt-project-header" style="grid-column: 1 / -1; grid-row: ${currentRow}; border-left: 4px solid ${projColor}; color: ${projColor};">${escapeHtml(projName)}</div>`;
            currentRow++;

            tasksByProject[projectId].forEach(task => {
                html += `<div class="gantt-label-item" style="grid-column: 1; grid-row: ${currentRow};">↳ ${escapeHtml(task.title)}</div>`;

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
                         data-title="${escapeHtml(task.title)}" data-start="${task.startDate}" data-due="${task.dueDate}" data-percent="${percent}">
                        <div class="gantt-bar" style="background: ${projColor};">
                            <div class="gantt-resize-handle left"></div>
                            <div class="gantt-bar-progress" style="width: ${percent}%;"></div>
                            <span>${escapeHtml(task.title)}</span>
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
                    <h4>${escapeHtml(title)}</h4>
                    <p>📅 Inicio: ${escapeHtml(start)}</p>
                    <p>🎯 Entrega: ${escapeHtml(due)}</p>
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
        
        storage.set(KEYS.ganttZoom, level);
        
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
        const savedZoom = storage.get(KEYS.ganttZoom, 'dia');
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

};

export function render() {
    Gantt.renderGantt();
}
