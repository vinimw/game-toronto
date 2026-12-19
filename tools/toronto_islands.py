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
BOX = (4900, 2050, 9900, 4560)
# V10 (spec 0076): the Centre Island box of V8/V9 (the island dressing, rides and gardens) and the boxes of the two new destinations.
CENTRE_BOX = (6650, 3150, 7700, 4260)
HANLAN_BOX = (4900, 2450, 6650, 4560)
WARD_BOX = (7700, 2050, 9900, 4560)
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
    w, n, e, so = CENTRE_BOX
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
    land = land_ring(relations, ways, nodes, xz)
    extra = v9_layers(ways, relations, nodes, xz, near, closed)
    return {
        'rings': [outline, land] + islets(relations, ways, nodes, xz),
        'destinations': destinations(ways, relations, nodes, xz),
        'info': {
            **extra,
            'id': ISLAND_ID, 'name': ISLAND_NAME, 'osmRelation': ISLAND_RELATION, 'box': list(CENTRE_BOX),
            'dock': {'osmNode': DOCK_NODE, 'name': 'Centre Island Ferry Dock', 'point': xz(DOCK_NODE),
                     'building': {'osmId': DOCK_BUILDING, 'name': ways[DOCK_BUILDING]['tags'].get('name'), 'points': building}},
            'route': {'osmWay': ROUTE_WAY, 'osmRelations': list(ROUTE_RELATIONS), 'from': MAINLAND_STOP, 'to': DOCK_NODE,
                      'durationMin': 15, 'operator': tags.get('operator'), 'note': tags.get('note'), 'points': route},
            'outline': {'osmRelation': ISLAND_RELATION, 'points': len(outline)},
            'woods': woods, 'treeRows': rows, 'lawns': lawns,
            'south': {'osmRelation': SOUTH_RELATION, 'osmWays': [m['ref'] for m in relations[SOUTH_RELATION]['members'] if m['type'] == 'way'],
                      'note': "The land of Hanlan's Point, Gibraltar Point, Centre Island south of the lagoon and Ward's Island: one OSM outline (relation 1740345), whole since V10; the artificial cuts of V9 are gone."},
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
BEACH_RELATION = 1463388                  # "Manitou Beach", natural=beach: Centre Island's south shore sand


def land_ring(relations, ways, nodes, xz):
    """The land of the Toronto Islands south of the lagoon (Hanlan's Point to Ward's Island), as one closed ring from OSM relation 1740345."""
    members = [m['ref'] for m in relations[SOUTH_RELATION]['members'] if m['type'] == 'way' and m['role'] == 'outer']
    ring = _chain({w: [n for n in ways[w]['nodes'] if n in nodes] for w in members}, members)
    if ring[0] != ring[-1]:
        raise ValueError('The islands outline is not closed')
    return [xz(n) for n in ring]


# Closed islets of the Lake Ontario relation (inner rings) and of the archipelago relation inside the box: Algonquin, Snake, South,
# Olympic and Forestry Islands and the smaller ones. They are land (holes in the lake), walked only where a bridge reaches them.
ARCHIPELAGO_RELATION = 10705563
LAKE_RELATION = 1206310


def islets(relations, ways, nodes, xz):
    out, seen = [], set()
    w, n, e, s = BOX
    for rid in (ARCHIPELAGO_RELATION, LAKE_RELATION):
        for m in relations.get(rid, {}).get('members', []):
            way = ways.get(m['ref'])
            if m['type'] != 'way' or not way or m['ref'] in seen or way['nodes'][0] != way['nodes'][-1] or len(way['nodes']) < 4:
                continue
            if any(k not in nodes for k in way['nodes']):
                continue
            ring = [xz(k) for k in way['nodes']]
            cx, cz = sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)
            if w <= cx <= e and n <= cz <= s and m['ref'] != 0:
                seen.add(m['ref'])
                out.append(ring)
    return out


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
    return {'beaches': beaches, 'gardens': gardens, 'rides': rides, 'fences': fences, 'places': places, 'bridges': bridges, 'flags': flagpoles(nodes, xz, CENTRE_BOX), 'fountains': fountains(ways, nodes, xz, CENTRE_BOX), 'walks': walkways(ways, nodes, xz, CENTRE_BOX)}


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


def inland(point, ring):
    """A point of the land ring close to a dock: the nearest of a few rings of offsets that is on land (the dock itself is on the water)."""
    for r in range(8, 70, 6):
        for k in range(24):
            q = [point[0] + r * math.cos(k * math.pi / 12), point[1] + r * math.sin(k * math.pi / 12)]
            if point_in(q, ring):
                return [round(q[0], 1), round(q[1], 1)]
    return point


def destination_places(destinations, land):
    """Spec 0076 (V10): the docks and landmarks of Hanlan's Point and Ward's Island for the map and the discoveries."""
    places = {}
    for key, dest in destinations.items():
        places[key + '-dock'] = inland(dest['dock']['point'], land)
        for name, landmark in dest.get('landmarks', {}).items():
            if point_in(landmark['point'], land):
                places[name] = list(landmark['point'])
    by_name = {p['name']: p for d in destinations.values() for p in d['places']}
    for place_id, name in (('hanlans-point-statue', 'Ned Hanlan Statue'), ('wards-island-community', 'The Toronto Island Community')):
        if name in by_name:
            places[place_id] = list(by_name[name]['point'])
    for key, name in (('hanlans-point', 'Hanlan\'s Point Nude Beach'), ('wards-island', 'Wards Island Beach')):
        beach = next((b for b in destinations[key]['beaches'] if b.get('name') == name), None)
        if beach:
            xs, zs = [p[0] for p in beach['points']], [p[1] for p in beach['points']]
            places[key + '-beach'] = [round((min(xs) + max(xs)) / 2, 1), round((min(zs) + max(zs)) / 2, 1)]
    return places


# ---- Spec 0076 (V10): Hanlan's Point and Ward's Island ------------------------------------------------------------------
HANLAN = {'id': 'hanlans-point', 'name': "Hanlan's Point", 'box': HANLAN_BOX, 'routeWay': 33910090, 'dockNode': 56794382,
          'dockName': "Hanlan's Point Ferry Dock"}
WARD = {'id': 'wards-island', 'name': "Ward's Island", 'box': WARD_BOX, 'routeWay': 13538984, 'dockWay': 251286976,
        'dockName': "Ward's Island Ferry Dock"}
LANDMARK_NODES = {'gibraltar-point-lighthouse': 6685235427, 'toronto-harbour-light': 555139156}
LANDMARK_WAYS = {'gibraltar-point-lighthouse': 892934946, 'toronto-harbour-light': 878933152}


def _bounds(pts):
    return [min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts)]


def fountains(ways, nodes, xz, box):
    """Spec 0076: the decorative fountains (amenity=fountain, closed ways) of a box; the splash pad stays a ride."""
    w, n, e, s = box
    out = []
    for wid, way in sorted(ways.items()):
        t = way.get('tags', {})
        if t.get('amenity') != 'fountain' or t.get('fountain') == 'splash_pad' or t.get('playground'):
            continue
        pts = [xz(k) for k in way['nodes'] if k in nodes]
        if len(pts) < 4:
            continue
        cx, cz = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
        if w <= cx <= e and n <= cz <= s:
            out.append({'osmId': wid, 'centre': [round(cx, 2), round(cz, 2)],
                        'radius': round(max(math.hypot(p[0] - cx, p[1] - cz) for p in pts), 2)})
    return out


WALK_CLASSES = ('footway', 'pedestrian', 'path', 'service', 'cycleway', 'track', 'living_street', 'residential', 'unclassified', 'steps')


def walkways(ways, nodes, xz, box):
    """Spec 0076: the walkable lines (paths and streets) of a box, so a fence can leave a gap wherever one crosses it."""
    w, n, e, s = box
    out = []
    for wid, way in sorted(ways.items()):
        t = way.get('tags', {})
        if t.get('highway') not in WALK_CLASSES:
            continue
        pts = [xz(k) for k in way['nodes'] if k in nodes]
        if len(pts) >= 2 and any(w - 10 <= x <= e + 10 and n - 10 <= z <= s + 10 for x, z in pts):
            out.append({'osmId': wid, 'highway': t['highway'], 'points': pts})
    return out


def flagpoles(nodes, xz, box):
    """Spec 0076: the OSM flagpoles (man_made=flagpole) inside a box, with the tags that say which flag they fly."""
    w, n, e, s = box
    out = []
    for nid, node in sorted(nodes.items()):
        t = node.get('tags', {})
        if t.get('man_made') != 'flagpole':
            continue
        x, z = xz(nid)
        if w <= x <= e and n <= z <= s:
            out.append({'osmId': nid, 'point': [x, z], 'tags': {k: t[k] for k in ('flag:name', 'flag:type', 'subject', 'description') if k in t}})
    return out


def region_layers(ways, relations, nodes, xz, box):
    """What OSM maps inside a destination's box: woods, tree rows, lawns, beaches, gardens, fences, bridges and named places."""
    w, n, e, s = box
    near = lambda pts: any(w - 20 <= x <= e + 20 and n - 20 <= z <= s + 20 for x, z in pts)
    closed = lambda way: len(way['nodes']) >= 4 and way['nodes'][0] == way['nodes'][-1]
    woods, rows, lawns, beaches, gardens, fences, bridges, places, piers, sports = [], [], [], [], [], [], [], [], [], []
    for wid, way in sorted(ways.items()):
        t = way.get('tags', {})
        pts = [xz(k) for k in way['nodes'] if k in nodes]
        if len(pts) < 2 or not near(pts):
            continue
        if t.get('bridge') in ('yes', 'boardwalk') and t.get('highway') in ('footway', 'pedestrian', 'path', 'service', 'cycleway', 'track', 'living_street', 'residential', 'unclassified'):
            bridges.append({'osmId': wid, 'name': t.get('name'), 'highway': t['highway'], 'bridge': True, 'points': pts})
        if t.get('natural') in ('wood', 'scrub') and closed(way):
            woods.append({'osmId': wid, 'points': pts})
        elif t.get('natural') == 'tree_row':
            rows.append({'osmId': wid, 'points': pts})
        elif t.get('landuse') == 'grass' and closed(way):
            lawns.append({'osmId': wid, 'points': pts})
        elif t.get('natural') == 'beach' and closed(way):
            beaches.append({'osmId': wid, 'name': t.get('name'), 'points': pts})
        elif t.get('leisure') == 'garden' and closed(way):
            gardens.append({'osmId': wid, 'name': t.get('name'), 'points': pts})
        elif t.get('barrier') in ('fence', 'wall', 'hedge', 'gate'):
            fences.append({'osmId': wid, 'kind': t['barrier'], 'points': pts})
        elif t.get('man_made') == 'pier':
            piers.append({'osmId': wid, 'name': t.get('name'), 'points': pts})
        elif t.get('leisure') in ('pitch', 'court_area', 'playground') and closed(way):
            sports.append({'osmId': wid, 'name': t.get('name'), 'kind': t['leisure'], 'points': pts})
    for rid, rel in sorted(relations.items()):
        t = rel.get('tags', {})
        if t.get('natural') == 'beach':
            pieces = [[xz(k) for k in ways[m['ref']]['nodes'] if k in nodes] for m in rel['members'] if m['type'] == 'way' and m['role'] == 'outer' and m['ref'] in ways]
            ring = _join(pieces)
            if ring and near(ring) and ring[0] == ring[-1]:
                beaches.append({'osmId': rid, 'name': t.get('name'), 'points': ring, 'relation': True})
    for nid, node in sorted(nodes.items()):
        t = node.get('tags', {})
        if t.get('name') and (t.get('tourism') or t.get('historic') or t.get('man_made') in ('lighthouse', 'flagpole') or t.get('natural') in ('cape', 'beach')
                              or t.get('leisure') in ('pitch', 'park')):
            x, z = xz(nid)
            if w <= x <= e and n <= z <= s:
                places.append({'osmId': nid, 'name': t['name'], 'kind': t.get('tourism') or t.get('historic') or t.get('man_made') or t.get('natural') or t.get('leisure'),
                               'point': [x, z]})
    return {'woods': woods, 'treeRows': rows, 'lawns': lawns, 'beaches': beaches, 'gardens': gardens, 'fences': fences, 'bridges': bridges,
            'places': places, 'piers': piers, 'sports': sports, 'flags': flagpoles(nodes, xz, box), 'fountains': fountains(ways, nodes, xz, box), 'walks': walkways(ways, nodes, xz, box)}


def destination(spec, ways, relations, nodes, xz):
    route = [xz(k) for k in ways[spec['routeWay']]['nodes'] if k in nodes]
    if route[0][1] > route[-1][1]:
        route.reverse()                     # the mainland terminal first, the island dock last
    if 'dockNode' in spec:
        point = xz(spec['dockNode'])
        dock = {'osmNode': spec['dockNode'], 'name': spec['dockName'], 'point': point}
    else:
        way = ways[spec['dockWay']]
        pts = [xz(k) for k in way['nodes'] if k in nodes]
        point = [round(sum(p[0] for p in pts) / len(pts), 2), round(sum(p[1] for p in pts) / len(pts), 2)]
        dock = {'osmWay': spec['dockWay'], 'name': spec['dockName'], 'point': point}
    tags = ways[spec['routeWay']].get('tags', {})
    out = {'id': spec['id'], 'name': spec['name'], 'box': list(spec['box']), 'dock': dock,
           'route': {'osmWay': spec['routeWay'], 'from': MAINLAND_STOP, 'durationMin': 15, 'operator': tags.get('operator'), 'points': route},
           **region_layers(ways, relations, nodes, xz, spec['box'])}
    landmarks = {}
    for key, node_id in LANDMARK_NODES.items():
        if node_id in nodes and spec['box'][0] <= xz(node_id)[0] <= spec['box'][2] and spec['box'][1] <= xz(node_id)[1] <= spec['box'][3]:
            way = ways.get(LANDMARK_WAYS[key])
            landmarks[key] = {'osmNode': node_id, 'name': nodes[node_id].get('tags', {}).get('name'), 'point': xz(node_id),
                              'osmWay': LANDMARK_WAYS[key] if way else None,
                              'points': [xz(k) for k in way['nodes'] if k in nodes] if way else None}
    out['landmarks'] = landmarks
    return out


def destinations(ways, relations, nodes, xz):
    return {spec['id']: destination(spec, ways, relations, nodes, xz) for spec in (HANLAN, WARD)}
