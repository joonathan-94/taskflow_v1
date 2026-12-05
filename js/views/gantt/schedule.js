// js/views/gantt/schedule.js
// Ruta crítica (CPM) y conflictos de dependencias.
//
// Antes "crítica" significaba "tiene alguna dependencia", lo que marcaba casi
// todo. Ahora se calcula la HOLGURA TOTAL de cada tarea con una pasada hacia
// atrás del método de la ruta crítica:
//
//   LF(tarea) = min( LS(sucesora) - 1 )   o el fin del proyecto si no tiene sucesoras
//   LS(tarea) = LF(tarea) - duración + 1
//   holgura   = LF(tarea) - fin programado
//
// Holgura <= 0  => retrasar la tarea retrasa el proyecto (ruta crítica).
// Holgura < 0   => el plan es inviable: una sucesora empieza antes de que su
//                  predecesora termine (conflicto fin -> inicio).

export function computeSchedule(model) {
    const { items, itemById, groups } = model;
    const successors = new Map(items.map(i => [i.task.id, []]));
    for (const it of items) {
        const from = it.task.dependencyId && itemById.get(it.task.dependencyId);
        if (from) successors.get(from.task.id).push(it);
    }

    const projectEnd = new Map(groups.map(g => [g.id, g.endIdx]));
    const latestFinish = new Map();

    const visit = (it, path) => {
        const id = it.task.id;
        if (latestFinish.has(id)) return latestFinish.get(id);
        let lf = projectEnd.get(it.group.id);
        if (!path.has(id)) { // protección ante ciclos en datos antiguos
            path.add(id);
            for (const next of successors.get(id)) {
                const nextLatestStart = visit(next, path) - (next.endIdx - next.startIdx);
                lf = Math.min(lf, nextLatestStart - 1);
            }
            path.delete(id);
        }
        latestFinish.set(id, lf);
        return lf;
    };

    for (const it of items) {
        it.float = visit(it, new Set()) - it.endIdx;
        it.critical = it.task.status !== 'completed' && it.float <= 0;
        it.successorCount = successors.get(it.task.id).length;
    }

    const links = [];
    for (const it of items) {
        const from = it.task.dependencyId && itemById.get(it.task.dependencyId);
        if (!from) continue;
        const gap = it.startIdx - from.endIdx - 1; // días libres entre fin e inicio
        const conflict = gap < 0 && from.task.status !== 'completed' && it.task.status !== 'completed';
        it.blockedBy = from;
        if (conflict) it.conflict = true;
        links.push({
            id: `${from.task.id}>${it.task.id}`,
            from,
            to: it,
            gap,
            conflict,
            critical: from.critical && it.critical && gap <= 0
        });
    }

    return { links, conflicts: items.filter(i => i.conflict) };
}
