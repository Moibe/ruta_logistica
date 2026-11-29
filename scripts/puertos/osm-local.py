# OpenStreetMap from a Geofabrik extract (.osm.pbf), for the ports' close-ups: the same request and
# the same answers as `scripts/polos/osm-local.py` (each answer as Overpass would write it,
# `out geom`), but made for many boxes spread over the whole country: a node is tested against a
# grid of tenth-of-a-degree cells (one set lookup) instead of against every box, which with the
# ports' 400 boxes took hours.
#
#   python scripts/puertos/osm-local.py <consultas.json>
#
# Needs pyosmium: python -m pip install --user osmium
import json
import math
import re
import sys
import time

import osmium

MARGEN = 0.12
CELDA = 0.1


def pasa(tags, filtros):
    for f in filtros:
        k = f[0]
        if len(f) == 1:
            if k not in tags:
                return False
        elif f[1] == '!':
            if k in tags:
                return False
        elif f[1] == '=':
            if tags.get(k) != f[2]:
                return False
        elif f[1] == '~':
            if k not in tags or not re.search(f[2], tags[k]):
                return False
    return True


def cruza(a, b, caja):
    s, w, n, e = caja
    x0, y0 = a
    dx, dy = b[0] - x0, b[1] - y0
    t0, t1 = 0.0, 1.0
    for p, q in ((-dx, x0 - w), (dx, e - x0), (-dy, y0 - s), (dy, n - y0)):
        if p == 0:
            if q < 0:
                return False
        else:
            t = q / p
            if p < 0:
                t0 = max(t0, t)
            else:
                t1 = min(t1, t)
            if t0 > t1:
                return False
    return True


def dentro(lon, lat, caja):
    s, w, n, e = caja
    return s <= lat <= n and w <= lon <= e


def main():
    pedido = json.load(open(sys.argv[1], encoding='utf-8'))
    salidas = pedido['salidas']
    for sal in salidas:
        sal['elementos'] = []
        sal['partes'] = [(t, tuple(float(x) for x in c.split(',')), f) for t, c, f in sal['partes']]
    cajas = sorted({c for sal in salidas for _, c, _ in sal['partes']})
    # The cells within MARGEN of a box.
    celdas = set()
    for s, w, n, e in cajas:
        for i in range(math.floor((w - MARGEN) / CELDA), math.floor((e + MARGEN) / CELDA) + 1):
            for j in range(math.floor((s - MARGEN) / CELDA), math.floor((n + MARGEN) / CELDA) + 1):
                celdas.add((i, j))
    claves = sorted({f[0] for sal in salidas for _, _, fs in sal['partes'] for f in fs if len(f) == 1 or f[1] != '!'})
    partes_nodo = [(sal, c, f) for sal in salidas for t, c, f in sal['partes'] if t == 'node']
    t0 = time.time()
    print(f'{len(cajas)} cajas, {len(celdas)} celdas', flush=True)

    # Pass 1: the nodes near the boxes, and the node queries.
    coords = {}
    floor = math.floor
    for o in osmium.FileProcessor(pedido['pbf'], osmium.osm.NODE):
        loc = o.location
        lon, lat = loc.lon, loc.lat
        if (floor(lon / CELDA), floor(lat / CELDA)) not in celdas:
            continue
        coords[o.id] = (lon, lat)
        if len(o.tags):
            tags = {t.k: t.v for t in o.tags}
            hechas = set()
            for sal, c, f in partes_nodo:
                if id(sal) not in hechas and dentro(lon, lat, c) and pasa(tags, f):
                    sal['elementos'].append({'type': 'node', 'id': o.id, 'lat': lat, 'lon': lon, 'tags': tags})
                    hechas.add(id(sal))
    print(f'{len(coords):,} nodos cerca de las cajas ({time.time() - t0:.0f} s)', flush=True)

    # Pass 2: the tagged ways (filtered in C++), drawn with those nodes.
    for o in osmium.FileProcessor(pedido['pbf'], osmium.osm.WAY).with_filter(osmium.filter.KeyFilter(*claves)):
        geom = [coords[nd.ref] for nd in o.nodes if nd.ref in coords]
        if len(geom) < 2:
            continue
        xs = [g[0] for g in geom]
        ys = [g[1] for g in geom]
        x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
        # The boxes its extent touches, then the exact test.
        cerca = {c for c in cajas if not (x1 < c[1] or x0 > c[3] or y1 < c[0] or y0 > c[2])}
        if not cerca:
            continue
        toca = {c for c in cerca if any(dentro(x, y, c) for x, y in geom) or any(cruza(geom[i], geom[i + 1], c) for i in range(len(geom) - 1))}
        if not toca:
            continue
        tags = {t.k: t.v for t in o.tags}
        for sal in salidas:
            for t, c, f in sal['partes']:
                if t == 'way' and c in toca and pasa(tags, f):
                    sal['elementos'].append({'type': 'way', 'id': o.id, 'tags': tags, 'geometry': [{'lat': y, 'lon': x} for x, y in geom]})
                    break
    print(f'vías leídas ({time.time() - t0:.0f} s)', flush=True)

    for sal in salidas:
        with open(sal['archivo'], 'w', encoding='utf-8') as h:
            json.dump({'generator': 'osm-local.py (Geofabrik)', 'elements': sal['elementos']}, h)
    print(f'{len(salidas)} respuestas escritas', flush=True)


main()
