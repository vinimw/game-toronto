#!/usr/bin/env python3
"""Spec 0095: archive the OSM data north of the west and fill archives, from Dufferin St to the Midtown Eglinton box (Eglinton Ave W, Allen Rd, Forest Hill North, Chaplin Estates west).

  python3 tools/fetch_toronto_north_west.py [osm|trees]

The box runs from the north edge of the west and fill archives (43.7035 N, just south of Eglinton Ave W east of Bathurst St) to the
north edge of the Midtown Eglinton archive and of the terrain grid (43.7135 N), from Dufferin St to the Midtown Eglinton box (-79.4065). Every OSM Map API tile of the box, contributor metadata dropped
(tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0. The importer merges it *under* the older archives and keeps only what lies outside
them, so approved sectors do not change. Street trees: City of Toronto Street Tree Data (OGL – Toronto), wards 5, 8, 12 and 15 (the inventory spells some with a leading zero).
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.7035, -79.4400, 43.7135, -79.4065)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-north-west.osm-source.json.gz'
TREES = DATA / 'toronto-north-west-trees.json.gz'


def main():
    if (sys.argv[1] if len(sys.argv) > 1 else 'osm') == 'trees':
        f.fetch_trees(['05', '08', '12', '15', '5', '8'], BOX, TREES)
        return
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0095', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('North-west OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
