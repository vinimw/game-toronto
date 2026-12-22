#!/usr/bin/env python3
"""Spec 0114: archive the open data of Riverdale Park and of what its lookout sees: Broadview Station to Gerrard St E, the Don Valley, Cabbagetown and
the towers between the valley and the older archives (which end near 79.372 W).

  python3 tools/fetch_toronto_riverdale.py [osm|trees|massing] [local copy of the massing zip]

Every OSM Map API tile of the box, contributor metadata dropped (tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0. The importer merges it *under*
the older archives and keeps only what reaches east of them, so approved sectors do not change. Street trees and 3D Massing: City of Toronto (OGL – Toronto).
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.6480, -79.3740, 43.6800, -79.3440)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-riverdale.osm-source.json.gz'
TREES = DATA / 'toronto-riverdale-trees.json.gz'
MASSING = DATA / 'toronto-riverdale-massing.json.gz'


def main():
    kind = sys.argv[1] if len(sys.argv) > 1 else 'osm'
    if kind == 'trees':
        f.fetch_trees(['11', '13', '14'], BOX, TREES)
        return
    if kind == 'massing':
        f.fetch_massing(BOX, sys.argv[2] if len(sys.argv) > 2 else None, MASSING)
        return
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0114', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Riverdale OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
