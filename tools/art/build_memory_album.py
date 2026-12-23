#!/usr/bin/env python3
"""Spec 0125: pictures of the memory album.

  python3 tools/art/build_memory_album.py <photos-dir> [album-model.png]

<photos-dir> has the PNG files of tools/review/memory-covers.mjs. The bed's cover comes from the postcard
approved by the owner. The optional second argument is the album model sent by the owner: its skyline and
cherry tree become the header (only needed to rebuild header.webp).
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/assets/memories/album'
SIZE = (840, 600)
# Photo -> crop box (left, top, right, bottom) in the 1000 x 700 photo, all 7:5.
CROPS = {
    'home-bathtub': (60, 0, 760, 500),
    'home-balcony': (190, 120, 1000, 698),
    'memory-001': (0, 0, 1000, 700),
}


def save(image, name, quality=82):
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f'{name}.webp'
    image.save(path, 'WEBP', quality=quality, method=6)
    print(path.relative_to(ROOT), image.size, path.stat().st_size)


def header(model):
    """The right half of the header, with the painted close button covered by blossoms from beside it."""
    art = Image.open(model).convert('RGB').crop((850, 84, 1522, 220))
    button = (603, 14, 662, 72)
    patch = art.crop((button[0] - 62, button[1], button[2] - 62, button[3]))
    mask = Image.new('L', patch.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((3, 3, patch.width - 4, patch.height - 4), 14, fill=255)
    art.paste(patch, button[:2], mask.filter(ImageFilter.GaussianBlur(1.5)))
    save(art.resize((art.width * 2, art.height * 2), Image.LANCZOS), 'header', 86)


def main():
    photos = Path(sys.argv[1])
    for name, box in CROPS.items():
        save(Image.open(photos / f'{name}.png').convert('RGB').crop(box).resize(SIZE, Image.LANCZOS), name)
    postcard = Image.open(ROOT / 'docs/references/memories/cama-postcard-aprovado-v3.webp').convert('RGB')
    save(postcard.crop((170, 235, 660, 585)).resize(SIZE, Image.LANCZOS), 'home-bed')
    if len(sys.argv) > 2:
        header(sys.argv[2])


if __name__ == '__main__':
    main()
