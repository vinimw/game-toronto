#!/usr/bin/env python3
"""Spec 0089: choose the commercial buildings of the new map areas that get the Forest Hill Village shopfront treatment.

  python3 tools/select_street_shops.py

Reads the merged OSM archives exactly as the importer does and writes `tools/data/street-shops.json` (read by
tools/toronto_corridor.py) and `src/street-shops.js` (read by the game and the landmark generator). A building is chosen when
it stands in one of the WINDOWS (the commercial strips of the new areas (see WINDOWS)),
holds at least one named OSM shop node, is at most 5 storeys, at most 2600 m² and has a street edge of 4 m or more. `faces` are
the directions of the streets it fronts (nearest named street within 30 m; a second one on a corner).
"""
import json
import math
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import import_toronto_city as m  # noqa: E402
import toronto_corridor as tc  # noqa: E402

ROOT = m.ROOT
K = 111320 * math.cos(math.radians(43.65235))
# (name, west, north, east, south) in local metres.
# `max_nodes`: a building with more shops than that makes a model over the 900 KB budget (spec 0088's test).
WINDOWS = [('Davenport Rd and Dupont St', 4280, -2700, 5420, -2390, 6), ('Yonge St, Davisville to Heath St', 5400, -5500, 5620, -4900, 3),
           ('West of Bathurst St (Dufferin to Bathurst)', 2013, -5694, 3504, -2400, 3)]
# The west window is big: only the main commercial streets, the richest buildings first, up to this many each.
WEST_STREETS = {'St. Clair Avenue West': 25, 'Eglinton Avenue West': 20, 'Oakwood Avenue': 10}
# Spec 0094: the whole of Eglinton Ave (W and E), not just the west window: any building whose nearest named street is Eglinton and
# that stands within EGLINTON_REACH metres of its centreline, up to EGLINTON_MAX_NODES shops each, the richest first.
EGLINTON_REACH = 48
EGLINTON_MAX_NODES = 4
EGLINTON_CAP = 90
EGLINTON_AREAS = [(3504, 'Eglinton Ave W, Dufferin to Bathurst'), (5400, 'Eglinton Ave W, Bathurst to Yonge'), (1e9, 'Eglinton Ave, Yonge and east')]
# Left for a later round (same tool, more windows or a higher cap): Yonge St at Summerhill (5800, -3500, 5960, -3090), St Clair Ave W at
# Wychwood (3500, -3520, 3760, -3290), Eglinton Ave W at Forest Hill (3860, -5700, 4160, -5630) and the rest of the west window's streets.
# The models weigh about 250 KB each.
SHOP_AMENITY = ('bank', 'cafe', 'restaurant', 'fast_food', 'pharmacy', 'pub', 'bar', 'ice_cream')
ROADS = {'primary', 'secondary', 'tertiary', 'residential', 'unclassified'}
EXCLUDE = {'church', 'college', 'university', 'school', 'transportation', 'hospital', 'garage', 'garages', 'house', 'detached'}


def inpoly(p, r):
    hit = False
    for i in range(len(r)):
        (ax, az), (bx, bz) = r[i], r[i - 1]
        if (az > p[1]) != (bz > p[1]) and p[0] < (bx - ax) * (p[1] - az) / (bz - az) + ax:
            hit = not hit
    return hit


def seg_near(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / ((dx * dx + dz * dz) or 1)))
    q = (a[0] + dx * t, a[1] + dz * t)
    return math.hypot(p[0] - q[0], p[1] - q[1]), q


def main():
    under = [p for p in ((m.WEST_SOURCE, m.west_keep), (m.ANNEX_SOURCE, m.annex_keep), (m.FILL_SOURCE, m.fill_keep), m.MIDTOWN_SOURCE, (m.CHINATOWN_SOURCE, m.chinatown_keep),
                         (m.STCLAIR_SOURCE, m.stclair_keep), (m.CASA_LOMA_SOURCE, m.casa_loma_keep), (m.FOREST_HILL_SOURCE, m.forest_hill_keep))]
    wide, _, _ = m.merge_sources([m.SOURCE, m.CONTEXT_SOURCE, m.EAST_SOURCE, m.V4_SOURCE], under=under)
    nodes = {e['id']: e for e in wide['elements'] if e['type'] == 'node'}
    P = lambda nd: ((nd['lon'] + 79.465) * K, -(nd['lat'] - 43.65235) * 111320)
    shops = [(n['id'], P(n)) for n in nodes.values() if n.get('tags', {}).get('name') and (n['tags'].get('shop') or n['tags'].get('amenity') in SHOP_AMENITY)]
    roads = []
    for e in wide['elements']:
        t = e.get('tags', {})
        if e['type'] == 'way' and t.get('highway') in ROADS and t.get('name') and all(n in nodes for n in e['nodes']):
            roads.append((t['name'], [P(nodes[n]) for n in e['nodes']]))
    taken = {w for w, _ in tc.VILLAGE_SHOPS}
    # Buildings other specs already dress by hand (the Yonge facades of spec 0082) keep their own treatment.
    for f in ('yonge-frontages.js', 'midtown-facades.js'):
        taken |= {int(x) for x in re.findall(r'\b(\d{7,9})\b', (ROOT / 'src' / f).read_text())}
    # Landmarks drawn by hand (EC Toronto, Sake Bar Kushi, the libraries...) keep their own models.
    taken |= {l['outline'] for l in tc.LANDMARKS if isinstance(l.get('outline'), int) and not l['id'].startswith(('shop-', 'fhv-'))}
    eg = [line for name, line in roads if name.startswith('Eglinton Avenue')]
    out = []
    for e in wide['elements']:
        t = e.get('tags', {})
        if e['type'] != 'way' or not t.get('building') or e['id'] in taken or t['building'] in EXCLUDE or not all(n in nodes for n in e['nodes']):
            continue
        levels = t.get('building:levels')
        if levels and levels.isdigit() and int(levels) > 5:
            continue
        ring = [P(nodes[n]) for n in e['nodes']]
        c = (sum(p[0] for p in ring[:-1]) / (len(ring) - 1), sum(p[1] for p in ring[:-1]) / (len(ring) - 1))
        window = next((w for w in WINDOWS if w[1] <= c[0] <= w[3] and w[2] <= c[1] <= w[4]), None)
        on_eg = bool(eg) and min(seg_near(c, a, b)[0] for line in eg for a, b in zip(line, line[1:])) <= EGLINTON_REACH
        if not window and not on_eg:
            continue
        if not window:
            window = (next(n for x, n in EGLINTON_AREAS if c[0] < x), 0, 0, 0, 0, EGLINTON_MAX_NODES)
        area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))) / 2
        inside = sorted(i for i, p in shops if inpoly(p, ring))
        if not inside or len(inside) > window[5] or area > 2600 or max(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(ring, ring[1:])) < 4:
            continue
        near = []
        for name, line in roads:
            d, q = min((seg_near(c, a, b) for a, b in zip(line, line[1:])), key=lambda r: r[0])
            if d <= 30 + math.sqrt(area) / 2:
                near.append((d, name, q))
        near.sort()
        faces, names = [], []
        for d, name, q in near:
            v = (q[0] - c[0], q[1] - c[1]); l = math.hypot(*v) or 1; v = (round(v[0] / l, 2), round(v[1] / l, 2))
            if name not in names and all(v[0] * f[0] + v[1] * f[1] < .6 for f in faces):
                faces.append(v); names.append(name)
            if len(faces) == 2:
                break
        if not faces:
            continue
        if on_eg and not names[0].startswith('Eglinton Avenue'):
            if window[0].startswith('Eglinton'):
                continue
        out.append({'osmId': e['id'], 'faces': [list(f) for f in faces], 'nodes': inside, 'street': names[0], 'area': window[0]})
    keep = []
    # Eglinton first (spec 0094): its buildings leave the west window's capped group and take the corridor's own cap.
    egl = sorted((x for x in out if x['street'].startswith('Eglinton Avenue') and (x['area'].startswith('Eglinton') or x['area'].startswith('West'))),
                 key=lambda y: (-len(y['nodes']), y['osmId']))[:EGLINTON_CAP]
    out = [x for x in out if not x['street'].startswith('Eglinton Avenue')]
    keep = list(egl)
    for w in WINDOWS:
        group = [x for x in out if x['area'] == w[0]]
        if w[0].startswith('West'):
            group = [x for x in group if x['street'] in WEST_STREETS]
            group = [x for street, cap in WEST_STREETS.items()
                     for x in sorted((y for y in group if y['street'] == street), key=lambda y: (-len(y['nodes']), y['osmId']))[:cap]]
        keep += group
    out = keep
    out.sort(key=lambda s: s['osmId'])
    (ROOT / 'tools' / 'data' / 'street-shops.json').write_text(json.dumps(out, indent=0))
    rows = ',\n'.join(f"  {{osmId:{s['osmId']},faces:{json.dumps(s['faces'], separators=(',', ':'))},nodes:{json.dumps(s['nodes'], separators=(',', ':'))},street:{json.dumps(s['street'])},area:{json.dumps(s['area'])}}}" for s in out)
    (ROOT / 'src' / 'street-shops.js').write_text('// Generated by tools/select_street_shops.py (docs/specs/0089): the commercial buildings of the Annex, Yorkville, Davenport/Dupont, Yonge St and\n'
                                                 '// Eglinton W that get the Forest Hill Village shopfront treatment. Do not edit by hand. `faces` are the street directions each building looks to.\n'
                                                 f'export const STREET_SHOPS=[\n{rows},\n];\n')
    print(len(out), 'buildings;', sum(len(s['nodes']) for s in out), 'shop nodes')
    import collections
    print(collections.Counter(s['area'] for s in out))


if __name__ == '__main__':
    main()
