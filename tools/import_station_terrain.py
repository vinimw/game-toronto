#!/usr/bin/env python3
"""Sample the HRDEM bare-earth DTM for the High Park → station corridor strip (docs/specs/0015).

The strip uses the SAME columns and steps as public/data/high-park-terrain.json and
adds rows north of it. Its southern row is the main grid's northern row: those values
are copied from the main file so the two meshes share identical vertices.

  python tools/import_station_terrain.py tools/data/high-park-station-hrdem.tif public/data/high-park-station-terrain.json --download
"""
import argparse
import hashlib
import json
import math
import sys
from pathlib import Path

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling, transform_bounds
from rasterio.windows import from_bounds

sys.path.insert(0, str(Path(__file__).resolve().parent))
from import_station_corridor import BBOX, FIRST_COLUMN, LAST_COLUMN, ROWS  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
MAIN = ROOT / 'public' / 'data' / 'high-park-terrain.json'
SOURCE = 'https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-2m/8_2-mosaic-2m-dtm.tif'


def crop(path):
    south, west, north, east = BBOX
    with rasterio.open(SOURCE) as source:
        bounds = transform_bounds('EPSG:4326', source.crs, west-.0002, south-.0002, east+.0002, north+.0002, densify_pts=21)
        window = from_bounds(*bounds, source.transform)
        left, top = math.floor(window.col_off), math.floor(window.row_off)
        right, bottom = math.ceil(window.col_off+window.width), math.ceil(window.row_off+window.height)
        window = rasterio.windows.Window(left, top, right-left, bottom-top)
        profile = source.profile.copy()
        profile.update(width=int(window.width), height=int(window.height), transform=source.window_transform(window),
                       compress='deflate', tiled=False, blockxsize=None, blockysize=None)
        with rasterio.open(path, 'w', **profile) as output:
            output.write(source.read(1, window=window), 1)


def convert(path, output):
    main = json.loads(MAIN.read_text())
    south, west, north, east = BBOX
    cols, rows = LAST_COLUMN-FIRST_COLUMN+1, ROWS+1
    dx, dy = (east-west)/(cols-1), (north-south)/(rows-1)
    dst = np.full((rows, cols), np.nan, dtype='float32')
    with rasterio.open(path) as source:
        reproject(rasterio.band(source, 1), dst, dst_crs='EPSG:4326',
                  dst_transform=from_origin(west-dx/2, north+dy/2, dx, dy), dst_nodata=np.nan, resampling=Resampling.bilinear)
    if not np.isfinite(dst).all() or np.min(dst) < 0 or np.max(dst) > 400:
        raise ValueError('Incomplete or invalid terrain coverage')
    heights = np.rint(dst*100).astype(int)
    shared = np.array(main['heightsCm'][FIRST_COLUMN:LAST_COLUMN+1])
    seam = int(np.max(np.abs(heights[-1]-shared)))
    heights[-1] = shared  # Southern row = main grid's northern row, exactly.
    output.write_text(json.dumps({
        'version': 1, 'source': SOURCE, 'license': 'Open Government Licence – Canada', 'datum': 'CGVD2013',
        'sourceCellMeters': 2, 'bboxWgs84': list(BBOX), 'sourceSha256': hashlib.sha256(path.read_bytes()).hexdigest(),
        'width': cols, 'height': rows, 'zeroMeters': main['zeroMeters'], 'parentColumn': FIRST_COLUMN,
        'seamReplacedMaxCm': seam, 'minimumMeters': round(float(dst.min()), 2), 'maximumMeters': round(float(dst.max()), 2),
        'heightsCm': heights.ravel().tolist(),
    }, separators=(',', ':'))+'\n')
    print(f'Terreno do corredor: {cols}x{rows}, costura substituída (máx. {seam} cm), {dst.min():.2f}–{dst.max():.2f} m')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--download', action='store_true')
    args = parser.parse_args()
    if args.download:
        crop(args.source)
    convert(args.source, args.output)
