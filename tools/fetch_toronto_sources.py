#!/usr/bin/env python3
"""Download and archive the Toronto scene's open data sources (docs/specs/0017, 0018).

  python3 tools/fetch_toronto_sources.py osm  --bbox W,S,E,N --output tools/data/<name>.osm-source.json.gz
  python3 tools/fetch_toronto_sources.py osm-corridor --bbox S,W,N,E --output tools/data/toronto-v4.osm-source.json.gz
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
import math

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


# Spec 0019: guide line of the V4 corridor (WGS84 lat, lon), only to choose which OSM tiles to
# download: Bloor St W from Dundas West to St George, Queen's Park, University Ave and Front St W
# at Union Station, plus the CN Tower district reserved for V5. The playable area itself is
# derived later from the OSM streets (tools/import_toronto_city.py), not from this line.
CORRIDOR_GUIDE = [(43.6566, -79.4527), (43.6593, -79.4426), (43.6603, -79.4355), (43.6623, -79.4264), (43.6643, -79.4185),
                  (43.6656, -79.4113), (43.6670, -79.4037), (43.6681, -79.3990), (43.6688, -79.3940), (43.6668, -79.3930),
                  (43.6600, -79.3904), (43.6548, -79.3883), (43.6507, -79.3866), (43.6476, -79.3850), (43.6458, -79.3840),
                  (43.6453, -79.3806), (43.6426, -79.3871)]
TILE = (0.0036, 0.005)  # about 400 m x 400 m: the API refuses a call above 50 000 nodes


def guide_distance(lat, lon, guide=CORRIDOR_GUIDE):
    """Metres from a point to the guide line (equirectangular, fine at this scale)."""
    k = 111320 * math.cos(math.radians(43.65235))
    best = float('inf')
    for (alat, alon), (blat, blon) in zip(guide, guide[1:]):
        ax, az, bx, bz = alon * k, alat * 111320, blon * k, blat * 111320
        px, pz = lon * k, lat * 111320
        dx, dz = bx - ax, bz - az
        t = max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)))
        best = min(best, math.hypot(px - ax - dx * t, pz - az - dz * t))
    return best


def fetch_osm_corridor(box, output, reach=750):
    """OSM tiles whose centre is within `reach` m of the guide, merged by (type, id)."""
    south, west, north, east = box
    elements, tiles = {}, []
    lat = south
    while lat < north:
        lon = west
        while lon < east:
            if guide_distance(lat + TILE[0] / 2, lon + TILE[1] / 2) <= reach:
                tiles.append((round(lon, 4), round(lat, 4), round(min(lon + TILE[1], east), 4), round(min(lat + TILE[0], north), 4)))
            lon += TILE[1]
        lat += TILE[0]
    for i, tile in enumerate(tiles):
        url = 'https://api.openstreetmap.org/api/0.6/map.json?bbox=' + ','.join(f'{v:.4f}' for v in tile)
        body = get(url)
        for element in body['elements']:
            for key in PERSONAL:
                element.pop(key, None)
            elements[(element['type'], element['id'])] = element
        print(f'OSM tile {i + 1}/{len(tiles)}', tile, len(body['elements']), 'elements', flush=True)
        time.sleep(1)
    body = {'version': '0.6', 'elements': sorted(elements.values(), key=lambda e: (e['type'], e['id'])),
            'sourceUrl': 'https://api.openstreetmap.org/api/0.6/map.json?bbox=' + ','.join(str(v) for v in (west, south, east, north)),
            'tiles': [list(t) for t in tiles], 'tileReachMeters': None if math.isinf(reach) else reach, 'extractedAt': now()}
    output.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('OSM corridor', len(tiles), 'tiles', len(elements), 'elements ->', output)


def fetch_trees(wards, box, output=None):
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
    target = output or TREES
    target.write_bytes(gzip.compress(json.dumps(body, ensure_ascii=False, separators=(',', ':')).encode(), mtime=0))
    print('Trees', len(trees), 'in', box, 'wards', wards, '->', target)


def read_polylines(shp, dbf):
    """Minimal ESRI shapefile reader: polyline and polygon shapes (x, y only) and their dBASE records."""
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
        # Spec 0019: polylines (3, 13 with Z) and polygons (5, 15 with Z); only x, y are read.
        if struct.unpack('<i', body[:4])[0] not in (3, 5, 13, 15):
            shapes.append([])
            continue
        parts, points = struct.unpack('<ii', body[36:44])
        starts = list(struct.unpack(f'<{parts}i', body[44:44 + 4 * parts])) + [points]
        coords = struct.unpack(f'<{2 * points}d', body[44 + 4 * parts:44 + 4 * parts + 16 * points])
        shapes.append([[[coords[2 * k], coords[2 * k + 1]] for k in range(starts[j], starts[j + 1])] for j in range(parts)])
    return list(zip(shapes, records))


def fetch_sidewalks(box, output=None):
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
    target = output or SIDEWALKS
    target.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':'), ensure_ascii=False).encode(), mtime=0))
    print('Sidewalk Inventory', len(segments), 'segments ->', target)


MASSING = ROOT / 'tools' / 'data' / 'toronto-massing-v4.json.gz'
MASSING_ZIP = ('https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/387b2e3b-2a76-4199-8b3b-0b7d22e2ec10/'
               'resource/667237d6-4d3c-4cf3-8cb7-e91c48d59375/download/3dmassingshapefile_2025_wgs84.zip')
CENTRELINE = ROOT / 'tools' / 'data' / 'toronto-centreline-v4.json.gz'
CENTRELINE_CSV = ('https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/1d079757-377b-4564-82df-eb5638583bfb/'
                  'resource/4dec5884-a5cf-49e7-b562-f835150dc0b1/download/centreline-version-2-4326.csv')


def download(url, cached=None):
    if cached and pathlib.Path(cached).exists():
        return pathlib.Path(cached).read_bytes()
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT}), timeout=1800) as response:
        return response.read()


def touches_box(points, box):
    """`points` as [lon, lat]."""
    south, west, north, east = box
    return not (max(p[0] for p in points) < west or min(p[0] for p in points) > east or
                max(p[1] for p in points) < south or min(p[1] for p in points) > north)


def fetch_massing(box, cached=None, output=None):
    """City of Toronto 3D Massing 2025 (spec 0019): only height fields and the footprint of the
    polygons touching the box; the importer uses the height, the OSM outline stays the geometry."""
    archive = download(MASSING_ZIP, cached)
    with zipfile.ZipFile(io.BytesIO(archive)) as bundle:
        name = next(n for n in bundle.namelist() if n.lower().endswith('.shp'))
        shp, dbf = bundle.read(name), bundle.read(name[:-4] + '.dbf')
        bundle_prj = bundle.read(name[:-4] + '.prj')
    shapes, fields = [], None
    prj = bundle_prj.decode('latin-1')
    # The 2025 "WGS84" shapefile is in Web Mercator (its .prj says so): back to lon/lat.
    mercator = 'Mercator' in prj
    to_lonlat = (lambda x, y: (math.degrees(x / 6378137), math.degrees(2 * math.atan(math.exp(y / 6378137)) - math.pi / 2))) if mercator \
        else (lambda x, y: (x, y))
    for parts, record in read_polylines(shp, dbf):
        parts = [[to_lonlat(x, y) for x, y in part] for part in parts]
        points = [p for part in parts for p in part]
        if not points or not touches_box(points, box):
            continue
        fields = fields or sorted(record)
        heights = {k: record[k] for k in record if isinstance(record[k], float) and ('HEIGHT' in k.upper() or 'ELEV' in k.upper())}
        shapes.append({**heights, 'parts': [[[round(x, 7), round(y, 7)] for x, y in part] for part in parts]})
    body = {'source': {'url': MASSING_ZIP, 'zipSha256': hashlib.sha256(archive).hexdigest(), 'extractedAt': now(),
                       'projection': 'Web Mercator (EPSG:3857) in the file, converted to WGS84' if mercator else 'WGS84',
                       'license': 'Open Government Licence - Toronto - https://open.toronto.ca/open-data-license/',
                       'datasetUrl': 'https://open.toronto.ca/dataset/3d-massing/', 'bbox': list(box), 'fields': fields},
            'shapes': shapes}
    target = output or MASSING
    target.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('3D Massing', len(shapes), 'polygons, fields', fields, '->', target)


def fetch_centreline(box, cached=None, output=None):
    """Toronto Centreline v2 (spec 0019), for topology checks only: name, feature class and line."""
    import csv
    raw = download(CENTRELINE_CSV, cached)
    csv.field_size_limit(1 << 30)
    rows, kept = csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))), []
    for row in rows:
        try:
            geometry = json.loads(row['geometry'])
        except (KeyError, ValueError):
            continue
        lines = geometry['coordinates'] if geometry['type'] == 'MultiLineString' else [geometry['coordinates']]
        lines = [[[round(c[0], 7), round(c[1], 7)] for c in line] for line in lines]
        if not any(touches_box(line, box) for line in lines):
            continue
        kept.append({'id': int(float(row.get('CENTRELINE_ID') or 0)), 'name': row.get('LINEAR_NAME_FULL', ''),
                     'feature': row.get('FEATURE_CODE_DESC', ''), 'lines': lines})
    body = {'source': {'url': CENTRELINE_CSV, 'sha256': hashlib.sha256(raw).hexdigest(), 'extractedAt': now(),
                       'license': 'Open Government Licence - Toronto - https://open.toronto.ca/open-data-license/',
                       'datasetUrl': 'https://open.toronto.ca/dataset/toronto-centreline-tcl/', 'bbox': list(box)},
            'segments': sorted(kept, key=lambda r: r['id'])}
    target = output or CENTRELINE
    target.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':'), ensure_ascii=False).encode(), mtime=0))
    print('Centreline', len(kept), 'segments ->', target)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('kind', choices=('osm', 'osm-area', 'osm-corridor', 'trees', 'sidewalks', 'massing', 'centreline'))
    parser.add_argument('--bbox', required=True, help='osm: W,S,E,N · the others: S,W,N,E')
    parser.add_argument('--output', type=pathlib.Path)
    parser.add_argument('--wards', default='04')
    parser.add_argument('--cached', help='massing, centreline: a local copy of the City download')
    args = parser.parse_args()
    if args.kind in ('massing', 'centreline'):
        (fetch_massing if args.kind == 'massing' else fetch_centreline)(tuple(float(v) for v in args.bbox.split(',')), args.cached, args.output)
    elif args.kind == 'osm-corridor':
        fetch_osm_corridor(tuple(float(v) for v in args.bbox.split(',')), args.output)
    elif args.kind == 'osm-area':  # spec 0068: every tile of the box (S,W,N,E)
        fetch_osm_corridor(tuple(float(v) for v in args.bbox.split(',')), args.output, reach=math.inf)
    elif args.kind == 'osm':
        fetch_osm(args.bbox, args.output)
    elif args.kind == 'sidewalks':
        fetch_sidewalks(tuple(float(v) for v in args.bbox.split(',')), args.output)
    else:
        fetch_trees(args.wards.split(','), tuple(float(v) for v in args.bbox.split(',')), args.output)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
