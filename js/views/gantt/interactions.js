// js/views/gantt/interactions.js
// Interacción del Gantt con Pointer Events.
//
// - Arrastrar barra: mueve fechas. Bordes: cambian inicio/vencimiento.
//   Vista previa en vivo (barra, dependencias y tooltip con fechas nuevas),
//   ajuste a días completos, Esc cancela y el aviso permite "Deshacer".
// - Punto ● de una barra: arrastrar hasta otra tarea crea la dependencia
//   (valida ciclos, duplicados y pide confirmar si reemplaza otra).
// - Clic en una línea: elimina la dependencia (con "Deshacer").
// - Teclado: Enter edita; ← → mueve un día; Mayús + ← → cambia la duración.
// - Ctrl + rueda: zoom anclado al puntero. Clic en etiqueta: ir a la barra.
//
// setPointerCapture() envía el resto del gesto a la barra: ya no hacen falta
// listeners en document que antes se acumulaban en cada render.

import { State } from '../../core/state.js';
import { requestRender } from '../../core/events.js';
import { html, setHTML } from '../../utils/dom.js';
import { addDays, toLocalISODate } from '../../utils/date.js';
import { shortId, STATUSES } from '../../utils/format.js';
import { storage, KEYS } from '../../utils/storage.js';
import { notify } from '../../ui/toast.js';
import { openTaskEditor } from '../../features/task-form.js';
import { ZOOM_ORDER, ROW_HEIGHT, HEADER_HEIGHT, barBox, rowTop } from './scale.js';
import { updateLinksFor } from './links.js';

const DRAG_THRESHOLD = 4;
const EDGE_SCROLL_ZONE = 48;
const EDGE_SCROLL_STEP = 16;
const ZOOM_THROTTLE_MS = 250;

const days = (n) => `${n} ${Math.abs(n) === 1 ? 'día' : 'días'}`;
const fmtLong = (d) => d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtShort = (d) => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

export function bindGantt({ root, model, schedule, view, signal, colWidth, collapsed }) {
    const scroll = root.querySelector('.gantt-scroll');
    const body = root.querySelector('.gantt-body');
    const grid = root.querySelector('.gantt-grid');
    const labels = root.querySelector('.gantt-labels');
    const svg = root.querySelector('.gantt-links');
    const tooltip = root.querySelector('.gantt-tooltip');
    const band = root.querySelector('.gantt-hover-band');
    const on = (target, type, handler, options = {}) => target.addEventListener(type, handler, { signal, ...options });

    const dateAt = (idx) => addDays(model.rangeStart, idx);
    const barEl = (id) => grid.querySelector(`.gantt-bar[data-id="${CSS.escape(id)}"]`);
    const labelWidth = () => labels.offsetWidth;

    let drag = null;
    let busy = false;

    // =====================================================================
    // Tooltip
    // =====================================================================
    function placeTooltip(x, y) {
        const pad = 16;
        const { width, height } = tooltip.getBoundingClientRect();
        let left = x + pad;
        let top = y + pad;
        if (left + width > window.innerWidth - 8) left = x - width - pad;
        if (top + height > window.innerHeight - 8) top = y - height - pad;
        tooltip.style.left = `${Math.max(8, left)}px`;
        tooltip.style.top = `${Math.max(8, top)}px`;
    }
    function showTooltip(content, x, y) {
        setHTML(tooltip, content);
        tooltip.classList.add('is-visible');
        placeTooltip(x, y);
    }
    const hideTooltip = () => tooltip.classList.remove('is-visible');

    function floatInfo(it) {
        if (it.task.status === 'completed') return null;
        if (it.float < 0) return { text: `${days(it.float)} · conflicto`, danger: true };
        if (it.float === 0) return { text: '0 días · ruta crítica', danger: true };
        return { text: days(it.float), danger: false };
    }
    function planInfo(it) {
        if (!it.baseline) return null;
        if (it.slip > 0) return { text: `+${days(it.slip)} de retraso`, danger: true };
        if (it.slip < 0) return { text: `${days(-it.slip)} de adelanto`, danger: false };
        return { text: 'Según lo planificado', danger: false };
    }

    function taskTooltip(it) {
        const t = it.task;
        const float = floatInfo(it);
        const plan = planInfo(it);
        return html`
            <div class="gtt__head"><span class="gtt__dot" style="--bar-color:${it.color}"></span><strong>${t.title}</strong></div>
            <div class="gtt__meta">${shortId(t.id)} · ${it.group.name}</div>
            <dl class="gtt__grid">
                ${it.milestone
                    ? html`<dt>Hito</dt><dd>${fmtLong(it.end)}${t.dueTime ? ` · ${t.dueTime}` : ''}</dd>`
                    : html`
                        <dt>Inicio</dt><dd>${fmtLong(it.start)}${t.startTime ? ` · ${t.startTime}` : ''}</dd>
                        <dt>Entrega</dt><dd>${fmtLong(it.end)}${t.dueTime ? ` · ${t.dueTime}` : ''}</dd>
                        <dt>Duración</dt><dd>${days(it.duration)}</dd>`}
                <dt>Estado</dt><dd>${(STATUSES[t.status] || STATUSES.pending).label} · ${it.progress}%</dd>
                ${float ? html`<dt>Holgura</dt><dd class="${float.danger ? 'is-danger' : ''}">${float.text}</dd>` : ''}
                ${plan ? html`<dt>Plan</dt><dd class="${plan.danger ? 'is-danger' : ''}">${plan.text}</dd>` : ''}
                ${it.blockedBy ? html`<dt>Depende de</dt><dd>${it.blockedBy.task.title}</dd>` : ''}
            </dl>
            ${it.conflict ? html`<p class="gtt__warn">⚠ Empieza antes de que termine «${it.blockedBy.task.title}»</p>` : ''}
            ${it.overdue ? html`<p class="gtt__warn">⏰ Vencida y sin completar</p>` : ''}
            <p class="gtt__hint">Doble clic para editar</p>`;
    }

    function dragTooltip(d) {
        const r = d.range || d.item;
        const delta = d.type === 'resize-start' ? r.startIdx - d.item.startIdx : r.endIdx - d.item.endIdx;
        const dates = d.item.milestone ? fmtLong(dateAt(r.endIdx)) : `${fmtShort(dateAt(r.startIdx))} → ${fmtShort(dateAt(r.endIdx))}`;
        return html`
            <div class="gtt__head"><strong>${d.item.task.title}</strong></div>
            <div class="gtt__drag">${dates}${d.item.milestone ? '' : html` <span class="gtt__muted">(${days(r.endIdx - r.startIdx + 1)})</span>`}</div>
            <div class="gtt__delta ${delta === 0 ? '' : delta > 0 ? 'is-later' : 'is-earlier'}">${delta === 0 ? 'Sin cambios' : `${delta > 0 ? '+' : '−'}${days(Math.abs(delta))}`}</div>`;
    }

    on(grid, 'pointerover', (e) => {
        if (drag) return;
        const el = e.target.closest('.gantt-bar');
        if (el) showTooltip(taskTooltip(model.itemById.get(el.dataset.id)), e.clientX, e.clientY);
    });
    on(grid, 'pointerout', (e) => {
        const el = e.target.closest('.gantt-bar');
        if (el && !drag && !el.contains(e.relatedTarget)) hideTooltip();
    });

    // =====================================================================
    // Fila resaltada (sincroniza etiqueta y rejilla)
    // =====================================================================
    let hoverRow = -1;
    function setHoverRow(row) {
        if (row === hoverRow) return;
        labels.querySelector('.gantt-label.is-hover')?.classList.remove('is-hover');
        hoverRow = row;
        const valid = row >= 0 && row < model.rows.length;
        band.classList.toggle('is-visible', valid);
        if (!valid) return;
        band.style.transform = `translateY(${row * ROW_HEIGHT}px)`;
        labels.querySelector(`.gantt-label[data-row="${row}"]`)?.classList.add('is-hover');
    }
    on(body, 'pointermove', (e) => {
        if (drag) return;
        setHoverRow(Math.floor((e.clientY - body.getBoundingClientRect().top) / ROW_HEIGHT));
        if (tooltip.classList.contains('is-visible')) placeTooltip(e.clientX, e.clientY);
    });
    on(body, 'pointerleave', () => setHoverRow(-1));

    // =====================================================================
    // Arrastre de barras
    // =====================================================================
    function previewRange(it, type, delta) {
        if (type === 'move') return { startIdx: it.startIdx + delta, endIdx: it.endIdx + delta };
        if (type === 'resize-start') return { startIdx: Math.min(it.startIdx + delta, it.endIdx), endIdx: it.endIdx };
        return { startIdx: it.startIdx, endIdx: Math.max(it.endIdx + delta, it.startIdx) };
    }

    function applyPreview(item, range) {
        const id = item.task.id;
        const box = barBox(item, colWidth, range);
        const el = barEl(id);
        el.style.left = `${box.left}px`;
        el.style.width = `${box.width}px`;
        const outside = grid.querySelector(`.gantt-bar__outside[data-for="${CSS.escape(id)}"]`);
        if (outside) outside.style.left = `${box.right + 18}px`;
        updateLinksFor(svg, schedule.links, id, colWidth, new Map([[id, range]]));
    }

    function autoScroll(clientX) {
        const rect = scroll.getBoundingClientRect();
        if (clientX > rect.right - EDGE_SCROLL_ZONE) scroll.scrollLeft += EDGE_SCROLL_STEP;
        else if (clientX < rect.left + labelWidth() + EDGE_SCROLL_ZONE) scroll.scrollLeft -= EDGE_SCROLL_STEP;
    }

    function endDrag(d) {
        d.bar.classList.remove('is-dragging', 'is-link-source');
        root.classList.remove('is-dragging', 'is-linking');
        document.documentElement.classList.remove('is-gantt-dragging');
        if (d.bar.hasPointerCapture?.(d.pointerId)) d.bar.releasePointerCapture(d.pointerId);
        hideTooltip();
    }

    function cancelDrag() {
        const d = drag;
        drag = null;
        if (!d) return;
        endDrag(d);
        if (d.kind === 'link') clearLinkDraft(d);
        else if (d.moved) applyPreview(d.item, d.item);
    }

    /** ¿El nuevo rango deja la tarea en conflicto con sus dependencias? */
    function createsConflict(item, range) {
        const pred = item.blockedBy;
        if (pred && pred.task.status !== 'completed' && range.startIdx <= pred.endIdx) return true;
        return schedule.links.some(l => l.from === item && l.to.task.status !== 'completed' && l.to.startIdx <= range.endIdx);
    }

    async function commitRange(item, range, { keyboard = false } = {}) {
        const id = item.task.id;
        const before = { startDate: item.task.startDate || '', dueDate: item.task.dueDate };
        const patch = { dueDate: toLocalISODate(dateAt(range.endIdx)) };
        if (!item.milestone) patch.startDate = toLocalISODate(dateAt(range.startIdx));

        busy = true;
        try {
            await State.updateTask(id, patch);
        } finally {
            busy = false;
        }
        view.flashId = id;
        if (keyboard) view.focusId = id;
        requestRender();
        if (keyboard) return;

        const conflict = createsConflict(item, range);
        const dates = item.milestone ? fmtShort(dateAt(range.endIdx)) : `${fmtShort(dateAt(range.startIdx))} → ${fmtShort(dateAt(range.endIdx))}`;
        notify(`«${item.task.title}» reprogramada: ${dates}.${conflict ? ' ⚠ Ahora choca con sus dependencias.' : ''}`, {
            type: conflict ? 'warning' : 'success',
            timeout: 6000,
            action: {
                label: 'Deshacer',
                onClick: async () => { await State.updateTask(id, before); view.flashId = id; requestRender(); }
            }
        });
    }

    on(grid, 'pointerdown', (e) => {
        if (e.button !== 0 || drag || busy) return;
        const el = e.target.closest('.gantt-bar');
        if (!el) return;
        const item = model.itemById.get(el.dataset.id);
        if (!item) return;
        hideTooltip();

        const port = e.target.closest('.gantt-port');
        if (port) {
            e.preventDefault();
            startLink(e, item, el, port);
            return;
        }
        const handle = e.target.closest('.gantt-handle');
        const type = handle && !item.milestone ? (handle.dataset.edge === 'start' ? 'resize-start' : 'resize-end') : 'move';
        drag = { kind: 'bar', type, item, bar: el, pointerId: e.pointerId, startX: e.clientX, startScroll: scroll.scrollLeft, delta: 0, moved: false, range: null };
        el.setPointerCapture(e.pointerId);
        // Sin selección de texto en toda la página mientras dura el gesto
        window.getSelection()?.removeAllRanges();
        document.documentElement.classList.add('is-gantt-dragging');
    });

    on(grid, 'pointermove', (e) => {
        if (!drag || e.pointerId !== drag.pointerId) return;
        if (drag.kind === 'link') { moveLink(e); return; }

        const dx = e.clientX - drag.startX + (scroll.scrollLeft - drag.startScroll);
        if (!drag.moved) {
            if (Math.abs(dx) < DRAG_THRESHOLD) return;
            drag.moved = true;
            drag.bar.classList.add('is-dragging');
            root.classList.add('is-dragging');
            setHoverRow(-1);
        }
        autoScroll(e.clientX);
        const delta = Math.round(dx / colWidth);
        if (delta !== drag.delta || !drag.range) {
            drag.delta = delta;
            drag.range = previewRange(drag.item, drag.type, delta);
            applyPreview(drag.item, drag.range);
        }
        showTooltip(dragTooltip(drag), e.clientX, e.clientY);
    });

    on(grid, 'pointerup', (e) => {
        if (!drag || e.pointerId !== drag.pointerId) return;
        const d = drag;
        drag = null;
        endDrag(d);
        if (d.kind === 'link') { finishLink(d); return; }
        if (d.moved && d.range && (d.range.startIdx !== d.item.startIdx || d.range.endIdx !== d.item.endIdx)) {
            commitRange(d.item, d.range);
        }
    });
    on(grid, 'pointercancel', cancelDrag);
    // Esc durante un arrastre: se cancela (fase de captura para adelantarse a otros atajos)
    on(document, 'keydown', (e) => {
        if (e.key === 'Escape' && drag) { e.preventDefault(); e.stopImmediatePropagation(); cancelDrag(); }
    }, { capture: true });

    // =====================================================================
    // Crear dependencias arrastrando desde el punto ●
    // =====================================================================
    const draft = () => svg.querySelector('.gantt-link-draft');

    function startLink(e, item, el, port) {
        const box = barBox(item, colWidth);
        drag = { kind: 'link', item, bar: el, pointerId: e.pointerId, origin: [box.right + 8, box.cy], target: null };
        port.setPointerCapture(e.pointerId);
        root.classList.add('is-linking');
        document.documentElement.classList.add('is-gantt-dragging');
        el.classList.add('is-link-source');
    }

    function linkValidity(sourceId, targetId) {
        if (sourceId === targetId) return { ok: false, reason: 'Una tarea no puede depender de sí misma.' };
        const target = State.getTask(targetId);
        if (!target) return { ok: false, reason: 'Tarea no encontrada.' };
        if (target.dependencyId === sourceId) return { ok: false, reason: 'Esa dependencia ya existe.' };
        if (State.wouldCreateCycle(targetId, sourceId)) return { ok: false, reason: 'Crearía un ciclo de dependencias.' };
        return { ok: true };
    }

    function setLinkTarget(el) {
        if (drag.target?.el === el) return;
        drag.target?.el.classList.remove('is-link-valid', 'is-link-invalid');
        drag.target = null;
        if (!el) return;
        const validity = linkValidity(drag.item.task.id, el.dataset.id);
        el.classList.add(validity.ok ? 'is-link-valid' : 'is-link-invalid');
        drag.target = { el, id: el.dataset.id, ...validity };
    }

    function moveLink(e) {
        const rect = grid.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const [ox, oy] = drag.origin;
        const c = Math.max(40, Math.abs(x - ox) / 2);
        draft().setAttribute('d', `M ${ox} ${oy} C ${ox + c} ${oy}, ${x - c} ${y}, ${x} ${y}`);
        autoScroll(e.clientX);

        const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('.gantt-bar');
        setLinkTarget(over && grid.contains(over) ? over : null);

        const t = drag.target;
        const message = !t ? html`<span class="gtt__muted">Suelta sobre la tarea que debe esperar a «${drag.item.task.title}»</span>`
            : t.ok ? html`✅ «${State.getTask(t.id).title}» dependerá de «${drag.item.task.title}»`
            : html`⛔ ${t.reason}`;
        showTooltip(html`<div class="gtt__drag">${message}</div>`, e.clientX, e.clientY);
    }

    function clearLinkDraft(d) {
        draft()?.setAttribute('d', '');
        d.target?.el.classList.remove('is-link-valid', 'is-link-invalid');
    }

    async function finishLink(d) {
        clearLinkDraft(d);
        if (!d.target) return;
        if (!d.target.ok) { notify(d.target.reason, { type: 'warning' }); return; }

        const source = State.getTask(d.item.task.id);
        const target = State.getTask(d.target.id);
        if (target.dependencyId && target.dependencyId !== source.id) {
            const current = State.getTask(target.dependencyId);
            const ok = confirm(`«${target.title}» ya depende de «${current?.title || 'otra tarea'}».\n\nCada tarea admite una sola dependencia. ¿Reemplazarla por «${source.title}»?`);
            if (!ok) return;
        }

        const previous = target.dependencyId || null;
        await State.updateTask(target.id, { dependencyId: source.id });
        view.flashId = target.id;
        requestRender();

        const s = model.itemById.get(source.id);
        const t = model.itemById.get(target.id);
        const conflict = s && t && source.status !== 'completed' && t.startIdx <= s.endIdx;
        notify(conflict
            ? `Dependencia creada, pero «${target.title}» empieza antes de que termine «${source.title}».`
            : `«${target.title}» ahora depende de «${source.title}».`, {
            type: conflict ? 'warning' : 'success',
            timeout: 6000,
            action: { label: 'Deshacer', onClick: async () => { await State.updateTask(target.id, { dependencyId: previous }); requestRender(); } }
        });
    }

    // =====================================================================
    // Líneas: resaltar y eliminar
    // =====================================================================
    function highlightLink(g, active) {
        g.classList.toggle('is-hover', active);
        barEl(g.dataset.from)?.classList.toggle('is-related', active);
        barEl(g.dataset.to)?.classList.toggle('is-related', active);
    }
    on(svg, 'pointerover', (e) => {
        const g = e.target.closest('.gantt-link');
        if (g && !drag) highlightLink(g, true);
    });
    on(svg, 'pointerout', (e) => {
        const g = e.target.closest('.gantt-link');
        if (g && !g.contains(e.relatedTarget)) highlightLink(g, false);
    });
    on(svg, 'click', async (e) => {
        const g = e.target.closest('.gantt-link');
        if (!g) return;
        const from = State.getTask(g.dataset.from);
        const to = State.getTask(g.dataset.to);
        if (!from || !to || !confirm(`¿Eliminar la dependencia «${from.title}» → «${to.title}»?`)) return;
        await State.updateTask(to.id, { dependencyId: null });
        requestRender();
        notify('Dependencia eliminada.', {
            action: { label: 'Deshacer', onClick: async () => { await State.updateTask(to.id, { dependencyId: from.id }); requestRender(); } }
        });
    });

    // =====================================================================
    // Teclado y doble clic
    // =====================================================================
    on(grid, 'keydown', (e) => {
        const el = e.target.closest?.('.gantt-bar');
        if (!el || drag || busy) return;
        const item = model.itemById.get(el.dataset.id);
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTaskEditor(item.task.id); return; }
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const step = e.key === 'ArrowRight' ? 1 : -1;
        const range = previewRange(item, e.shiftKey && !item.milestone ? 'resize-end' : 'move', step);
        if (range.startIdx !== item.startIdx || range.endIdx !== item.endIdx) commitRange(item, range, { keyboard: true });
    });

    on(root, 'dblclick', (e) => {
        const el = e.target.closest('.gantt-bar, .gantt-label[data-id]');
        if (el) openTaskEditor(el.dataset.id);
    });

    // =====================================================================
    // Etiquetas: plegar grupos e ir a la barra
    // =====================================================================
    function toggleGroups(ids, collapse) {
        const set = collapsed.load();
        ids.forEach(id => {
            const value = collapse ?? !set.has(id);
            if (value) set.add(id); else set.delete(id);
        });
        collapsed.save(set);
        requestRender();
    }

    function reveal(item, { vertical = false } = {}) {
        if (item.row === null) return;
        const box = barBox(item, colWidth);
        const viewport = scroll.clientWidth - labelWidth();
        const visibleLeft = scroll.scrollLeft;
        const options = { behavior: 'smooth' };
        if (box.left < visibleLeft || box.right > visibleLeft + viewport) options.left = Math.max(0, box.left - viewport * 0.25);
        if (vertical) options.top = Math.max(0, rowTop(item.row) - (scroll.clientHeight - HEADER_HEIGHT) / 2);
        scroll.scrollTo(options);
        flash(barEl(item.task.id));
    }

    on(labels, 'click', (e) => {
        const group = e.target.closest('.gantt-label--group');
        if (group) { toggleGroups([group.dataset.group]); return; }
        const label = e.target.closest('.gantt-label[data-id]');
        if (label) reveal(model.itemById.get(label.dataset.id));
    });

    // =====================================================================
    // Barra de herramientas
    // =====================================================================
    function setZoom(level, clientX = null) {
        if (level === view.zoom || !level) return;
        const now = Date.now();
        if (now - view.lastZoomAt < ZOOM_THROTTLE_MS) return;
        view.lastZoomAt = now;

        // Ancla: la fecha bajo el puntero (o el centro) queda en el mismo sitio tras el zoom
        const offsetPx = clientX === null
            ? (scroll.clientWidth - labelWidth()) / 2
            : clientX - scroll.getBoundingClientRect().left - labelWidth();
        const idx = (scroll.scrollLeft + offsetPx) / colWidth;
        view.anchor = { date: dateAt(Math.floor(idx)), frac: idx - Math.floor(idx), offsetPx };
        view.position = { ...(view.position || {}), top: scroll.scrollTop };
        view.zoom = level;
        storage.set(KEYS.ganttZoom, level);
        requestRender();
    }

    function scrollToToday() {
        const viewport = scroll.clientWidth - labelWidth();
        scroll.scrollTo({ left: Math.max(0, (model.todayIdx + 0.5) * colWidth - viewport / 2), behavior: 'smooth' });
        const line = grid.querySelector('.gantt-today');
        if (line) { line.classList.remove('is-pulse'); void line.offsetWidth; line.classList.add('is-pulse'); }
    }

    function nextConflict() {
        const conflicts = schedule.conflicts;
        if (conflicts.length === 0) return;
        view.conflictIndex = (view.conflictIndex + 1) % conflicts.length;
        const item = conflicts[view.conflictIndex];
        if (item.row === null) { // está en un grupo plegado: se expande y se vuelve a intentar
            view.conflictIndex--;
            toggleGroups([item.group.id], false);
            return;
        }
        reveal(item, { vertical: true });
    }

    on(root.querySelector('.gantt-toolbar'), 'click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        switch (btn.dataset.action) {
            case 'zoom': setZoom(btn.dataset.zoom); break;
            case 'today': scrollToToday(); break;
            case 'critical':
                view.critical = !view.critical;
                root.classList.toggle('is-critical-mode', view.critical);
                btn.classList.toggle('active', view.critical);
                btn.setAttribute('aria-pressed', String(view.critical));
                break;
            case 'collapse-all': toggleGroups(model.groups.map(g => g.id), true); break;
            case 'expand-all': toggleGroups(model.groups.map(g => g.id), false); break;
            case 'next-conflict': nextConflict(); break;
        }
    });

    on(scroll, 'wheel', (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        const i = ZOOM_ORDER.indexOf(view.zoom);
        setZoom(ZOOM_ORDER[i + (e.deltaY < 0 ? 1 : -1)], e.clientX);
    }, { passive: false });

    // Guarda la posición como FECHA (no píxeles): sobrevive a cambios de rango y de zoom
    on(scroll, 'scroll', () => {
        const idx = scroll.scrollLeft / colWidth;
        view.position = { date: dateAt(Math.floor(idx)), frac: idx - Math.floor(idx), top: scroll.scrollTop };
        root.classList.toggle('is-scrolled-x', scroll.scrollLeft > 0);
        hideTooltip();
    }, { passive: true });
}

export function flash(el) {
    if (!el) return;
    el.classList.remove('is-flash');
    void el.offsetWidth; // reinicia la animación
    el.classList.add('is-flash');
}
