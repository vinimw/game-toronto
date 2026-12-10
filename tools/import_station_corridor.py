#!/usr/bin/env python3
"""Build the High Park → High Park Station corridor snapshot (docs/specs/0015).

Reads the archived OSM Map API response in tools/data/high-park-station.osm-source.json.gz
and writes public/data/high-park-station.osm.json in the SAME local frame as the
expanded High Park snapshot (same origin, metres east/south). Only the strip
north of the expanded snapshot is added as ways; street nodes (signals,
crossings, station entrances, bus stops, bike share) cover the whole walk.

Copyright © OpenStreetMap contributors, licensed ODbL 1.0.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from import_osm import classify, clip_line, clip_polygon, collect_areas, collect_barriers, project  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tools' / 'data' / 'high-park-station.osm-source.json.gz'
OUTPUT = ROOT / 'public' / 'data' / 'high-park-station.osm.json'
# Same origin as public/data/high-park-expanded.osm.json: one coordinate system.
ORIGIN = {'lat': 43.65235, 'lon': -79.465}
# The expanded terrain grid: 161 x 255 samples over this WGS84 box.
MAIN_BBOX = (43.6359, -79.4725, 43.65415, -79.4565)
LAT_STEP = (MAIN_BBOX[2] - MAIN_BBOX[0]) / 254
LON_STEP = (MAIN_BBOX[3] - MAIN_BBOX[1]) / 160
FIRST_COLUMN, LAST_COLUMN, ROWS = 45, 90, 14
# Corridor strip: same columns and steps as the main grid, 14 rows north of it.
BBOX = (MAIN_BBOX[2], round(MAIN_BBOX[1] + FIRST_COLUMN * LON_STEP, 7),
        round(MAIN_BBOX[2] + ROWS * LAT_STEP, 9), round(MAIN_BBOX[1] + LAST_COLUMN * LON_STEP, 7))

# Street objects placed only where mapped. Value is the game type.
STREET_POINTS = {('railway', 'subway_entrance'): 'subway_entrance', ('railway', 'station'): 'station',
                 ('highway', 'traffic_signals'): 'traffic_signals', ('highway', 'crossing'): 'crossing',
                 ('highway', 'bus_stop'): 'bus_stop', ('amenity', 'bicycle_rental'): 'bicycle_rental',
                 ('highway', 'street_lamp'): 'street_lamp'}
# Planting and furniture: only in the new strip (the expanded snapshot already has the rest).
STRIP_POINTS = {('natural', 'tree'): 'tree', ('amenity', 'bench'): 'bench', ('amenity', 'waste_basket'): 'bin'}
POINT_TAGS = ('name', 'crossing', 'crossing:markings', 'button_operated', 'shelter', 'bench', 'entrance', 'wheelchair',
              'operator', 'network', 'route_ref', 'ref', 'capacity', 'brand', 'species', 'genus', 'leaf_type', 'diameter_crown',
              'public_transport', 'subway', 'station', 'tactile_paving', 'traffic_signals:sound')


def underground(tags):
    return (tags.get('tunnel') not in (None, 'no') or tags.get('indoor') == 'yes' or tags.get('location') == 'underground'
            or str(tags.get('layer', '0')).startswith('-') or str(tags.get('level', '0')).startswith('-'))


def convert(raw, source_bytes):
    south, west, north, east = BBOX
    lo, hi = project(south, west, ORIGIN, rounded=False), project(north, east, ORIGIN, rounded=False)
    bounds = [lo[0], hi[1], hi[0], lo[1]]
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    inside = lambda n: south < n['lat'] <= north and west <= n['lon'] <= east
    features, omitted = [], []
    for element in sorted((e for e in raw['elements'] if e['type'] == 'way'), key=lambda e: e['id']):
        tags, ids = element.get('tags', {}), element.get('nodes', [])
        if len(ids) < 2:
            continue
        if any(n not in nodes for n in ids):
            omitted.append({'id': element['id'], 'reason': 'nós ausentes na origem'})
            continue
        closed = len(ids) >= 4 and ids[0] == ids[-1]
        kind = classify(tags, closed)
        if kind is None:
            continue
        if underground(tags) or tags.get('highway') == 'proposed':
            omitted.append({'id': element['id'], 'reason': 'subterrânea, interna ou proposta'})
            continue
        points = [project(nodes[n]['lat'], nodes[n]['lon'], ORIGIN, rounded=False) for n in ids]
        if kind == 'building':
            # Whole outline for any building that reaches the strip; straddling ones
            # replace the half the expanded snapshot clipped at its north edge.
            if not any(inside(nodes[n]) for n in ids):
                continue
            straddles = any(nodes[n]['lat'] <= south for n in ids)
            features.append({'kind': kind, 'osmType': 'way', 'osmId': element['id'], 'part': 1, 'name': tags.get('name', ''),
                             'tags': tags, 'points': [[round(x, 2), round(z, 2)] for x, z in points],
                             **({'replacesClipped': True} if straddles else {})})
            continue
        parts = (clip_line if kind in ('path', 'rail') else clip_polygon)(points, bounds)
        for part, vertices in enumerate(parts, 1):
            rounded = [[round(x, 2), round(z, 2)] for x, z in vertices]
            if len({tuple(p) for p in rounded}) < (2 if kind in ('path', 'rail') else 3):
                continue
            features.append({'kind': kind, 'osmType': 'way', 'osmId': element['id'], 'part': part,
                             'name': tags.get('name', ''), 'tags': tags, 'points': rounded})
    points = []
    for node in sorted((e for e in raw['elements'] if e['type'] == 'node' and e.get('tags')), key=lambda e: e['id']):
        tags = node['tags']
        kind = next((name for (k, v), name in STREET_POINTS.items() if tags.get(k) == v), None)
        if kind is None and inside(node):
            kind = next((name for (k, v), name in STRIP_POINTS.items() if tags.get(k) == v), None)
        if kind is None or underground(tags):
            continue
        x, z = project(node['lat'], node['lon'], ORIGIN, rounded=False)
        points.append({'osmId': node['id'], 'type': kind, 'x': round(x, 2), 'z': round(z, 2),
                       'lat': node['lat'], 'lon': node['lon'], 'tags': {k: tags[k] for k in POINT_TAGS if k in tags}})
    return {
        'version': 2, 'mode': 'osm', 'dataset': 'high-park-station', 'origin': ORIGIN,
        'bbox': [round(v, 2) for v in bounds], 'bboxWgs84': list(BBOX),
        'grid': {'firstColumn': FIRST_COLUMN, 'lastColumn': LAST_COLUMN, 'rows': ROWS},
        'extractedAt': raw['extractedAt'], 'sourceUrl': raw['sourceUrl'],
        'sourceSha256': hashlib.sha256(source_bytes).hexdigest(), 'source': '© OpenStreetMap contributors',
        'license': 'ODbL 1.0 - https://www.openstreetmap.org/copyright',
        'features': features, 'points': points,
        'areas': collect_areas(raw, nodes, ORIGIN, bounds),
        'barriers': collect_barriers(raw, nodes, ORIGIN, bounds),
        'coverage': {'waysByClass': {k: len({f['osmId'] for f in features if f['kind'] == k}) for k in ('path', 'building', 'green', 'water', 'rail')},
                     'pointsByType': {t: sum(p['type'] == t for p in points) for t in sorted({p['type'] for p in points})},
                     'omittedWays': omitted},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=pathlib.Path, default=SOURCE)
    parser.add_argument('--output', type=pathlib.Path, default=OUTPUT)
    args = parser.parse_args()
    source_bytes = gzip.decompress(args.input.read_bytes())
    output = convert(json.loads(source_bytes), source_bytes)
    args.output.write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f"Corredor: {args.output} ({args.output.stat().st_size/1024:.0f} KB) {output['coverage']['waysByClass']} {output['coverage']['pointsByType']}")
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
