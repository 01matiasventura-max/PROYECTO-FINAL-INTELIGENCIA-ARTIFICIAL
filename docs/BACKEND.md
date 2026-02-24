# Documentación del Backend

## Resumen
El backend es una API minimalista en FastAPI que expone un endpoint para obtener un grafo de calles desde OpenStreetMap usando OSMnx. Está pensado para servir grafos al frontend (visualizador) que ejecuta algoritmos de búsqueda (BFS/DFS/A*).

## Código principal
- Archivo principal: backend/app/main.py
  - Describe y expone los endpoints que se usan desde el cliente.

### Endpoints
1) GET /
- Propósito: comprobación rápida del servicio.
- Respuesta: JSON con estado y enlace a la documentación interactiva (`/docs`).

2) GET /api/graph
- Parámetros de consulta:
  - `lat` (float) - latitud del punto central (obligatorio)
  - `lon` (float) - longitud del punto central (obligatorio)
  - `radius` (int, default=1000) - radio en metros (valores permitidos 200..5000)
  - `network` (str, default="drive") - tipo de red: `drive`, `walk`, `bike`
- Comportamiento:
  - Valida parámetros (rango de `radius`, valores de `network`).
  - Llama a OSMnx (`ox.graph_from_point`) y extrae nodos y aristas.
  - Construye dos listas: `nodes` y `edges`.
- Formato de respuesta:
  - `meta`: objeto con `center`, `radius`, `network`, `nodes_count`, `edges_count`
  - `nodes`: lista de objetos `{id, lat, lon}`
  - `edges`: lista de objetos `{from, to, weight}` donde `weight` es la longitud en metros.
- Errores: devuelve 400 para parámetros inválidos y 500 ante fallos internos (p. ej. OSMnx o conectividad).

### Dependencias
- Archivo: backend/requirements.txt (actualizado)
- Paquetes principales:
  - `fastapi` - framework web
  - `uvicorn` - servidor ASGI (ejecución)
  - `osmnx` - descarga y construcción de grafos desde OSM

Nota: `osmnx` tiene dependencias geoespaciales (geopandas, shapely, networkx, fiona). Instalar en un entorno con pip/conda según plataforma.

## Ejecución local (desarrollo)
1. Crear entorno virtual (recomendado):

```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# Unix/macOS
source .venv/bin/activate
```

2. Instalar dependencias:

```bash
pip install -r backend/requirements.txt
```

3. Ejecutar el servidor:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

4. Probar en el navegador: `http://localhost:8000/docs` (interfaz Swagger/OpenAPI)

## Observaciones sobre el código actual
- `backend/app/main.py` ya implementa la ruta `/api/graph` y la lógica de transformación a `nodes` y `edges`.
- Los módulos `backend/app/models/graph_model.py`, `backend/app/routes/graph_routes.py`, `backend/app/services/graph_service.py` y `backend/app/utils/graph_utils.py` están presentes pero vacíos. Recomendación:
  - Mover la lógica de `main.py` a `services/graph_service.py` y exponer rutas en `routes/graph_routes.py` para separación de responsabilidades.
  - Usar `models/graph_model.py` para esquemas Pydantic (p. ej. `Node`, `Edge`, `GraphResponse`) y validación.
  - Añadir utilidades en `utils/graph_utils.py` para transformaciones y caching (si aplica).

## Mejores prácticas / Sugerencias
- Validación y límites: mantener límites razonables al `radius` y agregar rate-limiting para evitar abusos y carga elevada sobre OSM.
- Timeouts: configurar timeouts en llamadas a OSMnx para evitar requests colgados.
- Cache: usar un mecanismo de caché (local o Redis) para respuestas repetidas por centro+radio+network. El proyecto ya tiene una carpeta `cache/` con JSONs; formalizar su uso.
- Logs estructurados y monitoreo: registrar solicitudes, latencias y errores.
- Seguridad: limitar `allow_origins` en CORS en producción; agregar autenticación si el servicio queda público.

## Posibles extensiones
- Endpoint para obtener sub-grafo o ruta precomputada entre dos nodos.
- Soportar persistencia de grafos (por ejemplo, predescargar áreas comunes).
- Parámetro para devolver geometrías en GeoJSON (útil para visualización avanzada).

---

Documentación generada automáticamente por revisión del código. Si quieres, puedo:
- Extraer y mover código de `main.py` a servicios y routers, con tests.
- Generar esquemas Pydantic en `models/`.
- Añadir ejemplos de requests/responses completos.
