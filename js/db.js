// js/db.js
// Patrón de diseño: Módulo (IIFE o un Objeto Literal). Usaremos un Objeto constante.

const DB = {
    dbName: 'TaskFlowDB_v3',
    version: 1,
    instance: null,

    // Inicializar la base de datos
    init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                // Tabla de Tareas
                if (!db.objectStoreNames.contains('tasks')) {
                    db.createObjectStore('tasks', { keyPath: 'id' });
                }
                // Nueva Tabla de Proyectos
                if (!db.objectStoreNames.contains('projects')) {
                    db.createObjectStore('projects', { keyPath: 'id' });
                }
            };

            request.onsuccess = (event) => {
                this.instance = event.target.result;
                resolve(this.instance);
            };

            request.onerror = (event) => {
                console.error("Error al abrir IndexedDB:", event.target.error);
                reject(event.target.error);
            };
        });
    },

    // Método genérico para obtener todos los registros de una tabla (store)
    getAll(storeName) {
        return new Promise((resolve, reject) => {
            const transaction = this.instance.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    },

    // Método genérico para guardar (crear o actualizar) un registro
    save(storeName, item) {
        return new Promise((resolve, reject) => {
            const transaction = this.instance.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.put(item);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    },

    // Reemplaza el contenido completo de varios stores en UNA sola transacción (atómico)
    replaceAll(data) {
        const storeNames = Object.keys(data);
        return new Promise((resolve, reject) => {
            const transaction = this.instance.transaction(storeNames, 'readwrite');
            storeNames.forEach(name => {
                const store = transaction.objectStore(name);
                store.clear();
                data[name].forEach(item => store.put(item));
            });
            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error);
            transaction.onabort = () => reject(transaction.error);
        });
    },

    // Método genérico para eliminar un registro
    delete(storeName, id) {
        return new Promise((resolve, reject) => {
            const transaction = this.instance.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.delete(id);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }
};