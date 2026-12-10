#!/usr/bin/env python3
"""Build the real Toronto scene: Bloor St W at the High Park gate to High Park Station
(docs/specs/0015, revision "cena Toronto").

Reads the archived OSM Map API response in tools/data/toronto-city.osm-source.json.gz
and writes public/data/toronto-city.osm.json. It uses the same local frame as the
High Park snapshots (same origin, metres east/south), so the shared portal at the
gate sits at the same coordinates in both scenes.

Copyright © OpenStreetMap contributors, licensed ODbL 1.0.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from import_osm import classify, clip_line, clip_polygon, collect_areas, collect_barriers, project  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tools' / 'data' / 'toronto-city.osm-source.json.gz'
OUTPUT = ROOT / 'public' / 'data' / 'toronto-city.osm.json'
# Same origin as the High Park snapshots: one coordinate system for both scenes.
ORIGIN = {'lat': 43.65235, 'lon': -79.465}
# South: the gate's pedestrian opening, just inside the park. North: the station
# block. West/east: Quebec Ave to just past High Park Ave (about 363 x 217 m).
BBOX = (43.6532, -79.468, 43.655156, -79.4635)

# Street objects placed only where mapped. Value is the game type.
STREET_POINTS = {('railway', 'subway_entrance'): 'subway_entrance', ('railway', 'station'): 'station',
                 ('highway', 'traffic_signals'): 'traffic_signals', ('highway', 'crossing'): 'crossing',
                 ('highway', 'bus_stop'): 'bus_stop', ('amenity', 'bicycle_rental'): 'bicycle_rental',
                 ('highway', 'street_lamp'): 'street_lamp'}
# Planting and furniture mapped inside the scene.
STRIP_POINTS = {('natural', 'tree'): 'tree', ('amenity', 'bench'): 'bench', ('amenity', 'waste_basket'): 'bin',
                ('amenity', 'bicycle_parking'): 'bicycle_parking', ('amenity', 'post_box'): 'post_box'}
# Ground-floor businesses (spec 0017): they decide which facades get a storefront and its sign.
STOREFRONT_AMENITIES = {'cafe', 'restaurant', 'ice_cream', 'pharmacy', 'dentist', 'fast_food', 'bank', 'bar', 'pub'}
POINT_TAGS = ('name', 'crossing', 'crossing:markings', 'button_operated', 'shelter', 'bench', 'entrance', 'wheelchair',
              'operator', 'network', 'route_ref', 'ref', 'capacity', 'brand', 'species', 'genus', 'leaf_type', 'diameter_crown',
              'public_transport', 'subway', 'station', 'tactile_paving', 'traffic_signals:sound', 'shop', 'amenity',
              'lamp_type', 'support', 'bicycle_parking')


def point_kind(tags):
    kind = next((name for (k, v), name in {**STREET_POINTS, **STRIP_POINTS}.items() if tags.get(k) == v), None)
    if kind is None and (tags.get('shop') or tags.get('amenity') in STOREFRONT_AMENITIES):
        return 'storefront'
    return kind


def building_parts(raw, nodes, inside):
    """building:part ways with their storey range (spec 0017), so towers keep their real massing."""
    parts = []
    for element in sorted((e for e in raw['elements'] if e['type'] == 'way'), key=lambda e: e['id']):
        tags, ids = element.get('tags', {}), element.get('nodes', [])
        if tags.get('building:part') in (None, 'no') or len(ids) < 4 or ids[0] != ids[-1] or any(n not in nodes for n in ids):
            continue
        if underground(tags) or not any(inside(nodes[n]) for n in ids):
            continue
        number = lambda key: float(tags[key]) if re.fullmatch(r'\d+(?:\.\d+)?', str(tags.get(key, ''))) else None
        points = [project(nodes[n]['lat'], nodes[n]['lon'], ORIGIN, rounded=False) for n in ids]
        parts.append({'osmId': element['id'], 'part': tags['building:part'], 'levels': number('building:levels'),
                      'minLevel': number('building:min_level') or 0, 'height': number('height'),
                      'points': [[round(x, 2), round(z, 2)] for x, z in points]})
    return parts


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
            # Whole outline for any building that reaches the scene.
            if not any(inside(nodes[n]) for n in ids):
                continue
            features.append({'kind': kind, 'osmType': 'way', 'osmId': element['id'], 'part': 1, 'name': tags.get('name', ''),
                             'tags': tags, 'points': [[round(x, 2), round(z, 2)] for x, z in points]})
            continue
        parts = (clip_line if kind in ('path', 'rail') else clip_polygon)(points, bounds)
        for part, vertices in enumerate(parts, 1):
            rounded = [[round(x, 2), round(z, 2)] for x, z in vertices]
            if len({tuple(p) for p in rounded}) < (2 if kind in ('path', 'rail') else 3):
                continue
            features.append({'kind': kind, 'osmType': 'way', 'osmId': element['id'], 'part': part,
                             'name': tags.get('name', ''), 'tags': tags, 'points': rounded})
    outlines = [f['points'] for f in features if f['kind'] == 'building']

    def in_scene_building(node):
        x, z = project(node['lat'], node['lon'], ORIGIN, rounded=False)
        hit = False
        for ring in outlines:
            hit = False
            for i in range(len(ring)):
                (ax, az), (bx, bz) = ring[i], ring[i - 1]
                if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax:
                    hit = not hit
            if hit:
                return True
        return False

    points = []
    for node in sorted((e for e in raw['elements'] if e['type'] == 'node' and e.get('tags')), key=lambda e: e['id']):
        tags = node['tags']
        kind = point_kind(tags)
        # A shop counts when it sits inside a building that reaches the scene (whole outlines are kept).
        if not (inside(node) or (kind == 'storefront' and in_scene_building(node))):
            continue
        if kind is None or underground(tags):
            continue
        x, z = project(node['lat'], node['lon'], ORIGIN, rounded=False)
        points.append({'osmId': node['id'], 'type': kind, 'x': round(x, 2), 'z': round(z, 2),
                       'lat': node['lat'], 'lon': node['lon'], 'tags': {k: tags[k] for k in POINT_TAGS if k in tags}})
    return {
        'version': 2, 'mode': 'osm', 'dataset': 'toronto-city', 'origin': ORIGIN,
        'bbox': [round(v, 2) for v in bounds], 'bboxWgs84': list(BBOX),
        'extractedAt': raw['extractedAt'], 'sourceUrl': raw['sourceUrl'],
        'sourceSha256': hashlib.sha256(source_bytes).hexdigest(), 'source': '© OpenStreetMap contributors',
        'license': 'ODbL 1.0 - https://www.openstreetmap.org/copyright',
        'features': features, 'points': points, 'buildingParts': building_parts(raw, nodes, inside),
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
    print(f"Toronto: {args.output} ({args.output.stat().st_size/1024:.0f} KB) {output['coverage']['waysByClass']} {output['coverage']['pointsByType']}")
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
