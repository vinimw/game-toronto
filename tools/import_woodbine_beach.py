#!/usr/bin/env python3
"""Spec 0131: Woodbine Beach and its boardwalk (The Beaches, east Toronto) as a region of its own.

  python3 tools/import_woodbine_beach.py

Reads the archive of tools/fetch_woodbine_beach.py and writes public/data/woodbine-beach.osm.json, in the same shape as the High
Park snapshot (`mode: 'osm'`, local metres east/south from `ORIGIN`). What it adds to that shape: the lake (Lake Ontario is a
multipolygon relation, so its shoreline is assembled from the relation's own ways), `sand` areas (beach polygons plus a band of wet sand
along the waterline) and boardwalks (`tags.boardwalk`). Geometry stays OSM's; colours and dressing are the game's.
© OpenStreetMap contributors, ODbL 1.0.
"""
from __future__ import annotations

import gzip
import hashlib
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from import_osm import clip_line, clip_polygon  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tools' / 'data' / 'woodbine-beach.osm-source.json.gz'
OUTPUT = ROOT / 'public' / 'data' / 'woodbine-beach.osm.json'
ORIGIN = {'lat': 43.6620, 'lon': -79.3085}
K = 111_320 * math.cos(math.radians(ORIGIN['lat']))
# Playable box, local metres (west, north, east, south): from the Ashbridges Bay marina to the start of Kew Beach, Lake Shore Blvd E to the water.
BOX = (-560, -600, 1150, 500)
MARGIN = 40  # scenery just past the box, so nothing is cut at the edge of the walk
LAKE_RELATION = 1206310
BEACH_SHORE_NORTH = 43.6672  # the sandy stretch of the waterline (wet sand band), by latitude
BEACH_SHORE_SOUTH = 43.6598
WET_SAND_WIDTH = 2.4
HIGHWAYS = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street', 'footway',
            'path', 'pedestrian', 'cycleway', 'steps', 'primary_link', 'secondary_link', 'tertiary_link'}
GREEN_LANDUSE = {'grass', 'meadow', 'recreation_ground', 'forest'}
GREEN_LEISURE = {'park', 'garden', 'nature_reserve', 'pitch'}
GREEN_NATURAL = {'wood', 'scrub', 'grassland'}
KEEP_TAGS = ('highway', 'footway', 'building', 'building:levels', 'height', 'natural', 'landuse', 'leisure', 'surface', 'name', 'bridge',
             'width', 'service', 'lanes', 'sport', 'water', 'man_made', 'boardwalk')


def project(lat, lon):
    return [(lon - ORIGIN['lon']) * K, -(lat - ORIGIN['lat']) * 111_320]


def point_in_polygon(p, ring):
    inside = False
    x, z = p
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if (a[1] > z) != (b[1] > z) and x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]:
            inside = not inside
    return inside


def rounded(points):
    return [[round(x, 2), round(z, 2)] for x, z in points]


def lake_shore(ways, nodes, relation):
    """The relation's outer ways joined end to end (by their shared nodes) as one polyline in local metres, running from south to north:
    the water is on its right-hand side (east)."""
    parts = [list(ways[m['ref']]['nodes']) for m in relation['members'] if m['type'] == 'way' and m['ref'] in ways]
    chain = parts.pop(0)
    while parts:
        nxt = next((p for p in parts if p[0] == chain[-1] or p[-1] == chain[-1] or p[0] == chain[0] or p[-1] == chain[0]), None)
        if nxt is None:
            break
        parts.remove(nxt)
        if nxt[0] == chain[-1]:
            chain += nxt[1:]
        elif nxt[-1] == chain[-1]:
            chain += nxt[::-1][1:]
        elif nxt[-1] == chain[0]:
            chain = nxt[:-1] + chain
        else:
            chain = nxt[::-1][:-1] + chain
    points = [project(nodes[n]['lat'], nodes[n]['lon']) for n in chain]
    return points if points[0][1] > points[-1][1] else points[::-1]


def lake_polygon(shore):
    """Close the shoreline around the water side: south and east, 4 km out, so the lake reaches the horizon."""
    far = 4000
    trimmed = []
    for p in shore:
        if p[1] > BOX[3] + 400 and not trimmed:
            continue  # the shoreline starts south of the box: begin where it comes within 400 m of it
        trimmed.append(p)
        if p[1] <= BOX[1] - 400:
            break  # and stops once it is 400 m north of the box
    ring = trimmed + [[far, trimmed[-1][1]], [far, far], [trimmed[0][0], far]]
    return ring + [ring[0]]


def shore_band(shore, lake, near, far, wobble=0.0, phase=0.0):
    """A ring along the sandy part of the waterline from `near` to `far` metres inland (negative: out over the water)."""
    south = project(BEACH_SHORE_SOUTH, ORIGIN['lon'])[1]
    north = project(BEACH_SHORE_NORTH, ORIGIN['lon'])[1]
    wanted = lambda p: north <= p[1] <= south and BOX[0] - 100 <= p[0] <= BOX[2] + 100
    # The longest unbroken run of the shoreline inside those limits: the sandy beach itself. (Other stretches, such as the shore of the
    # lagoon west of it, would otherwise be joined to it by a band straight across the land.)
    runs, current = [], []
    for p in shore:
        if wanted(p):
            current.append(p)
        elif current:
            runs.append(current)
            current = []
    if current:
        runs.append(current)
    part = max(runs, key=lambda r: sum(math.dist(a, b) for a, b in zip(r, r[1:])), default=[])
    if len(part) < 3:
        return []
    # Resample every 2 m, so the wobble of the edge is smooth and not a few straight stretches.
    dense = [part[0]]
    for a, b in zip(part, part[1:]):
        steps = max(1, int(math.dist(a, b) // 2))
        for k in range(1, steps + 1):
            dense.append([a[0] + (b[0] - a[0]) * k / steps, a[1] + (b[1] - a[1]) * k / steps])
    part = dense
    inner, outer = [], []
    run = 0.0
    for i, p in enumerate(part):
        if i:
            run += math.dist(p, part[i - 1])
        # An uneven edge, as the swash leaves it: two slow swells of different length.
        w = wobble * (0.6 * math.sin(run / 17.0 + phase) + 0.4 * math.sin(run / 5.3 + phase * 1.7))
        a, b = part[max(i - 1, 0)], part[min(i + 1, len(part) - 1)]
        dx, dz = b[0] - a[0], b[1] - a[1]
        length = math.hypot(dx, dz) or 1
        normal = [-dz / length, dx / length]
        if point_in_polygon([p[0] + normal[0] * 3, p[1] + normal[1] * 3], lake):
            normal = [-normal[0], -normal[1]]  # now it points inland
        inner.append([p[0] + normal[0] * (near + w), p[1] + normal[1] * (near + w)])
        outer.append([p[0] + normal[0] * (far + w), p[1] + normal[1] * (far + w)])
    ring = inner + outer[::-1]
    return [ring + [ring[0]]]


def main():
    raw = json.loads(gzip.decompress(SOURCE.read_bytes()))
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    ways = {e['id']: e for e in raw['elements'] if e['type'] == 'way'}
    relation = next(e for e in raw['elements'] if e['type'] == 'relation' and e['id'] == LAKE_RELATION)
    bounds = [BOX[0] - MARGIN, BOX[1] - MARGIN, BOX[2] + MARGIN, BOX[3] + MARGIN]
    features = []

    def add(kind, element, tags, points, part=1):
        features.append({'kind': kind, 'osmType': 'way', 'osmId': element, 'part': part, 'name': tags.get('name', ''),
                         'tags': {k: tags[k] for k in KEEP_TAGS if k in tags}, 'points': rounded(points)})

    # The lake and the wet sand along it.
    shore = lake_shore(ways, nodes, relation)
    lake = lake_polygon(shore)
    features.append({'kind': 'water', 'osmType': 'relation', 'osmId': LAKE_RELATION, 'part': 1, 'name': 'Lake Ontario',
                     'tags': {'natural': 'water', 'water': 'lake', 'name': 'Lake Ontario'}, 'points': rounded(lake)})
    # The sand OSM maps stops short of the water: a wet band (it also runs 1.5 m under the water), foam on the waterline and clear shallows out to 34 m (five nested bands, so the water deepens in steps).
    # Each band has its own wobble, so the edges of wet sand and foam are never straight; 'swell' lines are the breakers further out.
    for surface, near, far, wobble, phase in (('wet_sand', -1.5, WET_SAND_WIDTH, 1.6, 0.0), ('foam', -1.0, 0.35, 1.3, 2.1),
                                              *[('shallows', width, 0.4, 0.0, 0.0) for width in (-34.0, -28.0, -23.0, -18.0, -14.0, -10.5, -7.5, -5.0, -3.0, -1.5)],
                                              ('swell', -9.0, -7.8, 1.5, 4.0), ('swell', -19.0, -17.8, 2.0, 1.0)):
        for ring in shore_band(shore, lake, near, far, wobble, phase):
            features.append({'kind': 'sand', 'osmType': 'relation', 'osmId': LAKE_RELATION, 'part': 1, 'name': '',
                             'tags': {'natural': 'beach', 'surface': surface}, 'points': rounded(ring)})

    for element in sorted(ways.values(), key=lambda e: e['id']):
        tags = element.get('tags', {})
        if any(n not in nodes for n in element['nodes']) or len(element['nodes']) < 2:
            continue
        points = [project(nodes[n]['lat'], nodes[n]['lon']) for n in element['nodes']]
        closed = len(points) >= 4 and math.dist(points[0], points[-1]) < 1
        kind = None
        if tags.get('building') not in (None, 'no') and closed:
            kind = 'building'
        elif closed and tags.get('natural') == 'water' and tags.get('water') in ('pond', 'lake', None) and tags.get('basin') is None:
            kind = 'water'
        elif closed and (tags.get('natural') in ('beach', 'sand') or tags.get('surface') == 'sand' and tags.get('leisure') == 'pitch'):
            kind = 'sand'
        elif closed and (tags.get('landuse') in GREEN_LANDUSE or tags.get('leisure') in GREEN_LEISURE or tags.get('natural') in GREEN_NATURAL):
            kind = 'green'
        elif tags.get('highway') in HIGHWAYS and not tags.get('tunnel') and tags.get('service') != 'parking_aisle' and tags.get('access') != 'private':
            kind = 'path'
            if tags.get('surface') == 'wood' or tags.get('note') == 'boardwalk':
                tags = {**tags, 'boardwalk': 'yes'}
        if kind is None:
            continue
        if kind == 'path':
            for part, line in enumerate(clip_line(points, bounds), 1):
                if len({tuple(p) for p in rounded(line)}) >= 2:
                    add(kind, element['id'], tags, line, part)
        else:
            if not any(bounds[0] <= x <= bounds[2] and bounds[1] <= z <= bounds[3] for x, z in points):
                continue
            for part, ring in enumerate(clip_polygon(points, bounds), 1):
                if len({tuple(p) for p in rounded(ring)}) >= 3:
                    add(kind, element['id'], tags, ring, part)

    # Entry points (local metres), picked from the data: the boardwalk where the sand begins, and the bus stop on Lake Shore Blvd.
    digest = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    south, west, north, east = raw['bboxWgs84']
    body = {'version': 2, 'mode': 'osm', 'dataset': 'woodbine-beach', 'origin': ORIGIN, 'bbox': [BOX[0], BOX[1], BOX[2], BOX[3]],
            'bboxWgs84': [south, west, north, east], 'extractedAt': raw['extractedAt'], 'sourceUrl': raw['sourceUrl'], 'sourceSha256': digest,
            'source': '© OpenStreetMap contributors', 'license': 'ODbL 1.0 - https://www.openstreetmap.org/copyright', 'spec': '0131',
            'features': features}
    OUTPUT.write_text(json.dumps(body, separators=(',', ':')) + '\n')
    counts = {}
    for f in features:
        counts[f['kind']] = counts.get(f['kind'], 0) + 1
    print('Woodbine Beach', counts, 'boardwalks', sum(1 for f in features if f['tags'].get('boardwalk')), OUTPUT.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
