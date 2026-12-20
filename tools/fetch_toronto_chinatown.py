#!/usr/bin/env python3
"""Spec 0082 (V15): archive the OSM data of Chinatown and Baldwin Village.

  python3 tools/fetch_toronto_chinatown.py

The box runs from Queen St W (south) to College St (north) and from Bellevue Ave / Kensington (west) to
University Ave (east): Spadina Ave and Dundas St W, Baldwin St (Street Grill Bar, 20 Baldwin St) and the walk
from St Patrick Station along Dundas St W. Every OSM Map API tile of the box, contributor metadata dropped
(tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0. The importer merges it *under* the
older archives, so elements already archived (the approved V4 sectors along University Ave) do not change.
Street trees already come from the V4 file (wards 10 and 11 cover the box).
"""
import gzip
import json
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
BOX = (43.6480, -79.4040, 43.6595, -79.3875)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-chinatown.osm-source.json.gz'


def main():
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0082', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Chinatown OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
