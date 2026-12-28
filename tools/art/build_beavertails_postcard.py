"""Spec 0223: cut the BeaverTails memory (memory 27) into its card and the layers that move over it.

    python3 tools/art/build_beavertails_postcard.py path/to/27.png

The picture is the owner's postcard (1536 x 1024): the two of them at a picnic table on Toronto Island, she biting into a chocolate BeaverTail, he smiling at her with his own,
the lake and the skyline behind them and a red banner on the left that carries the painted name (top left, stays) and the words. Writes
assets/memory-uploads/memories/beavertails-*.webp. Every layer is the whole card, 1536 x 1024:
  beavertails-scene         the whole card with no words (they are text in the game): the banner carries on, red
  beavertails-illustration  the same, with her tassel painted out of the still picture
  beavertails-sparka        half of the glints on the lake (screen blend)
  beavertails-sparkb        the other half, which twinkles out of step
  beavertails-leaves        the sunlit leaves of the tree at the top right (screen blend)
  beavertails-tassel        the tassel of her hair clip
  beavertails-glow          a blush on her cheeks and his, and a warm light on their faces (screen blend)
  beavertails-blink         four closed eyes: both of hers and both of his
The album cover (album/beavertails.webp) is cut from the same picture.
"""
import sys
import cv2
import numpy as np
from PIL import Image
import postcard_layers as layers
from postcard_erase import blur, closed_eyes, diffuse_fill, grow, ink_mask, polygon as full_polygon

layers.use_frame((0, 0, 1536, 1024))
from postcard_layers import H, OUT, W, Postcard, polygon, soft, xx, yy

card = Postcard('beavertails', sys.argv[1])
(OUT / 'album').mkdir(parents=True, exist_ok=True)
gauss = lambda cx, cy, rx, ry=None: np.exp(-(((xx - cx) / rx) ** 2 + ((yy - cy) / (ry or rx)) ** 2))

# The card: every word of the banner (two paragraphs and the heart) goes, and the red silk carries on under them. The painted name and the BeaverTail badges stay.
src = card.src.copy()
f = src.astype(np.float32)
r0, g0, b0 = f[..., 0], f[..., 1], f[..., 2]
words = full_polygon(src.shape, [(18, 268), (508, 268), (506, 380), (462, 470), (418, 560), (404, 620), (400, 690), (362, 760), (336, 818), (18, 818)])
cream = (r0 > 185) & (g0 > 150) & (b0 > 85)  # the lettering; the golden hair at the edge is far less blue
heart = (r0 > 190) & (g0 < 110) & (r0 - b0 > 100)
hole = ink_mask(src, words, cream | heart, margin=11, merge=31)
banner = (r0 > 85) & (g0 < 70) & (r0 - b0 > 55) & (r0 < 200)
scene = diffuse_fill(src, hole, banner, 27, grain=(2.2, 1.3), tint=(1.0, .25, .3))
Image.fromarray(scene).save(OUT / 'beavertails-scene.webp', quality=88, method=6)
card.src = scene.copy()  # the album cover has no words either
frame = scene
card.frame = scene.copy()
r, g, b = (frame[..., i].astype(np.int32) for i in range(3))
luma = frame.astype(np.float32).mean(2)
tophat = luma - cv2.morphologyEx(luma, cv2.MORPH_OPEN, np.ones((9, 9), np.float32))

# Her tassel hangs from the flower clip over her dark hair: it is cut out and painted out of the still picture.
tassel_zone = polygon([(588, 376), (632, 376), (632, 456), (588, 456)])
tassel = np.where((tassel_zone > 0) & (luma > 120) & (r - b > 20), 255, 0).astype(np.uint8)
tassel = cv2.morphologyEx(tassel, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
still = card.without([(tassel, yy > 376)])
illustration = np.where(grow(tassel, 11)[..., None] > 0, still, frame)
Image.fromarray(illustration).save(OUT / 'beavertails-illustration.webp', quality=90, method=6)
card.frame = illustration.copy()
card.save('tassel', frame, soft(tassel))

# Glints on the lake (the strips of water between and beside their heads), in two halves that twinkle out of step.
water = (b > r + 28) & (b > g - 12)
lake = polygon([(835, 330), (1012, 330), (1012, 405), (900, 412), (850, 398)]) | polygon([(1205, 335), (1340, 335), (1340, 395), (1205, 395)]) | polygon([(522, 335), (585, 335), (585, 405), (522, 405)])
mask = np.where((lake > 0) & water & (tophat > 14) & (luma > 135), 255, 0).astype(np.uint8)
count, _, stats, centres = cv2.connectedComponentsWithStats(mask)
found = sorted([(centres[i][0], centres[i][1], stats[i, cv2.CC_STAT_AREA]) for i in range(1, count) if 2 <= stats[i, cv2.CC_STAT_AREA] <= 500], key=lambda s: -s[2])[:140]
glints = [np.zeros((H, W), np.float32) for _ in range(2)]
for i, (x, y, area) in enumerate(found):
    glints[i % 2] = np.maximum(glints[i % 2], gauss(x, y, 3.4 + area ** .5 * .55, 2.4 + area ** .5 * .3))
print('glints found:', len(found))
# A few fresh ones over the water, so that the small strips are never still.
rng = np.random.default_rng(27)
ys, xs = np.nonzero((lake > 0) & water)
for i in range(40):
    k = rng.integers(len(ys))
    glints[i % 2] = np.maximum(glints[i % 2], .8 * gauss(xs[k], ys[k], rng.uniform(3, 6), rng.uniform(1.6, 2.6)))
for name, part in zip('ab', glints):
    card.save('spark' + name, np.array([255, 244, 214]), 225 * np.clip(part, 0, 1), 85)

# The sunlit leaves of the tree at the top right flicker in the breeze.
canopy = polygon([(1170, 0), (1536, 0), (1536, 250), (1400, 232), (1260, 200), (1180, 120)])
leaves = np.where((canopy > 0) & (tophat > 14) & (luma > 135) & (g > b + 40), 255, 0).astype(np.uint8)
card.save('leaves', np.array([255, 240, 140]), 170 * np.clip(blur(leaves, 2).astype(np.float32) / 255 * .9 + blur(leaves, 9).astype(np.float32) / 255 * .8, 0, 1), 85)

# A blush on four cheeks and a warm light on their faces, as the sun catches them.
blush = np.zeros((H, W), np.float32)
for cx, cy, reach, power in ((690, 458, 34, 1), (792, 452, 30, .9), (992, 392, 32, .8), (1100, 322, 28, .7)):
    blush = np.maximum(blush, power * np.exp(-(np.hypot(xx - cx, (yy - cy) * 1.25) / reach) ** 2 * 1.5))
lit_faces = .6 * np.maximum(gauss(745, 432, 70, 86), gauss(1055, 345, 92, 100))
card.save('glow', (blush[..., None] * np.array([255, 110, 95]) + lit_faces[..., None] * np.array([255, 206, 140])) / np.maximum(blush + lit_faces, 1e-4)[..., None],
          130 * np.maximum(blush * .85, lit_faces * .55), 80)

# Four closed eyes: both of hers, then both of his.
closed_eyes(card, [((725, 402), (28, 18), 10, 10), ((802, 416), (19, 16), 14, 9), ((1043, 306), (24, 15), 8, 10), ((980, 338), (18, 15), 30, 9)], layers)
card.frame = illustration
card.finish((300, 110, 1536, 993), prefix='')
