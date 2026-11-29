# OpenStreetMap from a Geofabrik extract (.osm.pbf), for the ports' close-ups: the same request and
# the same answers as `scripts/polos/osm-local.py` (each answer as Overpass would write it,
# `out geom`), but made for many boxes spread over the whole country: a node is tested against a
# grid of tenth-of-a-degree cells (one set lookup) instead of against every box, which with the
# ports' 400 boxes took hours.
#
#   python scripts/puertos/osm-local.py <consultas.json>
#
# It also answers a third kind of part, "relation": the multipolygons (a lagoon, a river's banks)
# that pass the filters and touch the box, each with its member ways whole, however far they go
# (`members`: role and geometry). That takes three more passes: the relations, their ways' nodes,
# and the coordinates of the nodes outside the cells.
#
# The nodes near the boxes are kept in .cache/osm/puertos-nodos.pkl, so a later request for the
# same boxes without node queries skips the long pass.
#
# Needs pyosmium: python -m pip install --user osmium
import json
import math
import os
import pickle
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

    # The multipolygons asked for, and the nodes of their member ways.
    partes_rel = [(sal, c, f) for sal in salidas for t, c, f in sal['partes'] if t == 'relation']
    rels = []
    via_nodos = {}
    if partes_rel:
        for o in osmium.FileProcessor(pedido['pbf'], osmium.osm.RELATION).with_filter(osmium.filter.KeyFilter('type')):
            tags = {t.k: t.v for t in o.tags}
            if tags.get('type') != 'multipolygon' or not any(pasa(tags, f) for _, _, f in partes_rel):
                continue
            miembros = [(m.ref, m.role) for m in o.members if m.type == 'w']
            if miembros:
                rels.append((o.id, tags, miembros))
        ids = {ref for _, _, ms in rels for ref, _ in ms}
        print(f'{len(rels):,} multipolígonos candidatos, {len(ids):,} vías ({time.time() - t0:.0f} s)', flush=True)
        for o in osmium.FileProcessor(pedido['pbf'], osmium.osm.WAY).with_filter(osmium.filter.IdFilter(ids)):
            via_nodos[o.id] = [nd.ref for nd in o.nodes]
        print(f'sus nodos leídos ({time.time() - t0:.0f} s)', flush=True)

    # Pass 1: the nodes near the boxes, and the node queries.
    coords = {}
    floor = math.floor
    cache = os.path.join(os.path.dirname(sys.argv[1]), 'puertos-nodos.pkl')
    if not partes_nodo and os.path.exists(cache):
        guardado = pickle.load(open(cache, 'rb'))
        if guardado['celdas'] == celdas:
            coords = guardado['coords']
            print(f'{len(coords):,} nodos de la caché', flush=True)
    for o in (osmium.FileProcessor(pedido['pbf'], osmium.osm.NODE) if not coords else ()):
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
    if not os.path.exists(cache) or pickle.load(open(cache, 'rb'))['celdas'] != celdas:
        pickle.dump({'celdas': celdas, 'coords': coords}, open(cache, 'wb'), protocol=4)

    # The multipolygons with a node near a box: the rest of their nodes, wherever they are.
    if rels:
        cerca = [(i, tags, ms) for i, tags, ms in rels if any(n in coords for ref, _ in ms for n in via_nodos.get(ref, ()))]
        faltan = {n for _, _, ms in cerca for ref, _ in ms for n in via_nodos.get(ref, ()) if n not in coords}
        lejos = {}
        if faltan:
            for o in osmium.FileProcessor(pedido['pbf'], osmium.osm.NODE).with_filter(osmium.filter.IdFilter(faltan)):
                lejos[o.id] = (o.location.lon, o.location.lat)
        print(f'{len(cerca):,} multipolígonos cerca, {len(lejos):,} nodos lejanos ({time.time() - t0:.0f} s)', flush=True)
        for i, tags, ms in cerca:
            miembros = []
            for ref, role in ms:
                g = [coords.get(n) or lejos.get(n) for n in via_nodos.get(ref, ())]
                g = [q for q in g if q]
                if len(g) > 1:
                    miembros.append((role, g))
            for sal, c, f in partes_rel:
                if not pasa(tags, f):
                    continue
                if any(dentro(x, y, c) for _, g in miembros for x, y in g) or any(cruza(g[k], g[k + 1], c) for _, g in miembros for k in range(len(g) - 1)):
                    sal['elementos'].append({'type': 'relation', 'id': i, 'tags': tags, 'members': [{'role': r, 'geometry': [{'lat': y, 'lon': x} for x, y in g]} for r, g in miembros]})

    # Pass 2: the tagged ways (filtered in C++), drawn with those nodes.
    hay_vias = any(t == 'way' for sal in salidas for t, _, _ in sal['partes'])
    for o in (osmium.FileProcessor(pedido['pbf'], osmium.osm.WAY).with_filter(osmium.filter.KeyFilter(*claves)) if hay_vias else ()):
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
