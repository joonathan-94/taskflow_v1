// js/core/db.js
// Capa de persistencia sobre IndexedDB. Todas las operaciones devuelven Promesas
// y resuelven cuando la TRANSACCIÓN termina (oncomplete), no cuando termina la
// petición individual: así se garantiza que el dato quedó escrito en disco.

export const DB = {
    dbName: 'TaskFlowDB_v3',
    version: 1,
    instance: null,

    // Migraciones por versión: para cambiar el esquema, añade `2: (db, tx) => {...}`
    // y sube `version`. Cada una se ejecuta solo si la BD es anterior a esa versión.
    migrations: {
        1: (db) => {
            db.createObjectStore('tasks', { keyPath: 'id' });
            db.createObjectStore('projects', { keyPath: 'id' });
        }
    },

    // Inicializar la base de datos
    init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                const transaction = event.target.transaction;
                for (let v = event.oldVersion + 1; v <= event.newVersion; v++) {
                    if (this.migrations[v]) this.migrations[v](db, transaction);
                }
            };

            request.onsuccess = (event) => {
                this.instance = event.target.result;
                // Otra pestaña pide actualizar el esquema: cerramos para no bloquearla
                this.instance.onversionchange = () => {
                    this.instance.close();
                    alert('La base de datos se actualizó en otra pestaña. Recarga la página.');
                };
                resolve(this.instance);
            };

            request.onblocked = () => {
                console.warn('Apertura de IndexedDB bloqueada: cierra otras pestañas de TaskFlow.');
            };

            request.onerror = (event) => {
                console.error("Error al abrir IndexedDB:", event.target.error);
                reject(event.target.error);
            };
        });
    },

    // Ejecuta `work(stores)` dentro de una transacción y resuelve al completarse.
    // `work` puede devolver una IDBRequest: su resultado será el valor de la promesa.
    _run(storeNames, mode, work) {
        return new Promise((resolve, reject) => {
            const names = Array.isArray(storeNames) ? storeNames : [storeNames];
            let transaction;
            try {
                transaction = this.instance.transaction(names, mode);
            } catch (err) {
                reject(err);
                return;
            }
            const stores = names.map(n => transaction.objectStore(n));
            const request = work(...stores);

            transaction.oncomplete = () => resolve(request ? request.result : undefined);
            transaction.onerror = () => reject(transaction.error);
            transaction.onabort = () => reject(transaction.error);
        });
    },

    // Obtener todos los registros de un store
    getAll(storeName) {
        return this._run(storeName, 'readonly', (store) => store.getAll());
    },

    // Guardar (crear o actualizar) un registro
    save(storeName, item) {
        return this._run(storeName, 'readwrite', (store) => store.put(item));
    },

    // Guardar varios registros en UNA transacción (todo o nada)
    bulkSave(storeName, items) {
        return this._run(storeName, 'readwrite', (store) => {
            items.forEach(item => store.put(item));
        });
    },

    // Eliminar un registro
    delete(storeName, id) {
        return this._run(storeName, 'readwrite', (store) => store.delete(id));
    },

    // Reemplaza el contenido completo de varios stores en UNA sola transacción (atómico)
    replaceAll(data) {
        const storeNames = Object.keys(data);
        return this._run(storeNames, 'readwrite', (...stores) => {
            stores.forEach((store, i) => {
                store.clear();
                data[storeNames[i]].forEach(item => store.put(item));
            });
        });
    }
};
