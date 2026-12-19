#!/usr/bin/env python3
"""Spec 0074 (V8): download the OpenStreetMap data of Centre Island's playable area (the API refuses
more than 50 000 nodes per call, so it is fetched in tiles and merged). Output:
tools/data/toronto-islands.osm-source.json.gz. Personal fields (user, uid, ...) are dropped."""
import datetime
import gzip
import json
import pathlib

import fetch_toronto_sources as f

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'tools' / 'data' / 'toronto-islands.osm-source.json.gz'
# (west, south, east, north) in WGS84. V8: Centre Island's ferry dock, Main Avenue and the lake shore around them.
# V9 (spec 0075): the tiles continue south (Centre Island Beach, the lake shore) and east (all of Centreville).
TILES = ['-79.3890,43.6150,-79.3790,43.6270', '-79.3790,43.6150,-79.3690,43.6270',
         '-79.3890,43.6090,-79.3790,43.6150', '-79.3790,43.6090,-79.3690,43.6150',
         '-79.3690,43.6090,-79.3590,43.6150', '-79.3690,43.6150,-79.3590,43.6270',
         # V10 (spec 0076): Ward's Island and Algonquin to the east, Hanlan's Point and Gibraltar Point to the west.
         '-79.3590,43.6150,-79.3490,43.6270', '-79.3490,43.6150,-79.3390,43.6270', '-79.3390,43.6150,-79.3290,43.6270',
         '-79.3590,43.6090,-79.3490,43.6150', '-79.3490,43.6090,-79.3390,43.6150',
         '-79.3990,43.6150,-79.3890,43.6270', '-79.4090,43.6150,-79.3990,43.6270',
         '-79.3990,43.6090,-79.3890,43.6150', '-79.4090,43.6090,-79.3990,43.6150',
         # The north shores (the ferry docks of Hanlan's Point and Ward's Island lie on them).
         '-79.4090,43.6270,-79.3990,43.6350', '-79.3990,43.6270,-79.3890,43.6350', '-79.3890,43.6270,-79.3790,43.6350',
         '-79.3790,43.6270,-79.3690,43.6350', '-79.3690,43.6270,-79.3590,43.6350', '-79.3590,43.6270,-79.3490,43.6350',
         '-79.3490,43.6270,-79.3390,43.6350', '-79.3390,43.6270,-79.3290,43.6350']


def main():
    elements, seen, urls = [], set(), []
    for bbox in TILES:
        url = 'https://api.openstreetmap.org/api/0.6/map.json?bbox=' + bbox
        body = f.get(url)
        urls.append(url)
        for element in body['elements']:
            key = (element['type'], element['id'])
            if key in seen:
                continue
            seen.add(key)
            for personal in f.PERSONAL:
                element.pop(personal, None)
            elements.append(element)
    body = {'version': 0.6, 'generator': 'OpenStreetMap API 0.6 (tiles merged)', 'elements': elements, 'sourceUrl': urls,
            'extractedAt': datetime.datetime.now(datetime.timezone.utc).isoformat()}
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Islands OSM:', len(elements), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
