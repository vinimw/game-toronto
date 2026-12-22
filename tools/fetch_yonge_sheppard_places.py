#!/usr/bin/env python3
"""Spec 0109: the restaurants and cafes around Yonge St and Sheppard Ave as they are today.

  python3 tools/fetch_yonge_sheppard_places.py [dinesafe.csv]

OpenStreetMap is years behind on the restaurants of North York Centre. The City's food inspections (DineSafe, City of Toronto Open Data,
Open Government Licence – Toronto) list every open food premises with its civic address, so the two are joined here: a place in both keeps
its OSM node, a place only in DineSafe is added at its address, and an OSM food place DineSafe does not know is dropped as closed. Banks and
the other shops stay as OSM maps them. Writes tools/data/yonge-sheppard-places.json, read by tools/import_toronto_city.py
(`yonge_sheppard_places`) and tools/select_street_shops.py. The CSV itself is not archived (17 MB, refreshed daily).
"""
import csv
import difflib
import gzip
import io
import json
import math
import pathlib
import re
import sys
import unicodedata
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = ROOT / 'tools' / 'data'
SOURCE = DATA / 'toronto-yonge-sheppard.osm-source.json.gz'
OUTPUT = DATA / 'yonge-sheppard-places.json'
URL = ('https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/b6b4f3fb-2e2c-47e7-931d-b87d22806948/resource/'
       'af0f5b8a-4b73-4a50-8781-65e949792b40/download/dinesafe.csv')
BOX = (43.7570, -79.4215, 43.7750, -79.3990)  # south, west, north, east
FOOD = {'cafe', 'restaurant', 'fast_food', 'pub', 'bar', 'ice_cream'}
SHOP_AMENITY = FOOD | {'bank', 'pharmacy'}
# Kitchens that are not shopfronts.
SKIP = re.compile(r'SCHOOL|CHILD ?CARE|NURSERY|MONTESSORI|MEALS ON|SENIORS|RETIREMENT|MOTHERCRAFT|ACADEMY|RAWF|PROCTER|TO LIVE|HOTEL|MCKIDS|LEARNING|^BETTER$|NAIL|GAME STATION', re.I)
# A counter inside a supermarket shares its unit and has no front of its own.
GROCER = re.compile(r"LONGO|METRO|FOOD BASICS|LOBLAWS|H-MART", re.I)
GENERIC = {'restaurant', 'cafe', 'the', 'and', 'inc', 'ltd', 'bar', 'grill', 'kitchen', 'house', 'coffee', 'tea', 'of', 'toronto', 'company', 'co', 'yonge', 'sheppard'}
SMALL = {'and', 'of', 'the', 'de'}
NAMES = {'h-mart': 'H Mart', "dave's hot chicken": "Dave's Hot Chicken", 'shell select/freshii': 'Shell Select', 'evviva restaurant # 4 corp': 'Evviva', 'old k fried chicken': 'Old K Fried Chicken',
         'shinta japanese bbq/haru shabu shabu': 'Shinta Japanese BBQ', 'ichiban asian all you can eat 2': 'Ichiban Asian', 'st. louis bar & grill': 'St. Louis Bar & Grill', 'z-teca': 'Z-Teca',
         'xtsc cafe': 'XTSC Cafe', 'neway ktv': 'Neway KTV', 'm cha bar': 'M Cha Bar', 'ms. shen': 'Ms. Shen', 'mr. fish': 'Mr. Fish', 'pizzeria libretto yonge': 'Pizzeria Libretto',
         'the keg steakhouse and bar': 'The Keg', 'lobster factory boil and grill': 'Lobster Factory', 'kosam': 'Kosam', 'tokyo grill 2': 'Tokyo Grill', 'hey niu niu milk tea shop': 'Hey Niu Niu',
         'big guy lamb soup noodle house': 'Big Guy Lamb Noodle', 'zabardast hyderabadi biryani': 'Zabardast Biryani', 'jiangnan handmade dim sum': 'Jiangnan Dim Sum', 'soul made fine patisserie & cafe': 'Soul Made Patisserie',
         'panda bubble tea & poke bar': 'Panda Bubble Tea', 'pepper hakka and thai cuisine': 'Pepper Hakka', 'the island caribbean cookshop': 'Island Caribbean', 'vanta coffee club & eatery': 'Vanta Coffee',
         "shelby's legendary shawarma": "Shelby's Shawarma", 'classic shanghai chinese cuisine': 'Classic Shanghai', 'yonge cafe and bistro': 'Yonge Cafe Bistro', "druxy's famous deli": "Druxy's",
         'owl of minerva meat shop': 'Owl of Minerva Meat Shop', 'chillax eatery & mart': 'Chillax Eatery'}
FAST = r'PIZZ|SHAWARMA|SUBWAY|CHICKEN|BURR|TACO|BENTO|DONER|MADINA|SULTAN|JUICE|POUTINE|BOURBON|TECA|FRESH EATS|CARIBBEAN|POKE|PERI|LA PREP|FRY'
KINDS = [(r'CACTUS', {'amenity': 'restaurant'}), (r'^METRO$|FOOD BASICS|H-MART|MARKET|MEATS|MEAT SHOP', {'shop': 'supermarket'}), (r'SHELL', {'shop': 'convenience'}), (r'ICE CREAM', {'amenity': 'ice_cream'}),
         (FAST, {'amenity': 'fast_food'}), (r'COFFEE|CAFE|TEA\b|TEABYDO|CHA\b|HORTONS|ESPRESSO|BAKE|PASTRY|PATISSERIE|FIFTYLAN|COMEBUY|MACHI|SECOND CUP|MEET FRESH|DELIGHT|GLOW', {'amenity': 'cafe'})]


def words(name):
    plain = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower().replace('&', ' and ').replace("'", '')
    return re.findall(r'[a-z0-9]+', plain)


def alike(a, b):
    a, b = words(a), words(b)
    x, y = ''.join(a), ''.join(b)
    if not x or not y:
        return 0
    if x in y or y in x:
        return 1 if min(len(x), len(y)) > 3 else .5
    a, b = set(a) - GENERIC, set(b) - GENERIC
    return .95 if a and b and (a <= b or b <= a) else difflib.SequenceMatcher(None, x, y).ratio()


def title(name):
    name = re.sub(r'\s+', ' ', name).strip()
    known = NAMES.get(name.lower())
    if known:
        return known
    if name != name.upper():
        return name
    return ' '.join(w.lower() if i and w.lower() in SMALL else w if w in ('BBQ', 'KTV') else w[:1] + w[1:].lower() for i, w in enumerate(name.split(' ')))


def civic(address):
    """('5317', 'YONGE') and the unit, from '5317 Yonge St Unit-B M2N 5R4' or '4750 YONGE ST, Unit-105 None M2N 5M6'."""
    number, rest = address.replace(',', ' ').split(' ', 1)
    unit = re.search(r'\b(?:Unit|Bldg|Flr)-(\S+)|\b(?:St|Ave|Blvd|Rd|Pl)\s(\d\S*)', rest, re.I)
    return (number.split('-')[0].rstrip('AB'), rest.split(' ')[0].upper()), (unit and (unit[1] or unit[2])) or ''


def main():
    if len(sys.argv) > 1:
        body = pathlib.Path(sys.argv[1]).read_bytes()
    else:
        with urllib.request.urlopen(URL, timeout=120) as response:
            body = response.read()
    latest, first = {}, {}
    for row in csv.DictReader(io.StringIO(body.decode('utf-8-sig'))):
        try:
            lat, lon = float(row['latitude']), float(row['longitude'])
        except ValueError:
            continue
        if BOX[0] < lat < BOX[2] and BOX[1] < lon < BOX[3] and not SKIP.search(row['estName']) and row['inspectionStatus'] != 'Closed':
            seen = latest.get(row['estId'])
            first[row['estId']] = min(first.get(row['estId'], '9999'), row['inspectionDate'])
            if not seen or row['inspectionDate'] > seen['date']:
                latest[row['estId']] = {'id': row['estId'], 'date': row['inspectionDate'], 'name': row['estName'].strip(), 'address': row['address'], 'lat': lat, 'lon': lon}
    entries = sorted(latest.values(), key=lambda e: (e['date'], e['name']), reverse=True)
    places = []
    for e in entries:
        e['civic'], e['unit'] = civic(e['address'])
        here = [p for p in places if p['civic'] == e['civic']]
        # The older record of the same place (a new licence), or a place whose unit has another tenant since. Two places inspected over the
        # same months under one unit number are neighbours, not successive tenants (Five Guys and Omni Palace, both 118A).
        if any(alike(p['name'], e['name']) > .72 or p['unit'] and p['unit'] == e['unit'] and (e['date'] < first[p['id']] or GROCER.search(p['name'])) or words(p['name'])[:1] == words(e['name'])[:1] and words(e['name'])[0] not in GENERIC for p in here):
            continue
        # Not inspected in 2026 while others at the address were: gone.
        if e['date'] < '2025-12-20' and (here or e['date'] < '2025-08-01'):
            continue
        places.append(e)
    osm = json.loads(gzip.decompress(SOURCE.read_bytes()))
    nodes = {e['id']: e for e in osm['elements'] if e['type'] == 'node'}
    shops = [n for n in nodes.values() if n.get('tags', {}).get('name') and (n['tags'].get('shop') or n['tags'].get('amenity') in SHOP_AMENITY)]
    metres = lambda a, b: math.hypot((a['lat'] - b['lat']) * 111_320, (a['lon'] - b['lon']) * 80_400)
    # Each OSM place against every inspection record (also the older ones, so a matched node is not dropped by the cut above).
    pairs = sorted(((alike(p['name'], n['tags']['name']), -metres(p, n), i, n['id']) for i, p in enumerate(places) for n in shops if metres(p, n) < 170), reverse=True)
    matched, used = {}, set()
    for score, _, i, nid in pairs:
        if score >= .72 and i not in matched and nid not in used:
            matched[i] = nid
            used.add(nid)
    remove = sorted(n['id'] for n in shops if n['tags'].get('amenity') in FOOD and n['id'] not in used and BOX[0] < n['lat'] < BOX[2] and BOX[1] < n['lon'] < BOX[3])
    add, serial = [], -110000
    order = lambda e: (e['civic'][1], int(re.sub(r'\D', '', e['civic'][0]) or 0), e['unit'], e['name'])
    for p in sorted((p for i, p in enumerate(places) if i not in matched), key=order):
        kind = next((tags for pattern, tags in KINDS if re.search(pattern, p['name'], re.I)), {'amenity': 'restaurant'})
        number, street = p['address'].replace(',', '').split(' ')[0], ' '.join(w.capitalize() for w in p['address'].replace(',', '').split(' ')[1:3])
        add.append({'id': serial, 'lat': round(p['lat'], 7), 'lon': round(p['lon'], 7),
                    'tags': {'name': title(p['name']), **kind, 'addr:housenumber': number, 'addr:street': street, **({'addr:unit': p['unit']} if p['unit'] else {})}, 'inspected': p['date']})
        serial -= 1
    OUTPUT.write_text(json.dumps({'spec': '0109', 'source': URL, 'license': 'Contains information licensed under the Open Government Licence – Toronto (DineSafe)',
                                  'latestInspection': entries[0]['date'], 'matched': len(matched), 'remove': remove, 'add': add}, ensure_ascii=False, indent=0) + '\n', encoding='utf-8')
    print(f'DineSafe: {len(entries)} records, {len(places)} open places; {len(matched)} already in OSM, {len(add)} added, {len(remove)} closed ones dropped')


if __name__ == '__main__':
    main()
