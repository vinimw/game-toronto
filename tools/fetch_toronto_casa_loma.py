#!/usr/bin/env python3
"""Spec 0084 (V15.02): archive the OSM data between 6 Parkwood Ave and Casa Loma.

  python3 tools/fetch_toronto_casa_loma.py [osm|trees]

The box runs from St Clair Ave W (north, overlapping the Parkwood box of spec 0077) down the escarpment to
Davenport Rd (south), and from Bathurst St (west) to Spadina Rd / Poplar Plains (east): Casa Loma (1 Austin
Terrace), Austin Terrace, Spadina Rd, Walmer Rd, Wells Hill Ave, Lyndhurst Ave, the Baldwin Steps and the
residential blocks in between. Every OSM Map API tile of the box, contributor metadata dropped
(tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0. The importer merges it *under* the
older archives, so elements already archived (the approved Parkwood sectors, spec 0081) do not change.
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
BOX = (43.6745, -79.4190, 43.6865, -79.4030)  # (south, west, north, east), WGS84
OUTPUT = DATA / 'toronto-casa-loma.osm-source.json.gz'
TREES = DATA / 'toronto-casa-loma-trees.json.gz'


def main():
    if (sys.argv[1] if len(sys.argv) > 1 else 'osm') == 'trees':
        f.fetch_trees(['11', '12'], BOX, TREES)
        return
    f.fetch_osm_corridor(BOX, OUTPUT, reach=math.inf)
    body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
    body.update({'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0084', 'bboxWgs84': list(BOX)})
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Casa Loma OSM', len(body['elements']), 'elements ->', OUTPUT)


if __name__ == '__main__':
    main()
