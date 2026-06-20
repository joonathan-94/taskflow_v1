// js/app.js

document.addEventListener('DOMContentLoaded', async () => {
    console.log("🚀 TaskFlow v3 arrancando...");

    try {
        // 1. Encender la base de datos
        await DB.init();
        
        // 2. Cargar los datos guardados a la memoria (State)
        await State.loadInitialData();
        
        // 3. Iniciar la Interfaz
        UI.init();

        console.log("✅ Aplicación lista y sincronizada.");
    } catch (error) {
        console.error("❌ Error crítico al iniciar la aplicación:", error);
        alert("Hubo un error al iniciar la base de datos local. Revisa la consola.");
    }
});