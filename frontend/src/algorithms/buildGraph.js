/**
 * ✅ buildAdjacency(graphData)
 * 
 * Esta función:
 * - Recibe los datos del backend (nodes y edges)
 * - Construye la estructura del grafo
 * 
 * Retorna:
 * - nodesMap → acceso rápido a nodos por ID
 * - adj → lista de adyacencia (estructura del grafo)
 */
export function buildAdjacency(graphData) {

    /**
     * 🔹 nodesMap
     * Mapa que guarda:
     * id → nodo completo {id, lat, lon}
     * 
     * Permite acceder rápidamente a un nodo por su ID (O(1))
     */
    const nodesMap = new Map();

    // Recorre todos los nodos del backend
    for (const n of graphData.nodes) {
        nodesMap.set(n.id, n);
    }


    /**
     * 🔹 adj (lista de adyacencia)
     * Representa el grafo como:
     * id → lista de vecinos [{to, weight}]
     */
    const adj = new Map();

    // Inicializa cada nodo con una lista vacía
    for (const n of graphData.nodes) {
        adj.set(n.id, []);
    }


    /**
     * 🔹 Construcción de conexiones (aristas)
     * 
     * Cada edge tiene:
     * - from → nodo origen
     * - to → nodo destino
     * - weight → costo (distancia)
     */
    for (const e of graphData.edges) {

        // Si el nodo origen no existe en adj, lo crea
        if (!adj.has(e.from)) {
            adj.set(e.from, []);
        }

        // Agrega la conexión: from → to
        adj.get(e.from).push({
            to: e.to,
            weight: e.weight
        });
    }


    /**
     * 🔹 Retorna las estructuras del grafo
     */
    return { nodesMap, adj };
}