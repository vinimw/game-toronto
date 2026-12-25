#!/usr/bin/env python3
"""Spec 0089: choose the commercial buildings of the new map areas that get the Forest Hill Village shopfront treatment.

  python3 tools/select_street_shops.py

Reads the merged OSM archives exactly as the importer does and writes `tools/data/street-shops.json` (read by
tools/toronto_corridor.py) and `src/street-shops.js` (read by the game and the landmark generator). A building is chosen when
it stands in one of the WINDOWS (the commercial strips of the new areas (see WINDOWS)),
holds at least one named OSM shop node, is at most 5 storeys, at most 2600 m² and has a street edge of 4 m or more. `faces` are
the directions of the streets it fronts (nearest named street within 30 m; a second one on a corner).
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import import_toronto_city as m  # noqa: E402
import toronto_corridor as tc  # noqa: E402
from select_yonge_sheppard_shops import storefronts  # noqa: E402  (spec 0109)
import yonge_kream_block  # noqa: E402  (spec 0127)

ROOT = m.ROOT
K = 111320 * math.cos(math.radians(43.65235))
# (name, west, north, east, south) in local metres.
# `max_nodes`: a building with more shops than that makes a model over the 900 KB budget (spec 0088's test).
WINDOWS = [('Davenport Rd and Dupont St', 4280, -2700, 5420, -2390, 6), ('Yonge St, Davisville to Heath St', 5400, -5500, 5620, -4900, 3),
           ('West of Bathurst St (Dufferin to Bathurst)', 2013, -5694, 3504, -2400, 3),
           ('South of Bloor St W (Lansdowne to Spadina)', 1369, -420, 5155, 1709, 3),
           ('Broadview Ave and Danforth Ave (Riverdale)', 8200, -3000, 9200, -1600, 4),  # spec 0114
           ('Downtown east of Bay St (Yonge, Dundas, Bloor)', 6400, -3000, 8200, 790, 3),  # Spec 0119
           ('Exhibition Place, Fort York and Bathurst Quay', 2800, 1600, 5640, 2300, 3)]  # Spec 0133
# Spec 0095 (revisão 2): the whole of Eglinton Ave W, Dufferin St to Yonge St, is the finished avenue: every building that fronts it with a
# named shop gets the style (no cap), up to 6 shops a building (the Davenport limit). It wins over the windows above.
EGLINTON = ('Eglinton Ave W, Dufferin St to Yonge St', 1990, None, 5371, None, 6)
# Spec 0096: and on east along Eglinton Ave E, Yonge St to Bayview Ave.
EGLINTON_EAST = ('Eglinton Ave E, Yonge St to Bayview Ave', 5371, None, 7330, None, 6)
EGLINTON_WINDOWS = (EGLINTON, EGLINTON_EAST)
EGLINTON_STREETS = {'Eglinton Avenue West', 'Eglinton Avenue East'}
# Spec 0098: no building on the avenue keeps the old flat shopfront. Corner buildings whose nearest street is the cross street count (their
# shops stand on Eglinton, `corner`), and so do the shop buildings OSM maps without a named shop: the sign takes the building's own shop name,
# or stays blank. Up to 12 shops and 6 storeys; the size cap is for the older windows only.
EGLINTON_MAX_NODES, EGLINTON_LEVELS, EGLINTON_REACH = 12, 6, 35
SHOP_BUILDINGS = {'retail', 'commercial', 'yes'}
# Not shops: 53 Division (police), Mount Pleasant station, 2210 Yonge St (Canada Square, src/midtown-facades.js), the office block at Yonge St.
EGLINTON_SKIP = {25669997, 836633805, 1395034222, 34228021}
DOWNTOWN_SKIP = {779981247}  # spec 0119: Yonge/Queen NE corner: its modelled frontage covered Queen Station's door
# Corner apartment and office buildings count only with a real shop inside and a known height (a tower must not become a two-storey shop);
# storeys the game gives an untagged one.
EGLINTON_BLOCKS, EGLINTON_KNOWN_LEVELS = {'apartments', 'office'}, {1057795533: 4}
EGLINTON_AMENITY = {'dentist', 'clinic', 'doctors', 'veterinary', 'pharmacy', 'bank', 'post_office', 'dry_cleaning', 'optometrist'}
# Spec 0099: St Clair Ave, Dufferin St to its loop east of Yonge St, on the same terms.
ST_CLAIR = ('St Clair Ave, Dufferin St to Yonge St', 1990, None, 5940, None, 6)
ST_CLAIR_STREETS = {'St. Clair Avenue West', 'St. Clair Avenue East'}
# The west window is big: only the main commercial streets, the richest buildings first, up to this many each.
WEST_STREETS = {'St. Clair Avenue West': 25, 'Eglinton Avenue West': 20, 'Oakwood Avenue': 10}
# Spec 0102: south of Bloor St W only the main commercial streets, the richest buildings first, up to this many each (Bloor itself is V4, approved).
SOUTH_STREETS = {'Queen Street West': 35, 'College Street': 20, 'Dundas Street West': 20, 'King Street West': 15, 'Ossington Avenue': 10}
# Spec 0119: downtown east of Bay St, only the main commercial streets, the richest buildings first, up to this many each.
DOWNTOWN_STREETS = {'Yonge Street': 40, 'Dundas Street East': 22, 'Bloor Street East': 15, 'Church Street': 10, 'Queen Street East': 12,
                    'College Street': 8, 'Gerrard Street East': 8, 'Carlton Street': 5, 'Wellesley Street East': 5}
# Left for a later round (same tool, more windows or a higher cap): Yonge St at Summerhill (5800, -3500, 5960, -3090), St Clair Ave W at
# Wychwood (3500, -3520, 3760, -3290), the rest of the west window's streets.
# The models weigh about 250 KB each.
SHOP_AMENITY = ('bank', 'cafe', 'restaurant', 'fast_food', 'pharmacy', 'pub', 'bar', 'ice_cream')
ROADS = {'primary', 'secondary', 'tertiary', 'residential', 'unclassified'}
EXCLUDE = {'church', 'college', 'university', 'school', 'transportation', 'hospital', 'garage', 'garages', 'house', 'detached', 'train_station'}  # spec 0099: a station keeps its headhouse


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
    under = [p for p in ((m.CNE_SOURCE, m.cne_keep, 'last'), (m.DOWNTOWN_EAST_SOURCE, m.downtown_east_keep, 'last'), (m.RIVERDALE_SOURCE, m.riverdale_keep), (m.YONGE_SHEPPARD_SOURCE, m.yonge_sheppard_keep), (m.SHERWOOD_SOURCE, m.sherwood_keep), (m.SOUTH_SOURCE, m.south_keep), (m.EGLINTON_EAST_SOURCE, m.eglinton_east_keep), (m.NORTH_WEST_SOURCE, m.north_west_keep), (m.WEST_SOURCE, m.west_keep), (m.ANNEX_SOURCE, m.annex_keep), (m.FILL_SOURCE, m.fill_keep), m.MIDTOWN_SOURCE, (m.CHINATOWN_SOURCE, m.chinatown_keep),
                         (m.STCLAIR_SOURCE, m.stclair_keep), (m.CASA_LOMA_SOURCE, m.casa_loma_keep), (m.FOREST_HILL_SOURCE, m.forest_hill_keep))]
    wide, _, _ = m.merge_sources([m.SOURCE, m.CONTEXT_SOURCE, m.EAST_SOURCE, m.V4_SOURCE], under=under)
    tc.yonge_sheppard_edits(wide, m.ORIGIN)  # spec 0109
    nodes = {e['id']: e for e in wide['elements'] if e['type'] == 'node'}
    P = lambda nd: ((nd['lon'] + 79.465) * K, -(nd['lat'] - 43.65235) * 111320)
    shops = [(n['id'], P(n)) for n in nodes.values() if n.get('tags', {}).get('name') and (n['tags'].get('shop') or n['tags'].get('amenity') in SHOP_AMENITY)]
    # Spec 0095 (revisão 2): on Eglinton Ave W clinics, offices and services with a street front count too (a dentist kept the old facade).
    services = shops + [(n['id'], P(n)) for n in nodes.values() if n.get('tags', {}).get('name') and not (n['tags'].get('shop') or n['tags'].get('amenity') in SHOP_AMENITY)
                        and (n['tags'].get('amenity') in EGLINTON_AMENITY or n['tags'].get('office') or n['tags'].get('healthcare'))]
    roads = []
    for e in wide['elements']:
        t = e.get('tags', {})
        if e['type'] == 'way' and t.get('highway') in ROADS and t.get('name') and all(n in nodes for n in e['nodes']):
            roads.append((t['name'], [P(nodes[n]) for n in e['nodes']]))
    taken = {w for w, _ in tc.VILLAGE_SHOPS}
    # Spec 0095 (revisão 2): a landmark's own building (Sake Bar Kushi, EC Toronto…) keeps its model.
    taken |= {l['outline'] for l in tc.LANDMARKS if l.get('outline') and not str(l.get('id', '')).startswith('shop-')}
    eglinton = [line for name, line in roads if name in EGLINTON_STREETS]
    st_clair = [line for name, line in roads if name in ST_CLAIR_STREETS]
    out = []
    for e in wide['elements']:
        t = e.get('tags', {})
        if e['type'] != 'way' or not t.get('building') or e['id'] in taken or t['building'] in EXCLUDE or not all(n in nodes for n in e['nodes']):
            continue
        levels = t.get('building:levels')
        storeys = int(levels) if levels and levels.isdigit() else EGLINTON_KNOWN_LEVELS.get(e['id'], 0)
        ring = [P(nodes[n]) for n in e['nodes']]
        c = (sum(p[0] for p in ring[:-1]) / (len(ring) - 1), sum(p[1] for p in ring[:-1]) / (len(ring) - 1))
        window = next((w for w in WINDOWS if w[1] <= c[0] <= w[3] and w[2] <= c[1] <= w[4]), None)
        area = abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:]))) / 2
        if any(min(seg_near(c, a, b)[0] for a, b in zip(line, line[1:])) <= 30 + math.sqrt(area) / 2 for line in eglinton):
            window = next((w for w in EGLINTON_WINDOWS if w[1] <= c[0] <= w[3]), window)
        # Spec 0098: a deep corner lot stands on the avenue by its wall, not by its centre.
        if window not in EGLINTON_WINDOWS and min(seg_near(p, a, b)[0] for p in ring for line in eglinton for a, b in zip(line, line[1:])) <= EGLINTON_REACH:
            window = next((w for w in EGLINTON_WINDOWS if w[1] <= c[0] <= w[3]), window)
        other = window
        # Spec 0099: St Clair's own window, unless the building stands on Eglinton.
        if window not in EGLINTON_WINDOWS and ST_CLAIR[1] <= c[0] <= ST_CLAIR[3] and any(min(seg_near(c, a, b)[0] for a, b in zip(line, line[1:])) <= 30 + math.sqrt(area) / 2 for line in st_clair):
            window = ST_CLAIR
        on_avenue = window in EGLINTON_WINDOWS
        if e['id'] in DOWNTOWN_SKIP:
            continue
        if not window or storeys > (EGLINTON_LEVELS if on_avenue else 5) or on_avenue and e['id'] in EGLINTON_SKIP:
            continue
        inside = sorted(i for i, p in (services if window in (*EGLINTON_WINDOWS, ST_CLAIR) else shops) if inpoly(p, ring))
        # Spec 0098: a shop building right on the avenue with no named shop node: its own name when the building is the shop.
        extra = []
        if on_avenue and not inside and t['building'] in SHOP_BUILDINGS and storeys <= 3:
            wall = min(seg_near(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), p, q)[0] for a, b in zip(ring, ring[1:]) for line in eglinton for p, q in zip(line, line[1:]))
            shop = t.get('shop') or t.get('amenity') in SHOP_AMENITY
            if wall < (15 if t['building'] == 'yes' else 18) and (shop or t['building'] != 'yes' or not t.get('name')):
                extra = [{'name': t.get('name', '') if shop else '', **({'tags': {k: t[k] for k in ('shop', 'amenity') if k in t}} if shop else {})}]
        if not (inside or extra) or len(inside) > (EGLINTON_MAX_NODES if on_avenue else window[5]) or area > 2600 and not on_avenue or max(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(ring, ring[1:])) < 4:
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
        if on_avenue and names[0] not in EGLINTON_STREETS and t['building'] in EGLINTON_BLOCKS and not (storeys and any(inpoly(p, ring) for _, p in shops)):
            continue
        street = names[0]
        if window == ST_CLAIR:
            front = next((n for n in names if n in ST_CLAIR_STREETS), None)  # a corner building fronts the avenue too
            if front:
                street = front
            else:  # by the avenue but on a cross street: the older window's choice stands
                window, inside = other, sorted(i for i, p in shops if inpoly(p, ring))
                if not window or not inside or len(inside) > window[5]:
                    continue
        corner = on_avenue and names[0] not in EGLINTON_STREETS and len(names) > 1 and names[1] in EGLINTON_STREETS
        if corner:  # the avenue is the front; the cross street is the side
            faces.reverse(); names.reverse(); street = names[0]
        out.append({'osmId': e['id'], 'faces': [list(f) for f in faces], 'nodes': inside, **({'extra': extra} if extra else {}), **({'corner': True} if corner else {}),
                    **({'levels': storeys} if e['id'] in EGLINTON_KNOWN_LEVELS else {}),
                    'street': street, 'area': window[0]})
    keep = []
    for w in WINDOWS + [*EGLINTON_WINDOWS, ST_CLAIR]:
        group = [x for x in out if x['area'] == w[0]]
        caps = WEST_STREETS if w[0].startswith('West') else SOUTH_STREETS if w[0].startswith('South') else DOWNTOWN_STREETS if w[0].startswith('Downtown') else None
        if caps:
            group = [x for x in group if x['street'] in caps]
            group = [x for street, cap in caps.items()
                     for x in sorted((y for y in group if y['street'] == street), key=lambda y: (-len(y['nodes']), y['osmId']))[:cap]]
        keep += group
    # Spec 0109: North York Centre, on its own terms (several fronts a building, podiums under towers).
    massing = json.loads(gzip.decompress(m.YONGE_SHEPPARD_MASSING.read_bytes()))
    grid = tc.massing_index(massing, lambda lat, lon: P({'lat': lat, 'lon': lon}))
    out = keep + storefronts(wide['elements'], P, lambda ring: tc.massing_height(ring, grid), tc, [(i, p, nodes[i]['tags']) for i, p in services], inpoly)
    # Spec 0127: Kream's block, laid out by hand; it wins over the generic choice.
    ways = {e['id']: e for e in wide['elements'] if e['type'] == 'way'}
    block = yonge_kream_block.rows(lambda wid: [P(nodes[n]) for n in ways[wid]['nodes']], 'Yonge Street', next(w[0] for w in WINDOWS if w[0].startswith('Downtown')))
    out = [x for x in out if x['osmId'] not in yonge_kream_block.BLOCK] + block
    out.sort(key=lambda s: s['osmId'])
    print('Without a storefront (spec 0109):', {s['osmId']: s['dropped'] for s in out if s.get('dropped')})
    for s in out:
        s.pop('dropped', None)
    (ROOT / 'tools' / 'data' / 'street-shops.json').write_text(json.dumps(out, indent=0))
    rows = ',\n'.join(f"  {{osmId:{s['osmId']},faces:{json.dumps(s['faces'], separators=(',', ':'))},nodes:{json.dumps(s['nodes'], separators=(',', ':'))},{'extra:' + json.dumps(s['extra'], separators=(',', ':'), ensure_ascii=False) + ',' if s.get('extra') else ''}{'corner:true,' if s.get('corner') else ''}{f"levels:{s['levels']}," if s.get('levels') else ''}{"fronts:" + json.dumps(s['fronts'], separators=(',', ':')) + ",units:" + json.dumps(s['units'], separators=(',', ':')) + f",turn:{s['turn']}," + ("cuts:" + json.dumps(s['cuts'], separators=(',', ':')) + "," if s.get('cuts') else '') if s.get('fronts') else ''}{f"upper:{json.dumps(s['upper'], separators=(',', ':'))}," if s.get('upper') else ''}{f"podium:'{s['podium']}'," if s.get('podium') else ''}street:{json.dumps(s['street'])},area:{json.dumps(s['area'])}}}" for s in out)
    (ROOT / 'src' / 'street-shops.js').write_text('// Generated by tools/select_street_shops.py (docs/specs/0089): the commercial buildings of the Annex, Yorkville, Davenport/Dupont, Yonge St and\n'
                                                 '// Eglinton W that get the Forest Hill Village shopfront treatment. Do not edit by hand. `faces` are the street directions each building looks to.\n'
                                                 '// Spec 0109: `fronts` (walls, world metres) with the shops of each (`units`); `podium`: a complex under towers.\n'
                                                 f'export const STREET_SHOPS=[\n{rows},\n];\n')
    print(len(out), 'buildings;', sum(len(s['nodes']) for s in out), 'shop nodes')
    import collections
    print(collections.Counter(s['area'] for s in out))


if __name__ == '__main__':
    main()
