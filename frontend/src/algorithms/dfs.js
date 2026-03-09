/**
 * ✅ DFS (Depth-First Search / Búsqueda en profundidad)
 * 
 * Parámetros:
 * - adj: lista de adyacencia (grafo)
 * - startId: nodo inicial
 * - goalId: nodo objetivo
 * 
 * Retorna:
 * - visitedOrder: orden de exploración (para dibujar)
 * - path: camino encontrado (NO garantiza el más corto)
 * - parent: mapa de padres (para reconstruir ruta)
 */
export function dfs(adj, startId, goalId) {

    // 🔹 Pila (LIFO): último en entrar, primero en salir
    const stack = [startId];

    // 🔹 Conjunto de visitados (evita ciclos)
    const visited = new Set();

    // 🔹 Mapa de padres
    const parent = new Map();

    // 🔹 Orden de visita
    const visitedOrder = [];

    // 👇 trazas
    const traceSteps = [];
    let step = 0;

    // Mientras haya nodos en la pila
    while (stack.length > 0) {

        // Saca el último nodo agregado (profundiza)
        const cur = stack.pop();

        // Si ya fue visitado, lo ignoramos
        if (visited.has(cur)) continue;

        // Marcamos como visitado
        visited.add(cur);

        // Guardamos el orden
        visitedOrder.push(cur);

        // registrar paso
        step++;
        traceSteps.push({
            step,
            currentId: cur,
            frontierSize: stack.length,
            discoveredNeighbors: []
        });

        // ✅ Si llegamos al objetivo, terminamos
        if (cur === goalId) break;

        // Obtenemos vecinos
        const neighbors = adj.get(cur) || [];

        /**
         * 🔹 IMPORTANTE
         * Recorremos al revés para mantener orden correcto
         * (simula comportamiento recursivo)
         */
        for (let i = neighbors.length - 1; i >= 0; i--) {
            const to = neighbors[i].to;

            if (!visited.has(to)) {

                // Guardamos el padre solo si no existe
                if (!parent.has(to)) parent.set(to, cur);

                // Agregamos a la pila (profundiza)
                stack.push(to);

                // anotar vecino descubierto
                traceSteps[traceSteps.length - 1].discoveredNeighbors.push(to);
            }
        }
    }

    // Reconstruimos el camino
    const path = reconstructPath(parent, startId, goalId);

    return { visitedOrder, path, parent, traceSteps };
}


/**
 * ✅ reconstructPath
 * Igual que en BFS, reconstruye desde goal → start
 */
function reconstructPath(parent, startId, goalId) {

    if (startId === goalId) return [startId];
    if (!parent.has(goalId)) return [];

    const path = [];
    let cur = goalId;

    while (cur !== undefined) {
        path.push(cur);

        if (cur === startId) break;

        cur = parent.get(cur);
    }

    path.reverse();

    return path[0] === startId ? path : [];
}