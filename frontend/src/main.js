import "./style.css";
import {
  createMap,
  addMarker,
  removeLayer,
  createLayerGroup,
  drawEdgeSegment,
  drawPolyline,
  fitToPolyline,
} from "./ui/map";

import { bindControls } from "./ui/controls";
import { fetchGraph } from "./api/graphApi";

import { buildAdjacency } from "./algorithms/buildGraph.js";
import { bfs } from "./algorithms/bfs.js";
import { dfs } from "./algorithms/dfs.js";
import { astar } from "./algorithms/astar.js";
import { haversineMeters } from "./algorithms/haversine.js";

const ui = bindControls();

let map;

// Marcadores
let startMarker = null;
let endMarker = null;

// Coordenadas clickeadas (solo UI)
let startPoint = null; // {lat, lon}
let endPoint = null; // {lat, lon}

// IDs reales (para algoritmos)
let startNodeId = null;
let endNodeId = null;

// Grafo
let lastGraph = null;
let graphBuilt = null; // { nodesMap, adj }

// Layers para dibujar
let visitedLayer = null;
let pathLayer = null;

// Para evitar que se acumulen animaciones
let animationTimer = null;

// Estado actual para scrubbing
let currentVisitedOrder = [];
let currentPath = [];
let currentParent = null;

// ---- Helpers ----
function ensureGraphLoaded() {
  if (!lastGraph || !graphBuilt) {
    ui.setStatus("Primero carga el grafo (Cargar grafo).");
    return false;
  }
  return true;
}

function findNearestNodeId(nodes, lat, lon) {
  let bestId = null;
  let best = Infinity;

  for (const n of nodes) {
    const dLat = n.lat - lat;
    const dLon = n.lon - lon;
    const dist2 = dLat * dLat + dLon * dLon;
    if (dist2 < best) {
      best = dist2;
      bestId = n.id;
    }
  }
  return bestId;
}

function nodeIdToCoord(nodesMap, id) {
  const n = nodesMap.get(id);
  if (!n) return null;
  return { lat: n.lat, lon: n.lon };
}

function idsToCoords(nodesMap, ids) {
  return (ids || []).map((id) => nodeIdToCoord(nodesMap, id)).filter(Boolean);
}

function stopAnimation() {
  if (animationTimer) {
    clearInterval(animationTimer);
    animationTimer = null;
  }
}

function clearDrawing() {
  stopAnimation();
  visitedLayer?.clearLayers();
  pathLayer?.clearLayers();
}

// ---- Animación ----
function animateVisitedThenPath(visitedOrder, path, parentMap) {
  clearDrawing();
  ui.resetProgress(); // ✅

  // guardar estado para scrubbing
  currentVisitedOrder = visitedOrder || [];
  currentPath = path || [];
  currentParent = parentMap || null;

  const { nodesMap } = graphBuilt;

  let i = 0;
  const total = visitedOrder.length || 1; // ✅

  animationTimer = setInterval(() => {
    if (i >= visitedOrder.length) {
      stopAnimation();

      // ✅ 100% al terminar visited
      ui.setProgress(100, `100% (Visitados: ${visitedOrder.length})`);

      // ruta final
      const coords = idsToCoords(nodesMap, path);
      const poly = drawPolyline(pathLayer, coords, { weight: 6, opacity: 0.9 });
      fitToPolyline(map, poly);
      return;
    }

    const v = visitedOrder[i];

    if (parentMap && parentMap.has(v)) {
      const p = parentMap.get(v);
      const a = nodeIdToCoord(nodesMap, p);
      const b = nodeIdToCoord(nodesMap, v);

      drawEdgeSegment(visitedLayer, a, b, { weight: 2, opacity: 0.5 });
    }

    i++;

    // ✅ actualiza progreso
    const percent = (i / total) * 100;
    ui.setProgress(percent, `${percent.toFixed(0)}% (Visitados: ${i}/${total})`);
  }, 10);
}

function drawVisitedUpTo(count) {
  visitedLayer?.clearLayers();
  pathLayer?.clearLayers();

  if (!graphBuilt) return;
  const { nodesMap } = graphBuilt;

  const total = currentVisitedOrder.length || 1;
  const upto = Math.max(0, Math.min(currentVisitedOrder.length, count));

  for (let i = 0; i < upto; i++) {
    const v = currentVisitedOrder[i];
    if (currentParent && currentParent.has(v)) {
      const p = currentParent.get(v);
      const a = nodeIdToCoord(nodesMap, p);
      const b = nodeIdToCoord(nodesMap, v);
      drawEdgeSegment(visitedLayer, a, b, { weight: 2, opacity: 0.5 });
    }
  }

  ui.setProgress((upto / total) * 100, `${Math.floor((upto / total) * 100)}% (Visitados: ${upto}/${total})`);

  // si está completo dibujar ruta final
  if (upto >= currentVisitedOrder.length && currentPath && currentPath.length) {
    const coords = idsToCoords(nodesMap, currentPath);
    const poly = drawPolyline(pathLayer, coords, { weight: 6, opacity: 0.9 });
    fitToPolyline(map, poly);
  }
}



// ---- Ejecutar algoritmo ----
function runSelectedAlgorithm() {
  if (!ensureGraphLoaded()) return;

  if (startNodeId == null || endNodeId == null) {
    ui.setStatus("Coloca START y END (con snap al grafo).");
    return;
  }

  const algo = ui.getAlgorithm?.() || "ASTAR";
  ui.setStatus(`Ejecutando ${algo}...`);

  const { nodesMap, adj } = graphBuilt;

  let result;
  if (algo === "BFS") result = bfs(adj, startNodeId, endNodeId);
  else if (algo === "DFS") result = dfs(adj, startNodeId, endNodeId);
  else result = astar(nodesMap, adj, startNodeId, endNodeId);

  const visitedCount = result.visitedOrder?.length ?? 0;
  const pathCount = result.path?.length ?? 0;

  if (pathCount === 0) {
    ui.setStatus(
      `${algo} terminó.\nVisitados: ${visitedCount}\n⚠ No se encontró ruta.\n\nTip: aumenta el radio o elige puntos más cercanos.`
    );
    clearDrawing();
    return;
  }

  ui.setStatus(
    `${algo} terminó ✅\nVisitados: ${visitedCount}\nRuta (nodos): ${pathCount}\n\nDibujando recorrido...`
  );

  console.log("RESULT:", result);

  // ✅ AHORA SÍ: dibujar/animar
  animateVisitedThenPath(
    result.visitedOrder,
    result.path,
    result.parent
  );
}

// ---- MAPA ----
map = createMap({
  onMapClick: (latlng) => {
    const mode = ui.getMode();
    if (!mode) return;

    const canSnap = !!lastGraph?.nodes?.length;

    if (mode === "start") {
      startPoint = { lat: latlng.lat, lon: latlng.lng };

      if (canSnap) {
        startNodeId = findNearestNodeId(lastGraph.nodes, startPoint.lat, startPoint.lon);
        const snapped = lastGraph.nodes.find((n) => n.id === startNodeId);

        removeLayer(map, startMarker);
        if (snapped) {
          startMarker = addMarker(map, { lat: snapped.lat, lng: snapped.lon }, "START");
          ui.setStatus(`START (snap) ✅\nNodo: ${startNodeId}`);
        } else {
          startMarker = addMarker(map, latlng, "START");
          ui.setStatus("START listo (sin snap).");
        }
      } else {
        startNodeId = null;
        removeLayer(map, startMarker);
        startMarker = addMarker(map, latlng, "START");
        ui.setStatus("START listo. (Carga el grafo para snap)");
      }
    }

    if (mode === "end") {
      endPoint = { lat: latlng.lat, lon: latlng.lng };

      if (canSnap) {
        endNodeId = findNearestNodeId(lastGraph.nodes, endPoint.lat, endPoint.lon);
        const snapped = lastGraph.nodes.find((n) => n.id === endNodeId);

        removeLayer(map, endMarker);
        if (snapped) {
          endMarker = addMarker(map, { lat: snapped.lat, lng: snapped.lon }, "END");
          ui.setStatus(`END (snap) ✅\nNodo: ${endNodeId}`);
        } else {
          endMarker = addMarker(map, latlng, "END");
          ui.setStatus("END listo (sin snap).");
        }
      } else {
        endNodeId = null;
        removeLayer(map, endMarker);
        endMarker = addMarker(map, latlng, "END");
        ui.setStatus("END listo. (Carga el grafo para snap)");
      }
    }

    ui.clearMode();
  },
});

// Crear layers una sola vez
visitedLayer = createLayerGroup(map);
pathLayer = createLayerGroup(map);

// Conectar scrubbing (slider) si existe
if (ui.onScrub) {
  ui.onScrub((percent) => {
    // parar animación si el usuario mueve el slider
    stopAnimation();
    const total = currentVisitedOrder.length || 0;
    const n = Math.floor((percent / 100) * total);
    drawVisitedUpTo(n);
  });
}

// ---- BOTÓN: CARGAR GRAFO ----
ui.onLoadGraph(async () => {
  try {
    if (!startPoint) {
      ui.setStatus("Primero coloca START.");
      return;
    }

    // Calcular radius automático si existe END
    let radius = ui.getRadius();
    if (endPoint) {
      const dist = haversineMeters(startPoint, endPoint); // distancia en metros
      // Queremos un radio que cubra ambos puntos: mitad de la distancia + margen
      const needed = Math.ceil((dist / 2) * 1.25);
      if (needed > radius) {
        radius = needed;
        ui.setStatus(`Cargando grafo (radio auto=${radius}m) para cubrir START/END...`);
      } else {
        ui.setStatus(`Cargando grafo desde backend... (radio: ${radius}m)`);
      }
    } else {
      ui.setStatus(`Cargando grafo desde backend... (radio: ${radius}m)`);
    }

    // Pedimos grafo centrado en START
    lastGraph = await fetchGraph({
      lat: startPoint.lat,
      lon: startPoint.lon,
      radius,
      // si luego agregas network al UI, lo pasas aquí también
    });

    graphBuilt = buildAdjacency(lastGraph);

    const nodesCount = lastGraph.nodes?.length ?? 0;
    const edgesCount = lastGraph.edges?.length ?? 0;

    // Re-snap si ya había puntos
    startNodeId = findNearestNodeId(lastGraph.nodes, startPoint.lat, startPoint.lon);
    if (endPoint) endNodeId = findNearestNodeId(lastGraph.nodes, endPoint.lat, endPoint.lon);

    clearDrawing();

    ui.setStatus(
      `Grafo cargado ✅\nNodos: ${nodesCount}\nAristas: ${edgesCount}\n\nAhora coloca END y presiona Run.`
    );

    console.log("GRAPH:", lastGraph);
  } catch (err) {
    ui.setStatus(`Error ❌\n${err?.message ?? err}`);
    console.error(err);
  }
});

// ---- BOTÓN: RUN ----
ui.onRun?.(() => {
  runSelectedAlgorithm();
});

// ---- LIMPIAR (UNO SOLO) ----
ui.onClear(() => {
  startPoint = null;
  endPoint = null;
  startNodeId = null;
  endNodeId = null;
  lastGraph = null;
  graphBuilt = null;

  removeLayer(map, startMarker);
  removeLayer(map, endMarker);
  startMarker = null;
  endMarker = null;

  clearDrawing();

  ui.setStatus("Limpio. Vuelve a colocar START/END y carga el grafo.");
});
