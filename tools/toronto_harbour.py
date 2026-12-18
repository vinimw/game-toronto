"""V7 harbour of the Toronto scene (docs/specs/0073): Love Park, Harbour Square and the Jack Layton
Ferry Terminal, east of the V6 waterfront.

Used by tools/toronto_waterfront.py, which writes the result under `harbour` in
data/toronto-waterfront.json. Geometry comes from OSM (the same archive as V6); what OSM does not
hold is computed here and labelled ESTIMATED: the heart of Love Park's pond (the pond is not mapped,
only a retaining wall and a fountain node near it) and the seating around it.
"""
from __future__ import annotations

import math

from toronto_corridor import point_in

LOVE_PARK = 35893783
# The heart-shaped walk of Love Park (OSM way, closed): the path round the pond and its seating.
HEART_WALK = 1290753869
# The terminal's canopy: a multipolygon (outer and inner way) tagged amenity=ferry_terminal.
TERMINAL_RELATION = 2248865
TERMINAL_OUTER, TERMINAL_INNER = 168876339, 168876341
TERMINAL_BUILDINGS = {894051291: 'ticket-hall', 894051293: 'queue-shelter', 894051292: 'toll-canopy'}
TERMINAL_STOPS = (89162451, 124499329, 388511945, 3526355346)
TERMINAL_GATES = (8309595750, 8309595747, 8309595748, 8309595749)
# The boarding fence carries on east from the canopy's corner to the water, closing the berths (ESTIMATED line:
# OSM maps the gates and a short fence, not the rest of the barrier).
FENCE_EAST = ((7276.0, 1331.5), (7298.0, 1331.0))
# The three island ferries of the terminal, from their OSM route relations (way ids 10427160,
# 13538984, 33910090): the destination ids the runtime's ferry module keeps.
ROUTES = (
    {'id': 'centre-island', 'name': 'Centre Island', 'osmRoute': 10427160, 'durationMin': 15, 'season': 'summer'},
    {'id': 'wards-island', 'name': "Ward's Island", 'osmRoute': 13538984, 'durationMin': 15, 'season': 'all year'},
    {'id': 'hanlans-point', 'name': "Hanlan's Point", 'osmRoute': 33910090, 'durationMin': 15, 'season': 'limited in winter'},
)

# The pond's heart: width in metres (ESTIMATED from photographs; OSM has no pond polygon).
POND_WIDTH = 17.0
POND_GAP = 5.0  # the pond's rim stays this far from the heart-shaped walk and the beds (seating, 2.1 m, fits between)
POND_MAX = 26.0
SEAT_RADIUS_GAP = 2.4  # the curved seating walls stand this far out from the pond's rim


def heart(centre, width, steps=48, turn=0.0):
    """The classic parametric heart, scaled to `width` metres across, point to the south (+z)."""
    raw = []
    for i in range(steps):
        t = 2 * math.pi * i / steps
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        raw.append((x, y))
    k = width / 32.0
    c, s = math.cos(turn), math.sin(turn)
    out = []
    for x, y in raw:
        # y grows up the page; the scene's +z is south, so the heart's point (y min) lands south.
        px, pz = x * k, -y * k
        out.append([round(centre[0] + px * c - pz * s, 2), round(centre[1] + px * s + pz * c, 2)])
    return out


def centre_of(ring):
    pts = ring[:-1] if ring[0] == ring[-1] else ring
    return [sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)]


def roomiest(loop, avoid, step=1.0):
    """The point inside `loop` farthest from the loop and from the rings in `avoid` (none of which may hold it)."""
    xs, zs = [p[0] for p in loop], [p[1] for p in loop]
    best, at = -1.0, loop[0]
    x = min(xs)
    while x <= max(xs):
        z = min(zs)
        while z <= max(zs):
            p = (x, z)
            if point_in(p, loop) and not any(point_in(p, r) for r in avoid):
                d = min([edge_distance(p, loop[i - 1], loop[i]) for i in range(len(loop))]
                        + [edge_distance(p, r[i - 1], r[i]) for r in avoid for i in range(len(r))])
                if d > best:
                    best, at = d, [x, z]
            z += step
        x += step
    return [round(at[0], 2), round(at[1], 2)], round(best, 2)


def pole(ring, step=1.5):
    """The point of a polygon farthest from its edges (a pole of inaccessibility, on a grid)."""
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    best, at = -1.0, ring[0]
    x = min(xs)
    while x <= max(xs):
        z = min(zs)
        while z <= max(zs):
            if point_in((x, z), ring):
                d = min(edge_distance((x, z), ring[i - 1], ring[i]) for i in range(len(ring)))
                if d > best:
                    best, at = d, [x, z]
            z += step
        x += step
    return [round(at[0], 2), round(at[1], 2)], round(best, 2)


def edge_distance(p, a, b):
    vx, vz = b[0] - a[0], b[1] - a[1]
    l2 = vx * vx + vz * vz or 1.0
    t = max(0.0, min(1.0, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vz) / l2))
    return math.hypot(a[0] + vx * t - p[0], a[1] + vz * t - p[1])


def berths(gates, stops, canopy):
    """Boarding points: each stop position (a berth of the terminal), its boarding gate (the nearest
    mapped gate) and the queue point a little inland of it. Arrivals would appear at the queue point."""
    if not gates:
        return []
    cx = sum(p[0] for p in canopy) / len(canopy)
    cz = sum(p[1] for p in canopy) / len(canopy)
    out = []
    for i, stop in enumerate(stops, 1):
        gate = min(gates, key=lambda g: math.hypot(g[0] - stop['point'][0], g[1] - stop['point'][1]))
        d = math.hypot(cx - gate[0], cz - gate[1]) or 1.0
        queue = [round(gate[0] + (cx - gate[0]) / d * 4, 2), round(gate[1] + (cz - gate[1]) / d * 4, 2)]
        out.append({'id': f'berth-{i}', 'ref': stop['ref'], 'stop': stop['point'], 'gate': gate, 'queue': queue})
    return out


def layer(raw, project, water):
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    ways = {e['id']: e for e in raw['elements'] if e['type'] == 'way'}
    pts = lambda w: [[round(v, 2) for v in project(nodes[n]['lat'], nodes[n]['lon'])] for n in w['nodes'] if n in nodes]
    at = lambda n: [round(v, 2) for v in project(nodes[n]['lat'], nodes[n]['lon'])]
    park = pts(ways[LOVE_PARK])
    ring = park[:-1] if park[0] == park[-1] else park
    # The pond follows the mapped heart-shaped walk, pulled in from it far enough to leave the walk
    # and a ring of seating (the pond itself is not mapped; its size is ESTIMATED).
    loop = pts(ways[HEART_WALK]) if HEART_WALK in ways else []
    avoid = [pts(w) for w in ways.values() if w.get('tags', {}).get('leisure') in ('garden', 'dog_park') and point_in(centre_of(pts(w)), ring)]
    if len(loop) > 8 and loop[0] == loop[-1]:
        loop = loop[:-1]
        centre, room = roomiest(loop, avoid)
        width = round(min(POND_MAX, max(8.0, (room - POND_GAP) / 0.55)), 2)
    else:
        centre, room = pole(ring)
        width = POND_WIDTH
    pond = heart(centre, width)
    in_park = lambda p: point_in(p, ring)
    flowerbeds = [pts(w) for w in ways.values() if w.get('tags', {}).get('landuse') == 'flowerbed' and any(in_park(p) for p in pts(w))]
    lawns = [pts(w) for w in ways.values() if w.get('tags', {}).get('landuse') == 'grass' and any(in_park(p) for p in pts(w))]
    benches = []
    for n in nodes.values():
        t = n.get('tags', {})
        if t.get('amenity') == 'bench':
            x, z = project(n['lat'], n['lon'])
            if in_park([x, z]):
                benches.append({'osmId': n['id'], 'x': round(x, 2), 'z': round(z, 2)})
    for w in ways.values():
        if w.get('tags', {}).get('amenity') == 'bench':
            p = pts(w)
            if p and in_park(p[0]):
                benches.append({'osmId': w['id'], 'points': p})
    fountain = next((at(n['id']) for n in nodes.values() if n.get('tags', {}).get('amenity') == 'fountain' and in_park(at(n['id']))), None)
    love = {'osmId': LOVE_PARK, 'name': 'Love Park', 'ring': park, 'flowerbeds': flowerbeds, 'lawns': lawns, 'benches': benches,
            'fountain': fountain,
            'walk': loop, 'pond': {'centre': centre, 'room': room, 'width': width, 'ring': pond, 'estimated': True,
                     'seatRadiusGap': SEAT_RADIUS_GAP},
            'note': 'The heart-shaped pond is not mapped in OSM: its place and size are ESTIMATED (spec 0073).'}

    outer = pts(ways[TERMINAL_OUTER])
    inner = pts(ways[TERMINAL_INNER])
    gates = []
    for n in TERMINAL_GATES:
        if n in nodes:
            gates.append(at(n))
    # The boarding fence: the mapped fence at the west end (way 168876340), then the gates in order,
    # then on to the nearest corner of the canopy past the last gate (the berths lie behind it).
    start = list(reversed(pts(ways[168876340]))) if 168876340 in ways else []
    ordered = sorted(gates, key=lambda g: (g[0], g[1]))
    start = [p for p in start if ordered and p[1] > ordered[0][1] + 1]  # the leg south of the first gate
    tail = [p for p in outer if ordered and math.hypot(p[0] - ordered[-1][0], p[1] - ordered[-1][1]) > 4]
    end = min(tail, key=lambda p: math.hypot(p[0] - ordered[-1][0], p[1] - ordered[-1][1])) if tail else None
    fence = start + ordered + ([end] if end else []) + [list(p) for p in FENCE_EAST]
    stops = [{'osmId': n, 'ref': nodes[n]['tags'].get('ref'), 'point': at(n)} for n in TERMINAL_STOPS if n in nodes]
    ticket = at(6766650049) if 6766650049 in nodes else None  # the public-transport ticket machine, under the canopy
    clock = at(9920786711) if 9920786711 in nodes else None
    ferry = {
        'id': 'jack-layton-ferry-terminal', 'name': 'Jack Layton Ferry Terminal', 'address': '9 Queens Quay W', 'operator': 'City of Toronto',
        'osmRelation': TERMINAL_RELATION, 'canopy': {'outer': outer, 'inner': inner},
        'buildings': [{'osmId': i, 'kind': k, 'points': pts(ways[i])} for i, k in TERMINAL_BUILDINGS.items() if i in ways],
        'gates': gates, 'fence': fence, 'stops': stops, 'ticket': ticket, 'entrance': ticket, 'clock': clock, 'berths': berths(gates, stops, outer),
        'routes': [dict(r) for r in ROUTES],
    }
    return {'lovePark': love, 'ferry': ferry}
