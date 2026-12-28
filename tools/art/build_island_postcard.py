"""Spec 0226: cut the Toronto Island memory (memory 26) into its card and the layers that move over it.

    python3 tools/art/build_island_postcard.py path/to/26.png

The picture is the owner's postcard (1536 x 1024): the two of them cycling side by side on the lakeside path of Toronto Island in the afternoon sun, she (left, cream bike)
pouting at him, he (right, navy bike) smiling at her, with the lake and the trees behind them. The painted name (top left, with its little bicycle) stays. Writes
assets/memory-uploads/memories/island-*.webp. Every layer is the whole card, 1536 x 1024:
  island-scene         the whole card with no words (they are text in the game)
  island-illustration  the same, with her hair-clip tassel painted out of the still picture
  island-sparka        half of the glints on the lake (screen blend)
  island-sparkb        the other half, which twinkles out of step
  island-leaves        the sunlit leaves of the trees, which flicker (screen blend)
  island-tassel        the tassel of her hair clip
  island-glow          a blush on four cheeks and a warm light on their faces (screen blend)
  island-blink         four closed eyes: both of hers and both of his
The album cover (album/island.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers
from postcard_erase import blur, closed_eyes, diffuse_fill, grow, ink_mask, polygon as full_polygon

layers.use_frame((0, 0, 1536, 1024))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, xx, yy

card = Postcard('island', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

# The card: the three paragraphs, the closing line with its heart and the flourish under it go from the trees and the path, which are carried in from their own edges with a
# little grain. The painted name at the top left stays.
src = card.src.copy()
f = src.astype(np.float32)
luma = f.mean(2)
r0, g0, b0 = (f[..., i] for i in range(3))
red = (r0 - b0 > 60) & (r0 > 150) & (g0 < 100)  # the heart
ink = ((f.min(2) > 125) & (luma > 170)) | red
zones = [[(60, 208), (582, 208), (582, 334), (520, 334), (520, 384), (60, 384)],
         [(40, 676), (478, 676), (478, 876), (40, 876)],
         [(40, 876), (430, 876), (430, 972), (40, 972)]]
hole = np.zeros((H, W), np.uint8)
for zone in zones:
    hole |= ink_mask(src, full_polygon(src.shape, zone), ink, margin=14, merge=41)
scene = diffuse_fill(src, hole, np.ones((H, W), bool), 26, grain=(2.4, 1.6), tint=(1.0, 1.0, .8))
Image.fromarray(scene).save(OUT / 'island-scene.webp', quality=88, method=6)
card.src = scene.copy()  # the album cover has no words either
frame = scene
card.frame = scene.copy()
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
luma = frame.astype(np.float32).mean(2)
tophat = luma - cv2.morphologyEx(luma, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

# Her tassel hangs over her dark hair, under the flower clip: it is cut out and painted out of the still picture.
tassel_zone = polygon([(710, 198), (738, 198), (738, 236), (710, 236)])
tassel = np.where((tassel_zone > 0) & (luma > 140) & (r - b > 15), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
still = card.without([(tassel, yy > 198)])
illustration = np.where(grow(tassel, 9)[..., None] > 0, still, frame)
Image.fromarray(illustration).save(OUT / 'island-illustration.webp', quality=90, method=6)
card.frame = illustration.copy()
card.save('tassel', frame, soft(tassel))

# Glints on the lake, in two halves that twinkle out of step.
lake = polygon([(90, 380), (520, 400), (860, 330), (1020, 250), (1470, 205), (1536, 230), (1536, 250), (1100, 300), (1000, 380), (860, 560), (560, 560), (90, 560)])
mask = np.where((lake > 0) & (tophat > 14) & (luma > 150) & (b > r - 10), 255, 0).astype(np.uint8)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
found = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 2 <= stats[i, cv2.CC_STAT_AREA] <= 500], key=lambda s: -s[2])[:120]
glints = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(found):
    glints[i % 2] = np.maximum(glints[i % 2], gauss(x, y, 3.4 + area ** .5 * .55, 2.4 + area ** .5 * .3))
print('glints found:', len(found))
for name, part in zip('ab', glints):
    card.save('spark' + name, np.array([255, 250, 225]), 225 * np.clip(part, 0, 1), 85)

# The sunlit leaves of the trees flicker in the breeze.
canopy = polygon([(0, 0), (1000, 0), (1000, 120), (900, 215), (640, 150), (400, 205), (0, 190), (1100, 0), (1536, 0), (1536, 300), (1260, 300), (1100, 200)])
canopy = np.maximum(canopy, polygon([(0, 0), (1000, 0), (980, 150), (880, 230), (300, 205), (0, 205)]))
leaves = np.where((canopy > 0) & (tophat > 12) & (luma > 150) & (g > b + 50) & (g >= r - 25), 255, 0).astype(np.uint8)
card.save('leaves', np.array([255, 240, 140]), 170 * np.clip(blur(leaves, 2).astype(np.float32) / 255 * .9 + blur(leaves, 9).astype(np.float32) / 255 * .8, 0, 1), 85)

# A blush on four cheeks and a warm light on their faces, as the low sun catches them.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((782, 248, 30, 1), (836, 238, 22, .8), (1042, 186, 24, .8), (1100, 168, 26, .9)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .6 * np.maximum(gauss(800, 225, 64, 80), gauss(1075, 165, 70, 84))
card.save('glow', (blush[..., None] * np.array([255, 110, 95]) + lit_faces[..., None] * np.array([255, 206, 140])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Four closed eyes: both of hers, then both of his.
closed_eyes(card, [((785, 211), (18, 10), 10, 10), ((828, 212), (13, 10), 0, 9), ((1040, 167), (12, 10), 15, 9), ((1069, 151), (17, 10), -10, 10)], layers)
card.frame = illustration
card.finish((50, 0, 1484, 1024), prefix='')
