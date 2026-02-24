/**
 * ✅ haversineMeters(a, b)
 * 
 * Calcula la distancia entre dos puntos geográficos
 * (latitud y longitud) en metros.
 * 
 * Parámetros:
 * - a: {lat, lon}
 * - b: {lat, lon}
 * 
 * Retorna:
 * - Distancia en metros entre ambos puntos
 */
export function haversineMeters(a, b) {

    // 🔹 Radio de la Tierra en metros
    const R = 6371000;

    // 🔹 Función para convertir grados → radianes
    const toRad = (deg) => (deg * Math.PI) / 180;

    // 🔹 Diferencia de latitudes y longitudes (en radianes)
    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lon - a.lon);

    // 🔹 Latitudes individuales en radianes
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);

    // 🔹 Parte de la fórmula (sen²)
    const sinDLat = Math.sin(dLat / 2);
    const sinDLon = Math.sin(dLon / 2);

    /**
     * 🔹 Fórmula Haversine (parte interna)
     * 
     * h = sin²(dLat/2) + cos(lat1) * cos(lat2) * sin²(dLon/2)
     */
    const h =
        sinDLat * sinDLat +
        Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;

    /**
     * 🔹 Ángulo central entre los puntos
     * 
     * c = 2 * atan2( √h , √(1-h) )
     */
    const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));

    // 🔹 Distancia final: d = R * c
    return R * c;
}