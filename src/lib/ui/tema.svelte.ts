import { aClaro } from './colorTema.js';

/**
 * Light or dark. The page carries it as `data-tema` on <html> (set before the
 * first paint by the script in app.html, from what this browser chose last);
 * the CSS variables in app.css and tema-colores.css follow it, and the canvases
 * translate their colours with `aClaro` (`map/temaCanvas.ts`). Dark is the
 * default: the board was born at night.
 */
export type Tema = 'oscuro' | 'claro';

const CLAVE = 'ruta-logistica:tema';

class EstadoTema {
  actual = $state<Tema>(typeof document !== 'undefined' && document.documentElement.dataset.tema === 'claro' ? 'claro' : 'oscuro');

  poner(t: Tema) {
    this.actual = t;
    document.documentElement.dataset.tema = t;
    try {
      localStorage.setItem(CLAVE, t);
    } catch {
      // Private window or blocked storage: it lasts this visit.
    }
  }

  alternar() {
    this.poner(this.actual === 'claro' ? 'oscuro' : 'claro');
  }
}

export const tema = new EstadoTema();

/** A colour set from code on text (an inline `style:color`), as the theme shows it. Reactive: it reads the theme. */
export const tinta = (c: string) => (tema.actual === 'claro' ? aClaro(c, 'texto') : c);
/** A colour set from code on a mark (a swatch, an icon's fill), as the theme shows it. */
export const trazo = (c: string) => (tema.actual === 'claro' ? aClaro(c, 'trazo') : c);
