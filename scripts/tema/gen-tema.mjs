// The light theme for the panels' styles. Every colour written by hand in a
// component's <style> (and in app.css) becomes a CSS variable, and this script
// writes both of its values: the dark one as it was, and the light one by the
// same rule the canvases use (`src/lib/ui/colorTema.js`). Text colours get the
// stronger translation.
//
//   node scripts/tema/gen-tema.mjs
//
// Run it again after writing a new colour in a style: it only touches raw
// colours (the ones already turned into variables stay), and it rewrites
// src/lib/ui/tema-colores.css from every variable in use.
//
// A custom property's own value (`--line: rgba(…)`) is left alone: app.css
// gives the base tokens their light values by hand.

import { readFile, writeFile, readdir } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aClaro, parsear } from '../../src/lib/ui/colorTema.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SALIDA = join(ROOT, 'src', 'lib', 'ui', 'tema-colores.css');

async function archivos(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await archivos(p)));
    else if (e.name.endsWith('.svelte')) out.push(p);
  }
  return out;
}

const COLOR = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(?:,\s*[\d.]+\s*)?\)/g;
const TEXTO = new Set(['color', 'caret-color', '-webkit-text-fill-color']);

/** The variable's name for a colour: `--kt-` text or `--ks-` the rest, its hex, and its alpha in thousandths. */
function nombre(c, modo) {
  const [r, g, b, a] = parsear(c);
  const hex = [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
  return `--k${modo === 'texto' ? 't' : 's'}-${hex}${a < 1 ? `-a${Math.round(a * 1000)}` : ''}`;
}

/** The colour back from a variable's name. */
function deNombre(n) {
  const m = n.match(/^--k([ts])-([0-9a-f]{6})(?:-a(\d+))?$/);
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[2].slice(i, i + 2), 16));
  const a = m[3] ? +m[3] / 1000 : 1;
  return { modo: m[1] === 't' ? 'texto' : 'trazo', color: a === 1 ? `#${m[2]}` : `rgba(${r}, ${g}, ${b}, ${a})` };
}

/**
 * Turn the raw colours of a stylesheet's text into variables. In a component (`local`) a custom
 * property of its own that holds a colour (`--c: #ffd166`) is turned too, and where it colours text
 * (`color: var(--c)`) it's mixed with the ink by `--tinta-mezcla` (0 % dark, more in light: a mark's
 * colour is too pale for text on a light panel).
 */
function convertir(css, local = false) {
  // Comments stay as they are.
  const comentarios = [];
  for (const m of css.matchAll(/\/\*[\s\S]*?\*\//g)) comentarios.push([m.index, m.index + m[0].length]);
  const enComentario = (i) => comentarios.some(([a, b]) => i >= a && i < b);
  let n = 0;
  const out = css.replace(COLOR, (c, i) => {
    if (enComentario(i) || !parsear(c)) return c;
    // The declaration it's in: from the last `{`, `}` or `;` before it.
    const antes = css.slice(0, i);
    const corte = Math.max(antes.lastIndexOf('{'), antes.lastIndexOf('}'), antes.lastIndexOf(';'));
    const prop = antes
      .slice(corte + 1)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .match(/^\s*([-\w]+)\s*:/)?.[1];
    if (!prop || (prop.startsWith('--') && !local)) return c;
    n++;
    return `var(${nombre(c, TEXTO.has(prop) ? 'texto' : 'trazo')})`;
  });
  if (!local) return { out, n };
  const propias = new Set([...out.matchAll(/(--[\w-]+)\s*:\s*var\(--k[ts]-/g)].map((m) => m[1]));
  let mezclado = out;
  for (const v of propias)
    mezclado = mezclado.replace(
      new RegExp(String.raw`(^|[;{\s])color:\s*var\(${v}\)`, 'g'),
      (_, a) => `${a}color: color-mix(in srgb, var(${v}), var(--ink) var(--tinta-mezcla))`
    );
  return { out: mezclado, n: n + (mezclado === out ? 0 : 1) };
}

const usados = new Set();
let total = 0;
const lista = [...(await archivos(join(ROOT, 'src'))), join(ROOT, 'src', 'app.css')];
for (const f of lista) {
  const texto = await readFile(f, 'utf8');
  let nuevo = texto;
  let n = 0;
  if (f.endsWith('.css')) ({ out: nuevo, n } = convertir(texto));
  else
    nuevo = texto.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g, (_, a, css, z) => {
      const r = convertir(css, true);
      n += r.n;
      return a + r.out + z;
    });
  for (const m of nuevo.matchAll(/var\((--k[ts]-[0-9a-f]{6}(?:-a\d+)?)\)/g)) usados.add(m[1]);
  if (nuevo !== texto) {
    await writeFile(f, nuevo);
    console.log(`${relative(ROOT, f)}: ${n} colores`);
    total += n;
  }
}

const nombres = [...usados].sort();
const oscuro = nombres.map((v) => `  ${v}: ${deNombre(v).color};`);
const claro = nombres.map((v) => {
  const { modo, color } = deNombre(v);
  return `  ${v}: ${aClaro(color, modo)};`;
});
await writeFile(
  SALIDA,
  `/* Generado por scripts/tema/gen-tema.mjs: cada color escrito a mano en los estilos, con su valor
   oscuro (el de siempre) y el claro (src/lib/ui/colorTema.js). No se edita a mano. */\n\n` +
    `:root {\n${oscuro.join('\n')}\n}\n\n:root[data-tema='claro'] {\n${claro.join('\n')}\n}\n`
);
console.log(`${total} colores convertidos; ${nombres.length} variables en ${relative(ROOT, SALIDA)}`);
