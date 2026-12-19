"""V8 Toronto Islands of the Toronto scene (docs/specs/0074): Centre Island's ferry dock and the
first part of its park, plus the ferry route from the mainland terminal.

Used by tools/import_toronto_city.py (`waterfront_stage`). Its own archive
(tools/data/toronto-islands.osm-source.json.gz, tools/fetch_toronto_islands.py) is read only for
the island sectors and data/toronto-waterfront.json (`islands`, `island`). Same local frame and
200 m grid as the rest of the scene; the lake's polygon gets the island as a hole.
"""
from __future__ import annotations

import math

from toronto_corridor import point_in, sector_bounds

# Playable area in local metres (w, n, e, s). V8: the north tip of Centre Island, from the ferry dock (6974, 3326)
# south to Avenue of the Islands, The Mall and the Lagoon Theatre. V9 (spec 0075): all of Centreville to the east and the
# land south of the lagoon (the gardens and Centre Island Beach) down to the lake shore.
BOX = (6650, 3150, 7700, 4260)
# OSM relation 11005098 "Middle Island": the closed outline of the land that holds the dock.
ISLAND_RELATION = 11005098
ISLAND_ID = 'centre-island'
ISLAND_NAME = 'Centre Island'
DOCK_NODE = 89162403            # amenity=ferry_terminal "Centre Island"
DOCK_BUILDING = 1175136270      # "Centre Island Ferry Terminal"
ROUTE_WAY = 10427160            # route=ferry "Toronto - Centre Island", 15 minutes
ROUTE_RELATIONS = (12855107, 12855108)
MAINLAND_STOP = 89162451        # Jack Layton Ferry Terminal
# Land of the box that is not the Middle Island ring but sits in it (islets of the lagoon): none needed yet.


def _chain(ways, members):
    """Join the member ways of a multipolygon outer ring end to end into one ring of points."""
    pieces = [list(ways[m]) for m in members if m in ways]
    if not pieces:
        return []
    ring = pieces.pop(0)
    while pieces:
        for i, piece in enumerate(pieces):
            if piece[0] == ring[-1]:
                ring += piece[1:]
            elif piece[-1] == ring[-1]:
                ring += piece[::-1][1:]
            else:
                continue
            pieces.pop(i)
            break
        else:
            raise ValueError('The island outline has a gap')
    return ring


def layer(raw, project):
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    ways = {e['id']: e for e in raw['elements'] if e['type'] == 'way'}
    relations = {e['id']: e for e in raw['elements'] if e['type'] == 'relation'}
    xz = lambda n: [round(v, 2) for v in project(nodes[n]['lat'], nodes[n]['lon'])]
    relation = relations[ISLAND_RELATION]
    members = [m['ref'] for m in relation['members'] if m['type'] == 'way' and m['role'] == 'outer']
    ring = _chain({w: [n for n in ways[w]['nodes']] for w in members if w in ways}, members)
    if ring[0] != ring[-1]:
        raise ValueError('The island outline is not closed')
    outline = [xz(n) for n in ring]
    route = [xz(n) for n in ways[ROUTE_WAY]['nodes'] if n in nodes]
    if route[0][1] > route[-1][1]:
        route.reverse()                     # mainland terminal first, island dock last
    building = [xz(n) for n in ways[DOCK_BUILDING]['nodes'] if n in nodes]
    tags = ways[ROUTE_WAY]['tags']
    w, n, e, so = BOX
    near = lambda pts: any(w - 40 <= x <= e + 40 and n - 40 <= z <= so + 40 for x, z in pts)
    closed = lambda way: len(way['nodes']) >= 4 and way['nodes'][0] == way['nodes'][-1]
    woods, rows, lawns = [], [], []
    for wid, way in sorted(ways.items()):
        t = way.get('tags', {})
        pts = [xz(k) for k in way['nodes'] if k in nodes]
        if len(pts) < 2 or not near(pts):
            continue
        if t.get('natural') in ('wood', 'scrub') and closed(way):
            woods.append({'osmId': wid, 'points': pts})
        elif t.get('natural') == 'tree_row':
            rows.append({'osmId': wid, 'points': pts})
        elif t.get('landuse') == 'grass' and closed(way):
            lawns.append({'osmId': wid, 'points': pts})
    south = south_ring(ways, nodes, xz)
    extra = v9_layers(ways, relations, nodes, xz, near, closed)
    return {
        'rings': [outline, south],
        'info': {
            **extra,
            'id': ISLAND_ID, 'name': ISLAND_NAME, 'osmRelation': ISLAND_RELATION, 'box': list(BOX),
            'dock': {'osmNode': DOCK_NODE, 'name': 'Centre Island Ferry Dock', 'point': xz(DOCK_NODE),
                     'building': {'osmId': DOCK_BUILDING, 'name': ways[DOCK_BUILDING]['tags'].get('name'), 'points': building}},
            'route': {'osmWay': ROUTE_WAY, 'osmRelations': list(ROUTE_RELATIONS), 'from': MAINLAND_STOP, 'to': DOCK_NODE,
                      'durationMin': 15, 'operator': tags.get('operator'), 'note': tags.get('note'), 'points': route},
            'outline': {'osmRelation': ISLAND_RELATION, 'points': len(outline)},
            'woods': woods, 'treeRows': rows, 'lawns': lawns,
            'south': {'osmRelation': SOUTH_RELATION, 'osmWays': list(SOUTH_WAYS), 'window': list(SOUTH_WINDOW),
                      'note': 'Centre Island land south of the lagoon: OSM shore ways clipped to the window; the cut edges are artificial.'},
        },
    }


def land_sectors(rings):
    """Sectors of the box with some land inside an island outline (V9: Middle Island and the south land)."""
    out = set()
    w, n, e, s = BOX
    rings = [rings] if isinstance(rings[0][0], (int, float)) else rings  # one ring or a list of rings
    for col in range(int(w // 200), int((e - 1) // 200) + 1):
        for row in range(int(n // 200), int((s - 1) // 200) + 1):
            b = sector_bounds(f'toronto:{col}:{row}')
            samples = [(b[0] + 5 + 10 * i, b[1] + 5 + 10 * j) for i in range(20) for j in range(20)]
            if sum(any(point_in(p, ring) for ring in rings) and w <= p[0] <= e and n <= p[1] <= s for p in samples) >= 8:
                out.add(f'toronto:{col}:{row}')
    return out


# ---- Spec 0075 (V9): the land south of the lagoon, Centreville's rides and the beach ----------------------------------
# OSM relation 1740345 "Centre Island": its outer ways run along the lake shore (100974759, 104628121, 772005754) and the
# lagoon's south shore (1479085273). Chained, they hold the land of the gardens and the beach; the window below keeps the
# playable part, and its west and east cuts are artificial shores (documented in the spec, closed on the ground by hedges).
SOUTH_RELATION = 1740345
SOUTH_WAYS = (100974759, 104628121, 772005754, 1479085273)
SOUTH_WINDOW = (6980, 3600, 7700, 4260)   # w, n, e, s in local metres
BEACH_RELATION = 1463388                  # "Manitou Beach", natural=beach: Centre Island's south shore sand


def _clip(poly, edge, keep):
    """One Sutherland-Hodgman pass: keep the points where keep(p) holds, adding the edge crossings."""
    out = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]
        ka, kb = keep(a), keep(b)
        if ka:
            out.append(a)
        if ka != kb:
            out.append(edge(a, b))
    return out


def clip_rect(poly, rect):
    w, n, e, s = rect
    cross_x = lambda x: (lambda a, b: [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])])
    cross_z = lambda z: (lambda a, b: [a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]), z])
    for edge, keep in ((cross_x(w), lambda p: p[0] >= w), (cross_x(e), lambda p: p[0] <= e),
                       (cross_z(n), lambda p: p[1] >= n), (cross_z(s), lambda p: p[1] <= s)):
        if not poly:
            break
        poly = _clip(poly, edge, keep)
    return poly


def south_ring(ways, nodes, xz):
    """The land south of the lagoon, as a closed ring clipped to SOUTH_WINDOW."""
    chain = []
    for way_id in SOUTH_WAYS:
        pts = [xz(n) for n in ways[way_id]['nodes'] if n in nodes]
        if chain and math.dist(chain[-1], pts[0]) > 3:
            pass  # far east of the box: the ring is closed by the clip, not by OSM
        chain += pts
    ring = clip_rect([list(p) for p in chain], SOUTH_WINDOW)
    if len(ring) < 4:
        raise ValueError('The south land has no area in the window')
    ring.append(ring[0])
    return [[round(x, 2), round(z, 2)] for x, z in ring]


def v9_layers(ways, relations, nodes, xz, near, closed):
    """Centreville's rides, the gardens, the beach and the fences that OSM maps inside the box."""
    beaches, gardens, rides, fences, places, bridges = [], [], [], [], [], []
    for wid, way in sorted(ways.items()):
        t = way.get('tags', {})
        pts = [xz(k) for k in way['nodes'] if k in nodes]
        if len(pts) < 2 or not near(pts):
            continue
        if t.get('bridge') == 'yes' and t.get('highway') in ('footway', 'pedestrian', 'path', 'service', 'cycleway', 'track'):
            bridges.append({'osmId': wid, 'name': t.get('name'), 'highway': t['highway'], 'bridge': True, 'points': pts})
        if t.get('natural') == 'beach' and closed(way):
            beaches.append({'osmId': wid, 'name': t.get('name'), 'points': pts})
        elif t.get('leisure') == 'garden' and closed(way):
            gardens.append({'osmId': wid, 'name': t.get('name'), 'points': pts})
        elif t.get('attraction') or t.get('tourism') == 'attraction' or t.get('leisure') in ('miniature_golf', 'playground') \
                or t.get('name') in ('Lakeshore Splash Pad', 'Far Enough Farm', 'Carousel Cafe', "Bill's Beach Bar", 'Beach House', 'Centreville Train Ride'):
            rides.append({'osmId': wid, 'name': t.get('name'), 'kind': t.get('attraction') or ('train' if t.get('name') == 'Centreville Train Ride' else None) or t.get('tourism') or t.get('leisure') or t.get('amenity') or t.get('shop') or 'place',
                          'closed': closed(way), 'points': pts})
        elif t.get('barrier') in ('fence', 'wall', 'hedge', 'gate'):
            fences.append({'osmId': wid, 'kind': t['barrier'], 'points': pts})
    # The beach relation: its outer members chained into rings.
    rel = relations.get(BEACH_RELATION)
    if rel:
        members = [m['ref'] for m in rel['members'] if m['type'] == 'way' and m['role'] == 'outer' and m['ref'] in ways]
        pieces = [[xz(k) for k in ways[m]['nodes'] if k in nodes] for m in members]
        ring = _join(pieces)
        if ring:
            beaches.append({'osmId': BEACH_RELATION, 'name': rel.get('tags', {}).get('name'), 'points': ring, 'relation': True})
    for wid, node in sorted(nodes.items()):
        t = node.get('tags', {})
        if t.get('tourism') in ('information', 'attraction') or t.get('name') in ('Centre Island Beach', "Franklin Children's Garden"):
            x, z = xz(wid)
            if near([[x, z]]):
                places.append({'osmId': wid, 'name': t.get('name'), 'kind': t.get('tourism') or 'place', 'point': [x, z]})
    return {'beaches': beaches, 'gardens': gardens, 'rides': rides, 'fences': fences, 'places': places, 'bridges': bridges}


def _join(pieces):
    """Chain open pieces end to end into one closed ring (None when they do not close)."""
    pieces = [list(p) for p in pieces if p]
    if not pieces:
        return None
    ring = pieces.pop(0)
    while pieces and ring[0] != ring[-1]:
        for i, piece in enumerate(pieces):
            if piece[0] == ring[-1]:
                ring += piece[1:]
            elif piece[-1] == ring[-1]:
                ring += piece[::-1][1:]
            else:
                continue
            pieces.pop(i)
            break
        else:
            return ring if len(ring) > 3 else None
    return ring


def island_places(info):
    """Spec 0075: the island's named places the map lists, as id -> local point (rides by their centre)."""
    centre = lambda pts: [round((min(p[0] for p in pts) + max(p[0] for p in pts)) / 2, 1), round((min(p[1] for p in pts) + max(p[1] for p in pts)) / 2, 1)]
    by_name = {r['name']: r for r in info.get('rides', []) if r.get('name')}
    places = {'centre-island-dock': list(info['dock']['point'])}
    for place_id, name in (('centreville-ferris-wheel', 'Ferris Wheel'), ('centreville-carousel', 'Antique Carousel'),
                           ('centreville-coaster', 'Toronto Island Mine Coaster'), ('far-enough-farm', 'Far Enough Farm'),
                           ('centreville-maze', 'William Meany Maze')):
        if name in by_name:
            places[place_id] = centre(by_name[name]['points'])
    node = next((p for p in info.get('places', []) if p.get('name') == 'Centre Island Beach'), None)  # OSM node on the sand
    if node:
        places['centre-island-beach'] = list(node['point'])
    garden = next((p for p in info.get('places', []) if p.get('name') == "Franklin Children's Garden"), None)
    if garden:
        places['franklin-garden'] = list(garden['point'])
    return places
