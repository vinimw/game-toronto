#!/usr/bin/env python3
"""Spec 0131: archive the OSM data of Woodbine Beach and its boardwalk (The Beaches, east Toronto).

  python3 tools/fetch_woodbine_beach.py

Every OSM Map API tile of the box, contributor metadata dropped (tools/fetch_toronto_sources.py).
© OpenStreetMap contributors, ODbL 1.0. Nothing from Google Maps.
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

BOX = (43.6570, -79.3230, 43.6680, -79.2980)  # (south, west, north, east), WGS84
OUTPUT = f.ROOT / 'tools' / 'data' / 'woodbine-beach.osm-source.json.gz'


def main():
    f.CORRIDOR_GUIDE[:] = [(43.6625, -79.3230), (43.6625, -79.2980)]  # only picks tiles: the whole box
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0131', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Woodbine Beach OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
