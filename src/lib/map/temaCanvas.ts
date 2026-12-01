import { aClaro } from '$lib/ui/colorTema.js';
import { tema } from '$lib/ui/tema.svelte';

const envueltos = new WeakMap<object, CanvasRenderingContext2D>();

/** A canvas's 2D context, wrapped once (`conTema`) and reused frame after frame. */
export function ctx2d(canvas: HTMLCanvasElement | null | undefined): CanvasRenderingContext2D | null {
  if (!canvas) return null;
  let c = envueltos.get(canvas);
  if (!c) {
    const g = canvas.getContext('2d');
    if (!g) return null;
    c = conTema(g);
    envueltos.set(canvas, c);
  }
  return c;
}

/**
 * A 2D context that draws in the page's theme. The canvases are painted with
 * the dark board's colours; in the light theme each colour set on this context
 * (fill, stroke, shadow, a gradient's stops) is translated as it's set, and
 * text gets the stronger translation for text (`aClaro`). In the dark theme
 * nothing changes.
 *
 * Wrap only contexts that paint what's seen: a hit-testing context doesn't care.
 */
export function conTema<T extends CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D>(ctx: T): T {
  const proto = Object.getPrototypeOf(ctx);
  const desc = (p: string) => Object.getOwnPropertyDescriptor(proto, p)!;
  const fill = desc('fillStyle');
  const stroke = desc('strokeStyle');
  const shadow = desc('shadowColor');
  /** The fill as the caller set it, to translate it again as text. */
  let fillOriginal: unknown = null;
  const claro = () => tema.actual === 'claro';
  const traducir = (v: unknown, modo: 'trazo' | 'texto' = 'trazo') => (claro() && typeof v === 'string' ? aClaro(v, modo) : v);

  Object.defineProperty(ctx, 'fillStyle', {
    get: () => fill.get!.call(ctx),
    set: (v) => {
      fillOriginal = v;
      fill.set!.call(ctx, traducir(v));
    },
  });
  Object.defineProperty(ctx, 'strokeStyle', {
    get: () => stroke.get!.call(ctx),
    set: (v) => stroke.set!.call(ctx, traducir(v)),
  });
  Object.defineProperty(ctx, 'shadowColor', {
    get: () => shadow.get!.call(ctx),
    set: (v) => shadow.set!.call(ctx, traducir(v)),
  });

  // Glows add light ('lighter'): on a light board that only washes out to white, so they paint plainly.
  const composite = desc('globalCompositeOperation');
  Object.defineProperty(ctx, 'globalCompositeOperation', {
    get: () => composite.get!.call(ctx),
    set: (v) => composite.set!.call(ctx, claro() && v === 'lighter' ? 'source-over' : v),
  });

  // Gradients: their stops, as they're added.
  for (const nombre of ['createLinearGradient', 'createRadialGradient', 'createConicGradient'] as const) {
    const original = (ctx as unknown as Record<string, ((...a: number[]) => CanvasGradient) | undefined>)[nombre];
    if (!original) continue;
    (ctx as unknown as Record<string, unknown>)[nombre] = (...args: number[]) => {
      const g = original.apply(ctx, args);
      if (!claro()) return g;
      const add = g.addColorStop.bind(g);
      g.addColorStop = (o: number, c: string) => add(o, aClaro(c));
      return g;
    };
  }

  // Text: the fill translated as text (more contrast), then back.
  const fillText = ctx.fillText.bind(ctx);
  ctx.fillText = (texto: string, x: number, y: number, max?: number) => {
    if (!claro() || typeof fillOriginal !== 'string') return max === undefined ? fillText(texto, x, y) : fillText(texto, x, y, max);
    const antes = fill.get!.call(ctx);
    fill.set!.call(ctx, aClaro(fillOriginal, 'texto'));
    if (max === undefined) fillText(texto, x, y);
    else fillText(texto, x, y, max);
    fill.set!.call(ctx, antes);
  };

  // save/restore bring the fill back without going through the setter: keep the original in step.
  const pila: unknown[] = [];
  const save = ctx.save.bind(ctx);
  const restore = ctx.restore.bind(ctx);
  ctx.save = () => {
    pila.push(fillOriginal);
    save();
  };
  ctx.restore = () => {
    if (pila.length) fillOriginal = pila.pop();
    restore();
  };
  return ctx;
}
