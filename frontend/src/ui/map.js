// Importa la librería Leaflet (para mapas interactivos)
import L from "leaflet";

// Importa los estilos CSS necesarios para que el mapa se vea correctamente
import "leaflet/dist/leaflet.css";


/**
 * 🔹 Función: createMap
 * ✔ Crea e inicializa el mapa centrado en Santa Cruz
 * ✔ Permite detectar clicks en el mapa
 */
export function createMap({ onMapClick }) {

    // Crea el mapa en el div con id="map" y lo centra en Santa Cruz
    const map = L.map("map").setView([-17.7833, -63.1821], 13);

    // Agrega el mapa base desde OpenStreetMap (las calles y fondo)
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    // Evento: cuando el usuario hace click en el mapa
    map.on("click", (e) =>
        // Ejecuta la función que venga desde fuera (callback)
        onMapClick?.(e.latlng)
    );

    // Retorna el mapa para poder usarlo en otras partes del sistema
    return map;
}


/**
 * 🔹 Función: addMarker
 * ✔ Agrega un marcador (pin) en el mapa
 */
export function addMarker(map, latlng, label) {

    // Crea un marcador en la posición indicada
    const marker = L.marker(latlng).addTo(map);

    // Agrega un popup (texto) al marcador
    marker.bindPopup(label);

    // Retorna el marcador para poder manipularlo luego
    return marker;
}


/**
 * 🔹 Función: removeLayer
 * ✔ Elimina una capa del mapa (líneas, grupos, etc.)
 */
export function removeLayer(map, layer) {

    // Verifica que exista y que esté en el mapa antes de eliminar
    if (layer && map.hasLayer(layer)) {
        map.removeLayer(layer);
    }
}


/**
 * 🔹 Función: createLayerGroup
 * ✔ Crea un grupo de capas
 * ✔ Sirve para agrupar líneas y poder borrarlas todas juntas
 */
export function createLayerGroup(map) {

    // Crea un grupo y lo agrega al mapa
    const group = L.layerGroup().addTo(map);

    return group;
}


/**
 * 🔹 Función: drawPolyline
 * ✔ Dibuja una línea completa (ruta)
 * ✔ Se usa para:
 *    - Ruta final (azul)
 *    - Nodos explorados (celeste)
 */
export function drawPolyline(group, coords, options = {}) {

    // Si no hay suficientes puntos, no dibuja nada
    if (!coords || coords.length < 2) return null;

    // Convierte {lat, lon} → [lat, lon] (formato Leaflet)
    const latlngs = coords.map((p) => [p.lat, p.lon]);

    // Dibuja la línea con las opciones (color, grosor, etc.)
    const line = L.polyline(latlngs, options).addTo(group);

    return line;
}


/**
 * 🔹 Función: drawEdgeSegment
 * ✔ Dibuja un tramo entre dos nodos
 * ✔ Ideal para animaciones paso a paso (algoritmos)
 */
export function drawEdgeSegment(group, a, b, options = {}) {

    // Si falta algún nodo, no dibuja
    if (!a || !b) return null;

    // Dibuja una línea entre dos puntos
    const line = L.polyline(
        [
            [a.lat, a.lon],
            [b.lat, b.lon],
        ],
        options
    ).addTo(group);

    return line;
}


/**
 * 🔹 Función: fitToPolyline
 * ✔ Ajusta el zoom automáticamente para ver toda la ruta
 */
export function fitToPolyline(map, polyline) {

    // Si no hay línea, no hace nada
    if (!polyline) return;

    // Ajusta la vista del mapa para mostrar toda la ruta
    map.fitBounds(polyline.getBounds(), { padding: [30, 30] });
}