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
# Spec 0017, iteration 3: the surroundings, drawn as a backdrop outside the playable box.
CONTEXT_SOURCE = ROOT / 'tools' / 'data' / 'toronto-context.osm-source.json.gz'
TREES_SOURCE = ROOT / 'tools' / 'data' / 'toronto-street-trees.json.gz'
CONTEXT_BBOX = (43.6505, -79.4740, 43.6590, -79.4570)
HOUSES = {'house', 'detached', 'semidetached_house', 'terrace', 'bungalow'}
CONTEXT_ROADS = {'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street'}
CONTEXT_WALKS = {'footway', 'path', 'pedestrian', 'cycleway', 'steps'}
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


def outside_box(points, bounds):
    """Parts of a polyline outside a rectangle (complement of Liang–Barsky per segment)."""
    west, north, east, south = bounds
    parts = []

    def emit(a, b):
        if a == b:
            return
        if parts and parts[-1][-1] == a:
            parts[-1].append(b)
        else:
            parts.append([a, b])
    for a, b in zip(points, points[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]
        start, end = 0., 1.
        for p, q in [(-dx, a[0]-west), (dx, east-a[0]), (-dz, a[1]-north), (dz, south-a[1])]:
            if p < 0:
                start = max(start, q/p)
            elif p > 0:
                end = min(end, q/p)
            elif q < 0:
                end = -1
        if start >= end:
            emit(a, b)
            continue
        if start > 0:
            emit(a, [a[0]+dx*start, a[1]+dz*start])
        if end < 1:
            emit([a[0]+dx*end, a[1]+dz*end], b)
    return parts


def number(value):
    return float(value) if re.fullmatch(r'\d+(?:\.\d+)?', str(value or '')) else None


def context_layer(raw, source_bytes, trees_body, scene_bounds, scene_ids, scene_trees):
    """Buildings, roads, walks, woods and trees around the scene (spec 0017, iteration 3)."""
    south, west, north, east = CONTEXT_BBOX
    lo, hi = project(south, west, ORIGIN, rounded=False), project(north, east, ORIGIN, rounded=False)
    bounds = [lo[0], hi[1], hi[0], lo[1]]
    sw, sn, se, ss = scene_bounds
    in_scene = lambda x, z: sw <= x <= se and sn <= z <= ss
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    r2 = lambda pts: [[round(x, 2), round(z, 2)] for x, z in pts]
    buildings, roads, walks, woods = [], [], [], []
    for element in sorted((e for e in raw['elements'] if e['type'] == 'way'), key=lambda e: e['id']):
        tags, ids = element.get('tags', {}), element.get('nodes', [])
        if len(ids) < 2 or any(n not in nodes for n in ids) or underground(tags) or element['id'] in scene_ids:
            continue
        points = [project(nodes[n]['lat'], nodes[n]['lon'], ORIGIN, rounded=False) for n in ids]
        closed = len(ids) >= 4 and ids[0] == ids[-1]
        if tags.get('building') and tags['building'] != 'no' and closed:
            if any(in_scene(x, z) for x, z in points) or not any(bounds[0] <= x <= bounds[2] and bounds[1] <= z <= bounds[3] for x, z in points):
                continue
            buildings.append({'osmId': element['id'], 'building': tags['building'], 'levels': number(tags.get('building:levels')),
                              'height': number(tags.get('height')), 'roofShape': tags.get('roof:shape'), 'name': tags.get('name', ''),
                              'shop': tags.get('shop'), 'amenity': tags.get('amenity'), 'points': r2(points)})
            continue
        highway = tags.get('highway')
        if highway in CONTEXT_ROADS or highway in CONTEXT_WALKS:
            if tags.get('area') == 'yes' or highway == 'proposed':
                continue
            for part in clip_line(points, bounds):
                for piece in outside_box(part, scene_bounds):
                    if len(piece) >= 2:
                        item = {'osmId': element['id'], 'highway': highway, 'points': r2(piece)}
                        for key in ('lanes', 'width', 'footway', 'surface', 'name', 'service'):
                            if key in tags:
                                item[key] = tags[key]
                        (roads if highway in CONTEXT_ROADS else walks).append(item)
            continue
        if closed and (tags.get('natural') == 'wood' or tags.get('landuse') == 'forest'):
            for ring in clip_polygon(points, bounds):
                woods.append({'osmId': element['id'], 'points': r2(ring)})
    # Trees: OSM natural=tree outside the scene, plus the City street trees anywhere in the box.
    trees = []
    for node in sorted((e for e in raw['elements'] if e['type'] == 'node' and e.get('tags', {}).get('natural') == 'tree'), key=lambda e: e['id']):
        x, z = project(node['lat'], node['lon'], ORIGIN, rounded=False)
        if in_scene(x, z) or not (bounds[0] <= x <= bounds[2] and bounds[1] <= z <= bounds[3]):
            continue
        tags = node['tags']
        trees.append({'source': 'osm', 'id': node['id'], 'x': round(x, 2), 'z': round(z, 2), 'leaf': tags.get('leaf_type'),
                      'species': tags.get('species') or tags.get('genus'), 'dbh': None})
    known = [(t['x'], t['z']) for t in trees] + [(t['x'], t['z']) for t in scene_trees]
    grid = {}
    for x, z in known:
        grid.setdefault((int(x // 3), int(z // 3)), []).append((x, z))
    duplicates = 0
    for tree in trees_body['trees']:
        x, z = project(tree['lat'], tree['lon'], ORIGIN, rounded=False)
        near = [q for i in (-1, 0, 1) for j in (-1, 0, 1) for q in grid.get((int(x // 3) + i, int(z // 3) + j), [])]
        if any((qx - x) ** 2 + (qz - z) ** 2 < 9 for qx, qz in near):
            duplicates += 1
            continue
        trees.append({'source': 'toronto', 'id': tree['id'], 'x': round(x, 2), 'z': round(z, 2), 'leaf': None,
                      'species': tree['species'], 'dbh': number(tree['dbh']), 'inScene': in_scene(x, z)})
    return {
        'bbox': [round(v, 2) for v in bounds], 'bboxWgs84': list(CONTEXT_BBOX),
        'sources': [{'name': '© OpenStreetMap contributors', 'license': 'ODbL 1.0 - https://www.openstreetmap.org/copyright',
                     'url': raw['sourceUrl'], 'extractedAt': raw['extractedAt'], 'sha256': hashlib.sha256(source_bytes).hexdigest()},
                    {'name': trees_body['source'], 'license': trees_body['license'], 'attribution': trees_body['attribution'],
                     'url': trees_body['datasetUrl'], 'extractedAt': trees_body['extractedAt']}],
        'buildings': buildings, 'roads': roads, 'walks': walks, 'woods': woods, 'trees': trees,
        'coverage': {'buildings': len(buildings), 'houses': sum(b['building'] in HOUSES for b in buildings), 'roads': len(roads),
                     'walks': len(walks), 'woods': len(woods), 'osmTrees': sum(t['source'] == 'osm' for t in trees),
                     'cityTrees': sum(t['source'] == 'toronto' for t in trees),
                     'cityTreesInScene': sum(bool(t.get('inScene')) for t in trees), 'cityTreeDuplicatesDropped': duplicates},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=pathlib.Path, default=SOURCE)
    parser.add_argument('--output', type=pathlib.Path, default=OUTPUT)
    args = parser.parse_args()
    source_bytes = gzip.decompress(args.input.read_bytes())
    output = convert(json.loads(source_bytes), source_bytes)
    if CONTEXT_SOURCE.exists() and TREES_SOURCE.exists():
        context_bytes = gzip.decompress(CONTEXT_SOURCE.read_bytes())
        trees_body = json.loads(gzip.decompress(TREES_SOURCE.read_bytes()))
        scene_ids = {f['osmId'] for f in output['features']}
        scene_trees = [p for p in output['points'] if p['type'] == 'tree']
        output['context'] = context_layer(json.loads(context_bytes), context_bytes, trees_body, output['bbox'], scene_ids, scene_trees)
        print('Context:', output['context']['coverage'])
    args.output.write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f"Toronto: {args.output} ({args.output.stat().st_size/1024:.0f} KB) {output['coverage']['waysByClass']} {output['coverage']['pointsByType']}")
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
