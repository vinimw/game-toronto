#!/usr/bin/env python3
"""Spec 0131: archive the open data of Exhibition Place (the CNE grounds, Coca-Cola Coliseum, BMO Field, Enercare Centre), Fort York and Bathurst Quay
(the mainland terminal of Billy Bishop Toronto City Airport at the foot of Bathurst St), so the walk from Queen St W / King St W to the lake is continuous.

  python3 tools/fetch_toronto_cne.py [osm|trees|massing] [local copy of the massing zip]

Every OSM Map API tile of the box, contributor metadata dropped (tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0. The importer merges it *under*
the older archives and keeps only what reaches outside them, so approved sectors do not change. Street trees and 3D Massing: City of Toronto (OGL – Toronto).
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.6285, -79.4290, 43.6420, -79.3880)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-cne.osm-source.json.gz'
TREES = DATA / 'toronto-cne-trees.json.gz'
MASSING = DATA / 'toronto-cne-massing.json.gz'


def main():
    kind = sys.argv[1] if len(sys.argv) > 1 else 'osm'
    if kind == 'trees':
        f.fetch_trees(['10'], BOX, TREES)
        return
    if kind == 'massing':
        f.fetch_massing(BOX, sys.argv[2] if len(sys.argv) > 2 else None, MASSING)
        return
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0131', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('CNE OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
