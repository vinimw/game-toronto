"""Spec 0128: what the pictures of the memory postcards share (build_kitchen_, build_coffee_, build_delivery_, build_bathtub_ and build_second_cup_postcard.py).

A Postcard is the couple's frame of the owner's illustration, 680 x 880, with the painted oval. Its layers are saved at that same size.
Needs Pillow, NumPy and opencv-python-headless.
"""
import os
import subprocess
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
# The owner's folder in the main checkout (git ignores it), as in tools/memory-art.mjs.
MAIN = Path(subprocess.check_output(['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'], cwd=ROOT, text=True).strip()).parent
OUT = Path(os.environ.get('MEMORY_ART_DIR') or MAIN / 'assets/memory-uploads') / 'memories'
BOX = (76, 74, 756, 954)            # the couple's frame in the picture, as for the bed and the balcony
OVAL = (340, 440, 331, 432)         # centre and radii of the painted oval, inside the frame
W, H = BOX[2] - BOX[0], BOX[3] - BOX[1]
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
radius = np.hypot((xx - OVAL[0]) / OVAL[2], (yy - OVAL[1]) / OVAL[3])


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


oval = 1 - smooth(1.0, 1.035, radius)


def use_frame(box):
    """For a picture without the oval: its layers are the size of `box` (left, top, right, bottom). Call it before anything else here."""
    global BOX, W, H, yy, xx, oval
    BOX, W, H = box, box[2] - box[0], box[3] - box[1]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    oval = np.ones((H, W), np.float32)


def polygon(points):
    mask = np.zeros((H, W), np.uint8)
    cv2.fillPoly(mask, [np.array(points, np.int32)], 255)
    return mask


def soft(mask, sigma=.9):
    return cv2.GaussianBlur(mask, (0, 0), sigma).astype(np.float32)


def noise(cell, seed):
    """Soft clouds, 0 to 1."""
    grid = np.random.default_rng(seed).random((H // cell + 3, W // cell + 3)).astype(np.float32)
    return cv2.resize(grid, (W, H), interpolation=cv2.INTER_CUBIC)


def wisp(x0, bottom, top, phase, sway=5, width=6):
    """A thread of steam that rises from (x0, bottom) and widens."""
    height = np.clip((bottom - yy) / (bottom - top), 0, 1)
    middle = x0 + np.sin(height * 6 + phase) * (sway + 2 * sway * height)
    return np.exp(-((xx - middle) / (width + 11 / 6 * width * height)) ** 2) * smooth(0, .25, height) * (1 - smooth(.55, 1, height))


class Postcard:
    def __init__(self, name, path):
        self.name, self.src = name, np.asarray(Image.open(path).convert('RGB'))
        self.frame = self.src[BOX[1]:BOX[3], BOX[0]:BOX[2]].copy()

    def cut(self, points, margin):
        """The object inside a rough outline: its edge is searched for within `margin` pixels of the outline."""
        outline, kernel = polygon(points), np.ones((2 * margin + 1,) * 2, np.uint8)
        mask = np.full((H, W), cv2.GC_BGD, np.uint8)
        mask[cv2.dilate(outline, kernel) > 0] = cv2.GC_PR_BGD
        mask[outline > 0] = cv2.GC_PR_FGD
        mask[cv2.erode(outline, kernel) > 0] = cv2.GC_FGD
        cv2.grabCut(self.frame[..., ::-1].copy(), mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
        return np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)

    def leaves(self, points, green=28, warm=12):
        """The green inside an outline; `warm` lets in leaves with more red, lit by the sun."""
        r, g, b = (self.frame[..., i].astype(np.int32) for i in range(3))
        mask = np.where((polygon(points) > 0) & (g - b > green) & (g >= r - warm), 255, 0).astype(np.uint8)
        return cv2.morphologyEx(cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))

    def without(self, holes):
        """The still picture with each (mask, where) painted out; `where` limits the hole to the part that moves."""
        still = self.frame.copy()
        for mask, where in holes:
            hole = cv2.dilate(mask, np.ones((7, 7), np.uint8))
            hole[~where] = 0
            painted = cv2.inpaint(still, hole, 5, cv2.INPAINT_TELEA)
            still = np.where(hole[..., None] > 0, cv2.GaussianBlur(painted, (0, 0), 1.6), still)
        return still

    def save(self, layer, rgb, alpha, quality=88):
        rgb = np.broadcast_to(np.asarray(rgb, np.float32), (H, W, 3))
        Image.fromarray(np.dstack([rgb, np.clip(alpha, 0, 255)]).astype(np.uint8)).save(OUT / f'{self.name}-{layer}.webp', quality=quality, method=6)

    def blink(self, eyes):
        """Closed eyelids. Each eye is (centre, radii, angle, how far around it hair is kept out, 16): the skin around it is carried across, then a lash line curves down."""
        r, g, b = (self.frame[..., i].astype(np.int32) for i in range(3))
        skin = (r - b > 40) & (r > 170) & (g > 105) & (r - g < 105)
        lids, mask, ink = self.frame.copy(), np.zeros((H, W), np.uint8), np.zeros((H, W), np.float32)
        for centre, (a, h), angle, *around in eyes:
            reach = around[0] if around else 16
            eye, near, line = (np.zeros((H, W), np.uint8) for _ in range(3))
            cv2.ellipse(eye, centre, (a, h), angle, 0, 360, 255, -1)
            cv2.ellipse(near, centre, (a + reach, h + reach), angle, 0, 360, 255, -1)
            other = cv2.dilate(np.where((near > 0) & ~skin, 255, 0).astype(np.uint8), np.ones((5, 5), np.uint8))  # hair and lashes must not bleed in
            filled = cv2.GaussianBlur(cv2.inpaint(self.frame, eye | other, 7, cv2.INPAINT_TELEA), (0, 0), 3)
            lids[eye > 0] = filled[eye > 0]
            mask |= eye
            cv2.ellipse(line, (centre[0], centre[1] + h // 6), (int(a * .86), max(4, int(h * .42))), angle, 12, 168, 255, 3, cv2.LINE_AA)
            ink = np.maximum(ink, cv2.GaussianBlur(line, (0, 0), .8).astype(np.float32) / 255)
        lids = lids * (1 - ink[..., None] * .92) + np.array([48, 24, 16], np.float32) * ink[..., None] * .92
        self.save('blink', lids, soft(mask, 1.6) * oval)

    def finish(self, cover, prefix='home-'):
        """The album cover (840 x 600, cut at left, top, right, bottom of the picture). None of these files goes to the repository."""
        x0, y0, x1, y1 = cover
        Image.fromarray(self.src[y0:y1, x0:x1]).resize((840, 600), Image.LANCZOS).save(OUT / f'album/{prefix}{self.name}.webp', quality=82, method=6)
        print(*(f'{p.name} {p.stat().st_size}' for p in sorted(OUT.glob(self.name + '-*'))), sep='\n')
