#!/usr/bin/env python3
"""Spec 0101: archive the OSM data south of Bloor St W, from Lansdowne Ave to Spadina Ave (and the strip just east of it) and from Bloor down to the terrain's south edge
(Parkdale east, Little Portugal, Trinity-Bellwoods, Queen West, Liberty Village, Kensington Market, Alexandra Park, Fort York).

  python3 tools/fetch_toronto_south.py [osm|trees]

Every OSM Map API tile of the box, contributor metadata dropped (tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0.
The importer merges it *under* the older archives and keeps only what lies outside them, so approved sectors do not change.
Street trees: City of Toronto Street Tree Data (OGL – Toronto), wards 4, 9, 10 and 11.
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.6370, -79.4480, 43.6665, -79.3990)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-south.osm-source.json.gz'
TREES = DATA / 'toronto-south-trees.json.gz'


def main():
    if (sys.argv[1] if len(sys.argv) > 1 else 'osm') == 'trees':
        f.fetch_trees(['04', '4', '09', '9', '10', '11'], BOX, TREES)
        return
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0101', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('South OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
