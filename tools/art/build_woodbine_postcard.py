"""Spec 0213: cut the Woodbine Beach memory (memory 23) into its card and the layers that move over it.

    python3 tools/art/build_woodbine_postcard.py path/to/23.png

The picture is the owner's postcard (1536 x 1024): the two of them crouched by a planter on the Woodbine Beach boardwalk at golden hour, her head on his shoulder, he photographs a
sunflower with his phone; trees and benches behind them, the sand curving away and Lake Ontario on the right, where the painted name and the words are. The painted name (top right)
stays. Writes assets/memory-uploads/memories/woodbine-*.webp. Every layer is the whole card, 1536 x 1024:
  woodbine-scene         the whole card with no words (they are text in the game)
  woodbine-illustration  the same, with her tassel painted out of the still picture
  woodbine-sparka        half of the glints on the lake (screen blend)
  woodbine-sparkb        the other half, which twinkles out of step
  woodbine-sun           the petals of the sunflower, which glow (screen blend)
  woodbine-leaves        the sunlit leaves of the trees, which flicker (screen blend)
  woodbine-tassel        the tassel of her hair clip
  woodbine-glow          a blush on two cheeks and a warm light on their faces (screen blend)
  woodbine-blink         four closed eyes: both of hers and both of his
The album cover (album/woodbine.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers
from postcard_erase import blur, closed_eyes, diffuse_fill, grow, ink_mask, polygon as full_polygon

layers.use_frame((0, 0, 1536, 1024))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, xx, yy

card = Postcard('woodbine', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

# The card: every word (three paragraphs and the closing line with its heart) goes from the water, which is carried in from its own edge with a little grain. The painted name at the
# top right stays.
src = card.src.copy()
f = src.astype(np.float32)
luma = f.mean(2)
words = full_polygon(src.shape, [(905, 218), (1520, 218), (1520, 830), (905, 830)])
red = (f[..., 0] - f[..., 2] > 60) & (f[..., 0] > 150) & (f[..., 1] < 100)  # the heart
hole = ink_mask(src, words, (luma > 98) | red, margin=14, merge=53)
scene = diffuse_fill(src, hole, luma < 96, 23, grain=(1.7, 1.1), tint=(.6, .9, 1.0))
Image.fromarray(scene).save(OUT / 'woodbine-scene.webp', quality=88, method=6)
card.src = scene.copy()  # the album cover has no words either
frame = scene
card.frame = scene.copy()
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
luma = frame.astype(np.float32).mean(2)
tophat = luma - cv2.morphologyEx(luma, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

# Her tassel hangs over her dark hair, under the flower clip: it is cut out and painted out of the still picture.
tassel_zone = polygon([(203, 281), (243, 281), (243, 330), (203, 330)])
tassel = np.where((tassel_zone > 0) & (luma > 125) & (r - b > 20), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
still = card.without([(tassel, yy > 281)])
illustration = np.where(grow(tassel, 11)[..., None] > 0, still, frame)
Image.fromarray(illustration).save(OUT / 'woodbine-illustration.webp', quality=90, method=6)
card.frame = illustration.copy()
card.save('tassel', frame, soft(tassel))

# Glints on the lake, in two halves that twinkle out of step.
lake = polygon([(560, 120), (1536, 120), (1536, 1024), (860, 1024), (860, 420), (700, 300)])
mask = np.where((lake > 0) & (tophat > 16) & (luma > 140), 255, 0).astype(np.uint8)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
found = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 2 <= stats[i, cv2.CC_STAT_AREA] <= 500], key=lambda s: -s[2])[:140]
glints = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(found):
    glints[i % 2] = np.maximum(glints[i % 2], gauss(x, y, 3.4 + area ** .5 * .55, 2.4 + area ** .5 * .3))
print('glints found:', len(found))
# The words took the glints of the water behind them: a few fresh ones, spread over where they were, keep that stretch alive.
rng = np.random.default_rng(23)
for i in range(46):
    x, y = rng.uniform(930, 1500), rng.uniform(235, 820)
    glints[i % 2] = np.maximum(glints[i % 2], .8 * gauss(x, y, rng.uniform(3, 6), rng.uniform(1.6, 2.6)))
for name, part in zip('ab', glints):
    card.save('spark' + name, np.array([255, 244, 214]), 225 * np.clip(part, 0, 1), 85)

# The petals of the sunflower glow in the low sun.
petals = np.where((polygon([(360, 520), (570, 520), (570, 700), (360, 700)]) > 0) & (r > 190) & (g > 140) & (b < 110), 255, 0).astype(np.uint8)
card.save('sun', np.array([255, 214, 80]), 190 * np.clip(blur(petals, 3).astype(np.float32) / 255 * .8 + blur(petals, 18).astype(np.float32) / 255 * 1.1, 0, 1), 85)

# The sunlit leaves of the trees at the top left flicker in the breeze.
canopy = polygon([(0, 0), (760, 0), (760, 135), (420, 135), (300, 100), (0, 130)])
leaves = np.where((canopy > 0) & (tophat > 14) & (luma > 140) & (g > b + 40), 255, 0).astype(np.uint8)
card.save('leaves', np.array([255, 240, 140]), 170 * np.clip(blur(leaves, 2).astype(np.float32) / 255 * .9 + blur(leaves, 9).astype(np.float32) / 255 * .8, 0, 1), 85)

# A blush on two cheeks and a warm light on their faces, as the low sun catches them.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((283, 351, 30, 1), (490, 322, 28, .9)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .6 * np.maximum(gauss(318, 322, 62, 76), gauss(450, 300, 70, 78))
card.save('glow', (blush[..., None] * np.array([255, 110, 95]) + lit_faces[..., None] * np.array([255, 206, 140])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Four closed eyes: both of hers, then both of his.
closed_eyes(card, [((308, 313), (24, 15), 22, 10), ((360, 337), (17, 13), 10, 9), ((468, 280), (22, 14), -8, 10), ((415, 303), (19, 14), 4, 10)], layers)
card.frame = illustration
card.finish((10, 90, 880, 711), prefix='')
