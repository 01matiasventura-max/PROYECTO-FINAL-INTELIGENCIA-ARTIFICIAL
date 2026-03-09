/**
 * ✅ MinHeap
 * Cola de prioridad mínima ordenada por la propiedad `f`.
 *
 * Operaciones:
 *  push(item)  → inserta en O(log n)
 *  pop()       → extrae el elemento con menor f en O(log n)
 *  peek()      → consulta sin extraer en O(1)
 *  size        → número de elementos en O(1)
 *
 * Usada por A* y Dijkstra para siempre expandir el nodo más prometedor.
 * Sin esta estructura, encontrar el mínimo requeriría recorrer todo el
 * conjunto open → O(n) por paso → O(n²) total.
 */
export class MinHeap {
    constructor() {
        // Array interno que representa el árbol binario
        this._data = [];
    }

    /** Número de elementos en el heap */
    get size() {
        return this._data.length;
    }

    /** Inserta un elemento y reordena hacia arriba */
    push(item) {
        this._data.push(item);
        this._bubbleUp(this._data.length - 1);
    }

    /** Extrae y devuelve el elemento con menor f */
    pop() {
        if (this._data.length === 0) return null;
        const top = this._data[0];
        const last = this._data.pop();
        if (this._data.length > 0) {
            this._data[0] = last;
            this._siftDown(0);
        }
        return top;
    }

    /** Devuelve el mínimo sin extraerlo */
    peek() {
        return this._data[0] ?? null;
    }

    // --- Internos ---

    /** Sube el elemento en el índice i hasta su posición correcta */
    _bubbleUp(i) {
        while (i > 0) {
            const parent = (i - 1) >> 1; // índice del padre
            if (this._data[parent].f <= this._data[i].f) break;
            // intercambia hijo con padre
            [this._data[parent], this._data[i]] = [this._data[i], this._data[parent]];
            i = parent;
        }
    }

    /** Baja el elemento en el índice i hasta su posición correcta */
    _siftDown(i) {
        const n = this._data.length;
        while (true) {
            let smallest = i;
            const l = 2 * i + 1; // hijo izquierdo
            const r = 2 * i + 2; // hijo derecho
            if (l < n && this._data[l].f < this._data[smallest].f) smallest = l;
            if (r < n && this._data[r].f < this._data[smallest].f) smallest = r;
            if (smallest === i) break;
            [this._data[smallest], this._data[i]] = [this._data[i], this._data[smallest]];
            i = smallest;
        }
    }
}
