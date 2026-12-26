#!/usr/bin/env python3
"""Spec 0177: the real west shore of the lake (Sunnyside, Exhibition Place, Ontario Place) in data/toronto-waterfront.json.

The V6 waterfront only knew the harbour's shore way (OSM way 22952597, from x 4431), and closed the lake to the west with a straight
line at z 2359, so Ontario Place and the Exhibition shore were drawn under water. This takes the lake's own outer ways further west
(members of relation 1206310) and the Ontario Place islet, and rebuilds `shore`, `water` and `islands`.

  python3 tools/build_west_shore.py fetch   # archive the OSM ways (API 0.6 way/<id>/full) in tools/data/
  python3 tools/build_west_shore.py build   # patch public/data/toronto-waterfront.json (idempotent)

© OpenStreetMap contributors, ODbL 1.0. Contributor metadata is dropped before archiving.
"""
import gzip
import hashlib
import json
import math
import pathlib
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / 'tools' / 'data' / 'toronto-west-shore.osm-source.json.gz'
TARGET = ROOT / 'public' / 'data' / 'toronto-waterfront.json'
ORIGIN = {'lat': 43.65235, 'lon': -79.465}
# The lake's outer ways, west to east (each ends where the next starts; the last meets the harbour shore at x 4431), and the
# Ontario Place islet (an inner member of the lake relation).
SHORE_WAYS = (876180440, 22979208, 216862026)
ISLETS = (22979210,)
HARBOUR_START = [4430.51, 2359.44]  # first point of the harbour shore way 22952597
FAR = 7000


def project(lat, lon):
    return [round((lon - ORIGIN['lon']) * 111320 * math.cos(ORIGIN['lat'] * math.pi / 180), 2), round(-(lat - ORIGIN['lat']) * 111320, 2)]


def fetch():
    ways, nodes = {}, {}
    for way_id in (*SHORE_WAYS, *ISLETS):
        url = f'https://api.openstreetmap.org/api/0.6/way/{way_id}/full.json'
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'toronto-live-prototype/1.0'}), timeout=60) as r:
            body = json.load(r)
        for e in body['elements']:
            if e['type'] == 'node':
                nodes[e['id']] = {'id': e['id'], 'lat': e['lat'], 'lon': e['lon']}
            elif e['type'] == 'way':
                ways[e['id']] = {'id': e['id'], 'nodes': e['nodes'], 'tags': e.get('tags', {})}
    out = {'source': 'https://api.openstreetmap.org/api/0.6/way/<id>/full.json', 'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0177',
           'ways': list(ways.values()), 'nodes': list(nodes.values())}
    ARCHIVE.write_bytes(gzip.compress(json.dumps(out, separators=(',', ':')).encode(), mtime=0))
    print('archived', len(ways), 'ways', len(nodes), 'nodes ->', ARCHIVE)


def chain(ways, nodes, ids):
    points = []
    for way_id in ids:
        pts = [project(nodes[n]['lat'], nodes[n]['lon']) for n in ways[way_id]['nodes']]
        if points and points[-1] != pts[0]:
            raise SystemExit(f'way {way_id} does not start where the previous one ends')
        points.extend(pts[1:] if points else pts)
    return points


def apply(body):
    """The waterfront layer with the west shore (idempotent: an earlier west shore is dropped first). Used by the importer too."""
    raw = json.loads(gzip.decompress(ARCHIVE.read_bytes()))
    ways, nodes = {w['id']: w for w in raw['ways']}, {n['id']: n for n in raw['nodes']}
    west = chain(ways, nodes, SHORE_WAYS)
    if west[-1] != HARBOUR_START:
        raise SystemExit(f'the west shore ends at {west[-1]}, not at the harbour shore {HARBOUR_START}')
    shore = body['shore']
    base = shore[shore.index(HARBOUR_START):]
    shore = west[:-1] + base
    islands = body['islands']
    if 'westShore' in body:
        islands = islands[:body['westShore']['firstIslet']]
    first_islet = len(islands)
    islets = [chain(ways, nodes, [i]) for i in ISLETS]
    body['shore'] = shore
    body['water'] = shore + [[shore[-1][0] + 2000, shore[-1][1]], [shore[-1][0] + 2000, FAR], [shore[0][0] - 2000, FAR], [shore[0][0] - 2000, shore[0][1]]]
    body['islands'] = islands + islets
    body['westShore'] = {'spec': '0177', 'ways': list(SHORE_WAYS), 'islets': list(ISLETS), 'firstIslet': first_islet, 'x0': shore[0][0], 'x1': HARBOUR_START[0],
                         'sourceSha256': hashlib.sha256(ARCHIVE.read_bytes()).hexdigest(), 'source': '© OpenStreetMap contributors (ODbL)'}
    return body


def build():
    body = apply(json.loads(TARGET.read_text()))
    TARGET.write_text(json.dumps(body, separators=(',', ':'), ensure_ascii=False))
    print('shore', len(body['shore']), 'points from x', body['shore'][0][0], 'water', len(body['water']), 'islands', len(body['islands']))


if __name__ == '__main__':
    {'fetch': fetch, 'build': build}[sys.argv[1] if len(sys.argv) > 1 else 'build']()
