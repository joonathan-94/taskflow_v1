// js/views/gantt/scale.js
// Constantes de geometría y conversión día <-> píxel.
//
// Clave del rediseño: TODA la geometría (barras, líneas, hoy, sombras) se
// calcula a partir del índice de día y la fila. Antes las dependencias se
// dibujaban midiendo el DOM con getBoundingClientRect() y setTimeout(10/400ms),
// por eso se desalineaban durante el zoom o si el DOM aún no estaba pintado.

export const ROW_HEIGHT = 44;
export const BAR_HEIGHT = 26;
export const SUMMARY_HEIGHT = 8;
export const MILESTONE_SIZE = 18;
export const MONTH_ROW_HEIGHT = 28;
export const HEADER_HEIGHT = 64;
export const MAX_DAYS = 730;
export const PADDING_BEFORE_DAYS = 7;
export const PADDING_AFTER_DAYS = 21;

export const ZOOMS = {
    dia:    { id: 'dia',    label: 'Día',    colWidth: 48 },
    semana: { id: 'semana', label: 'Semana', colWidth: 22 },
    mes:    { id: 'mes',    label: 'Mes',    colWidth: 9 }
};
/** De más lejano a más cercano (para Ctrl + rueda) */
export const ZOOM_ORDER = ['mes', 'semana', 'dia'];

export const rowTop = (row) => row * ROW_HEIGHT;
export const rowCenter = (row) => row * ROW_HEIGHT + ROW_HEIGHT / 2;

/**
 * Caja de una barra en coordenadas de la rejilla.
 * `range` permite previsualizar otro rango (durante un arrastre).
 */
export function barBox(item, colWidth, range = item) {
    const cy = rowCenter(item.row);
    if (item.milestone) {
        const cx = (range.endIdx + 0.5) * colWidth;
        const half = MILESTONE_SIZE / 2;
        return { left: cx - half, right: cx + half, width: MILESTONE_SIZE, top: cy - half, height: MILESTONE_SIZE, cy };
    }
    const inset = Math.min(3, colWidth * 0.15);
    const left = range.startIdx * colWidth + inset;
    const right = (range.endIdx + 1) * colWidth - inset;
    return { left, right, width: Math.max(right - left, 3), top: cy - BAR_HEIGHT / 2, height: BAR_HEIGHT, cy };
}
