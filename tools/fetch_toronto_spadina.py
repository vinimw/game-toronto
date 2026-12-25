#!/usr/bin/env python3
"""Spec 0138: archive the OSM data of the strip no older archive covered, Spadina Ave from Richmond St to the rail corridor (the V4 corridor tiles
start at lon -79.3940, the archive south of Bloor St ends at -79.3990 and the Chinatown one at lat 43.6480).

  python3 tools/fetch_toronto_spadina.py

Every OSM Map API tile of the box, contributor metadata dropped (tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0.
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

BOX = (43.6406, -79.3990, 43.6480, -79.3940)  # (south, west, north, east), WGS84
OUTPUT = f.ROOT / 'tools' / 'data' / 'toronto-spadina.osm-source.json.gz'


def main():
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0138', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Spadina OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
