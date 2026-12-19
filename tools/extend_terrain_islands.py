#!/usr/bin/env python3
"""Spec 0074 (V8): append rows to public/data/toronto-terrain.json so the grid reaches Centre Island.

Same 8 m grid, same columns, same datum (heightsCm are absolute metres x 100; zeroMeters is the
landing point of High Park). Rows come from the same HRDEM 2 m DTM averaged to 8 m. Cells the DTM
leaves empty (open water) are the lake's own level. Needs rasterio and numpy (not in the repo's
requirements: run it from a throwaway venv). Idempotent: it extends from the V6 row count.

  python3 tools/extend_terrain_islands.py [--rows 800]
"""
import argparse
import hashlib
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
LAKE_METERS = 75.0  # CGVD2013, the HRDEM's own lake surface (spec 0072)
V6_ROWS = 588


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--rows', type=int, default=900)
    parser.add_argument('--east', type=float, default=-79.334)  # V10 (spec 0076): Ward's Island and the Eastern Gap
    args = parser.parse_args()
    rows_total = args.rows
    body = json.loads(TERRAIN.read_text())
    south, west, north, east = body['bboxWgs84']
    cols = body['width']
    dx = (east - west) / (cols - 1)
    # The V6 file has V6_ROWS rows from its own north edge; rebuild the north edge from it.
    dy = (north - south) / (body['height'] - 1)
    old_rows = body['height']
    # V10: the grid keeps its west and north edge, gains rows to the south and columns to the east.
    # Rows 0..V6_ROWS-1 and the V9 rows (to `old_rows`) keep their cells; new cells come from the same DTM.
    old = np.array(body['heightsCm'], dtype='int32').reshape(old_rows, cols)
    new_cols = max(cols, int(round((args.east - west) / dx)) + 1)
    new_south = north - (rows_total - 1) * dy
    new_east = west + (new_cols - 1) * dx
    cm_all = np.full((rows_total, new_cols), int(LAKE_METERS * 100), dtype='int32')
    cm_all[:old_rows, :cols] = old
    land = 0
    def fill(row0, row1, col0, col1):
        nonlocal land
        dst = np.full((row1 - row0, col1 - col0), np.nan, dtype='float32')
        with rasterio.open(SOURCE) as source:
            reproject(rasterio.band(source, 1), dst, dst_crs='EPSG:4326',
                      dst_transform=from_origin(west + col0 * dx - dx / 2, north - row0 * dy + dy / 2, dx, dy),
                      dst_nodata=np.nan, resampling=Resampling.average)
        water = ~np.isfinite(dst)
        dst[water] = LAKE_METERS
        dst[dst < LAKE_METERS - 1] = LAKE_METERS
        cm_all[row0:row1, col0:col1] = np.rint(dst * 100).astype(int)
        land += int((~water).sum())
    if rows_total > old_rows:
        fill(old_rows, rows_total, 0, cols)
    if new_cols > cols:
        fill(0, rows_total, cols, new_cols)
    heights = cm_all
    extra_rows = rows_total - V6_ROWS
    dst = heights  # (size reporting below)
    body.update(bboxWgs84=[new_south, west, north, new_east], height=rows_total, width=new_cols, minimumMeters=round(float(heights.min()) / 100, 2),
                maximumMeters=round(float(heights.max()) / 100, 2), heightsCm=heights.ravel().tolist())
    body['islandExtension'] = {'spec': '0074+0075+0076', 'rows': extra_rows, 'fromRow': V6_ROWS, 'columns': new_cols - cols, 'landCells': land, 'lakeMeters': LAKE_METERS,
                               'source': SOURCE, 'extracted': '2026-12-19'}
    TERRAIN.write_text(json.dumps(body, separators=(',', ':')) + '\n')
    print('rows', old_rows, '->', rows_total, 'cols', cols, '->', new_cols, 'south', new_south, 'east', new_east, 'land cells in extension', land,
          'range', body['minimumMeters'], body['maximumMeters'])


if __name__ == '__main__':
    main()
