// Draws each of the board's ports for its close-up view, from OpenStreetMap (`osm-puertos.mjs`):
// the land and the sea (the coastline, closed against the view's box), lagoons and rivers,
// piers, quays and breakwaters, port and industrial land, roads, tracks, big buildings, tanks,
// cranes and names.
//
//   node scripts/puertos/gen-interior.mjs            every port
//   node scripts/puertos/gen-interior.mjs veracruz   one
//
// Writes static/data/puertos/<id>.json: metres east (x) and north (y) of the port's centre
// (a plane tangent there: at 8 km it's off by centimetres). Only the view reads it.
//
// The port's centre and the half-width of its view are in `VISTAS` below when the board's
// marker (puertos.json) isn't in the middle of the harbour.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { osmDePuertos, ROOT } from './osm-puertos.mjs';

/** Per port: where its view is centred (lon, lat) and its half-size in metres, when not the default. */
const VISTAS = JSON.parse(await readFile(join(ROOT, 'scripts', 'puertos', 'vistas.json'), 'utf8'));
const MEDIA = 6000;

// ---- geometry -------------------------------------------------------------------------------------

const redondo = (p) => [Math.round(p[0]), Math.round(p[1])];
const areaCon = (p) => p.reduce((s, [x, y], i) => { const [x2, y2] = p[(i + 1) % p.length]; return s + x * y2 - x2 * y; }, 0) / 2;
const largo = (p) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
const centroide = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];

/** Douglas–Peucker. */
function simplificar(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const pila = [[0, pts.length - 1]];
  while (pila.length) {
    const [a, b] = pila.pop();
    const [ax, ay] = pts[a];
    const dx = pts[b][0] - ax;
    const dy = pts[b][1] - ay;
    const l2 = dx * dx + dy * dy;
    let peor = -1;
    let dmax = tol;
    for (let i = a + 1; i < b; i++) {
      const u = l2 ? Math.max(0, Math.min(1, ((pts[i][0] - ax) * dx + (pts[i][1] - ay) * dy) / l2)) : 0;
      const d = Math.hypot(pts[i][0] - ax - u * dx, pts[i][1] - ay - u * dy);
      if (d > dmax) { dmax = d; peor = i; }
    }
    if (peor > 0) { keep[peor] = 1; pila.push([a, peor], [peor, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** A ring cut to the box (Sutherland–Hodgman). */
function recortarAnillo(p, c) {
  const lados = [[1, 0, c.x1], [-1, 0, -c.x0], [0, 1, c.y1], [0, -1, -c.y0]];
  let out = p;
  for (const [nx, ny, k] of lados) {
    const src = out;
    out = [];
    for (let i = 0; i < src.length; i++) {
      const a = src[i];
      const b = src[(i + 1) % src.length];
      const da = nx * a[0] + ny * a[1] - k;
      const db = nx * b[0] + ny * b[1] - k;
      if (da <= 0) out.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
        const t = da / (da - db);
        out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    }
    if (!out.length) return [];
  }
  return out;
}

/** The parts of a line inside the box (Liang–Barsky per side, joined where consecutive). */
function recortarLinea(pts, c) {
  const piezas = [];
  let actual = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i];
    const dx = pts[i + 1][0] - x0;
    const dy = pts[i + 1][1] - y0;
    let t0 = 0;
    let t1 = 1;
    let fuera = false;
    for (const [p, q] of [[-dx, x0 - c.x0], [dx, c.x1 - x0], [-dy, y0 - c.y0], [dy, c.y1 - y0]]) {
      if (p === 0) { if (q < 0) fuera = true; }
      else {
        const t = q / p;
        if (p < 0) t0 = Math.max(t0, t);
        else t1 = Math.min(t1, t);
      }
    }
    if (fuera || t0 > t1) { actual = null; continue; }
    const a = [x0 + t0 * dx, y0 + t0 * dy];
    const b = [x0 + t1 * dx, y0 + t1 * dy];
    if (actual && t0 === 0) actual.push(b);
    else { actual = [a, b]; piezas.push(actual); }
    if (t1 < 1) actual = null;
  }
  return piezas.filter((p) => largo(p) > 0);
}

/** Where a point of the box's edge is along it, counter-clockwise from the south-west corner. */
function enBorde([x, y], c) {
  const w = c.x1 - c.x0;
  const h = c.y1 - c.y0;
  const e = 0.5;
  if (Math.abs(y - c.y0) < e) return x - c.x0;
  if (Math.abs(x - c.x1) < e) return w + (y - c.y0);
  if (Math.abs(y - c.y1) < e) return w + h + (c.x1 - x);
  if (Math.abs(x - c.x0) < e) return 2 * w + h + (c.y1 - y);
  return null;
}

/**
 * The land inside the box, from OpenStreetMap's coastline (land on the left of each way): the
 * ways are joined end to end, cut to the box, and each cut piece is closed walking the box's edge
 * counter-clockwise to the next piece's start. Islands come whole.
 */
function tierraDe(ways, c, id) {
  const clave = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  const porInicio = new Map();
  for (const w of ways) porInicio.set(clave(w[0]), w);
  const usados = new Set();
  const finales = new Set(ways.map((w) => clave(w[w.length - 1])));
  const cadenas = [];
  // Open chains start at a way nothing leads into; what's left afterwards are loops.
  const empezar = (w) => {
    const cadena = [...w];
    usados.add(w);
    for (;;) {
      const sig = porInicio.get(clave(cadena[cadena.length - 1]));
      if (!sig || usados.has(sig)) break;
      usados.add(sig);
      cadena.push(...sig.slice(1));
    }
    cadenas.push(cadena);
  };
  for (const w of ways) if (!finales.has(clave(w[0]))) empezar(w);
  for (const w of ways) if (!usados.has(w)) empezar(w);

  const anillos = [];
  const abiertas = [];
  for (const cad of cadenas) {
    const cerrada = cad.length > 3 && clave(cad[0]) === clave(cad[cad.length - 1]);
    const dentro = cad.every(([x, y]) => x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1);
    if (cerrada && dentro) { anillos.push(cad.slice(0, -1)); continue; }
    if (cerrada) {
      // An island that sticks out of the box: cut as a ring.
      const r = recortarAnillo(cad.slice(0, -1), c);
      if (r.length > 2) anillos.push(r);
      continue;
    }
    for (const pieza of recortarLinea(cad, c)) {
      const a = enBorde(pieza[0], c);
      const b = enBorde(pieza[pieza.length - 1], c);
      if (a === null || b === null) { console.log(`  ⚠ ${id}: un tramo de costa termina dentro de la vista (${largo(pieza).toFixed(0)} m); no se usa`); continue; }
      abiertas.push({ pieza, entra: a, sale: b });
    }
  }
  const w = c.x1 - c.x0;
  const h = c.y1 - c.y0;
  const per = 2 * (w + h);
  const esquinas = [[0, [c.x0, c.y0]], [w, [c.x1, c.y0]], [w + h, [c.x1, c.y1]], [2 * w + h, [c.x0, c.y1]]];
  const pendientes = new Set(abiertas);
  while (pendientes.size) {
    const primera = pendientes.values().next().value;
    const anillo = [];
    let p = primera;
    for (let guard = 0; guard < 1000; guard++) {
      pendientes.delete(p);
      anillo.push(...p.pieza);
      // Along the edge, counter-clockwise, to the nearest start of a piece (maybe this ring's first).
      let mejor = null;
      let dMejor = Infinity;
      for (const q of abiertas) {
        if (q !== primera && !pendientes.has(q)) continue;
        const d = (q.entra - p.sale + per) % per;
        if (d < dMejor) { dMejor = d; mejor = q; }
      }
      for (const [t, esquina] of esquinas.map(([t, e]) => [(t - p.sale + per) % per, e]).sort((a, b) => a[0] - b[0])) if (t < dMejor) anillo.push(esquina);
      if (!mejor || mejor === primera) break;
      p = mejor;
    }
    anillos.push(anillo);
  }
  return { anillos, abiertas: abiertas.length };
}

/** Ways joined end to end, in either direction, into closed rings (without the repeated last point). */
function anillosDe(ways) {
  const clave = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  const libres = new Set(ways.filter((w) => w.length > 1));
  const out = [];
  while (libres.size) {
    const primero = libres.values().next().value;
    libres.delete(primero);
    const anillo = [...primero];
    for (let guard = 0; guard < 5000 && clave(anillo[0]) !== clave(anillo[anillo.length - 1]); guard++) {
      const fin = clave(anillo[anillo.length - 1]);
      let sig = null;
      for (const w of libres) {
        if (clave(w[0]) === fin) { sig = w; break; }
        if (clave(w[w.length - 1]) === fin) { sig = [...w].reverse(); libres.delete(w); libres.add(sig); break; }
      }
      if (!sig) break;
      libres.delete(sig);
      anillo.push(...sig.slice(1));
    }
    if (anillo.length > 3 && clave(anillo[0]) === clave(anillo[anillo.length - 1])) out.push(anillo.slice(0, -1));
  }
  return out;
}

// ---- a port ---------------------------------------------------------------------------------------

const MAYORES = new Set(['motorway', 'trunk', 'primary', 'secondary', 'motorway_link', 'trunk_link', 'primary_link']);
const MEDIOS = new Set(['tertiary', 'secondary_link', 'tertiary_link', 'unclassified']);
const MENORES = new Set(['residential', 'service', 'living_street', 'road']);
const SUELOS = new Set(['industrial', 'port', 'harbour', 'residential', 'commercial', 'retail', 'military', 'railway', 'depot']);

function construir(p, osm) {
  const v = VISTAS[p.id] ?? {};
  const lon0 = v.lon ?? p.lon;
  const lat0 = v.lat ?? p.lat;
  const media = v.media ?? MEDIA;
  const kx = 111320 * Math.cos((lat0 * Math.PI) / 180);
  const ky = 110574;
  const L = (g) => g.map((q) => [(q.lon - lon0) * kx, (q.lat - lat0) * ky]);
  const c = { x0: -media, x1: media, y0: -media, y1: media };
  const lin = (pts, tol = 2) => recortarLinea(pts, c).map((q) => simplificar(q, tol).map(redondo)).filter((q) => q.length > 1);
  const pol = (pts, tol = 2) => {
    const r = recortarAnillo(pts, c);
    return r.length > 2 ? simplificar([...r, r[0]], tol).slice(0, -1).map(redondo) : null;
  };
  const cerrado = (g) => g.length > 3 && g[0].lon === g[g.length - 1].lon && g[0].lat === g[g.length - 1].lat;
  const ways = (k) => osm[k].filter((e) => e.type === 'way');
  const nodes = (k) => osm[k].filter((e) => e.type === 'node');
  const dentro = ([x, y]) => x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1;

  // Land and sea.
  const costa = tierraDe(ways('costa').map((e) => L(e.geometry)), c, p.id);
  let tierra = costa.anillos.map((r) => simplificar([...r, r[0]], 3).slice(0, -1).map(redondo)).filter((r) => r.length > 2);
  // No coastline crossing the view: all land, unless it's only islands (then the view is at sea).
  const todoTierra = costa.abiertas === 0 && !v.enElMar;
  if (todoTierra) tierra = [[[c.x0, c.y0], [c.x1, c.y0], [c.x1, c.y1], [c.x0, c.y1]], ...tierra];

  // Inland water: closed ways (lagoons, basins, docks), and rivers and canals as lines.
  const agua = [];
  const humedal = [];
  const playa = [];
  const rios = [];
  for (const e of ways('agua')) {
    const t = e.tags;
    const g = L(e.geometry);
    if (cerrado(e.geometry) && (t.natural === 'water' || t.waterway === 'riverbank' || t.waterway === 'dock')) {
      const r = pol(g.slice(0, -1));
      if (r && Math.abs(areaCon(r)) > 4000) agua.push(r);
    } else if (cerrado(e.geometry) && t.natural === 'wetland') {
      const r = pol(g.slice(0, -1), 6);
      if (r && Math.abs(areaCon(r)) > 30000) humedal.push(r);
    } else if (cerrado(e.geometry) && t.natural === 'beach') {
      const r = pol(g.slice(0, -1), 4);
      if (r && Math.abs(areaCon(r)) > 5000) playa.push(r);
    } else if (t.waterway === 'river' || t.waterway === 'canal') {
      for (const q of lin(g, 4)) rios.push({ tipo: t.waterway, nombre: t.name, puntos: q });
    }
  }

  // Lagoons and wide rivers that OpenStreetMap draws as multipolygons: their member ways joined
  // into rings (outer ones and the islands inside), each cut to the view.
  const lagunas = [];
  for (const e of osm.lagunas ?? []) {
    const anillos = (rol) => anillosDe(e.members.filter((m) => (m.role === 'inner') === (rol === 'inner')).map((m) => L(m.geometry)));
    const fuera = anillos('outer').map((r) => pol(r, 4)).filter((r) => r && Math.abs(areaCon(r)) > 4000);
    if (!fuera.length) continue;
    if (e.tags.natural === 'wetland') {
      humedal.push(...fuera.filter((r) => Math.abs(areaCon(r)) > 30000));
      continue;
    }
    const islas = anillos('inner').map((r) => pol(r, 4)).filter((r) => r && Math.abs(areaCon(r)) > 2000);
    lagunas.push({ nombre: e.tags.name, anillos: [...fuera, ...islas] });
  }

  // Sea works: piers and quays (areas or lines), breakwaters and groynes.
  const obras = [];
  const tanques = [];
  const gruas = [];
  const marinas = [];
  for (const e of ways('maritimo')) {
    const t = e.tags;
    const g = L(e.geometry);
    const esArea = cerrado(e.geometry);
    if (['pier', 'breakwater', 'quay', 'groyne'].includes(t.man_made)) {
      if (esArea) {
        const r = pol(g.slice(0, -1), 1);
        if (r) obras.push({ tipo: t.man_made, area: true, nombre: t.name, puntos: r });
      } else for (const q of lin(g, 1)) obras.push({ tipo: t.man_made, area: false, nombre: t.name, puntos: q });
    } else if ((t.man_made === 'storage_tank' || t.man_made === 'silo') && esArea) {
      const r = g.slice(0, -1);
      const [x, y] = centroide(r);
      const radio = Math.sqrt(Math.abs(areaCon(r)) / Math.PI);
      if (dentro([x, y]) && radio >= 6) tanques.push([Math.round(x), Math.round(y), Math.round(radio)]);
    } else if (t.man_made === 'crane') {
      const [x, y] = centroide(g);
      if (dentro([x, y])) gruas.push(redondo([x, y]));
    } else if (t.leisure === 'marina' && esArea) {
      const r = pol(g.slice(0, -1));
      if (r) marinas.push({ nombre: t.name, puntos: r });
    }
  }
  for (const e of nodes('maritimo')) {
    const q = L([e])[0];
    if (!dentro(q)) continue;
    if (e.tags.man_made === 'crane') gruas.push(redondo(q));
  }
  const faros = nodes('maritimo').filter((e) => e.tags.man_made === 'lighthouse' && dentro(L([e])[0])).map((e) => ({ nombre: e.tags.name, puntos: redondo(L([e])[0]) }));

  // Land use: the port's and industry's first; towns as a faint wash.
  const suelo = [];
  for (const e of ways('suelo')) {
    const t = e.tags;
    if (!cerrado(e.geometry)) continue;
    const uso = t.landuse === 'industrial' && t.industrial === 'port' ? 'port' : t.aeroway === 'aerodrome' ? 'aeropuerto' : (t.landuse ?? t.industrial);
    if (!SUELOS.has(uso) && uso !== 'aeropuerto') continue;
    const r = pol(L(e.geometry).slice(0, -1), 4);
    if (!r || Math.abs(areaCon(r)) < 8000) continue;
    suelo.push({ uso, nombre: t.name, operador: t.operator, puntos: r });
  }
  const pistas = ways('suelo').filter((e) => e.tags.aeroway === 'runway').flatMap((e) => lin(L(e.geometry), 2));

  // Roads: the main ones one by one (with their ref), the streets as one faint mesh.
  const caminos = [];
  const calles = [];
  for (const e of ways('caminos')) {
    const h = e.tags.highway;
    const g = L(e.geometry);
    if (MAYORES.has(h) || MEDIOS.has(h)) for (const q of lin(g, 3)) caminos.push({ tipo: MAYORES.has(h) ? 'mayor' : 'medio', ref: e.tags.ref, nombre: e.tags.name, puntos: q });
    else if (MENORES.has(h)) for (const q of lin(g, 5)) if (largo(q) > 40) calles.push(q);
  }

  // Tracks.
  const vias = [];
  for (const e of ways('vias')) {
    const r = e.tags.railway;
    if (!['rail', 'disused', 'abandoned', 'construction'].includes(r)) continue;
    for (const q of lin(L(e.geometry), 2)) vias.push({ estado: r, servicio: e.tags.service, nombre: e.tags.name, operador: e.tags.operator, puntos: q });
  }

  // Big buildings only: sheds and warehouses, not houses.
  const edificios = [];
  for (const e of ways('edificios')) {
    if (!cerrado(e.geometry)) continue;
    const g = L(e.geometry).slice(0, -1);
    if (Math.abs(areaCon(g)) < 1500) continue;
    const r = pol(g, 1.5);
    if (r) edificios.push(r);
  }

  // Names: towns, and what's named like a port thing.
  const lugares = nodes('lugares')
    .filter((e) => e.tags.place && e.tags.name && ['city', 'town', 'village', 'suburb', 'neighbourhood', 'island', 'locality'].includes(e.tags.place))
    .map((e) => ({ nombre: e.tags.name, tipo: e.tags.place, punto: redondo(L([e])[0]) }))
    .filter((l) => dentro(l.punto));
  const nombres = [];
  const visto = new Set();
  for (const e of osm.lugares) {
    if (e.tags.place || !e.tags.name) continue;
    const punto = redondo(e.type === 'node' ? L([e])[0] : centroide(L(e.geometry)));
    if (!dentro(punto) || e.tags.highway || visto.has(e.tags.name)) continue;
    visto.add(e.tags.name);
    nombres.push({ nombre: e.tags.name, punto, etiquetas: Object.fromEntries(Object.entries(e.tags).filter(([k]) => ['landuse', 'industrial', 'man_made', 'amenity', 'office', 'building', 'operator', 'harbour', 'seamark:type'].includes(k))) });
  }

  const lineas = ways('energia').filter((e) => e.tags.power === 'line').flatMap((e) => lin(L(e.geometry), 5));

  return {
    id: p.id,
    nota: 'Generado por scripts/puertos/gen-interior.mjs con OpenStreetMap (ODbL). Metros al este (x) y al norte (y) del centro.',
    centro: { lon: lon0, lat: lat0 },
    caja: c,
    todoTierra,
    tierra,
    agua,
    lagunas,
    humedal,
    playa,
    rios,
    obras,
    marinas,
    suelo,
    pistas,
    caminos,
    calles,
    vias,
    edificios,
    tanques,
    gruas,
    faros,
    lineas,
    lugares,
    nombres,
  };
}

const puertos = JSON.parse(await readFile(join(ROOT, 'src', 'lib', 'domain', 'datos', 'puertos.json'), 'utf8'));
const solo = process.argv.slice(2);
const osm = await osmDePuertos(puertos);
await mkdir(join(ROOT, 'static', 'data', 'puertos'), { recursive: true });
for (const p of puertos) {
  if (solo.length && !solo.includes(p.id)) continue;
  const g = construir(p, osm[p.id]);
  const texto = JSON.stringify(g);
  await writeFile(join(ROOT, 'static', 'data', 'puertos', `${p.id}.json`), texto);
  const m = (n) => g.obras.filter((o) => o.tipo === n).reduce((s, o) => s + largo(o.puntos), 0);
  console.log(
    `${p.id}: ${(texto.length / 1024).toFixed(0)} KB · tierra ${g.tierra.length}${g.todoTierra ? ' (sin costa)' : ''} · agua ${g.agua.length} · lagunas ${g.lagunas.length} · muelles ${g.obras.filter((o) => o.tipo === 'pier' || o.tipo === 'quay').length} · rompeolas ${(m('breakwater') / 1000).toFixed(1)} km · suelo ${g.suelo.length} · vías ${g.vias.length} · edificios ${g.edificios.length} · tanques ${g.tanques.length} · grúas ${g.gruas.length} · nombres ${g.nombres.length}`,
  );
}
