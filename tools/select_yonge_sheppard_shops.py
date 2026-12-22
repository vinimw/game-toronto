"""Spec 0109: the storefront buildings around Yonge St and Sheppard Ave, used by tools/select_street_shops.py.

Here a building's street walls are worked out from its outline (`fronts`, world metres) and every shop is given one of them (`units`),
because the complexes of North York Centre have shops on several sides. Two kinds of building:
- a small one (at most 3 storeys): its whole front is shops, as in Forest Hill Village;
- a podium (toronto_corridor.YONGE_SHEPPARD_PODIUMS): shops with plain glazing between them, under towers drawn by the generic pipeline.
A shop that does not fit its wall goes to the building's next nearest wall. Restaurants come first; one left without a storefront is upstairs
(`upper`: a sign on the storey above, as on much of Yonge St here), and the other shops left over are inside the mall, with no sign.
"""
import math

MAIN = ('Yonge Street', 'Sheppard Avenue East', 'Sheppard Avenue West')
KINDS = {'retail', 'commercial', 'yes', 'office', 'garage', 'construction'}
# Not storefronts: the station and its entrances, the TTC service building, STO Express kiosk, the plaza's roofless corner, a police station.
SKIP = {34040600, 665406489, 665447227, 226326744, 202623231, 161007610, 97180148, 1328434914, 112268328, 67134048}
MAX_UNITS, MAX_UPPER = 20, 12
PITCH, PITCH_PODIUM = 3.45, 4.3   # least width of a unit, metres
FOOD = {'cafe', 'restaurant', 'fast_food', 'pub', 'bar', 'ice_cream'}
# 5160 Yonge St holds the Novotel's shops too.
ADOPT = {97180148: 31443988}

# Revisão 1: the two blocks that hold a memory (src/shop-looks.js) are laid out by hand. `cuts`: metres along the front where a shop ends and the
# next begins; `None`: a shop with no known name. Yonge St by its house numbers (Pita Lite is 4912, in the brick building; Woorijip shares 4918,
# so it is a hanging sign); Spring Garden Ave from 39 to 63, one straight front over the garage's shallow bays.
LAYOUTS = {
    665169298: {'units': [[13374680248, 4506946762], []], 'cuts': [[.4, 5.8, 11.47], None]},
    665169297: {'units': [[-110059], []]},
    # Yonge Sheppard Centre: only two of its walls. Five Guys (118A) fills the corner beside Omni Palace; Bonjuk (119) stands north of Omni Palace.
    111776347: {'patch': {1: ([-110046, 6680640253], [.4, 9.8, 19.26]), 5: ([6680640252, -110045, -110048], [.4, 10, 14.7, 19.35])}},
    661193601: {'units': [[-110063, -110061], []], 'upper': [-110062], 'cuts': [[.4, 5.85, 11.25], None]},
    661193593: {'fronts': [[4419.42, -12488.36, 4459.78, -12500.38]], 'units': [[13785750401, -110013, None, 13785744103, 13785744102]],
                'cuts': [[.4, 8.6, 20.2, 25.6, 31.2, 41.7]]},
}


def simple_ring(ring, tolerance=.25):
    """The closed ring without the vertices that lie on a straight wall."""
    pts, changed = ring[:-1], True
    while changed and len(pts) > 4:
        changed = False
        for i, p in enumerate(pts):
            a, b = pts[i - 1], pts[(i + 1) % len(pts)]
            length = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
            if abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / length < tolerance and (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1]) > 0:
                pts = pts[:i] + pts[i + 1:]
                changed = True
                break
    return pts


def near_point(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / ((dx * dx + dz * dz) or 1)))
    q = (a[0] + dx * t, a[1] + dz * t)
    return math.hypot(p[0] - q[0], p[1] - q[1]), q


def storefronts(elements, P, heights, tc, services, inside):
    """Rows for street-shops.json. `P(node)` gives local metres; `services` are (id, point, tags) of the shops and services."""
    w, n, e, s = tc.YONGE_SHEPPARD_BOX
    nodes = {x['id']: x for x in elements if x['type'] == 'node'}
    streets, buildings = [], []
    for way in elements:
        tags = way.get('tags', {})
        if way['type'] != 'way' or not (tags.get('building') or tags.get('highway')) or any(i not in nodes for i in way['nodes']):
            continue
        line = [P(nodes[i]) for i in way['nodes']]
        if not (w - 50 <= line[0][0] <= e + 50 and n - 50 <= line[0][1] <= s + 50):
            continue
        if tags.get('building') and not tags.get('min_height') and len(line) > 3:
            buildings.append((way['id'], tags, line))
        elif tags.get('name') and tags.get('highway') in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified'):
            streets.append((tags['name'], line))

    def street_at(mid, normal, reach):
        """The nearest named street this wall looks to: (distance, name)."""
        best = None
        for name, line in streets:
            for a, b in zip(line, line[1:]):
                if min(a[0], b[0]) > mid[0] + reach or max(a[0], b[0]) < mid[0] - reach or min(a[1], b[1]) > mid[1] + reach or max(a[1], b[1]) < mid[1] - reach:
                    continue
                d, q = near_point(mid, a, b)
                if d <= reach and (best is None or d < best[0]) and ((q[0] - mid[0]) * normal[0] + (q[1] - mid[1]) * normal[1]) / (d or 1) > .75:
                    best = (d, name)
        return best
    here = [x for x in services if w <= x[1][0] <= e and n <= x[1][1] <= s]
    homes = {}
    chosen = {b[0]: b for b in buildings}
    for sid, p, tags in here:
        home = next((b[0] for b in buildings if abs(b[2][0][0] - p[0]) < 250 and inside(p, b[2])), None)
        if home is None:  # a shop mapped on the sidewalk belongs to the wall beside it
            near = min(((min(near_point(p, a, b)[0] for a, b in zip(l, l[1:])), i) for i, t, l in buildings if t['building'] in KINDS or i in tc.YONGE_SHEPPARD_PODIUMS), default=(99, None))
            home = near[1] if near[0] < 8 else None
        home = ADOPT.get(home, home)
        if home:
            homes.setdefault(home, []).append((sid, p, tags))
    out = []
    for wid, tags, line in buildings:
        podium = tc.YONGE_SHEPPARD_PODIUMS.get(wid)
        shops = homes.get(wid, [])
        c = (sum(p[0] for p in line[:-1]) / (len(line) - 1), sum(p[1] for p in line[:-1]) / (len(line) - 1))
        if wid in SKIP or not (w <= c[0] <= e and n <= c[1] <= s) or not podium and tags['building'] not in KINDS:
            continue
        height = (heights(line) or {}).get('height')
        levels = podium[0] if podium else int(tags['building:levels']) if tags.get('building:levels', '').isdigit() else 1 if not height or height < 5.2 else 2 if height < 9.4 else 3
        if not podium and (levels > 3 or tc.polygon_area(line) > 2600):
            continue
        ring = simple_ring(line)
        turn = 1 if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) > 0 else -1
        walls = []
        for i, a in enumerate(ring):
            b = ring[(i + 1) % len(ring)]
            length = math.hypot(b[0] - a[0], b[1] - a[1])
            if length < (5 if podium else 3.6):
                continue
            d = ((b[0] - a[0]) / length, (b[1] - a[1]) / length)
            normal = (d[1] * turn, -d[0] * turn)
            mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            street = street_at(mid, normal, 48 if podium else 34)
            blocked = any(inside((mid[0] + normal[0] * k, mid[1] + normal[1] * k), o[2]) for k in (1.5, 5) for o in buildings if abs(o[2][0][0] - mid[0]) < 200 and abs(o[2][0][1] - mid[1]) < 200 and o[1]['building'] != 'roof')
            if street and not blocked:
                walls.append({'a': a, 'b': b, 'length': length, 'street': street[1], 'distance': street[0], 'main': street[1] in MAIN, 'units': []})
        if not walls:
            continue
        walls.sort(key=lambda f: (not f['main'], f['distance'] - min(f['length'], 20) * .5))
        if not podium:
            same = [f for f in walls[1:] if f['street'] == walls[0]['street'] and f['distance'] < walls[0]['distance'] + 6][:3]
            walls = walls[:1] + same + [f for f in walls[1:] if f['street'] != walls[0]['street']][:1]
            if not shops and (not walls[0]['main'] or walls[0]['distance'] > 26 or tags['building'] in ('yes', 'office', 'garage', 'construction')):
                continue
        pitch = PITCH_PODIUM if podium else PITCH
        room = [max(1, int((f['length'] - .8) / pitch)) for f in walls]
        rank = lambda x: (x[2].get('amenity') not in FOOD, not (x[2].get('shop') or x[2].get('amenity')), min(near_point(x[1], f['a'], f['b'])[0] for f in walls), x[0])
        upper = []
        for sid, p, t in sorted(shops, key=rank):
            order = sorted(range(len(walls)), key=lambda i: near_point(p, walls[i]['a'], walls[i]['b'])[0] + (0 if walls[i]['main'] or podium else 25))
            if not podium:
                order.sort(key=lambda i: walls[i]['street'] != walls[0]['street'])
            i = next((i for i in order if len(walls[i]['units']) < room[i]), None) if sum(len(f['units']) for f in walls) < MAX_UNITS else None
            if i is not None:
                walls[i]['units'].append(sid)
            elif levels > 1 and t.get('amenity') in FOOD and len(upper) < (MAX_UPPER if podium else 1):
                upper.append(sid)
        out.append({'osmId': wid, 'faces': [], 'nodes': sorted([x for f in walls for x in f['units']] + upper),
                    'fronts': [[round(v, 2) for v in (*f['a'], *f['b'])] for f in walls], 'units': [f['units'] for f in walls], 'turn': turn,
                    **({'podium': podium[1]} if podium else {}), **({'upper': upper} if upper else {}), 'levels': levels, 'street': walls[0]['street'], 'area': 'Yonge St and Sheppard Ave (North York Centre)',
                    'dropped': len(shops) - sum(len(f['units']) for f in walls) - len(upper)})
    for row in out:
        layout = LAYOUTS.get(row['osmId'], {})
        if 'patch' in layout:  # `{front: (shops, cuts)}`: the other walls stay as they were filled
            row['cuts'] = [None] * len(row['fronts'])
            for i, (units, cuts) in layout['patch'].items():
                row['units'][i], row['cuts'][i] = units, cuts
        else:
            row.update(layout)
        row['nodes'] = sorted([x for f in row['units'] for x in f if x is not None] + row.get('upper', []))
    return out
