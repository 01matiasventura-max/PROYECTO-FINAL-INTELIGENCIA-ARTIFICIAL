// Heurística: distancia real entre dos puntos geográficos
import { haversineMeters } from "./haversine.js";
// Cola de prioridad para siempre expandir el nodo con menor f en O(log n)
import { MinHeap } from "./minheap.js";

/**
 * ✅ A* (A-star)
 *
 * Encuentra la ruta de menor costo usando la fórmula:
 *   f(n) = g(n) + h(n)
 *   g(n) = costo real acumulado desde START hasta n  (metros reales recorridos)
 *   h(n) = heurística admisible: distancia Haversine desde n hasta GOAL
 *   f(n) = estimación del costo total pasando por n
 *
 * Al usar h(n) ≤ costo_real, A* garantiza encontrar la ruta óptima.
 *
 * Parámetros:
 *   nodesMap  → Map(id → {id, lat, lon})
 *   adj       → Map(id → [{to, weight}])  (grafo no-dirigido para mayor cobertura)
 *   startId   → nodo de inicio
 *   goalId    → nodo destino
 *
 * Retorna:
 *   visitedOrder → orden de expansión (para animar la exploración)
 *   path         → ruta óptima start → goal
 *   parent       → mapa de padres (para reconstrucción)
 *   traceSteps   → pasos detallados para el panel de trazas
 */
export function astar(nodesMap, adj, startId, goalId) {

    // ─── Estructuras de datos ────────────────────────────────────────────────

    // Mapa de padres: cameFrom[hijo] = padre (para reconstruir la ruta)
    const cameFrom = new Map();

    // g(n): costo real acumulado desde START hasta n
    const gScore = new Map();

    // h(n): heurística precalculada para cada nodo visitado
    const hScore = new Map();

    // Nodos ya expandidos definitivamente (no se vuelven a procesar)
    const closed = new Set();

    // Orden de expansión para la animación
    const visitedOrder = [];

    // Trazas paso a paso para el panel de proceso
    const traceSteps = [];
    let step = 0;

    // ─── Inicialización ──────────────────────────────────────────────────────

    const startNode = nodesMap.get(startId);
    const goalNode  = nodesMap.get(goalId);

    // g(start) = 0 (no hemos recorrido nada aún)
    gScore.set(startId, 0);

    // h(start) = distancia en línea recta hasta el goal
    const hStart = (startNode && goalNode) ? haversineMeters(startNode, goalNode) : 0;
    hScore.set(startId, hStart);

    // Min-heap: siempre extrae el nodo con menor f = g + h en O(log n)
    // Sin heap, habría que recorrer todo el open set en cada paso → O(n²) total
    const heap = new MinHeap();
    heap.push({ id: startId, f: hStart });

    // ─── Bucle principal ─────────────────────────────────────────────────────

    while (heap.size > 0) {

        // Extraer el nodo con menor f (más prometedor)
        const { id: current } = heap.pop();

        // Lazy deletion: si ya fue cerrado es una entrada obsoleta → ignorar
        // Esto ocurre porque no actualizamos entradas en el heap, sino que
        // insertamos una nueva (más barata) y luego descartamos la vieja.
        if (closed.has(current)) continue;

        const gCur = gScore.get(current) ?? 0;
        const hCur = hScore.get(current) ?? 0;

        // Registrar para trazas (solo top-5 del heap para no colapsar el panel)
        step++;
        traceSteps.push({
            step,
            currentId: current,
            gCurrent: gCur,
            hCurrent: hCur,
            fCurrent: gCur + hCur,
            // Vista rápida del heap (sin copia completa → O(1))
            openSnapshot: heap._data.slice(0, 5).map((x) => ({
                id: x.id,
                f: x.f,
                g: gScore.get(x.id) ?? Infinity,
                h: hScore.get(x.id) ?? 0,
            })),
            closedSize: closed.size,
            neighbors: [],
        });

        visitedOrder.push(current);

        // ✅ Meta alcanzada → reconstruir y devolver ruta
        if (current === goalId) {
            const path = reconstructPath(cameFrom, startId, goalId);
            return { visitedOrder, path, parent: cameFrom, traceSteps };
        }

        // Marcar como cerrado (ya expandido con el mejor g posible)
        closed.add(current);

        // ─── Explorar vecinos ───────────────────────────────────────────────

        const neighbors = adj.get(current) || [];

        for (const { to, weight } of neighbors) {
            // Si ya está cerrado, su ruta óptima ya fue encontrada → saltar
            if (closed.has(to)) continue;

            // Costo real tentativo para llegar a 'to' pasando por 'current'
            // g(to) = g(current) + distancia_real(current → to)
            const tentativeG = gCur + (weight ?? 1);

            const toNode = nodesMap.get(to);
            const h = (toNode && goalNode) ? haversineMeters(toNode, goalNode) : 0;
            const f = tentativeG + h;

            // Registrar vecino en la traza actual
            traceSteps[traceSteps.length - 1].neighbors.push({
                id: to,
                tentativeG,
                h,
                f,
                action: tentativeG < (gScore.get(to) ?? Infinity) ? "update" : "skip",
            });

            // Solo procesamos si encontramos un camino más barato hacia 'to'
            if (tentativeG < (gScore.get(to) ?? Infinity)) {
                cameFrom.set(to, current);
                gScore.set(to, tentativeG);
                hScore.set(to, h);
                // Insertar en heap (la entrada vieja será descartada por lazy deletion)
                heap.push({ id: to, f });
            }
        }
    }

    // Open set vacío → no existe ruta entre start y goal
    return { visitedOrder, path: [], parent: cameFrom, traceSteps };
}

/**
 * ✅ reconstructPath
 * Recorre el mapa de padres de goal → start y da vuelta la lista.
 */
function reconstructPath(cameFrom, startId, goalId) {
    const path = [goalId];
    let cur = goalId;
    while (cameFrom.has(cur)) {
        cur = cameFrom.get(cur);
        path.push(cur);
    }
    path.reverse();
    return path[0] === startId ? path : [];
}

/*
──────────────────────────────────────────────────────────
  Fórmula A*:   f(n) = g(n) + h(n)

  g(n)  →  costo REAL  acumulado desde START hasta n
  h(n)  →  heurística: estimación de n hasta GOAL
           (aquí usamos distancia Haversine → nunca sobreestima)
  f(n)  →  estimación del costo TOTAL pasando por n

  La clave de A* vs Dijkstra:
  - Dijkstra expande por menor g  (costo real)
  - A*       expande por menor f  (real + estimado)
  → A* llega antes al goal porque "apunta" hacia él
──────────────────────────────────────────────────────────
*/