"""Spec 0128: cut the balcony memory's couple into a still picture plus three moving layers.

    python3 tools/art/build_balcony_postcard.py path/to/2.png

The picture is the owner's illustration (memory 2). Like the bed (build_memory_postcard.py) only the couple in the oval is used;
the paper, stamp and words are the page's. Writes public/assets/memories/balcony-*.webp, all 680 x 880 and stacked on one another:
  balcony-illustration  the couple, with the pointing arm painted out of it
  balcony-arm           the arm alone, which the page sways a few degrees about the shoulder
  balcony-glow          warm light over the lantern and the lamp, which the page lets breathe
  balcony-blink         closed eyelids, shown for a moment every few seconds
The album cover (album/home-balcony.webp) is cut from the same picture.
Needs Pillow, NumPy and opencv-python-headless.
"""
import sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/assets/memories'
BOX = (76, 74, 756, 954)            # the couple's frame in the picture, as for the bed
OVAL = (416, 514, 331, 432)         # centre and radii of the painted oval
src = np.asarray(Image.open(sys.argv[1]).convert('RGB'))
W, H = BOX[2] - BOX[0], BOX[3] - BOX[1]
frame = src[BOX[1]:BOX[3], BOX[0]:BOX[2]].copy()
local = lambda x, y: (x - BOX[0], y - BOX[1])


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def save(name, rgb, alpha, quality=90):
    Image.fromarray(np.dstack([rgb, np.clip(alpha, 0, 255)]).astype(np.uint8)).save(OUT / name, quality=quality, method=6)


yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
radius = np.hypot((xx + BOX[0] - OVAL[0]) / OVAL[2], (yy + BOX[1] - OVAL[1]) / OVAL[3])
oval = 255 * (1 - smooth(1.0, 1.035, radius))

# The arm: a polygon from the sleeve to the fingertip, kept where the colour is skin (warm) and not the blue city behind it.
poly = np.array([(400, 420), (520, 330), (700, 230), (780, 170), (810, 185), (800, 260), (780, 330), (790, 380), (740, 420), (640, 450),
                 (600, 470), (560, 560), (500, 650), (420, 745), (380, 760), (300, 600), (330, 520)], np.float32) / 6 + (260, 430)
poly = np.array([local(*p) for p in poly], np.int32)
region = np.zeros((H, W), np.uint8)
cv2.fillPoly(region, [poly], 255)
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
skin = ((r - b) > 28) & (r > 150)
arm = (region > 0) & skin
arm = cv2.morphologyEx(arm.astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
arm = cv2.morphologyEx(arm, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
arm_alpha = cv2.GaussianBlur(arm, (0, 0), 1.0).astype(np.float32)
# Behind it, the blurred city: paint the arm out of the still picture.
hole = cv2.dilate(arm, np.ones((9, 9), np.uint8))
still = cv2.inpaint(frame, hole, 9, cv2.INPAINT_TELEA)
still = np.where(hole[..., None] > 0, cv2.GaussianBlur(still, (0, 0), 3), still)
# Where the arm joins the sleeve it must stay, or the sway leaves a gap: keep the original below the shoulder.
shoulder = local(318, 547)
below = (yy > shoulder[1] + 4)
still = np.where(below[..., None] & (hole[..., None] > 0), frame, still)
arm_rgb = frame.copy()
# The arm layer fades out towards the shoulder so the turn hides in the sleeve.
fade = 1 - smooth(shoulder[1] - 4, shoulder[1] + 10, yy)
save('balcony-illustration.webp', still, oval)
save('balcony-arm.webp', arm_rgb, arm_alpha * fade * (oval / 255))

# Eyelids: each eye (ellipse) is painted over with skin from around it and a lash line is drawn across.
eyes = [((241, 478), (35, 17), -12), ((305, 462), (13, 18), -8), ((617, 436), (24, 17), 18), ((563, 462), (12, 17), 8)]
mask = np.zeros((H, W), np.uint8)
for c, (a, bb), ang in eyes:
    cv2.ellipse(mask, local(*c), (a, bb), ang, 0, 360, 255, -1)
mask = cv2.dilate(mask, np.ones((5, 5), np.uint8))
lids = frame.copy()
skin_like = ((r - b) > 40) & (r > 170) & (g > 105)
for c, (a, bb), ang in eyes:
    one = np.zeros((H, W), np.uint8)
    cv2.ellipse(one, local(*c), (a, bb), ang, 0, 360, 255, -1)
    ring = (cv2.dilate(one, np.ones((25, 25), np.uint8)) > 0) & (cv2.dilate(one, np.ones((7, 7), np.uint8)) == 0) & skin_like
    lids[one > 0] = np.median(frame[ring], axis=0)
lids = cv2.GaussianBlur(lids, (0, 0), 1.2)
ink = np.zeros((H, W), np.float32)
for c, (a, bb), ang in eyes:
    line = np.zeros((H, W), np.uint8)
    cv2.ellipse(line, local(*c), (a, max(3, bb // 3)), ang, 15, 165, 255, 2)  # a downward curve: the closed lid
    ink = np.maximum(ink, cv2.GaussianBlur(line, (0, 0), 0.9).astype(np.float32) / 255)
lids = lids.astype(np.float32) * (1 - ink[..., None] * .85) + np.array([58, 30, 20], np.float32) * ink[..., None] * .85
soft = cv2.GaussianBlur(mask, (0, 0), 2.2).astype(np.float32)
save('balcony-blink.webp', lids, soft * (oval / 255))

# Warm light for the candle lantern and the lamp: the page lets it breathe (screen blend), so they seem to flicker.
glow = np.zeros((H, W), np.float32)
for (cx, cy), reach, power in (((497, 785), 62, 1.0), ((171, 285), 95, .8)):
    d = np.hypot(xx - (cx - BOX[0]), yy - (cy - BOX[1])) / reach
    glow = np.maximum(glow, np.exp(-d * d * 2.2) * power)
save('balcony-glow.webp', np.broadcast_to(np.array([255, 178, 84], np.float32), (H, W, 3)), glow * 150 * (oval / 255), 80)
print(*(f'{p.name} {p.stat().st_size}' for p in sorted(OUT.glob('balcony-*'))), sep='\n')

# The album cover (840 x 600, as the others) and the reference kept in the repository.
Image.fromarray(src[300:740, 120:748]).resize((840, 600), Image.LANCZOS).save(OUT / 'album/home-balcony.webp', quality=82, method=6)
Image.fromarray(src).save(ROOT / 'docs/references/memories/varanda-postcard-aprovado.webp', quality=88, method=6)
