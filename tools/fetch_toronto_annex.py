#!/usr/bin/env python3
"""Spec 0089 (revisão 1): archive the OSM data between Casa Loma and the Bloor St corridor (Annex, Yorkville, Dupont).

  python3 tools/fetch_toronto_annex.py [osm|trees]

The box runs from the north edge of the V4 corridor archive (just north of Bloor St W) up to Davenport Rd / Dupont St and
the south edge of the St Clair archive, from Christie St to University Ave and Queen's Park: the Annex, Yorkville and
Casa Loma's south slope. Every OSM Map API tile of the box, contributor metadata dropped (tools/fetch_toronto_sources.py).
© OpenStreetMap contributors, ODbL 1.0. The importer merges it *under* the older archives and keeps only what lies outside
them, so approved sectors do not change. Street trees: City of Toronto Street Tree Data (OGL – Toronto), wards 10, 11 and 12.
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.6690, -79.4215, 43.6840, -79.3880)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-annex.osm-source.json.gz'
TREES = DATA / 'toronto-annex-trees.json.gz'


def main():
    if (sys.argv[1] if len(sys.argv) > 1 else 'osm') == 'trees':
        f.fetch_trees(['10', '11', '12'], BOX, TREES)
        return
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0089', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Annex OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
