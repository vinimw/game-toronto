#!/usr/bin/env python3
"""Download and archive the Toronto scene's open data sources (docs/specs/0017, 0018).

  python3 tools/fetch_toronto_sources.py osm  --bbox W,S,E,N --output tools/data/<name>.osm-source.json.gz
  python3 tools/fetch_toronto_sources.py trees --wards 04,09 --bbox S,W,N,E
  python3 tools/fetch_toronto_sources.py sidewalks --bbox S,W,N,E

- OSM: the API 0.6 map call for a bounding box; contributor metadata (user, uid, changeset,
  timestamp, version) is dropped before archiving. © OpenStreetMap contributors, ODbL 1.0.
- City of Toronto Street Tree Data (Open Government Licence – Toronto): wards from the CKAN
  datastore, kept inside the box, only id, position, species and trunk diameter (no addresses).
- City of Toronto Sidewalk Inventory (Open Government Licence – Toronto, spec 0018): the WGS84
  shapefile, read here without extra libraries; segments touching the box keep only their
  GEO_ID, street name, sidewalk code and description, road type and geometry (no addresses).
"""
from __future__ import annotations

import argparse
import datetime
import gzip
import json
import io
import pathlib
import struct
import time
import urllib.parse
import urllib.request
import zipfile
import hashlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
AGENT = 'toronto-live-prototype/1.0'
TREES = ROOT / 'tools' / 'data' / 'toronto-street-trees.json.gz'
TREE_RESOURCE = '9d730c47-f36c-41a2-b6f1-e18f0e4e7df2'
CKAN = 'https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/datastore_search'
SIDEWALKS = ROOT / 'tools' / 'data' / 'toronto-sidewalk-inventory.json.gz'
SIDEWALK_ZIP = ('https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/11b6b9d6-09a7-43d1-8f8a-267c83991d1b/'
                'resource/a84628ca-d0a8-4a1c-bb9e-adf9aca68a27/download/sidewalk-inventory-wgs84.zip')
PERSONAL = ('user', 'uid', 'changeset', 'timestamp', 'version')


def get(url, attempts=4):
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT}), timeout=120) as response:
                return json.loads(response.read())
        except Exception:  # noqa: BLE001 - retried, then raised
            if attempt == attempts - 1:
                raise
            time.sleep(3 * (attempt + 1))


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()


def fetch_osm(bbox, output):
    url = 'https://api.openstreetmap.org/api/0.6/map.json?bbox=' + bbox
    body = get(url)
    for element in body['elements']:
        for key in PERSONAL:
            element.pop(key, None)
    body.update(sourceUrl=url, extractedAt=now())
    output.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('OSM', url, len(body['elements']), 'elements ->', output)


def fetch_trees(wards, box):
    south, west, north, east = box
    trees = []
    for ward in wards:
        offset = 0
        while True:
            query = {'resource_id': TREE_RESOURCE, 'limit': 32000, 'offset': offset, 'filters': json.dumps({'WARD': ward}),
                     'fields': '_id,SPECIES_COMMON_NAME,TREE_SIZE_DBH,geometry'}
            result = get(CKAN + '?' + urllib.parse.urlencode(query))['result']
            for record in result['records']:
                try:
                    lon, lat = json.loads(record['geometry'])['coordinates'][:2]
                except (TypeError, ValueError, KeyError):
                    continue
                if south <= lat <= north and west <= lon <= east:
                    trees.append({'id': record['_id'], 'lat': lat, 'lon': lon, 'species': record['SPECIES_COMMON_NAME'],
                                  'dbh': record['TREE_SIZE_DBH']})
            offset += len(result['records'])
            if not result['records'] or offset >= result['total']:
                break
    trees.sort(key=lambda t: t['id'])
    body = {'source': 'City of Toronto Open Data - Street Tree Data (current)',
            'license': 'Open Government Licence - Toronto - https://open.toronto.ca/open-data-license/',
            'attribution': 'Contains information licensed under the Open Government Licence – Toronto.',
            'datasetUrl': 'https://open.toronto.ca/dataset/street-tree-data/',
            'query': f'{CKAN}?resource_id={TREE_RESOURCE}&filters={{"WARD":…}} wards {",".join(wards)}',
            'bboxWgs84': list(box), 'extractedAt': now(),
            'fields': 'id (_id), lat, lon, species (SPECIES_COMMON_NAME), dbh cm (TREE_SIZE_DBH); addresses dropped',
            'trees': trees}
    TREES.write_bytes(gzip.compress(json.dumps(body, ensure_ascii=False, separators=(',', ':')).encode(), mtime=0))
    print('Trees', len(trees), 'in', box, 'wards', wards, '->', TREES)


def read_polylines(shp, dbf):
    """Minimal ESRI shapefile reader: polyline (type 3) shapes and their dBASE records."""
    records = []
    count, header_size, record_size = struct.unpack('<IHH', dbf[4:12])
    fields, offset = [], 32
    while dbf[offset] != 0x0D:
        name = dbf[offset:offset + 11].split(b'\0')[0].decode('latin-1')
        fields.append((name, dbf[offset + 11:offset + 12].decode(), dbf[offset + 16]))
        offset += 32
    for i in range(count):
        row, at, values = dbf[header_size + i * record_size:header_size + (i + 1) * record_size], 1, {}
        for name, kind, size in fields:
            raw = row[at:at + size].decode('latin-1').strip()
            at += size
            values[name] = (float(raw) if raw else None) if kind in 'NF' else raw
        records.append(values)
    shapes, offset = [], 100
    while offset < len(shp):
        length = struct.unpack('>I', shp[offset + 4:offset + 8])[0] * 2
        body = shp[offset + 8:offset + 8 + length]
        offset += 8 + length
        if struct.unpack('<i', body[:4])[0] != 3:
            shapes.append([])
            continue
        parts, points = struct.unpack('<ii', body[36:44])
        starts = list(struct.unpack(f'<{parts}i', body[44:44 + 4 * parts])) + [points]
        coords = struct.unpack(f'<{2 * points}d', body[44 + 4 * parts:44 + 4 * parts + 16 * points])
        shapes.append([[[coords[2 * k], coords[2 * k + 1]] for k in range(starts[j], starts[j + 1])] for j in range(parts)])
    return list(zip(shapes, records))


def fetch_sidewalks(box):
    south, west, north, east = box
    request = urllib.request.Request(SIDEWALK_ZIP, headers={'User-Agent': AGENT})
    with urllib.request.urlopen(request, timeout=300) as response:
        archive = response.read()
    with zipfile.ZipFile(io.BytesIO(archive)) as bundle:
        name = next(n for n in bundle.namelist() if n.lower().endswith('.shp'))
        shp, dbf = bundle.read(name), bundle.read(name[:-4] + '.dbf')
    segments = []
    for parts, record in read_polylines(shp, dbf):
        points = [p for part in parts for p in part]
        if not points or max(p[0] for p in points) < west or min(p[0] for p in points) > east or \
                max(p[1] for p in points) < south or min(p[1] for p in points) > north:
            continue
        segments.append({'geoId': int(record['GEO_ID'] or 0), 'name': record['LINEAR_N_2'], 'code': int(record['SDWLK_Code'] or 0),
                         'description': record['SDWLK_DESC'], 'roadType': record['Road_Type'],
                         'parts': [[[round(x, 7), round(y, 7)] for x, y in part] for part in parts]})
    segments.sort(key=lambda s: (s['geoId'], s['parts'][0][0]))
    body = {'source': {'url': SIDEWALK_ZIP, 'zipSha256': hashlib.sha256(archive).hexdigest(), 'extractedAt': now(),
                       'license': 'Open Government Licence - Toronto - https://open.toronto.ca/open-data-license/',
                       'datasetUrl': 'https://open.toronto.ca/dataset/sidewalk-inventory/', 'bbox': list(box)},
            'segments': segments}
    SIDEWALKS.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':'), ensure_ascii=False).encode(), mtime=0))
    print('Sidewalk Inventory', len(segments), 'segments ->', SIDEWALKS)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('kind', choices=('osm', 'trees', 'sidewalks'))
    parser.add_argument('--bbox', required=True, help='osm: W,S,E,N · trees, sidewalks: S,W,N,E')
    parser.add_argument('--output', type=pathlib.Path)
    parser.add_argument('--wards', default='04')
    args = parser.parse_args()
    if args.kind == 'osm':
        fetch_osm(args.bbox, args.output)
    elif args.kind == 'sidewalks':
        fetch_sidewalks(tuple(float(v) for v in args.bbox.split(',')))
    else:
        fetch_trees(args.wards.split(','), tuple(float(v) for v in args.bbox.split(',')))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
