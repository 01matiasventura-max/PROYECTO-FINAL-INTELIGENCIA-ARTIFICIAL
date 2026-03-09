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
     * 🔹 adjDirected (lista de adyacencia dirigido)
     * id → lista de vecinos [{to, weight}] respetando sentido
     * 🔹 adjUndirected (para búsquedas no dirigidas)
     * incluye cada arista en ambos sentidos; no se usa para el camino final
     */
    const adjDirected = new Map();
    const adjUndirected = new Map();

    // Inicializa cada nodo con listas vacías en ambas estructuras
    for (const n of graphData.nodes) {
        adjDirected.set(n.id, []);
        adjUndirected.set(n.id, []);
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

        // aseguramos entrada en directed (ya creado pero por seguridad)
        if (!adjDirected.has(e.from)) adjDirected.set(e.from, []);
        adjDirected.get(e.from).push({ to: e.to, weight: e.weight });

        // para la versión no dirigida agregamos ambas direcciones
        if (!adjUndirected.has(e.from)) adjUndirected.set(e.from, []);
        if (!adjUndirected.has(e.to)) adjUndirected.set(e.to, []);
        adjUndirected.get(e.from).push({ to: e.to, weight: e.weight });
        adjUndirected.get(e.to).push({ to: e.from, weight: e.weight });
    }


    /**
     * 🔹 Retorna las estructuras del grafo
     */
    return { nodesMap, adjDirected, adjUndirected };
}