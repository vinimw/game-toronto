#!/usr/bin/env python3
"""Spec 0134: archive the open data of the walk from Broadview Station to Woodbine Beach: Danforth Ave east to Woodbine Ave, then Woodbine Ave south to the lake.

  python3 tools/fetch_toronto_woodbine_link.py [osm|trees|massing] [local copy of the massing zip]

Every OSM Map API tile within REACH metres of the guide line, contributor metadata dropped (tools/fetch_toronto_sources.py). © OpenStreetMap contributors, ODbL 1.0.
The importer merges it *under* the older archives and keeps only what reaches outside them. Street trees and 3D Massing: City of Toronto (OGL – Toronto).
"""
import gzip
import json
import math
import pathlib
import sys
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
# (south, west, north, east), WGS84: the guide's box with the reach around it.
BOX = (43.6570, -79.3620, 43.6900, -79.3000)
# The guide line (lat, lon): Broadview Station, Danforth Ave to Woodbine Ave, then Woodbine Ave to Lake Shore Blvd.
GUIDE = ((43.6770, -79.3583), (43.6819, -79.3459), (43.6842, -79.3230), (43.6866, -79.3127), (43.6780, -79.3100), (43.6700, -79.3092), (43.6640, -79.3085))
REACH = 330  # metres each side: about 600 m wide, a block either way
OUTPUT = DATA / 'toronto-woodbine-link.osm-source.json.gz'
TREES = DATA / 'toronto-woodbine-link-trees.json.gz'
MASSING = DATA / 'toronto-woodbine-link-massing.json.gz'
WARDS = ['14', '19']  # Toronto-Danforth and Beaches-East York (2018 ward numbers)


def tiles():
    south, west, north, east = BOX
    out, lat = [], south
    while lat < north:
        lon = west
        while lon < east:
            if f.guide_distance(lat + f.TILE[0] / 2, lon + f.TILE[1] / 2, GUIDE) <= REACH + 150:
                out.append((round(lon, 4), round(lat, 4), round(min(lon + f.TILE[1], east), 4), round(min(lat + f.TILE[0], north), 4)))
            lon += f.TILE[1]
        lat += f.TILE[0]
    return out


def fetch_osm():
    elements = {}
    plan = tiles()
    for i, tile in enumerate(plan):
        body = f.get('https://api.openstreetmap.org/api/0.6/map.json?bbox=' + ','.join(f'{v:.4f}' for v in tile))
        for element in body['elements']:
            for key in f.PERSONAL:
                element.pop(key, None)
            elements[(element['type'], element['id'])] = element
        print(f'OSM tile {i + 1}/{len(plan)}', tile, len(body['elements']), 'elements', flush=True)
        time.sleep(1)
    body = {'version': '0.6', 'elements': sorted(elements.values(), key=lambda e: (e['type'], e['id'])),
            'sourceUrl': 'https://api.openstreetmap.org/api/0.6/map.json?bbox=' + ','.join(str(v) for v in (BOX[1], BOX[0], BOX[3], BOX[2])),
            'tiles': [list(t) for t in plan], 'tileReachMeters': REACH, 'extractedAt': f.now(),
            'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0134', 'bboxWgs84': list(BOX)}
    OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
    print('Woodbine link OSM', len(plan), 'tiles', len(elements), 'elements ->', OUTPUT)


def main():
    kind = sys.argv[1] if len(sys.argv) > 1 else 'osm'
    if kind == 'trees':
        f.fetch_trees(WARDS, BOX, TREES)
    elif kind == 'massing':
        f.fetch_massing(BOX, sys.argv[2] if len(sys.argv) > 2 else None, MASSING)
    else:
        fetch_osm()


if __name__ == '__main__':
    main()
