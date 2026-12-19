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
    parser.add_argument('--rows', type=int, default=880)
    rows_total = parser.parse_args().rows
    body = json.loads(TERRAIN.read_text())
    south, west, north, east = body['bboxWgs84']
    cols = body['width']
    dx = (east - west) / (cols - 1)
    # The V6 file has V6_ROWS rows from its own north edge; rebuild the north edge from it.
    dy = (north - south) / (body['height'] - 1)
    old_rows = body['height']
    base = np.array(body['heightsCm'][:V6_ROWS * cols], dtype='int32').reshape(V6_ROWS, cols)
    new_south = north - (rows_total - 1) * dy
    extra_rows = rows_total - V6_ROWS
    # Rows below the V6 edge: cell centres at north - j*dy.
    dst = np.full((extra_rows, cols), np.nan, dtype='float32')
    top = north - V6_ROWS * dy
    with rasterio.open(SOURCE) as source:
        reproject(rasterio.band(source, 1), dst, dst_crs='EPSG:4326',
                  dst_transform=from_origin(west - dx / 2, top + dy / 2, dx, dy),
                  dst_nodata=np.nan, resampling=Resampling.average)
    water = ~np.isfinite(dst)
    dst[water] = LAKE_METERS
    dst[dst < LAKE_METERS - 1] = LAKE_METERS
    cm = np.rint(dst * 100).astype(int)
    heights = np.vstack([base, cm])
    land = int((~water).sum())
    body.update(bboxWgs84=[new_south, west, north, east], height=rows_total, minimumMeters=round(float(heights.min()) / 100, 2),
                maximumMeters=round(float(heights.max()) / 100, 2), heightsCm=heights.ravel().tolist())
    body['islandExtension'] = {'spec': '0074+0075', 'rows': extra_rows, 'fromRow': V6_ROWS, 'landCells': land, 'lakeMeters': LAKE_METERS,
                               'source': SOURCE, 'extracted': '2026-12-19'}
    TERRAIN.write_text(json.dumps(body, separators=(',', ':')) + '\n')
    print('rows', old_rows, '->', rows_total, 'south', new_south, 'land cells in extension', land, 'of', dst.size,
          'range', body['minimumMeters'], body['maximumMeters'])


if __name__ == '__main__':
    main()
