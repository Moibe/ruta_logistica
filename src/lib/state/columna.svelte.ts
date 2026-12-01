/**
 * The order of the panels in the left column (trains, track legend, ships…), which the player
 * rearranges by dragging a panel's header. Remembered in this browser only, like a folded panel:
 * it may come back empty and the column then shows the default order. A panel this list doesn't
 * know yet goes at the end.
 */
const CLAVE = 'ruta-logistica:columna';
export const ORDEN_COLUMNA = ['trenes', 'vias', 'barcos'] as const;
export type PanelColumna = (typeof ORDEN_COLUMNA)[number];

class Columna {
  orden = $state<PanelColumna[]>([...ORDEN_COLUMNA]);
  /** The panel being dragged, and where it would land (before `sobre`, or at the end when null while `sobre` is set). */
  arrastrando = $state<PanelColumna | null>(null);
  sobre = $state<{ id: PanelColumna; antes: boolean } | null>(null);

  recordar() {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
      if (!Array.isArray(guardado)) return;
      const conocidos = guardado.filter((id): id is PanelColumna => (ORDEN_COLUMNA as readonly string[]).includes(id));
      this.orden = [...new Set([...conocidos, ...ORDEN_COLUMNA])];
    } catch {
      // No storage: the default order.
    }
  }

  /** Put `id` before (or after) `otro`. */
  mover(id: PanelColumna, otro: PanelColumna, antes: boolean) {
    if (id === otro) return;
    const resto = this.orden.filter((x) => x !== id);
    const i = resto.indexOf(otro) + (antes ? 0 : 1);
    this.orden = [...resto.slice(0, i), id, ...resto.slice(i)];
    try {
      localStorage.setItem(CLAVE, JSON.stringify(this.orden));
    } catch {
      // No storage: the order holds for this visit only.
    }
  }

  soltar() {
    if (this.arrastrando && this.sobre) this.mover(this.arrastrando, this.sobre.id, this.sobre.antes);
    this.arrastrando = null;
    this.sobre = null;
  }
}

export const columna = new Columna();
