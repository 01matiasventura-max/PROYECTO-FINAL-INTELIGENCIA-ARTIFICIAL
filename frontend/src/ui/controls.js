/**
 * ✅ bindControls()
 * Este módulo se encarga de:
 * - Leer elementos del HTML (selects, inputs, botones, labels)
 * - Manejar eventos (click en botones, mover slider)
 * - Mantener un pequeño estado interno (modo start/end)
 * - Exponer funciones "getter" y "handlers" para que tu main/controller lo use
 */
export function bindControls() {

    // 🔹 Select para elegir el algoritmo (BFS / DFS / ASTAR / DIJKSTRA)
    const algoSelect = document.getElementById("algoSelect");

    // 🔹 Input donde pones el radio (por ejemplo para "snap" o búsqueda de nodo cercano)
    const radiusInput = document.getElementById("radiusInput");

    // 🔹 Botones del UI
    const btnSetStart = document.getElementById("btnSetStart"); // activar modo START
    const btnSetEnd = document.getElementById("btnSetEnd");     // activar modo END
    const btnLoadGraph = document.getElementById("btnLoadGraph"); // cargar grafo desde backend
    const btnRun = document.getElementById("btnRun");           // ejecutar algoritmo
    const btnClear = document.getElementById("btnClear");       // limpiar mapa/datos

    // 🔹 Zona donde muestras mensajes al usuario
    const status = document.getElementById("status");

    // 🔹 Panel que muestra trazas del proceso
    const processOutput = document.getElementById("processOutput");

    // 🔹 Slider de progreso (sirve para "scrub" o controlar visualización/animación)
    const progressSlider = document.getElementById("progressSlider");

    // 🔹 Progreso extra (barra y texto) — deben existir en el HTML con estos IDs
    const progressBar = document.getElementById("progressBar");
    const progressText = document.getElementById("progressText");

    /**
     * ✅ state: estado interno del módulo
     * mode indica qué está esperando el sistema al hacer click en el mapa
     * - "start" => el siguiente click en mapa coloca START
     * - "end"   => el siguiente click en mapa coloca END
     * - null    => no se está colocando nada
     */
    const state = {
        mode: null, // "start" | "end" | null
    };

    /**
     * ✅ setProgress(percent, detailText)
     * Actualiza:
     * - Slider de progreso
     * - Barra de progreso
     * - Texto del porcentaje
     * 
     * percent se "clampa" entre 0 y 100
     */
    function setProgress(percent, detailText = "") {
        // Limita entre 0 y 100 y convierte a número seguro
        const p = Math.max(0, Math.min(100, Number(percent) || 0));

        // Actualiza slider (si existe)
        if (progressSlider) progressSlider.value = String(p);

        // Actualiza barra (si existe)
        if (progressBar) progressBar.value = p;

        // Actualiza texto: si te pasan un texto, lo usa, si no pone "XX%"
        if (progressText) progressText.textContent = detailText || `${p.toFixed(0)}%`;
    }

    /**
     * ✅ setStatus(msg)
     * Muestra mensajes al usuario (ej: "Haz clic en el mapa")
     */
    function setStatus(msg) {
        if (status) status.textContent = msg;
    }

    /**
     * ✅ resetProgress()
     * Reinicia todo el progreso a 0
     */
    function resetProgress() {
        if (progressBar) progressBar.value = 0;
        if (progressSlider) progressSlider.value = 0;
        if (progressText) progressText.textContent = "0%";
    }

    // ---------------------------------------------------
    // Process panel helpers
    // ---------------------------------------------------
    function setProcess(text) {
        if (processOutput) processOutput.value = text;
    }

    function appendProcess(line) {
        if (!processOutput) return;
        processOutput.value += line + "\n";
        processOutput.scrollTop = processOutput.scrollHeight;
    }

    function clearProcess() {
        if (processOutput) processOutput.value = "";
    }

    function getAnimate() {
        return true; // animación siempre activa
    }

    /**
     * ✅ onScrub(fn)
     * Permite que el usuario mueva el slider y se ejecute un callback
     * Sirve para:
     * - controlar una animación
     * - mostrar avance del recorrido
     * 
     * 'input' => mientras arrastras
     * 'change' => cuando sueltas el slider
     */
    function onScrub(fn) {
        if (!progressSlider) return;

        // Actualiza "en vivo" mientras arrastras
        progressSlider.addEventListener("input", (e) => {
            const v = Number(e.target.value || 0);
            fn(Math.max(0, Math.min(100, v)));
        });

        // Actualiza cuando terminas el arrastre (cuando sueltas)
        progressSlider.addEventListener("change", (e) => {
            const v = Number(e.target.value || 0);
            fn(Math.max(0, Math.min(100, v)));
        });
    }

    // =========================================================
    //  BOTONES START / END (cambian el modo interno)
    // =========================================================

    // Cuando haces clic en "Set Start":
    // - Cambia modo a "start"
    // - El siguiente click en el mapa colocará el START
    btnSetStart?.addEventListener("click", () => {
        state.mode = "start";
        setStatus("Modo: poner START. Haz clic en el mapa.");
    });

    // Cuando haces clic en "Set End":
    // - Cambia modo a "end"
    // - El siguiente click en el mapa colocará el END
    btnSetEnd?.addEventListener("click", () => {
        state.mode = "end";
        setStatus("Modo: poner END. Haz clic en el mapa.");
    });

    // =========================================================
    //  GETTERS (funciones para obtener valores del UI)
    // =========================================================

    /**
     *  getAlgorithm()
     * Devuelve el algoritmo seleccionado normalizado a mayúsculas:
     * "BFS" | "DFS" | "ASTAR"
     */
    function getAlgorithm() {
        return (algoSelect?.value || "astar").toString().toUpperCase();
    }

    /**
     * ✅ getRadius()
     * Devuelve el radio en número (con default 1000)
     * Si el valor no es válido, usa 1000
     */
    function getRadius() {
        const val = Number(radiusInput?.value || 1000);
        return Number.isFinite(val) ? val : 1000;
    }

    /**
     * ✅ getMode()
     * Devuelve el modo actual: "start", "end" o null
     */
    function getMode() {
        return state.mode;
    }

    /**
     * ✅ clearMode()
     * Resetea el modo a null (ya no se está colocando START/END)
     */
    function clearMode() {
        state.mode = null;
    }

    // =========================================================
    // ✅ EVENT BINDERS (conectan botones con funciones externas)
    // =========================================================

    /**
     * ✅ onLoadGraph(fn)
     * Cuando el usuario hace click en "Load Graph", ejecuta fn()
     */
    function onLoadGraph(fn) {
        btnLoadGraph?.addEventListener("click", fn);
    }

    /**
     *  onRun(fn)
     * Cuando el usuario hace click en "Run", ejecuta fn()
     * Si el botón no existe, muestra warning en consola
     */
    function onRun(fn) {
        if (!btnRun) {
            console.warn('Falta el botón con id="btnRun" en el HTML');
            return;
        }
        btnRun.addEventListener("click", fn);
    }

    /**
     *  onClear(fn)
     * Cuando el usuario hace click en "Clear", ejecuta fn()
     */
    function onClear(fn) {
        btnClear?.addEventListener("click", fn);
    }

    /**
     * onAlgoChange(fn)
     * Cuando el usuario cambia el algoritmo en el select, ejecuta fn()
     */
    function onAlgoChange(fn) {
        algoSelect?.addEventListener("change", fn);
    }

    /**
     * onPrev(fn) / onNext(fn)
     * Botones de paso anterior y siguiente
     */
    const btnPrev = document.getElementById("btnPrev");
    const btnNext = document.getElementById("btnNext");

    function onPrev(fn) { btnPrev?.addEventListener("click", fn); }
    function onNext(fn) { btnNext?.addEventListener("click", fn); }

    // =========================================================
    //  RETURN: API pública del módulo
    // Esto se usa desde main.js/controller.js
    // =========================================================
    return {
        // getters
        getAlgorithm,
        getRadius,

        // eventos de botones
        onLoadGraph,
        onRun,
        onClear,
        onAlgoChange,
        onPrev,
        onNext,

        // mensajes al usuario
        setStatus,

        // modo start/end
        getMode,
        clearMode,

        // progreso / slider
        setProgress,
        resetProgress,
        onScrub,

        // proceso trace
        setProcess,
        appendProcess,
        clearProcess,
        getAnimate,
    };
}