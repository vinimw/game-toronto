#!/usr/bin/env python3
"""Spec 0097: archive the OSM data north of the Midtown and Eglinton East boxes: Mount Pleasant Rd north of Eglinton Ave, Sherwood Park and the Sherwood Ave streets.

  python3 tools/fetch_toronto_sherwood.py [osm|trees]

The box runs from the terrain's old north edge (43.7135 N) to the extended edge (43.7215 N), from Yonge St (-79.3990) to just past Bayview Ave (-79.3740).
Every OSM Map API tile of the box, contributor metadata dropped (tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0. The importer merges it *under*
the older archives and keeps only what lies north of them, so approved sectors do not change. Street trees: City of Toronto Street Tree Data (OGL – Toronto), wards 12 and 15.
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.7135, -79.3990, 43.7215, -79.3740)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-sherwood.osm-source.json.gz'
TREES = DATA / 'toronto-sherwood-trees.json.gz'


def main():
    if (sys.argv[1] if len(sys.argv) > 1 else 'osm') == 'trees':
        f.fetch_trees(['12', '15'], BOX, TREES)
        return
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0097', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Sherwood OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
