#!/usr/bin/env python3
"""Spec 0087: archive the OSM data of St Clair Ave from the Midtown archive's east edge to Yonge St.

  python3 tools/fetch_toronto_stclair.py

The box runs along St Clair Ave W/E from Spadina Rd's east side to St Clair Station (Yonge St): the surface
streetcar right of way (OSM ways 551680885 and 551680887) between St Clair West and St Clair stations. Every OSM
Map API tile of the box, contributor metadata dropped (tools/fetch_toronto_sources.py). © OpenStreetMap
contributors, ODbL 1.0. The importer merges it *under* the older archives, so what is already archived does not change.
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.6838, -79.4075, 43.6918, -79.3915)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-stclair.osm-source.json.gz'


def main():
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0087', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('St Clair OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
