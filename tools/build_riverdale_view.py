#!/usr/bin/env python3
"""Spec 0114: public/data/toronto-riverdale.json, what stays in sight from the lookout of Riverdale Park while its sectors are not loaded.

  python3 tools/build_riverdale_view.py

From the archives of tools/fetch_toronto_riverdale.py (© OpenStreetMap contributors, ODbL; City of Toronto, OGL – Toronto):
- `sports`: the pitches, courts, pools and play areas, `track`: the running track (OSM relation 4076510), `river`: the Don;
- `benches`: where a bench faces, [OSM node, compass bearing] (OSM `direction`): on the edge of the park they look at the city;
- `fences`: along the Don Valley Parkway and the railway, 11 m and 5 m off the mapped centrelines (ESTIMATED), so nobody walks onto them;
- `trees`: the City's street trees and ESTIMATED trees in the mapped woods, parks and yards, x, z, height triples in whole metres;
- `roofs`: the low buildings (4 to 30 m) as outlines with a height; the taller ones are in toronto-skyline.json.
Only what the lookout can see: ahead of it (south to north-west) and within REACH.
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import toronto_corridor as tc  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = ROOT / 'tools' / 'data'
OUTPUT = ROOT / 'public' / 'data' / 'toronto-riverdale.json'
ORIGIN = {'lat': 43.65235, 'lon': -79.465}
LOOKOUT = (8920.0, -2059.0)
REACH = 2300
TRACK = 4076510
PARKWAY, RAILWAY = (216696453, 216563860, 216563855), (766343921,)
K = 111_320 * math.cos(math.radians(ORIGIN['lat']))
project = lambda lat, lon: ((lon - ORIGIN['lon']) * K, -(lat - ORIGIN['lat']) * 111_320)
load = lambda name: json.loads(gzip.decompress((DATA / name).read_bytes()))
hashed = lambda i, j, k: (math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453) % 1


def seen(x, z):
    """Ahead of the lookout, from the south-south-east round to the north, with some room at the sides for someone walking the park."""
    dx, dz = x - LOOKOUT[0], z - LOOKOUT[1]
    return math.hypot(dx, dz) < REACH and dx < 260 and (dz < 0 or dx < 260 - dz * .28)


def simplify(ring, tolerance=1.2):
    """Douglas–Peucker on a closed ring (first point not repeated)."""
    def run(pts):
        if len(pts) < 3:
            return pts
        k, d = max(((i, tc.segment_point(p, pts[0], pts[-1])) for i, p in enumerate(pts[1:-1], 1)), key=lambda t: t[1])
        return run(pts[:k + 1])[:-1] + run(pts[k:]) if d > tolerance else [pts[0], pts[-1]]
    far = max(range(len(ring)), key=lambda i: math.dist(ring[i], ring[0]))
    return run(ring[:far + 1])[:-1] + run(ring[far:] + ring[:1])[:-1]


def assemble(ways):
    """Closed rings from the member ways of a relation, longest first."""
    ways, rings = [list(w) for w in ways], []
    while ways:
        ring = ways.pop()
        while ring[0] != ring[-1]:
            k = next((i for i, w in enumerate(ways) if ring[-1] in (w[0], w[-1])), None)
            if k is None:
                break
            w = ways.pop(k)
            ring += w[1:] if w[0] == ring[-1] else w[-2::-1]
        rings.append(ring)
    return sorted(rings, key=len, reverse=True)


def main():
    raw = load('toronto-riverdale.osm-source.json.gz')['elements']
    nodes = {e['id']: e for e in raw if e['type'] == 'node'}
    ways = {e['id']: e for e in raw if e['type'] == 'way' and all(n in nodes for n in e['nodes'])}
    points = lambda ids: [project(nodes[n]['lat'], nodes[n]['lon']) for n in ids]
    r1 = lambda pts: [[round(x, 1), round(z, 1)] for x, z in pts]
    w, n, e, s = tc.RIVERDALE_BOX
    closed = lambda way: len(way['nodes']) > 3 and way['nodes'][0] == way['nodes'][-1]
    centre = lambda ring: (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))

    sports = []
    for way in sorted(ways.values(), key=lambda v: v['id']):
        kind = tc.sports_kind(way.get('tags', {})) if closed(way) else None
        if kind:
            ring = points(way['nodes'][:-1])
            c = centre(ring)
            if w - 10 <= c[0] <= e + 10 and n - 10 <= c[1] <= s + 10:
                sports.append({'osmId': way['id'], 'kind': kind, 'points': [[round(x, 2), round(z, 2)] for x, z in ring]})
    relation = next(v for v in raw if v['type'] == 'relation' and v['id'] == TRACK)
    track = [r1(points(r)[:-1]) for r in assemble([ways[m['ref']]['nodes'] for m in relation['members'] if m['type'] == 'way' and m['ref'] in ways])]
    river = []
    for v in raw:
        if v['type'] == 'relation' and v.get('tags', {}).get('natural') == 'water':
            for ring in assemble([ways[m['ref']]['nodes'] for m in v['members'] if m['type'] == 'way' and m['ref'] in ways and m.get('role') != 'inner']):
                pts = points(ring)
                if ring[0] == ring[-1] and any(seen(*p) for p in pts):
                    river.append({'osmId': v['id'], 'points': r1(pts[:-1])})

    benches = [[v['id'], float(v['tags']['direction'])] for v in sorted(nodes.values(), key=lambda v: v['id'])
               if v.get('tags', {}).get('amenity') == 'bench' and v['tags'].get('direction', '').replace('.', '', 1).isdigit()
               and w <= points([v['id']])[0][0] <= e and n <= points([v['id']])[0][1] <= s]

    def offset(line, distance):
        """The line moved to its left (negative: right) in the direction it is drawn, with averaged corners."""
        out = []
        for i, p in enumerate(line):
            a, b = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]
            l = math.dist(a, b) or 1
            out.append((p[0] + (b[1] - a[1]) / l * distance, p[1] - (b[0] - a[0]) / l * distance))
        return out

    def chain(ids):
        line = []
        for i in ids:
            pts = points(ways[i]['nodes'])
            line += pts[1:] if line and math.dist(line[-1], pts[0]) < 1 else pts
        return line
    # Both lines run from the south to the north-west, so the park side of the parkway is on their right and the city side of the railway on their left.
    fences = []
    for ids, distance in ((PARKWAY, -11), (RAILWAY, 5)):
        line = chain(ids)
        if line[0][1] < line[-1][1]:
            line.reverse()
        a, b = line[1], line[0]  # and on in a straight line past the south edge of the area
        k = 90 / math.dist(a, b)
        line.insert(0, (b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k))
        line = [p for p in offset(line, distance) if w - 250 < p[0] < e + 250 and n - 250 < p[1] < s + 250]
        fences.append(r1(line))

    # Heights of the buildings.
    grid = tc.massing_index(load('toronto-riverdale-massing.json.gz'), project)
    roofs, solid = [], []
    for way in sorted(ways.values(), key=lambda v: v['id']):
        tags = way.get('tags', {})
        if not closed(way) or tags.get('building') in (None, 'no', 'roof'):
            continue
        ring = points(way['nodes'][:-1])
        c = centre(ring)
        solid.append(ring)
        if not seen(*c) or tc.polygon_area(ring) < 40:
            continue
        height = (tc.massing_height(ring, grid) or {}).get('max') or 7.5
        if height < 4 or height >= tc.SKYLINE_MIN:
            continue
        roofs.append([round(height, 1), *[round(v) for p in simplify(ring) for v in p]])

    # Trees: the City's street trees, then a jittered grid in the woods (dense), the parks and cemetery (loose) and the yards (between).
    taken = tc.Grid(solid, tc.ring_bounds)
    roads = tc.Grid([(points(v['nodes']), 9 if v['tags']['highway'].startswith(('motorway', 'primary', 'secondary')) else 5) for v in ways.values()
                     if v.get('tags', {}).get('highway') in tc.CAR], lambda r: tc.ring_bounds(r[0]))
    open_ground = [i['points'] for i in sports] + track + [r['points'] for r in river]
    free = lambda p: not any(tc.point_in(p, r) for r in taken.near(*p)) and not any(tc.point_in(p, r) for r in open_ground) \
        and not any(tc.segment_point(p, a, b) < half for line, half in roads.near(*p, pad=10) for a, b in zip(line, line[1:]))
    trees, cells_taken = [], set()

    def plant(x, z, height, kind):
        trees.append([round(x), round(z), round(height), kind])
        cells_taken.add((int(x // 7), int(z // 7)))

    for t in tc.placed_trees(load('toronto-riverdale-trees.json.gz')['trees']):
        x, z = project(t['lat'], t['lon'])
        if seen(x, z):
            dbh = float(t.get('dbh') or 20)
            plant(x, z, min(20, 5 + dbh * .2), 0)
    areas = []
    for v in ways.values():
        tags = v.get('tags', {})
        if not closed(v):
            continue
        ring = points(v['nodes'][:-1])
        if tags.get('natural') == 'wood' or tags.get('landuse') == 'forest':
            areas.append((0, v['id'], ring, 9.5, .95, 17))
        elif tags.get('landuse') == 'cemetery' or tags.get('leisure') == 'park':
            areas.append((1, v['id'], ring, 14, .16 if tags.get('name') == 'Riverdale Park East' else .5, 14))
        elif tags.get('landuse') == 'residential':
            areas.append((2, v['id'], ring, 12, .42, 11))
    lawns = tc.PARK_TREES['lawns'][14345393]
    for _, osm_id, ring, step, density, height in sorted(areas, key=lambda a: a[:2]):
        west, north, east, south = tc.ring_bounds(ring)
        for i in range(math.floor(west / step), math.ceil(east / step)):
            for j in range(math.floor(north / step), math.ceil(south / step)):
                p = ((i + .15 + hashed(i, j, 1) * .7) * step, (j + .15 + hashed(i, j, 2) * .7) * step)
                if hashed(i, j, 3) > density or not seen(*p) or (int(p[0] // 7), int(p[1] // 7)) in cells_taken or not tc.point_in(p, ring) or not free(p):
                    continue
                if any(math.dist(p, c[:2]) < c[2] for c in lawns):
                    continue
                plant(*p, height * (.72 + hashed(i, j, 4) * .5), 1)
    body = {'version': 1, 'dataset': 'toronto-riverdale', 'origin': ORIGIN, 'lookout': list(LOOKOUT), 'sports': sports, 'track': track, 'river': river, 'benches': benches, 'fences': fences,
            'trees': [v for t in sorted(trees) for v in t[:3]], 'roofs': roofs,
            'source': '© OpenStreetMap contributors (ODbL); street trees and 3D Massing: City of Toronto (OGL – Toronto); trees in woods, parks and yards are ESTIMATED', 'spec': '0114'}
    OUTPUT.write_text(json.dumps(body, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{OUTPUT.name}: {OUTPUT.stat().st_size / 1024:.0f} KB; {len(trees)} trees ({sum(1 for t in trees if t[3] == 0)} from the City), {len(roofs)} low buildings, '
          f'{len(sports)} sports areas, {len(benches)} benches, fences {[(f[0], f[-1]) for f in fences]}, track rings {[len(r) for r in track]}, river {[len(r["points"]) for r in river]}')


if __name__ == '__main__':
    main()
