#!/usr/bin/env python3
"""Spec 0122: public/assets/sky/city-clouds.webp, the clouds of the city's daytime sky (src/city-sky.js).

  python3 tools/build_city_sky.py [--preview]

No photograph is used: a field of cumulus is grown in a periodic volume from noise, lit by the scene's own sun and seen from the
ground. The picture is a panorama: across, the compass bearing 0 to 360 degrees; down, from the zenith to the horizon, with more
rows near the horizon (`elevation_of`, the same curve as `elevationAt` in src/city-sky.js). It holds no sky colours, only two masks:
red is how much cloud covers the sky, green how much sunlight the cloud gives back. The shader colours them.
"""
import multiprocessing
import pathlib
import sys

import numpy as np
from PIL import Image

OUTPUT = pathlib.Path(__file__).resolve().parents[1] / 'public' / 'assets' / 'sky' / 'city-clouds.webp'
WIDTH, HEIGHT, STEPS = (1024, 192, 72) if '--preview' in sys.argv else (4096, 768, 120)
CELL = .025                    # km per cell of the volumes
SIZE, LAYERS = 640, 56         # the cloud field repeats every 16 km and is 1.4 km deep
DETAIL = 128                   # the billow noise repeats every 3.2 km
BASE = .95                     # km above the ground
SUN = (310.0, 34.0)            # the scene's sun (src/visual-settings.js), a little higher so the clouds' flanks are lit
rng = np.random.default_rng(29)

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def elevation_of(t):
    """Degrees of elevation at t (0 horizon, 1 zenith)."""
    return 90 * (.35 * t + .65 * t * t)


def value_noise(size, period):
    """Periodic 2D value noise on a size x size grid with `period` cells of noise across."""
    grid, p = rng.random((period, period), dtype=np.float32), np.arange(size) * period / size
    i = np.floor(p).astype(int)
    f = (p - i).astype(np.float32)
    f, j = f * f * (3 - 2 * f), (i + 1) % period
    rows = grid[:, i] * (1 - f) + grid[:, j] * f
    return rows[i] * (1 - f)[:, None] + rows[j] * f[:, None]


def worley(size, period):
    """Periodic 3D cell noise: 1 at the cells' points, 0 far from them. Billows, once summed over octaves."""
    points = rng.random((period, period, period, 3), dtype=np.float32)
    p = np.arange(size, dtype=np.float32) * period / size
    i = np.floor(p).astype(int)
    f, best = p - i, np.full((size,) * 3, 9, np.float32)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                q = points[((i + a) % period)[:, None, None], ((i + b) % period)[None, :, None], ((i + c) % period)[None, None, :]]
                best = np.minimum(best, (q[..., 0] + a - f[:, None, None]) ** 2 + (q[..., 1] + b - f[None, :, None]) ** 2 + (q[..., 2] + c - f[None, None, :]) ** 2)
    return 1 - np.clip(np.sqrt(best), 0, 1)


def sample(volume, x, y, z):
    """Trilinear, in cells: periodic across (x, z), clamped in height (y) unless the volume is a cube."""
    ny, n, _ = volume.shape
    cube = ny == n
    i, j, k = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32), np.floor(z).astype(np.int32)
    a, b, c = (x - i).astype(np.float32), (y - j).astype(np.float32), (z - k).astype(np.float32)
    wrap = (lambda v: v % ny) if cube else (lambda v: np.clip(v, 0, ny - 1))
    i0, i1, j0, j1, k0, k1 = i % n, (i + 1) % n, wrap(j), wrap(j + 1), k % n, (k + 1) % n
    flat = volume.ravel()
    at = lambda jj, kk, ii: flat[(jj * n + kk) * n + ii]
    low = (at(j0, k0, i0) * (1 - a) + at(j0, k0, i1) * a) * (1 - c) + (at(j0, k1, i0) * (1 - a) + at(j0, k1, i1) * a) * c
    high = (at(j1, k0, i0) * (1 - a) + at(j1, k0, i1) * a) * (1 - c) + (at(j1, k1, i0) * (1 - a) + at(j1, k1, i1) * a) * c
    return low * (1 - b) + high * b


volumes = {}


def render_row(row):
    """Cloud cover and light along one row of the picture: every ray crosses the layer of clouds."""
    field, light, columns, billow = (volumes[k] for k in ('field', 'light', 'columns', 'billow'))
    noise = np.random.default_rng(1000 + row)
    bearing = (np.arange(WIDTH) + .5) / WIDTH * 2 * np.pi
    el = np.radians(elevation_of(1 - (row + .5) / HEIGHT))
    near, far = BASE / np.sin(el), (BASE + LAYERS * CELL) / np.sin(el)
    if near > 34:
        return np.zeros(WIDTH, np.float32), np.zeros(WIDTH, np.float32)
    length = (min(far, near + 14) - near) / STEPS
    s = near + (np.arange(STEPS)[:, None] + noise.random((1, WIDTH))) * length
    flat = s * np.cos(el) / CELL
    x, z, y = flat * np.sin(bearing) + 91, -flat * np.cos(bearing) + 233, (s * np.sin(el) - BASE) / CELL
    hit = columns[np.floor(z).astype(int) % SIZE, np.floor(x).astype(int) % SIZE]
    body, glow = np.zeros(x.shape, np.float32), np.zeros(x.shape, np.float32)
    px, py, pz = x[hit], y[hit], z[hit]
    # Finer billows than the volume's cells hold, less of them far away.
    fine = sample(billow, px * 4.3, py * 4.3, pz * 4.3) - .5
    body[hit] = smooth(0, .2, sample(field, px, py, pz) + fine * .30 * min(1, 9 / near))
    glow[hit] = np.clip(sample(light, px, py, pz) + fine * .16, 0, 1)
    opacity = 1 - np.exp(-body * length / CELL * .55)
    through = np.cumprod(np.concatenate([np.ones((1, WIDTH), np.float32), 1 - opacity[:-1]]), 0)
    weight = through * opacity
    total = weight.sum(0)
    return total, (weight * glow).sum(0) / np.maximum(total, 1e-4)


def main():
    billow = worley(DETAIL, 6) * .55 + worley(DETAIL, 13) * .29 + worley(DETAIL, 27) * .16
    billow = (billow - billow.min()) / (billow.max() - billow.min())

    # Where the clouds stand: patches of clouds with clear sky between them, each a heap with a flat foot.
    cover = value_noise(SIZE, 11) * .5 + value_noise(SIZE, 23) * .32 + value_noise(SIZE, 49) * .18
    cover = cover + (value_noise(SIZE, 4) - .5) * .22
    heap = np.clip((cover - np.quantile(cover, .72)) / (np.quantile(cover, .995) - np.quantile(cover, .72)), -1, 1)
    height = np.arange(LAYERS, dtype=np.float32) / LAYERS
    field = np.empty((LAYERS, SIZE, SIZE), np.float32)
    tile = np.arange(SIZE) % DETAIL
    for j in range(LAYERS):
        puff = billow[j % DETAIL][np.ix_(tile, tile)]
        # Heaps grow taller where the cover is stronger; the noise carves their sides and tops into billows.
        field[j] = heap * 1.25 - height[j] ** 1.15 * 1.05 + (puff - .52) * (.35 + .75 * smooth(0, .3, height[j]))
        field[j] -= (1 - smooth(0, .07, height[j])) * .5
    density = smooth(0, .22, field)

    # Sunlight that reaches each cell: how much cloud stands between it and the sun.
    b, e = np.radians(SUN[0]), np.radians(SUN[1])
    sun = np.array([np.sin(b) * np.cos(e), np.sin(e), -np.cos(b) * np.cos(e)])
    depth = np.zeros_like(density)
    reach = 0
    for step in (1, 2, 3, 4, 6, 9, 13, 18):
        reach += step
        dx, dy, dz = np.rint(sun * reach).astype(int)
        moved = np.roll(density, (-dz, -dx), (1, 2))
        depth[:LAYERS - dy or None] += moved[dy:] * step
    light = np.exp(-depth * .085) * .78 + np.exp(-depth * .02) * .22
    # The sky lights the tops more than the feet.
    light = light * .74 + (.05 + .21 * np.sqrt(height))[:, None, None]
    columns = density.max(0) > 0
    for shift in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        columns |= np.roll(columns, shift, (0, 1))

    volumes.update(field=field, light=light, columns=columns, billow=billow)
    with multiprocessing.get_context('fork').Pool() as pool:  # the rows share the volumes and don't depend on each other
        rows = pool.map(render_row, range(HEIGHT), chunksize=8)
    covered, lit = (np.stack([row[k] for row in rows]).astype(np.float32) for k in (0, 1))
    # The light of the nearest cloud continues past its edge, or its rim would darken where the texture is filtered.
    base, share = lit * covered + 7e-4, covered + 1e-3  # clear sky far from any cloud holds an even value
    for reach in (1, 2, 4, 8, 16, 32):
        for axis in (0, 1):
            base = base + .5 * (np.roll(base, reach, axis) + np.roll(base, -reach, axis))
            share = share + .5 * (np.roll(share, reach, axis) + np.roll(share, -reach, axis))
    lit = np.where(covered > .02, lit, 0) * np.clip(covered * 4, 0, 1) + base / share * (1 - np.clip(covered * 4, 0, 1))
    red, green = (np.clip(v * 255 + rng.random(v.shape) - .5, 0, 255).astype(np.uint8) for v in (covered, lit))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    out = OUTPUT if '--preview' not in sys.argv else pathlib.Path('/tmp/city-clouds-preview.webp')
    Image.fromarray(np.stack([red, green, green], -1)).save(out, quality=88, method=6)
    print(out, f'{out.stat().st_size / 1024:.0f} KB', f'covered {covered.mean():.2f}')


if __name__ == '__main__':
    main()
