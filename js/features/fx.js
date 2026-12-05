// js/features/fx.js
// Efectos de recompensa. Respetan "reducir movimiento" del sistema operativo.
// Los estilos viven en CSS (antes se inyectaba un <style> desde JS).

import { prefersReducedMotion } from '../utils/dom.js';

const BURST_COLORS = ['#10b981', '#34d399', '#059669', '#00a3ff', '#fbbf24'];
const PIXEL_COLORS = ['#ffcc00', '#00ff9f', '#00d4ff', '#ff003c', '#ffffff'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Explosión de partículas desde el centro de `rect` (al completar una tarea). */
export function successBurst(rect) {
    if (!rect || prefersReducedMotion()) return;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < 35; i++) {
        const particle = document.createElement('div');
        particle.className = 'success-particle';
        const size = Math.random() * 8 + 4;
        Object.assign(particle.style, {
            width: `${size}px`, height: `${size}px`,
            background: pick(BURST_COLORS),
            left: `${centerX}px`, top: `${centerY}px`
        });

        const angle = Math.random() * Math.PI * 2;
        const velocity = Math.random() * 180 + 50;
        const tx = Math.cos(angle) * velocity;
        const ty = Math.sin(angle) * velocity - 60; // ligera tendencia hacia arriba

        const animation = particle.animate([
            { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
            { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0)`, opacity: 0 }
        ], { duration: Math.random() * 600 + 500, easing: 'cubic-bezier(0.25, 1, 0.5, 1)', fill: 'forwards' });
        animation.onfinish = () => particle.remove();
        fragment.append(particle);
    }
    document.body.append(fragment);
}

/** Pantalla "MISSION PASSED" al completar un Pomodoro. Llama a onContinue al cerrarla. */
export function missionPassed(onContinue) {
    const overlay = document.createElement('div');
    overlay.className = 'mission-passed';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Sesión de enfoque completada');
    overlay.innerHTML = `
        <div class="mp-flash"></div>
        <div class="mp-content">
            <h1 class="mp-title">MISSION PASSED</h1>
            <p class="mp-subtitle">RESPECT +</p>
            <p class="mp-stats">POWER LEVEL UP &nbsp;|&nbsp; +25 MIN XP</p>
            <button type="button" class="btn-primary mp-continue">CONTINUE</button>
        </div>
    `;

    if (!prefersReducedMotion()) {
        for (let i = 0; i < 50; i++) {
            const p = document.createElement('div');
            p.className = 'pixel-particle';
            p.style.background = pick(PIXEL_COLORS);
            const angle = Math.random() * Math.PI * 2;
            const velocity = 150 + Math.random() * 500;
            const tx = Math.cos(angle) * velocity;
            const ty = Math.sin(angle) * velocity - 250;
            p.animate([
                { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
                { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(0)`, opacity: 0 }
            ], { duration: 1500 + Math.random() * 1000, easing: 'cubic-bezier(0.25, 1, 0.5, 1)', fill: 'forwards', delay: 800 });
            overlay.append(p);
        }
    }

    document.body.append(overlay);
    const button = overlay.querySelector('.mp-continue');
    button.focus();
    button.addEventListener('click', () => {
        overlay.remove();
        onContinue?.();
    }, { once: true });
}
