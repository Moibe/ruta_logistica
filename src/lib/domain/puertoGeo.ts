import type { Pt } from './interiorGeo';

/**
 * The drawing of a port's close-up (`static/data/puertos/<id>.json`, from
 * `scripts/puertos/gen-interior.mjs`, all of it OpenStreetMap): metres east
 * (x) and north (y) of the port's centre. Only the view reads it, so it's
 * fetched, not bundled.
 */

type Linea = { puntos: Pt[] };

export type GeoPuerto = {
  id: string;
  centro: { lon: number; lat: number };
  caja: { x0: number; x1: number; y0: number; y1: number };
  /** The land inside the view: the coastline closed against the view's box, and islands. */
  tierra: Pt[][];
  /** Lagoons, basins and docks. */
  agua: Pt[][];
  /** Lagoons and wide rivers drawn as multipolygons: their outer rings and the islands inside (even-odd). */
  lagunas?: { nombre?: string; anillos: Pt[][] }[];
  humedal: Pt[][];
  playa: Pt[][];
  rios: (Linea & { tipo: string; nombre?: string })[];
  /** Piers and quays (areas or lines), breakwaters and groynes. */
  obras: (Linea & { tipo: 'pier' | 'quay' | 'breakwater' | 'groyne'; area: boolean; nombre?: string })[];
  marinas: (Linea & { nombre?: string })[];
  suelo: (Linea & { uso: string; nombre?: string; operador?: string })[];
  pistas: Pt[][];
  caminos: (Linea & { tipo: 'mayor' | 'medio'; ref?: string; nombre?: string })[];
  calles: Pt[][];
  vias: (Linea & { estado: string; servicio?: string; nombre?: string; operador?: string })[];
  edificios: Pt[][];
  /** Storage tanks: centre and radius. */
  tanques: [number, number, number][];
  gruas: Pt[];
  faros: { nombre?: string; puntos: Pt }[];
  lineas: Pt[][];
  lugares: { nombre: string; tipo: string; punto: Pt }[];
};

export async function cargarPuerto(id: string): Promise<GeoPuerto> {
  const res = await fetch(`/data/puertos/${id}.json`);
  if (!res.ok) throw new Error(`puerto ${id}: HTTP ${res.status}`);
  return (await res.json()) as GeoPuerto;
}
