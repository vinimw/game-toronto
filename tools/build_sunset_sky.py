#!/usr/bin/env python3
"""Spec 0114: public/assets/sunset/riverdale-sky.webp, the sky of the Riverdale Park sunset (src/sunset.js).

  python3 tools/build_sunset_sky.py

Painted by this script from noise and colour ramps: no photograph is used. The picture is a panorama: across, the compass bearing 0 to 360 degrees
(clockwise from north); down, the elevation from TOP to BOTTOM degrees. The sun stands at SUN; clouds lie on a flat layer, so they
shrink toward the horizon, lit from below and rimmed with gold near the sun. Colours are display colours: the game shows them without tone mapping.
"""
import pathlib

import numpy as np
from PIL import Image

OUTPUT = pathlib.Path(__file__).resolve().parents[1] / 'public' / 'assets' / 'sunset' / 'riverdale-sky.webp'
WIDTH, HEIGHT = 4096, 1024
TOP, BOTTOM = 90.0, -6.0
SUN = (237.0, 4.6)  # bearing and elevation, degrees: the winter sunset in Toronto, just right of the towers seen from the lookout


def noise(rng, u, v, size=256):
    """Smooth value noise with period `size`, 0 to 1."""
    grid = rng.random((size, size), dtype=np.float32)
    i, j = np.floor(u).astype(np.int64), np.floor(v).astype(np.int64)
    a, b = (u - i).astype(np.float32), (v - j).astype(np.float32)
    a, b = a * a * a * (a * (a * 6 - 15) + 10), b * b * b * (b * (b * 6 - 15) + 10)
    g = lambda x, y: grid[y % size, x % size]
    return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b


def fbm(seed, u, v, octaves):
    rng, total, amp, norm = np.random.default_rng(seed), 0, 1.0, 0
    for k in range(octaves):
        total = total + amp * noise(rng, u * 2 ** k + 17.3 * k, v * 2 ** k - 9.1 * k)
        norm += amp
        amp *= .52
    return total / norm


def ramp(t, stops):
    """Colour ramp over t: stops [(t, hex)]."""
    ts = [s[0] for s in stops]
    rgb = np.array([[(s[1] >> k) & 255 for k in (16, 8, 0)] for s in stops], np.float32) / 255
    return np.stack([np.interp(t, ts, rgb[:, k]) for k in range(3)], -1).astype(np.float32)


smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t[..., None]


def main():
    bearing = np.radians((np.arange(WIDTH, dtype=np.float32) + .5) / WIDTH * 360)[None, :]
    elevation = (TOP + (BOTTOM - TOP) * (np.arange(HEIGHT, dtype=np.float32) + .5) / HEIGHT)[:, None]
    el = np.radians(elevation)
    x, y, z = np.sin(bearing) * np.cos(el), np.broadcast_to(np.sin(el), (HEIGHT, WIDTH)), -np.cos(bearing) * np.cos(el)
    sb, se = np.radians(SUN[0]), np.radians(SUN[1])
    sun = np.degrees(np.arccos(np.clip(x * np.sin(sb) * np.cos(se) + y * np.sin(se) - z * np.cos(sb) * np.cos(se), -1, 1)))
    side = (1 + np.cos(bearing - sb)) / 2  # 1 under the sun, 0 opposite
    side = np.broadcast_to(side ** 1.6, sun.shape)
    h = np.clip(np.broadcast_to(elevation, sun.shape), 0, 90)

    warm = ramp(h, [(0, 0xffb469), (2.5, 0xffa765), (6, 0xf99d78), (11, 0xe6a097), (18, 0xb9a0b4), (28, 0x8398bd), (45, 0x587cae), (90, 0x3a5d95)])
    cool = ramp(h, [(0, 0xb49aae), (4, 0xc3a0b1), (9, 0xb3a1bd), (16, 0x92a0c2), (28, 0x6d8db9), (45, 0x5078ab), (90, 0x3a5d95)])
    sky = mix(cool, warm, side)
    sky = mix(sky, np.array([1., .80, .48], np.float32), .72 * np.exp(-(sun / 9) ** 1.25))
    sky = mix(sky, np.array([1., .93, .72], np.float32), .85 * np.exp(-(sun / 3.2) ** 1.5))

    # Clouds on a flat layer overhead, drawn out along one wind direction.
    reach = 1 / (np.maximum(y, 0) + .055)
    cu, cv = x * reach, z * reach
    a, b = cu * .83 + cv * .56, -cu * .56 + cv * .83
    billow = fbm(11, a * 1.15 + 40, b * 2.3 + 40, 7)
    warp = fbm(5, a * .5 + 90, b * .9 + 20, 3)
    density = billow * .72 + warp * .38
    cover = smooth(.545, .70, density) * smooth(1.2, 6, h) * (1 - .75 * smooth(34, 70, h))
    thick = smooth(.60, .80, density)
    lit = ramp(h, [(0, 0xffb26a), (6, 0xffa36f), (14, 0xf9a183), (26, 0xf0ae9d), (45, 0xdfb7b4), (90, 0xc4b3c0)])
    away = ramp(h, [(0, 0xb996a8), (8, 0xcb9dab), (20, 0xc7a6b8), (45, 0xb3a9c0), (90, 0xa5a6c0)])
    shade = ramp(h, [(0, 0xc07d72), (8, 0xa87a8b), (20, 0x8b7f9e), (45, 0x7482a5), (90, 0x647aa3)])
    cloud = mix(mix(away, lit, np.clip(side * 1.15, 0, 1)), shade, thick * .78)
    rim = (smooth(.52, .60, density) - smooth(.60, .68, density)) * np.exp(-sun / 30)
    cloud = mix(cloud, np.array([1., .86, .62], np.float32), np.clip(rim * .9, 0, 1))
    sky = mix(sky, cloud, cover * .92)

    # Long thin bars low over the skyline, and high wisps.
    bars = fbm(23, np.broadcast_to(np.sin(bearing) * 2.2 + 5, sun.shape), np.broadcast_to(h * .62 + np.cos(bearing) * 1.5 + 7, sun.shape), 5)
    low = smooth(.56, .68, bars) * smooth(1.6, 3.4, h) * (1 - smooth(9, 15, h))
    sky = mix(sky, mix(np.full(sky.shape, .0, np.float32) + np.array([.66, .47, .55], np.float32), np.array([.93, .53, .40], np.float32), side), low * .62)
    wisps = fbm(31, a * .8 + 3, b * 5.5 + 3, 6)
    sky = mix(sky, np.array([1., .80, .72], np.float32), .26 * smooth(.54, .80, wisps) * smooth(.42, .66, fbm(47, a * 1.6 + 8, b * 2.1 + 8, 4)) * smooth(12, 30, h) * (1 - cover))

    # The sun: a pale disc through the haze, with its glow over everything near it.
    sky = mix(sky, np.array([1., .90, .62], np.float32), .55 * np.exp(-(sun / 2.2) ** 1.6))
    sky = mix(sky, np.array([1., .985, .90], np.float32), 1 - smooth(.62, .82, sun))
    # Haze at the horizon and below it.
    haze = mix(np.full(sky.shape, 0, np.float32) + np.array([.71, .61, .68], np.float32), np.array([1., .72, .44], np.float32), side)
    sky = mix(sky, haze, .8 * (1 - smooth(-1, 2.2, np.broadcast_to(elevation, sun.shape))))
    grain = np.random.default_rng(3).random(sky.shape, dtype=np.float32) - .5
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray((np.clip(sky * 255 + grain * 1.6, 0, 255)).astype(np.uint8)).save(OUTPUT, quality=93, method=5)
    print(OUTPUT.name, f'{OUTPUT.stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    main()
