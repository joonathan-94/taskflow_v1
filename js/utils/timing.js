// js/utils/timing.js

/** Retrasa `fn` hasta que pasen `wait` ms sin llamadas. Expone .flush() para forzarla. */
export function debounce(fn, wait = 300) {
    let timer = null;
    let lastArgs = null;
    const debounced = (...args) => {
        lastArgs = args;
        clearTimeout(timer);
        timer = setTimeout(() => { timer = null; fn(...lastArgs); }, wait);
    };
    debounced.flush = () => {
        if (timer === null) return;
        clearTimeout(timer);
        timer = null;
        fn(...lastArgs);
    };
    return debounced;
}

/** Promesa que resuelve en el siguiente frame (DOM ya pintado / medible). */
export const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
