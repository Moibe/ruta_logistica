// How a colour of the dark board reads on the light one. The app was born dark:
// its colours are written for a night-blue sea. In the light theme each one is
// translated by a fixed rule instead of being picked twice, so the canvases,
// the panels' styles (`scripts/tema/gen-tema.mjs`) and the inline colours all
// agree:
//
// - the structural darks (sea, panels, outlines, halos) turn light;
// - the pale ones (text, white highlights, the State's ink-white track) turn
//   into dark ink of their own hue;
// - the identity colours in between (the polos' rose, the refineries' gold…)
//   darken a little and keep their hue.
//
// A few base colours have a hand-picked light twin (`PROPIOS`): the sea, the
// land, the neighbours.
//
// Plain JS (with JSDoc) so the Node script can import it too.

/** Hand-picked light twins of the board's base colours. */
const PROPIOS = new Map([
  // Mexico's land and its neighbours (MexicoMap's COLOR_PAIS and the countries around).
  ['#0e2035', '#f3efe6'],
  ['#0a1627', '#e4e7ea'],
  // The sea's gradient (MexicoMap) and the page under the canvases.
  ['#061225', '#cfe1ec'],
  ['#04101f', '#c8dce9'],
  ['#020a14', '#c1d6e4'],
  // The globe's ocean.
  ['#061627', '#cfe1ec'],
]);

/**
 * @param {string} c
 * @returns {[number, number, number, number] | null} r, g, b (0–255) and alpha (0–1)
 */
export function parsear(c) {
  const s = c.trim().toLowerCase();
  if (s[0] === '#') {
    const h = s.slice(1);
    if (h.length === 3 || h.length === 4) {
      const v = [...h].map((x) => parseInt(x + x, 16));
      return [v[0], v[1], v[2], h.length === 4 ? v[3] / 255 : 1];
    }
    if (h.length === 6 || h.length === 8) {
      const v = [0, 2, 4, 6].map((i) => parseInt(h.slice(i, i + 2), 16));
      return [v[0], v[1], v[2], h.length === 8 ? v[3] / 255 : 1];
    }
    return null;
  }
  const m = s.match(/^rgba?\(([^)]*)\)$/);
  if (!m) return s === 'white' ? [255, 255, 255, 1] : s === 'black' ? [0, 0, 0, 1] : null;
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  if (p.length < 3 || p.some((x) => Number.isNaN(x))) return null;
  return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
}

/** @param {number} r @param {number} g @param {number} b */
function aHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

/** @param {number} h @param {number} s @param {number} l */
function aRgb(h, s, l) {
  if (s === 0) return [l, l, l].map((x) => Math.round(x * 255));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  /** @param {number} t */
  const f = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((x) => Math.round(x * 255));
}

/**
 * The light-theme lightness of a dark-theme colour.
 * `trazo`: fills, lines, backgrounds. `texto`: text, which needs more contrast.
 * @param {number} l @param {'trazo' | 'texto'} modo
 */
function luz(l, modo) {
  if (l < 0.22) return 0.97 - l * 0.5;
  if (modo === 'texto') return l <= 0.45 ? l : 0.42 - (l - 0.45) * 0.42;
  if (l <= 0.45) return l;
  if (l <= 0.75) return 0.45 + (l - 0.45) * 0.3;
  return 0.54 - (l - 0.75) * 1.6;
}

/** How bright a translated colour may look at most (relative luminance, 0–1): text needs more contrast. */
const MAX_LUMINANCIA = { trazo: 0.34, texto: 0.15 };

/** Relative luminance (WCAG) of an sRGB colour. @param {number[]} rgb */
function luminancia([r, g, b]) {
  /** @param {number} c */
  const lin = (c) => {
    const x = c / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

const cache = new Map();

/**
 * A dark-theme colour, as the light theme draws it. Anything it can't read
 * (a gradient, `transparent`, a CSS variable) comes back as it was.
 * @param {string} c
 * @param {'trazo' | 'texto'} [modo]
 * @returns {string}
 */
export function aClaro(c, modo = 'trazo') {
  const clave = modo + c;
  const hecho = cache.get(clave);
  if (hecho !== undefined) return hecho;
  let out = c;
  const v = parsear(c);
  if (v) {
    const [r, g, b, a] = v;
    const hex = '#' + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
    const propio = PROPIOS.get(hex);
    if (propio) out = a === 1 ? propio : rgba(parsear(propio), a);
    else {
      const [h, s, l] = aHsl(r, g, b);
      let l2 = luz(l, modo);
      // Near-white creams (the State's ink-white track, cream labels) become ink: a dark yellow reads olive.
      const crema = l > 0.86 && h > 35 / 360 && h < 75 / 360;
      const s2 = l < 0.22 ? s * 0.55 : crema ? s * 0.35 : Math.min(1, s * 1.08);
      let rgb = aRgb(h, s2, l2);
      // A yellow or a green looks lighter than a blue of the same lightness: darker still,
      // until it stands out on the light board as much as the others (perceived luminance).
      const tope = MAX_LUMINANCIA[modo];
      while (l >= 0.22 && l2 > 0.12 && luminancia(rgb) > tope) {
        l2 -= 0.02;
        rgb = aRgb(h, s2, l2);
      }
      out = rgba([...rgb, a], a);
    }
  }
  if (cache.size > 4000) cache.clear();
  cache.set(clave, out);
  return out;
}

/** @param {number[] | null} v @param {number} a */
function rgba(v, a) {
  if (!v) return 'transparent';
  const [r, g, b] = v;
  return a === 1 ? '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('') : `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`;
}
