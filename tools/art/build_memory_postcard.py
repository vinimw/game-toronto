"""Spec 0123: cut the pieces of the memory postcard out of the owner's picture of the bed (memory 1).

    python3 tools/art/build_memory_postcard.py path/to/1.png [--paper]

The picture (assets/memories/1.png in the main checkout, never in the repository: spec 0128) has its words painted in. This keeps only
what is not text. The couple in their oval and the album cover go to assets/memory-uploads/memories/. With --paper it also cuts what every
postcard shares into public/assets/memories/: the paper and its worn border, the stamp, the leaves and small drawings, and the blurred
bedroom behind. The game lays them out again around real text.
Needs Pillow, NumPy and opencv-python-headless.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from postcard_layers import OUT as COUPLES

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/assets/memories'
CARD = (80, 67, 1452, 960)          # the card in the picture
OVAL = (416, 514, 331, 432)         # centre and radii of the painted oval
picture = Image.open(sys.argv[1]).convert('RGB')
pixels = np.asarray(picture).astype(np.float32)


def save(name, array, quality=88, OUT=OUT):
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray(np.clip(array, 0, 255).astype(np.uint8)).save(OUT / name, quality=quality, method=6)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grid(box):
    return np.mgrid[box[1]:box[3], box[0]:box[2]][::-1].astype(np.float32)


def oval_radius(box):
    x, y = grid(box)
    return np.hypot((x - OVAL[0]) / OVAL[2], (y - OVAL[1]) / OVAL[3])


def ink(box, keep=None, opaque=None, paper_size=None, floor=.09):
    """A drawing without its paper: the paper colour becomes transparency."""
    crop = picture.crop(box)
    rgb = np.asarray(crop).astype(np.float32)
    bright = rgb.sum(2)
    paper = np.median(rgb[bright > np.percentile(bright, 45)], axis=0)
    if paper_size:                  # near the rim the paper darkens: follow it
        paper = np.asarray(crop.filter(ImageFilter.MedianFilter(paper_size)).filter(ImageFilter.GaussianBlur(6))).astype(np.float32)
    alpha = np.clip((np.max((paper - rgb) / paper, axis=2) - floor) / .8, 0, 1)
    solid = np.maximum(alpha, .02)[..., None]
    colour = np.clip((rgb - (1 - solid) * paper) / solid, 0, 255)
    if keep is not None:
        alpha = alpha * keep(*grid(box))
    if opaque is not None:
        mask = Image.new('L', crop.size)
        ImageDraw.Draw(mask).polygon([(x - box[0], y - box[1]) for x, y in opaque], fill=255)
        inside = (np.asarray(mask.filter(ImageFilter.GaussianBlur(1))) / 255)[..., None]
        colour, alpha = rgb * inside + colour * (1 - inside), np.maximum(alpha, inside[..., 0])
    return np.dstack([colour, alpha * 255])


# The couple. The brushed edge stays, and the paper around it fades out.
box = (76, 74, 756, 954)
rgb = pixels[box[1]:box[3], box[0]:box[2]]
save('bed-illustration.webp', np.dstack([rgb, 255 * (1 - smooth(1.0, 1.035, oval_radius(box)))]), 90, COUPLES)
cover = picture.crop((170, 235, 660, 585)).resize((840, 600), Image.LANCZOS)
save('album/home-bed.webp', np.asarray(cover), 82, COUPLES)
if '--paper' not in sys.argv:
    sys.exit()

# Paper: a clean patch, flattened and mirrored so it repeats without a seam.
patch = picture.crop((790, 862, 1160, 932))
flat = np.asarray(patch).astype(np.float32) - np.asarray(patch.filter(ImageFilter.GaussianBlur(18))).astype(np.float32)
tile = np.array([253, 233, 210], np.float32) + flat
tile = np.vstack([tile, tile[::-1]])
save('paper.webp', np.hstack([tile, tile[:, ::-1]]), 80)

# Worn border as a nine-slice (corners of 80 px): opaque at the rim, fading into the paper before any drawing.
L, T, R, B = CARD
S = 80
card = pixels[T:B, L:R]
top = card[:S, 700:1190]
bottom = card[-S:, 700:1090]
# The card leans a little: follow its right edge row by row.
edge = [max(x for x in range(R - 14, R + 4) if pixels[y, x, 0] > 205) + 1 for y in range(T + 200, T + 590)]
right = np.stack([pixels[T + 200 + i, e - S:e] for i, e in enumerate(edge)])
long = lambda strip, axis: np.concatenate([strip, np.flip(strip, axis)], axis)
top, bottom, right = long(top, 1)[:, :780], long(bottom, 1), long(right, 0)
W, H = 780 + 2 * S, 780 + 2 * S
frame = np.zeros((H, W, 3), np.float32)
frame[:S, :S], frame[:S, -S:], frame[-S:, :S], frame[-S:, -S:] = pixels[T:T + S, L + 3:L + 3 + S], pixels[T:T + S, R - 5 - S:R - 5], card[-S:, :S], card[-S:, -S:]
frame[:S, S:-S], frame[-S:, S:-S] = top, bottom
frame[S:-S, -S:], frame[S:-S, :S] = right, right[:, ::-1]
x, y = np.meshgrid(np.arange(W), np.arange(H))
dx, dy = np.minimum(x, W - 1 - x), np.minimum(y, H - 1 - y)
radius = 46
corner = radius - np.hypot(np.maximum(radius - dx, 0), np.maximum(radius - dy, 0))
rim = np.where((dx < radius) & (dy < radius), corner, np.minimum(dx, dy))
fade = 1 - smooth(8, 27, rim)
torn = (x > W - 1 - S) & (y > H - 1 - S)    # the torn corner reaches further in
inner = np.minimum(x - (W - S), y - (H - S))
fade = np.where(torn, np.maximum(fade, (1 - smooth(40, 60, rim + np.hypot(W - x, H - y) * .12)) * smooth(0, 16, inner)), fade)
save('paper-border.webp', np.dstack([frame, 255 * fade * smooth(0, 2, rim)]), 86)

# Stamp, leaves and small drawings.
save('stamp.webp', ink((1204, 86, 1428, 256),
     keep=lambda x, y: (x > 1209) & ~((x < 1288) & (y > 193)) & ~((x < 1246) & (y > 178)) & (x < 1422) & ~((x > 1330) & (y < 101)),
     opaque=[(1300, 111), (1410, 108), (1414, 239), (1307, 243)]))
save('leaves-left.webp', ink((747, 103, 806, 150)))
save('leaves-right.webp', ink((1151, 103, 1210, 150)))
save('branch.webp', ink((1166, 700, 1428, 936), keep=lambda x, y: ~((x < 1362) & (y < 778)) & ~((x > 1355) & (y > 904)) & ~((x > 1382) & (y > 885)), paper_size=41))
outside = lambda x, y: np.hypot((x - OVAL[0]) / OVAL[2], (y - OVAL[1]) / OVAL[3]) > 1.05
save('sparkles-top.webp', ink((112, 92, 214, 184), keep=outside, paper_size=41, floor=.16))
save('sparkles-bottom.webp', ink((107, 824, 190, 920), keep=outside, paper_size=41, floor=.16))
save('divider.webp', ink((864, 256, 1170, 296), keep=lambda x, y: (y > 262) | (x > 1000)))
save('heart.webp', ink((1032, 788, 1078, 836), keep=lambda x, y: x > 1034))
save('label-frame.webp', ink((810, 103, 1147, 150), keep=lambda x, y: (np.minimum(x - 810, 1146 - x) < 22) | (np.minimum(y - 103, 149 - y) < 9)))

# The bedroom behind: the card is painted over with the colours around it, then blurred.
small = np.asarray(picture.resize((192, 128), Image.BOX)).astype(np.float32)
hole = np.zeros((128, 192), bool)
hole[6:123, 8:184] = True
row = np.linspace(0, 1, 128)[:, None, None]
fill = np.where(hole[..., None], small[:5].mean(0)[None] * (1 - row) + small[-4:].mean(0)[None] * row, small)
for _ in range(400):
    near = sum(np.roll(fill, s, a) for s, a in ((1, 0), (-1, 0), (1, 1), (-1, 1))) / 4
    fill = np.where(hole[..., None], near, small)
room = Image.fromarray(np.clip(fill, 0, 255).astype(np.uint8)).resize((768, 512), Image.BICUBIC).filter(ImageFilter.GaussianBlur(18))
save('bedroom.webp', np.asarray(room), 90)
print(*(f'{p.name} {p.stat().st_size}' for p in sorted(OUT.iterdir())), sep='\n')
