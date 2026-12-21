#!/usr/bin/env python3
"""Spec 0089 (revisão 2): archive the OSM data west of Bathurst St, from Dufferin St to the Annex archive (Wychwood, Humewood, Forest Hill West).

  python3 tools/fetch_toronto_west.py [osm|trees]

The box runs from the V4 corridor's north edge (Bloor St W at Dufferin–Christie) to Eglinton Ave W, from Dufferin St to the
west edge of the Annex and Forest Hill archives (about Bathurst St). Every OSM Map API tile of the box, contributor metadata dropped
(tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0. The importer merges it *under* the older archives and keeps only what lies outside
them, so approved sectors do not change. Street trees: City of Toronto Street Tree Data (OGL – Toronto), wards 8, 9, 11 and 12.
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.6690, -79.4400, 43.7035, -79.4215)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-west.osm-source.json.gz'
TREES = DATA / 'toronto-west-trees.json.gz'


def main():
    if (sys.argv[1] if len(sys.argv) > 1 else 'osm') == 'trees':
        f.fetch_trees(['8', '9', '11', '12'], BOX, TREES)
        return
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0089', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Annex OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
