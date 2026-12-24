#!/usr/bin/env python3
"""Spec 0134: the ground east of the main grid (Danforth Ave to Woodbine Ave and down to Lake Shore), as a patch of public/data/toronto-terrain.json.

North York Centre is 4 km north of the main grid's edge. Growing the whole 11 km wide grid up there would add a million cells nobody
walks on, so the area is a patch of its own: the same 8 m lattice carried on (`col0`, `row0` are lattice indices of its north-west cell;
rows north of the grid are negative), the same source and datum (HRDEM 2 m DTM averaged to 8 m). src/toronto-ground.js reads it.
Needs rasterio and numpy (run it from a throwaway venv). Idempotent: the patch of this name is replaced.

  python3 tools/extend_terrain_woodbine_link.py
"""
import base64
import json
import math
import pathlib

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject

ROOT = pathlib.Path(__file__).resolve().parents[1]
TERRAIN = ROOT / 'public' / 'data' / 'toronto-terrain.json'
SOURCE = 'https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-2m/8_2-mosaic-2m-dtm.tif'
NAME = 'woodbine-link'
LAT0, LON0 = 43.65235, -79.465
BOX = (10400, -4400, 13700, -300)  # local metres: west, north, east, south


def main():
    body = json.loads(TERRAIN.read_text())
    south, west, north, east = body['bboxWgs84']
    dx, dy = (east - west) / (body['width'] - 1), (north - south) / (body['height'] - 1)
    k = 111_320 * math.cos(math.radians(LAT0))
    lon, lat = lambda x: LON0 + x / k, lambda z: LAT0 - z / 111_320
    col0, col1 = math.floor((lon(BOX[0]) - west) / dx), math.ceil((lon(BOX[2]) - west) / dx)
    row0, row1 = math.floor((north - lat(BOX[1])) / dy), math.ceil((north - lat(BOX[3])) / dy)
    cols, rows = col1 - col0 + 1, row1 - row0 + 1
    dst = np.full((rows, cols), np.nan, dtype='float32')
    with rasterio.open(SOURCE) as source:
        reproject(rasterio.band(source, 1), dst, dst_crs='EPSG:4326',
                  dst_transform=from_origin(west + col0 * dx - dx / 2, north - row0 * dy + dy / 2, dx, dy), dst_nodata=np.nan, resampling=Resampling.average)
    empty = ~np.isfinite(dst)
    if empty.any():  # the lake has no bare-earth value: it takes the lake's level (74.7 m, CGVD2013)
        dst = np.where(empty, np.float32(74.7), dst)
    cm = np.clip(np.rint(dst * 100), 0, 40000).astype('<u2')
    patch = {'name': NAME, 'spec': '0134', 'col0': col0, 'row0': row0, 'width': cols, 'height': rows, 'encoding': 'uint16-le-base64',
             'emptyCells': int(empty.sum()), 'source': SOURCE, 'extracted': '2026-12-24', 'data': base64.b64encode(cm.tobytes()).decode()}
    body['patches'] = [p for p in body.get('patches', []) if p['name'] != NAME] + [patch]
    TERRAIN.write_text(json.dumps(body, separators=(',', ':')) + '\n')
    print('patch', col0, row0, cols, 'x', rows, 'range m', float(cm.min()) / 100, float(cm.max()) / 100, 'empty', int(empty.sum()))


if __name__ == '__main__':
    main()
