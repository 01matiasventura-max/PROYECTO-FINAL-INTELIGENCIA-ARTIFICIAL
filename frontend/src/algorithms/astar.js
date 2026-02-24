// Importa la heurística: distancia entre dos puntos (lat/lon) en metros
import { haversineMeters } from "./haversine.js";

/**
 * ✅ A* (A-star)
 * Parámetros:
 * - nodesMap: Map(id -> {id, lat, lon}) para obtener coordenadas rápido
 * - adj: Map(id -> [{to, weight}]) lista de adyacencia con pesos (distancias/costo)
 * - startId: id del nodo inicio
 * - goalId: id del nodo destino
 * 
 * Retorna:
 * - visitedOrder: orden de nodos explorados (para dibujar celeste)
 * - path: ruta final (para dibujar azul)
 * - parent: mapa de padres (cameFrom) para reconstruir camino
 */
export function astar(nodesMap, adj, startId, goalId) {

    // 🔹 open: conjunto de nodos "abiertos" (pendientes por explorar)
    // Se inicia con el nodo de partida.
    const open = new Set([startId]);

    // 🔹 cameFrom: para reconstruir el camino al final
    // cameFrom.set(hijo, padre)
    const cameFrom = new Map();

    // 🔹 gScore: costo real acumulado desde START hasta cada nodo
    // g(n) = costo de la ruta más barata encontrada hasta n
    const gScore = new Map();

    // 🔹 fScore: costo estimado total
    // f(n) = g(n) + h(n)
    const fScore = new Map();

    // Al inicio, el costo real para start es 0
    gScore.set(startId, 0);

    // Obtener coordenadas de inicio y meta
    const startNode = nodesMap.get(startId);
    const goalNode = nodesMap.get(goalId);

    // Heurística inicial: distancia aproximada desde start a goal (h(start))
    // Si faltan nodos, se pone 0 (para no romper)
    fScore.set(
        startId,
        startNode && goalNode ? haversineMeters(startNode, goalNode) : 0
    );

    // 🔹 visitedOrder: para guardar el orden de expansión (visitados)
    const visitedOrder = [];

    // Mientras existan nodos por explorar...
    while (open.size > 0) {

        // 🔹 Elegimos el nodo con menor fScore dentro de open
        let current = null;
        let bestF = Infinity;

        // Recorre todos los nodos en open y encuentra el de menor f(n)
        for (const id of open) {
            const f = fScore.get(id) ?? Infinity;
            if (f < bestF) {
                bestF = f;
                current = id;
            }
        }

        // Guardamos el nodo que vamos a expandir (para dibujar exploración)
        visitedOrder.push(current);

        // ✅ Si llegamos a la meta, reconstruimos el camino y terminamos
        if (current === goalId) {
            const path = reconstructPath(cameFrom, startId, goalId);
            return { visitedOrder, path, parent: cameFrom };
        }

        // Quitamos el nodo actual de open porque ya lo expandimos
        open.delete(current);

        // Tomamos sus vecinos desde la lista de adyacencia
        const neighbors = adj.get(current) || [];

        // Recorremos cada vecino (to) y su costo (weight)
        for (const { to, weight } of neighbors) {

            // 🔹 tentativeG: costo real si llegamos a "to" pasando por "current"
            // g(to) = g(current) + cost(current→to)
            const tentativeG = (gScore.get(current) ?? Infinity) + (weight ?? 1);

            // Si esta nueva ruta es mejor (más barata) que la que teníamos registrada:
            if (tentativeG < (gScore.get(to) ?? Infinity)) {

                // Actualizamos padre para reconstruir ruta
                cameFrom.set(to, current);

                // Guardamos mejor costo real para "to"
                gScore.set(to, tentativeG);

                // Calculamos heurística h(to) = distancia aproximada de "to" a la meta
                const toNode = nodesMap.get(to);
                const h = toNode && goalNode ? haversineMeters(toNode, goalNode) : 0;

                // f(to) = g(to) + h(to)
                fScore.set(to, tentativeG + h);

                // Aseguramos que "to" esté en open para ser explorado luego
                open.add(to);
            }
        }
    }

    // Si se termina el open y nunca llegamos al destino, no hay ruta
    return { visitedOrder, path: [], parent: cameFrom };
}

/**
 * ✅ reconstructPath()
 * Reconstruye la ruta usando cameFrom (padres)
 * Empieza desde goal y retrocede hasta start.
 */
function reconstructPath(cameFrom, startId, goalId) {
    const path = [goalId];
    let cur = goalId;

    // Retrocedemos siguiendo padres: goal -> ... -> start
    while (cameFrom.has(cur)) {
        cur = cameFrom.get(cur);
        path.push(cur);
    }

    // Invertimos para que quede start -> ... -> goal
    path.reverse();

    // Validación: si no empieza en start, entonces no hubo ruta completa
    return path[0] === startId ? path : [];
}



/*Fórmula que usa A* (la principal)

A* se basa en esta fórmula:

f(n) = g(n) + h(n)

Donde:

g(n) = costo real acumulado desde el inicio hasta el nodo n
h(n) = heurística (estimación) desde n hasta la meta
f(n) = estimación del costo total pasando por n
*/