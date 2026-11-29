// Asks OpenStreetMap (the Geofabrik extract of Mexico, through `osm-local.py`, the ports' own reader) for
// what's around each of the board's ports: coast, water, piers and breakwaters, land use, roads,
// tracks, big buildings and names. One pass over the extract for every port, cached in
// .cache/osm/puerto-<id>/ so it runs once.
//
//   node scripts/puertos/osm-puertos.mjs
//
// `gen-interior.mjs` (same folder) draws the ports from these answers.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PBF = join(ROOT, '.cache', 'geofabrik', 'mexico-latest.osm.pbf');

/** Half the box asked for, in km, around the port's centre. */
export const MEDIA_CAJA_KM = 9;

export const dirDe = (id) => join(ROOT, '.cache', 'osm', `puerto-${id}`);

/** "south,west,north,east" of a box `km` around a point. */
export function cajaGeo(lon, lat, km) {
  const dLat = km / 110.6;
  const dLon = km / (111.32 * Math.cos((lat * Math.PI) / 180));
  return [lat - dLat, lon - dLon, lat + dLat, lon + dLon].map((n) => n.toFixed(4)).join(',');
}

export const CONSULTAS = (c) => ({
  costa: [['way', c, [['natural', '=', 'coastline']]]],
  agua: [
    ['way', c, [['natural', '~', '^(water|wetland|beach)$']]],
    ['way', c, [['waterway']]],
  ],
  maritimo: [
    ['way', c, [['man_made', '~', '^(pier|breakwater|quay|groyne|storage_tank|silo|crane)$']]],
    ['node', c, [['man_made', '~', '^(crane|lighthouse|storage_tank|silo)$']]],
    ['way', c, [['leisure', '=', 'marina']]],
    ['way', c, [['seamark:type']]],
    ['node', c, [['seamark:type']]],
    ['node', c, [['amenity', '=', 'ferry_terminal']]],
    ['way', c, [['amenity', '=', 'ferry_terminal']]],
  ],
  suelo: [
    ['way', c, [['landuse']]],
    ['way', c, [['industrial']]],
    ['way', c, [['aeroway', '~', '^(aerodrome|runway)$']]],
  ],
  caminos: [['way', c, [['highway']]]],
  vias: [['way', c, [['railway']]]],
  edificios: [['way', c, [['building']]]],
  lugares: [
    ['node', c, [['place']]],
    ['node', c, [['name', '~', 'Aduana|Terminal|Muelle|ASIPONA|API |Puerto|Astillero|Pemex|PEMEX|Refiner']]],
    ['way', c, [['name', '~', 'Aduana|Terminal|Muelle|ASIPONA|API |Puerto|Astillero|Pemex|PEMEX|Refiner']]],
  ],
  // Lagoons and wide rivers drawn as multipolygons (the Cuyutlán lagoon, the Balsas's arms).
  lagunas: [['relation', c, [['natural', '~', '^(water|wetland)$']]]],
  energia: [
    ['way', c, [['power', '~', 'line|plant|substation']]],
    ['way', c, [['man_made', '=', 'pipeline']]],
  ],
});

/** Every port's answers, asking the extract for the missing ones first. */
export async function osmDePuertos(puertos) {
  const vistas = JSON.parse(await readFile(join(ROOT, 'scripts', 'puertos', 'vistas.json'), 'utf8'));
  const faltan = [];
  for (const p of puertos) {
    const dir = dirDe(p.id);
    await mkdir(dir, { recursive: true });
    // A port whose view is centred elsewhere and reaches farther (vistas.json: `consultaKm`) is asked for there.
    const v = vistas[p.id]?.consultaKm ? vistas[p.id] : null;
    for (const [k, partes] of Object.entries(CONSULTAS(v ? cajaGeo(v.lon, v.lat, v.consultaKm) : cajaGeo(p.lon, p.lat, MEDIA_CAJA_KM)))) {
      const archivo = join(dir, `${k}.json`);
      if (!existsSync(archivo)) faltan.push({ archivo, partes });
    }
  }
  if (faltan.length) {
    if (!existsSync(PBF)) throw new Error(`Falta el extracto de Geofabrik en ${PBF}`);
    const pedido = join(ROOT, '.cache', 'osm', 'pedido-puertos.json');
    await writeFile(pedido, JSON.stringify({ pbf: PBF, salidas: faltan }));
    console.log(`Geofabrik: ${faltan.length} consultas en una pasada por el extracto de México`);
    const r = spawnSync('python', [join(ROOT, 'scripts', 'puertos', 'osm-local.py'), pedido], { encoding: 'utf8', stdio: ['ignore', 'inherit', 'pipe'] });
    if (r.status !== 0) throw new Error(`osm-local.py: ${r.stderr || r.error}`);
  }
  const out = {};
  for (const p of puertos) {
    out[p.id] = {};
    for (const k of Object.keys(CONSULTAS(''))) out[p.id][k] = JSON.parse(await readFile(join(dirDe(p.id), `${k}.json`), 'utf8')).elements;
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const puertos = JSON.parse(await readFile(join(ROOT, 'src', 'lib', 'domain', 'datos', 'puertos.json'), 'utf8'));
  const osm = await osmDePuertos(puertos);
  for (const p of puertos) console.log(p.id, Object.entries(osm[p.id]).map(([k, v]) => `${k} ${v.length}`).join(' · '));
}
