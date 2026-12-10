#!/usr/bin/env python3
"""Download and archive the Toronto scene's open data sources (docs/specs/0017, 0018).

  python3 tools/fetch_toronto_sources.py osm  --bbox W,S,E,N --output tools/data/<name>.osm-source.json.gz
  python3 tools/fetch_toronto_sources.py trees --wards 04,09 --bbox S,W,N,E

- OSM: the API 0.6 map call for a bounding box; contributor metadata (user, uid, changeset,
  timestamp, version) is dropped before archiving. © OpenStreetMap contributors, ODbL 1.0.
- City of Toronto Street Tree Data (Open Government Licence – Toronto): wards from the CKAN
  datastore, kept inside the box, only id, position, species and trunk diameter (no addresses).
"""
from __future__ import annotations

import argparse
import datetime
import gzip
import json
import pathlib
import time
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
AGENT = 'toronto-live-prototype/1.0'
TREES = ROOT / 'tools' / 'data' / 'toronto-street-trees.json.gz'
TREE_RESOURCE = '9d730c47-f36c-41a2-b6f1-e18f0e4e7df2'
CKAN = 'https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/datastore_search'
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('kind', choices=('osm', 'trees'))
    parser.add_argument('--bbox', required=True, help='osm: W,S,E,N · trees: S,W,N,E')
    parser.add_argument('--output', type=pathlib.Path)
    parser.add_argument('--wards', default='04')
    args = parser.parse_args()
    if args.kind == 'osm':
        fetch_osm(args.bbox, args.output)
    else:
        fetch_trees(args.wards.split(','), tuple(float(v) for v in args.bbox.split(',')))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
