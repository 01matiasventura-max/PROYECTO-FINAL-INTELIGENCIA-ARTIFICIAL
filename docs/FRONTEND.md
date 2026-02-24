# Documentación del Frontend

## Resumen
El frontend es una aplicación ligera con Vite + Vanilla JS que visualiza grafos callejeros y permite ejecutar algoritmos de búsqueda (BFS, DFS, A*). Usa Leaflet para renderizar mapas y dibujar nodos/segmentos.

## Estructura y archivos clave
- `index.html` - Contenedor principal y panel de control.
- `package.json` - Scripts `dev`, `build`, `preview` y dependencias (`vite`, `leaflet`).
- `src/main.js` - Lógica central: enlaza UI, mapa y algoritmos; gestiona estado (start/end, grafo, animaciones).
- `src/config.js` - Configuración (URL base del backend).
- `src/api/graphApi.js` - Función `fetchGraph` que llama a `GET /api/graph` del backend y devuelve el objeto `{ meta, nodes, edges }`.
- `src/ui/map.js` - Helper con creación del mapa Leaflet y funciones para dibujar marcadores, polilíneas y segmentos.
- `src/ui/controls.js` - Manejador de controles del panel (botones, slider, status, binding de eventos).
- `src/algorithms/buildGraph.js` - Construye la estructura interna del grafo (mapa de nodos, lista de adyacencia).
- `src/algorithms/bfs.js` - Implementación iterativa de BFS que devuelve `visitedOrder`, `parent` y `path`.
- `src/algorithms/dfs.js` - Implementación de DFS (recursiva/iterativa similar), con salida compatible.
- `src/algorithms/astar.js` - Implementación del A* usando heurística (probablemente Haversine o distancia euclidiana). Contiene coste y parent map.
- `src/algorithms/haversine.js` - Heurística de distancia entre coordenadas.

## Flujo de UI (cómo interactúa el usuario)
1. El usuario selecciona `Poner START` y hace clic en el mapa para fijar el punto de inicio.
2. Selecciona `Poner END` y hace clic para fijar el punto final.
3. Presiona `Cargar grafo` para descargar desde el backend un grafo centrado en `START` con el `radius` seleccionado.
4. Presiona `Run` para ejecutar el algoritmo seleccionado; la app animará el orden de visita y al final dibujará la ruta encontrada.
5. El slider permite "scrubbing" sobre el progreso (volver atrás/adelante en la animación).

## Formato de datos esperado (desde el backend)
- `nodes`: [{ id: number, lat: number, lon: number }]
- `edges`: [{ from: number, to: number, weight: number }]
- `meta`: información del request (center, radius, network, counts)

`buildGraph` transforma esto a:
- `nodesMap`: Map<id, {id, lat, lon}>
- `adj`: Map<id, Array<{to, weight}>> o estructura compatible con los algoritmos.

## Ejecución local (desarrollo)
1. Instalar dependencias:

```bash
cd frontend
npm install
```

2. Levantar servidor de desarrollo:

```bash
npm run dev
```

3. Abrir la URL que Vite indique (por defecto `http://localhost:5173`). Asegurarse de que el backend esté en `http://localhost:8000` o actualizar `src/config.js`.

## Observaciones sobre el código actual
- `src/main.js` ya implementa el ciclo de vida completo del UI y usa las funciones del resto de módulos.
- La función `findNearestNodeId` en `main.js` usa distancia euclidiana simple sobre lat/lon; para mayor precisión geodésica usar Haversine (ya existe `haversine.js`).
- El proyecto maneja animaciones via `setInterval` y un slider para scrubbing; el enfoque es correcto pero podría mejorarse usando `requestAnimationFrame` para suavidad y `AbortController` para cancelación clara.

## Mejores prácticas / Sugerencias
- Validar y mostrar errores del backend más amigablemente (mensajes más descriptivos).
- Debounce en clicks/acciones que llamen al backend para evitar llamadas repetidas.
- Mejorar "snap" a nodos usando un R-tree o KD-tree para búsquedas de vecino más rápidas en lugar de iterar linearmente sobre todos los nodos.
- Separar el renderer (Leaflet) de la lógica de estado para facilitar pruebas.
- Agregar pruebas unitarias para los algoritmos (Jest / vitest) con grafos pequeños.

## Posibles extensiones funcionales
- Permitir cambiar `network` (drive/walk/bike) desde UI.
- Mostrar información detallada de cada nodo (grado, id) al hacer hover.
- Añadir métricas de rendimiento (nodos visitados / ms) y exportar trazas.

---

He generado esta documentación revisando los archivos del frontend. Puedo además:
- Generar un `README.md` conjunto en la raíz con pasos rápidos.
- Añadir ejemplos de request y una colección Postman/HTTPie.
- Refactorizar el backend para mover la lógica fuera de `main.py`.
Dime cuál prefieres que haga a continuación.
