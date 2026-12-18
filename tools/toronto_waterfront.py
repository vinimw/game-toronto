"""V6 waterfront of the Toronto scene (docs/specs/0068): Queens Quay West from York St to the
Toronto Music Garden, and Lake Ontario.

Used by tools/import_toronto_city.py. Its own archives (tools/data/toronto-waterfront*) are read
only for the waterfront sectors and data/toronto-waterfront.json, so the approved sectors do not
change. Same local frame and 200 m grid as the rest of the scene.
"""
from __future__ import annotations

import math

from toronto_corridor import Grid, point_in, ring_bounds, sector_bounds
import toronto_harbour

# Lake Ontario's shore in the harbour: one OSM way (a member of relation 1206310) that already
# follows every slip.
SHORE_WAY = 22952597
# Water surface, metres above CGVD2013: the value the HRDEM holds over the whole harbour.
WATER_LEVEL_M = 75.0
# The V6 play area in local metres (w, n, e, s): Music Garden to York St, Queens Quay to the shore.
BOX = (5500, 1400, 7000, 1800)
# Spec 0073 (V7): Love Park, Harbour Square and the Jack Layton Ferry Terminal, east of York St
# (x 6780 to 7400) from the Gardiner's old ramp site (z 1100) down to the shore (z 1600).
BOX_V7 = (6780, 1100, 7400, 1600)
BOXES = (BOX, BOX_V7)
inside = lambda p, box: box[0] <= p[0] <= box[2] and box[1] <= p[1] <= box[3]
in_play_area = lambda p: any(inside(p, b) for b in BOXES)
WAVEDECKS = {798912556: ('simcoe', 'Simcoe WaveDeck'), 683024654: ('spadina', 'Spadina WaveDeck')}
# The Rees WaveDeck is mapped only as its footway; the deck area is between it and the slip.
REES_WAY = 407154122
# Harbourfront piers open to the public (walkable). The other piers are private marina docks.
PUBLIC_PIERS = {1456026406: 'West Pier', 1456026407: 'East Pier'}
# Drawn by the waterfront module, not by the generic building pipeline.
LANDMARK_BUILDINGS = {146040703: 'harbourfront-main', 35893777: 'power-plant'}
# Walk ways that are a deck surface (drawn and walked by the waterfront module).
DECK_WAYS = {179154975, REES_WAY, 798912556, 683024654}
HTO_PARKS = {24590127: 'hto', 24590130: 'hto-west'}
HTO_BEACH = 189306980
MUSIC_GARDEN = 24590240
# Surface parking that is the future Rees Street Park site (318 Queens Quay W): still a car park.
REES_LOT = 24590104


def water_polygon(shore):
    """The lake south of the shore way, closed far to the south (beyond the far plane)."""
    far = 7000
    return shore + [[shore[-1][0] + 2000, shore[-1][1]], [shore[-1][0] + 2000, far], [shore[0][0] - 2000, far], [shore[0][0] - 2000, shore[0][1]]]


def land_sectors(water):
    """Sectors of the V6 box with some land."""
    out = set()
    for w, n, e, s in BOXES:
        for col in range(int(w // 200), int((e - 1) // 200) + 1):
            for row in range(int(n // 200), int((s - 1) // 200) + 1):
                b = sector_bounds(f'toronto:{col}:{row}')
                samples = [(b[0] + 5 + 10 * i, b[1] + 5 + 10 * j) for i in range(20) for j in range(20)]
                if sum(not point_in(p, water) for p in samples) >= 8:
                    out.add(f'toronto:{col}:{row}')
    return out


def centroid(ring):
    pts = ring[:-1] if ring[0] == ring[-1] else ring
    return [round(sum(p[0] for p in pts) / len(pts), 2), round(sum(p[1] for p in pts) / len(pts), 2)]


SPANS = (('Spadina Avenue bridge', (22689354, 22689358, 22689356, 340033783, 42967270, 42967271)),
         ('Blue Jays Way bridge', (5686845, 1447179170, 76536192, 76536193)))
SPAN_HALF = {'primary': 8, 'tertiary': 6, 'footway': 2.5}


def layer(raw, project):
    """data/toronto-waterfront.json: everything the waterfront module draws or walks, from OSM."""
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    ways = {e['id']: e for e in raw['elements'] if e['type'] == 'way'}
    pts = lambda w: [[round(v, 2) for v in project(nodes[n]['lat'], nodes[n]['lon'])] for n in w['nodes'] if n in nodes]
    closed = lambda w: len(w['nodes']) >= 4 and w['nodes'][0] == w['nodes'][-1]
    x0, z0, x1, z1 = 5100, 1000, 7700, 2150
    near = lambda p: any(x0 <= x <= x1 and z0 <= z <= z1 for x, z in p)
    shore = pts(ways[SHORE_WAY])
    if shore[0][0] > shore[-1][0]:
        shore.reverse()
    out = {'shore': shore, 'waterLevelMeters': WATER_LEVEL_M, 'water': water_polygon(shore),
           'drives': [], 'junctions': [], 'tracks': [], 'lawns': [], 'boards': [], 'decks': [], 'piers': [], 'parks': [], 'beaches': [], 'gardens': [], 'paths': [],
           'cycleways': [], 'platforms': [], 'lots': [], 'buildings': [], 'chimneys': [], 'gardiner': [], 'ramps': [], 'spans': [], 'marinas': [], 'walls': []}
    # Bridges over the rail corridor's cutting: the OSM bridge ways of each, with half widths.
    for name, ids in SPANS:
        deck = [{'osmId': i, 'points': pts(ways[i]), 'half': SPAN_HALF.get(ways[i]['tags'].get('highway'), 4)} for i in ids if i in ways]
        if deck:
            out['spans'].append({'name': name, 'ways': deck})
    # The whole expressway of the map, not only the waterfront box: a deck cut at the box would end in
    # mid-air. Bridges are the raised deck; the rest of the ramps run on the ground to their street.
    for wid, way in sorted(ways.items()):
        tags = way.get('tags', {})
        highway, p = tags.get('highway'), pts(way)
        if highway not in ('motorway', 'motorway_link') or len(p) < 2 or tags.get('tunnel') not in (None, 'no'):
            continue
        out['gardiner' if tags.get('bridge') not in (None, 'no') else 'ramps'].append(
            {'osmId': wid, **({'name': tags['name']} if tags.get('name') else {}), 'link': highway.endswith('link'),
             'lanes': int(str(tags.get('lanes', '1')).split(';')[0]), 'layer': tags.get('layer'), 'points': p,
             'ends': [way['nodes'][0], way['nodes'][-1]]})
    for wid, way in sorted(ways.items()):
        tags = way.get('tags', {})
        p = pts(way)
        if len(p) < 2 or not near(p):
            continue
        item = {'osmId': wid, **({'name': tags['name']} if tags.get('name') else {})}
        highway = tags.get('highway')
        if highway in ('motorway', 'motorway_link'):
            continue
        elif wid in WAVEDECKS:
            out['decks'].append({**item, 'id': WAVEDECKS[wid][0], 'name': WAVEDECKS[wid][1], 'points': p})
        elif wid == REES_WAY:
            out['decks'].append({**item, 'id': 'rees', 'name': 'Rees WaveDeck', 'line': True, 'points': p})
        elif tags.get('man_made') == 'pier':
            entry = {**item, 'points': p, 'closed': closed(way), 'floating': tags.get('floating') == 'yes', 'walkable': wid in PUBLIC_PIERS}
            if wid in PUBLIC_PIERS:
                entry['name'] = PUBLIC_PIERS[wid]
            out['piers'].append(entry)
        elif wid in LANDMARK_BUILDINGS:
            out['buildings'].append({**item, 'id': LANDMARK_BUILDINGS[wid], 'points': p})
        elif wid == HTO_BEACH:
            out['beaches'].append({**item, 'points': p})
        elif wid in HTO_PARKS or wid == MUSIC_GARDEN:
            out['parks'].append({**item, 'id': HTO_PARKS.get(wid, 'music-garden'), 'points': p})
        elif tags.get('leisure') == 'garden' and closed(way) and near(p):
            out['gardens'].append({**item, 'points': p, 'surface': tags.get('surface')})
        elif tags.get('leisure') == 'marina' and closed(way):
            out['marinas'].append({**item, 'points': p})
        elif tags.get('landuse') == 'grass' and closed(way) and 5900 <= p[0][0] <= 6300 and 1500 <= p[0][1] <= 1720:
            out['lawns'].append({**item, 'points': p})  # HTO Park's grassy knolls
        elif wid == REES_LOT:
            out['lots'].append({**item, 'points': p, 'note': 'Surface parking; future Rees Street Park, not built (checked 2026-12-17).'})
        elif tags.get('name') == 'Queens Quay West' and highway in ('primary', 'secondary', 'tertiary'):
            out['drives'].append({**item, 'oneway': tags.get('oneway') == 'yes', 'points': p})
        elif tags.get('railway') == 'tram' and tags.get('tunnel') in (None, 'no'):
            if any(5300 <= x <= 7300 and 1150 <= z <= 1900 for x, z in p):
                out['tracks'].append({**item, 'points': p})
        elif highway == 'cycleway' and tags.get('tunnel') in (None, 'no'):
            out['cycleways'].append({**item, 'bridge': tags.get('bridge') == 'yes', 'points': p})
        elif tags.get('public_transport') == 'platform' or tags.get('railway') == 'platform':
            if tags.get('tunnel') in (None, 'no') and not str(tags.get('layer', '0')).startswith('-'):
                out['platforms'].append({**item, 'points': p, 'closed': closed(way)})
        elif tags.get('barrier') in ('retaining_wall', 'wall', 'fence', 'handrail', 'guard_rail') and tags.get('layer', '0') == '0':
            if any(5500 <= x <= 7000 and 1450 <= z <= 1800 or inside((x, z), BOX_V7) for x, z in p):
                out['walls'].append({**item, 'barrier': tags['barrier'], 'points': p})
        elif highway in ('footway', 'path', 'pedestrian', 'steps') and wid not in DECK_WAYS:
            if any(5500 <= x <= 7000 and 1450 <= z <= 1800 or inside((x, z), BOX_V7) for x, z in p):
                out['paths'].append({**item, 'highway': highway, 'surface': tags.get('surface'), 'area': closed(way) and tags.get('area') == 'yes', 'bridge': tags.get('bridge') == 'yes', 'points': p,
                                     **({'crossing': True} if tags.get('footway') == 'crossing' else {})})
    # Where another street meets Queens Quay: the shared OSM nodes (the asphalt of the junction).
    streets = ('primary', 'secondary', 'tertiary', 'residential', 'unclassified')
    quay = {n for way in ways.values() if way.get('tags', {}).get('name') == 'Queens Quay West' and way['tags'].get('highway') in streets
            for n in way['nodes']}
    other = {n for way in ways.values() if way.get('tags', {}).get('highway') in streets
             and way['tags'].get('name') != 'Queens Quay West' and way['tags'].get('tunnel') in (None, 'no') for n in way['nodes']}
    for n in sorted(quay & other):
        x, z = project(nodes[n]['lat'], nodes[n]['lon'])
        if near([[x, z]]):
            out['junctions'].append([round(x, 2), round(z, 2)])
    for n in raw['elements']:
        if n['type'] == 'node' and n.get('tags', {}).get('man_made') == 'chimney':
            x, z = project(n['lat'], n['lon'])
            if 6400 <= x <= 6800 and 1450 <= z <= 1650:
                out['chimneys'].append({'osmId': n['id'], 'x': round(x, 2), 'z': round(z, 2)})
    # The six movements of the Music Garden, from the garden's own mapped boards ("1 Prelude" … "6 Gigue").
    for n in raw['elements']:
        name = n.get('tags', {}).get('name', '')
        if n['type'] == 'node' and n.get('tags', {}).get('tourism') == 'information' and name[:1] in '123456' and name[1:2] == ' ':
            x, z = project(n['lat'], n['lon'])
            if 5540 <= x <= 5830 and 1650 <= z <= 1760:
                out['boards'].append({'osmId': n['id'], 'name': name[2:], 'number': int(name[0]), 'x': round(x, 2), 'z': round(z, 2)})
    out['boards'].sort(key=lambda b: b['number'])
    out['harbour'] = toronto_harbour.layer(raw, project, out['water'])
    out['harbour']['squarePark'] = next(pts(w) for w in ways.values() if w['id'] == 34720944)
    out['places'] = places(out)
    return out


def places(out):
    """Discovery points (spec 0072): a mapped footway point on dry land nearest each place."""
    water = out['water']
    candidates = [p for path in out['paths'] if path['highway'] != 'steps' for p in path['points'] if not point_in(p, water)]
    nearest = lambda q: min(candidates, key=lambda p: math.hypot(p[0] - q[0], p[1] - q[1]))
    main = next(b for b in out['buildings'] if b['id'] == 'harbourfront-main')
    c = centroid(main['points'])
    south = [c[0], max(p[1] for p in main['points']) + 6]
    beach = centroid(out['beaches'][0]['points'])
    garden = centroid(next(p for p in out['parks'] if p['id'] == 'music-garden')['points'])
    love = out['harbour']['lovePark']['pond']['centre']
    square = centroid(out['harbour']['squarePark'])
    terminal = out['harbour']['ferry']['entrance'] or out['harbour']['ferry']['stops'][0]['point']
    return {'harbourfront-centre': nearest(south), 'hto-park': nearest([beach[0], beach[1] - 8]), 'toronto-music-garden': nearest(garden),
            'love-park': nearest([love[0], love[1] + 10]), 'harbour-square': nearest(square), 'jack-layton-ferry-terminal': nearest(terminal)}
