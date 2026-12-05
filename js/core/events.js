// js/core/events.js
// Bus de eventos mínimo para desacoplar módulos (evita imports circulares:
// las vistas piden "re-renderizar" sin conocer al router).
//
// Eventos usados:
//   'render'            -> volver a dibujar la vista actual
//   'navigate'          -> cambiar de vista (detail = id de la vista)
//   'projects:changed'  -> volver a dibujar la lista de proyectos

const target = new EventTarget();

export const bus = {
    on(type, handler, options) {
        const listener = (event) => handler(event.detail);
        target.addEventListener(type, listener, options);
        return () => target.removeEventListener(type, listener);
    },
    emit(type, detail) {
        target.dispatchEvent(new CustomEvent(type, { detail }));
    }
};

export const requestRender = () => bus.emit('render');
export const requestNavigate = (view) => bus.emit('navigate', view);
