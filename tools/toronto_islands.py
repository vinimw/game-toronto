"""V8 Toronto Islands of the Toronto scene (docs/specs/0074): Centre Island's ferry dock and the
first part of its park, plus the ferry route from the mainland terminal.

Used by tools/import_toronto_city.py (`waterfront_stage`). Its own archive
(tools/data/toronto-islands.osm-source.json.gz, tools/fetch_toronto_islands.py) is read only for
the island sectors and data/toronto-waterfront.json (`islands`, `island`). Same local frame and
200 m grid as the rest of the scene; the lake's polygon gets the island as a hole.
"""
from __future__ import annotations

from toronto_corridor import point_in, sector_bounds

# Playable area in local metres (w, n, e, s): the north tip of Centre Island, from the ferry dock
# (6974, 3326) south to Avenue of the Islands, The Mall and the Lagoon Theatre.
BOX = (6650, 3150, 7350, 3700)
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
    return {
        'rings': [outline],
        'info': {
            'id': ISLAND_ID, 'name': ISLAND_NAME, 'osmRelation': ISLAND_RELATION, 'box': list(BOX),
            'dock': {'osmNode': DOCK_NODE, 'name': 'Centre Island Ferry Dock', 'point': xz(DOCK_NODE),
                     'building': {'osmId': DOCK_BUILDING, 'name': ways[DOCK_BUILDING]['tags'].get('name'), 'points': building}},
            'route': {'osmWay': ROUTE_WAY, 'osmRelations': list(ROUTE_RELATIONS), 'from': MAINLAND_STOP, 'to': DOCK_NODE,
                      'durationMin': 15, 'operator': tags.get('operator'), 'note': tags.get('note'), 'points': route},
            'outline': {'osmRelation': ISLAND_RELATION, 'points': len(outline)},
            'woods': woods, 'treeRows': rows, 'lawns': lawns,
        },
    }


def land_sectors(ring):
    """Sectors of the box with some land inside the island outline."""
    out = set()
    w, n, e, s = BOX
    for col in range(int(w // 200), int((e - 1) // 200) + 1):
        for row in range(int(n // 200), int((s - 1) // 200) + 1):
            b = sector_bounds(f'toronto:{col}:{row}')
            samples = [(b[0] + 5 + 10 * i, b[1] + 5 + 10 * j) for i in range(20) for j in range(20)]
            if sum(point_in(p, ring) and w <= p[0] <= e and n <= p[1] <= s for p in samples) >= 8:
                out.add(f'toronto:{col}:{row}')
    return out
