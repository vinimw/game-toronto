#!/usr/bin/env python3
"""Spec 0096: archive the OSM data east of the Midtown Eglinton box, along Eglinton Ave E from Mount Pleasant Rd to Bayview Ave (Sherwood Park, Leaside west).

  python3 tools/fetch_toronto_eglinton_east.py [osm|trees]

The box runs from just south of Manor Rd E (43.7020 N, the Midtown Eglinton archive's south edge) to the terrain grid's north edge (43.7135 N),
from the Midtown Eglinton archive's east edge (-79.3895, Mount Pleasant Rd) to just past Bayview Ave (-79.3740). Every OSM Map API tile of the box, contributor metadata dropped
(tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0. The importer merges it *under* the older archives and keeps only what lies outside
them, so approved sectors do not change. Street trees: City of Toronto Street Tree Data (OGL – Toronto), wards 12 and 15 (Don Valley West).
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.7020, -79.3895, 43.7135, -79.3740)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-eglinton-east.osm-source.json.gz'
TREES = DATA / 'toronto-eglinton-east-trees.json.gz'


def main():
    if (sys.argv[1] if len(sys.argv) > 1 else 'osm') == 'trees':
        f.fetch_trees(['12', '15'], BOX, TREES)
        return
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0096', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Eglinton East OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
