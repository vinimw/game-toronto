#!/usr/bin/env python3
"""Spec 0204: the roads of the Union Station <-> Coca-Cola Coliseum bus, both ways.

Reads the car roads of the Toronto sector files (public/data/toronto-context) like tools/build_farewell_route.py, but a bus keeps to main streets
(no alleys, no expressways) and always leaves a stop in the direction it arrived from: each stop sits on one directed piece of road. Writes
src/bus/bus-route.json: for each way the line of the road (local metres, x east, z south), its streets, and the two stops. Run again whenever
the roads around the route change:

    python3 tools/build_bus_route.py
"""
import collections, glob, heapq, json, math, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Each stop: where it is on the street (the bus waits there, at the kerb), and the way the bus faces (a vector along the road).
STOPS = {
    'union': {'name': 'Union Station', 'at': (6880.0, 720.0), 'face': (1.0, -0.3)},
    'coliseum': {'name': 'Coca-Cola Coliseum', 'at': (4040.0, 1790.0), 'face': (1.0, -0.4)},
}
JOIN = 3.0
# Pieces of road a bus does not take (OSM way ids): the short link at Bay St that would turn it round in the junction.
BANNED = {189607532}
# What a metre of each kind of road costs for a bus. Expressways, alleys and service drives are not driven.
COST = {'primary': 1.0, 'primary_link': 1.2, 'secondary': 1.0, 'secondary_link': 1.2, 'tertiary': 1.25, 'tertiary_link': 1.5,
        'residential': 4.0, 'unclassified': 4.0}


def read_roads():
    pieces = []
    for path in sorted(glob.glob(os.path.join(ROOT, 'public/data/toronto-context/*.json'))):
        for road in json.load(open(path))['roads']:
            if road.get('osmId') not in BANNED and road.get('highway') in COST and road.get('access') not in ('private', 'no') and len(road['points']) > 1:
                pieces.append(road)
    return pieces


def build(pieces):
    key = lambda p: (round(p[0], 1), round(p[1], 1))
    pos, adj = {}, collections.defaultdict(list)
    for road in pieces:
        one = str(road.get('oneway', 'no')).lower()
        forward = one in ('yes', '1', 'true') or road.get('junction') == 'roundabout'
        backward = one == '-1'
        weight = COST[road['highway']]
        name = road.get('name') or ''
        for a, b in zip(road['points'], road['points'][1:]):
            ka, kb = key(a), key(b)
            if ka == kb:
                continue
            pos[ka], pos[kb] = a, b
            d = math.dist(a, b)
            if not backward:
                adj[ka].append((kb, d * weight, d, name))
            if not forward:
                adj[kb].append((ka, d * weight, d, name))
    cell = collections.defaultdict(list)
    for k in pos:
        cell[(int(k[0] // JOIN), int(k[1] // JOIN))].append(k)
    for k in pos:
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                for o in cell[(int(k[0] // JOIN) + dx, int(k[1] // JOIN) + dz)]:
                    if o != k and math.dist(k, o) <= JOIN:
                        adj[k].append((o, math.dist(k, o), math.dist(k, o), ''))
    return pos, adj


def snap(pos, adj, stop):
    """The directed piece of road nearest the stop that points the way the bus faces: (a, b, the point on it, its name)."""
    px, pz = stop['at']
    fx, fz = stop['face']
    fl = math.hypot(fx, fz)
    fx, fz = fx / fl, fz / fl
    best = None
    for a, edges in adj.items():
        for b, cost, d, name in edges:
            if d < 1.0 or not name:
                continue
            ax, az = a
            bx, bz = b
            ux, uz = (bx - ax) / d, (bz - az) / d
            if ux * fx + uz * fz < 0.6:
                continue
            t = max(0.0, min(d, (px - ax) * ux + (pz - az) * uz))
            qx, qz = ax + ux * t, az + uz * t
            dist = math.hypot(px - qx, pz - qz)
            if best is None or dist < best[0]:
                best = (dist, a, b, (qx, qz), name)
    if best is None or best[0] > 40:
        sys.exit('No road near the stop at %s' % (stop['at'],))
    return best[1:]


def search(adj, start, end, first=None, last=None):
    """Cheapest way from node `start` to node `end` that never turns straight back onto the piece it came along. `first`: the node just
    behind `start` (the stop's own piece), so the bus cannot reverse out of the stop either."""
    best, prev, done = {(start, first): 0.0}, {}, set()
    queue = [(0.0, 0.0, start, first)]
    goal = None
    while queue:
        _, g, u, p = heapq.heappop(queue)
        if (u, p) in done:
            continue
        done.add((u, p))
        if u == end and not (last is not None and p is not None and math.dist(p, last) < 2.5):
            goal = (u, p)
            break
        for v, cost, d, name in adj.get(u, []):
            if p is not None and math.dist(v, p) < 2.5:
                continue  # no U-turn on the road (nor through a join of two cut ends)
            ng = g + cost
            if ng < best.get((v, u), 1e18):
                best[(v, u)], prev[(v, u)] = ng, ((u, p), name)
                heapq.heappush(queue, (ng, ng, v, u))
    if goal is None:
        sys.exit('No road from %s to %s' % (start, end))
    chain, names, state = [goal[0]], [], goal
    while state != (start, first):
        state, name = prev[state]
        chain.append(state[0])
        names.append(name)
    chain.reverse()
    names.reverse()
    return chain, names


def way(adj, here, there):
    """From stop `here` (leaving along its piece of road) to stop `there` (arriving along its piece)."""
    (a0, b0, q0, n0), (a1, b1, q1, n1) = here, there
    chain, names = search(adj, b0, a1, a0, b1)  # and it must not arrive from the stop's own side: that would be a U-turn into it
    points = [q0, b0] + chain[1:] + [q1]
    labels = [n0, n0] + names + [n1]
    line, streets = [points[0]], [[labels[0], 0]]
    for p, name in zip(points[1:], labels[1:]):
        if math.dist(p, line[-1]) > 0.05:
            line.append(p)
            if name and name != streets[-1][0]:
                streets.append([name, len(line) - 1])
    length = sum(math.dist(a, b) for a, b in zip(line, line[1:]))
    return {'length': round(length, 1), 'points': [[round(x, 1), round(z, 1)] for x, z in line], 'streets': streets}


def main():
    pos, adj = build(read_roads())
    snapped = {k: snap(pos, adj, s) for k, s in STOPS.items()}
    out = {'version': 1, 'frame': 'local metres, x east, z south', 'stops': {}}
    for k, s in STOPS.items():
        a, b, q, name = snapped[k]
        out['stops'][k] = {'name': s['name'], 'street': name, 'at': [round(q[0], 1), round(q[1], 1)],
                           'heading': round(math.atan2(b[0] - a[0], b[1] - a[1]), 3)}
    out['out'] = way(adj, snapped['union'], snapped['coliseum'])
    out['back'] = way(adj, snapped['coliseum'], snapped['union'])
    with open(os.path.join(ROOT, 'src/bus/bus-route.json'), 'w') as f:
        json.dump(out, f, separators=(',', ':'))
    for k in ('out', 'back'):
        w = out[k]
        print(k, '%.2f km' % (w['length'] / 1000), ' > '.join(n for n, _ in w['streets']))
    for k, s in out['stops'].items():
        print(k, s)


main()
