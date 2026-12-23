#!/usr/bin/env python3
"""Spec 0129: the road the farewell car drives, from the apartment's front door to the airport's drop-off.

Reads the car roads of the Toronto sector files (public/data/toronto-context), joins their ends, and runs a shortest-path search that
prefers main streets, respects one-way streets and avoids expressways. Writes src/farewell/farewell-route.json: the line of the
road (local metres, x east, z south) and the street name along it. Run again whenever the map around the route changes:

    python3 tools/build_farewell_route.py
"""
import collections, glob, heapq, json, math, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
START = (4468.4, -3660.2)  # outside the front door of 6 Parkwood Ave (parkwood.js, exteriorExit); the car waits on the nearest road, not on the sidewalk
END = (5452.0, 2020.0)     # the airport's drop-off loop at the end of Eireann Quay (entry `drop-off`)
# The last stretch, Fort York Blvd and Eireann Quay to the drop-off loop, is part of the airport map (spec 0131): until its roads are in the
# sector files the search stops where the roads of today stop (`MEET`) and this stretch is appended. Run again after that map is merged: the
# search then reaches the drop-off alone and TAIL is ignored.
MEET = (5280.0, 1800.0)
TAIL = [(5283, 1802), (5296, 1811), (5302, 1815), (5316, 1824), (5352, 1845), (5355, 1847), (5370, 1853), (5375, 1860), (5377, 1864),
        (5390, 1884), (5395, 1893), (5399, 1899), (5398, 1910), (5400, 1921), (5441, 1990), (5447, 2000), (5452, 2008), (5453, 2019)]
JOIN = 3.0
# What a metre of each kind of road costs. Expressways are not driven; alleys and drives are, but only at the ends.
COST = {'primary': 1.0, 'primary_link': 1.1, 'secondary': 1.1, 'secondary_link': 1.2, 'tertiary': 1.3, 'tertiary_link': 1.4,
        'residential': 2.2, 'unclassified': 2.2, 'living_street': 3.5, 'service': 6.0}


def read_roads():
    pieces = []
    for path in sorted(glob.glob(os.path.join(ROOT, 'public/data/toronto-context/*.json'))):
        for road in json.load(open(path))['roads']:
            if road.get('highway') in COST and road.get('access') not in ('private', 'no') and len(road['points']) > 1:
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
    # Cut ends of the same street, in neighbouring sector files, are joined. Only ends: a crossing street is joined by its own vertex.
    cell = collections.defaultdict(list)
    for k in pos:
        cell[(int(k[0] // JOIN), int(k[1] // JOIN))].append(k)
    for k in pos:
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                for o in cell[(int(k[0] // JOIN) + dx, int(k[1] // JOIN) + dz)]:
                    if o != k and math.dist(k, o) <= JOIN:
                        adj[k].append((o, math.dist(k, o) * 1.0, math.dist(k, o), ''))
    return pos, adj


def search(pos, adj, start, end, strict=False):
    near = lambda p: min(pos, key=lambda k: math.dist(k, p))
    s, t = near(start), near(end)
    if strict and math.dist(t, end) > 25:
        raise LookupError
    best, prev, done = {s: 0.0}, {}, set()
    queue = [(math.dist(s, t), 0.0, s)]
    while queue:
        _, g, u = heapq.heappop(queue)
        if u in done:
            continue
        done.add(u)
        if u == t:
            break
        for v, cost, d, name in adj.get(u, []):
            ng = g + cost
            if ng < best.get(v, 1e18):
                best[v], prev[v] = ng, (u, name)
                heapq.heappush(queue, (ng + math.dist(v, t), ng, v))
    if t not in prev and t != s:
        if strict:
            raise LookupError
        sys.exit('No road from the start to the end: the closest the search got was %s' % (min(done, key=lambda k: math.dist(k, t)),))
    chain = [t]
    names = []
    while chain[-1] != s:
        u, name = prev[chain[-1]]
        chain.append(u)
        names.append(name)
    chain.reverse()
    names.reverse()
    return chain, names


def main():
    pos, adj = build(read_roads())
    try:
        chain, names = search(pos, adj, START, END, strict=True)
        points = [list(k) for k in chain] + [list(END)]
    except LookupError:
        chain, names = search(pos, adj, START, MEET)
        print('The airport roads are not in the map yet: appending the planned tail.')
        points = [list(k) for k in chain] + [list(p) for p in TAIL]
        names = names + ['Fort York Boulevard'] * 9 + ['Eireann Quay'] * (len(TAIL) - 9)
    streets = [['Parkwood Avenue', 0]]
    # The street of each point is the street of the piece that led to it; joins and unnamed pieces keep the street before.
    for i, name in enumerate(names, start=1):
        if name and name != streets[-1][0]:
            streets.append([name, i])
    # A join of two cut ends and a point repeated by it add nothing to the line.
    line = [points[0]]
    for p in points[1:]:
        if math.dist(p, line[-1]) > 0.05:
            line.append(p)
    length = sum(math.dist(a, b) for a, b in zip(line, line[1:]))
    out = {'version': 1, 'from': 'outside 6 Parkwood Ave', 'to': 'billy-bishop:drop-off', 'frame': 'local metres, x east, z south',
           'length': round(length, 1), 'points': [[round(x, 1), round(z, 1)] for x, z in line],
           'streets': streets}
    # `streets` indexes the chain before duplicates were dropped: store the street for each kept point instead.
    named, current, index = [], 'Parkwood Avenue', 0
    marks = {i: n for n, i in streets}
    all_points = points
    kept = [all_points[0]]
    labels = [current]
    for i, p in enumerate(all_points[1:], start=1):
        current = marks.get(i, current)
        if math.dist(p, kept[-1]) > 0.05:
            kept.append(p)
            labels.append(current)
    out['streets'] = [[labels[0], 0]] + [[labels[i], i] for i in range(1, len(labels)) if labels[i] != labels[i - 1]]
    with open(os.path.join(ROOT, 'src/farewell/farewell-route.json'), 'w') as f:
        json.dump(out, f, separators=(',', ':'))
    print('%d points, %.1f km, streets: %s' % (len(line), length / 1000, ' > '.join(n for n, _ in out['streets'])))


main()
