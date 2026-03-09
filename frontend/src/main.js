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

// ---- Panel lateral de nodos ----

// Estado del panel: qué pestaña está activa y los datos actuales
let panelData = { visited: [], path: [], nodesMap: null };
let activeTab = "visited";

// Conectar pestanas al arrancar
document.getElementById("tabVisited")?.addEventListener("click", () => switchTab("visited"));
document.getElementById("tabPath")?.addEventListener("click", () => switchTab("path"));

// Buscador de nodos
document.getElementById("nodesSearch")?.addEventListener("input", () => renderNodesList());

// ---- Sección de fórmula del algoritmo ----

const ALGO_INFO = {
  BFS: {
    icon: "🔵",
    name: "BFS — Búsqueda en Amplitud",
    tag: "Completo",
    tagCls: "complete",
    formula: `Cola: FIFO  →  [inicio, v1, v2, v3, ...]
Exploración: nivel por nivel (capas)
Garantía: mínimo número de aristas`,
    rows: [
      ["Estructura", "Cola (Queue) — FIFO"],
      ["Complejidad", "O(V + E)"],
      ["Óptimo en", "Grafos sin pesos (aristas iguales)"],
      ["No óptimo en", "Grafos con pesos distintos"],
    ],
  },
  DFS: {
    icon: "🟠",
    name: "DFS — Búsqueda en Profundidad",
    tag: "Rápido",
    tagCls: "fast",
    formula: `Pila: LIFO  →  profundiza hasta el fondo
Exploración: rama por rama`,
    rows: [
      ["Estructura", "Pila (Stack) — LIFO"],
      ["Complejidad", "O(V + E)"],
      ["Óptimo", "No — puede dar ruta larga"],
      ["Útil para", "Explorar laberintos, grafos grandes"],
    ],
  },
  ASTAR: {
    icon: "🟢",
    name: "A* — Heurístico",
    tag: "Óptimo",
    tagCls: "optimal",
    formula: `f(n) = g(n) + h(n)

  g(n) = costo real acumulado (metros)
  h(n) = Haversine(n → goal)  ← heurística
  f(n) = estimación total`,
    rows: [
      ["Estructura", "Min-Heap por f(n)"],
      ["Complejidad", "O(E · log V)"],
      ["Óptimo", "Sí — h(n) admisible (≤ real)"],
      ["Heurística", "Distancia Haversine en metros"],
    ],
  },
};

function renderAlgoFormula(algo) {
  const box = document.getElementById("algoFormula");
  if (!box) return;
  const info = ALGO_INFO[algo] || ALGO_INFO["ASTAR"];
  box.innerHTML = `
    <div class="algo-formula__header">
      <span class="algo-formula__icon">${info.icon}</span>
      <span class="algo-formula__name">${info.name}</span>
      <span class="algo-formula__tag ${info.tagCls}">${info.tag}</span>
    </div>
    <div class="algo-formula__body">
      <pre class="algo-formula__formula">${info.formula}</pre>
      ${info.rows.map(([k, v]) => `
      <div class="algo-formula__row">
        <span class="algo-formula__key">${k}</span>
        <span class="algo-formula__val">${v}</span>
      </div>`).join("")}
    </div>`;
}

// Renderizar al cargar y al cambiar algoritmo
renderAlgoFormula((document.getElementById("algoSelect")?.value || "astar").toUpperCase());
document.getElementById("algoSelect")?.addEventListener("change", (e) => {
  renderAlgoFormula(e.target.value.toUpperCase());
});

function switchTab(tab) {
  activeTab = tab;
  document.getElementById("tabVisited")?.classList.toggle("active", tab === "visited");
  document.getElementById("tabPath")?.classList.toggle("active", tab === "path");
  renderNodesList();
}

/**
 * Calcula la distancia total de una ruta en metros sumando los pesos de aristas.
 */
function calcPathDistance(path, adj) {
  if (!path || path.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const from = path[i];
    const to = path[i + 1];
    const edges = adj.get(from) || [];
    const edge = edges.find(e => e.to === to);
    total += edge ? edge.weight : 0;
  }
  return total;
}

function formatDist(meters) {
  if (meters >= 1000) return (meters / 1000).toFixed(2) + " km";
  return Math.round(meters) + " m";
}

/**
 * Puebla el panel lateral derecho con los nodos visitados y la ruta.
 */
function populateNodesPanel(algo, visitedOrder, path, nodesMap, adj) {
  panelData = { visited: visitedOrder || [], path: path || [], nodesMap };

  // Badge con total de nodos explorados
  const badge = document.getElementById("nodesBadge");
  if (badge) badge.textContent = visitedOrder.length;

  // Resumen de métricas
  const summary = document.getElementById("nodesSummary");
  if (summary) summary.style.display = "block";

  const distMeters = calcPathDistance(path, adj);

  const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setEl("sumAlgo",    algo);
  setEl("sumVisited", visitedOrder.length.toLocaleString());
  setEl("sumPath",    path.length.toLocaleString());
  setEl("sumDist",    distMeters > 0 ? formatDist(distMeters) : "No hay ruta");

  renderNodesList();
}

/**
 * Renderiza la lista según la pestaña activa (con filtro de búsqueda).
 */
function renderNodesList() {
  const list = document.getElementById("nodesList");
  if (!list) return;

  const { visited, path, nodesMap } = panelData;
  const rawItems = activeTab === "visited" ? visited : path;
  const pathSet = new Set(path);
  const searchVal = (document.getElementById("nodesSearch")?.value || "").trim().toLowerCase();

  if (!rawItems || rawItems.length === 0) {
    list.innerHTML = `<li class="nodes-empty">${activeTab === "path" ? "No se encontró ruta." : "Sin nodos explorados."}</li>`;
    return;
  }

  // Calcular distancia acumulada para la pestaña de ruta
  const accDist = new Map();
  if (activeTab === "path" && path.length > 1) {
    let d = 0;
    accDist.set(path[0], 0);
    for (let i = 1; i < path.length; i++) {
      const edges = graphBuilt?.adjUndirected?.get(path[i - 1]) || [];
      const edge = edges.find(e => e.to === path[i]);
      d += edge ? edge.weight : 0;
      accDist.set(path[i], d);
    }
  }

  // Filtrar por búsqueda
  const items = searchVal
    ? rawItems.filter(id => String(id).toLowerCase().includes(searchVal))
    : rawItems;

  if (items.length === 0) {
    list.innerHTML = `<li class="nodes-empty">Sin resultados para "${searchVal}".</li>`;
    return;
  }

  // Limitar a 500 ítems para no bloquear el DOM
  const MAX = 500;
  const slice = items.slice(0, MAX);

  const html = slice.map((id, idx) => {
    const node = nodesMap?.get(id);
    const lat  = node ? node.lat.toFixed(5) : "?";
    const lon  = node ? node.lon.toFixed(5) : "?";
    const onPath  = pathSet.has(id);
    const isStart = id === startNodeId;
    const isEnd   = id === endNodeId;
    const isMatch = searchVal && String(id).toLowerCase().includes(searchVal);

    const cls = isStart ? "node-item is-start"
              : isEnd   ? "node-item is-end"
              : isMatch ? "node-item search-match"
              : onPath  ? "node-item is-path"
              : "node-item";

    // Badge especial para START / END / ruta
    const badge = isStart ? `<span class="node-badge start">START</span>`
                : isEnd   ? `<span class="node-badge end">END</span>`
                : onPath && activeTab === "visited" ? `<span class="node-badge path">ruta</span>`
                : "";

    const distVal = activeTab === "path" && accDist.has(id) ? formatDist(accDist.get(id)) : "";
    const distCls = onPath ? "node-dist on-path" : "node-dist";

    return `<li class="${cls}">
      <span class="node-idx">${idx + 1}</span>
      <span class="node-info">
        <span class="node-id">${id}</span>
        <span class="node-coords">${lat}, ${lon}</span>
      </span>
      ${badge || (distVal ? `<span class="${distCls}">${distVal}</span>` : "")}
    </li>`;
  }).join("");

  list.innerHTML = html + (items.length > MAX ? `<li class="nodes-empty">… y ${items.length - MAX} más</li>` : "");
}

function clearNodesPanel() {
  panelData = { visited: [], path: [], nodesMap: null };
  const badge = document.getElementById("nodesBadge");
  if (badge) badge.textContent = "0";
  const summary = document.getElementById("nodesSummary");
  if (summary) summary.style.display = "none";
  const list = document.getElementById("nodesList");
  if (list) list.innerHTML = `<li class="nodes-empty">Ejecuta un algoritmo para ver los nodos aquí.</li>`;
}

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
  currentStep = 0;    // reiniciar paso al empezar nueva búsqueda

  // guardar estado para scrubbing
  currentVisitedOrder = visitedOrder || [];
  currentPath = path || [];
  currentParent = parentMap || null;

  const { nodesMap } = graphBuilt;

  const total = visitedOrder.length || 1; // ✅

  if (!ui.getAnimate()) {
    // dibujar todo de golpe sin intervalo
    for (let idx = 0; idx < visitedOrder.length; idx++) {
      const v = visitedOrder[idx];
      if (parentMap && parentMap.has(v)) {
        const p = parentMap.get(v);
        const a = nodeIdToCoord(nodesMap, p);
        const b = nodeIdToCoord(nodesMap, v);
        drawEdgeSegment(visitedLayer, a, b, { weight: 2, opacity: 0.5 });
      }
    }
    ui.setProgress(100, `100% (Visitados: ${visitedOrder.length})`);
    const coords = idsToCoords(nodesMap, path);
    const poly = drawPolyline(pathLayer, coords, { weight: 6, opacity: 0.9 });
    fitToPolyline(map, poly);
    return;
  }

  // Cuántos nodos dibujar por tick según el tamaño del grafo
  const BATCH = Math.max(1, Math.ceil(visitedOrder.length / 300));
  const INTERVAL = 16; // ~60fps

  let i = 0;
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

    // Procesar varios nodos por tick para grafos grandes
    const end = Math.min(i + BATCH, visitedOrder.length);
    for (; i < end; i++) {
      const v = visitedOrder[i];
      if (parentMap && parentMap.has(v)) {
        const p = parentMap.get(v);
        const a = nodeIdToCoord(nodesMap, p);
        const b = nodeIdToCoord(nodesMap, v);
        drawEdgeSegment(visitedLayer, a, b, { weight: 2, opacity: 0.5 });
      }
    }

    // ✅ actualiza progreso
    const percent = (i / total) * 100;
    ui.setProgress(percent, `${percent.toFixed(0)}% (Visitados: ${i}/${total})`);
  }, INTERVAL);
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
async function runSelectedAlgorithm() {
  if (!ensureGraphLoaded()) return;

  if (startNodeId == null || endNodeId == null) {
    ui.setStatus("Coloca START y END (con snap al grafo).");
    return;
  }

  const algo = ui.getAlgorithm?.() || "ASTAR";
  ui.setStatus(`Ejecutando ${algo}...`);
  ui.clearProcess();

  const { nodesMap, adjDirected, adjUndirected } = graphBuilt;

  let result;
  let correctionNote = "";

  try {
    if (algo === "BFS" || algo === "DFS") {
      result = algo === "BFS"
        ? bfs(adjUndirected, startNodeId, endNodeId)
        : dfs(adjUndirected, startNodeId, endNodeId);
    } else {
      // A* usa grafo no-dirigido para garantizar que siempre encuentra ruta
      result = astar(nodesMap, adjUndirected, startNodeId, endNodeId);
    }
  } catch (err) {
    ui.setStatus(`Error durante ejecución: ${err.message || err}`);
    console.error(err);
    clearDrawing();
    return;
  }

  const visitedCount = result.visitedOrder?.length ?? 0;
  const pathCount = result.path?.length ?? 0;

  if (pathCount === 0) {
    ui.setStatus(
      `${algo} terminó.\nVisitados: ${visitedCount}\n⚠ No se encontró ruta.\n\nTip: aumenta el radio o elige puntos más cercanos.`
    );
    clearDrawing();
    return;
  }

  let statusMsg = `${algo} terminó ✅\nVisitados: ${visitedCount}\nRuta (nodos): ${pathCount}`;
  if (correctionNote) statusMsg += `\n${correctionNote}`;
  statusMsg += `\n\nDibujando recorrido...`;
  ui.setStatus(statusMsg);

  console.log("RESULT:", result);

  // Poblar el panel lateral de nodos
  populateNodesPanel(algo, result.visitedOrder, result.path, nodesMap, adjUndirected);

  // mostrar trazas en panel
  await renderTrace(result, algo);

  // dibujar/animar recorrido
  animateVisitedThenPath(result.visitedOrder, result.path, result.parent);
}

// helper para mostrar traceSteps en el panel de proceso
// Solo muestra los primeros MAX_TRACE_STEPS pasos para no congelar el browser
const MAX_TRACE_STEPS = 200;
async function renderTrace(result, algo) {
  ui.clearProcess();
  ui.appendProcess(`Visitados: ${result.visitedOrder.length}`);
  ui.appendProcess(`Longitud de ruta: ${result.path.length}`);

  const steps = (result.traceSteps || []).slice(0, MAX_TRACE_STEPS);
  const truncated = (result.traceSteps || []).length > MAX_TRACE_STEPS;

  for (const step of steps) {
    if (algo === "ASTAR") {
      ui.appendProcess(`Step ${step.step}: current=${step.currentId}`);
      ui.appendProcess(`  g=${step.gCurrent.toFixed(1)} h=${step.hCurrent.toFixed(1)} f=${step.fCurrent.toFixed(1)}`);
      ui.appendProcess(
        `  open: ${step.openSnapshot
          .map((o) => `${o.id}(f=${o.f.toFixed(1)})`)
          .join(", ")}`
      );
      ui.appendProcess(`  closed size: ${step.closedSize}`);
    } else {
      ui.appendProcess(
        `Step ${step.step}: current=${step.currentId} frontier=${step.frontierSize}`
      );
      ui.appendProcess(
        `  discovered: ${step.discoveredNeighbors.slice(0, 10).join(",")}${step.discoveredNeighbors.length > 10 ? "..." : ""}`
      );
    }
  }

  if (truncated) {
    ui.appendProcess(`\n... (mostrando ${MAX_TRACE_STEPS} de ${result.traceSteps.length} pasos)`);
  }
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

    // Pedimos grafo centrado en START con la red seleccionada
    lastGraph = await fetchGraph({
      lat: startPoint.lat,
      lon: startPoint.lon,
      radius,
      network: "drive",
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

// ---- CAMBIO DE ALGORITMO: recalcula si ya hay ruta ----
ui.onAlgoChange?.(() => {
  if (graphBuilt && startNodeId != null && endNodeId != null) {
    runSelectedAlgorithm();
  }
});

// ---- PASO ANTERIOR / PRÓXIMO ----
// currentStep lleva el índice del nodo que se está mostrando ahora mismo
let currentStep = 0;

ui.onPrev?.(() => {
  if (!currentVisitedOrder.length) return;
  stopAnimation();
  currentStep = Math.max(0, currentStep - 1);
  drawVisitedUpTo(currentStep);
  const pct = currentVisitedOrder.length ? (currentStep / currentVisitedOrder.length) * 100 : 0;
  ui.setProgress(pct, `Paso ${currentStep} / ${currentVisitedOrder.length}`);
});

ui.onNext?.(() => {
  if (!currentVisitedOrder.length) return;
  stopAnimation();
  currentStep = Math.min(currentVisitedOrder.length, currentStep + 1);
  drawVisitedUpTo(currentStep);
  const pct = currentVisitedOrder.length ? (currentStep / currentVisitedOrder.length) * 100 : 0;
  ui.setProgress(pct, `Paso ${currentStep} / ${currentVisitedOrder.length}`);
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
  clearNodesPanel();

  ui.setStatus("Limpio. Vuelve a colocar START/END y carga el grafo.");
});
