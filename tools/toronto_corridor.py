"""V4 corridor of the Toronto scene (docs/specs/0019): Dundas West to Union Station.

Used by tools/import_toronto_city.py. Everything stays in the scene's one local frame (same
origin as the park, metres east/south) and on its fixed 200 m sector grid:

- playable sectors: within PLAY_REACH m of the OSM centrelines of the corridor's streets (Bloor
  St W east of the 0018 box, Queen's Park, University Ave, Front St W at Union Station);
- context sectors: within CONTEXT_REACH m, drawn as backdrop;
- reserved sectors: the CN Tower district, kept for V5 (data only, not walkable).

Heights come from the City of Toronto 3D Massing 2025 matched to the OSM outlines (the outline
stays OSM's); the Toronto Centreline is only compared with the OSM streets and reported.
"""
from __future__ import annotations

import math
import re

PLAY_REACH = 180
CONTEXT_REACH = 500
MARGIN = 30
SKYLINE_MIN = 30
CAR = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street',
       'primary_link', 'secondary_link', 'tertiary_link', 'trunk_link'}
WALKS = {'footway', 'path', 'pedestrian', 'cycleway', 'steps'}
ROAD_TAGS = ('lanes', 'width', 'footway', 'surface', 'name', 'service', 'sidewalk', 'sidewalk:both', 'sidewalk:left', 'sidewalk:right',
             'oneway', 'crossing', 'crossing:markings', 'cycleway', 'cycleway:both', 'cycleway:left', 'cycleway:right',
             'cycleway:separation', 'access', 'foot', 'area', 'bridge', 'layer', 'tunnel', 'covered', 'parking:both',
             'parking:left', 'parking:right', 'turn:lanes', 'lanes:forward', 'lanes:backward')
BUILDING_TAGS = ('building', 'building:levels', 'height', 'min_height', 'building:min_level', 'roof:shape', 'roof:colour',
                 'building:colour', 'building:material', 'name', 'shop', 'amenity', 'layer')
# Streets that define the corridor: (name pattern, west lon, east lon).
AXES = [(r'^Bloor Street West$', -79.4500, -79.3940),
        (r"^Queen's Park( Crescent (East|West))?$", -79.3970, -79.3880),
        (r'^University Avenue$', -79.3920, -79.3830),
        (r'^Front Street West$', -79.3870, -79.3780)]
# CN Tower district (spec 0019, decision 8): named OSM features kept as data for V5.
V5_LANDMARKS = [r'^CN Tower$', r'^Rogers Centre$', r"^Ripley's Aquarium of Canada$", r'^Metro Toronto Convention Centre',
                r'^Roundhouse Park$', r'^Bremner Boulevard$', r'^SkyWalk$']


def sector_of(x, z, size=200):
    return f'toronto:{int(x // size)}:{int(z // size)}'


def sector_bounds(sector_id, size=200):
    _, col, row = sector_id.split(':')
    col, row = int(col), int(row)
    return [col * size, row * size, (col + 1) * size, (row + 1) * size]


def rect_distance(bounds, a, b):
    """Distance between a segment and a rectangle (0 when they touch)."""
    w, n, e, s = bounds
    if w <= a[0] <= e and n <= a[1] <= s or w <= b[0] <= e and n <= b[1] <= s:
        return 0
    corners = [(w, n), (e, n), (e, s), (w, s)]
    best = min(segment_point(c, a, b) for c in corners)
    for p in (a, b):
        best = min(best, math.hypot(max(w - p[0], 0, p[0] - e), max(n - p[1], 0, p[1] - s)))
    # Crossing without an endpoint inside: sample along the segment.
    for k in range(1, 20):
        t = k / 20
        p = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        if w <= p[0] <= e and n <= p[1] <= s:
            return 0
    return best


def segment_point(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    n = dx * dx + dz * dz or 1
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / n))
    return math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t)


def corridor_axes(raw, nodes, project):
    """Projected polylines of the corridor streets (car carriageways only)."""
    axes = []
    for element in raw['elements']:
        if element['type'] != 'way':
            continue
        tags = element.get('tags', {})
        if tags.get('highway') not in CAR or tags.get('tunnel') not in (None, 'no'):
            continue
        name = tags.get('name', '')
        for pattern, west, east in AXES:
            if re.match(pattern, name):
                ids = [n for n in element.get('nodes', []) if n in nodes]
                if any(west <= nodes[n]['lon'] <= east for n in ids):
                    axes.append({'osmId': element['id'], 'name': name, 'points': [project(nodes[n]['lat'], nodes[n]['lon']) for n in ids
                                                                                  if west - .0005 <= nodes[n]['lon'] <= east + .0005]})
                break
    return [a for a in axes if len(a['points']) >= 2]


def classify_sectors(axes, scene_bounds, extent):
    """playable / context sector ids from the axes; `extent` bounds the grid search."""
    w, n, e, s = extent
    playable, context = set(), set()
    segments = [(a, b) for axis in axes for a, b in zip(axis['points'], axis['points'][1:])]
    for col in range(int(w // 200), int(e // 200) + 1):
        for row in range(int(n // 200), int(s // 200) + 1):
            sid = f'toronto:{col}:{row}'
            bounds = sector_bounds(sid)
            near = min((rect_distance(bounds, a, b) for a, b in segments), default=math.inf)
            inside_scene = scene_bounds[0] <= bounds[0] and bounds[2] <= scene_bounds[2] and scene_bounds[1] <= bounds[1] and bounds[3] <= scene_bounds[3]
            if inside_scene:
                continue
            if near <= PLAY_REACH:
                playable.add(sid)
            elif near <= CONTEXT_REACH:
                context.add(sid)
    return playable, context


def polygon_area(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2


def point_in(p, ring):
    hit = False
    for i in range(len(ring)):
        (ax, az), (bx, bz) = ring[i], ring[i - 1]
        if (az > p[1]) != (bz > p[1]) and p[0] < (bx - ax) * (p[1] - az) / (bz - az) + ax:
            hit = not hit
    return hit


class Grid:
    """Bounding-box grid of items for local lookups."""

    def __init__(self, items, bounds_of, cell=50):
        self.cell, self.cells, self.items = cell, {}, items
        for i, item in enumerate(items):
            w, n, e, s = bounds_of(item)
            for c in range(int(w // cell), int(e // cell) + 1):
                for r in range(int(n // cell), int(s // cell) + 1):
                    self.cells.setdefault((c, r), []).append(i)

    def near(self, x, z, pad=0):
        out = set()
        for c in range(int((x - pad) // self.cell), int((x + pad) // self.cell) + 1):
            for r in range(int((z - pad) // self.cell), int((z + pad) // self.cell) + 1):
                out.update(self.cells.get((c, r), ()))
        return [self.items[i] for i in sorted(out)]


def ring_bounds(ring):
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    return [min(xs), min(zs), max(xs), max(zs)]


def massing_index(body, project):
    """Massing polygons in the local frame with their height (metres above ground)."""
    shapes = []
    for shape in body['shapes']:
        height = shape.get('AVG_HEIGHT') or shape.get('MAX_HEIGHT') or shape.get('HEIGHT_MSL')
        if not height or height <= 0:
            continue
        for part in shape['parts']:
            ring = [project(lat, lon) for lon, lat in part]
            if len(ring) >= 4:
                shapes.append({'ring': ring[:-1] if ring[0] == ring[-1] else ring, 'height': round(float(height), 1),
                               'max': round(float(shape.get('MAX_HEIGHT') or height), 1)})
    return Grid(shapes, lambda s: ring_bounds(s['ring']))


def massing_height(ring, grid):
    """Height of the Massing polygon covering most of an OSM outline (>= 50 % of samples)."""
    if grid is None:
        return None
    w, n, e, s = ring_bounds(ring)
    step = max(1.5, math.sqrt(max(polygon_area(ring), 1)) / 6)
    samples = [(x + step / 2, z + step / 2) for x in frange(w, e, step) for z in frange(n, s, step) if point_in((x + step / 2, z + step / 2), ring)]
    if not samples:
        samples = [(sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))]
    candidates = grid.near((w + e) / 2, (n + s) / 2, max(e - w, s - n) / 2 + 1)
    votes = {}
    for x, z in samples:
        for i, shape in enumerate(candidates):
            if point_in((x, z), shape['ring']):
                votes[i] = votes.get(i, 0) + 1
                break
    if not votes:
        return None
    best, count = max(votes.items(), key=lambda kv: kv[1])
    if count < len(samples) * .5:
        return None
    return {'height': candidates[best]['height'], 'max': max(candidates[i]['max'] for i in votes)}


def frange(a, b, step):
    v = a
    while v < b:
        yield v
        v += step


def centreline_report(roads, body, project):
    """OSM car roads of the playable corridor compared with the Toronto Centreline: matched
    length (a centreline segment within 12 m and 30 degrees) and name differences."""
    if body is None:
        return None
    lines = []
    for segment in body['segments']:
        for line in segment['lines']:
            pts = [project(lat, lon) for lon, lat in line]
            if len(pts) >= 2:
                lines.append({'name': segment['name'], 'feature': segment['feature'], 'points': pts})
    grid = Grid(lines, lambda l: ring_bounds(l['points']))
    total = matched = 0.0
    names = {}
    for road in roads:
        pts = road['points']
        for a, b in zip(pts, pts[1:]):
            length = math.hypot(b[0] - a[0], b[1] - a[1])
            if length < .5:
                continue
            mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            u = ((b[0] - a[0]) / length, (b[1] - a[1]) / length)
            total += length
            best = None
            for line in grid.near(*mid, 12):
                q = line['points']
                for c, d in zip(q, q[1:]):
                    ql = math.hypot(d[0] - c[0], d[1] - c[1])
                    if ql < .5 or abs(u[0] * (d[0] - c[0]) / ql + u[1] * (d[1] - c[1]) / ql) < .87:
                        continue
                    gap = segment_point(mid, c, d)
                    if gap < 12 and (best is None or gap < best[0]):
                        best = (gap, line)
            if best:
                matched += length
                osm, city = normalise(road.get('name', '')), normalise(best[1]['name'])
                if osm and city and osm != city:
                    names[(road.get('name'), best[1]['name'])] = names.get((road.get('name'), best[1]['name']), 0) + 1
    return {'osmCarRoadMeters': round(total), 'matchedMeters': round(matched),
            'matchedShare': round(matched / total, 3) if total else None,
            'nameDifferences': [{'osm': k[0], 'centreline': k[1], 'segments': v} for k, v in sorted(names.items(), key=lambda kv: (-kv[1], kv[0]))][:25],
            'centrelineSegments': len(body['segments'])}


ABBREVIATIONS = {'street': 'st', 'avenue': 'ave', 'road': 'rd', 'west': 'w', 'east': 'e', 'crescent': 'cres', 'boulevard': 'blvd',
                 'drive': 'dr', 'place': 'pl', 'lane': 'lane', 'square': 'sq', 'court': 'crt', 'gardens': 'gdns', 'terrace': 'ter',
                 'circle': 'crcl', 'north': 'n', 'south': 's', 'park': 'pk'}


def normalise(name):
    words = re.sub(r"[^a-z0-9' ]", ' ', (name or '').lower()).split()
    return ' '.join(ABBREVIATIONS.get(w, w) for w in words)
