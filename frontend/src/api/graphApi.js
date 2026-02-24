/**
 * 🔹 BASE_URL
 * Dirección del servidor backend donde está corriendo la API
 * 
 * 127.0.0.1 = localhost (tu propia máquina)
 * 8000 = puerto donde corre FastAPI
 */
const BASE_URL = "http://127.0.0.1:8000";


/**
 * ✅ fetchGraph()
 * 
 * Esta función se encarga de:
 * - Hacer una petición HTTP al backend
 * - Solicitar el grafo (nodos y aristas)
 * - Devolver los datos en formato JSON
 * 
 * Parámetros:
 * - lat → latitud del punto central
 * - lon → longitud del punto central
 * - radius → radio de búsqueda en metros (default 1000)
 * - network → tipo de red ("drive" = calles)
 */
export async function fetchGraph({ lat, lon, radius = 1000, network = "drive" }) {

    /**
     * 🔹 Construcción de la URL
     * Se envían parámetros al backend:
     * - lat, lon → ubicación
     * - radius → qué tan grande será el mapa
     * - network → tipo de grafo
     * 
     * encodeURIComponent evita errores en la URL
     */
    const url = `${BASE_URL}/api/graph?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&radius=${encodeURIComponent(radius)}&network=${encodeURIComponent(network)}`;

    /**
     * 🔹 fetch()
     * Realiza la petición HTTP (GET por defecto)
     */
    const res = await fetch(url);

    /**
     * 🔴 Manejo de errores
     * Si el backend responde con error (ej: 500, 404)
     * se captura el mensaje y se lanza excepción
     */
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Backend error ${res.status}: ${text}`);
    }

    /**
     * 🔹 Respuesta correcta
     * Convierte la respuesta a JSON
     * 
     * Este JSON contiene:
     * - nodes → lista de nodos (id, lat, lon)
     * - edges → conexiones entre nodos
     */
    return await res.json();
}