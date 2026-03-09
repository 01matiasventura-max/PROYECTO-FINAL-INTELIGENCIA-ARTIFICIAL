/**
 * ✅ BFS (Breadth-First Search / Búsqueda en amplitud)
 * 
 * Parámetros:
 * - adj: lista de adyacencia (grafo)
 * - startId: nodo inicial
 * - goalId: nodo objetivo
 * 
 * Retorna:
 * - visitedOrder: orden en que se visitan los nodos (para dibujar celeste)
 * - path: camino encontrado (azul)
 * - parent: relación hijo → padre
 */
export function bfs(adj, startId, goalId) {

    // 🔹 Cola (FIFO): primero en entrar, primero en salir
    const queue = [startId];

    // 🔹 Conjunto de visitados (evita ciclos)
    const visited = new Set([startId]);

    // 🔹 Mapa de padres (para reconstruir el camino)
    const parent = new Map();

    // 🔹 Orden de exploración
    const visitedOrder = [];

    // 🔹 Para trazas (opcional)
    const traceSteps = [];
    let step = 0;

    // Mientras haya nodos en la cola
    while (queue.length > 0) {

        // Extrae el primer elemento de la cola
        const cur = queue.shift();

        // Lo agregamos al orden de visita
        visitedOrder.push(cur);

        // registrar paso
        step++;
        traceSteps.push({
            step,
            currentId: cur,
            frontierSize: queue.length,
            discoveredNeighbors: []
        });

        // ✅ Si encontramos el objetivo, terminamos
        if (cur === goalId) break;

        // Obtenemos vecinos del nodo actual
        const neighbors = adj.get(cur) || [];

        // Recorremos cada vecino
        for (const { to } of neighbors) {

            // Si no ha sido visitado
            if (!visited.has(to)) {

                // Lo marcamos como visitado
                visited.add(to);

                // Guardamos de dónde viene (para reconstruir ruta)
                parent.set(to, cur);

                // Lo agregamos a la cola
                queue.push(to);

                // anotar vecino descubierto en este paso
                traceSteps[traceSteps.length - 1].discoveredNeighbors.push(to);
            }
        }
    }

    // Reconstruimos el camino desde goal hasta start
    const path = reconstructPath(parent, startId, goalId);

    return { visitedOrder, path, parent, traceSteps };
}


/**
 * ✅ reconstructPath
 * Reconstruye la ruta desde goal hacia start usando los padres
 */
function reconstructPath(parent, startId, goalId) {

    // Caso trivial: start = goal
    if (startId === goalId) return [startId];

    // Si nunca llegamos al goal
    if (!parent.has(goalId)) return [];

    const path = [];
    let cur = goalId;

    // Retrocede desde goal hasta start
    while (cur !== undefined) {
        path.push(cur);

        if (cur === startId) break;

        cur = parent.get(cur);
    }

    // Invierte para obtener start → goal
    path.reverse();

    // Validación final
    return path[0] === startId ? path : [];
}