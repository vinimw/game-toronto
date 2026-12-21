#!/usr/bin/env python3
"""Spec 0088: archive the OSM data of the area between Midtown (Yonge & Eglinton) and St Clair West / Forest Hill.

  python3 tools/fetch_toronto_midtown_fill.py [osm|trees]

The box runs from the north edge of the St Clair and Forest Hill archives (about Heath St) to the south edge of the
Eglinton archives, and from Avenue Rd to Mount Pleasant Rd: Forest Hill, Lawrence Park South and the Yonge St
corridor between St Clair Station and Davisville. Every OSM Map API tile of the box, contributor metadata dropped
(tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0. The importer merges it *under* the older
archives and keeps only what lies outside them, so approved sectors do not change.
Street trees: City of Toronto Street Tree Data (OGL – Toronto), wards 8, 12 and 15, inside the box.
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.6905, -79.4215, 43.7035, -79.3895)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-midtown-fill.osm-source.json.gz'
TREES = DATA / 'toronto-midtown-fill-trees.json.gz'


def main():
    if (sys.argv[1] if len(sys.argv) > 1 else 'osm') == 'trees':
        f.fetch_trees(['8', '12', '15'], BOX, TREES)
        return
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0088', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Midtown fill OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
