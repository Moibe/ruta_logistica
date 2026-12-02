import COMBUSTIBLES from '$lib/domain/datos/combustibles.json';
import CRUCEROS_JSON from '$lib/domain/datos/cruceros.json';
import PLATAFORMAS from '$lib/domain/datos/plataformas.json';
import { añoDecimal } from '$lib/domain/calendario';
import { CLASES_BARCO } from '$lib/domain/barcos';
import { TIPOS_CARGA, toneladasDeClase } from '$lib/domain/comercioMar';
import type { Pt } from '$lib/domain/interiorGeo';
import type { GeoPuerto } from '$lib/domain/puertoGeo';
import type { Factores } from '$lib/domain/cesiones';
import { comercioCon, factorMuelle, habilitado, horasCerrado, puertoInterior, type EstadoPuerto } from '$lib/domain/puertosInterior';

/**
 * The ships coming and going in a port's close-up. How many: the port's real
 * trade (SEMAR) over what a ship of each kind carries per call in the game;
 * its oil and fuel (SEMAR) in tankers; the supply vessels of Dos Bocas and
 * Ciudad del Carmen; Ensenada's cruise ships. How long: the game's hours at
 * berth for each class, as the port's works leave them, plus the way in and
 * out of the harbour at harbour speed. With every berth taken, or the port
 * closed for weather, they wait at anchor outside.
 *
 * The harbour's water is found by drawing the view's land, basins and piers on
 * a grid (`prepararPuerto`): the berths are the water next to its piers and
 * quays, and each one's way out to the open sea is the cheapest path through
 * the water, kept off the shores.
 */

// ---- the harbour's geometry -----------------------------------------------------------------------

export type Atraque = {
  /** Where the ship lies, and its heading (radians, x east, y north). */
  punto: Pt;
  rumbo: number;
  /** From the open sea to the berth, metres. */
  ruta: Pt[];
  largo: number;
};

export type Rada = { atraques: Atraque[]; fondeo: Pt[] };

/** Metres per cell of the water grid. */
const CELDA = 20;

/** The harbour's berths, their ways in, and where ships anchor outside. Null if the view has no open sea. */
export function prepararPuerto(geo: GeoPuerto): Rada | null {
  const { x0, x1, y0, y1 } = geo.caja;
  const W = Math.ceil((x1 - x0) / CELDA);
  const H = Math.ceil((y1 - y0) / CELDA);
  const lienzo = document.createElement('canvas');
  lienzo.width = W;
  lienzo.height = H;
  const g = lienzo.getContext('2d', { willReadFrequently: true });
  if (!g) return null;
  // Metres to cells: x east, y north (the grid's rows run south).
  g.setTransform(1 / CELDA, 0, 0, -1 / CELDA, -x0 / CELDA, y1 / CELDA);
  const anillo = (pts: Pt[]) => {
    g.moveTo(pts[0][0], pts[0][1]);
    for (const p of pts) g.lineTo(p[0], p[1]);
    g.closePath();
  };
  g.fillStyle = '#fff';
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Land, then the basins and lagoons back as water, then piers and breakwaters as land.
  g.fillStyle = '#000';
  for (const t of geo.tierra) {
    g.beginPath();
    anillo(t);
    g.fill();
  }
  g.fillStyle = '#fff';
  for (const a of geo.agua) {
    g.beginPath();
    anillo(a);
    g.fill();
  }
  for (const l of geo.lagunas ?? []) {
    g.beginPath();
    for (const a of l.anillos) anillo(a);
    g.fill('evenodd');
  }
  g.fillStyle = '#000';
  g.strokeStyle = '#000';
  g.lineWidth = 30;
  for (const o of geo.obras) {
    g.beginPath();
    if (o.area) {
      anillo(o.puntos);
      g.fill();
    } else {
      g.moveTo(o.puntos[0][0], o.puntos[0][1]);
      for (const p of o.puntos) g.lineTo(p[0], p[1]);
      g.stroke();
    }
  }
  const px = g.getImageData(0, 0, W, H).data;
  const N = W * H;
  const agua = new Uint8Array(N);
  for (let i = 0; i < N; i++) agua[i] = px[i * 4] > 127 ? 1 : 0;

  // Distance to the nearest land, in cells (chamfer, two passes).
  const dist = new Float32Array(N);
  for (let i = 0; i < N; i++) dist[i] = agua[i] ? 1e9 : 0;
  const D2 = Math.SQRT2;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!dist[i]) continue;
      if (x > 0) dist[i] = Math.min(dist[i], dist[i - 1] + 1);
      if (y > 0) {
        dist[i] = Math.min(dist[i], dist[i - W] + 1);
        if (x > 0) dist[i] = Math.min(dist[i], dist[i - W - 1] + D2);
        if (x < W - 1) dist[i] = Math.min(dist[i], dist[i - W + 1] + D2);
      }
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (!dist[i]) continue;
      if (x < W - 1) dist[i] = Math.min(dist[i], dist[i + 1] + 1);
      if (y < H - 1) {
        dist[i] = Math.min(dist[i], dist[i + W] + 1);
        if (x < W - 1) dist[i] = Math.min(dist[i], dist[i + W + 1] + D2);
        if (x > 0) dist[i] = Math.min(dist[i], dist[i + W - 1] + D2);
      }
    }

  // A ship keeps 40 m off any shore; it pays more the closer it runs, so it keeps to mid-channel.
  const navegable = (i: number) => agua[i] && dist[i] >= 2;
  const costo = new Float64Array(N).fill(Infinity);
  const previo = new Int32Array(N).fill(-1);
  const monton = new Monton();
  for (let x = 0; x < W; x++)
    for (const y of [0, H - 1]) {
      const i = y * W + x;
      if (navegable(i)) ((costo[i] = 0), monton.meter(i, 0));
    }
  for (let y = 0; y < H; y++)
    for (const x of [0, W - 1]) {
      const i = y * W + x;
      if (navegable(i) && costo[i]) ((costo[i] = 0), monton.meter(i, 0));
    }
  if (!monton.n) return null;
  const VEC = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, D2],
    [1, -1, D2],
    [-1, 1, D2],
    [-1, -1, D2],
  ];
  while (monton.n) {
    const [i, c] = monton.sacar();
    if (c > costo[i]) continue;
    const x = i % W;
    const y = (i / W) | 0;
    for (const [dx, dy, l] of VEC) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (!navegable(j)) continue;
      const nc = c + l * (1 + 6 / Math.max(1, dist[j]));
      if (nc < costo[j]) {
        costo[j] = nc;
        previo[j] = i;
        monton.meter(j, nc);
      }
    }
  }

  const aCelda = (p: Pt) => {
    const cx = Math.floor((p[0] - x0) / CELDA);
    const cy = Math.floor((y1 - p[1]) / CELDA);
    return cx < 0 || cy < 0 || cx >= W || cy >= H ? -1 : cy * W + cx;
  };
  const aMetros = (i: number): Pt => [x0 + ((i % W) + 0.5) * CELDA, y1 - (((i / W) | 0) + 0.5) * CELDA];

  // What the shore is, for berthing: piers and quays best, then the shore under cranes, then
  // industrial and port land; never a marina. Drawn on a second grid, as shades of grey.
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.setTransform(1 / CELDA, 0, 0, -1 / CELDA, -x0 / CELDA, y1 / CELDA);
  g.lineWidth = 60;
  g.fillStyle = g.strokeStyle = 'rgb(80,80,80)';
  for (const s of geo.suelo) {
    if (s.uso !== 'industrial' && s.uso !== 'port' && s.uso !== 'harbour') continue;
    g.beginPath();
    anillo(s.puntos);
    g.fill();
    g.stroke();
  }
  g.fillStyle = 'rgb(160,160,160)';
  for (const p of geo.gruas) {
    g.beginPath();
    g.arc(p[0], p[1], 90, 0, 2 * Math.PI);
    g.fill();
  }
  g.fillStyle = g.strokeStyle = 'rgb(240,240,240)';
  for (const o of geo.obras) {
    if (o.tipo !== 'pier' && o.tipo !== 'quay') continue;
    g.beginPath();
    if (o.area) anillo(o.puntos);
    else {
      g.moveTo(o.puntos[0][0], o.puntos[0][1]);
      for (const p of o.puntos) g.lineTo(p[0], p[1]);
    }
    if (o.area) g.fill();
    g.stroke();
  }
  g.fillStyle = g.strokeStyle = '#000';
  g.lineWidth = 200;
  for (const m of geo.marinas) {
    g.beginPath();
    anillo(m.puntos);
    g.fill();
    g.stroke();
  }
  const orilla = g.getImageData(0, 0, W, H).data;
  // The lagoons proper (not the basins and canals drawn the same way): ships may cross them, but
  // there is no port there (yet; Cuyutlán's is for the player to build).
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.setTransform(1 / CELDA, 0, 0, -1 / CELDA, -x0 / CELDA, y1 / CELDA);
  g.fillStyle = '#fff';
  for (const l of geo.lagunas ?? []) {
    if (!/^(laguna|pampa)/i.test(l.nombre ?? '')) continue;
    g.beginPath();
    for (const a of l.anillos) anillo(a);
    g.fill('evenodd');
  }
  const enLaguna = g.getImageData(0, 0, W, H).data;
  const clase = (i: number) => {
    const v = orilla[i * 4];
    return v > 200 ? 3 : v > 120 ? 2 : v > 40 ? 1 : 0;
  };

  // Berths: reachable water 40–60 m off such a shore, lying along it, a ship's length apart.
  const candidatos: { p: Pt; rumbo: number; i: number; nota: number }[] = [];
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (!navegable(i) || dist[i] >= 3 || !Number.isFinite(costo[i]) || enLaguna[i * 4] > 127) continue;
      // Away from the shore (x east, y north), from the distance field.
      const gx = dist[i + 1] - dist[i - 1];
      const gy = dist[i - W] - dist[i + W];
      const gl = Math.hypot(gx, gy);
      if (!gl) continue;
      const [nx, ny] = [gx / gl, gy / gl];
      const c = aMetros(i);
      const tierra = aCelda([c[0] - nx * dist[i] * CELDA, c[1] - ny * dist[i] * CELDA]);
      if (tierra < 0) continue;
      let nota = 0;
      for (const d of [0, 1, -1, W, -W]) if (tierra + d >= 0 && tierra + d < N) nota = Math.max(nota, clase(tierra + d));
      if (!nota) continue;
      // The ship's centre 20 m off the quay face.
      const off = dist[i] * CELDA - 20;
      candidatos.push({ p: [c[0] - nx * off, c[1] - ny * off], rumbo: Math.atan2(ny, nx) + Math.PI / 2, i, nota });
    }
  // Piers first, then cranes, then the rest; within each, the nearest the sea.
  candidatos.sort((a, b) => b.nota - a.nota || costo[a.i] - costo[b.i]);
  // Bare industrial shore only to make up a dozen berths where piers and cranes don't.
  const atraques: Atraque[] = [];
  for (const c of candidatos) {
    if (atraques.length >= 40 || (c.nota < 2 && atraques.length >= 12)) break;
    if (atraques.some((a) => Math.hypot(a.punto[0] - c.p[0], a.punto[1] - c.p[1]) < 230)) continue;
    // The way in: back from the berth to the open sea, then turned around.
    const camino: Pt[] = [];
    for (let i = c.i; i >= 0; i = previo[i]) camino.push(aMetros(i));
    camino.reverse();
    const ruta = simplificar([...camino, c.p], 30);
    let largo = 0;
    for (let k = 1; k < ruta.length; k++) largo += Math.hypot(ruta[k][0] - ruta[k - 1][0], ruta[k][1] - ruta[k - 1][1]);
    // Lie along the quay, the way it came in.
    const [pa, pb] = ruta.length > 1 ? [ruta[ruta.length - 2], ruta[ruta.length - 1]] : [c.p, c.p];
    const llega = Math.atan2(pb[1] - pa[1], pb[0] - pa[0]);
    const rumbo = Math.cos(llega - c.rumbo) >= 0 ? c.rumbo : c.rumbo + Math.PI;
    atraques.push({ punto: c.p, rumbo, ruta, largo });
  }
  if (!atraques.length) return null;

  // The anchorage: open water outside the harbour mouth, where the ways in run clear of the shores.
  const ref = atraques.reduce((a, b) => (a.largo < b.largo ? a : b));
  let boca = ref.ruta[0];
  for (const p of ref.ruta) {
    const i = aCelda(p);
    if (i >= 0 && dist[i] >= 25) boca = p;
    else break;
  }
  const fondeo: Pt[] = [];
  for (let r = 500; r <= 3000 && fondeo.length < 10; r += 350)
    for (let a = 0; a < 12 && fondeo.length < 10; a++) {
      const p: Pt = [boca[0] + r * Math.cos((a * Math.PI) / 6), boca[1] + r * Math.sin((a * Math.PI) / 6)];
      const i = aCelda(p);
      if (i >= 0 && dist[i] >= 25 && Number.isFinite(costo[i]) && fondeo.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 380)) fondeo.push(p);
    }
  if (!fondeo.length) fondeo.push(ref.ruta[0]);
  return { atraques, fondeo };
}

/** Douglas–Peucker: drop the points within `tol` metres of the line through their neighbours. */
function simplificar(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let max = 0;
  let k = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L;
    if (d > max) ((max = d), (k = i));
  }
  if (max <= tol) return [a, b];
  return [...simplificar(pts.slice(0, k + 1), tol).slice(0, -1), ...simplificar(pts.slice(k), tol)];
}

/** A binary min-heap of cells by cost. */
class Monton {
  i: number[] = [];
  c: number[] = [];
  n = 0;
  meter(i: number, c: number) {
    let k = this.n++;
    this.i[k] = i;
    this.c[k] = c;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (this.c[p] <= this.c[k]) break;
      [this.i[p], this.i[k]] = [this.i[k], this.i[p]];
      [this.c[p], this.c[k]] = [this.c[k], this.c[p]];
      k = p;
    }
  }
  sacar(): [number, number] {
    const r: [number, number] = [this.i[0], this.c[0]];
    this.n--;
    this.i[0] = this.i[this.n];
    this.c[0] = this.c[this.n];
    let k = 0;
    for (;;) {
      const l = 2 * k + 1;
      const d = l + 1;
      let m = k;
      if (l < this.n && this.c[l] < this.c[m]) m = l;
      if (d < this.n && this.c[d] < this.c[m]) m = d;
      if (m === k) break;
      [this.i[m], this.i[k]] = [this.i[k], this.i[m]];
      [this.c[m], this.c[k]] = [this.c[k], this.c[m]];
      k = m;
    }
    return r;
  }
}

// ---- how many ships, how long ------------------------------------------------------------------

export type TipoBuque = 'contenedores' | 'granel' | 'general' | 'tanque' | 'petrolero' | 'abastecedor' | 'crucero' | 'expedicion';

/** Each kind: its length and beam (m), and its hours at berth (the game's class, or its own). */
export const BUQUES: Record<TipoBuque, { nombre: string; largo: number; manga: number; horas: number; clase?: string }> = {
  contenedores: { nombre: 'Portacontenedores', largo: 200, manga: 30, horas: CLASES_BARCO.contenedores.enPuerto, clase: 'contenedores' },
  granel: { nombre: 'Granelero', largo: 180, manga: 30, horas: CLASES_BARCO.granel.enPuerto, clase: 'granel' },
  general: { nombre: 'Barco de carga general', largo: 170, manga: 28, horas: CLASES_BARCO.roro.enPuerto, clase: 'roro' },
  tanque: { nombre: 'Buque tanque', largo: 185, manga: 32, horas: CLASES_BARCO.tanque.enPuerto, clase: 'tanque' },
  petrolero: { nombre: 'Petrolero de crudo', largo: 250, manga: 44, horas: 36 },
  abastecedor: { nombre: 'Barco abastecedor', largo: 75, manga: 16, horas: CLASES_BARCO.abastecedor.enPuerto, clase: 'abastecedor' },
  crucero: { nombre: 'Crucero', largo: 290, manga: 36, horas: 10 },
  expedicion: { nombre: 'Crucero de expedición', largo: 100, manga: 17, horas: 10 },
};

/**
 * The cruise ships of the other ports in 2018 (SCT, `datos/cruceros.json`): calls a year, and their
 * passengers. Ensenada's go with its works (`puertos-interior.json`).
 */
type CruceroPuerto = { buques: number; pasajeros: number; expedicion?: number; pasajerosExpedicion?: number; dato?: string };
const CRUCEROS = (CRUCEROS_JSON as unknown as { puertos: Record<string, CruceroPuerto> }).puertos;
export const FUENTE_CRUCEROS = (CRUCEROS_JSON as unknown as { fuente: { fuente: string; url: string } }).fuente;

/**
 * How big a port's cruise ships are, against the game's (2,800 passengers, 290 m): by the
 * passengers each call brings, the length going with their square root (estimate of the game).
 */
function escalaCruceros(id: string): number {
  const cr = puertoInterior(id)?.cruceros;
  const c = CRUCEROS[id];
  const porBuque = cr ? PASAJEROS_CRUCERO : c && c.buques > 0 ? c.pasajeros / c.buques : 2800;
  return Math.max(0.6, Math.min(1.1, Math.sqrt(porBuque / 2800)));
}

/** Tonnes a tanker carries per call: 320 thousand barrels of fuel; a crude carrier, a million barrels (estimates of the game). */
const T_TANQUE = 42000;
const T_PETROLERO = 136000;
/** Passengers a cruise ship brings to Ensenada: 674,469 in 269 calls in 2019 (DATATUR). */
const PASAJEROS_CRUCERO = 674469 / 269;
/** Harbour speed (6 knots) in metres an hour, and half an hour to moor or cast off. */
const VELOCIDAD = 6 * 1852;
const AMARRE = 0.5;

const pet = (COMBUSTIBLES as unknown as { puertos: { porPuerto: Record<string, Record<string, number[]>> } }).puertos.porPuerto;
const ABASTO: Record<string, [number, number]> = { 'dos-bocas': [2068751, 2039818], 'ciudad-del-carmen': [207062, 192359] };
const T_ABASTECEDOR = (PLATAFORMAS as unknown as { barco: { toneladas: number } }).barco.toneladas;

/** Calls a year by kind at port `id` at game hour `horas`, with its works as they stand. */
export function escalasAño(id: string, e: EstadoPuerto | undefined, horas: number, f?: Factores): Record<TipoBuque, number> {
  const out = { contenedores: 0, granel: 0, general: 0, tanque: 0, petrolero: 0, abastecedor: 0, crucero: 0, expedicion: 0 } as Record<TipoBuque, number>;
  const c = comercioCon(`puerto:${id}`, e, horas, f);
  if (c) {
    const t = (k: (typeof TIPOS_CARGA)[number]) => c.exp[k] + c.imp[k];
    out.contenedores = t('contenedores') / toneladasDeClase('contenedores');
    out.granel = t('granel') / toneladasDeClase('granel');
    out.general = t('general') / toneladasDeClase('roro');
  }
  // Oil: 2018 to 2024 in step, then 2024's.
  const u = Math.max(0, Math.min(1, (añoDecimal(horas) - 2018) / 6));
  const p = pet[id];
  if (p?.['2018'] && p['2024']) {
    const v = p['2018'].map((x, k) => x + (p['2024'][k] - x) * u);
    out.tanque = ((v[0] + v[2] + v[3]) / T_TANQUE) * (f?.petroleo ?? 1);
    // Exports from the crude ports go in the buyers' big tankers.
    if (['dos-bocas', 'salina-cruz', 'coatzacoalcos'].includes(id)) out.petrolero = v[1] / T_PETROLERO;
    else out.tanque += (v[1] / T_TANQUE) * (f?.petroleo ?? 1);
  }
  const a = ABASTO[id];
  if (a) out.abastecedor = (a[0] + (a[1] - a[0]) * u) / T_ABASTECEDOR;
  const cr = puertoInterior(id)?.cruceros;
  if (cr) out.crucero = (cr.pasajeros * (1 + (habilitado(id, e, horas, 'cruceros') ? cr.crece : 0))) / PASAJEROS_CRUCERO;
  else if (CRUCEROS[id]) {
    out.crucero = CRUCEROS[id].buques;
    out.expedicion = CRUCEROS[id].expedicion ?? 0;
  }
  return out;
}

// ---- the comings and goings --------------------------------------------------------------------

export type Visita = {
  id: string;
  tipo: TipoBuque;
  nombre: string;
  /** Game hours: it reaches the anchorage, it starts in, it moors, it casts off, it's out. */
  llega: number;
  entra: number;
  atraca: number;
  zarpa: number;
  sale: number;
  atraque: number;
  fondeo: number;
};

export type BuqueVisto = { id: string; nombre: string; tipo: TipoBuque; escala: number; punto: Pt; rumbo: number; fase: 'fondeado' | 'entrando' | 'atracado' | 'saliendo' | 'monoboya'; zarpa: number; atraca: number };

/** Where crude is loaded offshore, at single-point moorings: the big tankers never come in. */
const MONOBOYA = new Set(['dos-bocas', 'salina-cruz']);

const DIA = 24;

/**
 * Ships' names, made up in the style of each kind (no shipping line's): two
 * words, and now and then a numeral; the supply vessels, Gulf coast places, as
 * Mexican offshore boats are often named.
 */
const NOMBRES: Record<TipoBuque, string[][]> = {
  contenedores: [
    ['Pacific', 'Atlantic', 'Ocean', 'Northern', 'Southern', 'Golden', 'Silver', 'Blue', 'Grand', 'Eastern', 'Coral', 'Jade', 'Polar', 'Royal', 'Bright'],
    ['Horizon', 'Pearl', 'Voyager', 'Harmony', 'Express', 'Trader', 'Navigator', 'Fortune', 'Glory', 'Promise', 'Unity', 'Venture', 'Dawn', 'Crown', 'Meridian'],
  ],
  granel: [
    ['Cape', 'Iron', 'Stone', 'Sea', 'Great', 'Delta', 'Coastal', 'Baltic', 'Andes', 'Sierra', 'Pampa', 'Granite'],
    ['Pioneer', 'Duke', 'Ranger', 'Endeavour', 'Titan', 'Mariner', 'Breeze', 'Hope', 'Victory', 'Falcon', 'Eagle', 'Harvest'],
  ],
  general: [
    ['Global', 'Trans', 'Island', 'Caribbean', 'Gulf', 'Tropic', 'Aurora', 'Cobalt', 'Atlas', 'Nova'],
    ['Link', 'Star', 'Wave', 'Bridge', 'Liberty', 'Quest', 'Arrow', 'Carrier', 'Runner', 'Way'],
  ],
  tanque: [
    ['Aegean', 'Ionian', 'Nordic', 'Caribe', 'Sunrise', 'Clipper', 'Laguna', 'Orion', 'Mistral', 'Sirocco'],
    ['Spirit', 'Prospect', 'Leader', 'Pride', 'Grace', 'Energy', 'Wind', 'Current', 'Tide', 'Swift'],
  ],
  petrolero: [
    ['Olympic', 'Universal', 'Crystal', 'Majestic', 'Imperial', 'Atlantic', 'Meridian', 'Boreal'],
    ['Legend', 'Monarch', 'Sovereign', 'Emperor', 'Destiny', 'Colossus', 'Fortitude', 'Valor'],
  ],
  abastecedor: [
    ['Isla Aguada', 'Isla Arena', 'Cabo Catoche', 'Punta Xen', 'Sabancuy', 'Champotón', 'Chiltepec', 'Frontera', 'Punta Allen', 'Celestún', 'Laguna Azul', 'Chenkán', 'Tupilco', 'Sánchez Magallanes'],
  ],
  crucero: [
    ['Pacific', 'Ocean', 'Coral', 'Azure', 'Golden', 'Silver', 'Grand', 'Southern'],
    ['Serenade', 'Splendor', 'Jewel', 'Odyssey', 'Melody', 'Sonata', 'Paradise', 'Reverie'],
  ],
  expedicion: [
    ['Sea', 'Island', 'Gulf', 'Cortez', 'Desert', 'Whale', 'Pelican', 'Manta'],
    ['Explorer', 'Wanderer', 'Seeker', 'Ranger', 'Drifter', 'Scout', 'Pilgrim', 'Rover'],
  ],
};
const NUMERALES = ['II', 'III', 'IV', 'V', 'VII', 'IX'];

/** A visit's ship's name, the same every time for the same visit. */
export function nombreBuque(tipo: TipoBuque, id: string): string {
  const r = aleatorio(semillaDe(`nombre:${id}`));
  const partes = NOMBRES[tipo].map((l) => l[Math.floor(r() * l.length)]);
  const n = r();
  return n < 0.3 ? `${partes.join(' ')} ${NUMERALES[Math.floor(r() * NUMERALES.length)]}` : partes.join(' ');
}

/** A small deterministic generator: the same port and day always bring the same ships. */
function aleatorio(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const semillaDe = (texto: string) => [...texto].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);

/** How many arrivals a Poisson process with mean `m` brings, by inversion. */
function poisson(m: number, r: () => number): number {
  let k = 0;
  let p = Math.exp(-m);
  let s = p;
  const u = r();
  while (u > s && k < 200) {
    k++;
    p *= m / k;
    s += p;
  }
  return k;
}

/**
 * A port's traffic, kept as the clock runs: each day's ships are drawn the same way every time,
 * and they take the berths in order of arrival. Going back in time (Realidad) or far ahead starts it again.
 */
export class TraficoPuerto {
  visitas: Visita[] = [];
  #libre: number[];
  #hasta = -Infinity;
  #desde = 0;
  /** How big this port's cruise ships are against the game's (`escalaCruceros`). */
  #escalaCrucero: number;
  constructor(
    public id: string,
    public rada: Rada
  ) {
    this.#libre = rada.atraques.map(() => -Infinity);
    this.#escalaCrucero = escalaCruceros(id);
  }

  /** The ships in the harbour at game hour `horas`. */
  ver(horas: number, e: EstadoPuerto | undefined, f?: Factores): BuqueVisto[] {
    if (horas < this.#desde || horas > this.#hasta + 20 * DIA) this.#empezar(horas - 8 * DIA);
    // `#hasta` is where the days drawn so far end: the next day starts there.
    while (this.#hasta < horas + DIA) this.#dia(Math.round(this.#hasta / DIA), e, f);
    // Forget what's long gone.
    if (this.visitas.length > 400) this.visitas = this.visitas.filter((v) => v.sale > horas - DIA);
    const out: BuqueVisto[] = [];
    for (const v of this.visitas) {
      if (horas < v.llega || horas >= v.sale) continue;
      const b = this.#donde(v, horas);
      if (b) out.push(b);
    }
    return out;
  }

  #empezar(desde: number) {
    this.visitas = [];
    this.#libre = this.rada.atraques.map(() => -Infinity);
    this.#desde = desde;
    this.#hasta = Math.floor(desde / DIA) * DIA;
  }

  /** Day `d`'s arrivals, by kind, each given a berth when one frees and the port is open. */
  #dia(d: number, e: EstadoPuerto | undefined, f?: Factores) {
    const t0 = d * DIA;
    const año = escalasAño(this.id, e, t0, f);
    const azar = aleatorio(semillaDe(`${this.id}:${d}`));
    const llegan: { tipo: TipoBuque; t: number; n: number }[] = [];
    for (const tipo of Object.keys(año) as TipoBuque[]) {
      const n = poisson(año[tipo] / 365.25, azar);
      for (let k = 0; k < n; k++) llegan.push({ tipo, t: t0 + azar() * DIA, n: k });
    }
    llegan.sort((a, b) => a.t - b.t);
    const cerrado = (t: number) => horasCerrado(this.id, e, t);
    for (const l of llegan) {
      // A supply vessel doesn't sail for a closed port: it stays at the platforms, or in port.
      if (l.tipo === 'abastecedor' && cerrado(l.t) > 0) continue;
      if (l.tipo === 'petrolero' && MONOBOYA.has(this.id)) {
        // Out at the buoy: it loads there, and waits out the weather there.
        let zarpa = l.t + BUQUES.petrolero.horas;
        for (let k = 0; k < 5 && cerrado(zarpa) > 0; k++) zarpa += cerrado(zarpa);
        const vid = `${this.id}-${d}-${l.tipo}-${l.n}`;
        this.visitas.push({ id: vid, nombre: nombreBuque(l.tipo, vid), tipo: l.tipo, llega: l.t, entra: l.t, atraca: l.t, zarpa, sale: zarpa, atraque: -1, fondeo: Math.floor(azar() * 1e6) });
        continue;
      }
      // The best berth free when it arrives (they're in order), else the one that frees first.
      let b = this.#libre.findIndex((x) => x <= l.t);
      if (b < 0) b = this.#libre.reduce((m, x, i) => (x < this.#libre[m] ? i : m), 0);
      const atr = this.rada.atraques[b];
      const viaje = atr.largo / VELOCIDAD + AMARRE;
      let entra = Math.max(l.t, this.#libre[b]);
      for (let k = 0; k < 5 && cerrado(entra) > 0; k++) entra += cerrado(entra);
      const atraca = entra + viaje;
      const c = BUQUES[l.tipo];
      const horas = c.horas * (c.clase ? factorMuelle(this.id, e, entra, c.clase) : 1);
      let zarpa = atraca + horas;
      for (let k = 0; k < 5 && cerrado(zarpa) > 0; k++) zarpa += cerrado(zarpa);
      const sale = zarpa + viaje;
      this.#libre[b] = zarpa + AMARRE;
      const vid = `${this.id}-${d}-${l.tipo}-${l.n}`;
      this.visitas.push({ id: vid, nombre: nombreBuque(l.tipo, vid), tipo: l.tipo, llega: l.t, entra, atraca, zarpa, sale, atraque: b, fondeo: Math.floor(azar() * 1e6) });
    }
    this.#hasta = t0 + DIA;
  }

  /** Where a ship is at game hour `h`: at anchor, on its way in, at its berth, or on its way out. */
  #donde(v: Visita, h: number): BuqueVisto | null {
    const base = { id: v.id, nombre: v.nombre, tipo: v.tipo, escala: v.tipo === 'crucero' ? this.#escalaCrucero : 1, zarpa: v.zarpa, atraca: v.atraca };
    if (v.atraque < 0) {
      // The buoys: the anchorage's farthest points.
      const f = this.rada.fondeo;
      return { ...base, punto: f[f.length - 1 - (v.fondeo % Math.min(2, f.length))], rumbo: (v.fondeo % 360) * (Math.PI / 180), fase: 'monoboya' };
    }
    const a = this.rada.atraques[v.atraque];
    if (h < v.entra) {
      const f = this.rada.fondeo[v.fondeo % this.rada.fondeo.length];
      return { ...base, punto: f, rumbo: (v.fondeo % 360) * (Math.PI / 180), fase: 'fondeado' };
    }
    if (h >= v.atraca && h < v.zarpa) return { ...base, punto: a.punto, rumbo: a.rumbo, fase: 'atracado' };
    // Under way: along the way in (or out, backwards), at harbour speed.
    const entrando = h < v.atraca;
    const viaje = v.atraca - v.entra;
    const f = entrando ? (h - v.entra) / viaje : 1 - (h - v.zarpa) / (v.sale - v.zarpa);
    const [p, rumbo] = sobreRuta(a.ruta, a.largo * Math.max(0, Math.min(1, f)));
    return { ...base, punto: p, rumbo: entrando ? rumbo : rumbo + Math.PI, fase: entrando ? 'entrando' : 'saliendo' };
  }
}

/** The point `m` metres along a route, and the heading there. */
function sobreRuta(ruta: Pt[], m: number): [Pt, number] {
  for (let k = 1; k < ruta.length; k++) {
    const [a, b] = [ruta[k - 1], ruta[k]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (m <= L || k === ruta.length - 1) {
      const f = L > 0 ? Math.min(1, m / L) : 0;
      return [[a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], Math.atan2(b[1] - a[1], b[0] - a[0])];
    }
    m -= L;
  }
  return [ruta[0], 0];
}
