#!/usr/bin/env python3
"""Spec 0077 (V11): grow public/data/toronto-terrain.json north to Midtown (Eglinton and St Clair West).

Same 8 m grid, same columns, same datum and source (HRDEM 2 m DTM averaged to 8 m). The new rows lie
north of the old north edge; they are stored compactly in `northRows` (unsigned 16-bit centimetres,
little-endian, base64, row-major from the new north edge) and src/toronto-ground.js puts them in front
of `heightsCm` before the grid is validated. `height` and `bboxWgs84` describe the whole, expanded grid.
Needs rasterio and numpy (run it from a throwaway venv). Idempotent: an existing `northRows` is rebuilt.

  python3 tools/extend_terrain_midtown.py [--north 43.7135]
"""
import argparse
import base64
import json
import pathlib

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject

ROOT = pathlib.Path(__file__).resolve().parents[1]
TERRAIN = ROOT / 'public' / 'data' / 'toronto-terrain.json'
SOURCE = 'https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-2m/8_2-mosaic-2m-dtm.tif'


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--north', type=float, default=43.7135)
    args = parser.parse_args()
    body = json.loads(TERRAIN.read_text())
    old = body.pop('northRows', None)
    south, west, north, east = body['bboxWgs84']
    cols, rows = body['width'], body['height']
    dy = (north - south) / (rows - 1)
    dx = (east - west) / (cols - 1)
    if old:  # undo a previous run: the grid without its north rows
        rows -= old['rows']
        north = north - old['rows'] * dy
    extra = int(np.ceil((args.north - north) / dy))
    new_north = north + extra * dy
    dst = np.full((extra, cols), np.nan, dtype='float32')
    with rasterio.open(SOURCE) as source:
        reproject(rasterio.band(source, 1), dst, dst_crs='EPSG:4326',
                  dst_transform=from_origin(west - dx / 2, new_north + dy / 2, dx, dy), dst_nodata=np.nan, resampling=Resampling.average)
    empty = ~np.isfinite(dst)
    if empty.any():  # no water up here; a hole takes the mean of the row
        means = np.nanmean(np.where(empty, np.nan, dst), axis=1, keepdims=True)
        dst = np.where(empty, means, dst)
    cm = np.clip(np.rint(dst * 100), 0, 40000).astype('<u2')
    body['bboxWgs84'] = [south, west, new_north, east]
    body['height'] = rows + extra
    body['maximumMeters'] = round(max(body['maximumMeters'], float(cm.max()) / 100), 2)
    body['minimumMeters'] = round(min(body['minimumMeters'], float(cm.min()) / 100), 2)
    body['northRows'] = {'spec': '0077', 'rows': extra, 'encoding': 'uint16-le-base64', 'emptyCells': int(empty.sum()),
                         'source': SOURCE, 'extracted': '2026-12-19', 'data': base64.b64encode(cm.tobytes()).decode()}
    TERRAIN.write_text(json.dumps(body, separators=(',', ':')) + '\n')
    print('north rows', extra, 'new north', new_north, 'grid', cols, 'x', rows + extra, 'range m', float(cm.min()) / 100, float(cm.max()) / 100,
          'empty', int(empty.sum()))


if __name__ == '__main__':
    main()
