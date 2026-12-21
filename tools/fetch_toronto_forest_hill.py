#!/usr/bin/env python3
"""Spec 0085 (revisão 1): archive the OSM data of Forest Hill Village, north of the Midtown archive.

  python3 tools/fetch_toronto_forest_hill.py [osm|trees]

The box runs from the north edge of the Midtown archive (spec 0077, about Montclair Ave) to past Lonsdale Rd and Old
Forest Hill Rd, and from Bathurst St to east of Spadina Rd: the shops of Forest Hill Village on Spadina Rd. Every OSM Map
API tile of the box, contributor metadata dropped (tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0.
The importer merges it *under* the older archives and keeps only what lies north of them, so approved sectors do not change.
Street trees: City of Toronto Street Tree Data (OGL – Toronto), wards 11 and 12, inside the box.
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.6878, -79.4190, 43.6935, -79.4060)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-forest-hill.osm-source.json.gz'
TREES = DATA / 'toronto-forest-hill-trees.json.gz'


def main():
    if (sys.argv[1] if len(sys.argv) > 1 else 'osm') == 'trees':
        f.fetch_trees(['8', '12'], BOX, TREES)
        return
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0085', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Forest Hill OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
