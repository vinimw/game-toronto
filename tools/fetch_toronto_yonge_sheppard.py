#!/usr/bin/env python3
"""Spec 0109: archive the OSM data around Yonge St and Sheppard Ave (North York Centre), from Highway 401 to north of
Mel Lastman Square and from west of Beecroft Rd to east of Willowdale Ave.

  python3 tools/fetch_toronto_yonge_sheppard.py [osm|trees|massing]

Every OSM Map API tile of the box, contributor metadata dropped (tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0.
Street trees: City of Toronto Street Tree Data (OGL – Toronto), ward 18 and its neighbours. Heights: City of Toronto 3D Massing 2025.
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.7520, -79.4250, 43.7765, -79.3955)  # (south, west, north, east), WGS84
MASSING = DATA / 'toronto-yonge-sheppard-massing.json.gz'
OUTPUT = DATA / 'toronto-yonge-sheppard.osm-source.json.gz'
TREES = DATA / 'toronto-yonge-sheppard-trees.json.gz'


def main():
    if sys.argv[1:2] == ['massing']:
        f.fetch_massing(BOX, None, MASSING)
        return
    if (sys.argv[1] if len(sys.argv) > 1 else 'osm') == 'trees':
        f.fetch_trees(['18', '08', '8', '15'], BOX, TREES)
        return
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0109', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Yonge & Sheppard OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
